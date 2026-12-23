#!/usr/bin/env python3
"""
URBAN HAVOC — Cloud-Native 9:16 Reels / Shorts Renderer (GitHub Actions)
========================================================================
Runs exclusively on GitHub-hosted Linux runners (ubuntu-24.04, ₹0 cost).
Requires zero local installation, zero local rendering, and zero edits to
production index.html or its SHA-256 CSP.

Key guarantees:
  - Always loads `index.html?test` so sandboxed localStorage protects saves.
  - Verifies WebGL2 software-rendering compatibility (ANGLE SwiftShader / Mesa)
    via an offscreen probe canvas (never locking #view) and checks #error state.
  - Benchmarks software-rendering frame latency during warm-up and records full
    telemetry (`telemetry.json`) for verification & GitHub Step Summaries.
  - Uses edge-tts (free, zero API key) with retry/backoff and exact ffprobe
    durations so visuals, captions, and audio stay drift-free.
  - Scales internal render resolution cleanly (e.g. 720x1280 -> Lanczos 1080x1920)
    while maintaining pixel-exact 1080x1920 safe-zone overlays (top >= 110px,
    bottom >= 280px).
"""

from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import math
import shutil
import socketserver
import statistics
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[2]
TOOL_DIR = Path(__file__).resolve().parent
DEFAULT_STORYBOARD = TOOL_DIR / "reels" / "reel_01.json"
DEFAULT_BGM = TOOL_DIR / "bgm.mp3"
DEFAULT_OUTPUT_DIR = TOOL_DIR / "output"


# Injected before page load: starts in real-time mode while boot/menu settle,
# then seamlessly locks performance.now + requestAnimationFrame at frame 0.
VIRTUAL_CLOCK_JS = r"""
(() => {
  const realPerfNow = performance.now.bind(performance);
  const realDateNow = Date.now.bind(Date);
  const realRAF = window.requestAnimationFrame.bind(window);
  const realCAF = window.cancelAnimationFrame.bind(window);

  let locked = false;
  let vNow = 0;
  let vDateBase = realDateNow();
  let nextId = 1;
  const queue = new Map();

  performance.now = () => (locked ? vNow : realPerfNow());
  Date.now = () => (locked ? Math.floor(vDateBase + vNow) : realDateNow());

  window.requestAnimationFrame = (cb) => {
    if (!locked) {
      return realRAF((ts) => {
        if (locked) {
          const id = nextId++;
          queue.set(id, cb);
          return;
        }
        cb(ts);
      });
    }
    const id = nextId++;
    queue.set(id, cb);
    return id;
  };

  window.cancelAnimationFrame = (id) => {
    queue.delete(id);
    try { realCAF(id); } catch (_) {}
  };

  window.__UH_LOCK_CLOCK__ = () => {
    if (locked) return;
    vNow = realPerfNow();
    vDateBase = realDateNow() - vNow;
    locked = true;
  };

  window.__UH_STEP_FRAME__ = (dtMs) => {
    if (!locked) window.__UH_LOCK_CLOCK__();
    vNow += dtMs;
    const batch = Array.from(queue.entries());
    queue.clear();
    for (const [, cb] of batch) {
      try {
        cb(vNow);
      } catch (err) {
        console.error('[REEL_STEP_ERR]', err);
      }
    }
    return vNow;
  };
})();
"""


# @fewshot.studio-style safe-zone overlay designed in exact 1080x1920 space and
# CSS-scaled to match viewport width so safe zones stay identical at any render_scale.
OVERLAY_BOOTSTRAP_JS = r"""
((vpWidth) => {
  if (document.getElementById('uhReelOverlay')) return;
  const scale = vpWidth / 1080;
  const root = document.createElement('div');
  root.id = 'uhReelOverlay';
  root.innerHTML = `
    <style>
      #uhReelOverlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 1080px;
        height: 1920px;
        transform-origin: top left;
        transform: scale(${scale});
        pointer-events: none;
        z-index: 2147483640;
        font-family: 'Segoe UI', 'DejaVu Sans', system-ui, -apple-system, sans-serif;
        color: #f5f7fa;
        overflow: hidden;
      }
      #uhReelOverlay .rScrimTop {
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 290px;
        background: linear-gradient(180deg, rgba(6,10,18,0.82) 0%, rgba(6,10,18,0.38) 58%, rgba(6,10,18,0) 100%);
      }
      #uhReelOverlay .rScrimBot {
        position: absolute;
        bottom: 0; left: 0; right: 0;
        height: 640px;
        background: linear-gradient(0deg, rgba(6,10,18,0.92) 0%, rgba(6,10,18,0.70) 52%, rgba(6,10,18,0) 100%);
      }
      /* Safe Zone Top >= 110px */
      #uhReelOverlay .rTopWrap {
        position: absolute;
        top: 118px;
        left: 64px;
        right: 64px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 14px;
      }
      #uhReelOverlay .rBadge {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        padding: 12px 26px;
        border-radius: 999px;
        background: rgba(11, 18, 30, 0.88);
        border: 2px solid rgba(255, 193, 7, 0.90);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
        font: 900 24px/1 'Segoe UI', 'DejaVu Sans', sans-serif;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: #ffd54f;
      }
      #uhReelOverlay .rBadgeDot {
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #ffc107;
        box-shadow: 0 0 12px #ffc107;
      }
      #uhReelOverlay .rProgressTrack {
        width: 420px;
        height: 5px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.20);
        overflow: hidden;
      }
      #uhReelOverlay .rProgressFill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #00d9ff, #ffc107);
      }
      /* Safe Zone Bottom >= 280px (bottom: 300px, right: 128px clears Reels/Shorts buttons) */
      #uhReelOverlay .rBotWrap {
        position: absolute;
        left: 68px;
        right: 128px;
        bottom: 300px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 20px;
      }
      #uhReelOverlay .rMetricCard {
        width: 100%;
        max-width: 720px;
        padding: 18px 24px;
        border-radius: 14px;
        background: rgba(10, 17, 28, 0.86);
        border: 1.5px solid rgba(142, 166, 186, 0.44);
        border-left: 6px solid #ffc107;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
      }
      #uhReelOverlay .rMetricHead {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 16px;
        margin-bottom: 12px;
      }
      #uhReelOverlay .rMetricLabel {
        font: 800 20px/1 'Segoe UI', 'DejaVu Sans', sans-serif;
        letter-spacing: 0.16em;
        color: #a9c2d6;
        text-transform: uppercase;
      }
      #uhReelOverlay .rMetricVal {
        font: italic 900 32px/1 'Arial Black', 'DejaVu Sans', sans-serif;
        color: #ffc107;
        letter-spacing: 0.03em;
      }
      #uhReelOverlay .rMetricTrack {
        width: 100%;
        height: 12px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        overflow: hidden;
      }
      #uhReelOverlay .rMetricFill {
        height: 100%;
        width: 0%;
        border-radius: 999px;
        background: #ffc107;
        box-shadow: 0 0 16px rgba(255, 193, 7, 0.65);
      }
      #uhReelOverlay .rCaption {
        font: italic 900 72px/1.02 'Arial Black', 'DejaVu Sans', sans-serif;
        letter-spacing: -0.03em;
        text-transform: uppercase;
        color: #f8fafc;
        text-shadow: 0 4px 0 rgba(8, 12, 20, 0.92), 0 12px 32px rgba(0, 0, 0, 0.85);
        transform-origin: left bottom;
      }
      #uhReelOverlay .rCaption span {
        color: #ffc107;
      }
      #uhReelOverlay .rSub {
        font: italic 600 32px/1.28 Georgia, 'DejaVu Serif', serif;
        color: #dce9f5;
        text-shadow: 0 3px 16px rgba(0, 0, 0, 0.95);
        max-width: 780px;
      }
      #uhReelOverlay .rCredit {
        position: absolute;
        left: 68px;
        bottom: 240px;
        font: 800 20px/1 'Segoe UI', 'DejaVu Sans', sans-serif;
        letter-spacing: 0.18em;
        color: rgba(220, 233, 245, 0.70);
        text-transform: uppercase;
      }
    </style>
    <div class="rScrimTop"></div>
    <div class="rScrimBot"></div>
    <div class="rTopWrap">
      <div class="rBadge"><i class="rBadgeDot"></i><span id="rBadgeText">URBAN HAVOC</span></div>
      <div class="rProgressTrack"><div class="rProgressFill" id="rProgFill"></div></div>
    </div>
    <div class="rBotWrap" id="rBotWrap">
      <div class="rMetricCard" id="rMetricCard" style="display:none">
        <div class="rMetricHead">
          <span class="rMetricLabel" id="rMetricLabel"></span>
          <span class="rMetricVal" id="rMetricVal"></span>
        </div>
        <div class="rMetricTrack"><div class="rMetricFill" id="rMetricFill"></div></div>
      </div>
      <div class="rCaption" id="rCaption"></div>
      <div class="rSub" id="rSub"></div>
    </div>
    <div class="rCredit">HEMANG SINGHAL • URBAN HAVOC</div>
  `;
  document.body.appendChild(root);

  let currentBeatId = null;

  function easeOutCubic(x) {
    const c = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - c, 3);
  }

  window.__UH_RENDER_OVERLAY__ = (state) => {
    const prog = document.getElementById('rProgFill');
    if (prog) prog.style.width = `${(state.globalProgress * 100).toFixed(2)}%`;

    if (state.beatId !== currentBeatId) {
      currentBeatId = state.beatId;
      document.getElementById('rBadgeText').textContent = state.badgeText || 'URBAN HAVOC';
      document.getElementById('rCaption').innerHTML = state.captionHtml || '';
      const subEl = document.getElementById('rSub');
      subEl.textContent = state.subcaption || '';
      subEl.style.display = state.subcaption ? 'block' : 'none';

      const card = document.getElementById('rMetricCard');
      if (state.metricBar) {
        const accent = state.metricBar.accent || '#ffc107';
        card.style.display = 'block';
        card.style.borderLeftColor = accent;
        document.getElementById('rMetricLabel').textContent = state.metricBar.label || '';
        const valEl = document.getElementById('rMetricVal');
        valEl.textContent = state.metricBar.value || '';
        valEl.style.color = accent;
        const fillEl = document.getElementById('rMetricFill');
        fillEl.style.background = accent;
        fillEl.style.boxShadow = `0 0 16px ${accent}99`;
      } else {
        card.style.display = 'none';
      }
    }

    const enter = easeOutCubic(state.beatLocalSec / 0.35);
    const bot = document.getElementById('rBotWrap');
    if (bot) {
      bot.style.opacity = String(enter);
      bot.style.transform = `translate3d(0, ${(1 - enter) * 28}px, 0)`;
    }

    if (state.metricBar) {
      const barEnter = easeOutCubic(state.beatLocalSec / 0.55);
      const targetPct = Math.max(2, Math.min(100, Number(state.metricBar.percent || 50)));
      const fillEl = document.getElementById('rMetricFill');
      if (fillEl) fillEl.style.width = `${(targetPct * barEnter).toFixed(2)}%`;
    }
  };
})
"""


# Offscreen WebGL2 probe (respects v14.2.1 fix: NEVER calls getContext on #view)
WEBGL2_PROBE_JS = r"""
() => {
  const probe = document.createElement('canvas');
  probe.width = 16;
  probe.height = 16;
  const gl = probe.getContext('webgl2', { powerPreference: 'high-performance' });
  const view = document.getElementById('view');
  const errEl = document.getElementById('error');
  const errVisible = !!(errEl && !errEl.hidden && getComputedStyle(errEl).display !== 'none');
  const app = document.getElementById('app');

  if (!gl) {
    return {
      ok: false,
      reason: 'Offscreen WebGL2 context returned null',
      viewWidth: view ? view.width : 0,
      viewHeight: view ? view.height : 0,
      errorOverlayVisible: errVisible,
      testSandboxActive: !!window.__UH_TEST_SANDBOX,
    };
  }

  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const info = {
    ok: true,
    version: gl.getParameter(gl.VERSION),
    glslVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    viewWidth: view ? view.width : 0,
    viewHeight: view ? view.height : 0,
    appMode: app ? app.getAttribute('data-mode') : null,
    zenActive: app ? app.classList.contains('zen') : false,
    errorOverlayVisible: errVisible,
    testSandboxActive: !!window.__UH_TEST_SANDBOX,
  };
  const loseExt = gl.getExtension('WEBGL_lose_context');
  if (loseExt) loseExt.loseContext();
  return info;
}
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


def start_local_server(root_dir: Path) -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(root_dir))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def require_binary(name: str) -> str:
    path = shutil.which(name)
    if not path:
        raise RuntimeError(f"Required binary '{name}' not found on PATH.")
    return path


def probe_media(path: Path) -> dict[str, Any]:
    ffprobe = require_binary("ffprobe")
    cmd = [ffprobe, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def probe_duration_sec(path: Path) -> float:
    return float(probe_media(path)["format"]["duration"])


def validate_storyboard(data: dict[str, Any]) -> None:
    if not isinstance(data, dict):
        raise ValueError("Storyboard root must be a JSON object.")
    beats = data.get("beats")
    if not isinstance(beats, list) or not beats:
        raise ValueError("Storyboard must contain a non-empty 'beats' list.")
    for idx, beat in enumerate(beats):
        if not isinstance(beat, dict):
            raise ValueError(f"Beat #{idx} must be an object.")
        if not beat.get("voice_text") and not beat.get("min_duration_sec"):
            raise ValueError(f"Beat #{idx} needs 'voice_text' or 'min_duration_sec'.")


def compute_even_viewport(out_w: int, out_h: int, scale: float) -> tuple[int, int]:
    scale = max(0.35, min(1.0, float(scale)))
    # Preserve exact aspect ratio (e.g., 9:16 -> 540x960, 720x1280, 1080x1920)
    g = math.gcd(out_w, out_h)
    rw, rh = out_w // g, out_h // g
    step = 2 if (rw % 2 == 1 or rh % 2 == 1) else 1
    unit_w, unit_h = rw * step, rh * step
    mult = max(1, int(round((out_w * scale) / unit_w)))
    vp_w = min(out_w, mult * unit_w)
    vp_h = min(out_h, mult * unit_h)
    return vp_w, vp_h


async def synthesize_beats_async(
    beats: list[dict[str, Any]],
    voice: str,
    rate: str,
    pitch: str,
    work_dir: Path,
) -> list[dict[str, Any]]:
    import edge_tts

    resolved: list[dict[str, Any]] = []
    for idx, beat in enumerate(beats):
        beat_id = beat.get("id") or f"beat_{idx + 1:02d}"
        text = (beat.get("voice_text") or "").strip()
        audio_path = work_dir / f"{idx:02d}_{beat_id}.mp3"

        if text:
            last_err: Exception | None = None
            for attempt in range(1, 5):
                try:
                    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                    await comm.save(str(audio_path))
                    if audio_path.exists() and audio_path.stat().st_size > 128:
                        last_err = None
                        break
                    raise RuntimeError("Empty TTS output file")
                except Exception as exc:
                    last_err = exc
                    wait_s = 1.5 * attempt
                    print(f"[TTS] Attempt {attempt}/4 failed for '{beat_id}': {exc} (retrying in {wait_s:.1f}s)")
                    await asyncio.sleep(wait_s)
            if last_err is not None:
                raise RuntimeError(f"edge-tts failed after 4 attempts on beat '{beat_id}': {last_err}")
            audio_dur = probe_duration_sec(audio_path)
        else:
            audio_path = None
            audio_dur = 0.0

        pause_after = float(beat.get("pause_after_sec", 0.15))
        min_dur = float(beat.get("min_duration_sec", 0.0))
        beat_dur = max(audio_dur + pause_after, min_dur, 0.5)

        resolved.append({
            **beat,
            "id": beat_id,
            "audio_path": str(audio_path) if audio_path else None,
            "audio_duration_sec": round(audio_dur, 4),
            "duration_sec": round(beat_dur, 4),
        })
    return resolved


def build_master_voiceover(
    resolved_beats: list[dict[str, Any]],
    total_duration_sec: float,
    out_wav: Path,
) -> None:
    """Places every beat's narration at its exact millisecond start timestamp (zero drift)."""
    ffmpeg = require_binary("ffmpeg")
    inputs: list[str] = [
        "-f", "lavfi",
        "-t", f"{total_duration_sec:.4f}",
        "-i", "anullsrc=r=48000:cl=stereo",
    ]
    filter_parts: list[str] = []
    mix_labels: list[str] = ["[0:a]"]

    input_idx = 1
    for beat in resolved_beats:
        audio_path = beat.get("audio_path")
        if not audio_path:
            continue
        delay_ms = int(round(beat["start_sec"] * 1000))
        inputs.extend(["-i", audio_path])
        label = f"[b{input_idx}]"
        filter_parts.append(
            f"[{input_idx}:a]aresample=48000,aformat=channel_layouts=stereo,"
            f"adelay={delay_ms}|{delay_ms}{label}"
        )
        mix_labels.append(label)
        input_idx += 1

    if input_idx == 1:
        cmd = [ffmpeg, "-y", *inputs, "-c:a", "pcm_s16le", str(out_wav)]
    else:
        filter_parts.append(
            f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0[vo]"
        )
        cmd = [
            ffmpeg, "-y",
            *inputs,
            "-filter_complex", ";".join(filter_parts),
            "-map", "[vo]",
            "-c:a", "pcm_s16le",
            str(out_wav),
        ]

    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def synthesize_cloud_bgm(total_duration_sec: float, out_wav: Path) -> None:
    """Zero-cost FFmpeg-synthesized dark synthwave ambient pulse (optional bgm_mode=synth)."""
    ffmpeg = require_binary("ffmpeg")
    expr = (
        "0.22*sin(2*PI*55*t)*(0.65+0.35*sin(2*PI*2*t))"
        "+0.12*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*4*t))"
        "+0.06*sin(2*PI*164.81*t)"
    )
    cmd = [
        ffmpeg, "-y",
        "-f", "lavfi",
        "-i", f"aevalsrc='{expr}|{expr}':s=48000:d={total_duration_sec:.4f}",
        "-af", "lowpass=f=680",
        "-c:a", "pcm_s16le",
        str(out_wav),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def mux_final_mp4(
    raw_video: Path,
    master_vo: Path,
    bgm_mode: str,
    bgm_path: Path | None,
    bgm_volume: float,
    total_duration_sec: float,
    work_dir: Path,
    final_output: Path,
) -> str:
    ffmpeg = require_binary("ffmpeg")
    final_output.parent.mkdir(parents=True, exist_ok=True)
    fade_start = max(0.0, total_duration_sec - 0.8)

    effective_bgm: Path | None = None
    bgm_source = "none"

    if bgm_mode == "file" and bgm_path and bgm_path.exists():
        effective_bgm = bgm_path
        bgm_source = f"file:{bgm_path.name}"
    elif bgm_mode == "synth":
        synth_wav = work_dir / "cloud_synth_bgm.wav"
        synthesize_cloud_bgm(total_duration_sec, synth_wav)
        effective_bgm = synth_wav
        bgm_source = "ffmpeg-synth"
    elif bgm_mode == "auto":
        if bgm_path and bgm_path.exists():
            effective_bgm = bgm_path
            bgm_source = f"file:{bgm_path.name}"
        else:
            bgm_source = "none"

    if effective_bgm:
        print(f"[MUX] Mixing voiceover + ducked BGM ({bgm_source} @ volume={bgm_volume:.2f})")
        filter_complex = (
            f"[1:a]aresample=48000,volume=1.0[vo];"
            f"[2:a]aresample=48000,volume={bgm_volume:.3f},"
            f"afade=t=out:st={fade_start:.3f}:d=0.8[bg];"
            f"[vo][bg]amix=inputs=2:duration=first:normalize=0[aout]"
        )
        cmd = [
            ffmpeg, "-y",
            "-i", str(raw_video),
            "-i", str(master_vo),
            "-stream_loop", "-1", "-i", str(effective_bgm),
            "-filter_complex", filter_complex,
            "-map", "0:v:0",
            "-map", "[aout]",
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "48000",
            "-ac", "2",
            "-movflags", "+faststart",
            "-shortest",
            str(final_output),
        ]
    else:
        print("[MUX] Muxing voiceover only (bgm_source=none)")
        cmd = [
            ffmpeg, "-y",
            "-i", str(raw_video),
            "-i", str(master_vo),
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-ar", "48000",
            "-ac", "2",
            "-movflags", "+faststart",
            "-shortest",
            str(final_output),
        ]

    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    return bgm_source


def try_select_graphics_preset(page: Any, preset_name: str) -> str | None:
    if not preset_name:
        return None
    try:
        applied = page.evaluate(
            """(target) => {
              const selects = Array.from(document.querySelectorAll('select'));
              for (const sel of selects) {
                for (const opt of Array.from(sel.options)) {
                  if (opt.textContent.trim().toLowerCase().includes(target.toLowerCase()) ||
                      opt.value.trim().toLowerCase() === target.toLowerCase()) {
                    sel.value = opt.value;
                    sel.dispatchEvent(new Event('change', { bubbles: true }));
                    return opt.textContent.trim();
                  }
                }
              }
              return null;
            }""",
            preset_name,
        )
        if applied:
            print(f"[GFX] Applied graphics preset: {applied}")
        return applied
    except Exception as exc:
        print(f"[GFX] Preset selection skipped: {exc}")
        return None


def apply_director_commands(page: Any, director_cfg: dict[str, Any] | None) -> None:
    if not director_cfg:
        return
    try:
        status = page.evaluate(
            """(cfg) => {
              const d = window.__UH_DIRECTOR;
              if (!d) return 'missing';
              if (cfg.time_of_day && typeof d.setTimeOfDay === 'function') d.setTimeOfDay(cfg.time_of_day);
              if (cfg.vehicle_id && typeof d.setVehicle === 'function') d.setVehicle(cfg.vehicle_id);
              if (cfg.teleport && typeof d.teleport === 'function') d.teleport(cfg.teleport);
              if (cfg.camera && typeof d.setCamera === 'function') d.setCamera(cfg.camera);
              if (typeof cfg.slow_mo === 'number' && typeof d.setSlowMo === 'function') d.setSlowMo(cfg.slow_mo);
              return 'applied';
            }""",
            director_cfg,
        )
        if status == "applied":
            print(f"[DIRECTOR] Applied scene hook: {director_cfg}")
    except Exception as exc:
        print(f"[DIRECTOR] Hook call ignored: {exc}")


def launch_cloud_chromium(playwright_obj: Any) -> tuple[Any, str]:
    """Tries ANGLE+SwiftShader first (best WebGL2 support on ubuntu-24.04), with fallback."""
    profiles = [
        (
            "angle-swiftshader",
            [
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--autoplay-policy=no-user-gesture-required",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
            ],
        ),
        (
            "angle-default",
            [
                "--use-gl=angle",
                "--enable-unsafe-swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--autoplay-policy=no-user-gesture-required",
            ],
        ),
    ]
    last_err: Exception | None = None
    for name, args in profiles:
        try:
            browser = playwright_obj.chromium.launch(headless=True, args=args)
            return browser, name
        except Exception as exc:
            last_err = exc
            print(f"[BROWSER] Profile '{name}' failed: {exc}")
    raise RuntimeError(f"Could not launch Chromium with WebGL2 support: {last_err}")


def capture_gameplay_video(
    game_url: str,
    resolved_beats: list[dict[str, Any]],
    total_frames: int,
    fps: int,
    out_w: int,
    out_h: int,
    render_scale: float,
    graphics_preset: str,
    capture_format: str,
    badge_default: str,
    raw_mp4: Path,
) -> dict[str, Any]:
    from playwright.sync_api import sync_playwright

    vp_w, vp_h = compute_even_viewport(out_w, out_h, render_scale)
    ffmpeg = require_binary("ffmpeg")

    in_codec = "mjpeg" if capture_format == "jpeg" else "png"
    vf_args = ["-vf", f"scale={out_w}:{out_h}:flags=lanczos"] if (vp_w != out_w or vp_h != out_h) else []

    ffmpeg_cmd = [
        ffmpeg, "-y",
        "-f", "image2pipe",
        "-vcodec", in_codec,
        "-r", str(fps),
        "-i", "-",
        *vf_args,
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-crf", "18",
        "-preset", "medium",
        str(raw_mp4),
    ]
    ffmpeg_proc = subprocess.Popen(
        ffmpeg_cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    dt_ms = 1000.0 / float(fps)
    held_keys: set[str] = set()
    page_errors: list[str] = []
    console_errors: list[str] = []
    frame_times_ms: list[float] = []
    warmup_times_ms: list[float] = []
    webgl_info: dict[str, Any] = {}
    browser_profile = "unknown"
    preset_applied: str | None = None
    wall_render_sec = 0.0

    try:
        with sync_playwright() as p:
            browser, browser_profile = launch_cloud_chromium(p)
            context = browser.new_context(
                viewport={"width": vp_w, "height": vp_h},
                device_scale_factor=1,
                has_touch=False,
                is_mobile=False,
                bypass_csp=True,
            )
            page = context.new_page()
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )
            page.add_init_script(VIRTUAL_CLOCK_JS)

            print(
                f"[CAPTURE] Loading {game_url} | Viewport {vp_w}x{vp_h} -> Output {out_w}x{out_h} "
                f"| Profile: {browser_profile} | Format: {capture_format}"
            )
            page.goto(game_url, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_selector("#app", timeout=30000)
            time.sleep(1.5)

            # Guarantee desktop layout (#rotateOverlay never triggers) and skip splash
            page.evaluate("""() => {
              document.documentElement.classList.remove('mob');
              const skip = document.getElementById('splashSkip');
              if (skip) {
                skip.classList.remove('locked');
                skip.click();
              }
            }""")
            time.sleep(1.0)

            preset_applied = try_select_graphics_preset(page, graphics_preset)

            if page.locator(".bigPlay").is_visible():
                page.click(".bigPlay", force=True)
            else:
                page.evaluate("() => { const b = document.querySelector('.bigPlay'); if (b) b.click(); }")

            # Wait for WebGL2 scene & procedural city generation on software renderer
            time.sleep(2.2)

            # Focus canvas & enable Zen HUD (H)
            page.evaluate("() => { const c = document.getElementById('view'); if (c) c.focus(); }")
            is_zen = page.evaluate("() => document.getElementById('app')?.classList.contains('zen') || false")
            if not is_zen:
                page.keyboard.press("h")
                time.sleep(0.2)
                is_zen = page.evaluate("() => document.getElementById('app')?.classList.contains('zen') || false")
                if not is_zen:
                    page.evaluate("() => document.getElementById('app')?.classList.add('zen')")

            # Verify WebGL2 compatibility without locking #view
            webgl_info = page.evaluate(WEBGL2_PROBE_JS)
            print(f"[WEBGL2] Probe result: {json.dumps(webgl_info)}")
            if not webgl_info.get("ok"):
                raise RuntimeError(f"WebGL2 compatibility check failed: {webgl_info}")
            if webgl_info.get("errorOverlayVisible"):
                raise RuntimeError("URBAN HAVOC #error overlay is visible after boot — WebGL2/runtime error.")
            if not webgl_info.get("testSandboxActive"):
                raise RuntimeError("Safety check failed: __UH_TEST_SANDBOX is not active (?test missing).")
            if int(webgl_info.get("viewWidth", 0)) <= 0 or int(webgl_info.get("viewHeight", 0)) <= 0:
                raise RuntimeError(f"Canvas #view has invalid dimensions: {webgl_info}")

            # Inject responsive 1080x1920 safe-zone overlay
            page.evaluate(f"({OVERLAY_BOOTSTRAP_JS})({vp_w})")

            # Lock virtual clock seamlessly before warm-up & capture
            page.evaluate("window.__UH_LOCK_CLOCK__()")

            # Warm-up & software-rendering performance benchmark (12 virtual frames)
            for _ in range(12):
                tw0 = time.perf_counter()
                page.evaluate(f"window.__UH_STEP_FRAME__({dt_ms:.6f})")
                warmup_times_ms.append((time.perf_counter() - tw0) * 1000.0)

            warmup_median = statistics.median(warmup_times_ms)
            print(
                f"[PERF] Warm-up software render median: {warmup_median:.1f} ms/frame "
                f"(est. render time for {total_frames} frames: ~{(warmup_median * total_frames) / 1000.0:.0f}s)"
            )

            active_beat_idx = -1
            fired_taps: set[tuple[int, int]] = set()
            t0_wall = time.perf_counter()

            shot_kwargs: dict[str, Any] = (
                {"type": "jpeg", "quality": 95} if capture_format == "jpeg" else {"type": "png"}
            )

            for frame in range(total_frames):
                tf0 = time.perf_counter()
                t_sec = frame / float(fps)

                beat_idx = len(resolved_beats) - 1
                for i, b in enumerate(resolved_beats):
                    if b["start_sec"] <= t_sec < b["end_sec"]:
                        beat_idx = i
                        break
                beat = resolved_beats[beat_idx]
                beat_local_sec = max(0.0, t_sec - beat["start_sec"])

                if beat_idx != active_beat_idx:
                    for k in list(held_keys):
                        page.keyboard.up(k)
                        held_keys.remove(k)
                    active_beat_idx = beat_idx
                    apply_director_commands(page, beat.get("director"))

                desired_holds: set[str] = set()
                for act_idx, act in enumerate(beat.get("inputs") or []):
                    key = act.get("key")
                    if not key:
                        continue
                    if act.get("hold"):
                        desired_holds.add(key)
                    elif "hold_from" in act or "hold_to" in act:
                        h_from = float(act.get("hold_from", 0.0))
                        h_to = float(act.get("hold_to", beat["duration_sec"]))
                        if h_from <= beat_local_sec <= h_to:
                            desired_holds.add(key)
                    elif "tap_at" in act:
                        tap_t = float(act["tap_at"])
                        tap_id = (beat_idx, act_idx)
                        if beat_local_sec >= tap_t and tap_id not in fired_taps:
                            fired_taps.add(tap_id)
                            page.keyboard.press(key)

                for k in list(held_keys - desired_holds):
                    page.keyboard.up(k)
                    held_keys.remove(k)
                for k in list(desired_holds - held_keys):
                    page.keyboard.down(k)
                    held_keys.add(k)

                overlay_state = {
                    "beatId": beat["id"],
                    "badgeText": beat.get("badge_text") or badge_default,
                    "captionHtml": beat.get("caption_html") or "",
                    "subcaption": beat.get("subcaption") or "",
                    "metricBar": beat.get("metric_bar"),
                    "beatLocalSec": beat_local_sec,
                    "globalProgress": frame / float(max(1, total_frames - 1)),
                }
                page.evaluate(
                    "([dt, st]) => { window.__UH_STEP_FRAME__(dt); window.__UH_RENDER_OVERLAY__(st); }",
                    [dt_ms, overlay_state],
                )

                frame_bytes = page.screenshot(**shot_kwargs)
                assert ffmpeg_proc.stdin is not None
                ffmpeg_proc.stdin.write(frame_bytes)
                frame_times_ms.append((time.perf_counter() - tf0) * 1000.0)

                if frame % fps == 0 or frame == total_frames - 1:
                    elapsed = time.perf_counter() - t0_wall
                    pct = ((frame + 1) / total_frames) * 100.0
                    avg_ms = statistics.mean(frame_times_ms[-fps:])
                    print(
                        f"  Frame {frame + 1:4d}/{total_frames} ({pct:5.1f}%) "
                        f"| Beat: {beat['id']} | {avg_ms:5.1f} ms/frame | Elapsed: {elapsed:.1f}s",
                        flush=True,
                    )

            wall_render_sec = time.perf_counter() - t0_wall
            for k in list(held_keys):
                page.keyboard.up(k)
            browser.close()
    finally:
        if ffmpeg_proc.stdin:
            ffmpeg_proc.stdin.close()
        stderr_out = ffmpeg_proc.stderr.read().decode("utf-8", errors="ignore") if ffmpeg_proc.stderr else ""
        rc = ffmpeg_proc.wait()
        if rc != 0:
            raise RuntimeError(f"FFmpeg video encoding failed (exit {rc}):\n{stderr_out}")

    sorted_ms = sorted(frame_times_ms)
    p95_idx = min(len(sorted_ms) - 1, max(0, int(math.ceil(0.95 * len(sorted_ms))) - 1))
    perf = {
        "browser_profile": browser_profile,
        "viewport": [vp_w, vp_h],
        "output_resolution": [out_w, out_h],
        "render_scale": render_scale,
        "capture_format": capture_format,
        "graphics_preset_requested": graphics_preset,
        "graphics_preset_applied": preset_applied,
        "total_frames": total_frames,
        "target_fps": fps,
        "wall_render_sec": round(wall_render_sec, 2),
        "effective_capture_fps": round(total_frames / max(0.01, wall_render_sec), 2),
        "warmup_median_ms": round(statistics.median(warmup_times_ms), 2) if warmup_times_ms else 0.0,
        "frame_ms_min": round(sorted_ms[0], 2) if sorted_ms else 0.0,
        "frame_ms_median": round(statistics.median(sorted_ms), 2) if sorted_ms else 0.0,
        "frame_ms_mean": round(statistics.mean(sorted_ms), 2) if sorted_ms else 0.0,
        "frame_ms_p95": round(sorted_ms[p95_idx], 2) if sorted_ms else 0.0,
        "frame_ms_max": round(sorted_ms[-1], 2) if sorted_ms else 0.0,
        "page_errors": page_errors[:10],
        "console_errors": console_errors[:10],
    }

    return {"webgl2": webgl_info, "performance": perf}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="URBAN HAVOC Cloud 9:16 Reels/Shorts Renderer")
    parser.add_argument("--storyboard", type=Path, default=DEFAULT_STORYBOARD, help="Path to reel JSON storyboard")
    parser.add_argument("--game", type=Path, default=REPO_ROOT / "index.html", help="Path to URBAN HAVOC index.html")
    parser.add_argument("--output", type=Path, default=None, help="Output MP4 path")
    parser.add_argument("--telemetry", type=Path, default=None, help="Telemetry JSON output path")
    parser.add_argument("--timeline", type=Path, default=None, help="Resolved timeline JSON output path")
    parser.add_argument("--bgm", type=Path, default=DEFAULT_BGM, help="Optional background music MP3")
    parser.add_argument("--bgm-mode", choices=["auto", "file", "synth", "none"], default="auto")
    parser.add_argument("--voice", type=str, default=None, help="Override edge-tts voice")
    parser.add_argument("--fps", type=int, default=None, help="Override capture FPS (30 or 60)")
    parser.add_argument("--graphics-preset", type=str, default=None, help="Override graphics preset")
    parser.add_argument("--render-scale", type=float, default=None, help="Internal viewport scale (0.5, 0.67, 1.0)")
    parser.add_argument("--capture-format", choices=["jpeg", "png"], default="jpeg", help="Frame pipe codec")
    parser.add_argument("--smoke-test", action="store_true", help="Render only beat #1 (fast ~3-5s cloud CI check)")
    parser.add_argument("--dry-run", action="store_true", help="Validate storyboard without rendering")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    storyboard_path = args.storyboard.resolve()
    if not storyboard_path.exists():
        print(f"[ERROR] Storyboard not found: {storyboard_path}", file=sys.stderr)
        return 1

    data = json.loads(storyboard_path.read_text(encoding="utf-8"))
    validate_storyboard(data)

    beats_in = data["beats"][:1] if args.smoke_test else data["beats"]
    fps = int(args.fps or data.get("fps", 30))
    out_w = int(data.get("width", 1080))
    out_h = int(data.get("height", 1920))
    render_scale = float(args.render_scale if args.render_scale is not None else data.get("render_scale", 0.67))
    voice = args.voice if (args.voice and args.voice != "storyboard-default") else data.get("voice", "en-IN-PrabhatNeural")
    rate = data.get("rate", "+0%")
    pitch = data.get("pitch", "+0Hz")
    graphics_preset = args.graphics_preset or data.get("graphics_preset", "High")
    bgm_volume = float(data.get("bgm_volume", 0.15))
    badge_default = data.get("badge_default", "URBAN HAVOC • 1.2 MB")
    end_pad_sec = float(data.get("end_pad_sec", 0.35))
    use_director = bool(data.get("use_director", False))

    output_mp4 = (
        args.output.resolve()
        if args.output
        else (DEFAULT_OUTPUT_DIR / f"{storyboard_path.stem}.mp4").resolve()
    )
    telemetry_path = (
        args.telemetry.resolve()
        if args.telemetry
        else output_mp4.with_suffix(".telemetry.json")
    )

    if args.dry_run:
        vp_w, vp_h = compute_even_viewport(out_w, out_h, render_scale)
        print(f"[DRY-RUN] Storyboard valid: {storyboard_path.name} ({len(beats_in)} beats)")
        print(f"[DRY-RUN] Viewport: {vp_w}x{vp_h} -> Output: {out_w}x{out_h} @ {fps} FPS | Voice: {voice}")
        return 0

    game_html = args.game.resolve()
    if not game_html.exists():
        print(f"[ERROR] index.html not found at: {game_html}", file=sys.stderr)
        return 1

    require_binary("ffmpeg")
    require_binary("ffprobe")

    with tempfile.TemporaryDirectory(prefix="uh_cloud_reel_") as tmp:
        work_dir = Path(tmp)

        print(f"[TTS] Synthesizing {len(beats_in)} beat(s) with {voice}...")
        resolved_beats = asyncio.run(
            synthesize_beats_async(beats_in, voice=voice, rate=rate, pitch=pitch, work_dir=work_dir)
        )

        cursor = 0.0
        for b in resolved_beats:
            b["start_sec"] = round(cursor, 4)
            cursor += b["duration_sec"]
            b["end_sec"] = round(cursor, 4)

        total_duration_sec = round(cursor + end_pad_sec, 4)
        total_frames = int(round(total_duration_sec * fps))
        print(f"[TIMELINE] Total duration: {total_duration_sec:.2f}s ({total_frames} frames @ {fps} FPS)")

        output_mp4.parent.mkdir(parents=True, exist_ok=True)
        timeline_payload = {
            "storyboard": storyboard_path.name,
            "title": data.get("title"),
            "voice": voice,
            "fps": fps,
            "expected_width": out_w,
            "expected_height": out_h,
            "total_duration_sec": total_duration_sec,
            "total_frames": total_frames,
            "smoke_test": bool(args.smoke_test),
            "beats": [
                {k: v for k, v in b.items() if k != "audio_path"} for b in resolved_beats
            ],
        }
        timeline_path = (
            args.timeline.resolve() if args.timeline else output_mp4.with_suffix(".timeline.json")
        )
        timeline_path.write_text(json.dumps(timeline_payload, indent=2), encoding="utf-8")

        master_vo = work_dir / "master_vo.wav"
        build_master_voiceover(resolved_beats, total_duration_sec, master_vo)

        httpd, port = start_local_server(game_html.parent)
        query = "?test&reel=1" if use_director else "?test"
        game_url = f"http://127.0.0.1:{port}/{game_html.name}{query}"

        raw_mp4 = work_dir / "raw_video.mp4"
        try:
            capture_stats = capture_gameplay_video(
                game_url=game_url,
                resolved_beats=resolved_beats,
                total_frames=total_frames,
                fps=fps,
                out_w=out_w,
                out_h=out_h,
                render_scale=render_scale,
                graphics_preset=graphics_preset,
                capture_format=args.capture_format,
                badge_default=badge_default,
                raw_mp4=raw_mp4,
            )
        finally:
            httpd.shutdown()
            httpd.server_close()

        bgm_source = mux_final_mp4(
            raw_video=raw_mp4,
            master_vo=master_vo,
            bgm_mode=args.bgm_mode,
            bgm_path=args.bgm if args.bgm else None,
            bgm_volume=bgm_volume,
            total_duration_sec=total_duration_sec,
            work_dir=work_dir,
            final_output=output_mp4,
        )

    telemetry = {
        **capture_stats,
        "timeline": {
            "storyboard": storyboard_path.name,
            "voice": voice,
            "bgm_source": bgm_source,
            "total_duration_sec": total_duration_sec,
            "total_frames": total_frames,
            "beat_count": len(resolved_beats),
        },
        "output_mp4": str(output_mp4),
    }
    telemetry_path.write_text(json.dumps(telemetry, indent=2), encoding="utf-8")
    print(f"[DONE] Rendered {output_mp4} and saved telemetry to {telemetry_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
