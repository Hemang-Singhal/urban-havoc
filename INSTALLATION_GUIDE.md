# URBAN HAVOC Cinematic Trailer Factory V3 — Beginner Installation Guide

Zero installations on your laptop. Everything runs for free on GitHub's cloud computers.

---

## Step 1: Unzip on Your Laptop
1. Download `URBAN_HAVOC_CINEMATIC_FACTORY_V3_LEGENDARY.zip`.
2. Right-click it → **Extract All**.
3. Inside, you will see:
   - `.github/workflows/cinematic-trailer-v3.yml`
   - `tools/cinematic_v3/` (all scripts & storyboard)
   - `INSTALLATION_GUIDE.md` & `CHANGELOG.md`
   *(Tip: On Windows, if `.github` looks hidden, open File Explorer → **View → Show → Hidden items**.)*

## Step 2: Upload `tools/cinematic_v3/` to GitHub
1. Open your repository (`https://github.com/Hemang-Singhal/urban-havoc`) on the **`main`** branch.
2. Click **Add file → Upload files**.
3. Drag the **`tools`** folder from inside the extracted folder (NOT the outer ZIP folder).
4. Verify the preview shows paths starting with `tools/cinematic_v3/...`.
5. Click **Commit changes** directly to `main`.
   *(Do **NOT** upload or modify `index.html`, `src/`, `assets/`, or `tests/` — your live game stays 100% untouched.)*

## Step 3: Add the GitHub Actions Workflow
*(GitHub's web uploader often ignores hidden `.github` folders, so paste it directly in 30 seconds:)*
1. Go back to your repo root → click **Add file → Create new file**.
2. In the filename box, type the exact path:
   ```
   .github/workflows/cinematic-trailer-v3.yml
   ```
3. Open `.github/workflows/cinematic-trailer-v3.yml` from your extracted ZIP in Notepad, select all (`Ctrl+A`), copy (`Ctrl+C`), and paste it into GitHub.
4. Click **Commit changes…** (twice).

## Step 4: Run a Fast 2-Minute Smoke Test First
1. Click the **Actions** tab at the top of your repo.
2. On the left menu, click **URBAN HAVOC — Cinematic Trailer Factory V3 (Legendary Edition)**.
3. Click **Run workflow**.
4. Leave all defaults (`Preview`, `30 FPS`, `High`, `0.67`, `Dhurandhar-inspired`, `Silent`, `30s`), check **Smoke test = true**, and click the green **Run workflow** button.
5. Wait for the green checkmark! Open the run Summary to confirm all 9 shots passed gameplay verification.

## Step 5: Render Your 30-Second Trailer & Download to Downloads
1. Click **Run workflow** again with **Smoke test = false** (keep defaults for your first 30s Preview render, or choose `Full` / `60` FPS / `Ultra` once verified).
2. You can close the browser tab while GitHub renders in the cloud.
3. When it finishes green, open the run → scroll down to **Artifacts** → click the `.mp4` filename.
4. Your browser saves the MP4 directly into your laptop's **Downloads** folder (no unzipping required!).

## Step 6: Delete the Temporary Artifact (Public Repo Privacy Notice)
- Because your repository is **public**, temporary GitHub Actions artifacts can be downloaded by signed-in GitHub users until deleted.
- Right after downloading and verifying playback on your laptop, click the **trash can (Delete)** icon next to the artifact row and confirm.
- As a backup safety net, GitHub automatically deletes the artifact after **1 day** (`retention-days: 1`). No GitHub Releases or social posts are ever created.

---

## Optional: Adding Your Authorised Music Track (e.g. Dhurandhar)
**Never commit copyrighted music into your public GitHub repository.** You have two completely legal, private options:

1. **Option 1 — Add Music in Instagram Reels / YouTube Shorts App (Easiest, Zero Tools):**
   - Download the **Silent** master MP4 (default mode). All major visual drops are already precision-locked at `00:04.0`, `00:08.0`, `00:15.0`, `00:21.0`, `00:23.0`, `00:25.0`, and `00:27.5`.
   - Select the licensed track directly inside Instagram Reels / YouTube Shorts audio picker and align the main beat drop to `00:08.0`.
2. **Option 2 — Private Local Mix (If you have FFmpeg on any PC):**
   ```bash
   ffmpeg -y -i "urban-havoc-v3-silent.mp4" -ss 0.00 -i "your-authorised-track.mp3"      -map 0:v:0 -map 1:a:0 -c:v copy      -af "atrim=0:30.00,asetpts=PTS-STARTPTS,afade=t=out:st=29.35:d=0.65,loudnorm=I=-14:TP=-1.0:LRA=9,alimiter=limit=0.891"      -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -shortest "urban-havoc-v3-final.mp4"
   ```
3. **Option 3 — Cloud Beat-Sync via Private Secret:**
   - In GitHub → **Settings → Secrets and variables → Actions → New repository secret**, create `SUPPLIED_AUDIO_B64` containing a base64 string of your authorised audio file (encrypted & hidden from public viewers), then run the workflow with `Audio mode = Supplied audio`.
