# Changelog — URBAN HAVOC Cinematic Trailer Factory V3 (Legendary Edition)

## [3.0.0] — Dhurandhar-Inspired Legendary Edition
### Fixed (All Previous V1/V2 & `video_1.mp4` Defects Resolved)
- **Eliminated giant cream/yellow ground searchlight circle:** Root-caused to `Wanted.draw()` (`meshes.light` 14 m disc in `C('fff6c8')`) in `src/13_application.js`; cleanly suppressed inside the isolated temporary copy when `?test&reel=1` is active.
- **Eliminated floating enemy markers, coins, taxi beams & world rings:** Suppressed `meshes.mark`, `activeTgt`, `arcade.items`, `City.skyRings`, `h.tele`, and hub rings in cinema mode while preserving live tank shells, air rockets, debris, smoke, shadows, reflections, and enemies.
- **Fixed vertical 9:16 vehicle cropping:** Recalculated exact horizontal FOV (`hFOV = 34.6°` at `vFOV = 58°` on 9:16) and upgraded all 9 shot camera rigs (`vFOV 62°–74°`, low-lead centering, full-span safe distances, downward skyline pitch, and native `cameraProbe` anti-clipping).
- **Fixed airport runway aircraft overlap:** Shifted `SKYRAZOR FIGHTER` ground roll (`x = -135, z = 2058`) and launch (`x = -110, z = 2058`) clear of parked `CLOUDWING T` (`-185, 2058`) and `SKYLINER 200` (`-185, 2084`).
- **Upgraded flat midday visuals to atmospheric Sunset & Neon Night lighting:** Uses URBAN HAVOC's own built-in `G.ENVIRONMENTS.sunset` and `G.ENVIRONMENTS.night` PBR lighting presets plus real cannon (`fireShell`) and rocket (`AirOps.fireRocket`) gameplay action.
- **Replaced harsh buzzing synth audio with clean Silent Master default + genuine `EngineAudio` capture + Authorised Audio Beat-Sync:** Records real virtual-time `EngineAudio` calls via `OfflineAudioContext` and adds NumPy spectral-flux percussion onset detection (`audio_sync.py`) with `-14 LUFS / -1 dBTP` mastering.
- **Prevented Playwright timeouts, CSP unsafe-eval errors, and slow installs:** Added native-rAF virtual clock pacing, bounded CDP retries with JPEG SOF dimension validation, primary-exception preservation, valid `src/build.py` SHA-256 CSP rebuilding, and Playwright browser caching (`actions/cache@v4`).

### Added
- Exact **30-second** (and **20-second**) Dhurandhar-inspired storyboard (`00:00–00:30` with `00:04.000`, `00:08.000`, `00:15.000`, `00:21.000`, `00:23.000`, `00:25.0–00:27.5` 5-shot rapid montage, and `00:27.5–00:30.0` Grand Finale).
- Pillow RGBA monumental title cards rendered strictly inside Reels/Shorts safe zones (`THE CITY HAS RULES.`, `BREAK THEM.`, `URBAN HAVOC`, `SKYRAZOR — FIGHTER JET`, `RULE THE SKIES.`, `IRON BRUTE`, `RULE THE STREETS.`, and `URBAN HAVOC / ONE CITY. NO LIMITS. / PLAY FREE — LINK IN BIO`).
- Comprehensive 8-input manual-only workflow `.github/workflows/cinematic-trailer-v3.yml` and full automated QA suite `verify.py`.
