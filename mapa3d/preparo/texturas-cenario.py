# Imagens leves (webp) do cenário do Poly Haven. Uso: python -I texturas-cenario.py   (depois de malhas-cenario.mjs)
import os,json,glob
import numpy as np
from PIL import Image
R='../cenario-3d-originais/'; OUT='../demo-3d/cenario/'; tot=0
for f in glob.glob(OUT+'*.webp'): os.remove(f)
def salvar(im,n,q):
    global tot
    p=OUT+n+'.webp'; im.save(p,quality=q,method=6); s=os.path.getsize(p)//1024; tot+=s; print(n.ljust(36),im.size[0],s,'KB')
def media(a,r):   # média numa janela quadrada de raio r
    for eixo in (0,1):
        s=np.cumsum(np.pad(a.astype(np.float64),[(r+1,r) if e==eixo else (0,0) for e in (0,1)],mode='edge'),eixo); n=a.shape[eixo]
        a=(np.take(s,range(2*r+1,n+2*r+1),eixo)-np.take(s,range(n),eixo))/(2*r+1)
    return a
ALFA={'tree_small_02_leaves','fir_sapling_medium_twigs','fern_02','nettle_plant','weed_plant_02','grass_medium_01','shrub_04'}
RELEVO={'rock_moss_set_01','boulder_01','dead_tree_trunk_02','gothic_statue','large_castle_door','wine_barrel_01','treasure_chest','stone_fire_pit'}
for x in json.load(open('imagens-usadas.json')):
    m,i=x.split('/'); im=Image.open(f'{R}modelos/{m}/textures/{i}_diff_1k.jpg').convert('RGB')
    if i in ALFA:
        a=Image.open(f'{R}modelos/{m}/alfa.png'); a=np.asarray(a.convert('I') if a.mode.startswith('I') else a.convert('L')).astype(np.float32); a/=max(a.max(),1)
        c=np.asarray(im,np.float32); k=a>.5
        # espalha a cor das folhas para fora do recorte, para não sobrar borda clara
        b=c*k[...,None]; w=k.astype(np.float32)
        for r in (2,4,8,16,32):
            bb=np.dstack([media(b[...,j],r) for j in range(3)]); ww=media(w,r)
            f=(w<.01)&(ww>.001); b[f]=bb[f]/ww[f][:,None]; w[f]=1
        out=np.dstack([b,a*255]).clip(0,255).astype('uint8'); im=Image.fromarray(out,'RGBA').resize((512,512),Image.BOX)
        print('   cobertura',round(float(k.mean()),2)); im.save(OUT+i+'.webp',quality=80,method=6,exact=True); tot+=os.path.getsize(OUT+i+'.webp')//1024; continue
    salvar(im.resize((512,512),Image.LANCZOS),i,80)
    if i in RELEVO: salvar(Image.open(f'{R}modelos/{m}/textures/{i}_nor_gl_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS),i+'_r',72)
for d in sorted(set(os.listdir(R+'texturas'))-{'brown_mud_03','mossy_cobblestone'}):   # os dois ainda não aparecem em nenhum mapa
    t=R+f'texturas/{d}/textures/'; fs=os.listdir(t)
    salvar(Image.open(t+next(f for f in fs if '_diff_' in f)).convert('RGB'),d,72)
    salvar(Image.open(t+next(f for f in fs if '_nor_gl_' in f)).convert('RGB').resize((512,512),Image.LANCZOS),d+'_r',70)
print('total',tot,'KB')
