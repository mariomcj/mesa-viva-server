# Põe a arte no formato do jogo: public/mapa3d/arte/completa (ficha e TV) e arte/leve (combate no celular).
# .bin: [tamanho do cabeçalho, uint32][JSON][dados]. Por vértice: posição int16 (0,1 mm), normal int16 (octaedro), uv uint16; índices uint16 ou uint32.
# Uso: python -I compactar.py <arte 2048> <glbs leves> <public/mapa3d/arte>
import sys, os, json, struct, glob, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
A, L, S = sys.argv[1:4]; TIPO = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; DIM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def ler(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); base = 28 + n
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = DIM[a['type']]; assert 'byteStride' not in v or v['byteStride'] == d * 4
        return np.frombuffer(b, TIPO[a['componentType']], a['count'] * d, base + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, d)
    for x in j['nodes']:
        if 'mesh' not in x: continue
        assert not any(k in x for k in ('translation', 'rotation', 'scale', 'matrix')), x
        for p in j['meshes'][x['mesh']]['primitives']: yield x['name'], acc(p['attributes']['POSITION']), acc(p['attributes']['NORMAL']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices'])[:, 0]
def octa(n):
    n = n / np.maximum(1e-9, np.abs(n).sum(1, keepdims=True)); s = np.where(n >= 0, 1., -1.); return np.where(n[:, 2:3] < 0, (1 - np.abs(n[:, [1, 0]])) * s[:, :2], n[:, :2])
def malhas(par):
    f, d = par; nome = os.path.splitext(os.path.basename(f))[0]; c, dados, o = [], [], 0; t = 0
    def bota(a):
        nonlocal o; b = a.tobytes(); b += b'\0' * (-len(b) % 4); dados.append(b); r = o; o += len(b); return r
    for n, p, q, u, i in ler(f):
        assert np.abs(p).max() < 3.27 and u.min() > -1e-3 and u.max() < 1.001, (nome, n, u.min(), u.max())
        c.append({'n': n, 'v': len(p), 't': len(i) // 3, 'p': bota(np.round(p * 1e4).astype('<i2')), 'q': bota(np.round(octa(q.astype('f8')) * 32767).astype('<i2')), 'u': bota(np.round(np.clip(u, 0, 1) * 65535).astype('<u2')), 'i': bota(i.astype('<u2' if len(p) < 65536 else '<u4'))}); t += len(i) // 3
    h = json.dumps({'pecas': c}, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); os.makedirs(d, exist_ok=True); open(f'{d}/{nome}.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(dados)); return t
SO_COR = {'olho_n'}   # não usada pelo jogo
def imagem(par):
    f, d, lado = par; n = os.path.splitext(os.path.basename(f))[0]
    if n in SO_COR: return
    im = Image.open(f); W, H = im.size; k = lado / 2 if n.endswith('_o') and max(W, H) >= 1024 else lado; z = min(1, k / max(W, H)); a = np.asarray(im)
    if n.endswith('_n') and z < 1:   # relevo: a média dos vetores, normalizada de novo
        q = round(1 / z); v = a.astype('f4')[:H // q * q, :W // q * q].reshape(H // q, q, W // q, q, 3).mean((1, 3)) / 127.5 - 1; v /= np.maximum(1e-6, np.linalg.norm(v, axis=2, keepdims=True)); im = Image.fromarray(np.round((v + 1) * 127.5).astype('u1'))
    elif z < 1: im = Image.merge(im.mode, [c.resize((round(W * z), round(H * z)), Image.LANCZOS) for c in im.split()])   # canal por canal: o alfa é a máscara do pano, não transparência
    os.makedirs(d, exist_ok=True); im.save(f'{d}/{n}.webp', quality=88 if n.endswith('_n') else 86, method=6, exact=True)
with ThreadPoolExecutor(8) as ex:
    a = sum(ex.map(malhas, [(f, S + '/completa') for f in glob.glob(A + '/*.bin')])); b = sum(ex.map(malhas, [(f, S + '/leve') for f in glob.glob(L + '/*.glb')])); I = glob.glob(A + '/*.webp'); list(ex.map(imagem, [(f, S + '/' + q, l) for q, l in (('completa', 1024), ('leve', 512)) for f in I]))
print('triângulos', a, b)
