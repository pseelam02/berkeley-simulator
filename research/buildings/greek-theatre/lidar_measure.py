import numpy as np
R='/Users/pranavseelam/dev/personal/uc_berkeley/'
Z=np.load(R+'scripts/.cache/rasters/campus_05m.npz'); D=82.62
dsm,dtm,last=Z['dsm']-D,Z['dtm']-D,Z['dsm_last']-D
res,x0,z0=0.5,-700,-700
r0,r1=int((-370-z0)/res),int((-230-z0)/res); c0,c1=int((450-x0)/res),int((580-x0)/res)
zz,xx=np.mgrid[r0:r1,c0:c1]; X=x0+(xx+.5)*res; Zc=z0+(zz+.5)*res
S=dsm[r0:r1,c0:c1]; T=dtm[r0:r1,c0:c1]; L=last[r0:r1,c0:c1]
O=np.array([509.5,-300.6]); u=np.array([0.87438,-0.48524]); n=np.array([-u[1],u[0]])
t=(X-O[0])*u[0]+(Zc-O[1])*u[1]; k=(X-O[0])*n[0]+(Zc-O[1])*n[1]; r=np.hypot(t,k)
ang=np.degrees(np.arctan2(k,t))
# orchestra radius: per 5deg sector in cavea half (|ang|<85) where dtm first exceeds 38.6
rs=[]
for a in range(-85,86,5):
  q=(np.abs(ang-a)<1.5)&(r<15); rr=np.sort(r[q&(T>38.6)])
  if len(rr): rs.append(rr[0])
print('orchestra radius (dtm>38.6) median/min/max',np.median(rs),min(rs),max(rs))
q=r<8; print('orchestra level dtm median',np.median(T[q]),'dsm median',np.median(S[q]))
# cavea angular extent at r=30: angles where dtm>43
q=(np.abs(r-30)<0.5)&(T>43); print('cavea angle span at r30',ang[q].min(),ang[q].max())
q=(np.abs(r-15)<0.5)&(T>39.2); print('lower cavea angle span at r15',ang[q].min(),ang[q].max())
# radial bands (all |ang|<80)
sec=np.abs(ang)<80
for lo,hi in [(9.5,20),(20,22.5),(22.5,39),(39,43)]:
  a=T[sec&(r>=lo)&(r<lo+0.5)]; b=T[sec&(r>=hi-0.5)&(r<hi)]
  print(f'band {lo}-{hi}: dtm {np.median(a):.2f} -> {np.median(b):.2f}')
# detrended residual along steep band for step period
prof=np.array([np.median(L[sec&(r>=x)&(r<x+0.25)]) for x in np.arange(23,38.5,0.25)])
res_=prof-np.polyval(np.polyfit(np.arange(len(prof)),prof,1),np.arange(len(prof)))
print('steep band residual std (m)',res_.std().round(3))
f=np.abs(np.fft.rfft(res_)); fr=np.fft.rfftfreq(len(res_),0.25); i=f[1:].argmax()+1; print('dominant period m',1/fr[i])
# stage
floor=(t<-10.5)&(t>-17)&(np.abs(k)<18)&(S-T<0.5); print('stage floor dtm median',np.median(T[floor]),'dsm',np.median(S[floor]))
wall=(S>48)&(t<-8)&(t>-23)&(k>-26)&(k<25)
print('wall/wings top pct 50/90/99',np.percentile(S[wall],[50,90,99]))
print('wall extent k',np.percentile(k[wall],[0.5,99.5]),'t',np.percentile(t[wall],[0.5,99.5]))
mw=wall&(np.abs(k)<15); print('main wall t range (|k|<15)',np.percentile(t[mw],[1,99]))
for nm,qq in [('wing-',wall&(k<-19)),('wing+',wall&(k>17)),('centre',wall&(np.abs(k)<6))]:
  print(nm,'k',np.percentile(k[qq],[1,99]),'t',np.percentile(t[qq],[1,99]),'top',np.percentile(S[qq],[50,95]))
