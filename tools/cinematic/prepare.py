"""Build a capture-only game copy; no production file writes."""
from pathlib import Path
import shutil, subprocess, sys, hashlib
HERE=Path(__file__).resolve().parent
def prepare(repo, dest):
    repo,dest=Path(repo).resolve(),Path(dest).resolve()
    if dest.exists(): raise ValueError('Capture directory already exists')
    for name in ('src','assets'): shutil.copytree(repo/name,dest/name)
    f=dest/'src/13_application.js'
    s=f.read_text()
    anchor=' requestAnimationFrame(()=>setTimeout(boot,60));'
    cam='   cam=gameplayCamera(dt);'
    if s.count(anchor)!=1 or s.count(cam)!=1: raise ValueError('Unsupported game source: expected v14.2.2 anchors')
    s=s.replace(anchor,(HERE/'director.js').read_text()+'\n'+anchor)
    s=s.replace(cam,cam+'''
   if(uhCinemaCamera && mode==='PLAYING'){
      const d=uhCinemaCamera,p=player(),v=walker?0:Math.abs(s.actual||0),a=p.yaw+d.angle+d.orbit*d.t;
      const y=walker?p.groundY+p.y:p.y;
      const look=d.look,anchor=[p.x,y+(walker?1.3:2.5),p.z];
      const wanted=[p.x+Math.sin(a)*d.distance,y+d.height,p.z+Math.cos(a)*d.distance];
      cam={eye:applyProbe(anchor,wanted,cameraProbe(anchor,wanted)),at:[p.x-Math.sin(p.yaw)*look,y+(walker?1.2:1.9),p.z-Math.cos(p.yaw)*look]};
   }''')
    paint='    paint(dt);\n    SmoothSim.restore(interpSaved);'
    if s.count(paint)!=1: raise ValueError('Unsupported playback anchor')
    s=s.replace(paint,'    if(!window.__UH_CINEMA?.skipPaint)paint(dt);\n    SmoothSim.restore(interpSaved);')
    s=s.replace('AirOps.draw(cam,q);','if(!uhCinemaCamera)AirOps.draw(cam,q);')
    f.write_text(s)
    subprocess.run([sys.executable,str(dest/'src/build.py')],check=True)
    subprocess.run([sys.executable,str(dest/'src/build.py'),'--check'],check=True)
    return dest/'index.html'
