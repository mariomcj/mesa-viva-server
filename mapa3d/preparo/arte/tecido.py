# Trama do pano (relevo, repete) e faixa bordada a ouro (cor, relevo, ORM). Uso: python -I tecido.py <pasta arte>
import sys,numpy as np
from PIL import Image
O=sys.argv[1]+'/'; pi=np.pi
def rel(h,f): 
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*f; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*f; n=np.dstack([-dx,dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return n*.5+.5
def gr(n,a,q=90): Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(O+n+'.webp',quality=q,method=5); print(n)
T=512; y,x=np.mgrid[0:T,0:T]/T; rng=np.random.default_rng(3); k=32
def ruido(T,e): 
    f=np.fft.fft2(rng.normal(size=(T,T))); q=np.hypot(*np.meshgrid(np.fft.fftfreq(T)*T,np.fft.fftfreq(T)*T)); r=np.real(np.fft.ifft2(f*np.exp(-(q/e)**2))); return r/r.std()
cx,cy=np.floor(x*k*2),np.floor(y*k*2); cima=((cx+cy)%4<2)   # sarja 2×2
fx=np.abs(np.sin(pi*x*k*2)); fy=np.abs(np.sin(pi*y*k*2)); h=np.where(cima,fy**.6*(.55+.45*fx),fx**.6*(.55+.45*fy))+.16*ruido(T,60)+.10*ruido(T,14)
gr('trama_n',rel(h,1.1))
W,H=1024,256; y,x=np.mgrid[0:H,0:W].astype(float); u=(x/W*8)%1-.5; v=y/H-.5; a=.0*x
def linha(d,l): return np.clip(1-np.abs(d)/l,0,1)**.5
r=np.hypot(u*W/8/H,v); ang=np.arctan2(v,u*W/8/H); los=np.abs(u*W/8/H)+np.abs(v)
fio=np.maximum.reduce([linha(np.abs(v)-.43,.030),linha(np.abs(v)-.36,.014),linha(los-.25,.030),linha(r-.065,.030),linha(v-.20*np.sin(x/W*16*pi),.028)*(los>.27),linha(v+.20*np.sin(x/W*16*pi),.028)*(los>.27),np.clip(1-np.abs(np.hypot((np.abs(u)-.5)*W/8/H,v)-.05)/.03,0,1)**.5])
pt=.5+.5*np.sin((x+y)*pi/3.2); alt=fio*(.75+.25*pt); m=np.clip(fio*2.2,0,1)[...,None]
cor=np.array([.86,.60,.22])*(.72+.34*pt[...,None])*m+np.array([.105,.07,.10])*(1-m); gr('bordado',cor); gr('bordado_n',rel(alt+.10*np.random.default_rng(1).normal(size=alt.shape)*.3,2.2))
gr('bordado_o',np.dstack([.7+.3*alt,.85-.47*m[...,0],.85*m[...,0]]))
# cota de malha: anéis entrelaçados, fileiras alternadas inclinadas para lados opostos (repete)
T=512; n=8; y,x=np.mgrid[0:T,0:T]/T*n; alt=np.zeros((T,T))
for f in range(-1,2*n+2):           # duas fileiras por célula, a de cima cobre metade da de baixo
    cy=f*.5; s=1 if f%2 else -1; dx=((x-(f%2)*.5+.5)%1)-.5; dy=(y-cy+n/2)%n-n/2
    r=np.hypot(dx,dy*1.05); a=np.clip(1-(np.abs(r-.36)/.125)**2,0,1)**.5; alt=np.maximum(alt,np.where(a>0,a*(.62+.38*s*dx/.45*.8+.15),0))
alt=np.clip(alt,0,1); b=np.clip(alt*1.7,0,1)[...,None]; gr('cota_n',rel(alt+.02*np.random.default_rng(2).normal(size=alt.shape),9.),84)
gr('cota',np.array([.50,.52,.55])*(.55+.45*alt[...,None])*b+np.array([.022,.020,.020])*(1-b),86); gr('cota_o',np.dstack([.35+.65*alt,.80-.44*b[...,0],b[...,0]*.95]),84)
