# Optional `?reel=1` Director Hook (Strictly via `src/`)

The cloud pipeline works **out of the box** using automated keyboard controls (`W`, `Shift`, `Space`, `C`, `Z`) with **zero edits** to `src/` or `index.html`.

If you later want scripted teleports, instant vehicle swaps, time-of-day cuts, or orbital camera sweeps between beats:

1. **Never edit `index.html` directly.** Edit `src/13_application.js`.
2. Add a strictly guarded hook active **only** when `?reel=1` is in `location.search`:

```js
if (/[?&]reel=1(&|$)/.test(location.search)) {
  window.__UH_DIRECTOR = {
    setTimeOfDay(mode) {},
    setVehicle(vehicleId) {},
    teleport({ x, y, z, yaw }) {},
    setCamera({ pos, lookAt, fov }) {},
    setSlowMo(scale) {}
  };
}
```

3. Rebuild `index.html` via `python src/build.py` (which updates the SHA-256 CSP hashes automatically) and verify `python src/build.py --check` + `python tests/static_check.py`.
4. Set `"use_director": true` in any storyboard under `tools/reel/reels/` and trigger **Cloud Reel Factory** in GitHub Actions.
