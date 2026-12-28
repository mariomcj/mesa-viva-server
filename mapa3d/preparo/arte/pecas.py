# Armas e armaduras detalhadas, modeladas por código sobre o corpo do jogo. Blender 4.5:
#   blender -b --factory-startup -P pecas.py -- <corpo.npz> <saida> <guerreiro|mago> [tamanho]
# Medidas em metros, no espaço do personagem na pose T (x: esquerda dele, y: cima, z: frente). O nome do objeto diz o osso: "osso|peça".
import bpy, bmesh, sys, math, os, numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--')+1:]; MOLDE, SAIDA, QUEM, TAM = A[0], A[1], A[2], int(A[3]) if len(A) > 3 else 2048
BASE_CLASSES = ('guerreiro', 'mago', 'ladino', 'clerigo', 'artifice', 'monge', 'bruto')   # nas folhas de armas cada peça só sombreia a si mesma
sin, cos, pi, exp = math.sin, math.cos, math.pi, math.exp
bpy.ops.wm.read_factory_settings(use_empty=True)
Z = np.load(MOLDE); G = lambda p: (p[0], -p[2], p[1])
def bvh(*ns):
    V = []; T = []; b = 0
    for n in ns: v, t = Z[n+'|v'], Z[n+'|t']; V += [Vector(map(float, x)) for x in v]; T += [tuple(int(i)+b for i in f) for f in t]; b += len(v)
    return BVHTree.FromPolygons(V, T)
def suave01(a, b, x): t = max(0, min(1, (x-a)/(b-a))); return t*t*(3-2*t)
mix = lambda a, b, t: a+(b-a)*t

# ── materiais procedurais (vão para a textura no fim) ──
def mat(nome, cor, metal, rug, grao, borda, sujeira=.8, pano=0., bump=.4):
    """grao: (tipo, escala, força). borda: cor onde o canto gasta."""
    m = bpy.data.materials.new(nome); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links; N.clear()
    def n(k, **p):
        o = N.new(k)
        for a, v in p.items():
            if a.startswith('i_'): o.inputs[a[2:].replace('_', ' ')].default_value = v
            elif a[0] == '_': o.inputs[int(a[1:])].default_value = v
            else: setattr(o, a, v)
        return o
    lk = L.new
    def op(o, a, b=None, **k):
        x = n('ShaderNodeMath', operation=o, **k)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: lk(v, x.inputs[i])
        return x.outputs[0]
    def mistura(a, b, f, modo='MIX'):
        x = n('ShaderNodeMix', data_type='RGBA', blend_type=modo)
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (int, float, tuple)): x.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
            else: lk(v, x.inputs[i])
        return x.outputs[2]
    def faixa(v, a, b, c=0., d=1.):
        x = n('ShaderNodeMapRange', clamp=True); lk(v, x.inputs[0])
        for i, q in enumerate((a, b, c, d)): x.inputs[i+1].default_value = q
        return x.outputs[0]
    co = n('ShaderNodeTexCoord').outputs['Object']; uv = n('ShaderNodeUVMap', uv_map='fio').outputs[0]
    ruido = lambda e, det=5, v=co, r=.55: (lambda x: (lk(v, x.inputs['Vector']), x.outputs[0])[1])(n('ShaderNodeTexNoise', i_Scale=e, i_Detail=det, i_Roughness=r))
    bev = n('ShaderNodeBevel', samples=6 if TAM > 0 else 2, i_Radius=.0035); geo = n('ShaderNodeNewGeometry'); dot = n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); lk(bev.outputs[0], dot.inputs[0]); lk(geo.outputs['Normal'], dot.inputs[1])
    canto = faixa(dot.outputs['Value'], .985, .82); ao = n('ShaderNodeAmbientOcclusion', samples=12 if TAM > 0 else 1, i_Distance=.035); ao.only_local = QUEM not in BASE_CLASSES; fundo = faixa(ao.outputs['AO'], .85, .25); macro = ruido(9, 4); fino = ruido(60, 6)
    gasto = op('MULTIPLY', canto, faixa(op('ADD', op('MULTIPLY', macro, .6), op('MULTIPLY', fino, .5)), .42, .62)); gasto = op('MULTIPLY', gasto, op('SUBTRACT', 1., fundo)); suj = op('MULTIPLY', op('MAXIMUM', fundo, faixa(macro, .56, .8, 0, .45)), sujeira)
    tipo, esc, forca = grao
    if tipo == 'metal':     # martelado leve e riscos em duas direções
        def risco(rx, ry):
            mp = n('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (rx, ry, .4); mp.inputs['Scale'].default_value = (260, 7, 7); lk(co, mp.inputs[0]); return faixa(ruido(1., 3, mp.outputs[0]), .63, .72)
        r = op('MAXIMUM', risco(.3, .9), risco(1.4, -.5)); alt = op('SUBTRACT', op('MULTIPLY', ruido(esc, 2), .55), op('MULTIPLY', r, .10)); varia = op('ADD', op('MULTIPLY', op('SUBTRACT', fino, .5), .22), op('MULTIPLY', r, .12)); tom = faixa(macro, .3, .7, .88, 1.06)
    elif tipo == 'couro':
        v = n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', i_Scale=esc); lk(co, v.inputs['Vector']); p = faixa(v.outputs[0], 0, .16); alt = op('ADD', op('MULTIPLY', p, .5), op('MULTIPLY', fino, .5)); varia = op('MULTIPLY', op('SUBTRACT', macro, .5), .4); tom = op('MULTIPLY', faixa(macro, .25, .75, .62, 1.3), faixa(p, 0, 1, .72, 1))
    elif tipo == 'madeira':  # veio ao longo do fio (uv "fio": x comprimento, y volta)
        mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (esc*.09, esc, 1); lk(uv, mp.inputs[0]); d = n('ShaderNodeTexNoise', i_Scale=1., i_Detail=7, i_Roughness=.62, i_Distortion=1.1); lk(mp.outputs[0], d.inputs['Vector']); alt = op('ADD', d.outputs[0], op('MULTIPLY', fino, .25)); varia = op('MULTIPLY', op('SUBTRACT', d.outputs[0], .5), -.5); tom = faixa(d.outputs[0], .3, .72, .42, 1.45)
    else:                    # pano: trama fina e fio puxado
        w1 = n('ShaderNodeTexWave', bands_direction='X', i_Scale=esc); w2 = n('ShaderNodeTexWave', bands_direction='Y', i_Scale=esc); lk(uv, w1.inputs[0]); lk(uv, w2.inputs[0]); alt = op('ADD', op('MULTIPLY', op('MAXIMUM', w1.outputs[1], w2.outputs[1]), .6), op('MULTIPLY', fino, .5)); varia = op('MULTIPLY', op('SUBTRACT', macro, .5), .2); tom = faixa(macro, .25, .75, .84, 1.1)
    base = mistura(cor, tuple(c*.0 for c in cor), 0.); tn = n('ShaderNodeCombineColor')
    for i in range(3): lk(tom, tn.inputs[i])
    c = mistura(base, tn.outputs[0], 1., 'MULTIPLY'); c = mistura(c, (.045, .033, .024), op('MULTIPLY', suj, .8)); c = mistura(c, borda, op('MULTIPLY', gasto, .85))
    rg = op('ADD', op('ADD', rug, varia), op('SUBTRACT', op('MULTIPLY', suj, .35), op('MULTIPLY', gasto, .12))); rg = op('MINIMUM', op('MAXIMUM', rg, .12), 1.); mt = op('MULTIPLY', op('SUBTRACT', 1., op('MULTIPLY', suj, .65)), float(metal))
    b = n('ShaderNodeBump', i_Strength=bump, i_Distance=.0022*forca); lk(alt, b.inputs['Height']); lk(bev.outputs[0], b.inputs['Normal'])
    pr = n('ShaderNodeBsdfDiffuse'); lk(b.outputs[0], pr.inputs['Normal']); orm = n('ShaderNodeCombineColor'); lk(faixa(ao.outputs['AO'], 0, 1, .25, 1), orm.inputs[0]); lk(rg, orm.inputs[1]); lk(mt, orm.inputs[2])
    masc = n('ShaderNodeCombineColor'); [setattr(masc.inputs[i], 'default_value', float(pano)) for i in range(3)]
    em = n('ShaderNodeEmission'); out = n('ShaderNodeOutputMaterial'); im = n('ShaderNodeTexImage'); N.active = im
    m['_'] = 1; PASSES[nome] = (lk, pr.outputs[0], em, out, im, {'cor': c, 'orm': orm.outputs[0], 'masc': masc.outputs[0]}); return m
PASSES = {}
ACO = mat('aco', (.58, .595, .63), 1, .31, ('metal', 26, 1.), (.86, .88, .92))
ACO2 = mat('aco2', (.20, .21, .235), 1, .40, ('metal', 26, 1.2), (.66, .68, .72))
OURO = mat('ouro', (.72, .43, .13), 1, .30, ('metal', 40, .7), (1., .78, .42), .9)
LAMINA = mat('lamina', (.70, .72, .76), 1, .30, ('metal', 14, .25), (.95, .96, 1.), .45)
COURO = mat('couro', (.125, .058, .027), 0, .58, ('couro', 210, 1.), (.40, .235, .13))
COURO2 = mat('couro2', (.040, .026, .020), 0, .55, ('couro', 210, 1.), (.22, .14, .09))
PAU = mat('pau', (.165, .085, .040), 0, .62, ('madeira', 9, 1.6), (.46, .30, .17), .9, bump=.7)
PAU2 = mat('pau2', (.115, .066, .038), 0, .66, ('madeira', 6, 2.6), (.42, .28, .17), .9, bump=.9)
PANO = mat('pano', (.50, .50, .50), 0, .88, ('pano', 90, .8), (.72, .72, .72), .55, 1.)
TINTA = mat('tinta', (.52, .52, .52), 0, .50, ('madeira', 9, 1.1), (.30, .20, .12), .8, 1.)
CREME = mat('creme', (.66, .57, .42), 0, .80, ('pano', 90, .6), (.80, .72, .58))
TECIDO2 = mat('tecido2', (.050, .042, .058), 0, .86, ('pano', 90, .8), (.16, .14, .18), .5)
PEDRA = mat('pedra', (.21, .205, .20), 0, .80, ('couro', 60, 1.), (.42, .41, .39))
LATAO = mat('latao', (.60, .40, .16), 1, .36, ('metal', 34, .9), (.92, .74, .42), 1.)
COBRE = mat('cobre', (.55, .24, .13), 1, .38, ('metal', 34, .9), (.95, .58, .40), 1.)
OSSO = mat('osso', (.60, .52, .38), 0, .55, ('couro', 40, .6), (.80, .74, .60), 1.)
PELO = mat('pelo', (.115, .070, .042), 0, .92, ('madeira', 30, 1.2), (.34, .23, .14), .8)
PELO2 = mat('pelo2', (.30, .24, .18), 0, .92, ('madeira', 30, 1.2), (.52, .44, .34), .7)
MADEIRA = mat('contas', (.150, .050, .026), 0, .38, ('madeira', 40, .5), (.42, .18, .10), .7)
VIDRO = mat('vidro', (.10, .36, .42), .25, .13, ('metal', 14, .1), (.5, .8, .85), .3)
CORDA = mat('fio', (.42, .30, .16), 0, .85, ('couro', 320, 1.), (.62, .48, .30))

# ── malhas ──
OBJ = []
DENTRO = {'tabua', 'elmo', 'chapeu'}   # peças com o lado de dentro próprio; nas outras o jogo desenha os dois lados
def obj(nome, V, F, m, fio=None, uv=None, esp=0, bisel=0, seg=1, sub=0, suaviza=60):
    """fio: direção do veio, por vértice ou por canto de face. uv: desdobramento em metros, por canto; sem ele, o Blender desdobra."""
    me = bpy.data.meshes.new(nome); me.from_pydata([G(v) for v in V], [], [tuple(f) for f in F]); me.materials.append(m); o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
    l = me.uv_layers.new(name='fio').data; w = me.uv_layers.new(name='uv').data; fio = fio or [(v[0]*4, (v[1]+v[2])*4) for v in V]; canto = isinstance(fio[0], list)
    for k, pl in enumerate(me.polygons):
        for c, li in enumerate(pl.loop_indices): l[li].uv = fio[k][c] if canto else fio[me.loops[li].vertex_index]; w[li].uv = uv[k][c] if uv else (0, 0)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if not esp else None; bm.to_mesh(me); bm.free(); duas = nome.split('|')[1] in DENTRO
    if sub: x = o.modifiers.new('s', 'SUBSURF'); x.levels = x.render_levels = sub
    if esp:
        x = o.modifiers.new('e', 'SOLIDIFY'); x.thickness = abs(esp); x.offset = 1 if esp > 0 else -1; x.use_rim_only = not duas; x.use_even_offset = nome.split('|')[1] not in {'manto', 'tira', 'ponta', 'mantelete', 'pele', 'alca', 'manga', 'tanga'}; x.use_quality_normals = True
        if duas: me.materials.append(m); x.material_offset = 1
    if bisel: x = o.modifiers.new('b', 'BEVEL'); x.width = bisel; x.segments = seg; x.limit_method = 'ANGLE'; x.angle_limit = math.radians(40); x.loop_slide = False
    bpy.context.view_layer.objects.active = o
    dg = bpy.context.evaluated_depsgraph_get(); novo = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = novo; novo.shade_smooth(); novo.set_sharp_from_angle(angle=math.radians(suaviza)); OBJ.append(o)
    if duas and esp:       # o lado de dentro ganha a própria tira na textura
        w = novo.uv_layers['uv'].data
        for pl in novo.polygons:
            if pl.material_index:
                for li in pl.loop_indices: w[li].uv = (w[li].uv[0], w[li].uv[1]+50)
                pl.material_index = 0
        novo.materials.pop(index=1)
    o['uv'] = bool(uv); return o
_ilha = [0]
def tiras(V, nu, nv, c, larg=None):
    """Desdobra uma grade (nu × nv faces, c vértices por linha) em metros, cortando o que passa de 70 cm. Devolve (uv, fio) por canto."""
    P = [Vector(v) for v in V]; W = max(sum((P[j*c+(i+1) % c]-P[j*c+i]).length for i in range(nu)) for j in range(nv+1)); hs = [0]
    for j in range(nv): hs.append(hs[-1]+max(1e-4, sum((P[(j+1)*c+i]-P[j*c+i]).length for i in range(c))/c))
    H = hs[-1]; ku = max(1, math.ceil(W/.70)); kv = max(1, math.ceil(H/1.0)); uv = []; fio = []; _ilha[0] += 1; b = _ilha[0]
    for j in range(nv):
        for i in range(nu):
            q = (min(ku-1, i*ku//nu)+min(kv-1, j*kv//nv)*ku); f = lambda x, y: (x/nu*W+b*3, hs[y]+q*2); uv.append([f(i, j), f(i+1, j), f(i+1, j+1), f(i, j+1)]); g = lambda x, y: (hs[y]*4+b*.37, x/nu*W*4+b*.61); fio.append([g(i, j), g(i+1, j), g(i+1, j+1), g(i, j+1)])
    return uv, fio
def tampa(n, r):
    _ilha[0] += 1; return [(_ilha[0]*3+cos(k/n*2*pi)*r, sin(k/n*2*pi)*r) for k in range(n)]
def folha(nome, f, nu, nv, m, fecha=False, **k):
    """Superfície f(u, v) com u e v de 0 a 1. Fechada em u quando dá a volta."""
    V = []; F = []; fio = []; c = nu if fecha else nu+1
    for j in range(nv+1):
        for i in range(c): V.append(f(i/nu, j/nv)); fio.append((j/nv*2, i/nu*2))
    for j in range(nv):
        for i in range(nu): a = j*c+i; b = j*c+(i+1) % c; F.append((a, b, b+c, a+c))
    uv, fio = tiras(V, nu, nv, c); return obj(nome, V, F, m, fio, uv, **k)
def tubo(nome, pts, r, m, n=8, fecha=False, pontas=True, achata=None, torce=0, **k):
    P = [Vector(p) for p in pts]; q = len(P); V = []; F = []; fio = []; R = r if callable(r) else (lambda t: r); ref = None; comp = 0
    for i, p in enumerate(P):
        d = ((P[(i+1) % q]-P[i-1]) if fecha else (P[min(q-1, i+1)]-P[max(0, i-1)])).normalized()
        ref = (ref - d*ref.dot(d)).normalized() if ref else d.orthogonal().normalized(); lado = d.cross(ref); t = i/(q-1); comp += (P[i]-P[i-1]).length if i else 0
        for j in range(n):
            a = j/n*2*pi+torce*t; x, y = cos(a), sin(a); rr = R(t) if not callable(getattr(R, 'dupla', None)) else 0
            if achata: x *= achata[0]; y *= achata[1]
            V.append(p+(ref*x+lado*y)*rr); fio.append((comp*5, j/n*2))
    for i in range(q if fecha else q-1):
        for j in range(n): a = i*n+j; b = i*n+(j+1) % n; c = ((i+1) % q)*n; F.append((a, b, c+(j+1) % n, c+j))
    L = V+V[:n] if fecha else V; uv, fio = tiras(L, n, q if fecha else q-1, n); fio = [[(x, y) for x, y in f] for f in fio]
    if pontas and not fecha:
        for l, r_ in ((list(range(n)), R(0)), (list(range((q-1)*n, q*n))[::-1], R(1))): F.append(tuple(l)); uv.append(tampa(n, r_)); fio.append(uv[-1])
    return obj(nome, V, F, m, fio, uv, **k)
def giro(nome, perfil, centro, eixo, m, n=24, **k):
    """Torno: perfil [(raio, altura)] em volta do eixo."""
    e = Vector(eixo).normalized(); a = e.orthogonal().normalized(); b = e.cross(a); c = Vector(centro); V = []; F = []; q = len(perfil); fio = []
    for i, (r, h) in enumerate(perfil):
        for j in range(n): t = j/n*2*pi; V.append(c+e*h+(a*cos(t)+b*sin(t))*max(r, 1e-4)); fio.append((h*5, j/n*2))
    for i in range(q-1):
        for j in range(n): x = i*n+j; y = i*n+(j+1) % n; F.append((x, y, y+n, x+n))
    uv, fio = tiras(V, n, q-1, n)
    for l, r_ in ((list(range(n))[::-1], perfil[0][0]), (list(range((q-1)*n, q*n)), perfil[-1][0])): F.append(tuple(l)); uv.append(tampa(n, r_)); fio.append(uv[-1])
    return obj(nome, V, F, m, fio, uv, **k)
def rebite(nome, p, n, r=.0055, m=None): return giro(nome, [(r, 0), (r*.92, r*.45), (r*.55, r*.8), (.0001, r*.9)], p, n, m or OURO, 8)
def caixa(nome, c, t, m, bisel=.003, giroz=None, **k):
    V = [Vector((x*t[0]/2, y*t[1]/2, z*t[2]/2)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    if giroz: V = [giroz @ v for v in V]
    return obj(nome, [v+Vector(c) for v in V], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bisel=bisel, seg=2, **k)
def borrar(M, volta, n=2):
    M = np.array(M, float)
    for _ in range(n):
        a = np.roll(M, 1, 1); b = np.roll(M, -1, 1)
        if not volta: a[:, 0] = M[:, 0]; b[:, -1] = M[:, -1]
        c = np.vstack([M[:1], M[:-1]]); d = np.vstack([M[1:], M[-1:]]); M = (M*2+a+b+c+d)/6
    return M
class Molde:
    """Raio do corpo em volta de um eixo reto (p0→p1), medido por fora e alisado."""
    def __init__(s, arv, p0, p1, na=48, nh=24, liso=2, padrao=.08, maxi=.3):
        s.p0, s.p1, s.na, s.nh = Vector(p0), Vector(p1), na, nh; d = (s.p1-s.p0); s.e = d.normalized(); s.a = Vector((0, 0, 1)) if abs(s.e.z) < .9 else Vector((0, 1, 0)); s.a = (s.a-s.e*s.a.dot(s.e)).normalized(); s.b = s.e.cross(s.a); M = []
        for h in range(nh+1):
            l = []
            for k in range(na):
                t = k/na*2*pi; u = s.a*cos(t)+s.b*sin(t); c = s.p0.lerp(s.p1, h/nh); x = arv.ray_cast(c+u*maxi, -u, maxi); l.append((x[0]-c).length if x[0] else np.nan)
            l = np.array(l); bom = ~np.isnan(l); l = np.where(bom, l, np.interp(np.arange(na), np.flatnonzero(bom), l[bom], period=na) if bom.any() else padrao); M.append(l)
        s.M = borrar(M, True, liso)
    def raio(s, h, t):
        x = (t/(2*pi) % 1)*s.na; y = max(0, min(1, h))*s.nh; i = int(x) % s.na; j = min(s.nh-1, int(y)); fx, fy = x-int(x), y-j; M = s.M; k = (i+1) % s.na; return mix(mix(M[j][i], M[j][k], fx), mix(M[j+1][i], M[j+1][k], fx), fy)
    def ponto(s, h, t, fora=0): return s.p0.lerp(s.p1, h)+(s.a*cos(t)+s.b*sin(t))*(s.raio(h, t)+fora)
def borda(nome, f, m=OURO, r=.0042, n=40, fecha=False): return tubo(nome, [f(i/(n if fecha else n-1)) for i in range(n)], r, m, 6, fecha=fecha)

def moldes():
    global corpo, braco, perna, T, ab, C, K, J, hj, L, hb
    corpo = bvh('M_couro_body', 'M_humano_torso'); braco = bvh('M_couro_arms', 'M_humano_antebracos', 'M_humano_bracos'); perna = bvh('M_couro_legs', 'M_humano_coxas', 'M_humano_canelas')
    Y0, Y1 = 1.115, 1.535; T = Molde(corpo, (0, Y0, -.012), (0, Y1, -.030), 60, 26, 5)
    ab = lambda v: mix(1.60, 1.50, suave01(0, .5, v))*1 - .72*suave01(.52, .92, v)
    C = Molde(bvh('M_couro_body', 'M_couro_legs', 'M_humano_torso'), (0, .90, -.012), (0, 1.16, -.010), 48, 20, 6)
    K = Molde(perna, (.082, .97, -.003), (.082, .499, -.02), 40, 20, 4)
    J = Molde(perna, (.082, .56, -.022), (.082, .10, -.050), 40, 28, 6, maxi=.105)
    hj = lambda y: (.56-y)/.46
    L = Molde(braco, (.44, 1.425, -.066), (.735, 1.425, -.037), 36, 24, 6, .05, .14); hb = lambda x: (x-.44)/.295
def g_peito(sol=True):
    def placa(sinal):
        def f(u, v):
            x = u*2-1; topo = mix(.80, .955, suave01(.35, 1., abs(x))) if sinal > 0 else mix(.90, .965, suave01(.3, 1., abs(x))); h = mix(-.045, topo, v); t = x*ab(h)+(0 if sinal > 0 else pi)
            q = exp(-(x*ab(h)/.20)**2); fora = .013+.006*sin(pi*min(1, h*1.15))
            if sinal > 0: fora += .017*q*sin(pi*min(1, h*1.05))**.7+.008*exp(-((abs(x)*ab(h)-.62)/.3)**2)*exp(-((h-.62)/.2)**2)
            else: fora += .004*q
            fora += .010*exp(-(v/.05)**2); return T.ponto(h, t, fora)
        return f
    pf, pc = placa(1), placa(-1); folha('spine_03|peito', pf, 34, 22, ACO, esp=.0045, bisel=.0012); folha('spine_03|costas', pc, 28, 18, ACO, esp=.0045, bisel=.0012)
    e = lambda f, d=.0025: (lambda t: Vector(f(*t))+Vector((f(*t)[0], 0, f(*t)[2]+.012)).normalized()*d)
    def volta(f):  # contorno da placa
        def g(t):
            t *= 4; k = int(min(3.999, t)); w = t-k; p = [(w, 0), (1, w), (1-w, 1), (0, 1-w)][k]; q = Vector(f(*p)); d = Vector((q.x, 0, q.z+.012)).normalized(); return q+d*.0025
        return g
    borda('spine_03|fpeito', volta(pf), OURO, .0044, 112, True); borda('spine_03|fcostas', volta(pc), ACO2, .0042, 88, True)
    # frisos gravados: dois sulcos dourados de cada lado da quina e o sol no peito
    for s in (-1, 1): tubo('spine_03|friso', [Vector(pf(.5+s*(.035+.20*sin(k/17*pi*.62)**1.4), .10+.78*k/17))+Vector((0, 0, .0058)) for k in range(18)], lambda t: .0026*(.35+sin(pi*t)), OURO, 6)
    if sol: g_sol(Vector(pf(.5, .63)))
    g_correias(pf, pc)
def g_sol(q):
    giro('spine_03|sol', [(.031, 0), (.031, .005), (.027, .008), (.022, .0065), (.018, .007), (.010, .0115), (.0001, .013)], q+Vector((0, 0, .0015)), (0, .06, 1), OURO, 24)
    for k in range(12):
        t = k/12*2*pi; d = Vector((cos(t), sin(t), 0)); l = .024 if k % 2 else .034; n = Vector((-d.y, d.x, 0)); a0 = q+d*.034; z = lambda p: Vector((p.x, p.y, 0))
        def noz(p):
            x = corpo.ray_cast(Vector((p.x, p.y, .5)), Vector((0, 0, -1)), 1); return None
        V = [a0+n*.0075+Vector((0, 0, -.004)), a0-n*.0075+Vector((0, 0, -.004)), a0+d*l+Vector((0, 0, -.012-.16*abs(d.x)*l*2)), a0+Vector((0, 0, .008))]; obj('spine_03|raio', V, [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], OURO)
def g_correias(pf, pc):
    for s in (-1, 1):
        for h in (.22, .42):
            ps = [T.ponto(h, s*(1.32+.52*k/8), .021) for k in range(9)]; tubo('spine_03|correia', ps, .011, COURO, 8, achata=(1, .24)) ; p = ps[4]; giro('spine_03|fivela', [(.013, 0), (.013, .003), (.008, .004), (.0075, .001)], p+Vector((s*.002, 0, 0)), (s, 0, 0), OURO, 4)
        ps = [Vector(pf(.5+s*.40, .985)).lerp(Vector(pc(.5-s*.40, .985)), k/8)+Vector((0, .020*sin(pi*k/8)+.004, 0)) for k in range(9)]; tubo('spine_03|ombreira', ps, .017, COURO, 8, achata=(1, .22)); rebite('spine_03|rb', ps[1]+Vector((0, .003, .004)), (0, .6, .8)); rebite('spine_03|rb', ps[7]+Vector((0, .003, -.004)), (0, .6, -.8))
def g_gorjal():
    # gorjal: dois anéis no pescoço
    for (y0, y1, r0, r1, m) in ((1.462, 1.530, 1.62, 1.02, ACO), (1.520, 1.564, .99, .95, ACO)):
        def f(u, v, y0=y0, y1=y1, r0=r0, r1=r1): t = u*2*pi; r = mix(r0, r1, suave01(0, 1, v)); return Vector((sin(t)*.088*r, mix(y0, y1, v)-.026*cos(t)*(1-.5*v), -.032+cos(t)*.094*r))
        folha('spine_03|gorjal', f, 28, 4, m, True, esp=.004, bisel=.001); borda('spine_03|fgorjal', lambda t, f=f: Vector(f(t, 1))+Vector((0, .001, 0)), OURO, .0036, 36, True)
def g_cintura():
    # ── cintura: cinto, faldar de três lâminas ──
    for i, (y0, y1, o) in enumerate(((1.145, 1.075, .012), (1.09, 1.022, .017), (1.037, .958, .024))):
        def f(u, v, y0=y0, y1=y1, o=o): y = mix(y0, y1, v); t = u*2*pi; return C.ponto((y-.90)/.26, t, o+.010*v+.006*exp(-(math.remainder(t, 2*pi)/.18)**2))
        osso = 'spine_01' if i == 0 else 'pelvis'; folha(osso+'|faldar', f, 40, 4, ACO, True, esp=.0038, bisel=.001); borda(osso+'|ffaldar', lambda t, f=f: Vector(f(t, 1)), ACO2 if i < 2 else OURO, .0036, 48, True)
        for k in range(10): t = (k+.5)/10; p = Vector(f(t, .72)); d = Vector((p.x, 0, p.z+.01)).normalized(); rebite(osso+'|rb', p+d*.0035, d, .0045)
    cinto = lambda u, v: C.ponto((mix(1.118, 1.150, v)-.90)/.26, u*2*pi, .024); folha('spine_01|cinto', cinto, 40, 2, COURO, True, esp=.005, bisel=.0015)
    p = Vector(cinto(0, .5)); 
    for dx, dy, w, h in ((-.019, 0, .006, .046), (.019, 0, .006, .046), (0, .020, .044, .006), (0, -.020, .044, .006), (.006, 0, .026, .0045)): caixa('spine_01|fivela', p+Vector((dx, dy, .009)), (w, h, .006), OURO, .0015)
def g_coxas():
    # ── coxas ──
    for i, (h0, h1) in enumerate(((.015, .20), (.17, .36), (.33, .54))):
        def f(u, v, h0=h0, h1=h1, i=i): x = u*2-1; t = .50+x*(1.02-.10*i); q = 1-.28*abs(x)**2.5 if i == 2 else 1; return K.ponto(mix(h0, h1, v*q), t, .020-.003*i+.007*v+.004*exp(-(x/.12)**2))
        folha('thigh_l|coxa', f, 18, 5, ACO, esp=.0038, bisel=.001); borda('thigh_l|fcoxa', lambda t, f=f: Vector(f(t, 1)), OURO if i == 2 else ACO2, .0034, 26)
        for x in (.08, .92): p = Vector(f(x, .5)); d = (p-Vector((.082, p.y, -.003))).normalized(); rebite('thigh_l|rb', p+d*.0035, d, .0045)
def g_canelas():
    # ── joelho e canela ──
    def joelho(u, v): x = u*2-1; z = v*2-1; r = math.sqrt(min(1, x*x*.55+z*z*.8)); return J.ponto(hj(mix(.565, .435, v)), x*1.05, .010+.026*max(0, 1-r*r)+.010*exp(-(x/.16)**2)*max(0, 1-z*z))
    folha('calf_l|joelho', joelho, 18, 10, ACO, esp=.004, bisel=.001); borda('calf_l|fjoelho', lambda t: Vector(joelho(t, 0)), OURO, .0036, 24); borda('calf_l|fjoelho', lambda t: Vector(joelho(t, 1)), OURO, .0036, 24)
    def asa(u, v): t = u*2*pi; r = .036*(1+.10*cos(t*5))*v; p = J.ponto(hj(.500), -1.30, .012); return p+Vector((.012*(1-v*v), sin(t)*r, cos(t)*r*1.05))
    folha('calf_l|asa', asa, 20, 3, ACO, True, esp=.003, bisel=.0008); rebite('calf_l|rb', J.ponto(hj(.500), -1.30, .023), (1, 0, .1), .009)
    def canela(u, v): t = u*2*pi; tt = math.remainder(t, 2*pi); return J.ponto(hj(mix(.440, .125, v)), t, .009+.010*exp(-(tt/.17)**2)*(1-.5*v)+.006*exp(-(v/.06)**2)+.020*exp(-((v-1)/.09)**2))
    folha('calf_l|canela', canela, 32, 16, ACO, True, esp=.0038, bisel=.001); borda('calf_l|fcanela', lambda t: Vector(canela(t, 0)), OURO, .0038, 36, True); borda('calf_l|fcanela', lambda t: Vector(canela(t, 1)), OURO, .0038, 36, True)
    for h in (.30, .70): folha('calf_l|cinta', lambda u, v, h=h: Vector(canela(.22+.56*u, h+.055*(v-.5)))+Vector((0, 0, -.004)), 16, 1, COURO, esp=.0045, bisel=.001)
def ombro(x0, x1, r0, r1, cup, rab=0):
    o = Vector((.184, 1.425, -.050))
    def f(u, v): a = (u*2-1)*(1.95-.25*v); x = mix(x0, x1, v); r = mix(r0, r1, v)+(cup*sin(pi*min(1, .18+v*.62)) if cup else .004*v); r *= 1+.10*max(0, cos(a)) ; x += rab*max(0, cos(a))**2*v; return Vector((x, o.y-.004+cos(a)*r, o.z+sin(a)*r*.98))
    return f
def g_ombros():
    o = Vector((.184, 1.425, -.050))
    for i, (f, nu, nv) in enumerate(((ombro(.098, .245, .046, .082, .040, .012), 30, 12), (ombro(.225, .288, .106, .096, 0, .014), 28, 4), (ombro(.272, .335, .100, .088, 0, .016), 28, 4))):
        folha('upperarm_l|ombro', f, nu, nv, ACO, esp=.0045, bisel=.0012); borda('upperarm_l|fombro', lambda t, f=f: Vector(f(t, 1)), OURO, .0042, 34)
        for t in (.12, .5, .88): p = Vector(f(t, .78 if i else .86)); d = (p-Vector((p.x, o.y, o.z))).normalized(); rebite('upperarm_l|rb', p+d*.004, d, .0055)
    f = ombro(.098, .245, .046, .082, .040, .012); tubo('upperarm_l|crista', [Vector(f(.5, .16+.70*k/12))+Vector((0, .0055, 0)) for k in range(13)], lambda t: .006*(.3+sin(pi*t)), OURO, 6)
def g_bracos():
    # ── cotovelo, avambraço e mão ──
    def avb(u, v): t = u*2*pi; return L.ponto(hb(mix(.520, .708, v)), t, .008+.010*exp(-(v/.07)**2)+.013*suave01(.72, 1, v)+.005*exp(-(math.remainder(t-pi*.5, 2*pi)/.3)**2))
    folha('lowerarm_l|braco', avb, 28, 12, ACO, True, esp=.0036, bisel=.001); borda('lowerarm_l|fbraco', lambda t: Vector(avb(t, 0)), OURO, .0034, 32, True); borda('lowerarm_l|fbraco', lambda t: Vector(avb(t, 1)), OURO, .0038, 32, True)
    for h in (.28, .62): folha('lowerarm_l|cinta', lambda u, v, h=h: Vector(avb(u, h+.075*(v-.5)))+(Vector(avb(u, h))-Vector((avb(u, h)[0], 1.425, -.052))).normalized()*.0036, 28, 1, COURO, True, esp=.003, bisel=.0008)
    def cot(u, v): t = u*2*pi; r = v; return Vector((.470+cos(t)*.052*r, 1.425+sin(t)*.052*r, -.066-.040-.034*(1-r**2.2)+.022*r*r))
    folha('lowerarm_l|cotovelo', cot, 24, 7, ACO, True, esp=.0038, bisel=.001); borda('lowerarm_l|fcot', lambda t: Vector(cot(t, 1)), OURO, .0034, 28, True); giro('lowerarm_l|bico', [(.013, 0), (.010, .006), (.004, .020), (.0001, .026)], (.470, 1.425, -.139), (0, 0, -1), OURO, 10)
    def mao(u, v): x = u*2-1; return Vector((mix(.752, .832, v), 1.425+.024*cos(x*1.25)*(1-.18*v)+.0045+.005*exp(-(v/.12)**2), -.022+x*(.043-.004*v)))
    folha('hand_l|mao', mao, 10, 7, ACO, esp=.003, bisel=.0008)
    for k in range(4): giro('hand_l|no', [(.0095, 0), (.0085, .004), (.004, .008), (.0001, .009)], (.836, 1.4435, -.052+k*.020), (.25, 1, 0), OURO, 8)
def g_elmo():
    # ── elmo ──
    H = bvh('M_humano_cabeca', 'M_cab_raspado'); c = Vector((0, 1.693, -.026)); ele = lambda g: math.radians(g)
    def baixo(t):  # até onde o elmo desce, em graus de elevação, por direção (0 = frente)
        a = abs(math.degrees(t)); return mix(mix(17, -37, suave01(37, 47, a)), -30, suave01(78, 120, a))
    gr = [0, 6, 14, 22, 29, 34, 37, 39, 41, 43, 45, 48, 54, 62, 72, 82, 95, 110, 125, 140, 155, 168, 180]; ang = [-math.radians(g) for g in gr[:0:-1]]+[math.radians(g) for g in gr[:-1]]; NA = len(ang); NE = 20; D = np.zeros((NE+1, NA))
    for j in range(NE+1):
        for i, t in enumerate(ang):
            el = mix(pi/2, ele(baixo(t)), j/NE); d = Vector((sin(t)*cos(el), sin(el), cos(t)*cos(el))); x = H.ray_cast(c+d*.4, -d, .4); D[j][i] = (x[0]-c).length if x[0] else .115
    D[0] = D[0].mean(); D = borrar(D, True, 5); V = []; F = []; fio = []
    def pel(j, i, fora=0):
        t = ang[i % NA]; el = mix(pi/2, ele(baixo(t)), j/NE); d = Vector((sin(t)*cos(el), sin(el), cos(t)*cos(el))); r = max(D[j][i % NA], .104)+.016+fora; a = abs(math.degrees(t)); p = c+d*r
        p += Vector((0, .012*exp(-(p.x/.013)**2)*suave01(-.05, .06, p.y-c.y), 0)); 
        if j/NE > .75 and a > 95: p += Vector((sin(t), 0, cos(t)))*.022*((j/NE-.75)/.25)**2     # aba da nuca
        return p
    for j in range(NE+1):
        for i in range(NA): V.append(pel(j, i)); fio.append((j/NE*2, i/NA*3))
    for j in range(NE):
        for i in range(NA): F.append((j*NA+i, j*NA+(i+1) % NA, (j+1)*NA+(i+1) % NA, (j+1)*NA+i))
    F = [f[::-1] for f in F]; uv, fio = tiras(V, NA, NE, NA); uv = [u[::-1] for u in uv]; fio = [u[::-1] for u in fio]
    obj('Head|elmo', V, F, ACO, fio, uv, esp=.0045, bisel=.001); tubo('Head|felmo', [pel(NE, i, .0025) for i in range(NA)], .0048, OURO, 6, fecha=True)
    faixa = []; FV = []; FF = []
    for i in range(-15, 16): # faixa da testa
        for z in (0, 1):
            t = i/15*math.radians(118); el = ele(mix(20, 5, suave01(30, 95, abs(math.degrees(t))))+z*11); d = Vector((sin(t)*cos(el), sin(el), cos(t)*cos(el))); k = min(range(NA), key=lambda q: abs(ang[q]-t)); el0 = (pi/2-el)/(pi/2-ele(baixo(t)))*NE; jj = int(max(0, min(NE-1, el0))); r = mix(D[jj][k], D[jj+1][k], el0-jj); FV.append(c+d*(max(r, .104)+.0215)); 
    for i in range(30): FF.append((i*2, i*2+2, i*2+3, i*2+1))
    obj('Head|testa', FV, FF, ACO2, esp=.003, bisel=.0008); [rebite('Head|rb', (FV[i*2]+FV[i*2+1])/2+((FV[i*2]+FV[i*2+1])/2-c).normalized()*.003, (FV[i*2]-c), .0050) for i in range(1, 31, 4)]
    fr = pel(NE, NA//2-0 if ang[NA//2] == 0 else min(range(NA), key=lambda q: abs(ang[q])))
    def nasal(u, v): x = u*2-1; w = mix(.017, .010, suave01(0, .75, v))+.004*exp(-((v-1)/.18)**2); return Vector((x*w, fr.y+.030-.088*v, fr.z+.006+.010*(1-x*x)+.012*sin(pi*v*.6)-.004*(1-v)))
    folha('Head|nasal', nasal, 6, 10, ACO, esp=.004, bisel=.001); borda('Head|fnasal', lambda t: Vector(nasal(.5, .05+.9*t))+Vector((0, 0, .0045)), OURO, .0022, 12)
    # penacho: tufo de crina em lâminas curvas
    import random; random.seed(4); topo = max((p for p in V), key=lambda p: p.y); giro('Head|base', [(.017, 0), (.018, .006), (.012, .012), (.011, .024), (.015, .028), (.012, .031)], topo+Vector((0, -.003, -.004)), (0, 1, -.12), OURO, 14)
    for k in range(44):
        a = random.uniform(-1, 1); l = random.uniform(.19, .30); s = random.uniform(.7, 1.3); esp = []; b = topo+Vector((a*.007, .022, -.006+random.uniform(-.008, .008)))
        for q in range(9): f = q/8; esp.append(b+Vector((a*.040*f**1.4+.006*sin(f*6+k)*f, .085*sin(f*2.5)*s-.115*f**2.6*s, -l*f**1.25)))
        tubo('Head|crina', esp, lambda t: .0125*(sin(pi*min(1, .25+t*.76))**.7)+.0008, PANO, 5, achata=(1, .5))

def mago():
    from random import Random; rd = Random(7)
    from mathutils import Matrix
    mago_pano()
    # ── chapéu ── na cabeça, aba larga e ponta caída
    H = Vector((0, 1.742, -.030)); tomba = -.20; cl = [];
    for i in range(23):  # linha do meio: sobe, dobra e cai para trás
        f = i/22; cl.append(H+Vector((.050*suave01(.55, 1, f), .335*sin(min(1., f*1.05)*pi*.60)-.10*suave01(.70, 1, f), -.045*f-.150*f**2.6)))
    def rad(f): return mix(.121, .0065, f**.80)*(1+.055*sin(f*34)*suave01(.12, .4, f)*(1-f*.6))
    V = []; F = []; fio = []; n = 44; ref = Vector((0, 0, 1)); linhas = []
    abas = 9
    for j in range(abas): # aba, de fora para dentro
        f = 1-j/(abas-1); r = mix(.121, .262, f)
        l = []
        for i in range(n): t = i/n*2*pi; on = f*f*(.022*sin(t*3+.8)+.014*sin(t*5+2)+.008*sin(t*9)); d = Vector((sin(t)*r*.97, on-.030*f*f+.020*f*abs(sin(t))**3, cos(t)*r*1.05)); d.y += d.z*tomba*-.5; l.append(H+d)
        linhas.append(l)
    for k, p in enumerate(cl[1:], 1): # copa com pregas
        f = k/22; d = (cl[min(22, k+1)]-cl[k-1]).normalized(); a = (ref-d*ref.dot(d)).normalized(); b = d.cross(a); l = []
        for i in range(n): t = i/n*2*pi; am = 1+(.075*sin(t*3+f*9)+.05*sin(t*5-f*15))*suave01(.16, .5, f); r = rad(f)*am; q_ = p+a*cos(t)*r*(1.05 if f < .3 else 1)+b*sin(t)*r*.97; q_.y += (q_.z-H.z)*tomba*-.5*(1-f); l.append(q_)
        linhas.append(l)
    for j, l in enumerate(linhas):
        for i, p in enumerate(l): V.append(p); fio.append((j*.10, i/n*3))
    for j in range(len(linhas)-1):
        for i in range(n): F.append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
    uv, fio = tiras(V, n, len(linhas)-1, n); F.append(tuple(range((len(linhas)-1)*n, len(linhas)*n))); uv.append(tampa(n, .006)); fio.append(uv[-1]); obj('Head|chapeu', V, F, PANO, fio, uv, esp=-.005, bisel=.0015)
    tubo('Head|faba', linhas[0], .0048, OURO, 6, fecha=True)
    def fita(u, v): i = u*n; a = int(i) % n; b = (a+1) % n; w = i-int(i); f = v*2.2+.35; j = int(f); e = f-j; L0, L1 = linhas[abas-1+j], linhas[abas+j]; p = L0[a].lerp(L0[b], w).lerp(L1[a].lerp(L1[b], w), e); c = H+Vector((0, .05, 0)); d = Vector((p.x-c.x, 0, p.z-c.z)).normalized(); return p+d*.0032
    folha('Head|fita', fita, n, 3, COURO, True, esp=.0035, bisel=.001); p = Vector(fita(0, .5))
    for dx, dy, w, h in ((-.021, 0, .007, .040), (.021, 0, .007, .040), (0, .018, .049, .007), (0, -.018, .049, .007), (.004, 0, .030, .005)): caixa('Head|fivela', p+Vector((dx, dy, .008-.2*dy)), (w, h, .006), OURO, .0016)
    for s in (0, 1): # duas penas na fita
        b = Vector(fita(.17+.03*s, .5)); folha('Head|pena', lambda u, v: b+Vector((.010+.030*v+.020*s*v, .150*v-.05*v*v, -.030*v-.105*v*v))+Vector((.35, .2, .9)).normalized()*((u*2-1)*.016*sin(pi*(.06+.94*v)**.85)), 6, 12, CREME if s else PANO, esp=.001)
    # ── gola alta, broche ──
    def gola(u, v): t = mix(.42, 2*pi-.42, u); r = mix(1.0, 1.42, v**1.3); return Vector((sin(t)*.086*r, 1.495+.092*v*(1-.30*exp(-((u-.5)/.5)**2)*0)-.026*cos(t)*(1-v)+.012*v*abs(sin(t)), -.034+cos(t)*.092*r))
    folha('spine_03|gola', gola, 30, 6, PANO, esp=.005, bisel=.0012); borda('spine_03|fgola', lambda t: Vector(gola(t, 1)), OURO, .0044, 40)
    for s in (0, 1): borda('spine_03|fgola', lambda t: Vector(gola(s, t)), OURO, .0040, 10)
    T = Molde(bvh('M_simples_body', 'M_humano_torso'), (0, 1.0, -.012), (0, 1.535, -.030), 60, 26, 5); p = T.ponto(.80, 0, .012)
    giro('spine_03|broche', [(.030, 0), (.030, .004), (.025, .0075), (.021, .0060), (.018, .0065), (.0145, .013), (.0001, .017)], p, (0, .25, 1), OURO, 24)
    # ── cinto largo com bolsas, livro e frasco (por cima da túnica) ──
    E = lambda t, y, r=1.: Vector((sin(t)*.181*r, y, .006+cos(t)*.152*r)); folha('pelvis|cinto', lambda u, v: E(u*2*pi, mix(1.020, 1.075, v)+.010*cos(u*2*pi)*-1, 1.0-.02*v), 40, 3, COURO, True, esp=.006, bisel=.0018)
    for y in (1.024, 1.071): borda('pelvis|fcinto', lambda t: E(t*2*pi, y-.010*cos(t*2*pi), 1.045-.35*(y-1.02)), OURO, .0030, 44, True)
    p = E(0, 1.038)+Vector((0, 0, .008)); giro('pelvis|fivela', [(.036, 0), (.036, .006), (.030, .009), (.027, .006), (.020, .0065), (.014, .013), (.0001, .015)], p, (0, 0, 1), OURO, 8)
    from mathutils import Matrix
    def bolsa(t, w, h, g, nome='bolsa'):
        d = Vector((sin(t), 0, cos(t))); R = Matrix.Rotation(t, 3, 'Y'); c = E(t, 1.012-h*.35)+d*(g/2+.006); f = lambda x, y, z: c+R @ Vector((x, y, z))
        o = caixa('pelvis|'+nome, c, (w, h, g), COURO, .012, R); 
        folha('pelvis|aba', lambda u, v: f((u*2-1)*(w/2+.002), h/2+.004-(.62*h)*max(0, v-.35)/.65*(1-.25*abs(u*2-1)**3), mix(-g/2, g/2+.004, min(1, v/.35))), 8, 8, COURO2, esp=.0035, bisel=.001); rebite('pelvis|rb', f(0, h/2-.62*h*.72, g/2+.007), d, .008)
    bolsa(.95, .062, .066, .036); bolsa(-2.1, .070, .076, .038); bolsa(2.25, .054, .060, .034)
    t = -1.05; d = Vector((sin(t), 0, cos(t))); R = Matrix.Rotation(t, 3, 'Y') @ Matrix.Rotation(.10, 3, 'Z'); c = E(t, .955)+d*.030; caixa('pelvis|paginas', c, (.078, .108, .026), CREME, .001, R)
    for z in (-.0155, .0155): caixa('pelvis|capa', c+R @ Vector((0, 0, z)), (.088, .120, .005), COURO2, .0018, R)
    caixa('pelvis|lombada', c+R @ Vector((-.043, 0, 0)), (.006, .120, .034), COURO2, .002, R)
    for x in (-1, 1):
        for y in (-1, 1): caixa('pelvis|canto', c+R @ Vector((x*.036, y*.052, .0165)), (.019, .019, .0065), OURO, .0015, R)
    giro('pelvis|selo', [(.017, 0), (.017, .003), (.012, .005), (.0001, .008)], c+R @ Vector((0, 0, .018)), d, OURO, 16); caixa('pelvis|alca', c+R @ Vector((.0, .075, 0)), (.014, .070, .006), COURO, .0015, R)
    t = .48; c = E(t, .985)+Vector((sin(t), 0, cos(t)))*.022; giro('pelvis|frasco', [(.0001, -.030), (.014, -.028), (.0205, -.016), (.0195, .002), (.009, .016), (.008, .026), (.011, .028), (.011, .032), (.007, .033)], c, (0, 1, 0), ACO2, 16); giro('pelvis|rolha', [(.0075, .032), (.008, .043), (.0001, .044)], c, (0, 1, 0), PAU, 10); tubo('pelvis|cordao', [c+Vector((0, .024+.03*f, 0))-Vector((sin(t), 0, cos(t)))*.018*f for f in np.linspace(0, 1, 5)], .0022, CORDA, 5)

for a_ in ('armas.py', 'classes.py', 'feminino.py'): exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), a_), encoding='utf8').read(), a_, 'exec'))
globals()[QUEM]()
if TAM < 0: exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mostrar.py'), encoding='utf8').read(), 'mostrar.py', 'exec')); print('TRIANGULOS', sum(len(p.vertices)-2 for o in OBJ for p in o.data.polygons)); mostrar(SAIDA, A[4] if len(A) > 4 else 'M'); sys.exit()
# ── desdobra o que veio sem tiras ──
sem = [o for o in OBJ if not o['uv'] and 'cristal' not in o.name]
if sem:
    for o in sem: o.data.uv_layers.active = o.data.uv_layers['uv']
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sem]; bpy.context.view_layer.objects.active = sem[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.001); bpy.ops.object.mode_set(mode='OBJECT')
# ── uma malha por osso ──
por = {}
for o in OBJ: por.setdefault(o.name.split('|')[0], []).append(o)
juntos = []
for osso, l in por.items():
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in l]; bpy.context.view_layer.objects.active = l[0]
    if len(l) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = osso; juntos.append(o)
alvo = [o for o in juntos if o.name != 'cristal']
for o in alvo: o.data.uv_layers.active = o.data.uv_layers['uv']
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in alvo]; bpy.context.view_layer.objects.active = alvo[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(shape_method='AABB', margin=.0028, margin_method='FRACTION', rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
print('TRIANGULOS', {o.name: len(o.data.polygons) for o in juntos}, sum(len(o.data.polygons) for o in juntos), flush=True)
if TAM:
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.bake.margin = 6; s.render.bake.use_clear = True; s.view_settings.view_transform = 'Standard'
    imgs = {}
    for k in ('cor', 'orm', 'masc', 'normal'):
        im = bpy.data.images.new(k, TAM, TAM, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if k == 'cor' else 'Non-Color'
        for lk, dif, em, out, no, p in PASSES.values():
            no.image = im
            if k == 'normal': lk(dif, out.inputs[0])
            else: lk(p[k], em.inputs[0]); lk(em.outputs[0], out.inputs[0])
        s.cycles.samples = {'cor': 3, 'orm': 4, 'masc': 1, 'normal': 4}[k]
        bpy.ops.object.bake(type='NORMAL' if k == 'normal' else 'EMIT'); im.filepath_raw = SAIDA+'_'+k+'.png'; im.file_format = 'PNG'; im.save(); print('passe', k, flush=True)
for o in juntos: # o arquivo final leva só a malha, com o uv da textura
    if 'uv' in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers['fio'])
    o.data.materials.clear()
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=SAIDA+'.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True, export_apply=True)
if QUEM in BASE: # mesma peça e mesma textura, no corpo feminino
    [o.modifiers.clear() for o in juntos]; veste_feminino(juntos, lambda o: o.name.split('.')[0]); bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=SAIDA+'_F.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True, export_apply=True)
