#!/usr/bin/env python3
"""
URBAN HAVOC — Cinematic Trailer Factory V3: Cloud Gameplay Capture Engine
=========================================================================
Builds a disposable isolated copy of URBAN HAVOC via `prepare.py`, launches it
on a loopback 127.0.0.1 HTTP server with `?test&reel=1`, verifies WebGL2 and the
game's own self-test, executes all directed military shots, captures validated
frames via CDP `Page.captureScreenshot` with bounded retries and timeout guards,
records genuine virtual-time `EngineAudio` WAVs via `OfflineAudioContext`, and
hands verified per-shot clips + telemetry to `edit.py`.

Zero writes to production files; original exception is always preserved.
"""

from __future__ import annotations

import argparse
import base64
import binascii
import functools
import hashlib
import http.server
import json
import math
import os
import shutil
import statistics
import struct
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from prepare import prepare, sha256_file


# Native-rAF-paced virtual clock (prevents SwiftShader compositor deadlock & timeout)
VIRTUAL_CLOCK_JS = r"""
(() => {
  const realRAF = window.requestAnimationFrame.bind(window);
  const realCAF = window.cancelAnimationFrame.bind(window);
  const realPerfNow = performance.now.bind(performance);
  const realDateNow = Date.now.bind(Date);

  let locked = false;
  let vNow = 0;
  let vDateBase = 0;
  let nextId = 100000;
  const queued = new Map();

  window.requestAnimationFrame = cb => {
    if (locked) {
      const id = ++nextId;
      queued.set(id, cb);
      return id;
    }
    return realRAF(ts => {
      if (locked) queued.set(++nextId, cb);
      else cb(ts);
    });
  };
  window.cancelAnimationFrame = id => {
    queued.delete(id);
    realCAF(id);
  };
  performance.now = () => (locked ? vNow : realPerfNow());
  Date.now = () => (locked ? Math.floor(vDateBase + vNow) : realDateNow());

  window.__UH_LOCK_CLOCK = () => {
    if (locked) return;
    vNow = realPerfNow();
    vDateBase = realDateNow() - vNow;
    locked = true;
  };
  window.__UH_STEP_FAST = dtMs => {
    if (!locked) window.__UH_LOCK_CLOCK();
    vNow += dtMs;
    const batch = Array.from(queued.values());
    queued.clear();
    for (const cb of batch) cb(vNow);
    return vNow;
  };
  window.__UH_STEP_FRAME = dtMs => new Promise((resolve, reject) => {
    if (!locked) window.__UH_LOCK_CLOCK();
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        reject(new Error('Native rAF step timed out after 15s'));
      }
    }, 15000);
    realRAF(() => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        vNow += dtMs;
        const batch = Array.from(queued.values());
        queued.clear();
        if (!batch.length) throw new Error('No animation frame callback queued');
        for (const cb of batch) cb(vNow);
        resolve(vNow);
      } catch (err) {
        reject(err);
      }
    });
  });
})();
"""

# Deterministic PRNG for reproducible traffic/particles in isolated capture sandbox
DETERMINISTIC_RNG_JS = r"""
(() => {
  let seed = 7312026;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
})();
"""

# Hide ALL non-canvas DOM layers during raw gameplay capture (titles are composited cleanly in edit.py)
CLEAN_VIEWPORT_JS = r"""
() => {
  const app = document.getElementById('app');
  const view = document.getElementById('view');
  if (!app || !view) throw new Error('Missing #app or #view');
  for (const el of Array.from(app.children)) {
    if (el !== view) el.style.setProperty('display', 'none', 'important');
  }
  document.getElementById('selftest')?.remove();
  document.documentElement.classList.remove('mob');
}
"""

WEBGL2_PROBE_JS = r"""
() => {
  const probe = document.createElement('canvas');
  probe.width = 16;
  probe.height = 16;
  const gl = probe.getContext('webgl2', { powerPreference: 'high-performance' });
  const view = document.getElementById('view');
  if (!gl) return { ok: false, reason: 'Offscreen WebGL2 returned null' };
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const info = {
    ok: true,
    version: gl.getParameter(gl.VERSION),
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    viewWidth: view ? view.width : 0,
    viewHeight: view ? view.height : 0,
    sandbox: window.__UH_TEST_SANDBOX === true,
    directorVersion: window.__UH_CINEMA_V3?.version || null,
  };
  const lose = gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();
  return info;
}
"""


def compute_viewport(scale: float, out_w: int = 1080, out_h: int = 1920) -> tuple[int, int]:
    """Computes an exact 9:16 even-dimension viewport for clean Lanczos upscaling."""
    scale = max(0.35, min(1.0, float(scale)))
    g = math.gcd(out_w, out_h)
    rw, rh = out_w // g, out_h // g
    step = 2 if (rw % 2 == 1 or rh % 2 == 1) else 1
    uw, uh = rw * step, rh * step
    mult = max(1, int(round((out_w * scale) / uw)))
    return min(out_w, mult * uw), min(out_h, mult * uh)


def validate_jpeg(data: bytes, expected_w: int, expected_h: int) -> None:
    """Validates JPEG SOI/EOI markers and exact SOF width/height before piping to FFmpeg."""
    if len(data) < 2048 or data[:2] != b"\xff\xd8" or data[-2:] != b"\xff\xd9":
        raise ValueError(f"Invalid or truncated JPEG frame (len={len(data)})")
    pos = 2
    while pos + 4 < len(data):
        if data[pos] != 0xFF:
            break
        while pos < len(data) and data[pos] == 0xFF:
            pos += 1
        if pos >= len(data):
            break
        marker = data[pos]
        pos += 1
        if marker in (0xDA, 0xD9):
            break
        if marker == 0x01 or (0xD0 <= marker <= 0xD7):
            continue
        if pos + 2 > len(data):
            break
        size = int.from_bytes(data[pos : pos + 2], "big")
        if size < 2 or pos + size > len(data):
            break
        if marker in {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}:
            if size < 8:
                break
            h, w = struct.unpack(">HH", data[pos + 3 : pos + 7])
            if (w, h) != (expected_w, expected_h):
                raise ValueError(f"JPEG dimension mismatch: {(w, h)} != {(expected_w, expected_h)}")
            return
        pos += size
    raise ValueError("JPEG frame lacks a valid SOF size marker")


def assert_shot_gameplay(shot: dict[str, Any], states: list[dict[str, Any]]) -> dict[str, Any]:
    """Verifies real gameplay outcomes for each shot — fails fast instead of hiding broken footage."""
    if not states:
        raise RuntimeError(f"Shot {shot['id']} produced zero simulation states")
    if any(st.get("mode") != "PLAYING" or not st.get("sandbox") for st in states):
        raise RuntimeError(f"Shot {shot['id']} lost PLAYING mode or ?test sandbox")

    a, b = states[0], states[-1]
    kind = shot["kind"]
    max_speed = max(float(st.get("speed", 0.0)) for st in states)
    max_alt = max(float(st.get("alt", 0.0)) for st in states)
    dist_moved = math.hypot(float(b["x"]) - float(a["x"]), float(b["z"]) - float(a["z"]))
    breach_idx = next((i for i, st in enumerate(states) if st.get("gate")), None)

    if kind == "arrival":
        if b["vehicle"] != "mil_apc" or dist_moved < 4.0:
            raise RuntimeError(f"Arrival shot did not move mil_apc cleanly (moved={dist_moved:.1f}m)")
    elif kind == "breach":
        if breach_idx is None:
            raise RuntimeError("Military barricade breach failed (City.barricades[1].broken remained false)")
        if b["vehicle"] != "mil_apc":
            raise RuntimeError(f"Breach ended in wrong vehicle: {b['vehicle']}")
    elif kind == "board_heli":
        if b["vehicle"] != "heli_mil":
            raise RuntimeError(f"Helicopter boarding failed (ended in {b['vehicle']})")
    elif kind == "heli_flight":
        if b["vehicle"] != "heli_mil" or max_alt < 6.0 or not any(st.get("fly") for st in states):
            raise RuntimeError(f"Helicopter flight failed (max_alt={max_alt:.1f}m)")
    elif kind == "jet_intro":
        if b["vehicle"] != "falcon_jet" or max_speed < 25.0:
            raise RuntimeError(f"Fighter jet intro failed (veh={b['vehicle']}, max_spd={max_speed:.1f})")
    elif kind == "jet_flight":
        if b["vehicle"] != "falcon_jet" or max_alt < 8.0 or not any(st.get("fly") for st in states):
            raise RuntimeError(f"Fighter jet flight failed (max_alt={max_alt:.1f}m, max_spd={max_speed:.1f})")
    elif kind == "board_tank":
        if b["vehicle"] != "tank":
            raise RuntimeError(f"Tank boarding failed (ended in {b['vehicle']})")
    elif kind == "tank_action":
        max_hits = max(int(st.get("hits", 0)) for st in states)
        max_dmg = max(int(st.get("damaged", 0)) for st in states)
        shells_fired = any(st.get("shellsFired") for st in states)
        if b["vehicle"] != "tank" or dist_moved < 10.0 or (max_hits < 1 and max_dmg < 1):
            raise RuntimeError(
                f"Tank combat action failed (moved={dist_moved:.1f}m, hits={max_hits}, damaged={max_dmg})"
            )
        if not shells_fired:
            raise RuntimeError("Tank cannon did not fire during tank_action")
    elif kind == "skyline":
        if b["vehicle"] != "falcon_jet" or max_alt < 50.0 or dist_moved < 30.0:
            raise RuntimeError(f"Skyline flight failed (alt={max_alt:.1f}m, moved={dist_moved:.1f}m)")

    return {
        "id": shot["id"],
        "kind": kind,
        "end_vehicle": b["vehicle"],
        "max_speed_mps": round(max_speed, 2),
        "max_alt_m": round(max_alt, 2),
        "distance_m": round(dist_moved, 2),
        "barricade_broken": breach_idx is not None,
        "barricade_breach_frame": breach_idx,
        "enemies_hit": max(int(st.get("hits", 0)) for st in states),
        "shells_fired": any(st.get("shellsFired") for st in states),
        "rockets_fired": any(st.get("rocketsFired") for st in states),
        "quality": b.get("quality"),
    }


def _cdp_screenshot_with_retry(
    ctx: Any,
    page: Any,
    cdp_holder: list[Any],
    vp_w: int,
    vp_h: int,
    frame_idx: int,
    retries: int = 3,
    stats: dict[str, int] | None = None,
) -> bytes:
    params = {"format": "jpeg", "quality": 93, "fromSurface": True, "captureBeyondViewport": False}
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            res = cdp_holder[0].send("Page.captureScreenshot", params)
            raw = base64.b64decode(res["data"], validate=True)
            validate_jpeg(raw, vp_w, vp_h)
            return raw
        except Exception as exc:
            last_err = exc
            if stats is not None:
                stats["cdp_retries"] += 1
            print(f"    [CDP] Frame {frame_idx} retry {attempt}/{retries}: {exc}", flush=True)
            if attempt < retries:
                try:
                    cdp_holder[0].detach()
                except Exception:
                    pass
                new_cdp = ctx.new_cdp_session(page)
                new_cdp.send("Page.enable")
                cdp_holder[0] = new_cdp
                time.sleep(0.25 * attempt)
    raise RuntimeError(f"CDP screenshot failed at frame {frame_idx} after {retries} retries") from last_err


def capture_storyboard(
    repo: Path,
    storyboard_path: Path,
    work_dir: Path,
    fps: int,
    preset: str,
    scale: float,
    capture_game_audio: bool,
    smoke_test: bool,
    chromium_path: str | None = None,
) -> dict[str, Any]:
    from playwright.sync_api import sync_playwright

    repo = repo.resolve()
    work_dir = work_dir.resolve()
    work_dir.mkdir(parents=True, exist_ok=True)
    orig_index_sha = sha256_file(repo / "index.html")

    sb = json.loads(storyboard_path.read_text(encoding="utf-8"))
    shots = sb["shots"]
    vp_w, vp_h = compute_viewport(scale, 1080, 1920)
    total_frames_all = sum(max(1, int(round(float(sh["capture_seconds"]) * fps))) for sh in shots)

    iso_game_dir = work_dir / "isolated_game"
    prepare(repo, iso_game_dir)

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(iso_game_dir))

    class QuietServer(http.server.ThreadingHTTPServer):
        allow_reuse_address = True

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            super().__init__(*args, directory=str(iso_game_dir), **kwargs)

        def log_message(self, fmt: str, *args: Any) -> None:
            return

    server = QuietServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/index.html?test&reel=1"

    clips_dir = work_dir / "raw_clips"
    audio_dir = work_dir / "game_audio"
    clips_dir.mkdir(parents=True, exist_ok=True)
    audio_dir.mkdir(parents=True, exist_ok=True)

    shot_reports: list[dict[str, Any]] = []
    frame_times_ms: list[float] = []
    cdp_stats = {"cdp_retries": 0}
    page_errors: list[str] = []
    webgl_info: dict[str, Any] = {}
    selftest_info: dict[str, Any] = {}

    try:
        with sync_playwright() as p:
            launch_args = [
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
                "--disable-backgrounding-occluded-windows",
            ]
            browser = p.chromium.launch(
                headless=True,
                executable_path=chromium_path or None,
                args=launch_args,
            )
            try:
                # Boot at 1280x720 so original game self-test executes identically to desktop
                ctx = browser.new_context(
                    viewport={"width": 1280, "height": 720},
                    device_scale_factor=1,
                    has_touch=False,
                    is_mobile=False,
                )
                page = ctx.new_page()
                page.set_default_timeout(90000)
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.add_init_script(VIRTUAL_CLOCK_JS)
                page.add_init_script(DETERMINISTIC_RNG_JS)

                print(f"[BOOT] Loading isolated game: {url}", flush=True)
                page.goto(url, wait_until="domcontentloaded", timeout=120000)
                page.wait_for_function("() => window.__UH_CINEMA_V3?.ready()", timeout=120000)
                page.wait_for_function("() => Array.isArray(window.__selfTestResult)", timeout=120000)

                selftest_info = page.evaluate("""() => {
                  const tests = window.__selfTestResult || [];
                  const failed = tests.filter(x => !x[1]).map(x => x[0]);
                  return { total: tests.length, passed: tests.length - failed.length, failed };
                }""")
                print(f"[BOOT] Self-test: {selftest_info['passed']}/{selftest_info['total']} passed", flush=True)
                if selftest_info["failed"]:
                    raise RuntimeError(f"Isolated game self-test failed: {selftest_info['failed']}")

                # Resize cleanly to vertical 9:16 capture viewport
                page.set_viewport_size({"width": vp_w, "height": vp_h})
                page.wait_for_function(
                    "([w, h]) => innerWidth === w && innerHeight === h",
                    arg=[vp_w, vp_h],
                    timeout=10000,
                )

                # Start Free Roam with requested graphics preset, hide HUD chrome, probe WebGL2
                start_state = page.evaluate("preset => window.__UH_CINEMA_V3.start(preset)", preset)
                page.evaluate(CLEAN_VIEWPORT_JS)
                webgl_info = page.evaluate(WEBGL2_PROBE_JS)
                print(
                    f"[GFX] WebGL2={webgl_info.get('renderer')} | Preset={start_state.get('quality')} | "
                    f"Viewport={vp_w}x{vp_h} -> 1080x1920 @ {fps} FPS",
                    flush=True,
                )
                if not webgl_info.get("ok") or not webgl_info.get("sandbox"):
                    raise RuntimeError(f"WebGL2/sandbox verification failed: {webgl_info}")

                page.evaluate("() => window.__UH_LOCK_CLOCK()")
                cdp = ctx.new_cdp_session(page)
                cdp.send("Page.enable")
                cdp_holder = [cdp]

                frames_done = 0
                dt_ms = 1000.0 / float(fps)

                for s_idx, shot in enumerate(shots):
                    sid = shot["id"]
                    dur_s = float(shot["capture_seconds"])
                    n_frames = max(1, int(round(dur_s * fps)))
                    clip_mp4 = clips_dir / f"{sid}.mp4"
                    clip_log = clips_dir / f"{sid}.ffmpeg.log"

                    init_st = page.evaluate("sh => window.__UH_CINEMA_V3.setup(sh)", shot)
                    print(
                        f"\n[SHOT {s_idx + 1}/{len(shots)}] {sid} ({dur_s:.2f}s, {n_frames}f, env={shot.get('env')}) "
                        f"start={init_st['vehicle']}@({init_st['x']},{init_st['z']})",
                        flush=True,
                    )

                    # Warm up 4 painted frames so GPU chunks & shaders compile cleanly
                    if smoke_test:
                        page.evaluate("() => { window.__UH_CINEMA_V3.setSkipPaint(true); window.__UH_STEP_FAST(16.667); }")
                    else:
                        page.evaluate("() => window.__UH_CINEMA_V3.setSkipPaint(false)")
                        for _ in range(4):
                            page.evaluate("dt => window.__UH_STEP_FRAME(dt)", dt_ms)

                    states: list[dict[str, Any]] = []
                    distinct_frames = 0
                    last_crc = None
                    t0_shot = time.perf_counter()

                    if smoke_test:
                        # Fast physics + state verification across ALL frames + 2 real painted CDP frames per shot
                        for f in range(n_frames):
                            t_sec = f / float(fps)
                            need_paint = f in (0, n_frames // 2, n_frames - 1)
                            st = page.evaluate(
                                """async ([t, dt, paint]) => {
                                    window.__UH_CINEMA_V3.setSkipPaint(!paint);
                                    window.__UH_CINEMA_V3.drive(t);
                                    if (paint) await window.__UH_STEP_FRAME(dt);
                                    else window.__UH_STEP_FAST(dt);
                                    return window.__UH_CINEMA_V3.state();
                                }""",
                                [t_sec, dt_ms, need_paint],
                            )
                            states.append(st)
                            if need_paint:
                                raw = _cdp_screenshot_with_retry(
                                    ctx, page, cdp_holder, vp_w, vp_h, f, retries=3, stats=cdp_stats
                                )
                                (clips_dir / f"{sid}_sample_{f:04d}.jpg").write_bytes(raw)
                                crc = binascii.crc32(raw)
                                if crc != last_crc:
                                    distinct_frames += 1
                                    last_crc = crc
                    else:
                        ffmpeg = shutil.which("ffmpeg")
                        if not ffmpeg:
                            raise RuntimeError("ffmpeg binary not found on PATH")
                        cmd = [
                            ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                            "-f", "image2pipe", "-framerate", str(fps), "-vcodec", "mjpeg", "-i", "-",
                            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                            "-pix_fmt", "yuv420p", "-an", str(clip_mp4),
                        ]
                        primary_exc: BaseException | None = None
                        with clip_log.open("wb") as err_f:
                            proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=err_f)
                            try:
                                for f in range(n_frames):
                                    tf0 = time.perf_counter()
                                    t_sec = f / float(fps)
                                    st = page.evaluate(
                                        """async ([t, dt]) => {
                                            window.__UH_CINEMA_V3.setSkipPaint(false);
                                            window.__UH_CINEMA_V3.drive(t);
                                            await window.__UH_STEP_FRAME(dt);
                                            return window.__UH_CINEMA_V3.state();
                                        }""",
                                        [t_sec, dt_ms],
                                    )
                                    states.append(st)
                                    raw = _cdp_screenshot_with_retry(
                                        ctx, page, cdp_holder, vp_w, vp_h, f, retries=3, stats=cdp_stats
                                    )
                                    crc = binascii.crc32(raw)
                                    if crc != last_crc:
                                        distinct_frames += 1
                                        last_crc = crc
                                    assert proc.stdin is not None
                                    proc.stdin.write(raw)
                                    f_ms = (time.perf_counter() - tf0) * 1000.0
                                    frame_times_ms.append(f_ms)
                                    frames_done += 1

                                    if f % max(1, fps) == 0 or f == n_frames - 1:
                                        med = statistics.median(frame_times_ms[-fps:])
                                        rem_s = ((total_frames_all - frames_done) * med) / 1000.0
                                        print(
                                            f"    f={f + 1:3d}/{n_frames} | {st['vehicle']:<10} | "
                                            f"v={st['speed']:5.1f}m/s | alt={st['alt']:5.1f}m | "
                                            f"{med:5.1f}ms/f | ETA~{rem_s/60.0:.1f}m",
                                            flush=True,
                                        )
                            except BaseException as exc:
                                primary_exc = exc
                                if proc.poll() is None:
                                    proc.terminate()
                                raise
                            finally:
                                try:
                                    if proc.stdin and not proc.stdin.closed:
                                        proc.stdin.close()
                                except BrokenPipeError:
                                    if primary_exc is None:
                                        raise
                                rc = proc.wait(timeout=90 if primary_exc is None else 10)
                                if primary_exc is None and rc != 0:
                                    raise RuntimeError(
                                        f"FFmpeg clip encode failed for {sid} (exit {rc}):\n"
                                        + clip_log.read_text(encoding="utf-8", errors="replace")
                                    )

                    if distinct_frames < 2:
                        raise RuntimeError(f"Shot {sid} captured frozen frames (distinct={distinct_frames})")

                    summary = assert_shot_gameplay(shot, states)
                    summary["frames"] = n_frames
                    summary["distinct_frames"] = distinct_frames
                    summary["wall_sec"] = round(time.perf_counter() - t0_shot, 2)
                    summary["clip_mp4"] = str(clip_mp4) if clip_mp4.exists() else None
                    summary["breach_sec"] = (
                        round(summary["barricade_breach_frame"] / float(fps), 4)
                        if summary["barricade_breach_frame"] is not None
                        else None
                    )

                    # Export genuine virtual-time EngineAudio WAV if requested
                    if capture_game_audio and not smoke_test:
                        wav_res = page.evaluate("dur => window.__UH_CINEMA_V3.renderRecordedAudioWav(dur)", dur_s)
                        wav_path = audio_dir / f"{sid}.wav"
                        wav_path.write_bytes(base64.b64decode(wav_res["base64Wav"]))
                        summary["game_audio_wav"] = str(wav_path)
                        summary["game_audio_events"] = int(wav_res.get("events", 0))
                    else:
                        summary["game_audio_wav"] = None
                        summary["game_audio_events"] = 0

                    shot_reports.append(summary)
                    print(f"[PASS] {sid}: {json.dumps({k: v for k, v in summary.items() if k not in ('clip_mp4', 'game_audio_wav')})}", flush=True)

                if page_errors:
                    raise RuntimeError(f"Uncaught browser page errors: {page_errors[:5]}")
                try:
                    cdp_holder[0].detach()
                except Exception:
                    pass
                ctx.close()
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        shutil.rmtree(iso_game_dir, ignore_errors=True)

    # Confirm production index.html was NEVER touched
    if sha256_file(repo / "index.html") != orig_index_sha:
        raise RuntimeError("CRITICAL: Production index.html SHA-256 changed during capture!")

    sorted_ms = sorted(frame_times_ms)
    p95 = sorted_ms[min(len(sorted_ms) - 1, int(math.ceil(0.95 * len(sorted_ms))) - 1)] if sorted_ms else 0.0
    manifest = {
        "schema_version": "3.0",
        "fps": fps,
        "preset": preset,
        "scale": scale,
        "viewport": [vp_w, vp_h],
        "smoke_test": smoke_test,
        "capture_game_audio": capture_game_audio,
        "original_index_sha256": orig_index_sha,
        "webgl2": webgl_info,
        "selftest": selftest_info,
        "performance": {
            "total_frames_captured": len(frame_times_ms),
            "median_ms_per_frame": round(statistics.median(sorted_ms), 2) if sorted_ms else 0.0,
            "p95_ms_per_frame": round(p95, 2),
            "cdp_retries": cdp_stats["cdp_retries"],
            "total_wall_sec": round(sum(x["wall_sec"] for x in shot_reports), 2),
        },
        "shots": shot_reports,
    }
    manifest_path = work_dir / "capture_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="URBAN HAVOC V3 Cloud Gameplay Capture")
    ap.add_argument("--repo", type=Path, default=Path.cwd())
    ap.add_argument("--storyboard", type=Path, default=HERE / "storyboard.json")
    ap.add_argument("--work-dir", type=Path, required=True)
    ap.add_argument("--fps", type=int, choices=[30, 60], default=30)
    ap.add_argument("--preset", choices=["low", "balanced", "high", "ultra"], default="high")
    ap.add_argument("--scale", type=float, choices=[0.5, 0.67, 1.0], default=0.67)
    ap.add_argument("--capture-game-audio", action="store_true")
    ap.add_argument("--smoke-test", action="store_true")
    ap.add_argument("--chromium", default=os.environ.get("CHROMIUM_PATH"))
    return ap.parse_args()


def main() -> int:
    args = parse_args()
    capture_storyboard(
        repo=args.repo,
        storyboard_path=args.storyboard,
        work_dir=args.work_dir,
        fps=args.fps,
        preset=args.preset,
        scale=args.scale,
        capture_game_audio=args.capture_game_audio,
        smoke_test=args.smoke_test,
        chromium_path=args.chromium,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
