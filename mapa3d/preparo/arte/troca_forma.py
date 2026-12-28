# Leva a forma (posição e normal) de um GLB para outro com os mesmos vértices, mantendo o uv já gravado. Uso: python -I troca_forma.py forma.glb gravado.glb saida
import sys,json,struct,numpy as np
def abre(p):
    b=bytearray(open(p,'rb').read()); n=struct.unpack('<I',b[12:16])[0]; return b,json.loads(b[20:20+n]),28+n
def onde(j,i,base): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; return base+v.get('byteOffset',0)+a.get('byteOffset',0),a['count']*12,a
f,jf,bf=abre(sys.argv[1]); g,jg,bg=abre(sys.argv[2]); M=lambda j:{x['name']:j['meshes'][x['mesh']]['primitives'][0]['attributes'] for x in j['nodes'] if 'mesh' in x}; mf,mg=M(jf),M(jg); assert set(mf)==set(mg)
for k in mg:
    for at in ('POSITION','NORMAL'):
        o1,t1,a1=onde(jf,mf[k][at],bf); o2,t2,a2=onde(jg,mg[k][at],bg); assert t1==t2,(k,t1,t2); g[o2:o2+t2]=f[o1:o1+t1]
open(sys.argv[3],'wb').write(g); print(sys.argv[3],'ok')
