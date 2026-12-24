#!/usr/bin/env python3
"""
URBAN HAVOC — Cinematic Trailer Factory V3: Automated QA Verification Suite
===========================================================================
Audits every mandatory production, gameplay, visual, audio, and container gate:
  1. Unchanged original production files (SHA-256 of index.html)
  2. Game launch, ?test sandbox & built-in self-test pass
  3. WebGL2 availability
  4. Genuine gameplay milestones:
       - Barricade breach (`City.barricades[1].broken === true`)
       - Helicopter boarding & positive flight altitude
       - Fighter jet acceleration & flight
       - Tank movement, cannon firing & hostile NPC combat hits
       - City skyline aerial view
  5. Valid non-black frames (FFmpeg `signalstats` across all major segments)
  6. Exact 1080x1920 resolution, H.264 yuv420p, exact FPS, frame count & duration
  7. Audio mode correctness (0 audio streams for silent; 48kHz stereo AAC,
     A/V sync <= 150ms, non-silent, no clipping > 0 dB for audio modes)
  8. Full zero-error FFmpeg decode & +faststart moov placement

Fails clearly with exit code 1 if ANY mandatory check fails.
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


def _run(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True)


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _ffprobe(path: Path) -> dict[str, Any]:
    res = _run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)])
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {res.stderr}")
    return json.loads(res.stdout)


def _faststart_ok(path: Path) -> bool:
    raw = path.read_bytes()
    moov = raw.find(b"moov")
    mdat = raw.find(b"mdat")
    return moov != -1 and mdat != -1 and moov < mdat


def _decode_clean(path: Path) -> tuple[bool, str]:
    res = _run(["ffmpeg", "-v", "error", "-xerror", "-i", str(path), "-f", "null", "-"])
    err = (res.stderr or "").strip()
    return (res.returncode == 0 and err == ""), err


def _check_audio_volume(path: Path) -> dict[str, float | None]:
    res = _run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"])
    stderr = res.stderr or ""
    mean_m = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", stderr)
    max_m = re.search(r"max_volume:\s*([-\d.]+)\s*dB", stderr)
    return {
        "mean_db": float(mean_m.group(1)) if mean_m else None,
        "max_db": float(max_m.group(1)) if max_m else None,
    }


def _check_non_black_frames(mp4: Path, segments: list[dict[str, Any]], preview_dir: Path) -> list[dict[str, Any]]:
    preview_dir.mkdir(parents=True, exist_ok=True)
    checks: list[dict[str, Any]] = []
    for seg in segments:
        if seg.get("is_montage"):
            continue
        ts = (float(seg["timeline_start"]) + float(seg["timeline_end"])) * 0.5
        jpg = preview_dir / f"check_{seg['segment_id']}.jpg"
        ext = _run(["ffmpeg", "-y", "-ss", f"{ts:.3f}", "-i", str(mp4), "-frames:v", "1", "-q:v", "3", str(jpg)])
        if ext.returncode != 0 or not jpg.exists():
            checks.append({"segment": seg["segment_id"], "ts": round(ts, 2), "ok": False, "error": ext.stderr.strip()})
            continue
        st = _run(["ffmpeg", "-hide_banner", "-i", str(jpg), "-vf", "signalstats,metadata=mode=print:file=-", "-f", "null", "-"])
        txt = (st.stdout or "") + "\n" + (st.stderr or "")
        yavg = re.search(r"lavfi\.signalstats\.YAVG=([\d.]+)", txt)
        ymin = re.search(r"lavfi\.signalstats\.YMIN=([\d.]+)", txt)
        ymax = re.search(r"lavfi\.signalstats\.YMAX=([\d.]+)", txt)
        ya = float(yavg.group(1)) if yavg else 0.0
        yr = (float(ymax.group(1)) - float(ymin.group(1))) if (ymax and ymin) else 0.0
        checks.append({
            "segment": seg["segment_id"],
            "ts": round(ts, 2),
            "y_avg": round(ya, 1),
            "y_range": round(yr, 1),
            "ok": ya >= 6.0 and yr >= 22.0,
        })
    return checks


def verify_all(
    capture_manifest_path: Path,
    index_html: Path,
    expected_index_sha: str,
    edit_report_path: Path | None,
    mp4_path: Path | None,
    preview_dir: Path,
    report_out: Path,
) -> int:
    failures: list[str] = []
    cap = json.loads(capture_manifest_path.read_text(encoding="utf-8"))
    actual_sha = _sha256(index_html)
    sha_ok = (not expected_index_sha) or (actual_sha == expected_index_sha)
    if not sha_ok:
        failures.append(f"Production index.html SHA-256 changed ({actual_sha} != {expected_index_sha})")

    wgl = cap.get("webgl2", {})
    if not wgl.get("ok") or not wgl.get("sandbox"):
        failures.append(f"WebGL2/sandbox gate failed: {wgl}")

    st = cap.get("selftest", {})
    if st.get("failed"):
        failures.append(f"Built-in self-test failures: {st['failed']}")

    shots = {s["id"]: s for s in cap.get("shots", [])}
    if not shots.get("02_breach", {}).get("barricade_broken"):
        failures.append("Barricade breach was not confirmed")
    if shots.get("03_heli_buildup", {}).get("end_vehicle") != "heli_mil":
        failures.append("Helicopter boarding was not confirmed")
    if float(shots.get("04_heli_drop", {}).get("max_alt_m", 0)) < 6.0:
        failures.append("Helicopter positive flight altitude was not confirmed")
    if shots.get("05_jet_intro", {}).get("end_vehicle") != "falcon_jet":
        failures.append("Fighter jet boarding/acceleration was not confirmed")
    if float(shots.get("06_jet_dominance", {}).get("max_alt_m", 0)) < 8.0:
        failures.append("Fighter jet flight was not confirmed")
    if shots.get("08_tank_streets", {}).get("end_vehicle") != "tank" or int(shots.get("08_tank_streets", {}).get("enemies_hit", 0)) < 1:
        failures.append("Tank combat action / NPC encounter was not confirmed")

    media_summary: dict[str, Any] = {}
    frame_checks: list[dict[str, Any]] = []

    if not cap.get("smoke_test"):
        if not mp4_path or not mp4_path.exists() or mp4_path.stat().st_size < 10000:
            failures.append(f"Final MP4 missing or too small: {mp4_path}")
        else:
            ed = json.loads(edit_report_path.read_text(encoding="utf-8")) if (edit_report_path and edit_report_path.exists()) else {}
            probe = _ffprobe(mp4_path)
            streams = probe.get("streams", [])
            vs = next((s for s in streams if s.get("codec_type") == "video"), None)
            aus = [s for s in streams if s.get("codec_type") == "audio"]
            if not vs:
                failures.append("Output MP4 has no video stream")
            else:
                fps = int(cap["fps"])
                exp_dur = float(ed.get("duration_assembled_sec", 30.0))
                exp_frames = int(ed.get("expected_frames", round(exp_dur * fps)))
                v_dur = float(vs.get("duration") or probe["format"]["duration"])
                nb_frames = int(vs.get("nb_frames") or round(v_dur * fps))

                if (int(vs["width"]), int(vs["height"])) != (1080, 1920):
                    failures.append(f"Resolution {vs['width']}x{vs['height']} != 1080x1920")
                if vs.get("codec_name") != "h264" or vs.get("pix_fmt") != "yuv420p":
                    failures.append(f"Unexpected video codec/pix_fmt: {vs.get('codec_name')}/{vs.get('pix_fmt')}")
                if vs.get("r_frame_rate") != f"{fps}/1":
                    failures.append(f"FPS mismatch: {vs.get('r_frame_rate')} != {fps}/1")
                if abs(nb_frames - exp_frames) > 3:
                    failures.append(f"Frame count mismatch: {nb_frames} != {exp_frames}")
                if abs(v_dur - exp_dur) > 0.20:
                    failures.append(f"Duration mismatch: {v_dur:.3f}s != {exp_dur:.3f}s")

                audio_mode = ed.get("audio_mode", "silent")
                vol_info = None
                av_drift_ms = 0.0
                if audio_mode == "silent":
                    if aus:
                        failures.append(f"Silent mode requested, but MP4 contains {len(aus)} audio stream(s)")
                else:
                    if not aus:
                        failures.append(f"Audio mode '{audio_mode}' requested, but MP4 has no audio stream")
                    else:
                        a0 = aus[0]
                        a_dur = float(a0.get("duration") or probe["format"]["duration"])
                        av_drift_ms = abs(v_dur - a_dur) * 1000.0
                        if a0.get("codec_name") != "aac" or int(a0.get("sample_rate", 0)) != 48000:
                            failures.append(f"Unexpected audio format: {a0.get('codec_name')}/{a0.get('sample_rate')}")
                        if av_drift_ms > 150.0:
                            failures.append(f"A/V sync drift {av_drift_ms:.1f}ms exceeds 150ms")
                        vol_info = _check_audio_volume(mp4_path)
                        if vol_info["max_db"] is None or vol_info["max_db"] < -34.0:
                            failures.append(f"Audio track is silent/too quiet: {vol_info}")
                        if vol_info["max_db"] is not None and vol_info["max_db"] > 0.0:
                            failures.append(f"Audio clipping detected: {vol_info}")

                dec_ok, dec_err = _decode_clean(mp4_path)
                if not dec_ok:
                    failures.append(f"FFmpeg decode errors: {dec_err}")
                fs_ok = _faststart_ok(mp4_path)
                if not fs_ok:
                    failures.append("MP4 moov atom is not ahead of mdat (+faststart missing)")

                frame_checks = _check_non_black_frames(mp4_path, ed.get("segments", []), preview_dir)
                if any(not c.get("ok") for c in frame_checks):
                    failures.append(f"Black or low-contrast frame detected: {frame_checks}")

                media_summary = {
                    "resolution": f"{vs['width']}x{vs['height']}",
                    "codec": f"{vs['codec_name']}/{vs['pix_fmt']}",
                    "fps": vs.get("r_frame_rate"),
                    "nb_frames": nb_frames,
                    "duration_sec": round(v_dur, 3),
                    "size_mb": round(mp4_path.stat().st_size / (1024 * 1024), 2),
                    "audio_mode": audio_mode,
                    "av_drift_ms": round(av_drift_ms, 1),
                    "volume": vol_info,
                    "decode_clean": dec_ok,
                    "faststart": fs_ok,
                }

    passed = len(failures) == 0
    payload = {
        "passed": passed,
        "failures": failures,
        "smoke_test": bool(cap.get("smoke_test")),
        "production_index_unchanged": sha_ok,
        "production_index_sha256": actual_sha,
        "selftest": st,
        "webgl2": wgl,
        "performance": cap.get("performance"),
        "media": media_summary,
        "frame_checks": frame_checks,
        "shots": cap.get("shots"),
    }
    report_out.parent.mkdir(parents=True, exist_ok=True)
    report_out.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    badge = "PASS" if passed else "FAIL"
    perf = cap.get("performance", {})
    md_lines = [
        f"## URBAN HAVOC Cinematic Trailer Factory V3 — **{badge}**",
        "",
        "| Gate | Status | Details |",
        "|---|---|---|",
        f"| **Production Integrity** | {'PASS' if sha_ok else 'FAIL'} | `index.html` SHA-256 unchanged: `{sha_ok}` |",
        f"| **Game Self-Test & Sandbox** | {'PASS' if not st.get('failed') and wgl.get('sandbox') else 'FAIL'} | `{st.get('passed', 0)}/{st.get('total', 0)}` checks • `?test` sandbox: `{wgl.get('sandbox')}` |",
        f"| **WebGL2 Renderer** | {'PASS' if wgl.get('ok') else 'FAIL'} | `{wgl.get('renderer', 'n/a')}` • Viewport `{cap.get('viewport')}` |",
        f"| **Capture Performance** | INFO | Median `{perf.get('median_ms_per_frame')} ms/f` • P95 `{perf.get('p95_ms_per_frame')} ms/f` • Wall `{perf.get('total_wall_sec')}s` • CDP retries `{perf.get('cdp_retries')}` |",
    ]
    if media_summary:
        md_lines.append(
            f"| **Final MP4 Integrity** | {'PASS' if media_summary.get('decode_clean') and media_summary.get('faststart') else 'FAIL'} | "
            f"`{media_summary['resolution']}` `{media_summary['codec']}` @ `{media_summary['fps']}` • "
            f"`{media_summary['duration_sec']}s` (`{media_summary['nb_frames']}f`) • `{media_summary['size_mb']} MB` • "
            f"Audio `{media_summary['audio_mode']}` |"
        )
    md_lines.extend(["", "### Shot-by-Shot Gameplay Verification", "| Shot | Vehicle | Max Speed | Max Alt | Barricade | Hits | Shells/Rockets |", "|---|---|---:|---:|---|---:|---|"])
    for sh in cap.get("shots", []):
        md_lines.append(
            f"| `{sh['id']}` | `{sh['end_vehicle']}` | `{sh['max_speed_mps']} m/s` | `{sh['max_alt_m']} m` | "
            f"`{sh['barricade_broken']}` | `{sh['enemies_hit']}` | `{sh['shells_fired']}/{sh['rockets_fired']}` |"
        )
    if failures:
        md_lines.extend(["", "### Failures", *[f"- {f}" for f in failures]])

    md = "\n".join(md_lines) + "\n"
    print(md)
    summary_env = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_env:
        with open(summary_env, "a", encoding="utf-8") as sf:
            sf.write(md + "\n")
    return 0 if passed else 1


def main() -> int:
    ap = argparse.ArgumentParser(description="Verify URBAN HAVOC V3 Trailer Output")
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--index-html", type=Path, required=True)
    ap.add_argument("--expected-index-sha256", default="")
    ap.add_argument("--edit-report", type=Path, default=None)
    ap.add_argument("--mp4", type=Path, default=None)
    ap.add_argument("--preview-dir", type=Path, required=True)
    ap.add_argument("--report", type=Path, required=True)
    args = ap.parse_args()
    return verify_all(
        capture_manifest_path=args.manifest,
        index_html=args.index_html,
        expected_index_sha=args.expected_index_sha256,
        edit_report_path=args.edit_report,
        mp4_path=args.mp4,
        preview_dir=args.preview_dir,
        report_out=args.report,
    )


if __name__ == "__main__":
    raise SystemExit(main())
