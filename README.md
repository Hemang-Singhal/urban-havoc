# URBAN HAVOC v14.2.2 — Public Release Edition

A single-player, stylised 3D open-world arcade driving and fictional urban action game. Explore Harbour Metropolis, take taxi fares, race, perform stunts, unlock vehicles and try air missions.

![Original promotional artwork — Developed by Hemang Singhal](assets/cover.webp)

**Developed by Hemang Singhal.** The cover is illustrative promotional artwork. [Actual gameplay screenshot](assets/gameplay.png).

## Play
- **Offline:** open `index.html` in desktop Chrome or Edge with WebGL 2 available. No extraction is needed for the separately supplied standalone HTML.
- **Online:** host the unchanged `index.html` on a static site. The first load needs a connection. A downloaded copy works offline; a fresh offline reload of a hosted URL is not guaranteed.
- No installation, backend, account, paid currency or external game dependencies.
- Keyboard and mouse are recommended. Touch and gamepad support are inherited, but not fully validated in this release.
- In Settings, use the graphics preset that works for your machine. 60 FPS is a design target, not a measured guarantee.

## Controls
| Action | Default |
|---|---|
| Drive / move | WASD or arrows |
| Nitro / sprint | Shift |
| Drift / jump | Space |
| Enter / exit vehicle | E |
| Horn / context | F |
| Camera | C |
| Map | M |
| Pause / return | Esc |
| Full controls and remapping | F1 / Settings |

Some controls depend on the current vehicle, mode or context. See the in-game help for aircraft, combat and other specialised controls.

## Save and transfer
Settings → Export JSON generates a local file. Import JSON replaces current progress after confirmation. Export first before moving devices, renaming a local HTML, clearing browser data or switching from a file to GitHub Pages. Browser storage is origin-specific; files and hosted builds do not automatically share storage. v14.2.2 retains the schema-7 profile and historical migration support. Backups are local, not cloud backups.

## Publish (preflight)
1. Review `LICENSE.md`, `DISCLAIMER.md`, `PRIVACY.md`, `KNOWN_ISSUES.md` and `RELEASE_CHECKLIST.md`. The project title is **not independently cleared**; a preliminary search found overlapping public uses. Confirm the intended release name before public launch.
2. Create a new public GitHub repository. On the Code tab, use Add file → Upload files. Extract this ZIP and upload its **contents**, with `index.html` and `.nojekyll` at repository root. Do not upload private saves or previous builds.
3. In Settings → Pages, use Deploy from a branch → main → /(root) → Save. Wait for deployment, then open the actual site URL.
4. Check the live site, including JSON export/import. GitHub's own hosting and account policies apply; the game has no custom server.
5. Optional: attach the separate standalone HTML to a GitHub Release. Do not use the ZIP itself as the Pages entry point.

The release is technically static-host ready; it has **not** been published to GitHub or tested on that actual HTTPS origin.

## Developer source
`src/` contains complete editable source: HTML template, CSS, bootstrap, ordered JavaScript subsystem files and a standard-library-only build script. They are ordered concatenation modules rather than ES imports to retain the original shared lexical scope, so standalone file loading works. The application/controller remains a large inherited module. `python src/build.py` recreates the single HTML; `python src/build.py --check` checks byte equality. These commands are only for contributors; players need no Python or tooling.

`tests/` includes recorded Chromium results, independent test runner scripts and static checks. The integration runner takes a private local copy of v14.1 for save migration testing; the complete old build is not bundled; the original approved creator artwork is included. See TEST_REPORT.md for limitations.

## Content
All activity is simulated; all currency is virtual. Fictional arcade combat and police pursuits are included. No affiliation with any other developer, game, agency or vehicle maker is intended.
