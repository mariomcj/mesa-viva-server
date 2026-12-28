# Leva as peças do corpo masculino para o feminino: mesma distância até a roupa de baixo, juntas nos lugares certos. Incluído por pecas.py.
BASE = {'guerreiro': ['couro_body', 'couro_arms', 'couro_legs', 'couro_boots'], 'mago': ['simples_body', 'simples_arms', 'simples_legs'], 'ladino': ['couro_body', 'couro_arms', 'couro_legs', 'couro_boots', 'couro_bracer', 'couro_hood'],
        'clerigo': ['couro_body', 'couro_arms', 'couro_legs', 'couro_boots'], 'artifice': ['simples_body', 'simples_arms', 'simples_legs', 'couro_boots'], 'monge': ['humano_torso', 'humano_bracos', 'humano_antebracos', 'simples_legs', 'humano_canelas', 'humano_pes'], 'bruto': ['humano_torso', 'humano_bracos', 'humano_antebracos', 'couro_legs', 'couro_boots']}
def feminino():
    os_ = lambda g, n: Vector(tuple(map(float, Z[f'{g}@{n}']))); base = BASE[QUEM]; soF = ['simples_body', 'simples_arms'] if QUEM == 'monge' else []
    arv = {g: bvh(*[f'{g}_{p}' for p in ('humano_torso', *base, *(soF if g == 'F' else [])) if not any(k in p for k in ('arms', 'bracos', 'bracer', 'hood', 'boots', 'pes', 'canelas', 'legs'))]) for g in 'MF'}; arvq = {g: bvh(*[f'{g}_{p}' for p in ('humano_torso', 'humano_coxas', *base, *(soF if g == 'F' else [])) if not any(k in p for k in ('arms', 'bracos', 'bracer', 'hood', 'boots', 'pes', 'canelas'))]) for g in 'MF'}
    bra = {g: bvh(f'{g}_humano_bracos', f'{g}_humano_antebracos', f'{g}_humano_maos') for g in 'MF'}; per = {g: bvh(f'{g}_humano_coxas', f'{g}_humano_canelas', *[f'{g}_{p}' for p in base if 'legs' in p or 'boots' in p]) for g in 'MF'}
    Y = {'M': [.63, .80, .958, 1.072, 1.178, 1.311, 1.521, 1.60], 'F': [.63, .81, .949, 1.072, 1.178, 1.311, 1.470, 1.534]}; XB = {g: [0, *(float(os_(g, n)[0]) for n in ('upperarm_l', 'lowerarm_l', 'hand_l', 'middle_01_l')), float(os_(g, 'middle_01_l')[0])+.1] for g in 'MF'}; YP = {g: [0, *(float(os_(g, n)[1]) for n in ('foot_l', 'calf_l', 'thigh_l')), float(os_(g, 'thigh_l')[1])+.12] for g in 'MF'}
    def eixo_tronco(g, a):
        zs = []
        for y in Y[g]: r = [a[g].ray_cast(Vector((0.03, y, l*.5)), Vector((0, 0, -l)), 1)[0] for l in (1, -1)]; zs.append((r[0].z+r[1].z)/2 if r[0] and r[1] else np.nan)
        zs = np.array(zs); b = ~np.isnan(zs); return np.interp(np.arange(len(zs)), np.flatnonzero(b), zs[b])
    # raio por ângulo em volta de um eixo quebrado, medido nos dois corpos nas mesmas frações
    def medidor(g, a, ponto, u1, u2, nh, na, maxi, liso):
        M = []
        for h in range(nh+1):
            c = ponto(h/nh); l = []
            for k in range(na): t = k/na*2*pi; d = u1*cos(t)+u2*sin(t); x = a.ray_cast(c+d*maxi, -d, maxi); l.append((x[0]-c).length if x[0] else np.nan)
            M.append(l)
        M = np.array(M)
        for h in range(nh+1):
            b = ~np.isnan(M[h]); M[h] = np.interp(np.arange(na), np.flatnonzero(b), M[h][b], period=na) if b.sum() > 3 else np.nan
        b = np.flatnonzero(~np.isnan(M[:, 0])); M = np.stack([np.interp(np.arange(nh+1), b, M[b, k]) for k in range(na)], 1); M = borrar(M, True, liso)
        def raio(f, t): x = (t/(2*pi) % 1)*na; y = max(0, min(1, f))*nh; i = int(x) % na; j = min(nh-1, int(y)); fx, fy = x-int(x), y-j; k = (i+1) % na; return mix(mix(M[j][i], M[j][k], fx), mix(M[j+1][i], M[j+1][k], fx), fy)
        return raio
    def leva(quebra, a, pontos, u1, u2, nh, na, maxi, liso, k=.94):
        """quebra(p) → fração contínua ao longo do eixo; pontos[g](f) → centro."""
        rM, rF = (medidor(g, a[g], pontos[g], u1, u2, nh, na, maxi, liso) for g in 'MF')
        def f(p):
            x = quebra(p); c = pontos['M'](x); d = p-c; w = d.dot(u1), d.dot(u2); r = math.hypot(*w); t = math.atan2(w[1], w[0]); m = rM(x, t); n = r-m; novo = rF(x, t)+n*k+.0015 if n > -.02 else r*rF(x, t)/m; return pontos['F'](x)+(u1*cos(t)+u2*sin(t))*max(.0005, novo)
        return f
    ext = lambda v, X: float(np.interp(v, X, np.arange(len(X)))) if X[0] <= v <= X[-1] else (v-X[0])/(X[1]-X[0]) if v < X[0] else len(X)-1+(v-X[-1])/(X[-1]-X[-2])
    def em(X, i): j = int(max(0, min(len(X)-2, math.floor(i)))); return X[j]+(X[j+1]-X[j])*(i-j)
    ZT = {g: eixo_tronco(g, arv) for g in 'MF'}; ZQ = {g: eixo_tronco(g, arvq) for g in 'MF'}; n = len(Y['M'])-1; ez, ex, ey = Vector((0, 0, 1)), Vector((1, 0, 0)), Vector((0, 1, 0))
    tronco = leva(lambda p: ext(p.y, Y['M'])/n, arv, {g: (lambda f, g=g: Vector((0, em(Y[g], f*n), em(ZT[g], max(0, min(n, f*n)))))) for g in 'MF'}, ez, ex, 42, 60, .34, 3); quadril = leva(lambda p: ext(p.y, Y['M'])/n, arvq, {g: (lambda f, g=g: Vector((0, em(Y[g], f*n), em(ZQ[g], max(0, min(n, f*n)))))) for g in 'MF'}, ez, ex, 42, 60, .34, 3)
    CB = {g: [os_(g, 'upperarm_l'), os_(g, 'upperarm_l'), os_(g, 'lowerarm_l'), os_(g, 'hand_l'), os_(g, 'middle_01_l'), os_(g, 'middle_01_l')] for g in 'MF'}; nb = 5; bracoF = leva(lambda p: ext(p.x, XB['M'])/nb, bra, {g: (lambda f, g=g: Vector((em(XB[g], f*nb), em([c.y for c in CB[g]], f*nb), em([c.z for c in CB[g]], f*nb)))) for g in 'MF'}, ey, ez, 50, 32, .13, 3)
    CP = {g: [os_(g, 'foot_l'), os_(g, 'foot_l'), os_(g, 'calf_l'), os_(g, 'thigh_l'), os_(g, 'thigh_l')] for g in 'MF'}; np_ = 4; pernaF = leva(lambda p: ext(p.y, YP['M'])/np_, per, {g: (lambda f, g=g: Vector((.095 if f < .4 else mix(.095, .088, (f-.4)/.6), em(YP[g], f*np_), em([c.z for c in CP[g]], f*np_)+.012))) for g in 'MF'}, ez, ex, 50, 40, .108, 2)
    rel = lambda osso, e: (lambda p, a=os_('M', osso), b=os_('F', osso): b+Vector(((p.x-a.x)*e[0], (p.y-a.y)*e[1], (p.z-a.z)*e[2])))
    cab = rel('Head', (1.0, 1.0, .985))
    if QUEM in ('clerigo', 'monge', 'artifice'): # faixas rentes: seguem o formato da cabeça
        HM, HF = os_('M', 'Head'), os_('F', 'Head'); CH = {'M': HM+Vector((0, 0, .007)), 'F': HF+Vector((0, 0, .001))}; cab = leva(lambda p: (p.y-HM.y)/.2, {g: bvh(f'{g}_humano_cabeca', f'{g}_cab_curto') for g in 'MF'}, {g: (lambda f, g=g: CH[g]+Vector((0, .2*f, 0))) for g in 'MF'}, ez, ex, 20, 40, .25, 1, 1.)
    if QUEM == 'artifice': # a mochila é rígida: vai inteira
        d0 = tronco(Vector((0, 1.28, -.172)))-Vector((0, 1.28, -.172)); mole = tronco; tronco = lambda p: p+d0 if p.z < -.158 else mole(p)
    pe = rel('foot_l', (.94, .92, .875)); mao = rel('hand_l', (.86, .9, .88))
    mapa = {'spine_03': tronco, 'spine_02': tronco, 'spine_01': quadril, 'pelvis': quadril, 'thigh_l': pernaF, 'calf_l': pernaF, 'foot_l': pe, 'upperarm_l': bracoF, 'lowerarm_l': bracoF, 'hand_l': mao, 'Head': cab}
    def ponto(osso, v): p = mapa[osso.replace('so_', '')](Vector((v.x, v.z, -v.y))); return Vector(G(p))
    return ponto
def veste_feminino(objs, osso=lambda o: o.name.split('|')[0]):
    f = feminino()
    for o in objs:
        n = osso(o)
        # contas e rebites redondos vão inteiros, sem amassar
        m = o.data; pai = list(range(len(m.vertices)))
        def raiz(i):
            while pai[i] != i: pai[i] = pai[pai[i]]; i = pai[i]
            return i
        for e in m.edges:
            a, b = raiz(e.vertices[0]), raiz(e.vertices[1])
            if a != b: pai[a] = b
        grupos = {}
        for i in range(len(pai)): grupos.setdefault(raiz(i), []).append(i)
        for g in grupos.values():
            l = [m.vertices[i].co for i in g]; lo = [min(c[k] for c in l) for k in range(3)]; hi = [max(c[k] for c in l) for k in range(3)]; t = [h-b for h, b in zip(hi, lo)]
            if max(t) < .05 and min(t) > .72*max(t): c = Vector([(h+b)/2 for h, b in zip(hi, lo)]); d = f(n, c)-c; [setattr(m.vertices[i], 'co', m.vertices[i].co+d) for i in g]
            else: [setattr(m.vertices[i], 'co', f(n, m.vertices[i].co)) for i in g]
        o.data.update()
