import getpass,json,os
from pathlib import Path
from urllib.parse import urlsplit
folder=Path(os.environ.get('LOCALAPPDATA',str(Path.home())))/'NeppuLandPhotoTest';folder.mkdir(parents=True,exist_ok=True)
endpoint=input('Apps Script deployment /exec URL: ').strip();url=urlsplit(endpoint)
if url.scheme!='https' or url.hostname!='script.google.com' or not url.path.startswith('/macros/s/') or not url.path.endswith('/exec'):raise SystemExit('Invalid Apps Script URL')
secret=getpass.getpass('PHOTO_SECRET (input hidden): ').strip()
if len(secret)<32:raise SystemExit('Secret must have at least 32 characters')
p=folder/'config.json';p.write_text(json.dumps({'endpoint':endpoint,'secret':secret}),encoding='utf-8');print('Saved outside Git: '+str(p))
