# Texturas leves (1024 px, webp) dos pacotes do Quaternius. Pele, cabelo e tecido saem neutros, para o jogo colorir.
# No tecido, o canal alfa marca onde a cor da roupa entra. Uso: python texturas.py
import os, numpy as np
from PIL import Image
R='../modelos-3d-originais/'; OUT='../demo-3d/modelos/'; os.makedirs(OUT,exist_ok=True)
RA=R+'characters-fantasy-races/Characters - Fantasy Races Kit[Standard]/Textures/'
RO=R+'modular-character-outfits-fantasy/Modular Character Outfits - Fantasy[Standard]/Textures/'
BA=R+'universal-base-characters/Universal Base Characters[Standard]/Base Characters/Textures/'
BI=R+'bestiary-dungeon-monsters-kit/Bestiary - Dungeon Monsters Kit[Standard]/Textures/'
def ab(p,t=1024): 
    im=Image.open(p).convert('RGB'); return np.asarray(im.resize((t,t),Image.BOX),np.float32)/255
def gr(n,a,alfa=None,q=82):
    a=np.clip(a,0,1)
    if alfa is not None: a=np.dstack([a,.5+.5*alfa])   # alfa de 50% a 100%: abaixo disso alguns navegadores perdem a cor
    Image.fromarray((a*255+.5).astype('uint8')).save(OUT+n+'.webp',quality=q,method=6,exact=True); print(n,os.path.getsize(OUT+n+'.webp')//1024,'KB')
def hsv(a):
    M=a.max(2); m=a.min(2); d=M-m+1e-6; r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(M==r,((g-b)/d)%6,np.where(M==g,(b-r)/d+2,(r-g)/d+4))*60; return h,d/(M+1e-6),M
def pele(n,p,detalhe=.75):
    a=ab(p); med=np.maximum(np.median(a.reshape(-1,3),0),.14); x=a/med; x/=np.median(x.mean(2)); l=x.mean(2,keepdims=True); x=l+(x-l)*detalhe   # guarda boca e bochecha um pouco coradas
    gr(n,np.clip(.8*x,0,1))
    return a
pele('pele_humano_M',BA+'T_Superhero_Male_Ligh.png'); pele('pele_humano_F',BA+'T_Superhero_Female_Light_BaseColor.png')
for s,x in (('M','Male'),('F','Female')):
    pele('pele_elfo_'+s,RA+f'T_Elf_{x}_BaseColor_1.png'); pele('pele_orc_'+s,RA+f'T_Orc_{x}_BaseColor_1.png',.12)
# escamas do draconato, sobre a pele do orc
a=ab(RA+'T_Orc_Male_BaseColor_1.png'); med=np.maximum(np.median(a.reshape(-1,3),0),.14); l=(a/med).mean(2); l/=np.median(l)
yy,xx=np.mgrid[0:1024,0:1024].astype(np.float32); p=24.; lin=np.floor(yy/(p*.62)); u=((xx+(lin%2)*p/2)%p)/p-.5; v=(yy%(p*.62))/(p*.62)
esc=.78+.34*np.clip(1-np.sqrt((u*1.7)**2+(v-.1)**2),0,1); gr('pele_draconato',np.dstack([np.clip(.8*l*esc,0,1)]*3))
for n,f in (('cabelo_1','T_Hair_1_BaseColor.png'),('cabelo_2','T_Hair_2_BaseColor.png')):
    a=ab(BA+f,256).mean(2); a=(a-a.min())/(np.percentile(a,97)-a.min()); gr(n,np.dstack([.35+.6*a]*3))
a=ab(RA+'T_FantasyHair_BaseColor_1.png'); n=ab(RA+'T_FantasyHair_Normal.png'); gr('cabelo_3',np.dstack([np.clip(.62+.5*(n[...,1]-.5)+.35*(n[...,0]-.5),0,1)]*3))
for n,f in (('olho_castanho','T_Eye_Brown.png'),('olho_verde','T_Eye_Green.png'),('olho_orc','T_Eye_Orc.png')): gr(n,ab(RA+f,128))
def roupa(n,f,orm,mask,ganho,aco=False):
    a=ab(f); o=ab(orm)[...,0:1]; h,s,v=hsv(a); m=np.clip(mask(h,s,v),0,1); m=m.astype(np.float32)
    med=np.median(v[m>.5]); cinza=np.clip(v/med*.72,0,1)
    b=np.clip(a*ganho,0,1)
    if aco: b=np.dstack([np.clip(.50*(v/np.median(v[m<.5]))**.6,0,.95)]*3)*np.array([.93,.98,1.05])
    x=b*(1-m[...,None])+cinza[...,None]*m[...,None]; gr(n,x*(.45+.55*o),m); print('   tecido',round(float(m.mean()),2))
vd=lambda h,s,v:((h>75)&(h<185)&(s>.22)).astype(np.float32)
roupa('couro',RO+'Ranger/T_Ranger_BaseColor.png',RO+'Ranger/T_Ranger_ORM.png',vd,1.5)
roupa('placas',RO+'Ranger/T_Ranger_BaseColor.png',RO+'Ranger/T_Ranger_ORM.png',vd,1.5,True)
roupa('simples',RO+'Peasant/T_Peasant_BaseColor.png',RO+'Peasant/T_Peasant_ORM.png',lambda h,s,v:((v>.42)&(s<.45)).astype(np.float32),1.7)
for b in ('Imp','Puglin'):
    for k in (1,2,3):
        a=ab(BI+f'T_{b}_BaseColor_{k}.png'); o=ab(BI+f'T_{b}_ORM.png')[...,0:1]; gr(f'{b.lower()}_{k}',a*1.25*(.5+.5*o))
