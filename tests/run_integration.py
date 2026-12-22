from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, json, time, threading, http.server, functools
import argparse,tempfile,shutil
parser=argparse.ArgumentParser();parser.add_argument('--chromium',default=None);parser.add_argument('--baseline',required=True,type=Path);parser.add_argument('--stress-seconds',type=int,default=60)
args=parser.parse_args()
release=Path(__file__).resolve().parent.parent
server_dir=tempfile.TemporaryDirectory()
root=Path(server_dir.name)
(root/'upload').mkdir()
shutil.copyfile(args.baseline,root/'upload'/'URBAN_HAVOC_v14_1_Final.html')
(root/'release').mkdir()
shutil.copyfile(release/'index.html',root/'release'/'index.html')
out=[]
def record(name,passed,detail=''):
 row={'test':name,'pass':bool(passed),'detail':str(detail)};out.append(row);print(json.dumps(row),flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*x):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':960,'height':600},accept_downloads=True)
 page=ctx.new_page();errors=[];external=[];csp=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:csp.append(m.text) if 'content security policy' in m.text.lower() else None)
 ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith((url,'file:','data:','blob:')) else (external.append(route.request.url),route.abort()))
 page.on('dialog',lambda d:d.accept())
 def click(sel):page.locator(sel).click(timeout=30000)
 def mode(m):page.locator(f'#app[data-mode="{m}"]').wait_for(timeout=60000)
 def ready(link):
  page.goto(link,wait_until='domcontentloaded',timeout=60000)
  page.locator('#splashSkip').click(timeout=30000)
  mode('MENU')
  page.locator('#play').wait_for(timeout=60000)
 try:
  ready(url+'/upload/URBAN_HAVOC_v14_1_Final.html');click('#menuSettings');mode('SETTINGS')
  with page.expect_download(timeout=30000) as d:click('#exportSave')
  prev=root/'v141_save.json';d.value.save_as(prev)
  data=json.loads(prev.read_text());record('v14.1 actual UI JSON export',data['schema']==7 and data['coins']==500,d.value.suggested_filename)
  ready(url+'/release/index.html');record('hosted v14.2.2 nested path boot',page.title().startswith('URBAN HAVOC v14.2.2'),page.title())
  click('#menuSettings');mode('SETTINGS')
  page.locator('#saveFile').set_input_files(str(prev));page.wait_for_timeout(500)
  record('hosted import v14.1 JSON', 'Imported' in page.locator('#saveMessage').inner_text(),page.locator('#saveMessage').inner_text())
  with page.expect_download(timeout=30000) as d:click('#exportSave')
  curr=root/'v142_save.json';d.value.save_as(curr)
  new=json.loads(curr.read_text());record('v14.2.2 export schema and version',new['schema']==7 and new['coins']==data['coins'] and '14_2_2' in d.value.suggested_filename,d.value.suggested_filename)
  page.locator('#saveFile').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"schema":999}'})
  page.wait_for_timeout(500);record('invalid file rejected without replacement','Invalid save file' in page.locator('#saveMessage').inner_text(),page.locator('#saveMessage').inner_text())
  page.locator('#tier').select_option('low');click('#settingsBack');mode('MENU')
  ready(url+'/release/index.html');record('hosted storage reload',page.locator('#menuCoins').inner_text().strip()=='500' and page.evaluate("!!localStorage.getItem('uh.progress.v7')"),'primary exists after reload')
  click('#menuSettings');mode('SETTINGS');record('non-default graphics preference persists',page.locator('#tier').input_value()=='low',page.locator('#tier').input_value());click('#settingsBack');mode('MENU')
  for k in range(2):
   for enter,back,m in [('menuGarage','garageBack','GARAGE'),('menuMap','mapBack','MAP'),('menuModes','modesBack','MODES'),('menuSettings','settingsBack','SETTINGS')]:
    click('#'+enter);mode(m);click('#'+back);mode('MENU')
  record('8 menu round-trip transitions',True)
  click('#play');mode('PLAYING')
  start=time.monotonic()
  for i in range(4):
   page.keyboard.down('w');page.wait_for_timeout(1600);page.keyboard.up('w')
   page.keyboard.down('a');page.wait_for_timeout(350);page.keyboard.up('a')
   page.keyboard.press('Escape');mode('PAUSED')
   page.keyboard.press('Escape');mode('PLAYING')
  record('real input driving & 4 pause/resume cycles',True,f'{time.monotonic()-start:.2f}s elapsed; software rendering')
  page.screenshot(path=str(release/'assets'/'gameplay.png'),timeout=30000)
  deadline=time.monotonic()+args.stress_seconds;cycles=0
  while time.monotonic()<deadline:
   page.keyboard.down('w');page.wait_for_timeout(900);page.keyboard.up('w')
   page.keyboard.down('a' if cycles%2==0 else 'd');page.wait_for_timeout(250);page.keyboard.up('a' if cycles%2==0 else 'd')
   cycles+=1
   if cycles%4==0:page.keyboard.press('Escape');mode('PAUSED');page.keyboard.press('Escape');mode('PLAYING')
   if errors:break
  record('bounded real-input stress route',not errors and time.monotonic()>=deadline,f'{args.stress_seconds}s target; {cycles} steering cycles; software GPU')
  page.keyboard.press('Escape');mode('PAUSED')
  record('page errors',not errors,errors);record('outside-origin requests',not external,external);record('CSP console violations',not csp,csp)
 except Exception as e:record('hosted UI integration sequence',False,repr(e));record('page errors',not errors,errors);record('CSP console violations',not csp,csp)
 finally:ctx.close()
 ctx=b.new_context(viewport={'width':960,'height':600},offline=True)
 page=ctx.new_page();offline_errors=[];page.on('pageerror',lambda e:offline_errors.append(str(e)))
 try:
  ready((release/'index.html').as_uri())
  record('standalone file:// boot with browser offline',True,page.title())
  click('#play');mode('PLAYING');page.keyboard.down('w');page.wait_for_timeout(1500);page.keyboard.up('w');page.keyboard.press('Escape');mode('PAUSED')
  record('offline driving and pause',not offline_errors,offline_errors)
 except Exception as e:record('offline drive',False,repr(e))
 ctx.close();b.close()
server.shutdown()
sys.exit(0 if all(x['pass'] for x in out) else 1)
