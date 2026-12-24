# URBAN HAVOC Cinematic Trailer Factory V3 — Test Report

**Honesty & Scope Statement:** Every check marked **PASS (Local Sandbox)** below was actually executed in this offline packaging environment against your real `URBAN_HAVOC_v14_2_2_GITHUB_FINAL.zip` archive. This sandbox does **not** have `chromium`, `playwright`, `ffmpeg`, or `ffprobe` installed; therefore, live headless Chromium WebGL2 rendering, real FFmpeg video encoding/muxing, and live GitHub Actions execution are explicitly marked **PENDING (Run on GitHub Actions)**. Zero test results are fabricated.

## 1. Local Sandbox Verification Results (Actually Executed)
| Test | Status | Evidence / Output |
|---|---|---|
| Python syntax (`py_compile` all 5 modules) | **PASS (Local Sandbox)** | `prepare.py`, `capture.py`, `edit.py`, `audio_sync.py`, `verify.py` |
| JavaScript structural & CSP audit (`director.js`) | **PASS (Local Sandbox)** | Balanced `{}/[]/()`, zero `eval`/`new Function`, loopback + `?test&reel=1` guard verified |
| Game source compatibility & isolated CSP rebuild (`prepare.py`) | **PASS (Local Sandbox)** | 14/14 unique anchors matched; `src/build.py --check` + `tests/static_check.py` PASS; production SHA unchanged (`94da3bac9a77...`) |
| Storyboard consistency (`storyboard.json`) | **PASS (Local Sandbox)** | 9 shots + 5 rapid montage cuts; exact sums: 30s=`30.000s`, 20s=`20.000s`; all refs valid |
| `capture.py` viewport, JPEG validator & gameplay gate unit tests | **PASS (Local Sandbox)** | Exact 9:16 viewports (`540x960`, `720x1280`, `1080x1920`), JPEG SOF0 pass/fail, breach guard verified |
| `edit.py` Pillow title cards, breach-frame snap & FFmpeg filtergraphs | **PASS (Local Sandbox)** | 8/8 RGBA `1080x1920` title cards rendered; breach auto-snapped to exact `00:04.000`; 30s (900f) & 20s (1200f) dry-runs PASS |
| `audio_sync.py` waveform percussion detection & beat alignment | **PASS (Local Sandbox)** | Detected 62 onsets, BPM=`119.7` (true 120.0), matched `7/7` impacts; local mix CLI verified |
| `verify.py` CLI interface check | **PASS (Local Sandbox)** | All flags and report schema verified |
| GitHub Actions YAML structure, inputs & security audit | **PASS (Local Sandbox)** | All 8 exact inputs & defaults verified; manual-only, `contents: read`, Playwright cache, 1-day artifact, `32` valid expressions |

## 2. Pending Cloud Verification (Execute Manually on GitHub Actions)
After uploading to GitHub (`main`), run **Actions → URBAN HAVOC — Cinematic Trailer Factory V3 (Legendary Edition) → Run workflow**:
1. **Smoke Test (`smoke_test: true`, `30 FPS`, `High`, `0.67`, `Silent`):**
   - Verifies live Chromium ANGLE SwiftShader boot, `106/106` self-test pass, WebGL2 probe, all 9 military shot mechanics (APC arrival, barricade breach, helicopter boarding + climb, jet boarding + takeoff/flight, tank boarding + cannon/NPC combat, skyline flight), non-frozen CDP sample frames, and unchanged production SHA-256.
2. **Preview Render (`smoke_test: false`, `Preview`, `30 FPS`, `High`, `0.67`, `Dhurandhar-inspired`, `Silent`, `30s`):**
   - Verifies full FFmpeg encoding, dynamic `00:04.000` barricade breach lock, Pillow monumental typography overlays, `00:25.0–00:27.5` rapid montage, `1080×1920` `h264/yuv420p`, exact `900` frames (`30.0s`), `+faststart`, zero-error decode, non-black frame `signalstats`, and 1-day downloadable artifact delivery.
3. **Optional Full / Gameplay Audio / Supplied Audio Runs:**
   - Test `Gameplay audio` (`OfflineAudioContext` `EngineAudio` export mastered to `-14 LUFS / -1 dBTP`) or `Full / 60 FPS / Ultra` once Preview is confirmed green.
