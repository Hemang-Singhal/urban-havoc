#!/usr/bin/env python3
"""
URBAN HAVOC — Cinematic Trailer Factory V3: Professional Editing Engine
=======================================================================
Assembles verified per-shot gameplay clips into a frame-accurate 1080x1920
vertical trailer (20s or 30s) inspired by the commanding rhythm, dramatic
suspense, and monumental presentation of DHURANDHAR:

  - Frame-accurate slicing (dynamically snaps Barricade Breach impact to exact
    00:04.000 using recorded `barricade_breach_frame` telemetry!)
  - Two curated editing styles:
      * dhurandhar-inspired : High-intensity deep contrast, subtle warm-amber
        highlights / cool-steel shadows, punchy impact vibration, restrained
        motion blur on fast movement, crisp hard cuts & 5-shot 0.500s rapid
        montage, monumental gold/white safe-zone typography
      * standard-cinematic  : Clean balanced filmic contrast, gentler pacing
  - Monumental title cards rendered as crisp RGBA PNG overlays via Pillow in
    exact Instagram Reels / YouTube Shorts safe zones (top >= 120px,
    bottom >= 310px, right >= 125px) — zero font-path failures or ugly boxes!
  - Supports Silent (default), Gameplay audio, and Supplied audio modes, plus
    optional separate gameplay-audio-only MP4 export.
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import audio_sync


OUT_W = 1080
OUT_H = 1920

GRADE_PROFILES: dict[str, str] = {
    "dhurandhar-inspired": (
        "eq=contrast=1.12:brightness=-0.015:saturation=1.14:gamma=0.96,"
        "colorbalance=rs=-0.02:gs=-0.01:bs=0.04:rm=0.01:bm=-0.01:rh=0.06:gh=0.02:bh=-0.03,"
        "unsharp=3:3:0.38:3:3:0.0,"
        "vignette=PI/6.2"
    ),
    "standard-cinematic": (
        "eq=contrast=1.06:brightness=-0.005:saturation=1.09:gamma=0.98,"
        "unsharp=3:3:0.25:3:3:0.0,"
        "vignette=PI/7.0"
    ),
}

FONT_CANDIDATES_BOLD = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
]


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in FONT_CANDIDATES_BOLD:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def render_title_card_png(card: dict[str, Any], out_png: Path, style_mode: str) -> Path:
    """
    Renders a crisp, transparent 1080x1920 RGBA title card inside strict
    Reels / Shorts safe zones (bottom >= 310px, right >= 125px).
    Zero distracting boxes, clean dark legibility scrim, monumental typography.
    """
    img = Image.new("RGBA", (OUT_W, OUT_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    card_style = card.get("style", "cinematic_statement")
    kicker = str(card.get("kicker") or "").upper()
    headline = str(card.get("headline") or "").upper()
    subline = str(card.get("subline") or "").upper()

    gold = (255, 198, 42, 255)
    white = (248, 250, 252, 255)
    cyan = (96, 224, 255, 255)
    shadow = (4, 7, 12, 225)

    # Subtle bottom dark gradient scrim for instant legibility over bright roads/sky
    scrim_top = 1140 if card_style == "grand_finale" else 1280
    for y in range(scrim_top, OUT_H):
        frac = (y - scrim_top) / float(OUT_H - scrim_top)
        alpha = int(min(215, (frac ** 1.35) * (215 if card_style == "grand_finale" else 178)))
        draw.line([(0, y), (OUT_W, y)], fill=(6, 9, 15, alpha))

    # Top subtle vignette bar + minimalist brand tag (inside top safe zone y=126)
    for y in range(0, 220):
        frac = 1.0 - (y / 220.0)
        draw.line([(0, y), (OUT_W, y)], fill=(6, 9, 15, int((frac ** 1.5) * 145)))

    if card_style == "grand_finale":
        # Monumental center-lower lockup: URBAN HAVOC / ONE CITY. NO LIMITS. / PLAY FREE — LINK IN BIO
        f_title = _load_font(104)
        f_kicker = _load_font(38)
        f_cta = _load_font(34)

        # Gold horizontal cinema rule above title
        draw.rectangle([280, 1185, 800, 1191], fill=gold)

        # Split "URBAN HAVOC" to accent HAVOC in commanding gold
        if headline == "URBAN HAVOC":
            t1, t2 = "URBAN ", "HAVOC"
            w1 = draw.textbbox((0, 0), t1, font=f_title)[2]
            w2 = draw.textbbox((0, 0), t2, font=f_title)[2]
            x0 = (OUT_W - (w1 + w2)) // 2
            y_title = 1212
            draw.text((x0 + 5, y_title + 6), t1, font=f_title, fill=shadow)
            draw.text((x0 + w1 + 5, y_title + 6), t2, font=f_title, fill=shadow)
            draw.text((x0, y_title), t1, font=f_title, fill=white)
            draw.text((x0 + w1, y_title), t2, font=f_title, fill=gold)
        else:
            tw = draw.textbbox((0, 0), headline, font=f_title)[2]
            x0 = (OUT_W - tw) // 2
            draw.text((x0 + 5, 1218), headline, font=f_title, fill=shadow)
            draw.text((x0, 1212), headline, font=f_title, fill=white)

        if kicker:
            kw = draw.textbbox((0, 0), kicker, font=f_kicker)[2]
            kx = (OUT_W - kw) // 2
            draw.text((kx + 3, 1344), kicker, font=f_kicker, fill=shadow)
            draw.text((kx, 1340), kicker, font=f_kicker, fill=cyan)

        if subline:
            sw = draw.textbbox((0, 0), subline, font=f_cta)[2]
            pad_x, pad_y = 42, 18
            bx0 = (OUT_W - sw) // 2 - pad_x
            bx1 = (OUT_W + sw) // 2 + pad_x
            by0, by1 = 1422, 1422 + 44 + pad_y * 2
            draw.rounded_rectangle([bx0, by0, bx1, by1], radius=40, fill=gold)
            draw.text(((OUT_W - sw) // 2, by0 + 18), subline, font=f_cta, fill=(10, 14, 22, 255))

        # Subtle game fact line below CTA (still above 310px bottom Reels safe zone -> y=1540)
        fact = "7.2 KM OPEN WORLD  •  31 VEHICLES  •  BROWSER READY"
        f_fact = _load_font(22)
        fw = draw.textbbox((0, 0), fact, font=f_fact)[2]
        draw.text(((OUT_W - fw) // 2, 1540), fact, font=f_fact, fill=(215, 226, 238, 220))
    else:
        # Left-aligned commanding action typography inside safe zone: x=76..940, y=1355..1560
        x_left = 76
        y_base = 1390

        # Accent vertical blade (gold for Dhurandhar-inspired intensity)
        draw.rectangle([x_left, y_base - 8, x_left + 10, y_base + 142], fill=gold)
        tx = x_left + 30

        if kicker:
            f_k = _load_font(26)
            draw.text((tx + 2, y_base + 2), kicker, font=f_k, fill=shadow)
            draw.text((tx, y_base), kicker, font=f_k, fill=gold)

        # Auto-size headline cleanly so it NEVER clips right safe zone (x <= 948)
        h_size = 76 if card_style in ("impact_slam", "brand_drop") else 64
        f_h = _load_font(h_size)
        while h_size > 40 and draw.textbbox((0, 0), headline, font=f_h)[2] > (948 - tx):
            h_size -= 4
            f_h = _load_font(h_size)

        hy = y_base + 40
        draw.text((tx + 4, hy + 5), headline, font=f_h, fill=shadow)
        h_color = gold if card_style == "brand_drop" else white
        draw.text((tx, hy), headline, font=f_h, fill=h_color)

        # Sleek gold underline accent
        hw = min(420, draw.textbbox((0, 0), headline, font=f_h)[2])
        draw.rectangle([tx, hy + h_size + 16, tx + hw, hy + h_size + 21], fill=gold)

    out_png.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out_png), format="PNG")
    return out_png


def plan_edit_segments(
    storyboard: dict[str, Any],
    capture_manifest: dict[str, Any],
    duration_sec: int,
    alignment: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """
    Produces the exact ordered edit decision list (EDL):
      - Shots 1..8 in chronological order
      - 5 rapid montage clips (0.500s each in 30s mode; 0.300s each in 20s mode)
      - Shot 9 Grand Finale
    Automatically aligns the 02_breach slice so the actual barricade impact frame
    lands at global 00:04.000 (or beat-snapped target if supplied audio is used).
    """
    cap_map = {s["id"]: s for s in capture_manifest["shots"]}
    dur_key = "edit_duration_20s" if duration_sec == 20 else "edit_duration_30s"
    montage_key = "montage_20s" if duration_sec == 20 else "montage_30s"

    shots = storyboard["shots"]
    edl: list[dict[str, Any]] = []
    cursor = 0.0

    # Shots 1..8
    for sh in shots[:-1]:
        sid = sh["id"]
        cap = cap_map[sid]
        seg_dur = float(sh[dur_key])
        cap_dur = float(sh["capture_seconds"])
        src_start = float(sh.get("edit_start_offset", 0.0))

        # Dynamic frame-accurate lock for Barricade Breach -> impact lands at exact local 2.000s (= 00:04.000)
        if sid == "02_breach" and cap.get("breach_sec") is not None:
            impact_target_local = min(seg_dur - 0.6, float(sh.get("impact_local_sec", 2.0)))
            src_start = max(0.0, min(cap_dur - seg_dur, float(cap["breach_sec"]) - impact_target_local))

        src_start = max(0.0, min(max(0.0, cap_dur - seg_dur), src_start))
        edl.append({
            "segment_id": sid,
            "source_shot": sid,
            "is_montage": False,
            "clip_mp4": cap.get("clip_mp4"),
            "game_audio_wav": cap.get("game_audio_wav"),
            "source_start": round(src_start, 4),
            "duration": round(seg_dur, 4),
            "timeline_start": round(cursor, 4),
            "timeline_end": round(cursor + seg_dur, 4),
            "title_card": sh.get("title_card"),
            "post_fx": sh.get("post_fx") or {},
        })
        cursor += seg_dur

    # 5-shot Rapid Montage (00:25.0–00:27.5 in 30s mode)
    for m_idx, m in enumerate(storyboard[montage_key]):
        src_id = m["shot_id"]
        cap = cap_map[src_id]
        seg_dur = float(m["duration"])
        src_start = float(m["source_sec"])
        if src_id == "02_breach" and cap.get("breach_sec") is not None:
            src_start = max(0.0, float(cap["breach_sec"]) - 0.15)
        edl.append({
            "segment_id": f"montage_{m_idx + 1}_{src_id}",
            "source_shot": src_id,
            "is_montage": True,
            "clip_mp4": cap.get("clip_mp4"),
            "game_audio_wav": cap.get("game_audio_wav"),
            "source_start": round(src_start, 4),
            "duration": round(seg_dur, 4),
            "timeline_start": round(cursor, 4),
            "timeline_end": round(cursor + seg_dur, 4),
            "title_card": None,
            "post_fx": {"motion_blur": True, "zoom_punch": 1.05, "vibration_at": [0.02]},
        })
        cursor += seg_dur

    # Shot 9: Grand Finale (00:27.5–00:30.0 in 30s mode)
    fin = shots[-1]
    cap_fin = cap_map[fin["id"]]
    fin_dur = float(fin[dur_key])
    fin_start = max(0.0, min(float(fin["capture_seconds"]) - fin_dur, float(fin.get("edit_start_offset", 0.4))))
    edl.append({
        "segment_id": fin["id"],
        "source_shot": fin["id"],
        "is_montage": False,
        "clip_mp4": cap_fin.get("clip_mp4"),
        "game_audio_wav": cap_fin.get("game_audio_wav"),
        "source_start": round(fin_start, 4),
        "duration": round(fin_dur, 4),
        "timeline_start": round(cursor, 4),
        "timeline_end": round(cursor + fin_dur, 4),
        "title_card": fin.get("title_card"),
        "post_fx": fin.get("post_fx") or {},
    })

    # Optional subtle beat alignment when supplied audio has strong detected accents
    if alignment and alignment.get("matched_count", 0) >= 2:
        aligned_impacts = alignment.get("aligned_impacts") or []
        if aligned_impacts:
            # Fine-tune Shot 1 duration within +/-0.25s so Impact #1 locks directly onto the beat
            delta = max(-0.25, min(0.25, float(aligned_impacts[0]) - 4.0))
            if abs(delta) >= 0.03 and len(edl) >= 2:
                edl[0]["duration"] = round(edl[0]["duration"] + delta, 4)
                edl[-1]["duration"] = round(edl[-1]["duration"] - delta, 4)
                c = 0.0
                for seg in edl:
                    seg["timeline_start"] = round(c, 4)
                    c += float(seg["duration"])
                    seg["timeline_end"] = round(c, 4)

    return edl


def build_segment_filter(
    seg: dict[str, Any],
    fps: int,
    style_mode: str,
    has_title_overlay: bool,
) -> str:
    """Constructs the FFmpeg video filter chain for a single edited segment."""
    src_start = float(seg["source_start"])
    dur = float(seg["duration"])
    fx = seg.get("post_fx") or {}
    zoom = float(fx.get("zoom_punch", 1.0)) if style_mode == "dhurandhar-inspired" else min(1.02, float(fx.get("zoom_punch", 1.0)))
    vibs = fx.get("vibration_at") or []
    use_mblur = bool(fx.get("motion_blur", False))
    grade = GRADE_PROFILES.get(style_mode, GRADE_PROFILES["dhurandhar-inspired"])

    # Scale slightly above 1080x1920 when punch-zoom or impact vibration is used, then crop to exact 1080x1920
    pad_scale = max(zoom, 1.04 if vibs else 1.0)
    sw = int(round(OUT_W * pad_scale / 2.0)) * 2
    sh = int(round(OUT_H * pad_scale / 2.0)) * 2

    parts = [
        f"trim=start={src_start:.4f}:duration={dur:.4f}",
        "setpts=PTS-STARTPTS",
        f"fps={fps}",
        f"scale={sw}:{sh}:flags=lanczos",
        "setsar=1",
    ]

    if vibs and style_mode == "dhurandhar-inspired":
        # Restrained impact-synchronised camera vibration (damped 0.22s burst, max +-14px)
        vib_exprs = [f"between(t,{max(0.0, v-0.02):.3f},{v+0.22:.3f})" for v in vibs]
        gate = "+".join(vib_exprs)
        cx = f"(iw-{OUT_W})/2+if(gt({gate},0),14*sin(t*72),0)"
        cy = f"(ih-{OUT_H})/2+if(gt({gate},0),10*cos(t*64),0)"
        parts.append(f"crop={OUT_W}:{OUT_H}:x='{cx}':y='{cy}'")
    else:
        parts.append(f"crop={OUT_W}:{OUT_H}:(iw-{OUT_W})/2:(ih-{OUT_H})/2")

    if use_mblur:
        parts.append("tmix=frames=3:weights='0.14 0.24 0.62'")

    parts.append(grade)
    parts.append("format=yuv420p")

    base_chain = f"[0:v]{','.join(parts)}[base]"
    if not has_title_overlay:
        return base_chain + ";[base]null[vout]"

    card = seg["title_card"]
    in_s = float(card.get("in_sec", 0.15))
    out_s = min(dur, float(card.get("out_sec", dur)))
    fade_in = 0.20
    fade_out = 0.0 if card.get("style") == "grand_finale" else 0.18

    ov_parts = [f"format=rgba", f"fade=t=in:st={in_s:.3f}:d={fade_in:.3f}:alpha=1"]
    if fade_out > 0.0 and out_s - fade_out > in_s + fade_in:
        ov_parts.append(f"fade=t=out:st={out_s - fade_out:.3f}:d={fade_out:.3f}:alpha=1")

    return (
        f"{base_chain};"
        f"[1:v]{','.join(ov_parts)}[tit];"
        f"[base][tit]overlay=0:0:shortest=1:enable='between(t,{in_s:.3f},{out_s:.3f})',"
        f"format=yuv420p[vout]"
    )


def render_edited_trailer(
    storyboard_path: Path,
    capture_manifest_path: Path,
    work_dir: Path,
    output_mp4: Path,
    fps: int,
    duration_sec: int,
    style_mode: str,
    audio_mode: str,
    supplied_audio_path: Path | None = None,
    gameplay_only_mp4: Path | None = None,
    render_mode: str = 'preview',
    dry_run: bool = False,
) -> dict[str, Any]:
    sb = json.loads(storyboard_path.read_text(encoding="utf-8"))
    cap_manifest = json.loads(capture_manifest_path.read_text(encoding="utf-8"))

    audio_analysis = None
    alignment = None
    if audio_mode == "supplied_audio":
        if not supplied_audio_path or not supplied_audio_path.exists():
            raise FileNotFoundError(
                f"audio_mode=supplied_audio requested, but audio file not found: {supplied_audio_path}"
            )
        audio_analysis = audio_sync.detect_percussion_onsets(supplied_audio_path)
        impacts = [float(x["time"]) for x in sb.get("impact_timestamps_30s", [])]
        if duration_sec == 20:
            impacts = [round(t * (20.0 / 30.0), 3) for t in impacts]
        alignment = audio_sync.align_cuts_to_audio(impacts, audio_analysis)

    edl = plan_edit_segments(sb, cap_manifest, duration_sec=duration_sec, alignment=alignment)
    total_dur = round(sum(float(s["duration"]) for s in edl), 4)

    cards_dir = work_dir / "title_cards"
    segs_dir = work_dir / "edited_segments"
    cards_dir.mkdir(parents=True, exist_ok=True)
    segs_dir.mkdir(parents=True, exist_ok=True)

    # Render all Pillow RGBA title cards first (verifiable even in dry_run!)
    planned_cmds: list[dict[str, Any]] = []
    for seg in edl:
        card_png = None
        if seg.get("title_card"):
            card_png = render_title_card_png(seg["title_card"], cards_dir / f"{seg['segment_id']}.png", style_mode)
        fc = build_segment_filter(seg, fps=fps, style_mode=style_mode, has_title_overlay=card_png is not None)
        seg["title_png"] = str(card_png) if card_png else None
        seg["edited_mp4"] = str(segs_dir / f"{seg['segment_id']}.mp4")
        seg["filter_complex"] = fc
        planned_cmds.append({"segment_id": seg["segment_id"], "filter_len": len(fc), "has_title": card_png is not None})

    edit_report: dict[str, Any] = {
        "schema_version": "3.0",
        "fps": fps,
        "duration_target_sec": duration_sec,
        "duration_assembled_sec": total_dur,
        "expected_frames": int(round(total_dur * fps)),
        "style_mode": style_mode,
        "audio_mode": audio_mode,
        "audio_analysis": audio_analysis,
        "audio_alignment": alignment,
        "segments": [
            {k: v for k, v in s.items() if k not in ("filter_complex",)} for s in edl
        ],
        "output_mp4": str(output_mp4),
        "gameplay_only_mp4": str(gameplay_only_mp4) if gameplay_only_mp4 else None,
        "dry_run": dry_run,
    }

    report_path = work_dir / "edit_report.json"
    report_path.write_text(json.dumps(edit_report, indent=2), encoding="utf-8")

    if dry_run:
        print(
            f"[EDIT DRY-RUN] OK | {len(edl)} segments ({total_dur:.2f}s @ {fps} FPS) | "
            f"style={style_mode} | audio={audio_mode} | title_cards={sum(1 for x in planned_cmds if x['has_title'])}"
        )
        return edit_report

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg binary not found on PATH")

    # 1. Encode each edited segment frame-accurately
    for idx, seg in enumerate(edl):
        clip_in = seg["clip_mp4"]
        if not clip_in or not Path(clip_in).exists():
            raise FileNotFoundError(f"Missing captured gameplay clip for {seg['segment_id']}: {clip_in}")
        cmd = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(clip_in)]
        if seg["title_png"]:
            cmd.extend(["-loop", "1", "-t", f"{seg['duration']:.4f}", "-i", str(seg["title_png"])])
        cmd.extend([
            "-filter_complex", seg["filter_complex"],
            "-map", "[vout]",
            "-t", f"{seg['duration']:.4f}",
            "-c:v", "libx264", "-preset", ("veryfast" if render_mode == "preview" else "medium"), "-crf", ("21" if render_mode == "preview" else "17"),
            "-profile:v", "high", "-level:v", "4.2",
            "-pix_fmt", "yuv420p", "-r", str(fps), "-an",
            str(seg["edited_mp4"]),
        ])
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"Segment encode failed for {seg['segment_id']}:\n{res.stderr}")
        print(f"[EDIT] Segment {idx + 1}/{len(edl)}: {seg['segment_id']} ({seg['duration']:.2f}s)", flush=True)

    # 2. Concatenate video master with exact frame timing
    concat_file = work_dir / "video_concat.txt"
    concat_file.write_text("".join(f"file '{Path(s['edited_mp4']).as_posix()}'\n" for s in edl), encoding="utf-8")
    video_only_mp4 = work_dir / "video_master_silent.mp4"
    subprocess.run(
        [
            ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_file),
            "-c:v", "copy", "-movflags", "+faststart", "-an",
            str(video_only_mp4),
        ],
        check=True,
    )

    # 3. Audio assembly (Mode A Silent | Gameplay Audio | Mode B Supplied Audio)
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    gameplay_wav = work_dir / "gameplay_audio_master.wav"
    has_gameplay_wav = False
    if audio_mode in ("gameplay_audio", "supplied_audio") or gameplay_only_mp4:
        has_gameplay_wav = audio_sync.build_gameplay_audio_track(edl, gameplay_wav)

    if gameplay_only_mp4 and has_gameplay_wav:
        gameplay_only_mp4.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(video_only_mp4), "-i", str(gameplay_wav),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                "-movflags", "+faststart", "-shortest",
                str(gameplay_only_mp4),
            ],
            check=True,
        )

    if audio_mode == "silent":
        shutil.copy2(video_only_mp4, output_mp4)
    elif audio_mode == "gameplay_audio":
        if not has_gameplay_wav:
            raise RuntimeError("audio_mode=gameplay_audio requested, but no captured game audio WAVs exist")
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(video_only_mp4), "-i", str(gameplay_wav),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                "-movflags", "+faststart", "-shortest",
                str(output_mp4),
            ],
            check=True,
        )
    elif audio_mode == "supplied_audio":
        assert supplied_audio_path is not None
        master_wav = work_dir / "supplied_mix_master.wav"
        off_s = float((alignment or {}).get("audio_offset_sec", 0.0))
        audio_sync.master_supplied_audio_mix(
            supplied_audio=supplied_audio_path,
            audio_offset_sec=off_s,
            total_dur_sec=total_dur,
            gameplay_wav=gameplay_wav if has_gameplay_wav else None,
            gameplay_gain=0.22 if has_gameplay_wav else 0.0,
            out_master_wav=master_wav,
        )
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(video_only_mp4), "-i", str(master_wav),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                "-movflags", "+faststart", "-shortest",
                str(output_mp4),
            ],
            check=True,
        )
    else:
        raise ValueError(f"Unsupported audio_mode: {audio_mode}")

    print(f"[EDIT] Final trailer assembled: {output_mp4} (mode={audio_mode}, dur={total_dur:.2f}s)", flush=True)
    return edit_report


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="URBAN HAVOC V3 Cinematic Editing Engine")
    ap.add_argument("--storyboard", type=Path, default=HERE / "storyboard.json")
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--work-dir", type=Path, required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--fps", type=int, choices=[30, 60], default=30)
    ap.add_argument("--duration", type=int, choices=[20, 30], default=30)
    ap.add_argument("--style", choices=["dhurandhar-inspired", "standard-cinematic"], default="dhurandhar-inspired")
    ap.add_argument("--audio-mode", choices=["silent", "gameplay_audio", "supplied_audio"], default="silent")
    ap.add_argument("--supplied-audio", type=Path, default=None)
    ap.add_argument("--gameplay-only-output", type=Path, default=None)
    ap.add_argument("--render-mode", choices=["preview", "full"], default="preview")
    ap.add_argument("--dry-run", action="store_true")
    return ap.parse_args()


def main() -> int:
    args = parse_args()
    render_edited_trailer(
        storyboard_path=args.storyboard,
        capture_manifest_path=args.manifest,
        work_dir=args.work_dir,
        output_mp4=args.output,
        fps=args.fps,
        duration_sec=args.duration,
        style_mode=args.style,
        audio_mode=args.audio_mode,
        supplied_audio_path=args.supplied_audio,
        gameplay_only_mp4=args.gameplay_only_output,
        render_mode=args.render_mode,
        dry_run=args.dry_run,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
