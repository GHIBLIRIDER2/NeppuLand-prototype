"""Unified RGB + aligned metric-depth frames. Hardware adapters are experimental."""
from dataclasses import dataclass
import array, math, struct, time, zlib

def png_rgb(width, height, rgb):
    def chunk(kind, data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    rows=b''.join(b'\0'+rgb[y*width*3:(y+1)*width*3] for y in range(height))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows,1))+chunk(b'IEND',b'')

@dataclass
class Frame:
    width: int
    height: int
    fx: float
    fy: float
    cx: float
    cy: float
    color: bytes
    depth: bytes  # little-endian uint16, millimeters; zero = unknown
    source: str
    simulated: bool
    timestamp_ms: float
    sync_delta_ms: float=0.0

    def metadata(self):
        return dict(width=self.width,height=self.height,fx=self.fx,fy=self.fy,cx=self.cx,cy=self.cy,color_bytes=len(self.color),depth_bytes=len(self.depth),depth_unit_m=.001,depth_encoding='uint16-le',color_encoding='png',aligned=True,rectified=True,source=self.source,simulated=self.simulated,timestamp_ms=self.timestamp_ms,sync_delta_ms=self.sync_delta_ms)

class Simulator:
    name='simulator'
    simulated=True
    def __init__(self): self.start=time.monotonic()
    def read(self):
        width,height=320,240
        fx=fy=250.;cx=160.;cy=90.;floor_height=1.2
        visitor_x=.9*math.sin((time.monotonic()-self.start)*.8)
        rgb=bytearray(width*height*3); depth=array.array('H')
        for v in range(height):
            z_floor=floor_height*fy/(v-cy) if v>cy else 8.
            z_floor=min(8.,z_floor)
            for u in range(width):
                z=z_floor;x=(u-cx)*2.1/fx-visitor_x;y=(v-cy)*2.1/fy
                person=((x/.17)**2+((y+.36)/.19)**2<1) or (-.17<y<.65 and abs(x)<.24) or (.65<=y<=1.2 and .045<abs(x)<.19)
                if person and 2.1<z:
                    z=2.1;color=(241,184,133) if y<-.17 else (49,180,171)
                elif v>cy and z_floor<8.:
                    gx=(u-cx)*z_floor/fx
                    grid=(abs(gx-round(gx))<.025 or abs(z_floor-round(z_floor))<.025)
                    color=(95,119,116) if grid else (48+int(z_floor)*2,64+int(z_floor)*2,64+int(z_floor)*2)
                else: color=(27,43,47)
                offset=(v*width+u)*3;rgb[offset:offset+3]=bytes(color);depth.append(round(z*1000))
        if __import__('sys').byteorder!='little':depth.byteswap()
        return Frame(width,height,fx,fy,cx,cy,png_rgb(width,height,bytes(rgb)),depth.tobytes(),self.name,True,time.time()*1000)
    def close(self): pass

def rectify(np, cv2, bgr, depth_mm, intrinsic, coeffs):
    """Rectify both streams in the same color-camera pixel coordinate system."""
    h,w=depth_mm.shape
    fx,fy,cx,cy=intrinsic
    k=np.array([[fx,0,cx],[0,fy,cy],[0,0,1]],dtype=np.float64)
    mx,my=cv2.initUndistortRectifyMap(k,np.array(coeffs,dtype=np.float64),None,k,(w,h),cv2.CV_32FC1)
    color=cv2.remap(bgr,mx,my,cv2.INTER_LINEAR)
    depth=cv2.remap(depth_mm,mx,my,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
    ok,encoded=cv2.imencode('.png',color)
    if not ok:raise RuntimeError('PNG encoding failed')
    return encoded.tobytes(),depth.astype('<u2').tobytes()

class RealSense:
    name='realsense';simulated=False
    def __init__(self):
        import numpy as np, cv2, pyrealsense2 as rs
        self.np,self.cv2,self.rs=np,cv2,rs
        self.pipeline=rs.pipeline();config=rs.config()
        config.enable_stream(rs.stream.depth,640,480,rs.format.z16,30)
        config.enable_stream(rs.stream.color,640,480,rs.format.bgr8,30)
        profile=self.pipeline.start(config)
        self.scale=profile.get_device().first_depth_sensor().get_depth_scale()
        self.align=rs.align(rs.stream.color)
    def read(self):
        np,rs=self.np,self.rs
        frames=self.align.process(self.pipeline.wait_for_frames(5000));d=frames.get_depth_frame();c=frames.get_color_frame()
        if not d or not c:raise RuntimeError('Missing RealSense depth/color frame')
        delta=abs(d.get_timestamp()-c.get_timestamp())
        if delta>50:raise RuntimeError('Color/depth timestamps differ by >50 ms')
        intr=c.profile.as_video_stream_profile().intrinsics
        # Brown distortion can be rectified by OpenCV. Do not silently accept another model.
        if intr.model not in (rs.distortion.none,rs.distortion.brown_conrady):
            raise RuntimeError('Unsupported RealSense color distortion model; requires calibrated adapter')
        raw=np.asanyarray(d.get_data());mm=np.clip(raw.astype(np.float32)*self.scale*1000,0,65535).astype(np.uint16)
        color,depth=rectify(np,self.cv2,np.asanyarray(c.get_data()),mm,(intr.fx,intr.fy,intr.ppx,intr.ppy),intr.coeffs)
        return Frame(intr.width,intr.height,intr.fx,intr.fy,intr.ppx,intr.ppy,color,depth,self.name,False,time.time()*1000,delta)
    def close(self):self.pipeline.stop()

class FemtoBolt:
    name='femto-bolt';simulated=False
    def __init__(self):
        import numpy as np, cv2, pyorbbecsdk as ob
        self.np,self.cv2,self.ob=np,cv2,ob
        self.pipeline=ob.Pipeline();config=ob.Config()
        colors=self.pipeline.get_stream_profile_list(ob.OBSensorType.COLOR_SENSOR)
        # Use a supported RGB profile; never resize raw depth to fake alignment.
        color=colors.get_video_stream_profile(0,0,ob.OBFormat.RGB,30)
        depths=self.pipeline.get_stream_profile_list(ob.OBSensorType.DEPTH_SENSOR)
        config.enable_stream(color);config.enable_stream(depths.get_default_video_stream_profile())
        config.set_frame_aggregate_output_mode(ob.OBFrameAggregateOutputMode.FULL_FRAME_REQUIRE)
        self.pipeline.enable_frame_sync();self.pipeline.start(config)
        self.align=ob.AlignFilter(align_to_stream=ob.OBStreamType.COLOR_STREAM)
    def read(self):
        np,ob=self.np,self.ob
        frames=self.pipeline.wait_for_frames(5000)
        if not frames:raise RuntimeError('No Femto Bolt frames')
        frames=self.align.process(frames)
        if hasattr(frames,'as_frame_set'):frames=frames.as_frame_set()
        d=frames.get_depth_frame();c=frames.get_color_frame()
        if not d or not c:raise RuntimeError('No aligned Femto Bolt depth/color frames')
        w,h=c.get_width(),c.get_height()
        if (d.get_width(),d.get_height())!=(w,h):raise RuntimeError('Depth-to-color alignment dimensions mismatch')
        if c.get_format()!=ob.OBFormat.RGB:raise RuntimeError('Femto Bolt color must be RGB')
        delta=abs(d.get_timestamp()-c.get_timestamp())
        if delta>50:raise RuntimeError('Color/depth timestamps differ by >50 ms')
        params=self.pipeline.get_camera_param();i=params.rgb_intrinsic;dist=params.rgb_distortion
        if (i.width,i.height)!=(w,h):raise RuntimeError('Calibration/profile dimensions mismatch')
        raw=np.frombuffer(d.get_data(),dtype=np.uint16).reshape(h,w)
        mm=np.clip(raw.astype(np.float32)*d.get_depth_scale(),0,65535).astype(np.uint16)
        bgr=np.frombuffer(c.get_data(),dtype=np.uint8).reshape(h,w,3)[:,:,::-1].copy()
        coeffs=[dist.k1,dist.k2,dist.p1,dist.p2,dist.k3,dist.k4,dist.k5,dist.k6]
        color,depth=rectify(np,self.cv2,bgr,mm,(i.fx,i.fy,i.cx,i.cy),coeffs)
        return Frame(w,h,i.fx,i.fy,i.cx,i.cy,color,depth,self.name,False,time.time()*1000,delta)
    def close(self):self.pipeline.stop()

def create_adapter(name):
    return {'simulator':Simulator,'femto-bolt':FemtoBolt,'realsense':RealSense}[name]()
