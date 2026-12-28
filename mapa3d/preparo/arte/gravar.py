# Junta as imagens gravadas no Blender em webp: cor (alfa = pano que recebe a cor da roupa), relevo e ORM. Uso: python -I gravar.py <entrada> <saida> <nome>
import sys,os,numpy as np
from PIL import Image
E,S,N=sys.argv[1:4]; r=lambda k:np.asarray(Image.open(f'{E}/{N}_{k}.png').convert('RGB'))
c=np.dstack([r('cor'),(128+r('masc')[...,0]/255*127).astype('uint8')]); T=c.shape[0]
for k,a,t,q in (('',c,T,88),('_n',r('normal'),T,90 if N=='guerreiro' else 78),('_o',r('orm'),T//2,86)):
    f=f'{S}/{N}{k}.webp'; Image.fromarray(a).resize((t,t),Image.LANCZOS if t==T else Image.BOX).save(f,quality=q,method=5,exact=True); print(f.split('/')[-1],os.path.getsize(f)//1024,'KB')
