"""Reassemble the self-contained offline game using only Python's standard library.
For maintainers; players can open index.html directly without any build step."""
from pathlib import Path
import base64,hashlib,json,argparse
src=Path(__file__).resolve().parent
root=src.parent
def data(name,mime):
    return 'data:image/'+mime+';base64,'+base64.b64encode((root/'assets'/name).read_bytes()).decode()
def render():
    boot=(src/'bootstrap.js').read_text()
    game=''.join((src/name).read_text() for name in json.loads((src/'manifest.json').read_text()))
    hashes=' '.join("'sha256-"+base64.b64encode(hashlib.sha256(x.encode()).digest()).decode()+"'" for x in (boot,game))
    values={'@@BOOTSTRAP@@':boot,'@@GAME@@':game,'@@STYLE@@':(src/'style.css').read_text(),'@@ICON32@@':data('icon-32.png','png'),'@@ICON180@@':data('icon-180.png','png'),'@@COVER@@':data('cover.webp','webp'),'@@SCRIPT_HASHES@@':hashes}
    s=(src/'template.html').read_text()
    for key,value in values.items():
        if key not in s: raise ValueError('Missing '+key)
        s=s.replace(key,value,1)
    return s.encode('utf-8')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
    result=render(); target=root/'index.html'
    if args.check:
        assert target.read_bytes()==result,'index.html differs from sources'
        print('PASS: exact reproduction',hashlib.sha256(result).hexdigest())
    else:
        target.write_bytes(result)
        print('Built',target)
