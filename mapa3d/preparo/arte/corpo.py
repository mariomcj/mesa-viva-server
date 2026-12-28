# Corpo e roupa do jogo (pose T, homem e mulher) e a posição dos ossos num .npz, para servir de molde no Blender.
# Uso: python -I corpo.py "<TESTE CLONE>" corpo.npz
import json,sys,numpy as np
B=sys.argv[1]+'/demo-detalhe/'; j=json.load(open(B+'modelos/pecas.json')); b=open(B+'modelos/pecas.bin','rb').read(); o={}
for n,p in j['pecas'].items():
    if p['esq'] not in 'MF' or n[2:].split('_')[0] not in('humano','couro','simples','cab'): continue
    o[n+'|v']=np.frombuffer(b,'<i2',p['v']*3,p['p']).reshape(-1,3)*1e-4; o[n+'|t']=np.frombuffer(b,'<u2',p['t']*3,p['i']).reshape(-1,3)
def q(a,b): x,y,z,w=a; X,Y,Z,W=b; return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z]
def rot(a,v): return q(q(a,[*v,0]),[-a[0],-a[1],-a[2],a[3]])[:3]
for s in 'MF':
    e=j['esqueletos'][s]; P=[];Q=[]
    for i,n in enumerate(e['nomes']):
        k=e['pai'][i]
        if k<0: P.append(e['t'][i]);Q.append(e['r'][i])
        else: P.append([x+y for x,y in zip(P[k],rot(Q[k],e['t'][i]))]); Q.append(q(Q[k],e['r'][i]))
        o[f'{s}@{n}']=np.array(P[i])
np.savez(sys.argv[2],**o)
for n in ('pelvis','spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','ball_l'):
    if 'M@'+n in o: print(n,o['M@'+n].round(3),o['F@'+n].round(3))
for n in sorted(o):
    if n.endswith('|v') and n[0]=='F': print(n[:-2],len(o[n]),o[n].min(0).round(3),o[n].max(0).round(3))
