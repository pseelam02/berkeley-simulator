from lid import *
import numpy as np
np.set_printoptions(linewidth=250)
def G(k,x0,x1,z0,z1,s):
  xs=np.arange(x0,x1+1e-6,s); print(k,'z\\x',' '.join(f'{x:5.0f}' for x in xs))
  for z in np.arange(z0,z1+1e-6,s): print(f'{z:5.1f}',' '.join(f'{g(k,x,z):5.1f}' for x in xs))
G('dsm',-142,-66,134,164,2)
G('dsm',-50,-12,146,162,2)
G('dsm_last',-72,-58,116,140,1)
G('dtm',-72,-58,116,140,1)
