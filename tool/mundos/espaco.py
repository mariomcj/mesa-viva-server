"""Mapa estelar: nebulosas, estrelas, planetas e as rotas de salto entre eles."""
from mundos.base import *

MUNDOS = {  # cor base, cor das manchas, cor da atmosfera, faixas, anel
    "gelo": ((206, 226, 238), (150, 186, 212), (170, 220, 255), 0, 0), "areia": ((222, 180, 118), (186, 130, 80), (255, 210, 150), 0, 0), "selva": ((84, 146, 92), (52, 104, 116), (150, 240, 190), 0, 0),
    "metropole": ((120, 122, 140), (236, 190, 110), (255, 214, 150), 0, 0), "gasoso": ((214, 168, 130), (178, 118, 98), (255, 206, 170), 1, 1), "lava": ((92, 52, 48), (246, 120, 48), (255, 140, 80), 0, 0), "oceano": ((52, 112, 168), (112, 172, 190), (130, 200, 255), 0, 0),
    "rocha": ((150, 140, 132), (108, 100, 98), (200, 200, 210), 0, 0), "terra": ((72, 124, 170), (116, 152, 92), (150, 210, 255), 0, 0), "roxo": ((146, 104, 172), (100, 72, 140), (220, 170, 255), 1, 0), "sombrio": ((58, 50, 66), (120, 44, 56), (200, 70, 90), 0, 1), "nevoeiro": ((150, 168, 140), (190, 196, 150), (220, 240, 180), 1, 0)}
def planeta(a, x, y, r, nome, sem):
    base, m, atm, faixas, anel = MUNDOS[nome]; R = int(r * 2.6); g = np.random.default_rng(sem); X, Y = np.meshgrid(np.arange(-R, R + 1), np.arange(-R, R + 1)); d = np.hypot(X, Y)
    n = sum(nd.gaussian_filter(g.normal(0, 1, X.shape), s) * s for s in (r * .30, r * .14, r * .06)); n = (n - n.mean()) / n.std()
    if faixas: n = np.sin(Y / r * 7 + n * .5) * 1.1
    z = np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1)); luz = np.clip((-X * .55 - Y * .55) / r * .75 + z * .72, .06, 1.15); k = np.clip(n * .8 + .35, 0, 1)[..., None]
    c = (np.array(base) * (1 - k) + np.array(m) * k) * luz[..., None]
    if nome == "metropole": pt = (g.random(X.shape) < .05) & (luz < .5); c[pt] = (255, 210, 130)
    if nome == "lava": c += (np.array((246, 110, 40)) * (np.abs(n) < .16)[..., None]) * .8
    alfa = np.clip(r - d + .5, 0, 1)[..., None]; halo = (np.exp(-np.clip(d - r, 0, None) / (r * .17)) * (d >= r - 1) * .55)[..., None]
    y1, x1 = int(y) - R, int(x) - R; ys, xs = slice(max(0, y1), min(H, y1 + 2 * R + 1)), slice(max(0, x1), min(W, x1 + 2 * R + 1)); cy, cx = slice(ys.start - y1, ys.stop - y1), slice(xs.start - x1, xs.stop - x1); v = a[ys, xs]
    v += np.array(atm) * halo[cy, cx]
    if anel:
        e = np.hypot(X, Y * 3.4 + X * .9) / r; fa = np.clip(1 - np.abs(e - 1.72) / .34, 0, 1) * (.55 + .45 * np.sin(e * 34)); tras = (fa * ((Y * 3.4 + X * .9) < 0))[..., None]; v[:] = v * (1 - tras[cy, cx] * .8) + np.array((224, 200, 170)) * tras[cy, cx] * .8
    v[:] = v * (1 - alfa[cy, cx]) + c[cy, cx] * alfa[cy, cx]
    if anel: fr = (fa * ((Y * 3.4 + X * .9) >= 0))[..., None]; v[:] = v * (1 - fr[cy, cx] * .85) + np.array((236, 212, 180)) * fr[cy, cx] * .85

def desenhar(c, lugares, sem):
    rng = np.random.default_rng(sem); n1, n2, n3 = ruido(420, 6, sem), ruido(200, 6, sem + 1), ruido(620, 5, sem + 2); a = np.zeros((H, W, 3), np.float32) + np.array((14, 17, 36), np.float32)
    for x, y, r, k in c["nebulosas"]: a += np.array(k, np.float32) * (np.clip(mancha(x, y, r, r * .7) * (1 + n2 * .45) + n1 * .06 - .08, 0, 1.2) ** 1.3)[..., None]
    a += np.clip(n1 * .5 + n2 * .3, 0, 1)[..., None] * np.array((16, 18, 40), np.float32); a *= (1 - np.clip(-n2 - .5, 0, .6) * .5)[..., None]
    pts = np.zeros((H, W), np.float32); k = 5200; pts[rng.integers(0, H, k), rng.integers(0, W, k)] = rng.uniform(.2, 1, k) ** 3 * 900; e = nd.gaussian_filter(pts, .8)
    p2 = np.zeros((H, W), np.float32); k = 150; p2[rng.integers(0, H, k), rng.integers(0, W, k)] = 9000; e = e + nd.gaussian_filter(p2, 1.7) + nd.gaussian_filter(p2, 8) * .9; a += np.clip(e, 0, 255)[..., None] * np.array((.92, .96, 1.06), np.float32)
    # grade de setores
    cx, cy = 1500, 1000; r = np.hypot(xx - cx, (yy - cy) * 1.25)
    for q in range(260, 2100, 260): a += (np.exp(-((r - q) / 1.1) ** 2) * 26)[..., None] * np.array((.5, .8, 1.2), np.float32)
    ang = np.arctan2((yy - cy) * 1.25, xx - cx) / (math.pi / 6); a += (np.exp(-((np.abs(ang - np.round(ang)) * r * math.pi / 6) / 1.1) ** 2) * 16 * (r > 260))[..., None] * np.array((.5, .8, 1.2), np.float32)
    seco = np.zeros((H, W), bool); custo = 1 + np.clip(ruido(300, 3, sem + 4), -1, 1) * .45; cam = rotas(lugares, custo, seco, [999] * len(lugares), **c.get("rotas", {}))
    luz = Image.new("RGB", (W, H)); dl = ImageDraw.Draw(luz)
    for _, _, tipo, q in cam: dl.line([tuple(p) for p in q], fill=(70, 180, 255) if tipo == "estrada" else (190, 110, 255), width=6)
    g = np.asarray(luz, np.float32); a += np.stack([nd.gaussian_filter(g[..., i], 9) for i in range(3)], -1) * .55
    for i, l in enumerate(lugares):
        if l["icone"] in MUNDOS: planeta(a, l["x"], l["y"], l.get("raio", 34), l["icone"], sem + i)
    for x, y, rr, nome in c.get("fundo", []): planeta(a, x, y, rr, nome, int(x))
    t = Tela(a, rng, (10, 12, 26))
    for _, _, tipo, q in cam:
        A, B = q[0], q[-1]; q = [p for p in q if min(math.dist(p, A), math.dist(p, B)) > 46]
        if len(q) > 2: t.tracejado(q, 18, 10, (150, 220, 255, 235) if tipo == "estrada" else (214, 170, 255, 215), 2.4 if tipo == "estrada" else 1.8)
    for l in lugares:
        x, y, i = l["x"], l["y"], l["icone"]
        if i == "estacao": t.eli(x, y, 32, 14, None, (190, 204, 224, 255), 5); t.eli(x, y, 32, 14, None, (90, 104, 130, 255), 1.4); [t.linha([(x, y), (x + math.cos(k) * 30, y + math.sin(k) * 13)], (150, 166, 192, 255), 3) for k in (.4, 2, 3.5, 5.2)]; t.bloco(x, y + 15, 9, 34, .4, (178, 192, 214), (255, 220, 140)); t.linha([(x, y - 22), (x, y - 38)], (210, 224, 240, 255), 1.6)
        elif i == "asteroides":
            for k in range(30): u, w = rng.normal() * 34, rng.normal() * 13; s = rng.uniform(3, 9); t.pol([(x + u + math.cos(h) * s * rng.uniform(.7, 1.1), y + w + math.sin(h) * s * rng.uniform(.6, 1)) for h in np.linspace(0, 5.4, 7)], t.esc((150, 138, 128), rng.uniform(.6, 1.2)), 1)
        elif i == "buraco": [t.eli(x, y, 40 - k * 4, 17 - k * 1.6, (255, 150 + k * 14, 70 + k * 18, 46 + k * 16)) for k in range(6)]; t.eli(x, y, 17, 17, (4, 4, 10, 255), (255, 214, 150, 255), 2); t.arco(x, y, 38, 15, 10, 170, (255, 206, 140, 255), 3)
        elif i == "portal": t.eli(x, y, 24, 31, (60, 40, 140, 160), (206, 178, 255, 255), 4.4); t.eli(x, y, 15, 22, (120, 200, 255, 150)); [t.eli(x + math.cos(k) * 24, y + math.sin(k) * 31, 4.4, 4.4, (236, 226, 255, 255)) for k in np.arange(0, 6.2, .785)]
        elif i == "destrocos":
            for u, w, k in ((-20, 6, .3), (14, -8, -.5), (8, 14, .9)): X, Y = x + u, y + w; R_ = lambda p, q_: (X + p * math.cos(k) - q_ * math.sin(k), Y + p * math.sin(k) + q_ * math.cos(k)); t.pol([R_(-20, -5), R_(8, -7), R_(20, 0), R_(9, 7), R_(-17, 6), R_(-12, 1)], (128, 136, 150), 1.3); t.pol([R_(-14, -5), R_(-20, -14), R_(-8, -6)], (96, 104, 120), 1)
        elif i == "frota":
            for u, w, s in ((0, -4, 34), (-26, 14, 17), (28, 15, 17)): t.pol([(x + u + s, y + w), (x + u - s * .8, y + w - s * .42), (x + u - s * .55, y + w), (x + u - s * .8, y + w + s * .42)], (176, 184, 198), 1.3); t.pol([(x + u + s, y + w), (x + u - s * .55, y + w), (x + u - s * .8, y + w + s * .42)], (112, 120, 138)); t.eli(x + u - s * .72, y + w, 3, 3, (120, 220, 255, 255))
        elif i == "nebulosa": [t.eli(x + rng.normal() * 24, y + rng.normal() * 11, rng.uniform(12, 24), rng.uniform(9, 16), (*[(230, 120, 200), (120, 160, 255), (120, 230, 220)][k % 3], 38)) for k in range(26)]; t.eli(x, y, 4, 4, (255, 250, 236, 255))
        elif i == "estrela": [t.eli(x, y, 40 - k * 5, 40 - k * 5, (255, 190 + k * 8, 90 + k * 20, 34 + k * 26)) for k in range(7)]
        if l["tipo"] in POVOADO: t.eli(x, y, l.get("raio", 34) + 9, l.get("raio", 34) + 9, None, (150, 220, 255, 150), 1.3)
    rosa(t, *c.get("rosa", (2830, 1820)), 56, (160, 220, 255), (70, 80, 150)); return papel(t.img.resize((W, H), Image.LANCZOS), n3 * .4, escuro=.55, quente=(1, 1, 1), grao=1.6), cam
