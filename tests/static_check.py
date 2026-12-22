"""Static audit of generated artifact, no network access."""
from pathlib import Path
from html.parser import HTMLParser
import collections,hashlib,base64,re,json,subprocess,sys
root=Path(__file__).resolve().parent.parent
s=(root/'index.html').read_text()
class Scan(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.external=[];self.handlers=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k=='id':self.ids.append(v)
            if k in ('src','href','action') and v and not v.startswith(('data:','#')):self.external.append((tag,k,v))
            if k.startswith('on'):self.handlers.append((tag,k))
a=Scan();a.feed(s)
scripts=re.findall(r'<script>(.*?)</script>',s,re.S)
embedded=[base64.b64decode(m) for m in re.findall(r'data:image/[^;]+;base64,([A-Za-z0-9+/=]+)',s)]
legacy_hashes={'4a8cf76f79c3aa9ead926ed444ab18073ff06cec6b075639d28dc08a9cabd083','1ad2c19385351809da7d9106d08c96bd57ac00f1eed02593b68c2ff5e17ab45b','4c752348fc3fe00f8ee736c2d351c54cfa56322a6aa984ef1d05ffd87c5214bb'}
results={
 'two inline scripts':len(scripts)==2,
 'both script hashes present and policy placed before them':all("'sha256-"+base64.b64encode(hashlib.sha256(x.encode()).digest()).decode()+"'" in s[:s.index('<script>')] for x in scripts),
 'no duplicate element IDs':all(v==1 for v in collections.Counter(a.ids).values()),
 'no external src/href/action':not a.external,
 'no inline event attributes':not a.handlers,
 'no common network APIs or external web URLs in runtime':not re.search(r'https?://|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|serviceWorker',s,re.I),
 'no eval or new Function':not re.search(r'\beval\s*\(|new\s+Function\s*\(',s),
 'CSP connect-src none':"connect-src 'none'" in s,
 'no old real-world franchise reference':not re.search('crazy taxi',s,re.I),
 'original approved branded artwork and icons restored byte-for-byte':embedded==[(root/'assets'/x).read_bytes() for x in ['icon-32.png','icon-180.png','cover.webp']] and {hashlib.sha256(x).hexdigest() for x in embedded}==legacy_hashes,
 'creator intro and crest present':'HEMANG SINGHAL</b> PRESENTS' in s and 'class="splashCrest">HS' in s,
 'source rebuild exact':subprocess.run([sys.executable,str(root/'src'/'build.py'),'--check'],capture_output=True).returncode==0
}
print(json.dumps({'sha256':hashlib.sha256(s.encode()).hexdigest(),'checks':results},indent=2))
raise SystemExit(int(not all(results.values())))
