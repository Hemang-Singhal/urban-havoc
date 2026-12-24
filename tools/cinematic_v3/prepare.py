#!/usr/bin/env python3
"""
URBAN HAVOC — Cinematic Trailer Factory V3: Isolated Temporary Copy Builder
===========================================================================
Copies `src/` and `assets/` from the repository into a disposable temporary
directory, injects the strictly-guarded `?test&reel=1` cinematic director and
marker/HUD suppression hooks into the temporary `src/13_application.js`, and
rebuilds the temporary `index.html` using the game's own `src/build.py` so its
Content Security Policy SHA-256 script hashes remain 100% valid.

NEVER writes to or modifies any file inside the production repository.
"""

from __future__ import annotations

import argparse
import hashlib
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

ANCHOR_PATCHES: list[tuple[str, str]] = [
    # 1. Inject director.js just before boot() scheduling
    (
        " requestAnimationFrame(()=>setTimeout(boot,60));",
        "{DIRECTOR_JS}\n requestAnimationFrame(()=>setTimeout(boot,60));",
    ),
    # 2. Allow isolated environment override (Sunset / Night / Day) from G.ENVIRONMENTS
    (
        "let envObj=menu?{...G.ENVIRONMENTS.sunset,envKey:'sunset',label:'GOLDEN SUNSET'}:SkyClock.current(isPhoto?pCam.env:null);",
        "let envObj=__UH_V3_ENV(menu?{...G.ENVIRONMENTS.sunset,envKey:'sunset',label:'GOLDEN SUNSET'}:SkyClock.current(isPhoto?pCam.env:null));",
    ),
    # 3. Support smooth cinematic slow-motion speed ramps via uhCinemaState.timeScale
    (
        "let fScale=isAnyRaceActive()?1:FocusFX.step(dt),simDt=dt*fScale;",
        "let fScale=(isAnyRaceActive()?1:FocusFX.step(dt))*(uhCinemaActive?uhCinemaState.timeScale:1),simDt=dt*fScale;",
    ),
    # 4. Cinematic anti-clipping camera override (with full 9:16 vehicle framing)
    (
        "cam=gameplayCamera(dt);",
        "cam=__UH_V3_CAMERA(gameplayCamera(dt),dt);",
    ),
    # 5. Dynamic FOV control during cinematic capture
    (
        "const fov=isPhoto?pCam.fov:menu?Math.PI*.31:(Math.PI*(60+(walker?Math.min(5,Math.abs(s.v)/9):Math.min(10,Math.abs(s.actual||0)/5.2)+(camMode===CAM_HOOD?10:0))+boostView*8+Fever.kick*5*(Controls.reduced?0:1))/180);",
        "const fov=(uhCinemaActive&&uhCinemaState.fovDeg)?(uhCinemaState.fovDeg*Math.PI/180):(isPhoto?pCam.fov:menu?Math.PI*.31:(Math.PI*(60+(walker?Math.min(5,Math.abs(s.v)/9):Math.min(10,Math.abs(s.actual||0)/5.2)+(camMode===CAM_HOOD?10:0))+boostView*8+Fever.kick*5*(Controls.reduced?0:1))/180));",
    ),
    # 6. Controlled subtle roll support in r.begin
    (
        "r.begin(cam.eye,cam.at,fov,q,envObj,{vw:SmoothSim.vw,vh:SmoothSim.vh,roll:isPhoto?pCam.roll:0,",
        "r.begin(cam.eye,cam.at,fov,q,envObj,{vw:SmoothSim.vw,vh:SmoothSim.vh,roll:(uhCinemaActive&&uhCinemaState.camera)?uhCinemaState.rollRad:(isPhoto?pCam.roll:0),",
    ),
    # 7. FIX V2 ARTIFACT: Suppress giant cream ground searchlight circle (`meshes.light` & `beam`) in cinema mode
    (
        "if(h.kind==='police'&&police&&police.stars>0){let me=Combat.who(),gy=Terrain.surface(me.x,me.z,0);r.draw(meshes.light,G.model(me.x,gy+.12,me.z,0));r.draw(meshes.beam,G.model(h.x,h.y-1.4,h.z,0));}",
        "if(!uhCinemaActive&&h.kind==='police'&&police&&police.stars>0){let me=Combat.who(),gy=Terrain.surface(me.x,me.z,0);r.draw(meshes.light,G.model(me.x,gy+.12,me.z,0));r.draw(meshes.beam,G.model(h.x,h.y-1.4,h.z,0));}",
    ),
    # 8. FIX V2 ARTIFACT: Suppress floating enemy targeting diamonds (`meshes.mark`) in cinema mode
    (
        "if(mk)r.draw(mk,G.model(e.x,(e.groundY||0)+2.25+Math.sin(worldTime*4)*.05,e.z,worldTime*2));",
        "if(mk&&!uhCinemaActive)r.draw(mk,G.model(e.x,(e.groundY||0)+2.25+Math.sin(worldTime*4)*.05,e.z,worldTime*2));",
    ),
    # 9. Suppress distracting taxi pickup rings, passenger beams & chevrons in cinema mode
    (
        "if(activeTgt){",
        "if(activeTgt&&!uhCinemaActive){",
    ),
    # 10. Suppress floating coins/gems on roads in cinema mode
    (
        "for(let item of arcade.items)",
        "for(let item of (uhCinemaActive?[]:arcade.items))",
    ),
    # 11. Suppress non-cinematic world rings/kiosks/beacons while keeping rockets, shells, debris, smoke & enemies!
    (
        "Ops.draw(cam,q);HealHub.draw(cam,q);VehicleCare.draw(cam,q);SpeedTraps.draw(cam,q);StreetRace.draw(cam,q);AirOps.draw(cam,q);Empire.draw(cam,q);PoliceChopper.draw(cam,q);",
        "if(!uhCinemaActive){Ops.draw(cam,q);HealHub.draw(cam,q);VehicleCare.draw(cam,q);SpeedTraps.draw(cam,q);StreetRace.draw(cam,q);Empire.draw(cam,q);PoliceChopper.draw(cam,q);}AirOps.draw(cam,q);",
    ),
    # 12. Hide floating golden AirOps sky rings while preserving live AirOps missiles/rockets
    (
        "for(let sr of City.skyRings){\n    if(Math.hypot(sr.x-cam.eye[0],sr.z-cam.eye[2])>q.far*1.2)continue;",
        "for(let sr of (uhCinemaActive?[]:City.skyRings)){\n    if(Math.hypot(sr.x-cam.eye[0],sr.z-cam.eye[2])>q.far*1.2)continue;",
    ),
    # 13. Hide Wanted heli landing telegraph circle in cinema mode
    (
        "if(h.tele){let lm=Combat.getLanding();",
        "if(h.tele&&!uhCinemaActive){let lm=Combat.getLanding();",
    ),
    # 14. Fast-probe skipPaint toggle (avoids unnecessary WebGL draws during physics-only smoke checks)
    (
        "paint(dt);\n    SmoothSim.restore(interpSaved);",
        "if(!uhCinemaState.skipPaint)paint(dt);\n    SmoothSim.restore(interpSaved);",
    ),
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def prepare(repo: Path, dest: Path) -> Path:
    repo = Path(repo).resolve()
    dest = Path(dest).resolve()

    if dest == repo or repo in dest.parents and dest.name in ("src", "assets", "tests"):
        raise ValueError(f"Refusing to prepare inside protected production directory: {dest}")
    if dest.exists():
        raise ValueError(f"Isolated capture directory already exists: {dest}")

    for folder in ("src", "assets"):
        if not (repo / folder).is_dir():
            raise FileNotFoundError(f"Production folder missing in repo: {repo / folder}")
        shutil.copytree(repo / folder, dest / folder)

    app_file = dest / "src" / "13_application.js"
    director_src = (HERE / "director.js").read_text(encoding="utf-8")
    code = app_file.read_text(encoding="utf-8")

    for idx, (old, new) in enumerate(ANCHOR_PATCHES, start=1):
        cnt = code.count(old)
        if cnt != 1:
            raise ValueError(
                f"Source compatibility error: anchor #{idx} matched {cnt} times (expected 1): {old[:80]!r}"
            )
        replacement = new.replace("{DIRECTOR_JS}", director_src)
        code = code.replace(old, replacement, 1)

    app_file.write_text(code, encoding="utf-8")

    # Rebuild isolated index.html with fresh valid SHA-256 CSP hashes via the game's own build.py
    subprocess.run([sys.executable, str(dest / "src" / "build.py")], check=True)
    subprocess.run([sys.executable, str(dest / "src" / "build.py"), "--check"], check=True)
    return dest / "index.html"


def main() -> int:
    ap = argparse.ArgumentParser(description="Build isolated URBAN HAVOC V3 capture copy")
    ap.add_argument("--repo", type=Path, default=Path.cwd())
    ap.add_argument("--dest", type=Path, required=True)
    args = ap.parse_args()
    out_html = prepare(args.repo, args.dest)
    print(f"Prepared isolated V3 game: {out_html} (sha256={sha256_file(out_html)[:16]}...)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
