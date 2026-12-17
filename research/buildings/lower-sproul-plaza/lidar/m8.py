from lid import *
import numpy as np
from scipy import ndimage
a=R['dsm_last']-D; t=R['dtm']-D
r0,r1=int((70+700)/0.5),int((140+700)/0.5); c0,c1=int((-101+700)/0.5),int((-60+700)/0.5)
sub=a[r0:r1,c0:c1]-t[r0:r1,c0:c1]
m=(sub>0.4)&(sub<1.3)
lab,n=ndimage.label(m)
for i,sl in enumerate(ndimage.find_objects(lab),1):
  sz=(lab[sl]==i).sum()
  if sz<12: continue
  zs,xs=sl; z0=(zs.start+r0)*0.5-700; z1=(zs.stop+r0)*0.5-700; x0=(xs.start+c0)*0.5-700; x1=(xs.stop+c0)*0.5-700
  h=np.median(sub[sl][lab[sl]==i])
  print(f'x {x0:.1f}..{x1:.1f} z {z0:.1f}..{z1:.1f} cells {sz} h_above_ground {h:.2f}')
