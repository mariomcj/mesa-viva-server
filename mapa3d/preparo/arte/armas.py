# Armas e escudos. Medidas: mão na origem, arma ao longo de +z, fio em ±x. Incluído por pecas.py.
def espada_longa():
    # ── espada ──  cabo na origem, lâmina para +z, fio em ±x
    Zs = [.105, .16, .30, .45, .60, .70, .78, .84, .885, .915]; W = [.0285, .0275, .0262, .0248, .0232, .0215, .0192, .0155, .0095, .0012]; V = []; F = []
    for z, w in zip(Zs, W):
        h = .0052*(w/.0285)**.5; g = .0026*suave01(.66, .52, z) ; f = w*.36
        for x, y in ((-w, 0), (-f*1.25, h), (-f*.75, h-g), (0, h-g*1.15), (f*.75, h-g), (f*1.25, h), (w, 0), (f*1.25, -h), (f*.75, -h+g), (0, -h+g*1.15), (-f*.75, -h+g), (-f*1.25, -h)): V.append((x, y, z))
    n = 12
    for i in range(len(Zs)-1):
        for j in range(n): F.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
    F += [tuple(range(n)), tuple(range(len(Zs)*n-n, len(Zs)*n))]; obj('espada|lamina', V, F, LAMINA, suaviza=18)
    tubo('espada|guarda', [(x, 0, .092+.030*(abs(x)/.115)**2.2) for x in np.linspace(-.115, .115, 21)], lambda t: .0092*(.72+.55*abs(t*2-1)**3), OURO, 10, achata=(1, .85))
    for s in (-1, 1): giro('espada|ponta', [(.0001, -.010), (.010, -.007), (.0135, 0), (.010, .007), (.0001, .010)], (s*.118, 0, .124), (s, 0, .5), OURO, 12)
    caixa('espada|bloco', (0, 0, .094), (.044, .024, .030), OURO, .005); giro('espada|gema', [(.0085, 0), (.0085, .002), (.005, .0045), (.0001, .005)], (0, .0125, .094), (0, 1, 0), ACO2, 10); giro('espada|gema', [(.0085, 0), (.0085, .002), (.005, .0045), (.0001, .005)], (0, -.0125, .094), (0, -1, 0), ACO2, 10)
    giro('espada|cabo', [(.0125, -.098), (.0145, -.07), (.0162, -.02), (.0165, .03), (.0150, .082)], (0, 0, 0), (0, 0, 1), COURO2, 14); tubo('espada|arame', [(cos(t)*mix(.0135, .0172, sin(pi*min(1, .25+f*.6))), sin(t)*mix(.0135, .0172, sin(pi*min(1, .25+f*.6))), -.092+f*.168) for f in np.linspace(0, 1, 118) for t in (f*2*pi*9,)], .0014, OURO, 4)
    giro('espada|pomo', [(.010, -.098), (.014, -.103), (.0125, -.108), (.0235, -.118), (.0275, -.131), (.0235, -.144), (.013, -.151), (.009, -.156), (.0001, -.159)], (0, 0, 0), (0, 0, 1), OURO, 18)
def escudo_redondo():
    # ── escudo redondo ── centro na origem, frente para +y
    R = .305; cv = lambda r: .052*(1-(r/R)**2)
    def disco(m, nome, r0, r1, fora, n=48, nr=6, **k): return folha(nome, lambda u, v: Vector((sin(u*2*pi)*mix(r0, r1, v), cv(mix(r0, r1, v))+fora, cos(u*2*pi)*mix(r0, r1, v))), n, nr, m, True, **k)
    # tábuas: faixas ao longo de z, com fresta
    nb = 9
    for k in range(nb):
        x0, x1 = -R+2*R*k/nb+.0014, -R+2*R*(k+1)/nb-.0014
        def f(u, v, x0=x0, x1=x1): x = mix(x0, x1, v); m = math.sqrt(max(0, (R-.004)**2-x*x)); z = (u*2-1)*m; return Vector((x, cv(min(R, math.hypot(x, z)))+.0012*sin(k*2.3), z))
        o_ = folha('escudo|tabua', f, 16, 2, TINTA if k % 2 == 0 or abs(k-4) == 0 else PAU, esp=-.010, bisel=.0015)
        for l in o_.data.uv_layers['fio'].data: l.uv = (l.uv[1]*1.2+k*.37, l.uv[0]*.35+k*.7)
    folha('escudo|aro', lambda u, v: Vector((sin(u*2*pi)*(R+.010-.034*v), cv(R-.03*v)+.004+.010*sin(pi*v)-.004*(1-v), cos(u*2*pi)*(R+.010-.034*v))), 56, 4, ACO, True, esp=.004, bisel=.001); tubo('escudo|faro', [(sin(t)*(R+.008), .001, cos(t)*(R+.008)) for t in np.linspace(0, 2*pi, 57)[:-1]], .0085, ACO2, 8, fecha=True)
    for k in range(16): t = k/16*2*pi+.1; rebite('escudo|rb', (sin(t)*(R-.008), cv(R-.012)+.0165, cos(t)*(R-.008)), (sin(t)*.2, 1, cos(t)*.2), .0068)
    disco(ACO, 'escudo|umbo', .001, .076, .012, 32, 2); giro('escudo|bossa', [(.074, .056), (.072, .064), (.060, .068), (.056, .080), (.044, .096), (.026, .107), (.014, .110), (.011, .122), (.0001, .130)], (0, 0, 0), (0, 1, 0), ACO, 32); tubo('escudo|fbossa', [(sin(t)*.0745, .062, cos(t)*.0745) for t in np.linspace(0, 2*pi, 41)[:-1]], .0052, OURO, 8, fecha=True)
    for k in range(4): # quatro garras de ferro, em cruz
        t = k*pi/2+pi/4; d = Vector((sin(t), 0, cos(t))); n = Vector((cos(t), 0, -sin(t)))
        folha('escudo|garra', lambda u, v: d*mix(.07, .272, v)+n*((u*2-1)*(.015-.011*v+.013*exp(-((v-.78)/.10)**2)))+Vector((0, cv(mix(.07, .272, v))+.0035, 0)), 4, 14, ACO2, esp=.004, bisel=.001)
        for r in (.115, .165, .225): rebite('escudo|rb', d*r+Vector((0, cv(r)+.0075, 0)), (0, 1, 0), .0055)
    tubo('escudo|alca', [(x, -.012-.030*sin(pi*(x+.09)/.18)+cv(0)*.7, 0) for x in np.linspace(-.09, .09, 10)], .012, COURO, 8, achata=(1, .3))
def cajado_mago():
    # ── cajado ── ao longo de z, mão na origem
    def eixo(z): return Vector((.010*sin(z*5.1+.6)+.005*sin(z*12.7), .009*sin(z*4.3+2.)+.004*sin(z*15.1+1), z))
    q = 74; zs = [mix(-.66, .84, i/(q-1)) for i in range(q)]
    def fr(t):
        z = mix(-.66, .84, t); no = sum(.008*exp(-((z-c)/.022)**2) for c in (-.43, -.21, .27, .46, .66)); return .0150+.0045*t+no+.0012*sin(z*47)+.004*suave01(.72, .84, z)
    o = tubo('cajado|haste', [eixo(z) for z in zs], fr, PAU2, 14, torce=5)
    for v in o.data.vertices: d = noise.noise(Vector(v.co)*46)*.0022+noise.noise(Vector((v.co.x*70, v.co.y*8, v.co.z*70)))*.0018; v.co += v.normal*d
    # raízes que abraçam o cristal
    alto = eixo(.84)
    for k in range(5):
        a = k/5*2*pi+.3; g = 1+.16*sin(k*2.4); ps = []
        for i in range(17): f = i/16; r = (.012+.068*sin(pi*min(1, f*1.02))**.85)*g; b = a+f*1.15; ps.append(alto+Vector((cos(b)*r, sin(b)*r, -.05+f*(.285+.02*sin(k*3)))))
        o = tubo('cajado|raiz', ps, lambda t: .0135*(1-t)**.75+.0026, PAU2, 9, torce=3)
        for v in o.data.vertices: v.co += v.normal*noise.noise(Vector(v.co)*60)*.002
        for (f, l) in ((.42, .030), (.66, .022)):
            p = Vector(ps[int(f*16)]); d = Vector((cos(a+f*1.15+.5), sin(a+f*1.15+.5), .55)).normalized(); tubo('cajado|galho', [p+d*l*s+Vector((0, 0, .010*s*s)) for s in np.linspace(0, 1, 6)], lambda t: .0050*(1-t)+.0009, PAU2, 6)
    # cipó enrolado, anéis de ouro com runas e ponteira
    tubo('cajado|cipo', [eixo(z)+Vector((cos(z*19), sin(z*19), 0))*(fr((z+.66)/1.5)+.0022) for z in np.linspace(.30, .80, 70)], lambda t: .0042*(.55+.45*sin(pi*t)), PAU, 6)
    def anel(z, l, r, m=OURO): c = eixo(z); giro('cajado|anel', [(r-.002, -l), (r+.003, -l), (r+.0035, -l*.72), (r, -l*.62), (r, l*.62), (r+.0035, l*.72), (r+.003, l), (r-.002, l)], c, (0, 0, 1), m, 20); return c, r
    for z, l, r in ((.795, .022, .0262), (.150, .009, .0225), (-.115, .009, .0215), (-.560, .016, .0205)): 
        c, r = anel(z, l, r)
        if l > .015:
            for k in range(7): t = k/7*2*pi; p = c+Vector((cos(t), sin(t), 0))*(r+.0005); caixa('cajado|runa', p, (.0035, .0035, l*.8), ACO2, .0008)
    giro('cajado|ponteira', [(.0185, .05), (.0200, .045), (.0190, .02), (.0150, -.01), (.0075, -.045), (.0001, -.062)], eixo(-.655), (0, 0, 1), ACO2, 14)
    folha('cajado|empunha', lambda u, v: eixo(mix(-.105, .140, v)+(u-.5)*.021)+Vector((cos(v*2*pi*13), sin(v*2*pi*13), 0))*(fr((mix(-.105, .140, v)+.66)/1.5)+.0002+.0024*sin(pi*u)**.55+.001*u), 3, 156, COURO)
    for s in (0, 1): # duas tiras com pena e conta
        b = eixo(.765)+Vector((.026*cos(2.2+s*1.3), .026*sin(2.2+s*1.3), 0)); tubo('cajado|tira', [b+Vector((.004*sin(f*5+s), .006*f, -(.10+.05*s)*f)) for f in np.linspace(0, 1, 9)], .0022, COURO, 5); e = b+Vector((.004*sin(5+s), .006, -(.10+.05*s))); giro('cajado|conta', [(.0001, -.007), (.006, -.004), (.0075, 0), (.006, .004), (.0001, .007)], e, (0, 0, 1), OURO, 10)
        folha('cajado|pena', lambda u, v: e+Vector(((u*2-1)*.0105*sin(pi*(.08+.92*v)**.8)+.006*v*v, .003*(1-(u*2-1)**2), -.006-.078*v)), 6, 10, CREME, esp=.0008)
    # cristal: peça à parte, brilha no jogo
    c = alto+Vector((0, 0, .095)); V = []; F = []; n = 6
    for r, z in ((.0001, -.062), (.024, -.022), (.029, .012), (.0225, .046), (.0001, .078)):
        for j in range(n): t = j/n*2*pi+.2; V.append(c+Vector((cos(t)*r*(1+.10*sin(j*2.1)), sin(t)*r, z+.006*sin(j*1.7)*(r > .01))))
    for i in range(4):
        for j in range(n): F.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
    obj('cristal|cristal', V, F, ACO, suaviza=5)

# ── ferramentas ──
def loft(nome, secs, m, n=14, q=3.2, **k):
    """Corpo ao longo de z com seções de canto arredondado: (z, x, y, meia largura, meia altura)."""
    def f(u, v):
        x = v*(len(secs)-1); i = min(len(secs)-2, int(x)); w = x-i; w = w*w*(3-2*w)*.5+w*.5; a, b = secs[i], secs[i+1]; z, cx, cy, l, h = (mix(a[j], b[j], w) for j in range(5)); t = u*2*pi; c, s_ = cos(t), sin(t); r = (abs(c)**q+abs(s_)**q)**(-1/q); return Vector((cx+c*r*l, cy+s_*r*h, z))
    nv = (len(secs)-1)*3; V = [f(i/n, j/nv) for j in range(nv+1) for i in range(n)]; F = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(nv) for i in range(n)]; uv, fio = tiras(V, n, nv, n)
    for l in (list(range(n))[::-1], list(range(nv*n, nv*n+n))): F.append(tuple(l)); uv.append(tampa(n, .02)); fio.append(uv[-1])
    return obj(nome, V, F, m, fio, uv, **k)
def lamina(nome, pts, sulco=0., m=None):
    """Lâmina reta de dois gumes: (z, meia largura, meia espessura)."""
    V = []; F = []; n = 12
    for z, w, h in pts:
        g = h*sulco; f = w*.36
        for x, y in ((-w, 0), (-f*1.25, h), (-f*.75, h-g), (0, h-g*1.15), (f*.75, h-g), (f*1.25, h), (w, 0), (f*1.25, -h), (f*.75, -h+g), (0, -h+g*1.15), (-f*.75, -h+g), (-f*1.25, -h)): V.append((x, y, z))
    for i in range(len(pts)-1):
        for j in range(n): F.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
    F += [tuple(range(n)), tuple(range(len(pts)*n-n, len(pts)*n))]; return obj(nome, V, F, m or LAMINA, suaviza=18)
def curva(nome, cam, larg, h=.004, n=26, m=None, fio2=False):
    """Lâmina curva de um gume (ou dois): cam(t) → (x, z); o gume fica à direita do caminho."""
    V = []; F = []; c = 7; H = h if callable(h) else (lambda t: h)
    for i in range(n+1):
        t = i/n; a, b = cam(max(0, t-.01)), cam(min(1, t+.01)); d = Vector((b[0]-a[0], 0, b[1]-a[1])).normalized(); q = Vector((d.z, 0, -d.x)); x, z = cam(t); p = Vector((x, 0, z)); l = larg(t); e = H(t)*min(1, l/.012)
        for w, y in (((-.5, 0), (-.18, 1), (.1, 1), (.5, 0), (.1, -1), (-.18, -1), (-.34, -.5)) if fio2 else ((-.5, .65), (-.36, 1), (.12, .85), (.5, 0), (.12, -.85), (-.36, -1), (-.5, -.65))): V.append(p+q*(w*l)+Vector((0, y*e, 0)))
    for i in range(n):
        for j in range(c): F.append((i*c+j, i*c+(j+1) % c, (i+1)*c+(j+1) % c, (i+1)*c+j))
    F += [tuple(range(c)), tuple(range(n*c, n*c+c))]; return obj(nome, V, F, m or LAMINA, suaviza=24)
def gume(nome, z0, hi, d, ho, c, lado=1, e=.011, desl=0., x0=.012, m=None, nu=20, flor=1.7):
    """Cabeça de machado: nasce no cabo (meia altura hi) e abre até o gume (meia altura ho) a d do eixo."""
    vs = (0, .22, .48, .72, .86, 1); esp = (1, .82, .62, .50, .40, .03); V = []; F = []; k = len(vs)*2
    for i in range(-1, nu+2):
        u = max(-1, min(1, i/nu*2-1)); plano = i in (-1, nu+1)
        for s in (1, -1):
            for v, t in (zip(vs, esp) if s > 0 else zip(vs[::-1], esp[::-1])): V.append((lado*mix(x0, d-c*u*u, v), 0 if plano else s*e*t, z0+desl*v+u*mix(hi, ho, v**flor)))
    for i in range(nu+2):
        for j in range(k): F.append((i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j))
    return obj(nome, V, F, m or ACO, suaviza=22)
def haste(n, z0, z1, r, m=None, afina=.0, no=0): return tubo(n+'|haste', [(0, 0, mix(z0, z1, i/30)) for i in range(31)], lambda t: r*(1-afina*t)+.0010*sin(t*41)+(no*max(0, sin(t*23))**8 if no else 0), m or PAU, 12)
def anel(n, z, r, l, m=None): return giro(n+'|anel', [(r-.002, -l), (r+.0022, -l), (r+.0032, -l*.6), (r+.0016, -l*.4), (r+.0016, l*.4), (r+.0032, l*.6), (r+.0022, l), (r-.002, l)], (0, 0, z), (0, 0, 1), m or OURO, 18)
def enrola(n, z0, z1, r, m=None, passo=.0165, e=.0024): k = max(3, round((z1-z0)/passo)); return folha(n+'|empunha', lambda u, v: Vector((cos(v*2*pi*k), sin(v*2*pi*k), 0))*(r-.0008+e*sin(pi*min(1, max(0, u)))**.55+e*.45*u)+Vector((0, 0, mix(z0, z1, v)+(u-.5)*(z1-z0)/k*1.12)), 3, k*12, m or COURO)
def ponteira(n, z, r, l, m=None, baixo=True): s = -1 if baixo else 1; return giro(n+'|ponteira', [(r+.002, -s*l*.9), (r+.0035, -s*l*.8), (r+.0015, -s*l*.6), (r*.9, 0), (r*.45, s*l*.35), (.0001, s*l*.45)], (0, 0, z), (0, 0, 1), m or ACO2, 14)
def pomo(n, z, r, m=None): return giro(n+'|pomo', [(r*.45, 0), (r*.62, -r*.18), (r*.5, -r*.38), (r*.92, -r*.7), (r, -r*1.15), (r*.86, -r*1.6), (r*.45, -r*1.9), (.0001, -r*2.05)], (0, 0, z), (0, 0, 1), m or OURO, 18)
def punho(n, z0, z1, r, m=None): giro(n+'|cabo', [(r*.80, z0), (r*.95, mix(z0, z1, .25)), (r, mix(z0, z1, .55)), (r*.9, z1)], (0, 0, 0), (0, 0, 1), m or COURO2, 14); q = max(4, round((z1-z0)/.018)); tubo(n+'|arame', [(cos(f*2*pi*q)*r*1.03, sin(f*2*pi*q)*r*1.03, mix(z0, z1, .04+.92*f)) for f in np.linspace(0, 1, q*12)], .0014, OURO, 4)
def espeto(n, p, d, r, l, m=None, lados=10, base=True): return giro(n+'|espeto', ([(r*1.35, 0), (r*1.35, l*.06), (r, l*.10)] if base else [(r, 0)])+[(r*.62, l*.5), (.0001, l)], p, d, m or ACO, lados)

# ── lâminas ──
def adaga():
    n = 'adaga'; lamina(n+'|lamina', [(.062, .0165, .0042), (.10, .0180, .0042), (.18, .0165, .0040), (.25, .0135, .0036), (.30, .0085, .0028), (.332, .0008, .0008)], .35)
    tubo(n+'|guarda', [(x, 0, .056+.016*(abs(x)/.055)**2) for x in np.linspace(-.055, .055, 13)], lambda t: .0066*(.75+.5*abs(t*2-1)**3), OURO, 10); caixa(n+'|bloco', (0, 0, .056), (.030, .020, .020), OURO, .004); punho(n, -.055, .048, .0135); pomo(n, -.055, .0165)
def curta():
    n = 'curta'; lamina(n+'|lamina', [(.095, .0255, .0052), (.16, .0235, .0052), (.30, .0255, .0050), (.42, .0290, .0048), (.50, .0250, .0042), (.555, .0150, .0034), (.592, .0008, .0008)], .4)
    loft(n+'|guarda', [(.074, 0, 0, .046, .012), (.084, 0, 0, .052, .016), (.097, 0, 0, .046, .012)], OURO, 20, 2.4); punho(n, -.070, .076, .0160, PAU); giro(n+'|pomo', [(.010, -.068), (.024, -.075), (.0285, -.088), (.024, -.101), (.0001, -.107)], (0, 0, 0), (0, 0, 1), OURO, 20)
    for z in (-.035, .0, .035): anel(n, z, .0155, .003)
def cimitarra():
    n = 'cimitarra'; cam = lambda t: (-.13*max(0, t-.18)**1.75*1.25, .085+.80*t); curva(n+'|lamina', lambda t: (-cam(t)[0]*-1, cam(t)[1]), lambda t: .040+.016*exp(-((t-.72)/.16)**2) if t < .80 else (.040+.016*exp(-((t-.72)/.16)**2))*(1-((t-.80)/.2)**2.2)+.001, .0042, 34)
    curva(n+'|friso', lambda t: (cam(.05+t*.7)[0]-.009, cam(.05+t*.7)[1]), lambda t: .005, .0050, 24, OURO)
    tubo(n+'|guarda', [(mix(-.075, .075, f), 0, .084+.034*(f*2-1)**3) for f in np.linspace(0, 1, 17)], lambda t: .0072+.005*abs(t*2-1)**5, OURO, 10); caixa(n+'|bloco', (0, 0, .084), (.036, .024, .034), OURO, .006); tubo(n+'|cabo', [(-.014*max(0, -(z+.02)/.09)**2*-1, 0, z) for z in np.linspace(-.105, .075, 12)], lambda t: .0165-.002*sin(t*9), COURO2, 12, achata=(1, .82)); giro(n+'|pomo', [(.013, 0), (.022, .006), (.0215, .018), (.011, .026), (.0001, .027)], (.012, 0, -.103), (.45, 0, -1), OURO, 16)
def rapieira():
    n = 'rapieira'; lamina(n+'|lamina', [(.09, .0110, .0050), (.20, .0105, .0048), (.50, .0088, .0042), (.80, .0066, .0034), (.96, .0044, .0026), (1.02, .0006, .0006)], .3)
    tubo(n+'|guarda', [(x, .010*sin(x*20), .082) for x in np.linspace(-.115, .115, 21)], lambda t: .0050+.0035*abs(t*2-1)**4, OURO, 8)
    folha(n+'|copo', lambda u, v: Vector((cos(u*2*pi)*mix(.014, .046, v**.7), sin(u*2*pi)*mix(.014, .046, v**.7), .102-.040*v**2.2)), 28, 7, ACO, True, esp=.0022, bisel=.0006); tubo(n+'|fcopo', [(cos(t)*.0462, sin(t)*.0462, .062) for t in np.linspace(0, 2*pi, 33)[:-1]], .0028, OURO, 6, fecha=True)
    for s in (-1, 1): tubo(n+'|laco', [(.046*cos(a)*s*.9, .030*sin(a*2), .062+.055*sin(a)) for a in np.linspace(0, pi/1.2, 14)], .0030, OURO, 6)
    tubo(n+'|arco', [(.046+.016*sin(f*pi), 0, mix(.070, -.082, f)) if f < .8 else (mix(.0554, .012, (f-.8)/.2), 0, mix(-.0516, -.086, (f-.8)/.2)) for f in np.linspace(0, 1, 21)], .0040, OURO, 8); punho(n, -.080, .060, .0130); pomo(n, -.078, .0180)
def espadona():
    n = 'espadona'; lamina(n+'|lamina', [(.130, .0220, .0070), (.225, .0220, .0070), (.235, .0400, .0066), (.50, .0375, .0062), (.85, .0335, .0056), (1.10, .0285, .0048), (1.22, .0195, .0038), (1.285, .0009, .0009)], .45)
    for s in (-1, 1): curva(n+'|gancho', lambda t: (s*(.018+.052*t), .212+.034*t*t), lambda t: .020*(1-t)**.7+.001, .0055, 10, ACO)
    tubo(n+'|guarda', [(x, 0, .112+.030*(abs(x)/.165)**2) for x in np.linspace(-.165, .165, 25)], lambda t: .0100*(.75+.5*abs(t*2-1)**3), OURO, 10); caixa(n+'|bloco', (0, 0, .114), (.056, .030, .040), OURO, .006)
    for s in (-1, 1):
        giro(n+'|ponta', [(.0001, -.013), (.013, -.008), (.0165, 0), (.013, .008), (.0001, .013)], (s*.168, 0, .144), (s, 0, .5), OURO, 12); giro(n+'|gema', [(.0105, 0), (.0105, .002), (.006, .006), (.0001, .0068)], (0, s*.0150, .114), (0, s, 0), ACO2, 12)
        tubo(n+'|argola', [(cos(t)*.030, s*(.013+.026*sin(t)), .112+.004*sin(t)) for t in np.linspace(0, pi, 13)], .0042, OURO, 6)
    punho(n, -.200, .100, .0175); anel(n, -.055, .0175, .006); pomo(n, -.198, .0290)
def foice():
    n = 'foice'; haste(n, -.09, .10, .0165, PAU); enrola(n, -.075, .05, .0172); anel(n, .092, .0165, .010, ACO2); ponteira(n, -.09, .0165, .018); r = .135
    curva(n+'|lamina', lambda t: (r*.95-r*.95*cos(3.45*t), .085+r*1.12*sin(3.45*t)+.02*t), lambda t: .020+.020*sin(pi*min(1, t*1.05))*(1-t*.3)-.019*t**5 if t < .999 else .001, .0036, 34)
def laminas(): espada_longa(); espadona(); curta(); cimitarra(); rapieira(); adaga(); foice()

# ── machados, martelos e picareta ──
def langueta(n, z0, z1, r):
    for s in (-1, 1): caixa(n+'|langueta', (0, s*(r+.001), (z0+z1)/2), (.013, .004, z1-z0), ACO2, .0014); [rebite(n+'|rb', (0, s*(r+.003), mix(z0, z1, f)), (0, s, 0), .0042, ACO) for f in (.15, .5, .85)]
def machadinha():
    n = 'machadinha'; haste(n, -.13, .40, .0165, PAU, -.05, .001); enrola(n, -.09, .05, .0172); ponteira(n, -.13, .0165, .022); gume(n+'|cabeca', .335, .026, .150, .072, .022, 1, .013, -.020, .004); loft(n+'|olho', [(.300, 0, 0, .021, .020), (.310, 0, 0, .025, .024), (.360, 0, 0, .025, .024), (.372, 0, 0, .021, .020)], ACO, 16, 4); loft(n+'|costa', [(.318, -.034, 0, .014, .011), (.352, -.034, 0, .014, .011)], ACO, 12, 5); anel(n, .288, .0170, .006, ACO2)
def machado():
    n = 'machado'; haste(n, -.27, .66, .0185, PAU, .04, .001); enrola(n, -.12, .10, .0192); enrola(n, -.25, -.19, .0192, COURO2); ponteira(n, -.27, .0190, .030); gume(n+'|cabeca', .56, .042, .215, .150, .050, 1, .014, -.018, .006, nu=26, flor=2.1); loft(n+'|olho', [(.508, 0, 0, .023, .022), (.520, 0, 0, .028, .027), (.602, 0, 0, .028, .027), (.614, 0, 0, .023, .022)], ACO2, 16, 4)
    curva(n+'|bico', lambda t: (-.020-.125*t, .56-.030*t*t), lambda t: .046*(1-t)**.8+.0015, .010, 14, ACO, True); langueta(n, .34, .505, .0185); anel(n, .335, .0188, .006); espeto(n, (0, 0, .655), (0, 0, 1), .015, .085)
    for s in (-1, 1): tubo(n+'|friso', [(.075+.055*f, s*.0098, .56+.085*(f*2-1)*(.55+.45*f)) for f in np.linspace(0, 1, 12)], .0018, OURO, 5); giro(n+'|sol', [(.013, 0), (.013, .002), (.008, .004), (.0001, .005)], (.062, s*.0088, .555), (0, s, 0), OURO, 14)
def machadao():
    n = 'machadao'; haste(n, -.40, .88, .0205, PAU2, .04, .0015); enrola(n, -.20, .12, .0215); enrola(n, .30, .40, .0215, COURO2); ponteira(n, -.40, .0205, .036)
    for s in (1, -1):
        gume(n+'|cabeca', .72, .055, .250, .205, .060, s, .016, 0, .008, nu=30, flor=2.3)
        for y in (-1, 1): tubo(n+'|friso', [(s*(.085+.035*cos(a)), y*.0118, .72+.080*sin(a)) for a in np.linspace(-1.9, 1.9, 18)], .0022, OURO, 5)
    loft(n+'|olho', [(.640, 0, 0, .026, .025), (.655, 0, 0, .033, .031), (.785, 0, 0, .033, .031), (.800, 0, 0, .026, .025)], ACO2, 16, 4); langueta(n, .44, .635, .0210); anel(n, .432, .0210, .008); espeto(n, (0, 0, .870), (0, 0, 1), .019, .130)
    for s in (-1, 1): giro(n+'|gema', [(.020, 0), (.020, .004), (.015, .006), (.010, .012), (.0001, .015)], (0, s*.030, .72), (0, s, 0), OURO, 16)
def martelo_leve():
    n = 'martelo_leve'; haste(n, -.11, .34, .0160, PAU, -.04, .001); enrola(n, -.08, .05, .0168); ponteira(n, -.11, .016, .020); R = lambda s, l: [(.012, 0), (.020, .006), (.020, .020), (.027, .032), (.029, l-.006), (.026, l), (.0001, l)]
    giro(n+'|boca', R(1, .075), (.012, 0, .315), (1, 0, 0), ACO, 12); caixa(n+'|olho', (0, 0, .315), (.046, .044, .050), ACO2, .006)
    for y in (-1, 1): curva(n+'|unha', lambda t: (-.018-.085*t, .322-.035*t*t), lambda t: .026*(1-t*.75), .008, 10, ACO)
def martelo():
    n = 'martelo'; haste(n, -.24, .60, .0185, PAU, .03, .001); enrola(n, -.15, .10, .0192); ponteira(n, -.24, .0185, .030); langueta(n, .34, .500, .0185); caixa(n+'|olho', (0, 0, .555), (.066, .060, .086), ACO2, .009)
    giro(n+'|boca', [(.022, 0), (.034, .010), (.030, .024), (.040, .044), (.044, .078), (.040, .086), (.0001, .088)], (.026, 0, .555), (1, 0, 0), ACO, 8, suaviza=25)
    for k in range(4): a = k*pi/2+pi/4; giro(n+'|dente', [(.013, 0), (.008, .010), (.0001, .020)], (.110, cos(a)*.022, .555+sin(a)*.022), (1, 0, 0), ACO, 4)
    curva(n+'|bico', lambda t: (-.028-.135*t, .560-.040*t*t), lambda t: .050*(1-t)**.75+.0015, .014, 14, ACO, True); espeto(n, (0, 0, .592), (0, 0, 1), .017, .095); anel(n, .505, .0188, .007)
    for s in (-1, 1): giro(n+'|sol', [(.018, 0), (.018, .003), (.012, .006), (.0001, .008)], (0, s*.030, .555), (0, s, 0), OURO, 16)
def malho():
    n = 'malho'; haste(n, -.40, .74, .0210, PAU2, 0, .0015); enrola(n, -.22, .12, .0220); ponteira(n, -.40, .021, .036); langueta(n, .42, .620, .0212)
    M = [(-.185, 0, 0, .078, .078)]; from mathutils import Matrix as Mx
    def bloco(nome, xs, l, m, bis=.008): caixa(n+'|'+nome, ((xs[0]+xs[1])/2, 0, .70), (xs[1]-xs[0], l*2, l*2), m, bis)
    bloco('bloco', (-.125, .125), .074, ACO2, .012); bloco('face', (.118, .185), .084, ACO, .014); bloco('face', (-.185, -.118), .084, ACO, .014); bloco('cinta', (-.100, -.080), .078, OURO, .003); bloco('cinta', (.080, .100), .078, OURO, .003)
    for s in (-1, 1):
        giro(n+'|sol', [(.042, 0), (.042, .004), (.034, .008), (.030, .005), (.018, .007), (.014, .013), (.0001, .016)], (0, s*.0735, .70), (0, s, 0), OURO, 24)
        for k in range(8): a = k*pi/4; giro(n+'|raio', [(.006, 0), (.0001, .022)], (cos(a)*.044, s*.077, .70+sin(a)*.044), (cos(a), 0, sin(a)), OURO, 4)
        for x in (-.152, .152):
            for z in (-.055, .055): rebite(n+'|rb', (x, s*.0835, .70+z), (0, s, 0), .0075, ACO2)
    espeto(n, (0, 0, .770), (0, 0, 1), .022, .060)
def picareta():
    n = 'picareta'; haste(n, -.24, .58, .0180, PAU, .02, .001); enrola(n, -.15, .09, .0188); ponteira(n, -.24, .018, .028); langueta(n, .33, .485, .0182); caixa(n+'|olho', (0, 0, .535), (.054, .050, .070), ACO2, .008)
    curva(n+'|bico', lambda t: (.022+.215*t, .545-.085*t**1.8), lambda t: .042*(1-t)**.7+.0014, lambda t: .015*(1-t*.6), 20, ACO, True); giro(n+'|boca', [(.018, 0), (.024, .012), (.021, .030), (.028, .048), (.026, .060), (.0001, .061)], (-.022, 0, .535), (-1, 0, 0), ACO, 8, suaviza=25); anel(n, .490, .0184, .006)
    for s in (-1, 1): rebite(n+'|rb', (0, s*.025, .535), (0, s, 0), .012)
def cabos(): machadinha(); machado(); machadao(); martelo_leve(); martelo(); malho(); picareta()

# ── maças, clavas, mangual, chicote, bordão ──
def tora(n, z0, z1, r0, r1, m, forca=.004, exp_=1.6, no=()):
    o = tubo(n+'|tora', [(.006*sin(f*5), .005*sin(f*4+1), mix(z0, z1, f)) for f in np.linspace(0, 1, 34)], lambda t: mix(r0, r1, t**exp_)*(1 if t < .95 else 1-((t-.95)/.05)**2*.35)+sum(a*exp(-((t-c)/.03)**2) for c, a in no), m, 18, torce=1.2)
    for v in o.data.vertices: v.co += v.normal*(noise.noise(Vector(v.co)*22)*forca+noise.noise(Vector((v.co.x*60, v.co.y*7, v.co.z*60)))*forca*.6)
def clava():
    n = 'clava'; tora(n, -.13, .50, .0165, .046, PAU2, .0045, 1.5, ((.55, .005), (.78, .006))); enrola(n, -.10, .06, .0195)
    for z, r in ((.33, .0375), (.44, .0465)): anel(n, z, r, .010, ACO2); [rebite(n+'|rb', (cos(a)*(r+.001), sin(a)*(r+.001), z), (cos(a), sin(a), 0), .0055, ACO) for a in np.linspace(0, 2*pi, 7)[:-1]]
def porrete():
    n = 'porrete'; tora(n, -.18, .72, .0220, .088, PAU2, .008, 1.4, ((.42, .008), (.66, .010))); enrola(n, -.14, .08, .0265)
    for z, r in ((.38, .062), (.62, .086)): anel(n, z, r, .016, ACO2)
    for i in range(15): a = i*2.4; z = .43+.23*(i/14); r = mix(.064, .084, (z-.40)/.26); espeto(n, (cos(a)*r, sin(a)*r, z), (cos(a), sin(a), .15), .0115, .062)
def maca():
    n = 'maca'; haste(n, -.15, .40, .0150, ACO2); enrola(n, -.12, .07, .0165); pomo(n, -.145, .0220, ACO); anel(n, .075, .0160, .006); anel(n, .28, .0155, .006); giro(n+'|nucleo', [(.017, .385), (.026, .398), (.026, .535), (.020, .548), (.014, .562), (.009, .578), (.0001, .598)], (0, 0, 0), (0, 0, 1), ACO, 18)
    for k in range(7):
        a = k*2*pi/7; d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); C = [(.024, .400), (.050, .420), (.074, .455), (.080, .478), (.068, .500), (.052, .525), (.024, .536)]; V = []; F = []
        for r, z in C: V += [d*r+t*(.0062 if r < .06 else .0036)+Vector((0, 0, z)), d*r-t*(.0062 if r < .06 else .0036)+Vector((0, 0, z))]
        q = len(C); F = [(i*2, i*2+2, i*2+3, i*2+1) for i in range(q-1)]+[(q*2-2, 0, 1, q*2-1), tuple(range(0, q*2, 2))[::-1], tuple(range(1, q*2, 2))]; obj(n+'|aleta', V, F, ACO, bisel=.0012); giro(n+'|furo', [(.006, 0), (.006, .0015), (.0001, .0018)], d*.052+t*.0050+Vector((0, 0, .472)), t, OURO, 10); giro(n+'|furo', [(.006, 0), (.006, .0015), (.0001, .0018)], d*.052-t*.0050+Vector((0, 0, .472)), -t, OURO, 10)
def estrela():
    n = 'estrela'; haste(n, -.17, .45, .0165, PAU, 0, .001); enrola(n, -.12, .08, .0172); ponteira(n, -.17, .0165, .024); langueta(n, .28, .400, .0165); anel(n, .412, .0170, .007); esfera(n, (0, 0, .49), .062, ACO2); bola(n, (0, 0, .49), .061, 20, .0095, .050)
def esfera(n, c, r, m): return giro(n+'|esfera', [(max(.0001, r*sin(a)), -r*cos(a)) for a in np.linspace(0, pi, 15)], c, (0, 0, 1), m, 24)
def bola(n, c, r, q, e, l):
    for i in range(q): y = 1-(i+.5)/q*2; a = i*2.39996; w = math.sqrt(1-y*y); d = Vector((cos(a)*w, sin(a)*w, y)); espeto(n, Vector(c)+d*r, d, e, l, ACO, 8)
def mangual():
    n = 'mangual'; haste(n, -.20, .34, .0170, PAU, 0, .001); enrola(n, -.15, .08, .0178); ponteira(n, -.20, .017, .026); anel(n, .325, .0172, .012, ACO2); tubo(n+'|argola', [(cos(t)*.013, 0, .352+sin(t)*.013) for t in np.linspace(0, 2*pi, 17)[:-1]], .0036, ACO, 6, fecha=True); p = Vector((0, 0, .368)); d = Vector((.0, 0, 1))
    for k in range(7):
        g = 1.25*k/6; d = Vector((sin(g), 0, cos(g))); c = p+d*.014; e = Vector((0, 1, 0)) if k % 2 else Vector((cos(g), 0, -sin(g))); tubo(n+'|elo', [c+d*cos(t)*.0170+e*sin(t)*.0095 for t in np.linspace(0, 2*pi, 17)[:-1]], .0034, ACO, 6, fecha=True); p = p+d*.0255
    c = p+d*.062; esfera(n, c, .054, ACO2); bola(n, c, .053, 16, .0090, .042)
def chicote():
    n = 'chicote'; punho(n, -.13, .10, .0155); pomo(n, -.128, .0205); anel(n, .098, .0150, .009)
    def cam(t): a = t*2*pi*1.55; r = .115*(1-.35*t); return Vector((.0+.115-cos(a)*r-.0+.17*max(0, t-.62)*1.3, .030*t+.012*sin(a), .10+.10*min(1, t*4)+sin(a)*r*1.05+.36*max(0, t-.62)))
    P = [cam(t) for t in np.linspace(0, 1, 90)]; tubo(n+'|corda', P, lambda t: .0098*(1-t)**.7+.0021, COURO, 8)
    for s in (0, pi): tubo(n+'|tranca', [p+Vector((cos(i*.55+s), sin(i*.55+s), 0))*(.0062*(1-i/89)**.7+.0012) for i, p in enumerate(P)], lambda t: .0046*(1-t)**.7+.0011, COURO2, 5)
    for k in range(3): e = P[-1]; tubo(n+'|ponta', [e+Vector((.030*f*(k-1)*.6+.02*f, .010*sin(f*4+k), .052*f)) for f in np.linspace(0, 1, 6)], lambda t: .0020*(1-t)+.0004, CORDA, 4)
def bordao():
    n = 'bordao'; tora(n, -.74, .92, .0205, .0215, PAU2, .0022, 1, ((.22, .004), (.41, .003), (.74, .005))); enrola(n, -.13, .13, .0232)
    for z, s in ((-.70, 1), (.88, 0)): giro(n+'|capa', [(.0215, -.055), (.0265, -.052), (.0265, -.040), (.0240, -.036), (.0240, .036), (.0275, .042), (.0285, .054), (.0210, .066), (.0001, .070)] if not s else [(.0001, -.070), (.0210, -.066), (.0285, -.054), (.0275, -.042), (.0240, -.036), (.0240, .036), (.0265, .040), (.0265, .052), (.0215, .055)], (0, 0, z), (0, 0, 1), ACO2, 18); [rebite(n+'|rb', (cos(a)*.0235, sin(a)*.0235, z), (cos(a), sin(a), 0), .005) for a in np.linspace(0, 2*pi, 6)[:-1]]
    for z in (-.20, .20): anel(n, z, .0220, .005)
def manopla():
    """Mão direita: o pulso fica em +x e os dedos em -x."""
    n = 'manopla'; c = lambda x, a, ry, rz, y=.026: Vector((x, y+cos(a)*ry, -.004+sin(a)*rz))
    cano = lambda u, v: c(mix(.052, .175, v), u*2*pi, mix(.036, .050, v)+.004*(1-v)**4, mix(.040, .052, v)+.004*(1-v)**4); folha(n+'|cano', cano, 26, 7, ACO, True, esp=.004, bisel=.001); [tubo(n+'|aro', [Vector(cano(i/26, v)) for i in range(26)], .0042, OURO if v else ACO2, 6, fecha=True) for v in (0, 1)]
    for i, (a, b) in enumerate(((.060, .030), (.036, .006), (.012, -.016))): f = lambda u, v, a=a, b=b, i=i: c(mix(a, b, v), (u*2-1)*1.35, .030+.002*(2-i), .050); folha(n+'|dorso', f, 12, 3, ACO, esp=.0035, bisel=.0009)
    for k in range(4): z = -.040+k*.025; giro(n+'|no', [(.0125, 0), (.0125, .005), (.009, .010), (.0001, .030)], (-.018, .050-.004*abs(k-1.5), z), (-.55, 1, 0), ACO2, 8)
    for x in (.085, .135): tubo(n+'|tira', [c(x, t, mix(.036, .050, (x-.052)/.123)+.0035, mix(.040, .052, (x-.052)/.123)+.0035) for t in np.linspace(0, 2*pi, 27)[:-1]], .0060, COURO, 6, fecha=True, achata=(.5, 1))
def macas(): manopla(); clava(); porrete(); maca(); estrela(); mangual(); chicote(); bordao()

# ── armas de haste ──
def folhalanca(n, z, l, w, h=.008): lamina(n+'|lamina', [(z, w*.30, h*1.1), (z+l*.12, w*.55, h), (z+l*.30, w, h*.85), (z+l*.55, w*.80, h*.72), (z+l*.82, w*.42, h*.5), (z+l, .0008, .0008)], -.15); giro(n+'|encaixe', [(.0215, -.075), (.0230, -.072), (.0215, -.062), (.0195, -.02), (.0135, .012), (.0100, .030)], (0, 0, z), (0, 0, 1), ACO, 14); rebite(n+'|rb', (0, .0200, z-.045), (0, 1, 0), .0045); rebite(n+'|rb', (0, -.0200, z-.045), (0, -1, 0), .0045)
def franja(n, z, r=.022, l=.075, q=16):
    for k in range(q): a = k/q*2*pi; tubo(n+'|franja', [(cos(a)*(r+.016*f), sin(a)*(r+.016*f), z-l*f) for f in np.linspace(0, 1, 5)], lambda t: .0050*(1-t*.6), PANO, 4)
def azagaia(): n = 'azagaia'; haste(n, -.52, .80, .0125, PAU, .1); enrola(n, -.07, .07, .0135); ponteira(n, -.52, .0125, .024); folhalanca(n, .86, .20, .026, .006); [curva(n+'|farpa', lambda t: (s*(.010+.020*t), .905-.045*t), lambda t: .014*(1-t)+.001, .004, 6, ACO) for s in (-1, 1)]; tubo(n+'|corda', [(cos(f*50)*.0150, sin(f*50)*.0150, .73+.045*f) for f in np.linspace(0, 1, 90)], .0024, CORDA, 5)
def lanca(): n = 'lanca'; haste(n, -.66, 1.08, .0175, PAU, .04, .001); enrola(n, -.12, .14, .0182); ponteira(n, -.66, .0175, .046); folhalanca(n, 1.14, .30, .040, .009); [curva(n+'|asa', lambda t: (s*(.014+.060*t), 1.135+.020*t*t), lambda t: .020*(1-t)**.6+.001, .0055, 9, ACO) for s in (-1, 1)]; anel(n, 1.045, .0180, .008); franja(n, 1.035)
def tridente():
    n = 'tridente'; haste(n, -.62, .92, .0175, PAU, .03, .001); enrola(n, -.12, .14, .0182); ponteira(n, -.62, .0175, .040); giro(n+'|encaixe', [(.0205, -.085), (.0225, -.082), (.0205, -.07), (.0190, 0), (.0230, .018), (.0170, .034), (.0001, .040)], (0, 0, .965), (0, 0, 1), ACO, 14)
    lamina(n+'|dente', [(.98, .0085, .0085), (1.18, .0075, .0075), (1.19, .0230, .0060), (1.27, .0120, .0045), (1.335, .0006, .0006)], 0, ACO)
    for s in (-1, 1): tubo(n+'|braco', [(s*(.092*sin(min(1, f*1.7)*pi/2)), 0, .985+.030*f+.150*max(0, f-.35)/.65) for f in np.linspace(0, 1, 16)], .0085, ACO, 10); V = lamina(n+'|dente', [(1.150, .0082, .0080), (1.160, .0210, .0058), (1.235, .0110, .0045), (1.295, .0006, .0006)], 0, ACO); [setattr(v, 'co', v.co+Vector((s*.092, 0, 0))) for v in V.data.vertices]
    anel(n, .86, .0182, .010); giro(n+'|gema', [(.012, 0), (.012, .003), (.007, .007), (.0001, .008)], (0, .0205, .965), (0, 1, 0), OURO, 12)
def alabarda():
    n = 'alabarda'; haste(n, -.78, 1.02, .0185, PAU, .02, .001); enrola(n, -.14, .16, .0192); enrola(n, .42, .56, .0192, COURO2); ponteira(n, -.78, .0185, .050); langueta(n, .74, .940, .0185); loft(n+'|olho', [(.945, 0, 0, .021, .021), (.955, 0, 0, .026, .026), (1.065, 0, 0, .026, .026), (1.080, 0, 0, .020, .020)], ACO2, 16, 4)
    gume(n+'|cabeca', 1.01, .040, .200, .135, -.030, 1, .012, -.010, .006, nu=26, flor=1.9); curva(n+'|bico', lambda t: (-.018-.130*t, 1.015-.055*t**1.6), lambda t: .044*(1-t)**.75+.0014, .009, 16, ACO, True); lamina(n+'|ponta', [(1.075, .0140, .0100), (1.12, .0190, .0085), (1.28, .0130, .0065), (1.42, .0008, .0008)], -.1, ACO); anel(n, .728, .0190, .007); franja(n, .725, .023, .085)
    for s in (-1, 1): [giro(n+'|furo', [(.0085, 0), (.0085, .0018), (.0001, .0022)], (.105, s*.0078, 1.0+z), (0, s, 0), OURO, 12) for z in (-.042, 0, .042)]
def glaive():
    n = 'glaive'; haste(n, -.72, .92, .0180, PAU, .02, .001); enrola(n, -.14, .16, .0188); ponteira(n, -.72, .018, .046); giro(n+'|encaixe', [(.0205, -.10), (.0225, -.096), (.0205, -.085), (.0200, -.01), (.0260, .004), (.0200, .018), (.0120, .030)], (0, 0, .955), (0, 0, 1), OURO, 16)
    cam = lambda t: (.006-.090*max(0, t-.25)**1.9, .965+.52*t); curva(n+'|lamina', cam, lambda t: (.034+.034*sin(pi*min(1, t*.95+.12))**1.2)*(1 if t < .74 else 1-((t-.74)/.26)**1.9)+.001, .0060, 32); curva(n+'|esporao', lambda t: (-.012-.050*t, 1.05+.050*t*t), lambda t: .022*(1-t)+.001, .0050, 8); curva(n+'|friso', lambda t: (cam(.05+t*.62)[0]-.012, cam(.05+t*.62)[1]), lambda t: .005, .0068, 20, OURO); franja(n, .875, .023, .090)
def pique(): n = 'pique'; haste(n, -.95, 1.52, .0170, PAU, .15, .001); enrola(n, -.14, .16, .0178); ponteira(n, -.95, .017, .050); langueta(n, 1.28, 1.50, .0148); lamina(n+'|lamina', [(1.50, .0135, .0120), (1.58, .0170, .0100), (1.70, .0105, .0070), (1.80, .0007, .0007)], -.1, ACO); giro(n+'|encaixe', [(.0165, -.05), (.0185, -.047), (.0165, -.035), (.0150, .0), (.0100, .02)], (0, 0, 1.50), (0, 0, 1), ACO2, 14); anel(n, 1.262, .0155, .007)
def hastes(): azagaia(); lanca(); tridente(); alabarda(); glaive(); pique()

# ── tiro ── arco: na mão esquerda, barriga para +x, corda em -x. Bestas e armas de fogo: cano para +z, cima +y.
def arco(n, meia, fundo, r, recurva):
    def cam(f): a = abs(f); s = 1 if f >= 0 else -1; x = -fundo*a**1.9+recurva*max(0, a-.72)**1.4*3.2; return Vector((x, 0, s*meia*(a-.06*a**3)))
    q = 61; P = [cam(i/(q-1)*2-1) for i in range(q)]; tubo(n+'|braco', P, lambda t: r*(1-.62*abs(t*2-1)**1.5)+.003*exp(-((t-.5)/.05)**2), PAU, 12, achata=(1, .72)); tubo(n+'|dorso', [p+Vector((r*(1-.62*abs(i/(q-1)*2-1)**1.5)*.62, 0, 0)) for i, p in enumerate(P)], lambda t: r*.62*(1-.60*abs(t*2-1)**1.5), COURO2, 8, achata=(.6, 1)); enrola(n, -.055, .055, r+.0035)
    for s in (-1, 1):
        k = q-4 if s > 0 else 3; d = (P[k+3 if s > 0 else 0]-P[k-3 if s > 0 else 6]).normalized(); giro(n+'|chifre', [(r*.44+.0015, -.030), (r*.5+.002, -.024), (r*.42, .004), (.0045, .024), (.0001, .040)], P[-1 if s > 0 else 0]-d*.010, d, CREME, 12)
        for f in (.20, .46, .70): p = cam(s*f); d2 = (cam(s*(f+.02))-cam(s*(f-.02))).normalized(); rr = r*(1-.62*f**1.5); giro(n+'|amarra', [(rr*1.0, -.012), (rr*1.12, -.010), (rr*1.12, .010), (rr*1.0, .012)], p, d2, CORDA if f != .46 else OURO, 14)
    a, b = P[1], P[-2]; tubo(n+'|corda', [Vector((a.x-.003, 0, mix(a.z, b.z, f))) for f in np.linspace(0, 1, 9)], .0019, CREME, 5); tubo(n+'|meio', [Vector((a.x-.003, 0, z)) for z in np.linspace(-.05, .05, 5)], .0031, COURO2, 6)
def arco_curto(): arco('arco_curto', .47, .150, .0165, .11)
def arco_longo(): arco('arco_longo', .78, .185, .0175, .02)
def besta(n, l, ab, k=1, pesada=False):
    y = .018*k; loft(n+'|coronha', [(-.30*l, 0, -.030*k, .016*k, .040*k), (-.27*l, 0, -.028*k, .019*k, .044*k), (-.12*l, 0, -.010*k, .018*k, .026*k), (.0, 0, 0, .019*k, .024*k), (.16*l, 0, .002, .020*k, .022*k), (.34*l, 0, .004, .017*k, .018*k), (.38*l, 0, .004, .013*k, .013*k)], PAU, 16, 3); zf = .33*l
    cam = lambda f: Vector((f*ab, y+.004, zf-.42*ab*abs(f)**1.7)); tubo(n+'|prod', [cam(f) for f in np.linspace(-1, 1, 33)], lambda t: (.0150 if pesada else .0115)*k*(1-.50*abs(t*2-1)), ACO, 10, achata=(1, .62)); a, b = cam(-.96), cam(.96); tr = Vector((0, y+.012*k, .02*l))
    for p in (a, b): tubo(n+'|corda', [p.lerp(tr, f) for f in np.linspace(0, 1, 7)], .0024, CREME, 5); giro(n+'|ponta', [(.0001, -.010), (.0080*k, -.006), (.0080*k, .006), (.0001, .010)], p, (1, 0, 0), OURO, 10)
    caixa(n+'|chapa', (0, y+.002, .02*l), (.030*k, .010*k, .085*l), ACO2, .002); giro(n+'|noz', [(.0110*k, -.0085*k), (.0110*k, .0085*k)], (0, y+.006*k, .02*l), (1, 0, 0), OURO, 14); tubo(n+'|amarra', [(cos(t)*.022*k*(1+.1*sin(t*2)), y-.010+sin(t)*.026*k, zf-.012+.024*t/(8*pi)) for t in np.linspace(0, 8*pi, 80)], .0030, CORDA, 5)
    tubo(n+'|estribo', [(cos(t)*.022*k*(1+.5*sin(t)), .004, .355*l+.072*k*max(0, sin(t))) for t in np.linspace(0, pi, 15)], .0042*k, ACO2, 8); tubo(n+'|gatilho', [(0, -.022*k-.050*k*f, -.02*l-.060*l*f+.020*sin(f*pi)) for f in np.linspace(0, 1, 9)], lambda t: .0048*k*(1-.4*t), ACO2, 8)
    giro(n+'|virote', [(.0052, -.15*l), (.0052, .20*l)], (0, y+.017*k, .16*l), (0, 0, 1), PAU2, 8); lam = lamina(n+'|seta', [(0, .0040, .0040), (.012, .0120, .0036), (.050, .0006, .0006)], 0, ACO); [setattr(v, 'co', v.co+Vector(G((0, y+.017*k, .36*l)))) for v in lam.data.vertices]
    for s in (-1, 0, 1): caixa(n+'|pena', (s*.010, y+.017*k+(.011 if not s else -.001), .04*l), (.0165 if s else .0014, .0014 if s else .016, .050*l), PANO, .0003)
    for z in (-.20, .10): folha(n+'|cinta', lambda u, v: Vector((cos(u*2*pi)*.0225*k, (-.018*k if z < 0 else .001)+sin(u*2*pi)*(.036 if z < 0 else .0255)*k, (z+.018*(v-.5))*l)), 20, 1, OURO, True, esp=.002, bisel=.0005)
    if pesada:
        for s in (-1, 1): giro(n+'|roda', [(.004, -.004), (.030, -.004), (.030, .004), (.004, .004)], (s*.030, -.010, -.16*l), (1, 0, 0), ACO2, 18); tubo(n+'|manivela', [(s*.036, -.010, -.16*l), (s*.044, .020, -.16*l), (s*.046, .052, -.16*l), (s*.074, .054, -.16*l)], .0048, ACO, 8)
        giro(n+'|tambor', [(.015, -.030), (.015, .030)], (0, -.010, -.16*l), (1, 0, 0), PAU2, 14)
def fogo(n, cano, k, longa):
    y = .036*k; giro(n+'|cano', [(.0145*k, -.02), (.0160*k, -.018), (.0160*k, .05), (.0140*k, .055), (.0118*k, cano-.03), (.0140*k, cano-.024), (.0150*k, cano-.006), (.0130*k, cano), (.0080*k, cano), (.0078*k, cano-.03), (.0001, cano-.03)], (0, y, 0), (0, 0, 1), ACO, 18)
    if longa: secs = [(-.36, 0, -.050, .017, .056), (-.33, 0, -.048, .021, .060), (-.20, 0, -.022, .019, .036), (-.09, 0, .000, .018, .023), (.0, 0, .012, .020, .024), (.12, 0, .014, .021, .022), (.45, 0, .018, .016, .016), (cano-.09, 0, .022, .013, .012), (cano-.06, 0, .022, .010, .008)]
    else: secs = [(-.105, 0, -.105, .015, .018), (-.088, 0, -.086, .0185, .022), (-.062, 0, -.046, .0165, .024), (-.030, 0, -.008, .0165, .026), (.02, 0, .012, .0185, .022), (.10, 0, .014, .0175, .017), (cano-.06, 0, .017, .012, .010)]
    loft(n+'|coronha', secs, PAU, 16, 2.6)
    if longa: loft(n+'|soleira', [(-.372, 0, -.050, .017, .058), (-.362, 0, -.050, .0205, .063), (-.350, 0, -.050, .0205, .062)], OURO, 16, 2.8)
    else: giro(n+'|soleira', [(.0195, 0), (.0225, .006), (.0205, .018), (.012, .025), (.0001, .027)], (0, -.102, -.100), (0, -.80, -.60), OURO, 16)
    caixa(n+'|fecho', (.0195*k, .018*k, .005), (.004, .024*k, .085*k), ACO2, .0014); caixa(n+'|fecho', (-.0195*k, .018*k, .005), (.003, .018*k, .070*k), OURO, .0012)
    tubo(n+'|cao', [(.024*k, .020*k, -.026*k), (.025*k, .040*k, -.034*k), (.024*k, .056*k, -.022*k), (.022*k, .060*k, -.006*k)], lambda t: .0050*k*(1-.25*t), ACO, 8); caixa(n+'|pedra', (.021*k, .058*k, .002*k), (.009*k, .007*k, .013*k), COURO2, .001); caixa(n+'|fuzil', (.022*k, .050*k, .020*k), (.010*k, .026*k, .005*k), ACO, .0012); caixa(n+'|cacoleta', (.022*k, .032*k, .016*k), (.012*k, .007*k, .024*k), OURO, .0015); rebite(n+'|rb', (.0215*k, .020*k, -.026*k), (1, 0, 0), .006*k)
    tubo(n+'|guardamato', [(0, -.008*k-.030*k*sin(f*pi)*1.0, mix(-.048, .040, f)*k) for f in np.linspace(0, 1, 13)], .0030*k, OURO, 6, achata=(1, 1)); tubo(n+'|gatilho', [(0, -.006*k-.022*k*f, -.004*k+.008*sin(f*3)*k) for f in np.linspace(0, 1, 6)], .0026*k, ACO2, 6)
    for z in ((.16, .36, .56, cano-.10) if longa else (.10, cano-.075)): folha(n+'|cinta', lambda u, v: Vector((cos(u*2*pi)*.0195*(k if z < .3 else .9), .026*k+sin(u*2*pi)*.0255*(k if z < .3 else .95), z+.014*(v-.5))), 18, 1, OURO, True, esp=.0016, bisel=.0004)
    tubo(n+'|vareta', [(0, -.004*k+.004, z) for z in np.linspace(.09, cano-.05, 6)], .0032, PAU2, 6); caixa(n+'|mira', (0, y+.0165*k, cano-.022), (.0035, .007, .010), OURO, .0008)
def pistola(): fogo('pistola', .255, 1.05, False)
def mosquete(): fogo('mosquete', .82, 1.0, True)
def funda():
    n = 'funda'
    for s in (-1, 1): tubo(n+'|corda', [(s*(.006+.030*sin(f*pi/2)), .004*sin(f*9), .36*f) for f in np.linspace(0, 1, 16)], .0042, CORDA, 6); tubo(n+'|trama', [(s*(.006+.030*sin(f*pi/2))+cos(f*90)*.0032, .004*sin(f*9)+sin(f*90)*.0032, .36*f) for f in np.linspace(0, 1, 120)], .0018, COURO, 4)
    folha(n+'|bolsa', lambda u, v: Vector(((u*2-1)*.038, -.030*(1-(u*2-1)**2)*sin(pi*v)**.5+.012, .345+.085*v)), 12, 10, COURO, esp=.004, bisel=.001); o = giro(n+'|pedra', [(max(.0001, .027*sin(a)), -.024*cos(a)) for a in np.linspace(0, pi, 11)], (0, .006, .388), (0, 0, 1), PEDRA, 16); [setattr(v, 'co', v.co+v.normal*noise.noise(Vector(v.co)*50)*.006) for v in o.data.vertices]
    for k in range(3): tubo(n+'|laco', [(cos(t)*.013, sin(t)*.013, -.012+k*.008) for t in np.linspace(0, 2*pi, 15)[:-1]], .0036, CORDA, 6, fecha=True)
def dardo():
    n = 'dardo'; haste(n, -.16, .19, .0078, PAU, .15); enrola(n, -.03, .04, .0085, COURO, .012); giro(n+'|peso', [(.0075, .17), (.0130, .182), (.0135, .205), (.0090, .225), (.0070, .235)], (0, 0, 0), (0, 0, 1), ACO2, 12); lamina(n+'|ponta', [(.232, .0070, .0060), (.245, .0150, .0050), (.300, .0060, .0035), (.325, .0005, .0005)], 0, ACO)
    for k in range(3): a = k*2*pi/3+.5; d = Vector((cos(a), sin(a), 0)); folha(n+'|pena', lambda u, v: d*(.006+.024*v*(1-.55*max(0, u-.6)/.4))+Vector((0, 0, -.165+.085*u-.018*v)), 8, 3, PANO if k else CREME, esp=.0009)
def shuriken():
    n = 'shuriken'; V = []; F = []; q = 8
    for s in (1, -1):
        for k in range(q): a = k*pi/4+.12*(k % 2 == 0); r = .074 if k % 2 == 0 else .022; V.append((cos(a)*r, 0 if k % 2 == 0 else s*.0042, .055+sin(a)*r))
        for k in range(q): a = k*pi/4; V.append((cos(a)*.012, s*.0046, .055+sin(a)*.012))
    for s in (0, 1):
        b = s*q*2; 
        for k in range(q): F.append((b+k, b+(k+1) % q, b+q+(k+1) % q, b+q+k)[::1 if s else -1])
    for k in range(q): F.append((q+k, q+(k+1) % q, 3*q+(k+1) % q, 3*q+k))
    obj(n+'|estrela', V, F, ACO, suaviza=12); tubo(n+'|aro', [(cos(t)*.0135, 0, .055+sin(t)*.0135) for t in np.linspace(0, 2*pi, 21)[:-1]], .0052, ACO2, 8, fecha=True)
def aljava():
    n = 'aljava'; giro(n+'|tubo', [(.0001, -.235), (.046, -.235), (.054, -.225), (.056, -.10), (.063, .12), (.068, .215), (.071, .228), (.064, .232), (.058, .10), (.0001, .09)], (0, 0, 0), (0, 1, 0), COURO, 24)
    for y, r in ((-.200, .0575), (-.02, .0610), (.185, .0690)): giro(n+'|cinta', [(r-.002, -.012), (r+.0025, -.012), (r+.0025, .012), (r-.002, .012)], (0, y, 0), (0, 1, 0), COURO2, 24); [rebite(n+'|rb', (cos(a)*(r+.002), y, sin(a)*(r+.002)), (cos(a), 0, sin(a)), .0050) for a in np.linspace(0, 2*pi, 9)[:-1]]
    tubo(n+'|friso', [(cos(t)*.0695, .224, sin(t)*.0695) for t in np.linspace(0, 2*pi, 25)[:-1]], .0036, OURO, 6, fecha=True)
    for k in range(9):
        a = k*2.4; r = .040*math.sqrt((k+.5)/9); b = Vector((cos(a)*r, .10, sin(a)*r)); d = Vector((cos(a)*.05, 1, sin(a)*.05)).normalized(); h = .235+.03*sin(k*2.1); tubo(n+'|flecha', [b, b+d*h*.5, b+d*h], .0036, PAU, 6)
        for j in range(3): e = Vector((cos(a+j*2*pi/3), 0, sin(a+j*2*pi/3))); folha(n+'|pena', lambda u, v: b+d*(h-.078+.070*u+.012*v)+e*(.0025+.0145*v), 5, 2, (PANO, CREME, PANO)[k % 3], esp=.0007)
def tiro(): arco_curto(); arco_longo(); besta('besta_leve', 1., .27); besta('besta_mao', .62, .155, .85); besta('besta_pesada', 1.22, .335, 1.18, True); pistola(); mosquete(); funda(); dardo(); shuriken(); aljava()

# ── escudos (frente +y, braço ao longo de x com a mão em +x, que aponta para baixo na guarda) e cajado ──
def broquel():
    n = 'broquel'; R = .165; cv = lambda r: .040*(1-(r/R)**2)
    folha(n+'|prato', lambda u, v: Vector((sin(u*2*pi)*R*mix(.02, 1, v), cv(R*mix(.02, 1, v)), cos(u*2*pi)*R*mix(.02, 1, v))), 48, 10, ACO, True, esp=.0045, bisel=.001); tubo(n+'|aro', [(sin(t)*R, .001, cos(t)*R) for t in np.linspace(0, 2*pi, 49)[:-1]], .0075, ACO2, 8, fecha=True); giro(n+'|umbo', [(.056, .036), (.056, .046), (.050, .052), (.044, .066), (.026, .080), (.010, .086), (.0085, .096), (.0001, .102)], (0, 0, 0), (0, 1, 0), ACO, 28); tubo(n+'|friso', [(sin(t)*.115, cv(.115)+.0045, cos(t)*.115) for t in np.linspace(0, 2*pi, 49)[:-1]], .0034, OURO, 6, fecha=True)
    for k in range(12): t = k*pi/6; rebite(n+'|rb', (sin(t)*.143, cv(.143)+.004, cos(t)*.143), (sin(t)*.3, 1, cos(t)*.3), .0065)
def paves():
    n = 'paves'; H = .40; L = lambda x: .235*(1 if x < -.02 else math.sqrt(max(0, 1-((x+.02)/(H+.045))**2.3)))  # +x é a ponta de baixo
    X = lambda v: mix(-.30, H, v); sup = lambda u, v, f=0: Vector((X(v)-.028*(1-(u*2-1)**2)*(1-v)**3, .070*(1-(u*2-1)**2)*(.65+.35*(1-v))+f, (u*2-1)*L(X(v))))
    folha(n+'|tabua', lambda u, v: sup(u, v), 24, 28, TINTA, esp=-.012, bisel=.0015)
    borda(n+'|aro', lambda t: (lambda w: sup(w, 0) if t < .22 else sup(1-w, 1))(t/.22) if t < .22 else sup(1, (t-.22)/.39) if t < .61 else sup(0, 1-(t-.61)/.39), ACO, .0095, 90, True)
    folha(n+'|cruz', lambda u, v: sup(.5+(u*2-1)*.0125/max(.03, L(X(.02+.90*v))), .02+.90*v, .0035), 6, 26, OURO, esp=.003, bisel=.0008); folha(n+'|cruz', lambda u, v: sup(.03+.94*v, .33+(u-.5)*.040, .0035), 4, 26, OURO, esp=.003, bisel=.0008)
    c = sup(.5, .33, .004); giro(n+'|sol', [(.062, 0), (.062, .006), (.054, .011), (.046, .008), (.030, .010), (.024, .020), (.0001, .027)], c, (0, 1, 0), OURO, 28)
    for k in range(12): t = k*pi/6; d = Vector((cos(t), 0, sin(t))); giro(n+'|raio', [(.0085, 0), (.0001, .036)], c+d*.062+Vector((0, .002, 0)), d-Vector((0, .10, 0)), OURO, 4)
    for k in range(20):
        t = k/20; q = sup(.05, .05+.80*t*2) if t < .5 else sup(.95, .05+.80*(t*2-1)); rebite(n+'|rb', q+Vector((0, .003, 0)), (0, 1, 0), .0062)
def escudos(): escudo_redondo(); broquel(); paves(); cajado_mago()
