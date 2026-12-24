# URBAN HAVOC — Cinematic Trailer Factory V3 (Dhurandhar-Inspired Legendary Edition)

Isolated cloud-only trailer production pipeline for **URBAN HAVOC v14.2.2**. Launches the real game on GitHub-hosted `ubuntu-24.04` runners, directs 9 verified military gameplay shots, edits a frame-accurate 30-second (or 20-second) 1080×1920 vertical trailer, verifies every gameplay and media gate, and delivers a temporary 1-day MP4 artifact.

## Architecture
| Module | Role |
|---|---|
| `prepare.py` | Copies `src/` & `assets/` to a disposable temp folder, patches 14 exact anchors in temp `src/13_application.js`, and rebuilds valid CSP SHA-256 hashes with `src/build.py`. Production files are NEVER modified. |
| `director.js` | Loopback + `?test&reel=1` + `__UH_TEST_SANDBOX` guarded cinematic controller: anti-clipping 9:16 camera rigs, Sunset/Night `G.ENVIRONMENTS`, slow-mo ramps, authentic vehicle boarding/barricade breach/flight/tank combat, and `OfflineAudioContext` `EngineAudio` capture. |
| `capture.py` | Headless Chromium (ANGLE SwiftShader) capture orchestrator: `1280×720` self-test boot → 9:16 resize, native-rAF virtual clock, bounded CDP retries, JPEG SOF validation, ETA logging, and per-shot gameplay verification. |
| `edit.py` | FFmpeg post-production engine + Pillow monumental safe-zone title cards: dynamic breach-frame snap to `00:04.000`, Dhurandhar-inspired or Standard grading, restrained motion blur, impact vibration, 5-shot `0.5s` rapid montage, and Grand Finale lockup. |
| `audio_sync.py` | Silent default master, genuine captured gameplay-audio assembly, or user-supplied authorised audio waveform + spectral-flux percussion onset detection & beat alignment (`-14 LUFS`, `-1 dBTP`), plus local-only FFmpeg mixing helper. |
| `verify.py` | End-to-end QA verifier checking production immutability, self-test, WebGL2, all gameplay milestones, non-black frames, exact resolution/FPS/frame-count/duration, audio sync/headroom, `+faststart`, and zero-error decode. |

## Known Engine Limitations (Honest Disclosure)
- Uses URBAN HAVOC's real procedural low-poly WebGL2 models, PBR shaders, shadows, and particle effects rather than fabricated photorealistic renders.
- Software WebGL2 (`ANGLE SwiftShader`) on GitHub-hosted CPU runners renders substantially slower than a desktop GPU; **Preview / 30 FPS / High / 0.67 scale** is the default for fast, reliable completion inside the 120-minute job timeout. **60 FPS / Ultra / 1.0 scale** is supported for final masters when longer run time is acceptable.
- In-game audio is captured by replaying exact virtual-time `EngineAudio` API calls into `OfflineAudioContext`, which preserves pitch and sync under non-real-time virtual clock capture.

See `INSTALLATION_GUIDE.md` in the ZIP root for step-by-step GitHub beginner setup and `TEST_REPORT.md` for executed vs. pending test results.
