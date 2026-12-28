"""Desenha o mapa grande de um tema a partir de public/mundos/<tema>.json, só com código (sem IA e sem imagem de fora).
Uso: python tool/desenhar-mundo.py public/mundos/classico.json public/mundos/classico.webp   (numpy, scipy e Pillow)
Os nomes dos lugares não vão na imagem: o app e a TV escrevem no idioma de cada um."""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

mundo = json.load(open(sys.argv[1], encoding="utf8")); W, H = mundo["largura"], mundo["altura"]
rng = np.random.default_rng(20261228)

def ruido(escala, oitavas=5, semente=0):
    r = np.random.default_rng(semente); s = np.zeros((H, W), np.float32); amp = 1.0; total = 0
    for o in range(oitavas):
        e = max(2, escala / 2 ** o); g = r.random((int(H / e) + 4, int(W / e) + 4)).astype(np.float32)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / e
        s += amp * nd.map_coordinates(g, [yy + 1, xx + 1], order=1 if e < 6 else 3, mode="reflect"); total += amp; amp *= .5
    s /= total; return (s - s.mean()) / s.std()

def poligono(p, borrao):
    im = Image.new("L", (W, H)); ImageDraw.Draw(im).polygon(p, fill=255)
    return nd.gaussian_filter(np.asarray(im, np.float32) / 255, borrao)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def mancha(x, y, rx, ry=None, forca=1.0): return forca * np.exp(-(((xx - x) / rx) ** 2 + ((yy - y) / (ry or rx)) ** 2))

# ── terra e mar ──
terra = poligono([(150,250),(480,140),(1000,95),(1500,105),(1950,110),(2350,220),(2470,420),(2350,620),(2400,820),(2590,1000),(2560,1270),(2300,1440),(2150,1680),
                  (1850,1810),(1500,1790),(1380,1680),(1290,1600),(1190,1650),(1040,1800),(650,1850),(330,1700),(190,1420),(150,1200),(250,1100),(180,940),(110,700),(180,480)], 58)
for x, y, r in [(2735,515,125),(2750,1505,140),(2830,930,62),(2660,1770,52),(90,1720,60),(2620,190,58),(1560,1925,46)]: terra = np.maximum(terra, mancha(x, y, r, r * .8, 1.25))
n1, n2, n3 = ruido(260, 6, 1), ruido(90, 5, 2), ruido(420, 4, 3)
altura = terra - .5 + n1 * .085 + n2 * .055
for l in mundo["lugares"]: altura += mancha(l["x"], l["y"], 55, forca=.35)       # o lugar nunca cai na água
altura -= mancha(1375, 905, 175, 118, 1.7); altura += mancha(1375, 905, 40, 30, 1.9)   # lago e a ilha dele
rot, _ = nd.label(altura > 0); tam = np.bincount(rot.ravel()); terra_b = (altura > 0) & (tam[rot] > 700)
dist_mar = nd.distance_transform_edt(~terra_b); dist_terra = nd.distance_transform_edt(terra_b)

# ── biomas (0 a 1) ──
neve = np.clip((300 - yy + n1 * 32 + mancha(1370, 185, 170, 90, 70)) / 110, 0, 1)
deserto = np.clip(mancha(2250, 1210, 300, 235, 1.7) + n2 * .12 - .55, 0, 1)
pantano = np.clip(mancha(1720, 1560, 235, 165, 1.7) + n2 * .12 - .55, 0, 1)
seco = np.clip(mancha(1850, 1000, 300, 300, 1.0) + n1 * .1 - .35, 0, 1)
floresta = np.clip(np.maximum.reduce([mancha(510, 850, 330, 230, 1.5), mancha(1700, 745, 165, 120, 1.4), mancha(2200, 420, 200, 150, 1.25), mancha(700, 1660, 250, 100, 1.15), mancha(1120, 1420, 105, 75, 1.05), mancha(1600, 1200, 95, 65, 1.1), mancha(350, 520, 150, 140, 1.2)]) + n2 * .16 - .55, 0, 1)
cor = np.zeros((H, W, 3), np.float32) + np.array([176, 177, 116], np.float32)
def pintar(c, m):
    global cor; cor = cor * (1 - m[..., None]) + np.array(c, np.float32) * m[..., None]
pintar((196, 184, 124), np.clip(n1 * .35 + .3, 0, .8)); pintar((140, 157, 92), np.clip(n3 * .4 + .15, 0, .7)); pintar((186, 168, 112), seco * .8)
pintar((98, 124, 72), floresta * .8); pintar((225, 200, 140), np.clip(deserto * 1.6, 0, 1)); pintar((104, 113, 76), np.clip(pantano * 1.5, 0, .95)); pintar((238, 240, 240), np.clip(neve * 1.25, 0, .96))
pintar((222, 205, 156), np.clip(1 - dist_terra / 13, 0, 1) * .8 * (1 - neve))
# relevo suave do chão
rel = nd.gaussian_filter(n1 * 16 + n2 * 6 + n3 * 10, 3); gy, gx = np.gradient(rel); cor *= (1 + np.clip(-(gx + gy) * .24, -.13, .13))[..., None]
dunas = np.sin((yy + n1 * 26 + xx * .25) / 9) * deserto; cor *= (1 + dunas * .045)[..., None]
# mar em faixas, mais claro na costa
mar = np.zeros((H, W, 3), np.float32) + np.array([62, 104, 122], np.float32); p = np.clip(dist_mar / 330, 0, 1) ** .6
mar = np.array([128, 172, 168], np.float32) * (1 - p[..., None]) + np.array([48, 84, 106], np.float32) * p[..., None]
mar *= (1 + n1 * .018 + n2 * .013)[..., None]
for d, f in [(9, .30), (22, .20), (38, .13), (57, .08)]: mar += (255 - mar) * (np.exp(-((dist_mar - d - n2 * 1.6) / 1.7) ** 2) * f)[..., None]
cor = np.where(terra_b[..., None], cor, mar)

E2 = 2
img = Image.fromarray(np.clip(cor, 0, 255).astype(np.uint8)).resize((W * E2, H * E2), Image.BICUBIC); d = ImageDraw.Draw(img, "RGBA")
TINTA = (58, 44, 34)
def linha(p, cor, larg): d.line([(x * E2, y * E2) for x, y in p], fill=cor, width=max(1, int(larg * E2)), joint="curve")
def pol(p, cor): d.polygon([(x * E2, y * E2) for x, y in p], fill=cor)
def eli(x, y, rx, ry, cor, borda=None, lb=1): d.ellipse([(x - rx) * E2, (y - ry) * E2, (x + rx) * E2, (y + ry) * E2], fill=cor, outline=borda, width=int(lb * E2))
def suave(p, passos=14):
    q = [p[0]] + list(p) + [p[-1]]; s = []
    for i in range(1, len(q) - 2):
        for k in range(passos):
            t = k / passos; a, b, c, e = (np.array(q[j], float) for j in (i - 1, i, i + 1, i + 2))
            s.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - 3 * c + e - a) * t ** 3)))
    return s + [tuple(p[-1])]
def tremer(p, a, passo=26):
    s = [p[0]]
    for (x1, y1), (x2, y2) in zip(p, p[1:]):
        n = max(1, int(math.hypot(x2 - x1, y2 - y1) / passo))
        s += [(x1 + (x2 - x1) * k / n + (rng.normal() * a if k < n else 0), y1 + (y2 - y1) * k / n + (rng.normal() * a if k < n else 0)) for k in range(1, n + 1)]
    return suave(s, 5)
# contorno da costa
borda = Image.fromarray(((nd.binary_dilation(terra_b, iterations=1) & ~nd.binary_erosion(terra_b, iterations=1)) * 200).astype(np.uint8)).resize(img.size, Image.BICUBIC)
img.paste(Image.new("RGB", img.size, TINTA), mask=borda); d = ImageDraw.Draw(img, "RGBA")
# rios
RIOS = [[(1300,350),(1265,480),(1330,600),(1290,720),(1340,800)],[(1385,1010),(1335,1125),(1375,1260),(1300,1400),(1330,1520),(1318,1650)],[(1950,520),(2090,560),(2160,680),(2260,730),(2400,745)],[(640,1010),(500,1000),(390,1060),(240,1110)],[(780,480),(640,580),(480,600),(300,640),(120,690)],[(1960,1010),(1900,1200),(1800,1360),(1760,1520),(1900,1740),(1890,1840)]]
rios_px = []
for r in RIOS:
    q = tremer(r, 7, 40); fora = [dist_mar[min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x)))] > 5 for x, y in q]; ini, fim = 0, len(q)   # o rio para na beira da água
    while ini < fim and fora[ini]: ini += 1
    while fim > ini and fora[fim - 1]: fim -= 1
    q = q[ini:fim]; rios_px += q; n = len(q)
    for i in range(n - 1): linha(q[i:i + 2], (70, 84, 84, 255), 4.5 + 7 * i / n)
    for i in range(n - 1): linha(q[i:i + 2], (112, 158, 160, 255), 2.4 + 6.4 * i / n)
rios_px = np.array(rios_px)
# caminhos por terra: curvos, tracejados
P = {l["id"]: (l["x"], l["y"]) for l in mundo["lugares"]}; curvas = []
for i, m in enumerate(mundo["caminhos"]):
    (x1, y1), (x2, y2) = P[m["de"]], P[m["para"]]; dx, dy = x2 - x1, y2 - y1; c = float(np.random.default_rng(i + 7).uniform(-.13, .13))
    meio = m.get("via") or [(x1 + dx * .33 - dy * c, y1 + dy * .33 + dx * c), (x1 + dx * .67 - dy * c * .4, y1 + dy * .67 + dx * c * .4)]
    q = suave([(x1, y1), *map(tuple, meio), (x2, y2)], 40); curvas.append((q, m["tipo"]))
    m["curva"] = [[round(float(v)) for v in p] for p in q[::10]] + [[x2, y2]]                     # o app e a TV desenham a trilha do grupo por cima
cam = np.array([p for q, t in curvas if t != "barco" for p in q[::4]])
def livre(x, y, r_lugar, r_cam=10):
    if min(math.hypot((x - a), (y - b) * 1.25) for a, b in P.values()) < r_lugar: return False
    if np.min(np.hypot(rios_px[:, 0] - x, rios_px[:, 1] - y)) < 11: return False
    return np.min(np.hypot(cam[:, 0] - x, cam[:, 1] - y)) > r_cam
def seco_em(x, y, m=12): return 0 <= int(x) < W and 0 <= int(y) < H and dist_terra[int(y), int(x)] > m

# ── montanhas, árvores e detalhes, do fundo para a frente ──
coisas = []
def montanha(x, y, h, tom):
    l = h * rng.uniform(.62, .8); px = x + rng.uniform(-.1, .1) * l; topo = (px, y - h)
    esq = [(x - l, y), (x - l * .62, y - h * .34), (x - l * .36, y - h * .56), topo]; dirr = [topo, (x + l * .3, y - h * .66), (x + l * .55, y - h * .33), (x + l, y)]
    esq = [(a + rng.normal() * h * .03, b + rng.normal() * h * .025) for a, b in esq[:-1]] + [topo]; dirr = [topo] + [(a + rng.normal() * h * .03, b + rng.normal() * h * .025) for a, b in dirr[1:]]
    crista = [topo, (px + l * .1, y - h * .7), (px - l * .06, y - h * .45), (px + l * .14, y - h * .2), (px + l * .02, y)]
    pol(esq + crista[1:], (*[int(c * 1.13) for c in tom], 255)); pol(crista[::-1] + dirr[1:], (*[int(c * .72) for c in tom], 255))
    nv = neve[int(np.clip(y, 0, H - 1)), int(np.clip(x, 0, W - 1))]; q = .34 + .4 * nv if h > 46 or nv > .3 else 0
    if q:
        a = y - h * (1 - q); m = lambda s: x + (px - x) * (1 - q) + s
        pol([topo, (m(-l * q * .82), a), (m(-l * q * .4), a - h * .06), (m(-l * q * .12), a + h * .05), (m(l * .04), a - h * .03)], (246, 247, 246, 255)); pol([topo, (m(l * .04), a - h * .03), (m(l * q * .34), a + h * .05), (m(l * q * .8), a - h * .02)], (196, 208, 218, 255))
    for k in range(3): s = rng.uniform(.2, .75); linha([(px + l * s * .5, y - h * (1 - s) * .8), (px + l * s * .72, y - h * (1 - s) * .8 + h * .17)], (*TINTA, 70), .9)
    linha(esq, (*TINTA, 215), 1.5); linha(dirr, (*TINTA, 235), 1.9)
def arvore(x, y, h, tipo):
    if tipo == "pinho":
        c = (66, 92, 68) if neve[int(y), int(x)] < .4 else (108, 128, 122); v = rng.uniform(.88, 1.14); eli(x + h * .1, y, h * .36, h * .1, (30, 34, 24, 70))
        for k in range(3): yk = y - h * .1 - h * .27 * k; lk = h * (.36 - .085 * k); pol([(x - lk, yk), (x, yk - h * .43), (x + lk, yk)], (*[int(i * v) for i in c], 255)); pol([(x + lk * .1, yk), (x, yk - h * .43), (x + lk, yk)], (*[int(i * v * .72) for i in c], 255))
    else:
        c = {"folha": (92, 122, 66), "ouro": (208, 164, 62), "brejo": (84, 92, 62), "claro": (118, 140, 78)}[tipo]; v = rng.uniform(.86, 1.15); r = h * .37; k = lambda f: (*[min(255, int(i * v * f)) for i in c], 255)
        eli(x + h * .1, y, r, h * .11, (30, 34, 24, 75)); linha([(x, y), (x, y - h * .35)], (*TINTA, 255), h * .09); eli(x, y - h * .58, r, r * 1.02, k(.7), (*TINTA, 130), .8); eli(x - r * .18, y - h * .64, r * .74, r * .76, k(1)); eli(x - r * .3, y - h * .74, r * .36, r * .34, k(1.22))
SERRAS = [([(330,400),(480,330),(640,290),(790,360),(900,350),(1080,300),(1240,250),(1420,300),(1600,330),(1800,380),(1900,300)], 62, 78), ([(1890,560),(1990,680),(1960,800),(2010,920),(1960,1010)], 46, 62), ([(500,1340),(610,1370),(700,1450),(610,1480)], 46, 50), ([(1030,200),(1180,160)], 40, 46), ([(2110,1390),(2240,1350)], 30, 34), ([(2700,470),(2770,540)], 26, 40), ([(2725,1450),(2800,1520)], 26, 40), ([(700,430),(820,330)], 40, 60)]
for ponto, larg, alt in SERRAS:
    for (x1, y1), (x2, y2) in zip(ponto, ponto[1:]):
        for k in range(int(math.hypot(x2 - x1, y2 - y1) / 11)):
            t = rng.random(); s = rng.normal() * .55; x, y = x1 + (x2 - x1) * t + rng.normal() * larg * .5, y1 + (y2 - y1) * t + s * larg; h = alt * rng.uniform(.7, 1.25) * (1 - .42 * min(1, abs(s)))
            if seco_em(x, y, 20) and livre(x, y - h * .3, 50, 17): coisas.append((y, "m", x, h))
xs, ys = rng.uniform(0, W, 60000), rng.uniform(0, H, 60000); postos = {}
montes = np.array([(c[2], c[0]) for c in coisas])
for x, y in zip(xs, ys):
    i, j = int(y), int(x)
    if not terra_b[i, j] or dist_terra[i, j] < 9: continue
    f = floresta[i, j]; den = max(f * 1.5, pantano[i, j] * .33, .012 if deserto[i, j] < .1 else 0, .14 * neve[i, j] if yy[i, j] > 130 else 0)
    if rng.random() > den or deserto[i, j] > .25: continue
    c = (int(x / 15), int(y / 11))
    if any((c[0] + a, c[1] + b) in postos for a in (0, 1, -1) for b in (0,)) or not livre(x, y - 6, 36, 13): continue
    if len(montes) and np.min(np.hypot(montes[:, 0] - x, (montes[:, 1] - y) * 1.5)) < 24: continue
    postos[c] = 1; tipo = "pinho" if y < 470 or (x < 600 and y > 1000) or rng.random() < .16 else "brejo" if pantano[i, j] > .2 else "ouro" if math.hypot(x - 1700, (y - 745) * 1.2) < 190 else "claro" if f < .15 else "folha"
    coisas.append((y, tipo, x, rng.uniform(19, 28)))
# caminhos embaixo das montanhas e das árvores
for q, tipo in curvas:
    comp = np.cumsum([0] + [math.dist(a, b) for a, b in zip(q, q[1:])])
    if tipo == "estrada": linha(q, (92, 68, 46, 130), 7.4); linha(q, (226, 202, 152, 255), 4.6)
    else:
        passo, cheio, c, l = (17, 10, (96, 66, 44, 235), 3) if tipo == "trilha" else (20, 9, (240, 244, 236, 190), 2.6)
        for s in np.arange(0, comp[-1], passo):
            t = [(np.interp(v, comp, [p[0] for p in q]), np.interp(v, comp, [p[1] for p in q])) for v in (s, min(s + cheio, comp[-1]))]; linha(t, c, l)
for y, tipo, x, h in sorted(coisas):
    if tipo == "m": base = np.array([150, 134, 116]) if y > 900 and x > 1600 else np.array([142, 140, 136]); montanha(x, y, h, base * rng.uniform(.93, 1.06))
    else: arvore(x, y, h, tipo)

# ── lugares ──
PAREDE, SOMBRA, TELHA, AZUL, PEDRA = (232, 216, 184), (176, 152, 118), (170, 78, 52), (74, 98, 128), (190, 186, 176)
def casa(x, y, s, telha=TELHA):
    pol([(x - s, y), (x - s, y - s * .8), (x + s * .3, y - s * .8), (x + s * .3, y)], (*PAREDE, 255)); pol([(x + s * .3, y), (x + s * .3, y - s * .8), (x + s, y - s), (x + s, y - s * .2)], (*SOMBRA, 255))
    pol([(x - s * 1.2, y - s * .75), (x - s * .35, y - s * 1.65), (x + s * .6, y - s * 1.8), (x + s * .3, y - s * .75)], (*telha, 255)); pol([(x + s * .3, y - s * .75), (x + s * .6, y - s * 1.8), (x + s * 1.15, y - s)], (*[int(c * .7) for c in telha], 255))
    linha([(x - s * 1.2, y - s * .75), (x - s * .35, y - s * 1.65), (x + s * .6, y - s * 1.8), (x + s * 1.15, y - s), (x + s, y - s * .2), (x + s * .3, y), (x - s, y), (x - s, y - s * .75)], (*TINTA, 230), 1.1); linha([(x - s * 1.2, y - s * .75), (x + s * .3, y - s * .75), (x + s * .3, y)], (*TINTA, 150), .9)
def torre(x, y, l, h, teto=None, cor=PEDRA):
    pol([(x - l, y), (x - l, y - h), (x + l * .2, y - h), (x + l * .2, y)], (*cor, 255)); pol([(x + l * .2, y), (x + l * .2, y - h), (x + l, y - h), (x + l, y)], (*[int(c * .74) for c in cor], 255)); linha([(x - l, y), (x - l, y - h), (x + l, y - h), (x + l, y), (x - l, y)], (*TINTA, 235), 1.2)
    if teto: pol([(x - l * 1.35, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h)], (*teto, 255)); pol([(x + l * .2, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h)], (*[int(c * .7) for c in teto], 255)); linha([(x - l * 1.35, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h), (x - l * 1.35, y - h)], (*TINTA, 235), 1.2)
    else:
        for k in (-.8, 0, .8): pol([(x + l * k - l * .24, y - h - l * .42), (x + l * k + l * .24, y - h - l * .42), (x + l * k + l * .24, y - h + 1), (x + l * k - l * .24, y - h + 1)], (*cor, 255))
    eli(x - l * .25, y - h * .62, l * .16, l * .3, (*TINTA, 230))
def boca(x, y, s, pedra=(132, 126, 120)):
    pol([(x - s * 1.5, y), (x - s * 1.15, y - s * 1.1), (x - s * .3, y - s * 1.75), (x + s * .7, y - s * 1.45), (x + s * 1.5, y)], (*pedra, 255)); linha([(x - s * 1.5, y), (x - s * 1.15, y - s * 1.1), (x - s * .3, y - s * 1.75), (x + s * .7, y - s * 1.45), (x + s * 1.5, y)], (*TINTA, 240), 1.6); d.pieslice([(x - s * .7) * E2, (y - s * 1.05) * E2, (x + s * .7) * E2, (y + s * 1.05) * E2], 180, 360, fill=(28, 22, 20, 255))
def coluna(x, y, h, quebrada=False):
    l = h * .13; topo = y - h * (rng.uniform(.4, .75) if quebrada else 1); pol([(x - l, y), (x - l, topo), (x + l, topo + (3 if quebrada else 0)), (x + l, y)], (214, 208, 192, 255)); pol([(x + l * .2, y), (x + l * .2, topo + 1), (x + l, topo + (3 if quebrada else 0)), (x + l, y)], (160, 152, 138, 255)); linha([(x - l, y), (x - l, topo), (x + l, topo + (3 if quebrada else 0)), (x + l, y), (x - l, y)], (*TINTA, 220), 1)
def barco(x, y, s):
    pol([(x - s, y - s * .3), (x + s, y - s * .3), (x + s * .65, y + s * .2), (x - s * .65, y + s * .2)], (118, 80, 52, 255)); linha([(x, y - s * .3), (x, y - s * 1.8)], (*TINTA, 255), 1.2); pol([(x + 1, y - s * 1.7), (x + s * .95, y - s * .55), (x + 1, y - s * .5)], (240, 232, 212, 255)); pol([(x - 1, y - s * 1.45), (x - s * .7, y - s * .55), (x - 1, y - s * .5)], (222, 210, 184, 255)); linha([(x - s, y - s * .3), (x + s, y - s * .3), (x + s * .65, y + s * .2), (x - s * .65, y + s * .2), (x - s, y - s * .3)], (*TINTA, 230), 1.1)
def tenda(x, y, s, c):
    pol([(x - s, y), (x - s * .1, y - s * 1.25), (x + s * .25, y)], (*c, 255)); pol([(x + s * .25, y), (x - s * .1, y - s * 1.25), (x + s, y - s * .15)], (*[int(k * .72) for k in c], 255)); linha([(x - s, y), (x - s * .1, y - s * 1.25), (x + s, y - s * .15), (x + s * .25, y), (x - s, y)], (*TINTA, 230), 1.1)
def desenhar(l):
    x, y, t, i = l["x"], l["y"], l["tipo"], l["id"]
    if t in ("vila", "cidade", "porto"):
        pontos = [(-19, -6), (2, -13), (21, -5), (-9, 6), (13, 9)] if t != "cidade" else [(-34, -12), (-14, -22), (8, -25), (30, -14), (-40, 5), (-21, 0), (22, 3), (41, 5), (-28, 18), (-6, 14), (15, 20), (34, 20)]
        for a, b in sorted(pontos, key=lambda p: p[1]):
            if t == "cidade" and (a, b) == (-21, 0): torre(x, y + 2, 7, 32, AZUL)
            casa(x + a, y + b, 7.6, TELHA if (a + b) % 3 else (150, 96, 58))
        if t == "porto": s = -1 if x < 1000 else 1; barco(x + s * 72, y + 18, 13); barco(x + s * 98, y - 14, 10)
    elif t == "castelo": torre(x - 23, y - 4, 7, 27, AZUL); torre(x + 23, y - 4, 7, 27, AZUL); torre(x, y - 8, 10, 40, AZUL); pol([(x - 23, y + 6), (x - 23, y - 14), (x + 23, y - 14), (x + 23, y + 6)], (*PEDRA, 255)); linha([(x - 23, y + 6), (x - 23, y - 14), (x + 23, y - 14), (x + 23, y + 6), (x - 23, y + 6)], (*TINTA, 235), 1.3); torre(x - 25, y + 8, 6, 24); torre(x + 25, y + 8, 6, 24); d.pieslice([(x - 6) * E2, (y - 7) * E2, (x + 6) * E2, (y + 19) * E2], 180, 360, fill=(40, 30, 24, 255))
    elif t == "torre": torre(x, y + 6, 9, 40, (150, 70, 60) if "farol" in i else AZUL, (226, 226, 222) if "branca" in i or "farol" in i else PEDRA)
    elif t in ("caverna", "mina"):
        boca(x, y + 9, 17, (170, 186, 198) if "geada" in i else (210, 204, 192) if "sal" in i else (128, 122, 116))
        if t == "mina": linha([(x - 12, y + 9), (x - 11, y - 9), (x + 11, y - 9), (x + 12, y + 9)], (120, 80, 48, 255), 3.4); linha([(x - 4, y + 9), (x - 9, y + 19)], (*TINTA, 220), 1.3); linha([(x + 4, y + 9), (x + 1, y + 19)], (*TINTA, 220), 1.3)
    elif t == "ruina" and "tumba" in i: pol([(x - 32, y + 10), (x - 4, y - 27), (x + 6, y + 10)], (226, 198, 136, 255)); pol([(x + 6, y + 10), (x - 4, y - 27), (x + 32, y + 4)], (176, 142, 88, 255)); linha([(x - 32, y + 10), (x - 4, y - 27), (x + 32, y + 4), (x + 6, y + 10), (x - 32, y + 10)], (*TINTA, 235), 1.4); linha([(x - 4, y - 27), (x + 6, y + 10)], (*TINTA, 180), 1.1)
    elif t == "ruina":
        for k, (a, b) in enumerate([(-24, -4), (-11, -12), (6, -13), (22, -5), (-17, 8), (2, 11), (19, 8)]): coluna(x + a, y + b, 25, k % 2 == 1)
    elif t == "templo":
        for a in (-18, -6, 6, 18): coluna(x + a, y + 8, 22)
        pol([(x - 26, y - 14), (x, y - 29), (x + 26, y - 14)], (218, 210, 190, 255)); linha([(x - 26, y - 14), (x, y - 29), (x + 26, y - 14), (x - 26, y - 14)], (*TINTA, 235), 1.4)
    elif t == "cemiterio":
        for a, b in [(-22, -4), (-8, -9), (8, -7), (22, -3), (-15, 9), (2, 8), (17, 11)]: d.rounded_rectangle([(x + a - 4.6) * E2, (y + b - 13) * E2, (x + a + 4.6) * E2, (y + b) * E2], radius=int(4 * E2), fill=(178, 176, 168, 255), outline=(*TINTA, 235), width=int(1.1 * E2))
    elif t == "ponte": d.arc([(x - 27) * E2, (y - 13) * E2, (x + 27) * E2, (y + 25) * E2], 190, 350, fill=(*TINTA, 240), width=int(10 * E2)); d.arc([(x - 26) * E2, (y - 12) * E2, (x + 26) * E2, (y + 24) * E2], 190, 350, fill=(196, 188, 172, 255), width=int(7 * E2))
    elif t == "pantano":
        if "cabana" in i:
            for a in (-9, 0, 9): linha([(x + a, y - 4), (x + a, y + 12)], (*TINTA, 255), 2)
            casa(x, y - 4, 11, (96, 84, 62))
        else:
            for a, b, r in [(-18, 2, 15), (13, -6, 13), (8, 11, 17)]: eli(x + a, y + b, r, r * .42, (74, 100, 88, 255), (*TINTA, 150), 1)
            for a, b in [(-26, 3), (-22, 1), (20, -7), (24, -5), (25, 12), (-2, 13)]: linha([(x + a, y + b), (x + a + rng.uniform(-2, 2), y + b - 12)], (62, 74, 40, 255), 1.5)
    elif t == "deserto" and "acampamento" in i: tenda(x - 19, y, 13, (214, 120, 66)); tenda(x + 15, y - 6, 13, (226, 196, 120)); tenda(x + 1, y + 13, 14, (92, 128, 142))
    elif t == "deserto":
        for a, b in [(-20, -7), (12, -9), (-6, 5), (24, 7)]: d.arc([(x + a - 21) * E2, (y + b - 9) * E2, (x + a + 21) * E2, (y + b + 14) * E2], 195, 340, fill=(150, 112, 62, 255), width=int(2 * E2))
    elif t == "ilha":
        if "caveira" in i: eli(x, y - 9, 16, 15, (230, 222, 204, 255), (*TINTA, 240), 1.5); pol([(x - 8, y + 2), (x + 8, y + 2), (x + 7, y + 12), (x - 7, y + 12)], (230, 222, 204, 255)); eli(x - 6, y - 8, 4, 5, (*TINTA, 255)); eli(x + 6, y - 8, 4, 5, (*TINTA, 255)); linha([(x - 7, y + 12), (x + 7, y + 12)], (*TINTA, 230), 1.4)
        else: torre(x, y + 6, 8, 30, (96, 84, 128))
    elif t == "floresta":
        for a, b in sorted([(-24, -4), (-9, -10), (9, -10), (24, -3), (-16, 8), (0, 6), (17, 9)], key=lambda p: p[1]): arvore(x + a, y + b, 33, "ouro" if "dourado" in i else "folha")
    elif t == "montanha":
        for a, b, h in [(-20, 0, 40), (18, 2, 44), (0, 12, 34)]: montanha(x + a, y + b, h, np.array([150, 128, 118]) if "dragao" in i else np.array([142, 140, 136]))
        if "dragao" in i:
            for k in range(6): eli(x + 18 + k * 7, y - 46 - k * 8, 6 + k * 2.2, 5 + k * 1.6, (90, 82, 82, 130 - k * 16))
    elif t == "estrada":
        if "encruzilhada" in i: linha([(x - 7, y + 9), (x - 7, y - 22), (x + 9, y - 22), (x + 9, y - 12)], (86, 58, 38, 255), 3)
        else:
            for a, b, s in [(-15, -4, 9), (12, -7, 11), (-2, 8, 8)]: pol([(x + a - s, y + b), (x + a - s * .7, y + b - s), (x + a + s * .6, y + b - s * 1.1), (x + a + s, y + b)], (184, 178, 166, 255)); linha([(x + a - s, y + b), (x + a - s * .7, y + b - s), (x + a + s * .6, y + b - s * 1.1), (x + a + s, y + b), (x + a - s, y + b)], (*TINTA, 220), 1.2)
for l in sorted(mundo["lugares"], key=lambda l: l["y"]): desenhar(l)
# barcos e rosa dos ventos
for x, y, s in [(2560, 700, 16), (2520, 1530, 15), (1330, 1860, 14), (60, 1180, 13)]: barco(x, y, s)
rx, ry, rr = 2850, 1220, 66
eli(rx, ry, rr * .74, rr * .74, None, (236, 222, 184, 210), 2)
for k in range(8):
    a = k * math.pi / 4; r = rr if k % 2 == 0 else rr * .55
    for s, c in ((-1, (238, 226, 192, 255)), (1, (120, 84, 56, 255))): b = a + s * math.pi / 9; pol([(rx, ry), (rx + math.sin(b) * r * .26, ry - math.cos(b) * r * .26), (rx + math.sin(a) * r, ry - math.cos(a) * r)], c)
img = img.resize((W, H), Image.LANCZOS)
# papel: grão, manchas e borda escurecida
a = np.asarray(img, np.float32); gr = np.random.default_rng(5).normal(0, 1, (H, W)).astype(np.float32); gr = nd.gaussian_filter(gr, .8) * 3.4 + n3 * 2.2
v = np.clip(np.minimum.reduce([xx, yy, W - xx, H - yy]) / 130, 0, 1); a = (a * np.array([1.0, .975, .92]) + gr[..., None]) * (.70 + .30 * v[..., None] ** .7)
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2, 60, 2)).save(sys.argv[2], quality=82, method=6)
lin = lambda a: "[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in a) + "\n ]"
open(sys.argv[1], "w", encoding="utf8", newline="\n").write("{\n" + ",\n".join(f' "{k}": ' + (lin(v) if isinstance(v, list) else json.dumps(v, ensure_ascii=False)) for k, v in mundo.items()) + "\n}\n")
