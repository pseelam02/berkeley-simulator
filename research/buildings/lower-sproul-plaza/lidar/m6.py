from lid import *
import numpy as np
line=lambda k,ax,f,a0,a1,s: print(k,ax,f,' '.join(f'{a:g}:{(g(k,a,f) if ax=="x" else g(k,f,a)):.2f}' for a in np.arange(a0,a1+1e-6,s)))
for x in (-65,-64,-63): line('dsm_last','z',x,104,124,0.5)
for z in (110,114,118): line('dsm_last','x',z,-70,-58,0.5)
# step-row along north edge of stair complex at z=67.5 finer, x -40..-20
line('dsm_last','x',67.5,-41,-19,0.5); line('dsm_last','x',68.5,-41,-19,0.5)
