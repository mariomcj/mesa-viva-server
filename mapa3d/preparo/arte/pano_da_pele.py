# Escurece a roupa de baixo pintada na pele do corpo-base (era verde-oliva depois do tom de pele). Uso: python -I pano_da_pele.py <pasta arte>
import sys,numpy as np
from PIL import Image,ImageFilter
for q in 'MF':
    p=f'{sys.argv[1]}/pele_humano_{q}.webp'; a=np.asarray(Image.open(p).convert('RGB'),np.float32)/255; r,b=a[...,0],a[...,2]; Y,X=np.mgrid[0:a.shape[0],0:a.shape[1]]/a.shape[0]; corpo=(Y>.352)&~((Y<.42)&(X>.245)&(X<.45))   # fora do rosto e da cabeça
    m=Image.fromarray(((corpo&(b>r*1.15)&(b>.88))*255).astype('uint8')).filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(1.5)); k=np.asarray(m,np.float32)[...,None]/255
    print(q,'cobertura',round(float(k.mean()),3)); n=a*(1-k)+np.array([.17,.17,.20])*k; Image.fromarray((np.clip(n,0,1)*255+.5).astype('uint8')).save(p,quality=86,method=5)
