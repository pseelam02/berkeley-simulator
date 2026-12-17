import numpy as np,sys,os
R=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../scripts/.cache/rasters/campus_05m.npz'))
D=82.62
def g(k,x,z):
    a=R[k]; r=int(round((z+700)/0.5)); c=int(round((x+700)/0.5)); return a[r,c]-D
def grid(k,x0,x1,z0,z1,s=1.0):
    xs=np.arange(x0,x1+1e-6,s); print(k,'z\\x',' '.join(f'{x:6.0f}' for x in xs))
    for z in np.arange(z0,z1+1e-6,s):
        print(f'{z:6.1f}',' '.join(f'{g(k,x,z):6.2f}' for x in xs))
