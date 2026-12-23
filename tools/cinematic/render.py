"""Cloud-only gameplay capture + deterministic editing."""
import argparse, base64, functools, hashlib, http.server, json, math, os, random, subprocess, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from prepare import prepare
from soundtrack import mix
HERE=Path(__file__).resolve().parent
CLOCK=r"""(()=>{const raf=requestAnimationFrame.bind(window),now=performance.now.bind(performance);let locked=false,t=0,id=100000,q=new Map();window.requestAnimationFrame=cb=>locked?(q.set(++id,cb),id):raf(ts=>{if(locked)q.set(++id,cb);else cb(ts)});const cancel=cancelAnimationFrame.bind(window);window.cancelAnimationFrame=i=>{q.delete(i);cancel(i)};performance.now=()=>locked?t:now();window.lockCinema=()=>{t=now();locked=true};window.stepCinemaFast=dt=>{t+=dt;let b=[...q.values()];q.clear();for(let cb of b)cb(t);return t};window.stepCinema=dt=>new Promise((resolve,reject)=>raf(()=>{try{t+=dt;let b=[...q.values()];q.clear();for(let cb of b)cb(t);resolve(t)}catch(e){reject(e)}}));})()"""
OVERLAY=r"""()=>{const app=document.getElementById('app'), view=document.getElementById('view');for(const el of app.children)if(el!==view)el.style.setProperty('display','none','important');let node=document.createElement('div');node.id='cinema';node.innerHTML='<div id="brand">URBAN <b>HAVOC</b><span> / GAMEPLAY</span></div><div id="copy"><i></i><div id="head"></div><div id="sub"></div></div>';document.body.append(node);let css=document.createElement('style');css.textContent='#cinema{position:fixed;inset:0;z-index:2147483647;pointer-events:none;color:#fff;font:900 4.6vw/1.04 Arial,sans-serif;text-shadow:0 2px 8px #000}#brand{position:absolute;top:7%;left:6%;font-size:2.25vw;letter-spacing:.13em}#brand b{color:#ffd14c}#brand span{font-size:1.65vw;color:#ddd;font-weight:400}#copy{position:absolute;top:72%;left:6%;right:12%;background:linear-gradient(90deg,#090b10c9,transparent);padding:2vw 1vw 2vw 2vw;border-left:0.5vw solid #ffd14c;transform-origin:left center}#head{font-size:6.3vw;letter-spacing:-.04em}#sub{font-size:3vw;letter-spacing:.05em;color:#ffd14c;margin-top:1.4vw}#copy i{display:none}';document.head.append(css);window.cinemaText=(q,t)=>{let c=document.querySelector('#copy');document.querySelector('#head').textContent=q.caption[0];document.querySelector('#sub').textContent=q.caption[1];c.style.opacity=Math.min(1,t*7,Math.max(0,(q.seconds-t)*5));c.style.transform='translateX('+((1-Math.min(1,t*6))*-3)+'vw)';};}"""
def run(cmd): subprocess.run([str(x) for x in cmd],check=True)
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def check(q, states):
    if not states: raise RuntimeError('No states for '+q['id'])
    a,b=states[0],states[-1]
    if any(x['mode']!='PLAYING' or not x['sandbox'] for x in states): raise RuntimeError('Gameplay/sandbox lost '+q['id'])
    kind=q['kind']
    if kind=='gate' and not b['gate']: raise RuntimeError('Gate not broken')
    if kind=='board' and b['vehicle']!=q['vehicle']: raise RuntimeError('Boarding failed '+q['id'])
    if kind in ('heli','jet','sky') and (not any(x['fly'] and x['alt']>4 for x in states) or b['alt']<4): raise RuntimeError('Flight failed '+q['id'])
    if kind=='tank' and (b['vehicle']!='tank' or not b['hits']): raise RuntimeError('Tank did not hit a staged enemy')
    if kind!='board' and math.hypot(b['x']-a['x'],b['z']-a['z'])<3 and abs(b['y']-a['y'])<3: raise RuntimeError('Movement failed '+q['id'])
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--repo',type=Path,default=Path.cwd());ap.add_argument('--output',type=Path,required=True);ap.add_argument('--fps',type=int,choices=[30,60],default=30);ap.add_argument('--scale',type=float,choices=[.5,.67,1.0],default=.67);ap.add_argument('--preset',choices=['low','balanced','high','ultra'],default='high');ap.add_argument('--probe',action='store_true',help='Simulate all shots without rendering frames; no publishable MP4');ap.add_argument('--chromium',default=os.environ.get('CHROMIUM_PATH'));args=ap.parse_args()
    repo=args.repo.resolve();args.output=args.output.resolve();args.output.parent.mkdir(parents=True,exist_ok=True)
    original=digest(repo/'index.html'); shots=json.loads((HERE/'storyboard.json').read_text())['shots'];fps=args.fps
    with tempfile.TemporaryDirectory(prefix='uh-cinema-') as td:
        tmp=Path(td);game=tmp/'game';prepare(repo,game)
        handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=game)
        server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler);threading.Thread(target=server.serve_forever,daemon=True).start()
        w=round(1080*args.scale/18)*18;h=w*16//9
        report=[]; clips=[]
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(headless=True,executable_path=args.chromium,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-sandbox','--disable-background-timer-throttling'])
                ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=False,is_mobile=False,bypass_csp=True)
                page=ctx.new_page();page.set_default_timeout(90000); page.add_init_script(CLOCK)
                page.add_init_script("(()=>{let s=731;Math.random=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}})()")
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(f'http://127.0.0.1:{server.server_port}/index.html?test&reel=1',wait_until='domcontentloaded',timeout=120000)
                page.wait_for_function("window.__UH_CINEMA?.ready()")
                page.wait_for_selector('#selftest',state='attached',timeout=120000)
                # Original game self-test runs only in disposable sandbox. Remove its overlay.
                page.evaluate("document.querySelector('#selftest')?.remove()")
                page.evaluate("p=>window.__UH_CINEMA.start(p)",args.preset)
                page.evaluate(OVERLAY);page.evaluate("lockCinema()")
                cdp=ctx.new_cdp_session(page)
                def frame():
                    for attempt in range(3):
                        try:
                            b=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':92,'fromSurface':True,'captureBeyondViewport':False})['data'])
                            if len(b)<2000 or b[:2]!=b'\xff\xd8': raise RuntimeError('Invalid screenshot')
                            return b
                        except Exception:
                            if attempt==2: raise
                            time.sleep(.3)
                for q in shots:
                    print('SHOT',q['id'],page.evaluate("q=>window.__UH_CINEMA.setup(q)",q),flush=True)
                    total=round(q['seconds']*fps);states=[]
                    clip=tmp/(q['id']+'.mp4');log=tmp/(q['id']+'.log')
                    with log.open('wb') as err:
                        proc=None if args.probe else subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','-','-vf','scale=1080:1920:flags=lanczos:out_range=tv,eq=contrast=1.06:saturation=1.09:brightness=-0.012','-c:v','libx264','-threads','3','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-color_range','tv','-an',str(clip)],stdin=subprocess.PIPE,stderr=err)
                        try:
                            # Warm-up paint frames without input to stream nearby meshes.
                            if args.probe:
                                page.evaluate("window.__UH_CINEMA.skipPaint=true;stepCinema(16.667)")
                            else:
                                for _ in range(4): page.evaluate("stepCinema(16.667)")
                            if args.probe:
                                states=page.evaluate("""([q,total,fps])=>{let out=[];window.__UH_CINEMA.skipPaint=true;for(let i=0;i<total;i++){window.__UH_CINEMA.drive(i/fps);stepCinemaFast(1000/fps);out.push(window.__UH_CINEMA.state());}return out;}""",[q,total,fps])
                                print('PROBE',q['id'],states[-1],flush=True)
                            for i in range(0 if args.probe else total):
                                t=i/fps
                                sample=not args.probe or i in (0,total//2,total-1)
                                st=page.evaluate("async ([q,t,dt,sample])=>{window.__UH_CINEMA.skipPaint=!sample;window.__UH_CINEMA.drive(t);cinemaText(q,t);if(sample)await stepCinema(dt);else stepCinemaFast(dt);return window.__UH_CINEMA.state()}",[q,t,1000/fps,sample])
                                states.append(st)
                                if proc: proc.stdin.write(frame())
                                elif i in (0,total//2,total-1): (args.output.parent/f"{q['id']}-{i}.jpg").write_bytes(frame())
                                if i%max(1,fps*2)==0:print(q['id'],i,total,st,flush=True)
                        except BaseException:
                            if proc: proc.kill();proc.wait()
                            raise
                        finally:
                            if proc and proc.stdin and not proc.stdin.closed:proc.stdin.close()
                        if proc and proc.wait()!=0: raise RuntimeError(log.read_text())
                    check(q,states)
                    if errors:raise RuntimeError('Browser error: '+str(errors[:4]))
                    report.append({'shot':q,'states':states});clips.append(clip)
                    print('PASS',q['id'],states[-1],flush=True)
                browser.close()
            if digest(repo/'index.html')!=original:raise RuntimeError('Production index changed')
            args.output.with_suffix('.json').write_text(json.dumps(report,indent=1))
            if args.probe:return
            concat=tmp/'concat.txt';concat.write_text(''.join("file '%s'\n"%c for c in clips))
            wav=tmp/'sound.wav';mix(report,fps,wav)
            run(['ffmpeg','-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',concat,'-i',wav,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest',args.output])
            run([os.sys.executable,HERE/'verify.py',args.output,str(fps),str(sum(round(q['seconds']*fps) for q in shots))])
        finally:server.shutdown()
if __name__=='__main__':main()
