"""Loopback-only photo spool. Secrets/photos stay outside the web root and Git."""
import base64,io,json,os,secrets,sys,threading,time,urllib.request,urllib.parse,uuid
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
sys.path.insert(0,str(Path(__file__).parent/'vendor'))
import qrcode,qrcode.image.svg
RETENTION=7*86400
MAX_BYTES=10*1024*1024
DATA=Path(os.environ.get('LOCALAPPDATA',str(Path.home())))/'NeppuLandPhotoTest'
ROOT=Path(__file__).resolve().parents[2]
LOCK=threading.RLock()
TOKEN=secrets.token_urlsafe(32)
def read(path):
 return json.loads(path.read_text(encoding='utf-8-sig'))
def write(path,value):
 temp=path.with_suffix('.tmp');temp.write_text(json.dumps(value,ensure_ascii=False),encoding='utf-8');temp.replace(path)
def cleanup(now=None):
 now=time.time() if now is None else now
 for path in DATA.glob('*.json'):
  if path.name=='config.json':continue
  try:
   record=read(path)
   if record.get('expires',float('inf'))<=now:
    (DATA/(record['id']+'.jpg')).unlink(missing_ok=True);path.unlink(missing_ok=True)
  except (ValueError,KeyError,OSError):pass
def upload(record,config):
 body=json.dumps({'secret':config['secret'],'id':record['id'],'created':record['created'],'expires':record['expires'],'image':base64.b64encode((DATA/(record['id']+'.jpg')).read_bytes()).decode()}).encode()
 req=urllib.request.Request(config['endpoint'],data=body,headers={'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=90) as response:result=json.load(response)
 if not result.get('ok'):raise ValueError(result.get('error','Cloud rejected upload'))
 url=result['url'];parsed=urllib.parse.urlsplit(url)
 if parsed.scheme!='https' or parsed.hostname!='drive.google.com':raise ValueError('Unexpected cloud download URL')
 return url
def work_once():
 with LOCK:cleanup()
 config_path=DATA/'config.json'
 if not config_path.exists():return
 config=read(config_path)
 for path in DATA.glob('*.json'):
  if path.name=='config.json':continue
  with LOCK:
   if not path.exists():continue
   record=read(path)
   if record.get('url') or record.get('retryAt',0)>time.time():continue
  try:
   url=upload(record,config)
   with LOCK:
    if path.exists():record.update(url=url,state='ready',error='');write(path,record)
  except Exception:
   with LOCK:
    if path.exists():record.update(state='pending',error='上傳未完成，將自動重試；本機照片已保留。',retryAt=time.time()+60);write(path,record)
def worker():
 while True:
  try:work_once()
  except Exception:pass
  time.sleep(10)
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def end_headers(self):
  self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');super().end_headers()
 def json(self,status,value):
  body=json.dumps(value,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def valid_host(self):return self.headers.get('Host') in ('127.0.0.1:8770','localhost:8770')
 def do_GET(self):
  if not self.valid_host():self.send_error(403);return
  path=urllib.parse.urlsplit(self.path).path
  if path=='/api/photo-session':self.json(200,{'token':TOKEN,'configured':(DATA/'config.json').exists()});return
  if path.startswith('/api/photos/'):
   bits=path.split('/');ident=bits[3]
   if len(ident)!=32 or any(x not in '0123456789abcdef' for x in ident):self.send_error(404);return
   with LOCK:
    cleanup();p=DATA/(ident+'.json')
    if not p.exists():self.json(410,{'error':'照片已到期或不存在'});return
    record=read(p)
   if len(bits)==5 and bits[4]=='qr':
    if not record.get('url'):self.send_error(409);return
    qr=qrcode.QRCode(box_size=8,border=4);qr.add_data(record['url']);qr.make(fit=True);image=qr.make_image(image_factory=qrcode.image.svg.SvgPathImage);buffer=io.BytesIO();image.save(buffer);body=buffer.getvalue();self.send_response(200);self.send_header('Content-Type','image/svg+xml');self.end_headers();self.wfile.write(body);return
   self.json(200,record);return
  if path.startswith('/api/'):
   if path in ('/api/status','/api/frame'):
    try:
     with urllib.request.urlopen('http://127.0.0.1:8787'+path,timeout=12) as response:
      body=response.read();self.send_response(200);self.send_header('Content-Type',response.headers.get('Content-Type','application/json'));self.end_headers();self.wfile.write(body)
    except Exception:self.json(503,{'error':'Depth bridge unavailable'})
   else:self.send_error(404)
   return
  if any(x in urllib.parse.unquote(path).split('/') for x in ('photo-service','bridge','.git')):self.send_error(404);return
  super().do_GET()
 def do_POST(self):
  if not self.valid_host() or self.headers.get('Origin') not in ('http://127.0.0.1:8770','http://localhost:8770') or self.headers.get('X-Kiosk-Token')!=TOKEN:self.send_error(403);return
  if self.path!='/api/photos':self.send_error(404);return
  try:length=int(self.headers.get('Content-Length','0'))
  except ValueError:self.send_error(400);return
  if length<4 or length>MAX_BYTES:self.send_error(413);return
  body=self.rfile.read(length)
  if len(body)!=length or not body.startswith(b'\xff\xd8') or not body.endswith(b'\xff\xd9'):self.send_error(415);return
  ident=uuid.uuid4().hex;now=time.time();record={'id':ident,'created':now,'expires':now+RETENTION,'state':'pending','url':'','error':''}
  with LOCK:(DATA/(ident+'.jpg')).write_bytes(body);write(DATA/(ident+'.json'),record)
  self.json(202,record)
def main():
 DATA.mkdir(parents=True,exist_ok=True)
 with LOCK:cleanup()
 if '--cleanup' in sys.argv:return
 threading.Thread(target=worker,daemon=True).start()
 print('Open http://127.0.0.1:8770/kiosk/?mode=webcam&delivery=1',flush=True)
 print('Private data directory: '+str(DATA),flush=True)
 ThreadingHTTPServer(('127.0.0.1',8770),Handler).serve_forever()
if __name__=='__main__':main()

