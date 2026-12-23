# URBAN HAVOC — Manual-Only Cloud Reel Factory (GitHub Actions)

100% cloud-based 9:16 Reels / Shorts generator running exclusively on GitHub-hosted Ubuntu runners (`ubuntu-24.04`) with **₹0 expenditure**, **zero local installations**, **zero local script execution**, **zero local rendering**, and **read-only repository permissions (`contents: read`)**.

## Strict Safety & Privacy Design
- **Manual one-click runs only:** All scheduled (`cron`) and automatic (`push`/`pull_request`) triggers are completely disabled.
- **No GitHub Releases & no external uploads:** Never creates GitHub Releases, never pushes commits, and never uploads videos to social media or external storage services.
- **Temporary 1-day artifact storage:** Finished MP4 videos are stored solely as temporary GitHub Actions artifacts (`retention-days: 1`) uploaded unzipped (`archive: false`) for direct browser download.
- **Production & save protection:** `index.html` and `src/` remain untouched; every run executes `src/build.py --check`, `tests/static_check.py`, SHA-256 immutability verification, and sandboxed `index.html?test` execution.

## One-Time Setup (100% in Your Browser)
1. Open `https://github.com/Hemang-Singhal/urban-havoc` in your browser.
2. Upload `.github/` and `tools/` from this ZIP to the root of the `main` branch via **Add file → Upload files**.
   - Do **not** modify or overwrite `index.html` or `src/`.
   - *(Optional)* Upload any royalty-free track to `tools/reel/bgm.mp3`, or select `bgm_mode: synth` for a ₹0 FFmpeg-synthesized ambient bed.

## How to Generate & Download a Reel (One Click)
1. Open the **Actions** tab in your GitHub repository.
2. Select **URBAN HAVOC — Cloud Reel Factory (Manual Only)** on the left sidebar.
3. Click **Run workflow**, select your storyboard (`reel_01.json`, `reel_02.json` Hinglish, or `reel_03.json`) and options, then click the green **Run workflow** button.
   - *Quick verification tip:* Run once with **`smoke_test_only: true`** (~45 seconds) to verify WebGL2 SwiftShader, AI narration, A/V sync, and frame contrast.
4. When the run turns green, open the run's **Summary** page and scroll down to **Artifacts**.
5. Click the artifact filename (e.g., `urban-havoc-reel_01-YYYYMMDD-run1.mp4`) — your browser will download the `.mp4` directly into your laptop's **Downloads** folder (no unzipping needed).

## How to Delete the Artifact Immediately After Downloading
1. Confirm the `.mp4` in your **Downloads** folder opens and plays cleanly.
2. On the same GitHub Actions run **Summary** page, look at the right side of the artifact row inside the **Artifacts** box.
3. Click the **trash can (Delete)** icon next to the `.mp4` artifact and confirm deletion.
4. *(Safety net)* Even if you forget, GitHub automatically purges the artifact after **1 day** (`retention-days: 1`).

## Automated Cloud Verification Gates
Every run writes a full pass/fail table directly to the GitHub Actions **Summary** page verifying:
1. **WebGL2 Compatibility:** Offscreen ANGLE SwiftShader WebGL2 probe (preserving the v14.2.1 `#view` fix), canvas dimensions > 0, `#error` hidden.
2. **Software-Rendering Performance:** Warm-up & full-run median/P95 ms/frame telemetry and total wall render time.
3. **Audio Synchronisation:** A/V duration drift `<= 150 ms`, beat timeline match, 48 kHz stereo AAC, non-silent `volumedetect`.
4. **Output Integrity:** Full zero-error FFmpeg decode pass, `1080×1920` `h264/yuv420p`, `+faststart` mobile playback layout, and non-blank luminance contrast across start/mid/end frames.
5. **Production & Save Safety:** `src/build.py --check`, `tests/static_check.py`, `index.html` SHA-256 unchanged, `git diff --exit-code index.html src/`, and `window.__UH_TEST_SANDBOX === true`.
