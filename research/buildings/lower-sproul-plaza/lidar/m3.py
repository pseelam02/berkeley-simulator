import numpy as np
r=np.load('scripts/.cache/rasters/campus_05m.npz')
dsm=r['dsm']-82.62; dtm=r['dtm']-82.62; dl=r['dsm_last']-82.62; it=r['intensity'].astype(float)
def rc(x,z): return int(round((z+700)/0.5)), int(round((x+700)/0.5))
def v(a,x,z): i,j=rc(x,z); return a[i,j]
# skylight: cells within 8 m of (84.3,-272.5) with dl>13.6
xs=np.arange(74,96,0.5); zs=np.arange(-284,-261,0.5)
pts=[(x,z) for x in xs for z in zs if v(dl,x,z)>13.6 and np.hypot(x-84.3,z-272.5+0)<0 or (v(dl,x,z)>13.6 and np.hypot(x-84.3,z+272.5)<7)]
a=np.array(pts); print('skylight cells',len(a),'area',len(a)*0.25,'equiv dia',2*np.sqrt(len(a)*0.25/np.pi),'centre',a.mean(0))
hs=[v(dl,x,z) for x,z in pts]; print('max',max(hs))
# rim height at r=4 vs centre
c=a.mean(0)
for rr in [0,1,2,3,3.5,4,4.5,5,5.5,6]:
  q=[v(dl,c[0]+rr*np.cos(t),c[1]+rr*np.sin(t)) for t in np.radians(range(0,360,15))]; print('sky r',rr,np.round(np.nanmedian(q),2))
# dark glass in intensity
q=[(x,z) for x in xs for z in zs if np.hypot(x-c[0],z-c[1])<6 and v(it,x,z)<np.nanpercentile(it[rc(84,-290)[0]:rc(84,-255)[0], rc(70,0)[1]:rc(100,0)[1]],10)]
print('dark glass equiv dia',2*np.sqrt(len(q)*0.25/np.pi))
# terrace plateau 12.2-12.9 near
T=[(x,z) for x in np.arange(60,120,0.5) for z in np.arange(-295,-240,0.5) if 12.2<v(dl,x,z)<12.9]
T=np.array(T); print('terrace ~12.5 cells x',np.percentile(T[:,0],[1,99]),'z',np.percentile(T[:,1],[1,99]))
# N-S section across terrace north edge at x=95, 100
for X in [78,95,103]:
  print('x',X,[ (z,round(float(v(dl,X,z)),1),round(float(v(dtm,X,z)),1)) for z in np.arange(-292,-276,1.0)])
# E-W section at terrace east edge
print('z -265 east',[(x,round(float(v(dl,x,-265)),1)) for x in np.arange(104,122,1.0)])
print('z -265 west',[(x,round(float(v(dl,x,-265)),1)) for x in np.arange(60,80,1.0)])
