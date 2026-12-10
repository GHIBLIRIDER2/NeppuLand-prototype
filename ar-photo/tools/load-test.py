import concurrent.futures,http.server,threading,time,urllib.request,json,statistics,pathlib
import argparse
args=argparse.ArgumentParser();args.add_argument('--root',default=str(pathlib.Path(__file__).resolve().parents[1]));args.add_argument('--output',default='load-results.json');args.add_argument('--model',choices=['original','compact'],default='compact');opts=args.parse_args();ROOT=pathlib.Path(opts.root).resolve()
FILES=['ground-ar-4.0.0.min.js',('assets/Gminus1.glb' if opts.model=='original' else 'assets/Gminus1-compact.glb'),'vendor/xr8/xr.js','vendor/xr8/xr-slam.js','assets/Gminus1-poster.png']
class Server(http.server.ThreadingHTTPServer):request_queue_size=128;daemon_threads=True
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kw):super().__init__(*args,directory=str(ROOT),**kw)
 def log_message(self,*args):pass
server=Server(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();base='http://127.0.0.1:'+str(server.server_port)+'/'
results={'model':opts.model,'scope':'Loopback static HTTP file transfers only. No phone GPU, browser decode, public hosting, or venue Wi-Fi tested.','files':{f:(ROOT/f).stat().st_size for f in FILES},'trials':[]}
for n in (30,50):
 barrier=threading.Barrier(n)
 def visitor(i):
  barrier.wait();start=time.perf_counter();total=0
  for f in FILES:
   count=0
   with urllib.request.urlopen(base+f,timeout=90) as r:
    assert r.status==200
    while True:
     chunk=r.read(262144)
     if not chunk:break
     count+=len(chunk)
   assert count==(ROOT/f).stat().st_size;total+=count
  return {'seconds':time.perf_counter()-start,'bytes':total}
 begin=time.perf_counter()
 with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool:
  futures=[pool.submit(visitor,i) for i in range(n)];data=[];errors=[]
  for future in futures:
   try:data.append(future.result())
   except Exception as e:errors.append(str(e))
 durations=sorted(x['seconds'] for x in data)
 trial={'visitors':n,'success':len(data),'errors':errors,'wallSeconds':round(time.perf_counter()-begin,3),'totalBytes':sum(x['bytes'] for x in data),'p50Seconds':round(statistics.median(durations),3) if durations else None,'p95Seconds':round(durations[max(0,int(len(durations)*.95)-1)],3) if durations else None}
 results['trials'].append(trial);print(json.dumps(trial),flush=True)
server.shutdown();pathlib.Path(opts.output).write_text(json.dumps(results,indent=2))
