import numpy as np
from PIL import Image
r=np.load('scripts/.cache/rasters/campus_05m.npz')
dsm=r['dsm']-82.62; dtm=r['dtm']-82.62; dl=r['dsm_last']-82.62; it=r['intensity'].astype(float)
def rc(x,z): return int(round((z+700)/0.5)), int(round((x+700)/0.5))
def v(a,x,z): i,j=rc(x,z); return a[i,j]
x0,x1,z0,z1=-50,135,-365,-235
r0,c0=rc(x0,z0); r1,c1=rc(x1,z1); s=it[r0:r1,c0:c1]; lo,hi=np.nanpercentile(s,[2,98])
im=np.clip((s-lo)/(hi-lo)*255,0,255); im=np.nan_to_num(im).astype(np.uint8)
Image.fromarray(im).resize((im.shape[1]*3,im.shape[0]*3),Image.NEAREST).save('/private/tmp/claude-501/s/332386313440/scratchpad/int.png')
# pool radial profile
cx,cz=-10.95,-319.6
for rr in np.arange(0,14,0.5):
  angs=np.radians(np.arange(0,360,10)); hs=[v(dsm,cx+rr*np.cos(a),cz+rr*np.sin(a))-3.1 for a in angs]; ls=[v(dl,cx+rr*np.cos(a),cz+rr*np.sin(a))-3.1 for a in angs]
  hs=np.array(hs); print(f'r={rr:4.1f} nan%={np.isnan(hs).mean():.2f} med={np.nanmedian(hs):5.2f} min={np.nanmin(hs) if not np.all(np.isnan(hs)) else 0:5.2f} p25={np.nanpercentile(hs,25) if not np.all(np.isnan(hs)) else 0:5.2f}')
