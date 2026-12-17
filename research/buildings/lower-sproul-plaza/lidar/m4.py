from lid import *
import numpy as np
line=lambda k,ax,f,a0,a1,s: print(k,ax,f,' '.join(f'{a:g}:{(g(k,a,f) if ax=="x" else g(k,f,a)):.2f}' for a in np.arange(a0,a1+1e-6,s)))
print('# MLK east edge z=110 / z=125'); 
for k in ('dsm','dsm_last'): line(k,'x',110,-17,-3,0.5); line(k,'x',125,-17,-3,0.5)
print('# MLK north edge x=-30/-40');
for k in ('dsm','dsm_last'): line(k,'z',-30,85,95,0.5); line(k,'z',-40,85,95,0.5)
print('# MLK west edge z=100 ,z=128');
for k in ('dsm','dsm_last'): line(k,'x',100,-68,-44,0.5); line(k,'x',128,-68,-44,0.5)
print('# trellis along east band x=-10 and north band z=90 dsm');
line('dsm','z',-10,88,150,0.5); line('dsm','x',89.75,-52,-8,0.5); line('dsm','x',90.25,-52,-8,0.5)
print('# bridge');
for k in ('dsm','dsm_last','dtm'): line(k,'z',-65,128,162,0.5); line(k,'z',-55,128,162,0.5)
for k in ('dsm','dsm_last'): line(k,'x',141.3,-75,-45,0.5)
print('# golden bear'); grid('dsm',-95,-88,84,91,0.5); grid('dsm_last',-95,-88,84,91,0.5)
