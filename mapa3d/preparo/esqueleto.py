# O esqueleto ("fgc_skeleton", CC0) no corpo do jogo: cada osso do modelo vai, rígido, para o osso correspondente do esqueleto M,
# já na pose T, e a malha entra no fim de modelos/pecas.bin como "M_ossos". Assim ele usa as mesmas armas e movimentos das pessoas.
# Uso: blender -b --factory-startup --disable-autoexec --python esqueleto.py -- <fgc_skeleton.blend> <pasta modelos>
import bpy, sys, json, os
import numpy as np
arq, saida = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=arq, use_scripts=False, load_ui=False)
D = json.load(open(os.path.join(saida, 'pecas.json'), encoding='utf8')); E = D['esqueletos']['M']; I = {n: i for i, n in enumerate(E['nomes'])}
def quat(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
R, P = [], []
for i, k in enumerate(E['pai']): r, t = quat(E['r'][i]), np.array(E['t'][i]); R.append(r if k < 0 else R[k] @ r); P.append(t if k < 0 else P[k] + R[k] @ t)
J = lambda n: P[I[n]]
arm = bpy.data.objects['Manny_Armature']; C = lambda v: np.array([v[0], v[2], -v[1]]); H = lambda n: C(arm.matrix_world @ arm.data.bones[n].head_local)
G = .05   # do modelo para metros, na grossura
def tronco(p): return np.array([p[0] * G, .97 + (p[1] - 21.5) * .0483, p[2] * G])
def base(eixo, lado): y = eixo / np.linalg.norm(eixo); x = np.cross(y, lado); x /= np.linalg.norm(x); return np.stack([x, y, np.cross(x, y)], 1)
def trecho(a, b, c, d, la, lb):
    """Leva o osso que vai de a até b (modelo) para c até d (jogo), com o mesmo lado virado para a frente."""
    A, B, k = base(b - a, la), base(d - c, lb), np.linalg.norm(d - c) / np.linalg.norm(b - a); S = np.diag([G, k, G]); return lambda p: c + B @ (S @ (A.T @ (p - a)))
F = np.array([0, 0, 1.]); regra = {}
for n in ('PELVIS',): regra[n] = ('pelvis', tronco)
for n in ('L5', 'L4', 'L3'): regra['VERTEBRAE_' + n] = ('spine_01', tronco)
for n in ('L2', 'L1', 'T12'): regra['VERTEBRAE_' + n] = ('spine_02', tronco)
for k in range(1, 13): regra[f'RIB_T{k}'] = ('spine_03', tronco); regra.setdefault(f'VERTEBRAE_T{k}', ('spine_03', tronco))
regra['STERNUM'] = ('spine_03', tronco)
for n in ('C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1(atlas)'): regra['VERTEBRAE_' + n] = ('neck_01', tronco)
regra['HEAD'] = regra['JAW'] = ('Head', tronco)
for L, l in (('.L', '_l'), ('.R', '_r')):
    ombro = lambda p: tronco(p) + np.array([0, -.035, 0]); regra['SCAPULA' + L] = regra['CLAVICLE' + L] = ('clavicle' + l, ombro)
    lm, lj = H('FING_INDEX_A' + L) - H('FING_PINKY_A' + L), J('index_01' + l) - J('pinky_01' + l)
    regra['HUMERUS' + L] = ('upperarm' + l, trecho(H('HUMERUS' + L), H('ULNA' + L), J('upperarm' + l), J('lowerarm' + l), F, F))
    regra['ULNA' + L] = regra['RADIUS' + L] = ('lowerarm' + l, trecho(H('ULNA' + L), H('HAND' + L), J('lowerarm' + l), J('hand' + l), lm, lj))
    mao = trecho(H('HAND' + L), H('FING_MID_A' + L), J('hand' + l), J('middle_01' + l), lm, lj)
    for n in ('HAND', 'PINKY_PALM'): regra[n + L] = ('hand' + l, mao)
    for a, b in (('INDEX', 'index'), ('MID', 'middle'), ('RING', 'ring'), ('PINKY', 'pinky')):
        ps, qs = [H(f'FING_{a}_{x}{L}') for x in 'ABC'], [J(f'{b}_0{x}{l}') for x in (1, 2, 3)]; ps.append(ps[2] * 2 - ps[1]); qs.append(qs[2] * 2 - qs[1])
        for k, x in enumerate('ABC'): regra[f'FING_{a}_{x}{L}'] = (f'{b}_0{k + 1}{l}', trecho(ps[k], ps[k + 1], qs[k], qs[k + 1], lm, lj))
    ps, qs = [H(n + L) for n in ('THUMB_PALM', 'FING_THUMB_A', 'FING_THUMB_B')], [J(f'thumb_0{x}{l}') for x in (1, 2, 3)]; ps.append(ps[2] * 2 - ps[1]); qs.append(qs[2] * 2 - qs[1])
    for k, n in enumerate(('THUMB_PALM', 'FING_THUMB_A', 'FING_THUMB_B')): regra[n + L] = (f'thumb_0{k + 1}{l}', trecho(ps[k], ps[k + 1], qs[k], qs[k + 1], lm, lj))
    regra['FEMUR' + L] = ('thigh' + l, trecho(H('MCH_femur' + L), H('TIBIA' + L), J('thigh' + l), J('calf' + l), F, F))
    regra['TIBIA' + L] = ('calf' + l, trecho(H('TIBIA' + L), H('FOOT' + L), J('calf' + l), J('foot' + l), F, F))
    a, c = H('FOOT' + L), J('foot' + l); pe = lambda p, a=a, c=c: c + (p - a) * np.array([G, (c[1] - .004) / (a[1] - 1.83), G])
    regra['FOOT' + L] = ('foot' + l, pe)
    for t in ('BIG', 'INDEX', 'MID', 'RING', 'PINKY'):
        for x in 'ABC': regra[f'TOE_{t}_{x}{L}'] = ('ball' + l, pe)
pos, jun, tri = [], [], []; FATOR = {'BONES_SPINE': .16, 'BONES_HEAD': .75, 'BONES_RIBCAGE': .6, 'BONES_PELVIS': .45}
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('BONES_')]:
    for m in list(o.modifiers): o.modifiers.remove(m)
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = FATOR.get(o.name, .5); bpy.ops.object.modifier_apply(modifier='d')
    g = [x.name for x in o.vertex_groups]; b0 = len(pos)
    for v in o.data.vertices:
        ps = sorted(((w.weight, g[w.group]) for w in v.groups if g[w.group] in regra), reverse=True); osso, f = regra[ps[0][1]] if ps else regra['PELVIS']
        pos.append(f(C(o.matrix_world @ v.co))); jun.append(I[osso])
    for p in o.data.polygons: tri.append([b0 + x for x in p.vertices])
    print('@@', o.name, len(o.data.polygons), 'sem grupo', sum(not v.groups for v in o.data.vertices))
pos, tri, jun = np.array(pos), np.array(tri), np.array(jun)
# normais refeitas na pose nova (o espelho pode ter virado as faces: confere pelo volume)
vol = np.einsum('ij,ij->i', pos[tri[:, 0]], np.cross(pos[tri[:, 1]], pos[tri[:, 2]])).sum()
if vol < 0: tri = tri[:, ::-1]
n = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]]); nv = np.zeros_like(pos)
for k in range(3): np.add.at(nv, tri[:, k], n)
nv /= np.linalg.norm(nv, axis=1, keepdims=True) + 1e-12
b = bytearray(open(os.path.join(saida, 'pecas.bin'), 'rb').read()); D['pecas'].pop('M_ossos', None) and None
if D.get('antesDosOssos'): b = b[:D['antesDosOssos']]
D['antesDosOssos'] = len(b)
def grava(a):
    while len(b) % 4: b.append(0)
    o = len(b); b.extend(a.tobytes()); return o
q = len(pos); js = np.zeros((q, 4), 'u1'); js[:, 0] = jun; w = np.zeros((q, 4), 'u1'); w[:, 0] = 255
D['pecas']['M_ossos'] = dict(esq='M', v=q, t=len(tri), p=grava(np.round(pos * 10000).astype('<i2')), n=grava(np.round(nv * 127).astype('i1')), u=grava(np.zeros((q, 2), '<u2')), j=grava(js), w=grava(w), i=grava(tri.astype('<u2')))
open(os.path.join(saida, 'pecas.bin'), 'wb').write(b); json.dump(D, open(os.path.join(saida, 'pecas.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print('@@ total', len(tri), 'tri', q, 'v', 'caixa', pos.min(0).round(3), pos.max(0).round(3), 'volume', round(vol, 4), 'bin', len(b))
