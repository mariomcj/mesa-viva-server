# Texturas detalhadas (2048) dos pacotes originais: cor, relevo e ORM (oclusão, aspereza, metal). Uso: python -I texturas.py <pasta TESTE CLONE>
import os,sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
B=sys.argv[1]+'/'; R=B+'modelos-3d-originais/'; OUT=B+'demo-detalhe/arte/'
RO=R+'modular-character-outfits-fantasy/Modular Character Outfits - Fantasy[Standard]/Textures/'
BA=R+'universal-base-characters/Universal Base Characters[Standard]/Base Characters/Textures/'
def ab(p,t=2048): return np.asarray(Image.open(p).convert('RGB').resize((t,t),Image.LANCZOS),np.float32)/255
def gr(n,a,alfa=None,q=86):
    a=np.clip(a,0,1)
    if alfa is not None: a=np.dstack([a,.5+.5*alfa])
    Image.fromarray((a*255+.5).astype('uint8')).save(OUT+n+'.webp',quality=q,method=5,exact=True); print(n,os.path.getsize(OUT+n+'.webp')//1024,'KB',flush=True)
def hsv(a):
    M=a.max(2); m=a.min(2); d=M-m+1e-6; r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(M==r,((g-b)/d)%6,np.where(M==g,(b-r)/d+2,(r-g)/d+4))*60; return h,d/(M+1e-6),M
def normal(n,p,t=2048):
    a=ab(p,t)*2-1; a/=np.linalg.norm(a,axis=2,keepdims=True)+1e-6; gr(n,a*.5+.5,q=90)
def pele(s,cor):
    a=ab(BA+cor); med=np.maximum(np.median(a.reshape(-1,3),0),.14); x=a/med; x/=np.median(x.mean(2)); l=x.mean(2,keepdims=True); x=l+(x-l)*1.05   # mais cor viva em bochecha, boca e nó dos dedos
    gr('pele_humano_'+s,.8*x); n={'M':'Male','F':'Female'}[s]
    normal('pele_humano_'+s+'_n',BA+f'Normals Unity - Godot/T_Superhero_{n}_Normal.png'); r=ab(BA+f'T_Superhero_{n}_Roughness.png',1024)[...,0]; print('  aspereza da pele',r.min(),np.median(r),r.max())
    gr('pele_humano_'+s+'_o',np.dstack([np.ones_like(r),r,np.zeros_like(r)]))
def roupa(n,pasta,mask,ganho):
    P=RO+pasta+'/T_'+pasta; a=ab(P+'_BaseColor.png'); o=ab(P+'_ORM.png'); h,s,v=hsv(a); m=np.clip(mask(h,s,v),0,1).astype(np.float32); med=np.median(v[m>.5])
    cinza=np.clip(v/med*.72,0,1); x=np.clip(a*ganho,0,1)*(1-m[...,None])+cinza[...,None]*m[...,None]; gr(n,x,m); normal(n+'_n',P+'_Normal.png'); gr(n+'_o',np.asarray(Image.fromarray((o*255).astype('uint8')).resize((1024,1024),Image.BOX),np.float32)/255)
def cabelo(k):
    H=BA+f'T_Hair_{k}_BaseColor.png'; a=ab(H,1024).mean(2); a=(a-a.min())/(np.percentile(a,97)-a.min()); gr(f'cabelo_{k}',np.dstack([.25+.7*a]*3)); normal(f'cabelo_{k}_n',BA+f'Normals Unity - Godot/T_Hair_{k}_Normal.png',1024)
vd=lambda h,s,v:((h>75)&(h<185)&(s>.22)); cl=lambda h,s,v:((v>.42)&(s<.45))
def faz(i):
    if i==0: pele('M','T_Superhero_Male_Ligh.png')
    if i==4: pele('F','T_Superhero_Female_Light_BaseColor.png')
    if i==1: roupa('couro','Ranger',vd,1.5)
    if i==2: roupa('simples','Peasant',cl,1.7)
    if i==3: cabelo(1); cabelo(2); gr('olho_castanho',ab(BA+'T_Eye_Brown.png',256)); normal('olho_n',BA+'T_Eye_Normal.png',256)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as e: list(e.map(faz,range(5)))
