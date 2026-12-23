# URBAN HAVOC Cinematic Trailer Factory 2.0
For v14.2.2 GitHub repository. Adds a separate manual-only workflow. Nothing in the old reel workflow or production game is replaced.

## Install (GitHub web UI)
1. Extract the ZIP on your laptop. Open your urban-havoc repository, Code tab, at its ROOT.
2. Add file → Upload files. Drag the **tools** folder from the extracted ZIP (not the outer ZIP folder). Confirm GitHub shows tools/cinematic/... paths. Commit to main.
3. In your repository root choose Add file → Create new file. Type the exact path **.github/workflows/cinematic-reel.yml**. Open the supplied YAML in Notepad, copy its entire contents, paste into GitHub, Commit changes. (Dragging .github may fail because hidden.)
4. Actions → URBAN HAVOC — Cinematic Trailer Factory → Run workflow. First choose probe checked, 30 FPS, low graphics, 0.5 scale. This runs all game state checks without rendering the final MP4; it generates no artifact.
5. If green, run again with probe **unchecked**, 30 FPS, high, 0.67. Wait; close the tab or study. If the video is satisfactory, optionally try Ultra/60/1.0, which may be much slower or time out.
6. On success, open the run Summary, download the MP4 from Artifacts to Downloads; play it locally, then delete the artifact using its trash icon. Automatic expiration is one day. GitHub temporarily hosts it; a public repo's artifacts can be available to signed-in users with access to the repository. No social post or release is made. Browser download location is controlled by your browser settings.

## Included shots
34-ish seconds: military gate breach (actual APC, breakable barricade), helicopter boarding, takeoff, jet boarding, runway flight, tank boarding, nearby road combat, aerial finale. The editing intentionally cuts between locations and uses staged start conditions; it is a montage, not a continuous unmodified player session. The director uses real game physics and models. It checks each planned state and fails rather than publishing a misleading reel.

## Production safety
Workflow permissions contents: read; checkout credentials not persisted. Only files in tools/cinematic and the new workflow are added. The capture engine copies src/assets into its temporary directory, instruments JS there, rebuilds the private index with the existing build.py and checks the rebuild. Production SHA and git diff are checked; no game-side source changes are committed. Loopback only, test storage plus reel switch required. No external media, TTS, paid API, or social account. Dependencies install on GitHub only.

## Audio / editing
Original deterministic procedural soundtrack and telemetry-driven rotor/jet/ground engine approximations, impact sounds and transition accents. These are synthesized, not licensed recordings or the exact live game audio. No narration by design. Captions use a minimal animated layout, orbiting camera shots, cuts and contrast/saturation grading. No false marketing numbers. No claim that views/clicks are guaranteed.

## Timing
The old 10-second render took ~10 minutes on GitHub. A full reel can take significantly longer. 180-minute timeout is a ceiling, not an ETA. Public-repository standard runner usage is normally free subject to GitHub service/plan rules; no paid runners requested. Probe checks gameplay, not all-frame encoding. If any assertion fails, send the failing SHOT log here; do not delete the original workflow. Rendering is software WebGL2, so Ultra/60 may be impractical.

## Files
- render.py — capture/reel assembly and fail-closed checks
- prepare.py / director.js — isolated instrumentation and scene choreography
- storyboard.json — shot lengths/cameras/captions
- soundtrack.py — original audio synthesis
- verify.py — ffprobe and full decode validation
- requirements.txt — dependencies
