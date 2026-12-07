"""Local-only kiosk server. Simulation runs with standard Python, no camera SDK."""
import argparse, json, math, struct, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from adapters import create_adapter
from selection import select_depth

def encode_frame(frame):
    if len(frame.depth)!=frame.width*frame.height*2:raise ValueError('Invalid depth payload size')
    if not all(math.isfinite(value) and value>0 for value in (frame.fx,frame.fy)):raise ValueError('Invalid camera intrinsics')
    metadata=json.dumps(frame.metadata(),separators=(',',':')).encode()
    return struct.pack('<I',len(metadata))+metadata+frame.color+frame.depth

def main():
    parser=argparse.ArgumentParser(description='Local depth photo kiosk')
    parser.add_argument('--camera',choices=['auto','simulator','femto-bolt','realsense'],default='auto')
    parser.add_argument('--port',type=int,default=8787)
    args=parser.parse_args()
    first_frame=None
    if args.camera=='auto':
        adapter,first_frame,errors=select_depth(create_adapter)
        for error in errors:print(f'Depth probe: {error}',flush=True)
        if adapter is None:print('No usable depth stream. Browser will offer no-depth Webcam mode.',flush=True)
    else:
        try:adapter=create_adapter(args.camera)
        except Exception as error:
            parser.exit(1,f'Camera startup failed: {error}\nExplicit hardware mode NEVER falls back to simulation. See README.md.\n')
    root=Path(__file__).resolve().parents[2] # ar-photo root, or staging parent during development
    lock=threading.Lock()
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
        def do_POST(self):
            nonlocal adapter,first_frame
            expected={f'127.0.0.1:{args.port}',f'localhost:{args.port}'}
            origin=self.headers.get('Origin')
            if self.headers.get('Host','') not in expected or (origin and origin not in {f'http://{host}' for host in expected}):
                self.send_error(403,'Same-origin requests only');return
            if urlsplit(self.path).path!='/api/rescan' or args.camera!='auto':
                self.send_error(409,'Rescan requires auto mode');return
            with lock:
                if adapter:
                    try:adapter.close()
                    except Exception:pass
                adapter,first_frame,errors=select_depth(create_adapter)
            for error in errors:print(f'Depth rescan: {error}',flush=True)
            body=json.dumps(dict(ok=True,depth_available=adapter is not None)).encode()
            self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
        def do_GET(self):
            nonlocal adapter,first_frame
            # A website cannot read this camera service cross-origin. Reject unexpected Host/Origin.
            expected={f'127.0.0.1:{args.port}',f'localhost:{args.port}'}
            if self.headers.get('Host','') not in expected:
                self.send_error(403,'Loopback Host required');return
            origin=self.headers.get('Origin')
            path=urlsplit(self.path).path
            local_origins={f'http://{host}' for host in expected}
            public_status_origin=path=='/api/status' and origin=='https://ghiblirider2.github.io'
            if origin and origin not in local_origins and not public_status_origin:
                self.send_error(403,'Same-origin requests only');return
            if path=='/api/status':
                body=json.dumps(dict(camera=adapter.name if adapter else None,simulated=adapter.simulated if adapter else False,depth_available=adapter is not None,hardware_validated=False,protocol=1)).encode()
                self.status_cors=origin if public_status_origin else None
                self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
            elif path=='/api/frame':
                try:
                    if adapter is None:
                        self.send_error(503,'No usable depth stream');return
                    with lock:
                        frame=first_frame if first_frame is not None else adapter.read()
                        first_frame=None
                        body=encode_frame(frame)
                    self.send_response(200);self.send_header('Content-Type','application/octet-stream');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
                except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):
                    return # Preview was stopped while a frame was being written.
                except Exception as error:
                    if args.camera=='auto':
                        with lock:
                            if adapter:
                                try:adapter.close()
                                except Exception:pass
                            adapter=None;first_frame=None
                    # HTTP reason phrases must be Latin-1; SDK messages can contain Chinese.
                    self.send_error(503,'Camera frame unavailable',explain=str(error))
            elif path.startswith('/kiosk/bridge/') or path.startswith('/bridge/'):
                self.send_error(404)
            else:super().do_GET()
        def end_headers(self):
            if getattr(self,'status_cors',None):
                self.send_header('Access-Control-Allow-Origin',self.status_cors)
                self.send_header('Vary','Origin')
            self.send_header('X-Content-Type-Options','nosniff');super().end_headers()
    httpd=ThreadingHTTPServer(('127.0.0.1',args.port),Handler)
    # The UI lives at /kiosk/ in the repository; staging folder is named depth-kiosk.
    folder=Path(__file__).resolve().parent.parent.name
    print(f'Camera: {adapter.name if adapter else "none"}; mode={args.camera}',flush=True)
    print(f'Unified entry: http://127.0.0.1:{args.port}/',flush=True)
    print(f'Kiosk: http://127.0.0.1:{args.port}/{folder}/?mode={"simulator" if args.camera=="simulator" else "auto"}',flush=True)
    print('Ctrl+C stops the camera and local server.',flush=True)
    try:httpd.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        httpd.server_close()
        if adapter:adapter.close()

if __name__=='__main__':main()
