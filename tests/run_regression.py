"""Run with developer-installed Playwright and Chromium; not required to play."""
import argparse,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument('--chromium',default=None)
a=p.parse_args()
html=(Path(__file__).resolve().parent.parent/'index.html').as_uri()
failed=False
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    for w,h in [(1280,720),(640,360),(1920,1080)]:
        page=b.new_page(viewport={'width':w,'height':h});errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(html+'?test',wait_until='domcontentloaded',timeout=60000)
        start=time.monotonic();out=None
        while time.monotonic()-start<60:
            out=page.evaluate('window.__selfTestResult || null')
            if out is not None:break
            page.wait_for_timeout(300)
        failures=[x for x in out if not x[1]] if out else ['NO RESULT']
        print(json.dumps({'version':'14.2.2','viewport':[w,h],'total':len(out) if out else None,'failed':failures,'errors':errors}),flush=True)
        failed|=bool(failures or errors)
        page.close()
    b.close()
raise SystemExit(int(failed))
