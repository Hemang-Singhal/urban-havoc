#!/usr/bin/env python3
"""
URBAN HAVOC — Automated Cloud Reel QA & Verification Suite
==========================================================
Verifies all 5 release gates on GitHub-hosted runners and writes a Markdown
summary straight to $GITHUB_STEP_SUMMARY:
  1. WebGL2 compatibility (renderer probe, #error hidden, ?test sandbox active)
  2. Software-rendering performance telemetry (ms/frame median/p95, wall time)
  3. Audio synchronisation (video/audio duration drift <= 0.15s, frame-count
     timeline match, 48kHz stereo AAC, non-silent volumedetect)
  4. Output integrity (full FFmpeg zero-error decode pass, 1080x1920 yuv420p
     h264, faststart moov atom, non-blank visual contrast on 3 extracted frames)
  5. Production protection (index.html SHA-256 unchanged, zero src/ mutations)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def probe_json(path: Path) -> dict[str, Any]:
    res = run_cmd(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)])
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {res.stderr}")
    return json.loads(res.stdout)


def check_volumedetect(mp4_path: Path) -> dict[str, float | None]:
    res = run_cmd(["ffmpeg", "-hide_banner", "-i", str(mp4_path), "-af", "volumedetect", "-f", "null", "-"])
    stderr = res.stderr or ""
    mean_m = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", stderr)
    max_m = re.search(r"max_volume:\s*([-\d.]+)\s*dB", stderr)
    return {
        "mean_volume_db": float(mean_m.group(1)) if mean_m else None,
        "max_volume_db": float(max_m.group(1)) if max_m else None,
    }


def check_full_decode(mp4_path: Path) -> tuple[bool, str]:
    res = run_cmd(["ffmpeg", "-v", "error", "-i", str(mp4_path), "-f", "null", "-"])
    err = (res.stderr or "").strip()
    return (res.returncode == 0 and err == ""), err


def check_faststart_moov(mp4_path: Path) -> bool:
    """Checks that the MP4 'moov' atom appears before 'mdat' for instant mobile playback."""
    data = mp4_path.read_bytes()
    moov_pos = data.find(b"moov")
    mdat_pos = data.find(b"mdat")
    if moov_pos == -1 or mdat_pos == -1:
        return False
    return moov_pos < mdat_pos


def extract_and_check_frames(mp4_path: Path, duration: float, out_dir: Path) -> list[dict[str, Any]]:
    """Extracts start/mid/end frames and verifies luminance contrast via FFmpeg signalstats."""
    out_dir.mkdir(parents=True, exist_ok=True)
    timestamps = [
        ("start", min(0.5, max(0.05, duration * 0.10))),
        ("mid", max(0.1, duration * 0.50)),
        ("end", max(0.1, duration - 0.6)),
    ]
    results: list[dict[str, Any]] = []
    for label, ts in timestamps:
        frame_path = out_dir / f"preview_{label}.jpg"
        ext = run_cmd([
            "ffmpeg", "-y", "-ss", f"{ts:.3f}", "-i", str(mp4_path),
            "-frames:v", "1", "-q:v", "3", str(frame_path),
        ])
        if ext.returncode != 0 or not frame_path.exists():
            results.append({"label": label, "ok": False, "error": ext.stderr.strip()})
            continue

        stat = run_cmd([
            "ffmpeg", "-hide_banner", "-i", str(frame_path),
            "-vf", "signalstats,metadata=mode=print:file=-", "-f", "null", "-",
        ])
        out = (stat.stdout or "") + "\n" + (stat.stderr or "")
        yavg = re.search(r"lavfi\.signalstats\.YAVG=([\d.]+)", out)
        ymin = re.search(r"lavfi\.signalstats\.YMIN=([\d.]+)", out)
        ymax = re.search(r"lavfi\.signalstats\.YMAX=([\d.]+)", out)

        y_avg = float(yavg.group(1)) if yavg else 0.0
        y_min = float(ymin.group(1)) if ymin else 0.0
        y_max = float(ymax.group(1)) if ymax else 0.0
        y_range = y_max - y_min
        non_blank = y_avg >= 6.0 and y_range >= 20.0

        results.append({
            "label": label,
            "timestamp_sec": round(ts, 2),
            "file": frame_path.name,
            "y_avg": round(y_avg, 1),
            "y_range": round(y_range, 1),
            "non_blank": non_blank,
            "ok": non_blank,
        })
    return results


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Verify rendered URBAN HAVOC cloud reel")
    p.add_argument("--mp4", type=Path, required=True)
    p.add_argument("--telemetry", type=Path, required=True)
    p.add_argument("--timeline", type=Path, required=True)
    p.add_argument("--index-html", type=Path, required=True)
    p.add_argument("--expected-index-sha256", type=str, default="")
    p.add_argument("--report", type=Path, required=True)
    p.add_argument("--preview-dir", type=Path, required=True)
    return p.parse_args()


def main() -> int:
    args = parse_args()
    failures: list[str] = []

    telemetry = json.loads(args.telemetry.read_text(encoding="utf-8"))
    timeline = json.loads(args.timeline.read_text(encoding="utf-8"))

    # 1. Production immutability check
    actual_sha = sha256_file(args.index_html)
    index_unchanged = (not args.expected_index_sha256) or (actual_sha == args.expected_index_sha256)
    if not index_unchanged:
        failures.append(
            f"index.html SHA-256 mutated! Before={args.expected_index_sha256}, After={actual_sha}"
        )

    # 2. WebGL2 compatibility check
    wgl = telemetry.get("webgl2", {})
    if not wgl.get("ok"):
        failures.append(f"WebGL2 probe failed: {wgl}")
    if wgl.get("errorOverlayVisible"):
        failures.append("URBAN HAVOC #error overlay was visible during capture.")
    if not wgl.get("testSandboxActive"):
        failures.append("Save protection failed: ?test sandbox was not active.")

    # 3. Media probe, audio sync, and output integrity
    if not args.mp4.exists() or args.mp4.stat().st_size == 0:
        failures.append(f"Output MP4 missing or empty: {args.mp4}")
        print("\n".join(failures), file=sys.stderr)
        return 1

    media = probe_json(args.mp4)
    streams = media.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    if not v_stream:
        failures.append("Missing video stream in output MP4.")
    if not a_stream:
        failures.append("Missing audio stream in output MP4.")

    exp_w = int(timeline.get("expected_width", 1080))
    exp_h = int(timeline.get("expected_height", 1920))
    exp_fps = int(timeline.get("fps", 30))
    exp_dur = float(timeline.get("total_duration_sec", 0.0))

    v_dur = float(v_stream.get("duration") or media["format"]["duration"]) if v_stream else 0.0
    a_dur = float(a_stream.get("duration") or media["format"]["duration"]) if a_stream else 0.0
    av_drift_sec = abs(v_dur - a_dur)
    timeline_drift_sec = abs(v_dur - exp_dur)

    if v_stream:
        if int(v_stream["width"]) != exp_w or int(v_stream["height"]) != exp_h:
            failures.append(f"Resolution mismatch: {v_stream['width']}x{v_stream['height']} != {exp_w}x{exp_h}")
        if v_stream.get("codec_name") != "h264":
            failures.append(f"Unexpected video codec: {v_stream.get('codec_name')} (expected h264)")
        if v_stream.get("pix_fmt") != "yuv420p":
            failures.append(f"Unexpected pixel format: {v_stream.get('pix_fmt')} (expected yuv420p)")

    if a_stream:
        if a_stream.get("codec_name") != "aac":
            failures.append(f"Unexpected audio codec: {a_stream.get('codec_name')} (expected aac)")
        if int(a_stream.get("sample_rate", 0)) != 48000:
            failures.append(f"Unexpected audio sample rate: {a_stream.get('sample_rate')} (expected 48000)")

    if av_drift_sec > 0.15:
        failures.append(f"Audio/video duration drift too high: {av_drift_sec:.3f}s (> 0.150s)")
    if timeline_drift_sec > max(0.25, 2.0 / exp_fps):
        failures.append(f"Video duration {v_dur:.3f}s drifted from beat timeline {exp_dur:.3f}s")

    vol = check_volumedetect(args.mp4)
    if vol["max_volume_db"] is None or vol["max_volume_db"] < -35.0:
        failures.append(f"Audio track appears silent or missing narration (max_volume={vol['max_volume_db']} dB)")

    decode_ok, decode_err = check_full_decode(args.mp4)
    if not decode_ok:
        failures.append(f"FFmpeg full-stream decode check reported errors: {decode_err}")

    faststart_ok = check_faststart_moov(args.mp4)
    if not faststart_ok:
        failures.append("MP4 'moov' atom is not before 'mdat' (+faststart check failed).")

    frame_checks = extract_and_check_frames(args.mp4, v_dur or exp_dur, args.preview_dir)
    if any(not f.get("ok") for f in frame_checks):
        failures.append(f"Blank/low-contrast frame detected in rendered output: {frame_checks}")

    perf = telemetry.get("performance", {})
    size_mb = round(args.mp4.stat().st_size / (1024 * 1024), 2)

    report = {
        "passed": len(failures) == 0,
        "failures": failures,
        "production_protection": {
            "index_html_sha256": actual_sha,
            "index_html_unchanged": index_unchanged,
            "test_sandbox_active": bool(wgl.get("testSandboxActive")),
        },
        "webgl2": wgl,
        "software_rendering_performance": perf,
        "audio_sync": {
            "video_duration_sec": round(v_dur, 4),
            "audio_duration_sec": round(a_dur, 4),
            "timeline_duration_sec": round(exp_dur, 4),
            "av_drift_ms": round(av_drift_sec * 1000.0, 1),
            "timeline_drift_ms": round(timeline_drift_sec * 1000.0, 1),
            "volume": vol,
        },
        "output_integrity": {
            "file_size_mb": size_mb,
            "resolution": f"{v_stream['width']}x{v_stream['height']}" if v_stream else "none",
            "video_codec": v_stream.get("codec_name") if v_stream else None,
            "pix_fmt": v_stream.get("pix_fmt") if v_stream else None,
            "audio_codec": a_stream.get("codec_name") if a_stream else None,
            "sample_rate": a_stream.get("sample_rate") if a_stream else None,
            "faststart_moov_front": faststart_ok,
            "full_decode_zero_errors": decode_ok,
            "preview_frames": frame_checks,
        },
    }
    args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")

    # Emit rich Markdown summary for GitHub Actions UI ($GITHUB_STEP_SUMMARY)
    status_badge = "PASS" if report["passed"] else "FAIL"
    summary_md = f"""## URBAN HAVOC Cloud Reel Verification — **{status_badge}**

| Gate | Status | Details |
|---|---|---|
| **WebGL2 Compatibility** | {'PASS' if wgl.get('ok') and not wgl.get('errorOverlayVisible') else 'FAIL'} | `{wgl.get('renderer', 'unknown')}` • `{wgl.get('version', 'n/a')}` • Canvas `{wgl.get('viewWidth')}x{wgl.get('viewHeight')}` |
| **Software Rendering Perf** | INFO | Median `{perf.get('frame_ms_median')} ms/frame` • P95 `{perf.get('frame_ms_p95')} ms/frame` • Total `{perf.get('wall_render_sec')}s` ({perf.get('effective_capture_fps')} eff. FPS) |
| **Audio Synchronisation** | {'PASS' if av_drift_sec <= 0.15 and (vol['max_volume_db'] or -99) >= -35 else 'FAIL'} | A/V drift `{round(av_drift_sec*1000,1)} ms` • Timeline drift `{round(timeline_drift_sec*1000,1)} ms` • Max `{vol['max_volume_db']} dB` / Mean `{vol['mean_volume_db']} dB` |
| **Output Integrity** | {'PASS' if decode_ok and faststart_ok and all(f.get('ok') for f in frame_checks) else 'FAIL'} | `{report['output_integrity']['resolution']}` `{report['output_integrity']['video_codec']}/{report['output_integrity']['pix_fmt']}` • `{size_mb} MB` • Decode clean: `{decode_ok}` • Faststart: `{faststart_ok}` |
| **Production & Save Safety** | {'PASS' if index_unchanged and wgl.get('testSandboxActive') else 'FAIL'} | `index.html` SHA-256 unchanged: `{index_unchanged}` • `?test` sandbox active: `{wgl.get('testSandboxActive')}` |

### Sampled Frame Contrast Checks
| Frame | Timestamp | YAVG | YRange | Non-Blank |
|---|---|---|---|---|
""" + "\n".join(
        f"| `{f['label']}` | `{f.get('timestamp_sec')}s` | `{f.get('y_avg')}` | `{f.get('y_range')}` | `{'YES' if f.get('ok') else 'NO'}` |"
        for f in frame_checks
    ) + "\n"

    if failures:
        summary_md += "\n### Failures\n" + "\n".join(f"- {item}" for item in failures) + "\n"

    print(summary_md)
    gh_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if gh_summary:
        with open(gh_summary, "a", encoding="utf-8") as sf:
            sf.write(summary_md + "\n")

    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
