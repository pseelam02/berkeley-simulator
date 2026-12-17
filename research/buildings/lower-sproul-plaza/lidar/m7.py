from lid import *
import numpy as np
line=lambda k,ax,f,a0,a1,s: print(k,ax,f,' '.join(f'{a:g}:{(g(k,a,f) if ax=="x" else g(k,f,a)):.2f}' for a in np.arange(a0,a1+1e-6,s)))
for z in (79,80,80.5,81,82): line('dsm_last','x',z,-41,-20,0.5)
for x in (-34.5,-26.5,-30,-36.5,-23.5): line('dsm_last','z',x,66,90,0.5)
