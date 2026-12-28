# Tira as manchas largas do aço claro das lâminas (cor e aspereza), mantendo riscos finos e o aço escuro. Uso: python -I aco_liso.py <arte> <folhas...>
import sys,numpy as np
from PIL import Image
for q in sys.argv[2:]:
    p=f'{sys.argv[1]}/{q}.webp'; im=Image.open(p); a=np.asarray(im.convert('RGBA'),np.float32)/255; po=f'{sys.argv[1]}/{q}_o.webp'; o=np.asarray(Image.open(po).convert('RGB'),np.float32)/255
    c=a[...,:3]; M=c.max(2); s=(M-c.min(2))/(M+1e-6); m=np.clip((M-.52)/.10,0,1)*np.clip((.16-s)/.05,0,1); mo=np.asarray(Image.fromarray((m*255).astype('uint8')).resize(o.shape[1::-1],Image.BOX),np.float32)/255*(o[...,2]>.75); m*=np.asarray(Image.fromarray(((o[...,2]>.75)*255).astype('uint8')).resize(a.shape[1::-1]),np.float32)/255
    alvo=np.array([.80,.82,.86]); c2=c+(alvo+(c-alvo)*.28-c)*m[...,None]; o2=o.copy(); o2[...,1]+=(.27+(o[...,1]-.27)*.35-o[...,1])*mo
    Image.fromarray((np.dstack([c2,a[...,3]])*255+.5).clip(0,255).astype('uint8')).save(p,quality=86,method=5,exact=True); Image.fromarray((o2*255+.5).clip(0,255).astype('uint8')).save(po,quality=86,method=5); print(q,'aço',round(float(m.mean()),3),'rug',o[mo>.5][:,1].mean(),o2[mo>.5][:,1].mean())
