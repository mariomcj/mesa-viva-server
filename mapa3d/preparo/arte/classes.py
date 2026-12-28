# Equipamento de cada classe, sobre o corpo do jogo. Incluído por pecas.py. "so_osso": só daquele lado (não espelha).
import random as rnd
from mathutils import Matrix
def gira(t): return Matrix.Rotation(t, 3, 'Y')
def alisa(P, n=2, volta=True):
    for _ in range(n): P = [(P[i-1]+P[i]*2+P[(i+1) % len(P)])/4 if volta or 0 < i < len(P)-1 else P[i] for i in range(len(P))]
    return P
def casco(arv, c, e1, e2, fora, n=60, m=72, raio=.6):
    """Volta esticada em torno do corpo no plano (e1, e2): envoltória convexa do corte. Devolve pontos e normais, em passos iguais."""
    c, e1, e2 = Vector(c), Vector(e1).normalized(), Vector(e2).normalized(); P = []
    for i in range(m):
        t = i/m*2*pi; d = e1*cos(t)+e2*sin(t); h = arv.ray_cast(c+d*raio, -d, raio)
        if h[0]: q = h[0]-c; P.append((q.dot(e1), q.dot(e2)))
    P = sorted(set(P)); vira = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    def meia(l):
        r = []
        for p in l:
            while len(r) > 1 and vira(r[-2], r[-1], p) <= 1e-9: r.pop()
            r.append(p)
        return r[:-1]
    H = meia(P)+meia(P[::-1]); H.append(H[0]); D = [0]
    for a, b in zip(H, H[1:]): D.append(D[-1]+math.hypot(b[0]-a[0], b[1]-a[1]))
    L_ = [i/n*D[-1] for i in range(n)]; X = np.interp(L_, D, [h[0] for h in H]); Y = np.interp(L_, D, [h[1] for h in H]); q = [c+e1*float(x)+e2*float(y) for x, y in zip(X, Y)]; q = alisa(q, 2); N = []
    for i in range(n): t = (q[(i+1) % n]-q[i-1]).normalized(); N.append(t.cross(e1.cross(e2)).normalized())
    N = alisa(N, 2); N = [v.normalized() for v in N]; return [p+v*fora for p, v in zip(q, N)], N
def faixa_tronco(arv, baixo, alto, fora=.012, n=60, liso=0):
    """Correia que cruza o tronco, de um lado da cintura ao ombro oposto. Começa no ombro e desce pela frente."""
    a, b = Vector((*alto, -.02)), Vector((*baixo, -.02)); return casco(arv, (a+b)/2, a-b, (0, 0, 1), fora, n)
def na_altura(P, Q, y, frente=True):
    k = min((i for i in range(len(P)) if (P[i].z > -.02) == frente), key=lambda i: abs(P[i].y-y)); return k/len(P)
def ao_longo(P, u): x = (u % 1)*len(P); i = int(x) % len(P); return P[i].lerp(P[(i+1) % len(P)], x-int(x))
def correia(nome, P, Q, larg, m, esp=.0048, n=None):
    n = n or len(P)*2
    def f(u, v): p, q = ao_longo(P, u), ao_longo(Q, u); d = (ao_longo(P, u+.012)-ao_longo(P, u-.012)).normalized(); return p+d.cross(q).normalized()*((v-.5)*larg)
    folha(nome, f, n, 2, m, True, esp=esp, bisel=.0014); return f
def cinta(osso, y0, y1, fora, m=None, inclina=0., fivela=True, n=40):
    f = lambda u, v: C.ponto((mix(y0, y1, v)+inclina*sin(u*2*pi)-.90)/.26, u*2*pi, fora); folha(osso+'|cinto', f, n, 2, m or COURO, True, esp=.005, bisel=.0015)
    if fivela:
        p = Vector(f(0, .5)); h = (y1-y0)*.62
        for dx, dy, w, a in ((-.021, 0, .007, h*2), (.021, 0, .007, h*2), (0, h, .049, .007), (0, -h, .049, .007), (.006, 0, .028, .005)): caixa(osso+'|fivela', p+Vector((dx, dy, .009)), (w, a, .006), OURO, .0016)
    return f
def bolsa(osso, p, d, w, h, g, m=None, aba=None, fecho=None):
    """Bolsa de couro encostada em p, virada para d."""
    t = math.atan2(d.x, d.z); R = gira(t); c = Vector(p)+Vector((sin(t), 0, cos(t)))*(g/2+.003); f = lambda x, y, z: c+R @ Vector((x, y, z)); caixa(osso+'|bolsa', c, (w, h, g), m or COURO, min(.012, g*.3), R)
    folha(osso+'|aba', lambda u, v: f((u*2-1)*(w/2+.002), h/2+.004-(.62*h)*max(0, v-.35)/.65*(1-.25*abs(u*2-1)**3), mix(-g/2, g/2+.004, min(1, v/.35))), 8, 8, aba or COURO2, esp=.0035, bisel=.001); rebite(osso+'|rb', f(0, h/2-.62*h*.72, g/2+.007), R @ Vector((0, 0, 1)), .007, fecho)
def frasco(osso, c, k=1., m=None): giro(osso+'|frasco', [(.0001, -.030*k), (.014*k, -.028*k), (.0205*k, -.016*k), (.0195*k, .002*k), (.009*k, .016*k), (.008*k, .026*k), (.011*k, .028*k), (.011*k, .032*k), (.007*k, .033*k)], c, (0, 1, 0), m or VIDRO, 16); giro(osso+'|rolha', [(.0075*k, .032*k), (.008*k, .043*k), (.0001, .044*k)], c, (0, 1, 0), PAU, 10)
def bainha(osso, p, d, l=.24, cabo=.10, r=.017):
    """Adaga embainhada: começa em p e desce na direção d."""
    p = Vector(p); d = Vector(d).normalized(); tubo(osso+'|bainha', [p+d*l*f for f in np.linspace(0, 1, 9)], lambda t: r*(1-.55*t), COURO2, 10, achata=(1, .5)); giro(osso+'|boca', [(r*1.15, -.008), (r*1.2, 0), (r*1.1, .010)], p, d, OURO, 14); giro(osso+'|ponta', [(r*.60, -.012), (r*.62, 0), (.0001, .014)], p+d*l, d, OURO, 10)
    giro(osso+'|cabo', [(.0125, .018), (.0135, .05), (.0110, cabo), (.0165, cabo+.006), (.0160, cabo+.018), (.0001, cabo+.024)], p, -d, COURO, 12); giro(osso+'|guarda', [(.012, .008), (.026, .011), (.026, .017), (.012, .020)], p, -d, OURO, 14)
def engrenagem(osso, c, eixo, r, q, e, m, furo=.35):
    a = Vector(eixo).normalized(); x = a.orthogonal().normalized(); y = a.cross(x); c = Vector(c); V = []; F = []; n = q*4
    for s in (-1, 1):
        for i in range(n): t = i/n*2*pi; k = r*(1 if i % 4 in (0, 1) else .80); V.append(c+a*(s*e/2)+(x*cos(t)+y*sin(t))*k)
        for i in range(n): t = i/n*2*pi; V.append(c+a*(s*e/2)+(x*cos(t)+y*sin(t))*r*furo)
    for i in range(n): j = (i+1) % n; F += [(i, n+i, n+j, j), (2*n+i, 2*n+j, 3*n+j, 3*n+i), (i, j, 2*n+j, 2*n+i), (n+i, 3*n+i, 3*n+j, n+j)]
    obj(osso+'|engrenagem', V, F, m, bisel=min(.0012, e*.2)); giro(osso+'|eixo', [(r*furo*.95, -e*.6), (r*furo*.95, e*.65), (r*furo*.6, e*.9), (.0001, e*1.0)], c, a, ACO2, 12)
def tufos(nome, f, q, l, r, m, cai=.7, semente=3, abre=.35):
    """Pelo: mechas saindo da superfície f(u, v) → (ponto, normal)."""
    g = rnd.Random(semente)
    for k in range(q):
        p, n = f(g.random(), g.random()); L = l*g.uniform(.7, 1.3); d = (n+Vector((g.uniform(-abre, abre), g.uniform(-abre, abre), g.uniform(-abre, abre)))).normalized(); R = r*g.uniform(.75, 1.25)
        tubo(nome, [p-d*.006+(d*(1-.35*t)*t+Vector((0, -cai*t*t, 0)))*L for t in (0, .33, .68, 1)], lambda t: R*(1-t)**.6*(.75+.6*t)+.0006, m if k % 3 else PELO2, 5, achata=(1, .55))
def assenta(M, arv, fora, volta=True, n=5, fixa=0):
    """Empurra a malha para fora do corpo e alisa, até o pano só pousar nele."""
    M = np.array(M, float); base = M.copy()
    def empurra():
        for j in range(M.shape[0]):
            for i in range(M.shape[1]):
                p = Vector(M[j][i]); l, q, _, d = arv.find_nearest(p, .15)
                if l is not None and (p-l).dot(q) < fora and (d < .06 or (p-l).dot(q) < 0): M[j][i] = l+q*fora
    for _ in range(n):
        empurra(); M = np.stack([borrar(M[..., c], volta, 1) for c in range(3)], -1)
        if fixa: M[:fixa] = base[:fixa]
    empurra(); return M
def mantelete(nome, arv, rx, rz, y0, queda, m, ondas=9, amp=.007, fora=.014, rn=(.082, .088), nu=64, nv=12, frente=0., pontas=0.):
    """Pano sobre os ombros, com pregas. Devolve f(u, v)."""
    bra = bvh('M_simples_arms', 'M_humano_bracos')
    M = np.zeros((nv+1, nu, 3))
    for j in range(nv+1):
        for i in range(nu): v = j/nv; t = i/nu*2*pi; o = amp*v*(sin(ondas*t)+.5*sin(ondas*2*t+1)); M[j][i] = (sin(t)*(mix(rn[0], rx, v**.85)+o), y0-.030*v-queda*v**1.8*(1+frente*max(0, cos(t))**2+pontas*max(0, -cos(t))**3), -.038+cos(t)*(mix(rn[1], rz, v**.85)+o))
    for j in range(1, nv+1):
        for i in range(nu): x, y, z = M[j][i]; h = bra.ray_cast(Vector((x, 2, z)), Vector((0, -1, 0)), 1); M[j][i][1] = max(y, h[0].y+fora) if h[0] and abs(x) > .13 else y
    M = np.stack([borrar(M[..., c], True, 1) for c in range(3)], -1); M = assenta(M, arv, fora, True, 6); f = lambda u, v: Vector(M[round(v*nv)][round(u*nu) % nu]); folha(nome, f, nu, nv, m, True, esp=.0045, bisel=.001); return f
def anel_pano(nome, pts, r, m, dobras=3, **k): return tubo(nome, pts, lambda t: r*(1+.13*sin(t*10*pi)+.08*sin(t*18*pi+1)), m, 10, fecha=True, torce=2*pi*max(1, round(dobras/3)), **k)
def ponto_saia(t, y, r=1.): return Vector((sin(t)*.186*r, y, .006+cos(t)*.157*r))
def enfaixa(nome, M, h0, h1, voltas, fora, m, larg=1.5): return folha(nome, lambda u, v: M.ponto(mix(h0, h1, v)+(u-.5)*(h1-h0)/voltas*larg, v*2*pi*voltas, fora+.0035*sin(pi*min(1, max(0, u)))**.6+.002*u), 3, int(voltas*18), m, esp=.0016)

def mago_pano():
    arv = bvh('M_simples_body', 'M_humano_torso', 'M_simples_arms'); g = mantelete('spine_03|mantelete', arv, .245, .168, 1.527, .120, PANO, 8, .008, frente=.35, pontas=.8); tubo('spine_03|fmant', [g(i/64, 1)+Vector((0, -.001, 0)) for i in range(64)], .0050, OURO, 6, fecha=True)
    for k in range(16): t = (k+.5)/16; a, b = g(t, .80), g(t, .94); d = (Vector((a.x, .06, a.z+.038))).normalized(); giro('spine_03|estrela', [(.0085, 0), (.0070, .0025), (.0001, .0035)], a.lerp(b, .5)+d*.0052, d, OURO, 4 if k % 2 else 8)
    # estola: duas faixas bordadas que descem do mantelete ao cinto
    Ts = Molde(arv, (0, 1.0, -.012), (0, 1.535, -.030), 60, 26, 5)
    for s in (-1, 1):
        f = lambda u, v, s=s: Ts.ponto(mix(.12, .80, v), s*(.30+(u-.5)*.30+.10*v), .009); folha('spine_03|estola', f, 5, 18, TECIDO2, esp=.003, bisel=.0008)
        for e in (0, 1): tubo('spine_03|festola', [Vector(f(e, k/18))+Vector((0, 0, .003)) for k in range(19)], .0030, OURO, 6)
        for k in range(5): p = Vector(f(.5, .12+.18*k)); d = Vector((p.x*.8, 0, p.z+.02)).normalized(); giro('spine_03|runa', [(.0130, 0), (.0110, .0030), (.0060, .0030), (.0001, .0055)], p+d*.0030, d, OURO, 4 if k % 2 else 6)
    # mangas largas, abertas no punho
    def manga(u, v, dentro=0): t = u*2*pi; r = mix(.057, .108, v**1.35)-dentro; q = 1+.07*sin(t*7+v*2)*v+.04*sin(t*11)*v; y = cos(t)*r*q; y = y if y > 0 else y*(1+.75*v**1.4); return Vector((mix(.475, .735, v)+.030*v*v*max(0, -cos(t)), 1.425+y, -.058+sin(t)*r*q*.92))
    folha('lowerarm_l|manga', manga, 40, 14, PANO, True, esp=-.004, bisel=.001); folha('lowerarm_l|barra', lambda u, v: manga(u, mix(.86, .985, v), -.0035), 40, 2, TECIDO2, True, esp=.002, bisel=.0006)
    for v in (.86, .99): tubo('lowerarm_l|fmanga', [manga(i/40, v, -.0045) for i in range(40)], .0036, OURO, 6, fecha=True)

def guerreiro(): moldes(); g_peito(); g_gorjal(); g_cintura(); g_coxas(); g_canelas(); g_ombros(); g_bracos(); g_elmo(); escarpim()
def escarpim():
    # lâminas sobre o pé, por cima da bota
    B = bvh('M_couro_boots'); eixo = (Vector((.082, .055, -.095)), Vector((.100, .020, .150))); F = Molde(B, eixo[0], eixo[1], 36, 20, 5, .05, .14)
    for i, (a, b) in enumerate(((.34, .52), (.48, .64), (.60, .76), (.72, .985))):
        f = lambda u, v, a=a, b=b: F.ponto(mix(a, b, v), (u*2-1)*1.62, .006+.002*(3-i)+.003*exp(-((u*2-1)/.12)**2)); g = lambda u, v, f=f: (lambda p: Vector((p.x, max(p.y, .004), p.z)))(f(u, v)); folha('foot_l|escarpim', g, 18, 4, ACO, esp=.0034, bisel=.0009); borda('foot_l|fesc', lambda t, g=g: Vector(g(t, 1)), OURO if i == 3 else ACO2, .0028, 22)

def ladino():
    moldes(); arv = bvh('M_couro_body', 'M_humano_torso')
    # lenço no pescoço
    for y, rx, rz, r, a in ((1.500, .100, .098, .0215, .018), (1.527, .090, .090, .0200, .012), (1.549, .081, .083, .0165, .006)): anel_pano('spine_03|lenco', [Vector((sin(t)*rx, y-a*cos(t)+.004*sin(3*t), -.033+cos(t)*rz)) for t in np.linspace(0, 2*pi, 41)[:-1]], r, PANO)
    folha('spine_03|ponta', lambda u, v: Vector(T.ponto(mix(.93, .56, v), (u*2-1)*.42*(1-v)**.8, .020+.006*sin(u*14)*(1-v))), 14, 12, PANO, esp=.004, bisel=.001)
    # bandoleira com facas de arremesso
    P, Q = faixa_tronco(arv, (.150, 1.115), (-.088, 1.50), .013); f = correia('spine_03|bandoleira', P, Q, .046, COURO); correia('spine_03|costura', [p+q*.0058 for p, q in zip(P, Q)], Q, .034, COURO2, .0012)
    for k in range(5):
        u = na_altura(P, Q, 1.405-.062*k); p, q = ao_longo(P, u), ao_longo(Q, u); d = (ao_longo(P, u+.01)-ao_longo(P, u-.01)).normalized(); w = d.cross(q).normalized(); w = w if w.y > 0 else -w; p = p+q*.012
        tubo('spine_03|bainha', [p+w*.020, p-w*.010, p-w*.045], lambda t: .0135*(1-.6*t), COURO2, 8, achata=(1, .42)); giro('spine_03|faca', [(.0070, .018), (.0125, .021), (.0125, .026), (.0060, .029), (.0072, .045), (.0060, .062), (.0090, .066), (.0001, .074)], p, w, ACO2, 10)
    for u in (na_altura(P, Q, 1.10), na_altura(P, Q, 1.33, False)): p, q = ao_longo(P, u), ao_longo(Q, u); rebite('spine_03|rb', p+q*.006, q, .008)
    # dois cintos cruzados, bolsas, adaga e corda
    cinta('spine_01', 1.092, 1.130, .013); g = cinta('pelvis', 1.020, 1.052, .020, COURO2, .022, False)
    for t, w, h, gr in ((.95, .060, .062, .034), (-2.15, .074, .078, .040), (2.4, .056, .060, .034)): p = C.ponto((1.030-.90)/.26, t, .024); bolsa('pelvis', p+Vector((0, -.030, 0)), Vector((sin(t), 0, cos(t))), w, h, gr)
    p = C.ponto(.50, -1.15, .040); bainha('pelvis', p, (-.18, -1, -.30), .26)
    c = C.ponto(.38, 1.62, .040); [tubo('pelvis|corda', [c+Vector((.006*k, sin(t)*(.052-.004*k)-.028, cos(t)*(.046-.004*k))) for t in np.linspace(0, 2*pi, 25)[:-1]], .0062, CORDA, 7, fecha=True) for k in range(4)]; tubo('pelvis|laco', [c+Vector((.012, .028+.016*sin(t), .010*cos(t))) for t in np.linspace(0, 2*pi, 13)[:-1]], .0058, COURO, 6, fecha=True)
    # ombreiras de couro em escamas
    for i, (a, nv) in enumerate(((ombro(.120, .240, .050, .076, .026, .010), 9), (ombro(.220, .275, .094, .086, 0, .010), 3), (ombro(.258, .312, .089, .079, 0, .010), 3))):
        folha('upperarm_l|ombro', a, 26, nv, COURO if i != 1 else COURO2, esp=.0055, bisel=.0016); borda('upperarm_l|fombro', lambda t, a=a: Vector(a(t, 1))+Vector((0, .001, 0)), COURO2 if i != 1 else COURO, .0044, 30)
        for t in np.linspace(.10, .90, 5): p = Vector(a(t, .74)); d = (p-Vector((p.x, 1.425, -.050))).normalized(); rebite('upperarm_l|rb', p+d*.0052, d, .0050, ACO)
    # joelheira de couro
    f = lambda u, v: (lambda p: Vector((max(p.x, .006), p.y, p.z+.012*sin(pi*v)*cos((u*2-1)*1.3))))(J.ponto(hj(mix(.575, .425, v)), (u*2-1)*1.25, .013)); folha('calf_l|joelho', f, 16, 10, COURO, esp=.0055, bisel=.0016); borda('calf_l|fjoelho', lambda t: Vector(f((t*4) % 1, 0) if t < .25 else f(1, t*4-1) if t < .5 else f(3-t*4, 1) if t < .75 else f(0, max(0, 4-t*4))), COURO2, .0036, 44, True); [rebite('calf_l|rb', Vector(f(u, v))+Vector((0, 0, .006)), (u*2-1, 0, 1), .0052, ACO) for u in (.14, .86) for v in (.2, .8)]
    # tira na coxa com bolsinho
    for h in (.30, .37): folha('thigh_l|tira', lambda u, v, h=h: (lambda t, y: (lambda r, c: c+Vector((sin(t)*min(r, (c.x-.006)/max(.01, -sin(t))), 0, cos(t)*r)))(min(.135, K.raio(y, t if K.b.x > 0 else -t)+.007), K.p0.lerp(K.p1, y)))(u*2*pi, h+.028*v), 32, 1, COURO, True, esp=.0045, bisel=.0012)
    p = K.ponto(.335, -pi/2, .010); p = K.ponto(.335, pi/2, .010) if p.x < .08 else p; bolsa('thigh_l', p, Vector((1, 0, .15)), .052, .062, .026)

def clerigo():
    moldes(); g_peito(False); g_gorjal(); g_ombros(); g_bracos(); pf = lambda x, h: T.ponto(h, x, .030)
    # medalhão do sol com corrente
    q = T.ponto(.60, 0, .042); giro('spine_03|medalha', [(.046, 0), (.046, .005), (.040, .009), (.035, .006), (.028, .007), (.020, .0135), (.010, .0165), (.0001, .0175)], q, (0, .05, 1), OURO, 32)
    for k in range(16): t = k/16*2*pi; d = Vector((cos(t), sin(t), 0)); giro('spine_03|raio', [(.0072, 0), (.0001, .040 if k % 2 == 0 else .025)], q+d*.044+Vector((0, 0, .002)), d+Vector((0, 0, -.18*abs(d.x))), OURO, 4)
    giro('spine_03|gema', [(.0145, 0), (.0145, .003), (.009, .009), (.0001, .011)], q+Vector((0, 0, .0135)), (0, .05, 1), VIDRO, 8)
    for s in (-1, 1): P = [T.ponto(mix(.69, .955, f), s*mix(.10, .62, f**.9), .034-.010*f) for f in np.linspace(0, 1, 15)]; [tubo('spine_03|elo', [P[i]+((P[i+1]-P[i]).normalized()*cos(a)*.0100+(Vector((0, 0, 1)) if i % 2 else (P[i+1]-P[i]).normalized().cross(Vector((0, 0, 1))).normalized())*sin(a)*.0058) for a in np.linspace(0, 2*pi, 11)[:-1]], .0023, OURO, 5, fecha=True) for i in range(14)]
    # estola branca com cruzes de ouro sobre a armadura
    for s in (-1, 1):
        f = lambda u, v, s=s: T.ponto(mix(-.05, .90, v), s*(.52+(u-.5)*.28-.06*v), .034-.004*v); folha('spine_03|estola', f, 5, 20, CREME, esp=.0032, bisel=.0008)
        for e in (0, 1): tubo('spine_03|festola', [Vector(f(e, k/20))+Vector((s*.001, 0, .003)) for k in range(21)], .0032, OURO, 6)
        for k in (0, 1):
            c = Vector(f(.5, .16+.42*k)); d = Vector((c.x, 0, c.z+.012)).normalized(); R = gira(math.atan2(d.x, d.z)); c += d*.0055; caixa('spine_03|cruz', c, (.0085, .048, .0035), OURO, .0010, R); caixa('spine_03|cruz', c+Vector((0, .008, 0)), (.030, .0085, .0035), OURO, .0010, R)
    # cinto, livro de orações, frasco de água benta e turíbulo
    cinta('spine_01', 1.082, 1.128, .022); t = -1.10; d = Vector((sin(t), 0, cos(t))); R = gira(t) @ Matrix.Rotation(.10, 3, 'Z'); c = ponto_saia(t, .965, 1.05)+d*.024; caixa('pelvis|paginas', c, (.078, .108, .026), CREME, .001, R)
    for z in (-.0155, .0155): caixa('pelvis|capa', c+R @ Vector((0, 0, z)), (.088, .120, .005), COURO, .0018, R)
    caixa('pelvis|lombada', c+R @ Vector((-.043, 0, 0)), (.006, .120, .034), COURO, .002, R); caixa('pelvis|cruz', c+R @ Vector((0, 0, .019)), (.010, .070, .004), OURO, .001, R); caixa('pelvis|cruz', c+R @ Vector((0, .012, .019)), (.044, .010, .004), OURO, .001, R); caixa('pelvis|alca', c+R @ Vector((.0, .080, -.004)), (.014, .075, .006), COURO2, .0015, R)
    [caixa('pelvis|canto', c+R @ Vector((x*.036, y*.052, .0165)), (.019, .019, .0065), OURO, .0015, R) for x in (-1, 1) for y in (-1, 1)]
    frasco('pelvis', ponto_saia(.95, 1.010, 1.10), 1.15); c = ponto_saia(1.45, .905, 1.18); giro('pelvis|turibulo', [(.0001, -.046), (.016, -.043), (.012, -.034), (.027, -.022), (.033, -.004), (.035, 0), (.035, .004), (.031, .010), (.026, .026), (.012, .038), (.007, .046), (.0001, .052)], c, (0, 1, 0), OURO, 20); [tubo('pelvis|corrente', [c+Vector((cos(a)*.033, .004, sin(a)*.033)).lerp(Vector((0, .135, 0)), f) for f in np.linspace(0, 1, 6)], .0020, OURO, 5) for a in (0, 2.1, 4.2)]; [giro('pelvis|furo', [(.0052, 0), (.0001, .001)], c+Vector((cos(a)*.0300, .015, sin(a)*.0300)), (cos(a), .3, sin(a)), COURO2, 6) for a in np.linspace(0, 2*pi, 9)[:-1]]
    tiara()
def cabeca(y, fora=.004):
    """Raio da cabeça (com cabelo curto) na altura y, por ângulo."""
    P, _ = casco(bvh('M_humano_cabeca', 'M_cab_curto'), (0, y, -.010), (0, 0, 1), (1, 0, 0), fora, 72, raio=.3); A_ = sorted((math.atan2(p.x, p.z+.010), math.hypot(p.x, p.z+.010)) for p in P); X = [a for a, _ in A_]; Y = [b for _, b in A_]; print('CABECA', y, max(p.x for p in P), max(p.z for p in P), min(p.z for p in P)); return lambda t: float(np.interp((t+pi) % (2*pi)-pi, X, Y, period=2*pi))
def tiara():
    c = Vector((0, 1.728, -.010)); rc = cabeca(1.728, .003); e = lambda t, h=0, o=0: c+Vector((sin(t)*(rc(t)+o), h+.018*max(0, cos(t))-.006*max(0, -cos(t)), cos(t)*(rc(t)+o))); folha('Head|tiara', lambda u, v: e(u*2*pi, (v-.5)*(.016+.010*max(0, cos(u*2*pi))**4)), 56, 2, OURO, True, esp=.0038, bisel=.001)
    for s in (-1, 1): tubo('Head|ftiara', [e(t, s*(.008+.005*max(0, cos(t))**4), .0035) for t in np.linspace(0, 2*pi, 57)[:-1]], .0024, OURO, 6, fecha=True)
    for k in range(-4, 5): t = k*.155; l = .052-.0085*abs(k); giro('Head|raio', [(.0078, 0), (.0052, l*.5), (.0001, l)], e(t, .010, .002), Vector((sin(t)*.32, 1, cos(t)*.22)), OURO, 4)
    giro('Head|gema', [(.0160, 0), (.0160, .003), (.0135, .005), (.0095, .012), (.0001, .0145)], e(0, .002, .004), (0, .05, 1), VIDRO, 8); [giro('Head|gema', [(.0068, 0), (.0060, .003), (.0001, .006)], e(s*t, 0, .004), (sin(s*t), 0, cos(s*t)), VIDRO, 8) for s in (-1, 1) for t in (.42, .80)]

def artifice():
    moldes(); arv = bvh('M_simples_body', 'M_couro_body', 'M_humano_torso'); Ts = Molde(arv, (0, 1.0, -.012), (0, 1.535, -.030), 60, 26, 5)
    # avental de couro no peito, com bolsos, rebites e alças
    av = lambda u, v: Ts.ponto(mix(-.02, .80, v), (u*2-1)*mix(1.05, .52, suave01(.25, 1, v)), .013+.003*sin(pi*v)+.012*(1-suave01(.05, .35, v))); folha('spine_03|avental', av, 20, 18, COURO, esp=.005, bisel=.0014)
    for e in (0, 1): tubo('spine_03|favental', [Vector(av(e, k/18))+Vector((0, 0, .004)) for k in range(19)], .0042, COURO2, 6)
    tubo('spine_03|favental', [Vector(av(k/20, 1))+Vector((0, 0, .003)) for k in range(21)], .0042, COURO2, 6); [rebite('spine_03|rb', Vector(av(x, .955))+Vector((0, 0, .006)), (0, 0, 1), .0085, LATAO) for x in (.07, .93)]
    folha('spine_03|bolso', lambda u, v: Vector(av(mix(.30, .70, u), mix(.46, .72, v)))+Vector((0, 0, .008+.006*sin(pi*u))), 10, 6, COURO2, esp=.004, bisel=.0012)
    for k, (h, m, r) in enumerate(((.075, ACO, .0042), (.090, LATAO, .0036), (.065, PAU, .0055), (.082, ACO2, .0040))): p = Vector(av(.36+.09*k, .66))+Vector((0, 0, .010)); giro('spine_03|ferramenta', [(r, -.02), (r, h*.55), (r*1.7, h*.60), (r*1.5, h*.85), (.0001, h)], p, (.05*(k-1.5), 1, .06), m, 8)
    for s in (-1, 1):
        P, Q = casco(bvh('M_simples_body', 'M_humano_torso'), (s*.088, 1.30, -.02), (s*.10, 1, 0), (0, 0, 1), .010, 80); fora_ = [q.z > -.02 and q.y < 1.405 or q.y < 1.12 for q in P]; k = max(range(80), key=lambda i: (fora_[i-1] and not fora_[i])*2+(not fora_[i])); P, Q = P[k:]+P[:k], Q[k:]+Q[:k]; q = next((i for i in range(1, 80) if [P[i].z > -.02 and P[i].y < 1.405 or P[i].y < 1.12][0]), 80); P, Q = P[:q], Q[:q]
        def alca(u, v): x = u*(len(P)-1); i = min(len(P)-2, int(x)); a, b = P[i], P[i+1]; n = Q[i].lerp(Q[i+1], x-i); return a.lerp(b, x-i)+(b-a).normalized().cross(n).normalized()*((v-.5)*.034)
        folha('spine_03|alca', alca, 60, 2, COURO, esp=.0048, bisel=.0014)
    # mochila a vapor: caldeira, tubos de cobre, manômetro e engrenagens
    z = -.245; giro('spine_03|caldeira', [(.0001, 1.085), (.050, 1.088), (.078, 1.108), (.080, 1.13), (.080, 1.40), (.076, 1.425), (.050, 1.448), (.022, 1.456), (.020, 1.47), (.0001, 1.471)], (0, 0, z), (0, 1, 0), LATAO, 32)
    for y in (1.135, 1.262, 1.392): giro('spine_03|aro', [(.079, -.010), (.0845, -.009), (.0845, .009), (.079, .010)], (0, y, z), (0, 1, 0), ACO2, 32); [rebite('spine_03|rb', (cos(a)*.0842, y, z+sin(a)*.0842), (cos(a), 0, sin(a)), .0048, LATAO) for a in np.linspace(pi, 2*pi, 9)]
    caixa('spine_03|placa', (0, 1.28, -.172), (.200, .300, .022), COURO, .006)
    for s in (-1, 1):
        x = s*.112; giro('spine_03|garrafa', [(.0001, 1.115), (.022, 1.118), (.028, 1.135), (.028, 1.33), (.020, 1.350), (.010, 1.356), (.010, 1.372), (.0001, 1.373)], (x, 0, z+.020), (0, 1, 0), COBRE, 18); tubo('spine_03|cano', [(x, 1.368, z+.020), (x, 1.405, z+.020), (x*.80, 1.440, z+.010), (x*.45, 1.452, z), (x*.20, 1.450, z)], .0085, COBRE, 10); tubo('spine_03|cano', [(x, 1.12, z+.02), (x, 1.082, z+.02), (x*.7, 1.062, z+.02), (x*.4, 1.075, z), (x*.3, 1.10, z)], .0080, COBRE, 10); [giro('spine_03|aro', [(.027, -.006), (.031, -.005), (.031, .005), (.027, .006)], (x, y, z+.020), (0, 1, 0), LATAO, 18) for y in (1.165, 1.30)]
    giro('spine_03|chamine', [(.013, 1.44), (.013, 1.545), (.019, 1.552), (.020, 1.575), (.015, 1.577), (.013, 1.56), (.0001, 1.56)], (.040, 0, z-.015), (0, 1, 0), COBRE, 16); giro('spine_03|mano', [(.034, 0), (.036, .006), (.034, .016), (.030, .017), (.030, .012), (.0001, .012)], (0, 1.325, z-.076), (0, 0, -1), LATAO, 24); giro('spine_03|visor', [(.029, .0125), (.0001, .0130)], (0, 1.325, z-.076), (0, 0, -1), CREME, 24); caixa('spine_03|ponteiro', (.006, 1.331, z-.0905), (.004, .024, .0015), ACO2, .0004, Matrix.Rotation(-.8, 3, 'Z'))
    engrenagem('spine_03', (-.018, 1.200, z-.088), (0, 0, 1), .040, 12, .010, LATAO); engrenagem('spine_03', (.040, 1.178, z-.086), (0, 0, 1), .027, 9, .009, ACO); engrenagem('spine_03', (.030, 1.232, z-.092), (0, 0, 1), .020, 8, .008, COBRE)
    # cinto de ferramentas
    cinta('pelvis', 1.012, 1.058, .022); 
    for t, w, h, gr in ((.85, .060, .066, .034), (-2.3, .070, .070, .038), (2.0, .058, .062, .036)): bolsa('pelvis', C.ponto(.46, t, .026)+Vector((0, -.034, 0)), Vector((sin(t), 0, cos(t))), w, h, gr, fecho=LATAO)
    c = C.ponto(.44, -1.45, .045); giro('pelvis|martelo', [(.0085, -.20), (.0100, -.12), (.0085, .02), (.0085, .055)], c, (0, 1, 0), PAU, 10); caixa('pelvis|cabeca', c+Vector((0, .045, 0)), (.028, .030, .082), ACO, .005); tubo('pelvis|argola', [c+Vector((sin(t)*.018, -.012, cos(t)*.018)) for t in np.linspace(0, 2*pi, 15)[:-1]], .0042, LATAO, 6, fecha=True)
    c = C.ponto(.44, -.78, .038); tubo('pelvis|chave', [c+Vector((0, f, 0)) for f in np.linspace(-.15, .02, 6)], .0070, ACO2, 8, achata=(1, .5)); [tubo('pelvis|boca', [c+Vector((s*.004, .018, 0)), c+Vector((s*.019, .032, 0)), c+Vector((s*.018, .054, 0)), c+Vector((s*.008, .060, 0))], .0062, ACO2, 8, achata=(1, .7)) for s in (-1, 1)]; [frasco('pelvis', C.ponto(.40, 1.30+.24*k, .036), .92, (VIDRO, COBRE, VIDRO)[k]) for k in range(2)]
    # braço mecânico: só o esquerdo
    b = lambda u, v: L.ponto(hb(mix(.505, .712, v)), u*2*pi, .010+.006*exp(-(v/.08)**2)+.010*suave01(.80, 1, v)); folha('so_lowerarm_l|braco', b, 28, 12, LATAO, True, esp=.004, bisel=.001)
    for v in (0, .5, 1): tubo('so_lowerarm_l|aro', [Vector(b(i/28, v)) for i in range(28)], .0046, ACO2, 6, fecha=True)
    for a in (-.62, .62): p0, p1 = Vector(b((a % (2*pi))/(2*pi), .12)), Vector(b((a % (2*pi))/(2*pi), .90)); d = Vector((0, p0.y-1.425, p0.z+.055)).normalized()*.014; giro('so_lowerarm_l|pistao', [(.0085, 0), (.0095, .005), (.0095, .085), (.0050, .090), (.0050, (p1-p0).length-.01), (.0085, (p1-p0).length-.008), (.0085, (p1-p0).length)], p0+d, p1-p0, ACO, 12)
    p = Vector(b(0, .45)); p = L.ponto(hb(.600), pi/2 if L.b.y > 0 else -pi/2, .022) if abs(p.y-1.425) < .02 else p+Vector((0, .010, 0)); q = max((L.ponto(hb(.60), t, .022) for t in np.linspace(0, 6.2, 40)), key=lambda x: x.y); engrenagem('so_lowerarm_l', q+Vector((.0, .004, 0)), (0, 1, 0), .034, 11, .009, COBRE); engrenagem('so_lowerarm_l', q+Vector((.050, .003, .012)), (0, 1, 0), .021, 8, .008, ACO); giro('so_lowerarm_l|lente', [(.017, 0), (.017, .008), (.013, .010), (.0001, .013)], q+Vector((-.052, .002, 0)), (0, 1, 0), VIDRO, 14)
    mao = lambda u, v: Vector((mix(.750, .834, v), 1.425+.026*cos((u*2-1)*1.25)*(1-.18*v)+.0045+.005*exp(-(v/.12)**2), -.022+(u*2-1)*(.044-.004*v))); folha('so_hand_l|mao', mao, 10, 7, LATAO, esp=.0035, bisel=.0008); [giro('so_hand_l|no', [(.0100, 0), (.0100, .005), (.005, .008), (.0001, .009)], (.838, 1.4425, -.052+k*.020), (.25, 1, 0), ACO2, 8) for k in range(4)]
    a = ombro(.110, .250, .050, .083, .036, .010); folha('so_upperarm_l|ombro', a, 28, 10, LATAO, esp=.0048, bisel=.0012); borda('so_upperarm_l|fombro', lambda t: Vector(a(t, 1)), ACO2, .0046, 32); [rebite('so_upperarm_l|rb', Vector(a(t, .84))+(Vector(a(t, .84))-Vector((a(t, .84)[0], 1.425, -.05))).normalized()*.004, Vector(a(t, .84))-Vector((a(t, .84)[0], 1.425, -.05)), .0055, ACO2) for t in np.linspace(.12, .88, 6)]; engrenagem('so_upperarm_l', Vector(a(.5, .55))+Vector((.004, .006, 0)), (.35, 1, 0), .032, 10, .009, ACO2)
    oculos()
def oculos():
    c = Vector((0, 1.752, -.010)); rc = cabeca(1.752, .003); folha('Head|tira', lambda u, v: c+Vector((sin(u*2*pi)*rc(u*2*pi), (v-.5)*.026+.010*cos(u*2*pi), cos(u*2*pi)*rc(u*2*pi))), 48, 2, COURO, True, esp=.004, bisel=.0012)
    for s in (-1, 1):
        p = c+Vector((s*.040, .010, rc(0)-.013)); d = Vector((s*.28, .16, 1)); giro('Head|copo', [(.034, 0), (.036, .006), (.034, .012), (.036, .022), (.0375, .030), (.034, .034), (.029, .033), (.029, .024)], p, d, LATAO, 24); giro('Head|lente', [(.0295, .025), (.022, .0285), (.0001, .0310)], p, d, VIDRO, 24); giro('Head|couro', [(.040, -.012), (.041, -.004), (.034, .003)], p, d, COURO2, 20); [rebite('Head|rb', p+d.normalized()*.030+Vector((cos(a)*.0355, sin(a)*.0355, -s*cos(a)*.0100)), d, .0030, ACO2) for a in np.linspace(0, 2*pi, 7)[:-1]]
    tubo('Head|ponte', [c+Vector((x, .012+.006*(1-(x/.012)**2), rc(0)+.010)) for x in np.linspace(-.012, .012, 6)], .0050, LATAO, 8); engrenagem('Head', c+Vector((sin(.75)*rc(.75), .012, cos(.75)*rc(.75))), (.75, .1, .65), .015, 8, .006, COBRE)

def monge():
    moldes(); arv = bvh('M_humano_torso'); Tm = Molde(arv, (0, .96, -.012), (0, 1.50, -.030), 60, 26, 4)
    # manto de um ombro só: pano largo com pregas
    nv = 12; G_ = [faixa_tronco(arv, (-.150, mix(1.010, 1.235, j/nv)), (mix(.066, .152, j/nv), mix(1.505, 1.478, j/nv)), .009, 60)[0] for j in range(nv+1)]; G_ = assenta(G_, arv, .009, True, 3); q = 60; f = lambda u, v: (lambda j, i: Vector(G_[j][i])+(Vector(G_[j][i])-Vector((0, G_[j][i][1], -.02))).normalized()*(.0065*(j % 2)+.0022*sin(j*2.1+i*.5)))(round(v*nv), round(u*q) % q); folha('spine_03|manto', f, q, nv, PANO, True, esp=.004, bisel=.001)
    for j in (0, nv): tubo('spine_03|fmanto', [Vector(f(i/q, j/nv)) for i in range(q)], .0052, OURO, 6, fecha=True)
    # colar de contas grandes, com medalhão e borla
    def bate(o, d): h = arv.ray_cast(Vector(o), Vector(d), 1.5); return h[0]
    P = [bate((.100*sin(a), 1.345+.155*(1-cos(a)), .6), (0, 0, -1)) for a in np.linspace(0, 1.42, 12)]+[bate((.098, 2, z), (0, -1, 0)) for z in np.linspace(-.005, -.075, 4)]+[bate((.098*cos(a), 1.475-.02*sin(a), -.6), (0, 0, 1)) for a in np.linspace(.35, pi/2, 6)]; P = [q for q in P if q]; P += [Vector((-q.x, q.y, q.z)) for q in P[-2:0:-1]]; P = alisa(P, 1); D = [0]
    for a, b in zip(P, P[1:]+P[:1]): D.append(D[-1]+(b-a).length)
    q = round(D[-1]/.0345)
    for k in range(q):
        c = Vector([float(np.interp(k/q*D[-1], D, [v[e] for v in P+P[:1]])) for e in range(3)]); a = Vector([float(np.interp((k+.5)/q*D[-1], D, [v[e] for v in P+P[:1]])) for e in range(3)]); l, n_, _, _ = arv.find_nearest(c, .3); n_ = n_ if n_.dot(c-Vector((0, 1.42, -.03))) > 0 else -n_; r = .0170 if k % 6 else .0205; giro('spine_03|conta', [(max(.0001, r*sin(t)), -r*cos(t)) for t in np.linspace(0, pi, 9)], c+n_*.024, (a-c).normalized(), MADEIRA if k % 6 else OURO, 14)
    p = Tm.ponto(.66, 0, .036); giro('spine_03|medalha', [(.024, 0), (.024, .005), (.018, .008), (.0001, .010)], p+Vector((0, -.018, 0)), (0, 0, 1), OURO, 20); [tubo('spine_03|borla', [p+Vector((.0035*cos(k)*f*2, -.038-.070*f, .006+.004*sin(k*2)*f)) for f in np.linspace(0, 1, 5)], .0030, PANO, 5) for k in range(12)]; giro('spine_03|no', [(.0001, -.010), (.009, -.004), (.009, .004), (.0001, .010)], p+Vector((0, -.040, .006)), (0, 1, 0), OURO, 12)
    # faixa grossa na cintura com nó e pontas
    for y, r, o in ((1.050, .0190, .016), (1.022, .0200, .020), (.994, .0185, .020)): anel_pano('pelvis|faixa', [C.ponto((y+.008*sin(t*2+y*30)-.90)/.26, t, o) for t in np.linspace(0, 2*pi, 49)[:-1]], r, TECIDO2, 5)
    c = C.ponto(.46, .55, .046); d = Vector((sin(.55), 0, cos(.55))); anel_pano('pelvis|no', [c+gira(.55) @ Vector((cos(t)*.022, sin(t)*.026, .004*sin(2*t))) for t in np.linspace(0, 2*pi, 21)[:-1]], .0165, TECIDO2, 2); [folha('pelvis|ponta', lambda u, v, s=s: c+gira(.55) @ Vector(((u*2-1)*(.020+.014*v)+s*(.010+.040*v), -.010-(.27-.05*s)*v, .006+.030*sin(v*2.6)*.6+.006*sin(u*9+s)*(1+v))), 10, 16, TECIDO2, esp=.0035, bisel=.0008) for s in (-1, 1)]
    # cabaça de água
    c = C.ponto(.30, -1.55, .062); giro('pelvis|cabaca', [(.0001, -.062), (.026, -.058), (.040, -.040), (.043, -.020), (.034, .002), (.019, .016), (.022, .030), (.024, .040), (.016, .054), (.009, .060), (.009, .070), (.0001, .071)], c, (0, 1, 0), LATAO if False else PAU, 22); tubo('pelvis|cordao', [c+Vector((cos(t)*.0215, .016, sin(t)*.0215)) for t in np.linspace(0, 2*pi, 17)[:-1]], .0040, CORDA, 6, fecha=True); tubo('pelvis|cordao', [c+Vector((.02, .016, 0)), c+Vector((.026, .05, 0)), c+Vector((.028, .095, .004))], .0034, CORDA, 6); giro('pelvis|rolha', [(.0085, .070), (.0095, .084), (.0001, .086)], c, (0, 1, 0), MADEIRA, 10)
    # bandagens nos braços e nas canelas, e braçadeira
    enfaixa('lowerarm_l|faixa', L, hb(.560), hb(.735), 8, .0035, CREME); Mh = lambda u, v: Vector((mix(.752, .815, v), 1.417+cos(u*2*pi)*.0255, -.024+sin(u*2*pi)*.0475)); [folha('hand_l|faixa', lambda u, v, k=k: Mh(u, (k+v*1.25)/4)+Vector((0, cos(u*2*pi), sin(u*2*pi)))*.0022*sin(pi*v), 26, 3, CREME, True, esp=.0014) for k in range(4)]
    Jm = Molde(bvh('M_humano_canelas'), (.082, .50, -.028), (.082, .085, -.056), 36, 26, 4, maxi=.105); enfaixa('calf_l|faixa', Jm, .27, .96, 10, .008, CREME); [tubo('calf_l|cordao', [Jm.ponto(h+.012*sin(t*2), t, .017) for t in np.linspace(0, 2*pi, 31)[:-1]], .0042, MADEIRA, 6, fecha=True) for h in (.30, .345)]
    a = lambda u, v: Vector((mix(.300, .350, v), 1.425+cos(u*2*pi)*(.058+.004*sin(pi*v)), -.062+sin(u*2*pi)*(.060+.004*sin(pi*v)))); folha('upperarm_l|bracadeira', a, 30, 4, OURO, True, esp=.004, bisel=.001); [tubo('upperarm_l|fbrac', [Vector(a(i/30, v)) for i in range(30)], .0038, OURO, 6, fecha=True) for v in (0, 1)]
    # faixa da testa
    c = Vector((0, 1.728, -.010)); rc = cabeca(1.728, .003); folha('Head|testa', lambda u, v: c+Vector((sin(u*2*pi)*(rc(u*2*pi)+.002*sin(pi*v)), (v-.5)*.036+.012*cos(u*2*pi), cos(u*2*pi)*(rc(u*2*pi)+.002*sin(pi*v)))), 48, 4, PANO, True, esp=.0035, bisel=.0008); giro('Head|placa', [(.020, 0), (.020, .003), (.015, .006), (.011, .004), (.006, .008), (.0001, .009)], c+Vector((0, .012, rc(0)+.004)), (0, 0, 1), OURO, 20)
    anel_pano('Head|no', [c+Vector((cos(t)*.013, -.012+sin(t)*.016, -rc(pi)-.010)) for t in np.linspace(0, 2*pi, 17)[:-1]], .0095, PANO, 2); [folha('Head|ponta', lambda u, v, s=s: c+Vector(((u*2-1)*(.012+.006*v)+s*(.010+.050*v), -.018-(.23-.03*s)*v, -rc(pi)-.016-.040*sin(v*2.2)+.004*sin(u*8+s))), 6, 14, PANO, esp=.0025, bisel=.0006) for s in (-1, 1)]

def caveira(osso, c, d, k):
    t = math.atan2(d[0], d[2]); R = gira(t); f = lambda x, y, z: Vector(c)+R @ Vector((x*k, y*k, z*k)); o = giro(osso+'|cranio', [(max(.0001, .050*sin(a)), -.050*cos(a)) for a in np.linspace(0, pi, 15)], (0, 0, 0), (0, 1, 0), OSSO, 22)
    for v in o.data.vertices: p = Vector((v.co.x, v.co.z, -v.co.y)); fr = max(0, p.z/.05); p.z *= 1.18 if p.z < 0 else .98; p.x *= .86+.10*(p.y > 0); p.z -= .010*fr*exp(-((p.y+.012)/.012)**2)*exp(-((abs(p.x)-.018)/.011)**2)*2.2; p.y -= .008*fr*(p.y < -.02); v.co = Vector(G(f(*p)))
    for s in (-1, 1): giro(osso+'|olho', [(.0118*k, 0), (.0100*k, .0012*k), (.0001, .0015*k)], f(s*.018, -.006, .0405), R @ Vector((s*.18, 0, 1)), COURO2, 12); tubo(osso+'|macã', [f(s*.012, -.026, .044), f(s*.030, -.022, .034), f(s*.040, -.016, .012)], .0060*k, OSSO, 8)
    giro(osso+'|nariz', [(.0062*k, 0), (.0001, .001*k)], f(0, -.024, .0460), R @ Vector((0, 0, 1)), COURO2, 3); caixa(osso+'|maxilar', f(0, -.046, .024), (.046*k, .022*k, .034*k), OSSO, .006*k, R); [caixa(osso+'|dente', f(x*.0085, -.0385, .0425), (.0066*k, .012*k, .004*k), CREME, .001*k, R) for x in (-2, -1, 0, 1, 2)]
def bruto():
    moldes(); arv = bvh('M_humano_torso'); 
    # pele de fera nos ombros, com pelo
    g = mantelete('spine_03|pele', bvh('M_humano_torso', 'M_humano_bracos'), .215, .165, 1.515, .085, PELO, 7, .006, .012, (.076, .080), nu=48, nv=8, frente=.5, pontas=1.4)
    def sup(u, v): v = .10+.90*v; i = round(u*48) % 48; j = round(v*8); p = g(i/48, j/8); return p, Vector((p.x, .10-.05*v, p.z+.038)).normalized()
    tufos('spine_03|pelo', sup, 330, .058, .0105, PELO, .55); tufos('spine_03|pelo', lambda u, v: (lambda p: (p, Vector((p.x, -.05, p.z+.038)).normalized()))(g(round(u*48) % 48/48, 1)), 90, .075, .0115, PELO, .9, 8)
    # correia cruzada com caveira, ombreira de ferro com espinhos (só a esquerda)
    P, Q = faixa_tronco(arv, (.150, 1.085), (-.095, 1.47), .012); correia('spine_03|correia', P, Q, .054, COURO); [rebite('spine_03|rb', ao_longo(P, u)+ao_longo(Q, u)*.006, ao_longo(Q, u), .0085, ACO) for u in np.linspace(.05, .95, 14) if abs(u-na_altura(P, Q, 1.30)) > .045]; caveira('spine_03', ao_longo(P, na_altura(P, Q, 1.30))+ao_longo(Q, na_altura(P, Q, 1.30))*.022, (.1, 0, 1), .80)
    for i, (a, nv) in enumerate(((ombro(.112, .262, .052, .098, .040, .014), 11), (ombro(.240, .310, .120, .108, 0, .016), 4))):
        folha('so_upperarm_l|ombro', a, 28, nv, ACO2, esp=.006, bisel=.0016); borda('so_upperarm_l|fombro', lambda t, a=a: Vector(a(t, 1)), ACO, .0052, 32); [rebite('so_upperarm_l|rb', Vector(a(t, .82))+(Vector(a(t, .82))-Vector((a(t, .82)[0], 1.425, -.05))).normalized()*.005, Vector(a(t, .82))-Vector((a(t, .82)[0], 1.425, -.05)), .0070, ACO) for t in np.linspace(.12, .88, 6)]
        if not i:
            for u, v in ((.5, .42), (.33, .60), (.67, .60), (.5, .80)): p = Vector(a(u, v)); espeto('so_upperarm_l', p, (p-Vector((p.x-.05, 1.425, -.05))).normalized(), .0145, .078)
    # cinturão com caveiras, tanga de pele
    cinta('pelvis', 1.005, 1.072, .024, COURO, fivela=False); [tubo('pelvis|fcinto', [C.ponto((y-.90)/.26, t, .029) for t in np.linspace(0, 2*pi, 41)[:-1]], .0044, COURO2, 6, fecha=True) for y in (1.008, 1.069)]; caveira('pelvis', C.ponto(.535, 0, .046), (0, 0, 1), 1.05); [caveira('pelvis', C.ponto(.44, t, .040), (sin(t), 0, cos(t)), .62) for t in (.95, -.95)]
    [rebite('pelvis|rb', C.ponto(.53, t, .029), (sin(t), 0, cos(t)), .0095, ACO) for t in np.linspace(.35, 2*pi-.35, 14)]
    for s, w, l in ((1, .115, .30), (-1, .135, .33)):
        h = lambda u, v, s=s: (lambda p: Vector((p.x*(1-.10*v)+.010*sin(v*3+u*2), 1.005-l*v*(1-.22*abs(u*2-1)**2), p.z+s*(.012+.050*v))))(C.ponto(.40, (0 if s > 0 else pi)+(u*2-1)*.62, .020)); folha('pelvis|tanga', h, 12, 12, PELO, esp=.006, bisel=.001); tufos('pelvis|pelo', lambda u, v, h=h, s=s: (Vector(h(round(u*12)/12, round(v*12)/12)), Vector((0, -.6, s)).normalized()), 110, .055, .0100, PELO, .5, 5+s, .3)
    # braçadeiras de ferro com espinhos, joelheiras e pelo nas botas
    b = lambda u, v: L.ponto(hb(mix(.545, .700, v)), u*2*pi, .010+.005*exp(-(v/.08)**2)+.007*suave01(.8, 1, v)); folha('lowerarm_l|braco', b, 28, 8, ACO2, True, esp=.0045, bisel=.001); [tubo('lowerarm_l|fbraco', [Vector(b(i/28, v)) for i in range(28)], .0046, ACO, 6, fecha=True) for v in (0, 1)]
    for v in (.25, .72):
        for u in np.linspace(0, 1, 9)[:-1]: p = Vector(b(u, v)); n = Vector((0, p.y-1.425, p.z+.052)).normalized(); (espeto if v < .5 or round(u*8) % 2 else (lambda o, p, d, r, l: rebite(o+'|rb', p+d*.004, d, r*.8, ACO)))('lowerarm_l', p, n, .0095, .036)
    m = lambda u, v: (lambda p: (p, Vector((p.x-.082, .15, p.z+.03)).normalized()))(J.ponto(hj(mix(.475, .400, v)), u*2*pi, .016)); folha('calf_l|pele', lambda u, v: m(u, v)[0], 28, 3, PELO, True, esp=.006); tufos('calf_l|pelo', m, 120, .050, .0095, PELO, .75, 11); [tubo('calf_l|corda', [J.ponto(hj(y+.012*sin(t*2)), t, .020) for t in np.linspace(0, 2*pi, 25)[:-1]], .0052, CORDA, 6, fecha=True) for y in (.33, .24)]
    a = lambda u, v: Vector((mix(.300, .352, v), 1.425+cos(u*2*pi)*.064, -.062+sin(u*2*pi)*.066)); folha('upperarm_l|bracadeira', a, 28, 2, COURO, True, esp=.005, bisel=.0012); [rebite('upperarm_l|rb', Vector(a(u, .5))+Vector((0, cos(u*2*pi), sin(u*2*pi)))*.005, Vector((0, cos(u*2*pi), sin(u*2*pi))), .0075, ACO) for u in np.linspace(0, 1, 9)[:-1]]
