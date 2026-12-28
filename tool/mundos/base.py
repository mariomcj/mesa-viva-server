"""Base dos mapas do mundo: ruído, tela, traços, rotas e os símbolos dos lugares. Tudo por código, sem IA e sem imagem de fora."""
import math, re, unicodedata
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

W, H, E2 = 3000, 2000, 2
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
POVOADO = ("vila", "cidade", "porto")

def ruido(escala, oitavas=5, semente=0):
    r = np.random.default_rng(semente); s = np.zeros((H, W), np.float32); amp, total = 1.0, 0
    for o in range(oitavas):
        e = max(2, escala / 2 ** o); g = r.random((int(H / e) + 5, int(W / e) + 5)).astype(np.float32)
        z = nd.zoom(g, (e, e), order=1 if e < 6 else 3, mode="nearest", grid_mode=False) if e < 6 else nd.map_coordinates(g, [yy / e + 1, xx / e + 1], order=1 if e < 24 else 3, mode="reflect")
        s += amp * z[:H, :W]; total += amp; amp *= .5
    s /= total; return (s - s.mean()) / s.std()
def mancha(x, y, rx, ry=None, forca=1.0): return forca * np.exp(-(((xx - x) / rx) ** 2 + ((yy - y) / (ry or rx)) ** 2))
def slug(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).strip("-")
def mistura(cor, c, m): return cor * (1 - m[..., None]) + np.array(c, np.float32) * m[..., None]
def suave(p, passos=14):
    q = [p[0]] + list(p) + [p[-1]]; s = []
    for i in range(1, len(q) - 2):
        a, b, c, e = (np.array(q[j], float) for j in (i - 1, i, i + 1, i + 2))
        for k in range(passos): t = k / passos; s.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - 3 * c + e - a) * t ** 3)))
    return s + [tuple(p[-1])]
def tremer(rng, p, a, passo=26):
    s = [p[0]]
    for (x1, y1), (x2, y2) in zip(p, p[1:]):
        n = max(1, int(math.hypot(x2 - x1, y2 - y1) / passo))
        s += [(x1 + (x2 - x1) * k / n + (rng.normal() * a if k < n else 0), y1 + (y2 - y1) * k / n + (rng.normal() * a if k < n else 0)) for k in range(1, n + 1)]
    return suave(s, 5)
def mascara(tracos=(), circulos=(), poligonos=()):
    im = Image.new("L", (W, H)); d = ImageDraw.Draw(im)
    for p in poligonos: d.polygon([tuple(q) for q in p], fill=255)
    for p, l in tracos: d.line([tuple(q) for q in p], fill=255, width=int(l), joint="curve")
    for x, y, r in circulos: d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return np.asarray(im) > 0

# ── rotas ──
def rotas(lugares, custo_terra, agua, costa_px, alcance=1000, folga=1.6, extras=(), sem=(), avulsos=()):
    """Liga os lugares: por terra onde dá, de barco entre a costa e as ilhas. [(de, para, tipo, pontos)], tudo ligado.
    `costa_px`: distância até a água de cada lugar; `extras`: ligações obrigatórias; `sem`: proibidas; `avulsos`: lugares ligados à mão."""
    G = 12; gh, gw = H // G, W // G
    rd = lambda m: m[:gh * G, :gw * G].reshape(gh, G, gw, G).mean((1, 3))
    ag = rd(agua.astype(np.float32)); ct = rd(custo_terra.astype(np.float32)); raso = nd.distance_transform_edt(ag > .5)
    perto = np.zeros((gh, gw), np.float32); gy, gx = np.mgrid[0:gh, 0:gw]
    for l in lugares: perto += 5 * np.exp(-(((gx - l["x"] / G) ** 2 + (gy - l["y"] / G) ** 2) / 3.2 ** 2))
    def grafo(c):
        idx = np.arange(gh * gw).reshape(gh, gw); i, j, v = [], [], []
        for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
            a = idx[:gh - dy, max(0, -dx):gw - max(0, dx)]; b = idx[dy:, max(0, dx):gw - max(0, -dx) or None]
            w = (c.ravel()[a.ravel()] + c.ravel()[b.ravel()]) / 2 * math.hypot(dx, dy); i.append(a.ravel()); j.append(b.ravel()); v.append(w)
        i, j, v = map(np.concatenate, (i, j, v)); return coo_matrix((v, (i, j)), shape=(gh * gw, gh * gw)).tocsr()
    no = [int(min(gh - 1, l["y"] // G) * gw + min(gw - 1, l["x"] // G)) for l in lugares]; n = len(lugares)
    bruto_t = np.where(ag > .5, 90, ct); bruto_m = np.where(ag > .5, 1 + 3 * np.exp(-raso / 2.2), 120)
    ct_ = grafo(bruto_t + perto); cm_ = grafo(bruto_m + perto * .3)
    dt, pt = dijkstra(ct_, directed=False, indices=no, return_predecessors=True); dm, pm = dijkstra(cm_, directed=False, indices=no, return_predecessors=True)
    def caminho(pred, a, b):
        r = [no[b]]
        while r[-1] != no[a]: r.append(int(pred[a][r[-1]]))
        return [(k % gw * G + G / 2, k // gw * G + G / 2) for k in r[::-1]]
    def traco(p, a, b):
        x = nd.gaussian_filter1d(np.array(p), 2.2, axis=0, mode="nearest"); k = max(2, len(x) // 6); s = [tuple(x[int(i)]) for i in np.linspace(0, len(x) - 1, k + 1)]
        s[0], s[-1] = (lugares[a]["x"], lugares[a]["y"]), (lugares[b]["x"], lugares[b]["y"]); return suave(s, 10)
    molhado = lambda p: sum(ag[int(min(gh - 1, y // G)), int(min(gw - 1, x // G))] > .5 for x, y in p[2:-2])
    comp = lambda p: float(np.sum(np.hypot(*np.diff(np.array(p), axis=0).T)))
    pares = []; cid = {l["id"]: i for i, l in enumerate(lugares)}; fora = {cid[i] for i in avulsos}
    obrig = {tuple(sorted((cid[a], cid[b]))) for a, b in extras}; proib = {tuple(sorted((cid[a], cid[b]))) for a, b in sem}
    for a in range(n):
        for b in range(a + 1, n):
            reta = math.hypot(lugares[a]["x"] - lugares[b]["x"], lugares[a]["y"] - lugares[b]["y"])
            if (a, b) in proib or (a in fora or b in fora) and (a, b) not in obrig or reta > alcance and (a, b) not in obrig: continue
            p = caminho(pt, a, b); L = comp(p)
            if molhado(p) <= 1 and L < 2.3 * reta + 60: pares.append((L, a, b, "terra", p)); continue
            if costa_px[a] < 95 and costa_px[b] < 95:
                q = caminho(pm, a, b); seco = len(q) - 1 - sum(ag[int(y // G), int(x // G)] > .5 for x, y in q)
                if seco <= 14: pares.append((comp(q) * 1.25, a, b, "barco", q))
    pares.sort(key=lambda t: (tuple(t[1:3]) not in obrig, t[0])); g = [dict() for _ in range(n)]; saida = []
    def dist(a, b, lim):
        d = {a: 0}; fila = [a]
        while fila:
            u = min(fila, key=d.get); fila.remove(u)
            if u == b: return d[u]
            for v, w in g[u].items():
                if d[u] + w < min(d.get(v, 1e9), lim): d[v] = d[u] + w; fila.append(v) if v not in fila else None
        return 1e9
    for L, a, b, modo, p in pares:
        if (a, b) not in obrig and dist(a, b, L * folga) <= L * folga: continue
        g[a][b] = g[b][a] = L; A, B = lugares[a], lugares[b]; largo = all(l["tipo"] in (*POVOADO, "castelo", "ponte", "estrada") and l["nivel"] <= 6 for l in (A, B))
        saida.append((a, b, "barco" if modo == "barco" else "estrada" if largo else "trilha", traco(p, a, b)))
    visto, fila = {0}, [0]
    while fila:
        for v in g[fila.pop()]:
            if v not in visto: visto.add(v); fila.append(v)
    solto = [lugares[i]["id"] for i in range(n) if i not in visto and i not in fora]
    if solto: print("  SOLTOS:", solto)
    return saida

# ── tela e símbolos ──
class Tela:
    TELHA, AZUL, PEDRA, PAREDE, SOMBRA = (170, 78, 52), (74, 98, 128), (190, 186, 176), (232, 216, 184), (176, 152, 118)
    def __init__(self, fundo, rng, tinta=(58, 44, 34)):
        self.img = Image.fromarray(np.clip(fundo, 0, 255).astype(np.uint8)).resize((W * E2, H * E2), Image.BICUBIC); self.rng = rng; self.tinta = tinta; self.novo()
    def novo(self): self.d = ImageDraw.Draw(self.img, "RGBA")
    def linha(self, p, cor, larg): self.d.line([(x * E2, y * E2) for x, y in p], fill=cor, width=max(1, int(larg * E2)), joint="curve")
    def pol(self, p, cor, borda=0, a=230):
        self.d.polygon([(x * E2, y * E2) for x, y in p], fill=cor if len(cor) > 3 else (*cor, 255))
        if borda: self.linha([*p, p[0]], (*self.tinta, a), borda)
    def eli(self, x, y, rx, ry, cor, borda=None, lb=1): self.d.ellipse([(x - rx) * E2, (y - ry) * E2, (x + rx) * E2, (y + ry) * E2], fill=cor, outline=borda, width=max(1, int(lb * E2)))
    def fatia(self, x, y, rx, ry, a, b, cor): self.d.pieslice([(x - rx) * E2, (y - ry) * E2, (x + rx) * E2, (y + ry) * E2], a, b, fill=cor)
    def arco(self, x, y, rx, ry, a, b, cor, l): self.d.arc([(x - rx) * E2, (y - ry) * E2, (x + rx) * E2, (y + ry) * E2], a, b, fill=cor, width=max(1, int(l * E2)))
    def ret(self, x1, y1, x2, y2, cor, borda=1.1): self.pol([(x1, y1), (x2, y1), (x2, y2), (x1, y2)], cor, borda)
    @staticmethod
    def esc(c, f): return tuple(int(max(0, min(255, k * f))) for k in c)
    def tracejado(self, q, passo, cheio, cor, l):
        c = np.cumsum([0] + [math.dist(a, b) for a, b in zip(q, q[1:])]); X, Y = [p[0] for p in q], [p[1] for p in q]
        for s in np.arange(0, c[-1], passo): self.linha([(np.interp(v, c, X), np.interp(v, c, Y)) for v in np.linspace(s, min(s + cheio, c[-1]), 3)], cor, l)

    def montanha(self, x, y, h, tom, neve=0, forma="pico"):
        r, T, esc = self.rng, self.tinta, self.esc
        if forma == "mesa":                                                    # chapada do deserto
            l = h * r.uniform(.6, 1.0); t = l * r.uniform(.62, .8); topo = y - h * .8
            self.pol([(x - l, y), (x - t, topo + h * .3), (x - t * .96, topo), (x + t * .2, topo), (x + t * .3, y)], esc(tom, 1.1)); self.pol([(x + t * .3, y), (x + t * .2, topo), (x + t, topo + h * .05), (x + t, topo + h * .35), (x + l, y)], esc(tom, .74))
            for k in (.22, .45): self.linha([(x - t * (1 + k * .12), topo + h * k), (x + t * (1 + k * .1), topo + h * (k + .04))], (*esc(tom, .6), 150), 1.4)
            self.linha([(x - l, y), (x - t, topo + h * .3), (x - t * .96, topo), (x + t, topo + h * .05), (x + t, topo + h * .35), (x + l, y)], (*T, 225), 1.6); return
        if forma == "morro":                                                   # morro redondo
            l = h * r.uniform(.95, 1.25); s = [(x + l * math.cos(a), y - h * .72 * math.sin(a) ** .8) for a in np.linspace(math.pi, 0, 16)]
            self.pol(s, esc(tom, 1.05)); self.pol([p for p in s if p[0] > x + l * .15] + [(x + l * .3, y)], esc(tom, .8)); self.linha(s, (*T, 190), 1.4); return
        l = h * r.uniform(.62, .8); px = x + r.uniform(-.1, .1) * l; topo = (px, y - h); j = lambda p: [(a + r.normal() * h * .03, b + r.normal() * h * .025) for a, b in p]
        e = j([(x - l, y), (x - l * .62, y - h * .34), (x - l * .36, y - h * .56)]) + [topo]; dr = [topo] + j([(x + l * .3, y - h * .66), (x + l * .55, y - h * .33), (x + l, y)])
        cr = [topo, (px + l * .1, y - h * .7), (px - l * .06, y - h * .45), (px + l * .14, y - h * .2), (px + l * .02, y)]
        self.pol(e + cr[1:], esc(tom, 1.13)); self.pol(cr[::-1] + dr[1:], esc(tom, .72)); q = neve
        if q:
            a = y - h * (1 - q); m = lambda s: x + (px - x) * (1 - q) + s
            self.pol([topo, (m(-l * q * .82), a), (m(-l * q * .4), a - h * .06), (m(-l * q * .12), a + h * .05), (m(l * .04), a - h * .03)], (246, 247, 246)); self.pol([topo, (m(l * .04), a - h * .03), (m(l * q * .34), a + h * .05), (m(l * q * .8), a - h * .02)], (196, 208, 218))
        for k in range(3): s = r.uniform(.2, .75); self.linha([(px + l * s * .5, y - h * (1 - s) * .8), (px + l * s * .72, y - h * (1 - s) * .8 + h * .17)], (*T, 70), .9)
        self.linha(e, (*T, 215), 1.5); self.linha(dr, (*T, 235), 1.9)
    ARV = {"folha": (92, 122, 66), "ouro": (208, 164, 62), "brejo": (84, 92, 62), "claro": (118, 140, 78), "selva": (58, 112, 58), "cereja": (232, 168, 186), "oliva": (134, 146, 96), "escura": (56, 72, 58), "rubra": (178, 88, 52), "roxa": (112, 92, 132)}
    def arvore(self, x, y, h, tipo, frio=0):
        r, T = self.rng, self.tinta; v = r.uniform(.87, 1.15); esc = self.esc
        if tipo in ("pinho", "pinho-escuro"):
            c = (66, 92, 68) if tipo == "pinho" else (44, 60, 52); c = c if frio < .4 else (108, 128, 122); self.eli(x + h * .1, y, h * .36, h * .1, (30, 34, 24, 70))
            for k in range(3): b = y - h * .1 - h * .27 * k; l = h * (.36 - .085 * k); self.pol([(x - l, b), (x, b - h * .43), (x + l, b)], esc(c, v)); self.pol([(x + l * .1, b), (x, b - h * .43), (x + l, b)], esc(c, v * .72))
        elif tipo == "palmeira":
            self.linha([(x, y), (x + h * .08, y - h * .45), (x + h * .2, y - h * .85)], (124, 92, 60, 255), h * .08)
            for a in (-2.9, -2.3, -1.6, -.9, -.25, .3): self.linha([(x + h * .2, y - h * .85), (x + h * .2 + math.cos(a) * h * .3, y - h * .85 + math.sin(a) * h * .28), (x + h * .2 + math.cos(a) * h * .52, y - h * .8 + math.sin(a) * h * .16 + h * .1)], (*esc((78, 128, 62), v), 255), h * .11)
        elif tipo == "cacto":
            c = (*esc((92, 124, 76), v), 255); self.linha([(x, y), (x, y - h * .8)], c, h * .16); self.linha([(x, y - h * .3), (x - h * .25, y - h * .33), (x - h * .25, y - h * .6)], c, h * .11); self.linha([(x, y - h * .42), (x + h * .24, y - h * .45), (x + h * .24, y - h * .7)], c, h * .11)
        elif tipo == "seca":
            c = (*esc((92, 76, 62), v), 255); self.linha([(x, y), (x, y - h * .8)], c, h * .08)
            for a, b, s in ((.35, -.3, .3), (.5, .3, .28), (.65, -.2, .25)): self.linha([(x, y - h * a), (x + h * b, y - h * (a + s))], c, h * .05)
        elif tipo == "cipreste": self.eli(x, y - h * .5, h * .15, h * .52, (*esc((62, 92, 62), v), 255), (*T, 120), .7); self.eli(x - h * .04, y - h * .55, h * .07, h * .38, (*esc((82, 116, 76), v), 255))
        elif tipo == "bambu":
            for a in (-.16, 0, .15): self.linha([(x + h * a, y), (x + h * a * 1.6, y - h)], (*esc((122, 152, 80), v), 255), h * .05); self.eli(x + h * a * 1.7, y - h * .85, h * .14, h * .07, (*esc((104, 140, 70), v), 220))
        else:
            c = self.ARV[tipo]; R = h * .37; k = lambda f: (*esc(c, v * f), 255)
            self.eli(x + h * .1, y, R, h * .11, (30, 34, 24, 75)); self.linha([(x, y), (x, y - h * .35)], (*T, 255), h * .09); self.eli(x, y - h * .58, R, R * 1.02, k(.7), (*T, 130), .8); self.eli(x - R * .18, y - h * .64, R * .74, R * .76, k(1)); self.eli(x - R * .3, y - h * .74, R * .36, R * .34, k(1.22))
    def casa(self, x, y, s, telha=TELHA, parede=PAREDE):
        e = self.esc; self.pol([(x - s, y), (x - s, y - s * .8), (x + s * .3, y - s * .8), (x + s * .3, y)], parede); self.pol([(x + s * .3, y), (x + s * .3, y - s * .8), (x + s, y - s), (x + s, y - s * .2)], e(parede, .76))
        self.pol([(x - s * 1.2, y - s * .75), (x - s * .35, y - s * 1.65), (x + s * .6, y - s * 1.8), (x + s * .3, y - s * .75)], telha); self.pol([(x + s * .3, y - s * .75), (x + s * .6, y - s * 1.8), (x + s * 1.15, y - s)], e(telha, .7))
        self.linha([(x - s * 1.2, y - s * .75), (x - s * .35, y - s * 1.65), (x + s * .6, y - s * 1.8), (x + s * 1.15, y - s), (x + s, y - s * .2), (x + s * .3, y), (x - s, y), (x - s, y - s * .75)], (*self.tinta, 230), 1.1); self.linha([(x - s * 1.2, y - s * .75), (x + s * .3, y - s * .75), (x + s * .3, y)], (*self.tinta, 150), .9)
    def torre(self, x, y, l, h, teto=None, cor=PEDRA):
        T, e = self.tinta, self.esc; self.pol([(x - l, y), (x - l, y - h), (x + l * .2, y - h), (x + l * .2, y)], cor); self.pol([(x + l * .2, y), (x + l * .2, y - h), (x + l, y - h), (x + l, y)], e(cor, .74)); self.linha([(x - l, y), (x - l, y - h), (x + l, y - h), (x + l, y), (x - l, y)], (*T, 235), 1.2)
        if teto: self.pol([(x - l * 1.35, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h)], teto); self.pol([(x + l * .2, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h)], e(teto, .7)); self.linha([(x - l * 1.35, y - h), (x, y - h - l * 2.6), (x + l * 1.35, y - h), (x - l * 1.35, y - h)], (*T, 235), 1.2)
        else:
            for k in (-.8, 0, .8): self.pol([(x + l * k - l * .24, y - h - l * .42), (x + l * k + l * .24, y - h - l * .42), (x + l * k + l * .24, y - h + 1), (x + l * k - l * .24, y - h + 1)], cor)
        self.eli(x - l * .25, y - h * .62, l * .16, l * .3, (*T, 230))
    def boca(self, x, y, s, pedra=(132, 126, 120)): self.pol([(x - s * 1.5, y), (x - s * 1.15, y - s * 1.1), (x - s * .3, y - s * 1.75), (x + s * .7, y - s * 1.45), (x + s * 1.5, y)], pedra, 1.6); self.fatia(x, y, s * .7, s * 1.05, 180, 360, (28, 22, 20, 255))
    def coluna(self, x, y, h, quebrada=False, cor=(214, 208, 192)):
        l = h * .13; t = y - h * (self.rng.uniform(.4, .75) if quebrada else 1); q = 3 if quebrada else 0; self.pol([(x - l, y), (x - l, t), (x + l, t + q), (x + l, y)], cor, 1); self.pol([(x + l * .2, y), (x + l * .2, t + 1), (x + l, t + q), (x + l, y)], self.esc(cor, .75))
    def barco(self, x, y, s, vela=(240, 232, 212)):
        self.pol([(x + 1, y - s * 1.7), (x + s * .95, y - s * .55), (x + 1, y - s * .5)], vela); self.pol([(x - 1, y - s * 1.45), (x - s * .7, y - s * .55), (x - 1, y - s * .5)], self.esc(vela, .9)); self.linha([(x, y - s * .3), (x, y - s * 1.8)], (*self.tinta, 255), 1.2); self.pol([(x - s, y - s * .3), (x + s, y - s * .3), (x + s * .65, y + s * .2), (x - s * .65, y + s * .2)], (118, 80, 52), 1.1)
    def navio(self, x, y, s, vela=(238, 230, 210), faixa=None):
        for a, h in ((-.55, 1.7), (.05, 2.2), (.6, 1.6)):
            self.linha([(x + s * a, y - s * .4), (x + s * a, y - s * h)], (*self.tinta, 255), 1.4)
            for k in (.95, .5): self.pol([(x + s * (a - .26), y - s * h * k), (x + s * (a + .26), y - s * h * k), (x + s * (a + .3), y - s * h * k + s * .5), (x + s * (a - .22), y - s * h * k + s * .5)], faixa if faixa and k > .9 else vela, 1)
        self.pol([(x - s * 1.15, y - s * .5), (x + s * 1.1, y - s * .42), (x + s * .85, y + s * .22), (x - s * .85, y + s * .22)], (112, 74, 48), 1.3)
    def drakkar(self, x, y, s):
        self.linha([(x, y), (x, y - s * 1.7)], (*self.tinta, 255), 1.5); self.pol([(x - s * .75, y - s * 1.6), (x + s * .75, y - s * 1.6), (x + s * .85, y - s * .45), (x - s * .65, y - s * .45)], (226, 214, 190), 1.1)
        for k in (-.45, .1, .62): self.pol([(x + s * (k - .12), y - s * 1.6), (x + s * (k + .1), y - s * 1.6), (x + s * (k + .18), y - s * .45), (x + s * (k - .04), y - s * .45)], (166, 58, 46))
        self.pol([(x - s * 1.35, y - s * .8), (x - s * .9, y - s * .1), (x + s * .9, y - s * .1), (x + s * 1.35, y - s * .8), (x + s * .8, y + s * .28), (x - s * .8, y + s * .28)], (112, 76, 48), 1.3)
    def tenda(self, x, y, s, c): self.pol([(x - s, y), (x - s * .1, y - s * 1.25), (x + s, y - s * .15), (x + s * .25, y)], c, 1.1); self.pol([(x + s * .25, y), (x - s * .1, y - s * 1.25), (x + s, y - s * .15)], self.esc(c, .72))
    def bloco(self, x, y, l, h, p=.45, cor=(182, 176, 168), jan=(74, 90, 110), linhas=True):
        """Prédio: frente e lado."""
        self.pol([(x - l, y), (x - l, y - h), (x + l * .4, y - h), (x + l * .4, y)], cor, 1.1); self.pol([(x + l * .4, y), (x + l * .4, y - h), (x + l, y - h - l * p * .6), (x + l, y - l * p * .6)], self.esc(cor, .68), 1.1); self.pol([(x - l, y - h), (x - l * .4, y - h - l * p * .6), (x + l, y - h - l * p * .6), (x + l * .4, y - h)], self.esc(cor, 1.14), 1)
        if linhas:
            for b in np.arange(y - h + 5, y - 5, 7):
                for a in np.arange(x - l + 3, x + l * .4 - 3, 5): self.ret(a, b, a + 2.6, b + 3.4, jan, 0)
    def fumaca(self, x, y, s, cor=(96, 90, 88), n=6, a=135):
        for k in range(n): self.eli(x + k * s * .8, y - k * s * .95, s * (.7 + k * .26), s * (.6 + k * .2), (*cor, max(18, a - k * 20)))
    def simbolo(self, tipo, x, y): return getattr(self, "i_" + tipo.replace("-", "_"))(x, y)

    # ── um símbolo por lugar: i_<nome>(x, y) ──
    def i_nada(s, x, y): pass
    def i_drakkar(s, x, y): s.i_aldeia_viking(x - 14, y - 12); s.drakkar(x + 26, y + 16, 13)
    def i_vila(s, x, y, telhas=((170, 78, 52), (150, 96, 58)), parede=PAREDE):
        for k, (a, b) in enumerate(sorted([(-19, -6), (2, -13), (21, -5), (-9, 6), (13, 9)], key=lambda p: p[1])): s.casa(x + a, y + b, 7.6, telhas[k % len(telhas)], parede)
    def i_cidade(s, x, y, telhas=((170, 78, 52), (170, 78, 52), (150, 96, 58)), teto=(74, 98, 128), parede=PAREDE):
        for k, (a, b) in enumerate(sorted([(-34, -12), (-14, -22), (8, -25), (30, -14), (-40, 5), (-21, 0), (22, 3), (41, 5), (-28, 18), (-6, 14), (15, 20), (34, 20)], key=lambda p: p[1])):
            if (a, b) == (-21, 0): s.torre(x, y + 2, 7, 32, teto)
            s.casa(x + a, y + b, 7.6, telhas[k % len(telhas)], parede)
    def i_porto(s, x, y): s.i_vila(x, y); s.linha([(x - 34, y + 20), (x + 34, y + 20)], (110, 78, 50, 255), 4); [s.linha([(x + a, y + 18), (x + a, y + 27)], (90, 62, 42, 255), 2.4) for a in (-28, -8, 12, 30)]
    def i_castelo(s, x, y, teto=AZUL, pedra=PEDRA):
        s.torre(x - 23, y - 4, 7, 27, teto, pedra); s.torre(x + 23, y - 4, 7, 27, teto, pedra); s.torre(x, y - 8, 10, 40, teto, pedra); s.ret(x - 23, y - 14, x + 23, y + 6, pedra, 1.3); s.torre(x - 25, y + 8, 6, 24, None, pedra); s.torre(x + 25, y + 8, 6, 24, None, pedra); s.fatia(x, y + 6, 6, 13, 180, 360, (40, 30, 24, 255))
    def i_castelo_negro(s, x, y): s.i_castelo(x, y, (58, 40, 46), (98, 92, 96))
    def i_castelo_rubro(s, x, y): s.i_castelo(x, y, (152, 52, 44))
    def i_castelo_dourado(s, x, y): s.i_castelo(x, y, (196, 150, 58), (218, 210, 194))
    def i_escola(s, x, y):
        for a, h in ((-44, 34), (44, 34), (-26, 48), (26, 48)): s.torre(x + a, y - 2, 8, h, s.AZUL)
        s.torre(x, y - 8, 11, 62, (92, 74, 118)); s.ret(x - 46, y - 18, x + 46, y + 10, s.PEDRA, 1.3); [s.fatia(x + a, y + 4, 4, 11, 180, 360, (236, 196, 96, 255)) for a in (-34, -20, 20, 34)]; s.fatia(x, y + 10, 8, 19, 180, 360, (40, 30, 24, 255))
    def i_torre(s, x, y): s.torre(x, y + 6, 9, 40, s.AZUL)
    def i_torre_rubra(s, x, y): s.torre(x, y + 8, 11, 46, (168, 64, 48))
    def i_torre_verde(s, x, y): s.torre(x, y + 8, 11, 46, (78, 120, 72))
    def i_torre_azul(s, x, y): s.torre(x, y + 8, 11, 46, (62, 112, 150))
    def i_torre_ouro(s, x, y): s.torre(x, y + 8, 11, 46, (206, 160, 62))
    def i_torre_branca(s, x, y): s.torre(x, y + 6, 9, 42, (120, 130, 150), (228, 228, 224))
    def i_torre_negra(s, x, y): s.torre(x, y + 8, 10, 58, (54, 40, 48), (92, 86, 92))
    def i_torre_caida(s, x, y): s.torre(x, y + 6, 10, 24); s.pol([(x + 12, y + 8), (x + 34, y - 2), (x + 38, y + 6), (x + 16, y + 14)], (170, 166, 156), 1.1)
    def i_farol(s, x, y): s.torre(x, y + 8, 8, 40, (150, 70, 60), (230, 230, 226)); s.ret(x - 8, y - 14, x + 8, y - 6, (170, 70, 58), 1); s.pol([(x + 6, y - 38), (x + 40, y - 50), (x + 40, y - 28)], (255, 236, 150, 90))
    def i_relogio(s, x, y): s.torre(x, y + 8, 11, 52, (92, 74, 118)); s.eli(x - 2, y - 32, 7, 7, (244, 236, 210, 255), (*s.tinta, 240), 1.2); s.linha([(x - 2, y - 32), (x - 2, y - 37)], (*s.tinta, 255), 1.1); s.linha([(x - 2, y - 32), (x + 2, y - 31)], (*s.tinta, 255), 1.1)
    def i_caverna(s, x, y): s.boca(x, y + 9, 17)
    def i_caverna_gelo(s, x, y): s.boca(x, y + 9, 17, (170, 186, 198))
    def i_mina(s, x, y): s.boca(x, y + 9, 17); s.linha([(x - 12, y + 9), (x - 11, y - 9), (x + 11, y - 9), (x + 12, y + 9)], (120, 80, 48, 255), 3.4); s.linha([(x - 4, y + 9), (x - 9, y + 19)], (*s.tinta, 220), 1.3); s.linha([(x + 4, y + 9), (x + 1, y + 19)], (*s.tinta, 220), 1.3)
    def i_ruina(s, x, y): [s.coluna(x + a, y + b, 25, k % 2 == 1) for k, (a, b) in enumerate([(-24, -4), (-11, -12), (6, -13), (22, -5), (-17, 8), (2, 11), (19, 8)])]
    def i_templo(s, x, y): s.ret(x - 28, y + 6, x + 28, y + 11, (206, 198, 180)); [s.coluna(x + a, y + 7, 21) for a in (-20, -7, 7, 20)]; s.pol([(x - 27, y - 14), (x, y - 29), (x + 27, y - 14)], (220, 212, 194), 1.4)
    def i_igreja(s, x, y): s.casa(x + 9, y + 8, 15, (112, 92, 84), (214, 206, 192)); s.torre(x - 14, y + 8, 7, 30, (112, 92, 84), (214, 206, 192)); s.linha([(x - 14, y - 40), (x - 14, y - 53)], (*s.tinta, 255), 1.8); s.linha([(x - 18, y - 48), (x - 10, y - 48)], (*s.tinta, 255), 1.8)
    def i_cemiterio(s, x, y): [s.d.rounded_rectangle([(x + a - 4.6) * E2, (y + b - 13) * E2, (x + a + 4.6) * E2, (y + b) * E2], radius=int(4 * E2), fill=(178, 176, 168, 255), outline=(*s.tinta, 235), width=int(1.1 * E2)) for a, b in [(-22, -4), (-8, -9), (8, -7), (22, -3), (-15, 9), (2, 8), (17, 11)]]
    def i_ponte(s, x, y): s.arco(x, y + 6, 27, 19, 190, 350, (*s.tinta, 240), 10); s.arco(x, y + 6, 26, 18, 190, 350, (196, 188, 172, 255), 7)
    def i_ponte_caida(s, x, y): s.arco(x, y + 6, 27, 19, 190, 245, (*s.tinta, 240), 10); s.arco(x, y + 6, 26, 18, 190, 244, (196, 188, 172, 255), 7); s.arco(x, y + 6, 27, 19, 295, 350, (*s.tinta, 240), 10); s.arco(x, y + 6, 26, 18, 296, 350, (196, 188, 172, 255), 7)
    def i_ponte_suspensa(s, x, y):
        s.linha([(x - 48, y + 6), (x + 48, y + 6)], (*s.tinta, 255), 4)
        for a in (-24, 24): s.linha([(x + a, y + 14), (x + a, y - 30)], (168, 70, 56, 255), 4)
        s.linha([(x - 48, y + 2), (x - 24, y - 29), (x - 10, y - 6), (x, y - 1), (x + 10, y - 6), (x + 24, y - 29), (x + 48, y + 2)], (168, 70, 56, 255), 1.8)
    def i_pantano(s, x, y):
        for a, b, r in [(-18, 2, 15), (13, -6, 13), (8, 11, 17)]: s.eli(x + a, y + b, r, r * .42, (74, 100, 88, 255), (*s.tinta, 150), 1)
        for a, b in [(-26, 3), (-22, 1), (20, -7), (24, -5), (25, 12), (-2, 13)]: s.linha([(x + a, y + b), (x + a + s.rng.uniform(-2, 2), y + b - 12)], (62, 74, 40, 255), 1.5)
    def i_palafita(s, x, y): [s.linha([(x + a, y - 4), (x + a, y + 12)], (*s.tinta, 255), 2) for a in (-9, 0, 9)]; s.casa(x, y - 4, 11, (96, 84, 62))
    def i_cabana(s, x, y): s.casa(x, y + 6, 14, (110, 84, 56), (176, 146, 108)); s.fumaca(x + 6, y - 24, 3.4, (200, 196, 190), 5)
    def i_fazenda(s, x, y): s.casa(x - 12, y + 2, 13, (150, 58, 46), (190, 92, 70)); s.ret(x + 8, y - 20, x + 18, y + 2, (176, 172, 164)); s.fatia(x + 13, y - 20, 5, 6, 180, 360, (140, 136, 130, 255)); [s.linha([(x - 30 + k * 7, y + 18), (x - 24 + k * 7, y + 8)], (166, 146, 70, 255), 2) for k in range(9)]
    def i_moinho(s, x, y): s.torre(x, y + 8, 9, 28, (130, 80, 54), (222, 210, 186)); [s.linha([(x, y - 24), (x + math.cos(a) * 24, y - 24 + math.sin(a) * 24)], (*s.tinta, 255), 2.4) for a in (.5, 2.07, 3.64, 5.21)]
    def i_acampamento(s, x, y): s.tenda(x - 19, y, 13, (190, 120, 76)); s.tenda(x + 15, y - 6, 13, (212, 188, 130)); s.tenda(x + 1, y + 13, 14, (110, 128, 128))
    def i_tribo(s, x, y): [(s.pol([(x + a - 11, y + b), (x + a, y + b - 27), (x + a + 11, y + b)], (214, 184, 134), 1.2), s.linha([(x + a - 4, y + b - 32), (x + a + 3, y + b - 22)], (*s.tinta, 255), 1.3), s.pol([(x + a - 3, y + b), (x + a, y + b - 10), (x + a + 3, y + b)], (92, 58, 42))) for a, b in ((-17, 0), (15, -5), (2, 13))]
    def i_dunas(s, x, y): [s.arco(x + a, y + b + 2, 21, 11, 195, 340, (150, 112, 62, 255), 2) for a, b in [(-20, -7), (12, -9), (-6, 5), (24, 7)]]
    def i_oasis(s, x, y): s.eli(x, y + 8, 24, 9, (96, 156, 168, 255), (*s.tinta, 160), 1); [s.arvore(x + a, y + b, 34, "palmeira") for a, b in ((-20, 4), (14, 0), (26, 10))]
    def i_piramide(s, x, y): s.pol([(x - 32, y + 10), (x - 4, y - 27), (x + 32, y + 4), (x + 6, y + 10)], (226, 198, 136), 1.4); s.pol([(x + 6, y + 10), (x - 4, y - 27), (x + 32, y + 4)], (176, 142, 88), 1.1)
    def i_caveira(s, x, y): s.eli(x, y - 9, 16, 15, (230, 222, 204, 255), (*s.tinta, 240), 1.5); s.ret(x - 7, y + 2, x + 7, y + 12, (230, 222, 204)); [s.eli(x + a, y - 8, 4, 5, (*s.tinta, 255)) for a in (-6, 6)]; [s.linha([(x + a, y + 4), (x + a, y + 12)], (*s.tinta, 200), 1) for a in (-3, 1, 4)]
    def i_bosque(s, x, y, tipo="folha"): [s.arvore(x + a, y + b, 33, tipo) for a, b in sorted([(-24, -4), (-9, -10), (9, -10), (24, -3), (-16, 8), (0, 6), (17, 9)], key=lambda p: p[1])]
    def i_montanha(s, x, y, tom=(142, 140, 136), neve=.34): [s.montanha(x + a, y + b, h, tom, neve) for a, b, h in [(-20, 0, 40), (18, 2, 44), (0, 12, 34)]]
    def i_mesa(s, x, y): [s.montanha(x + a, y + b, h, (190, 116, 76), 0, "mesa") for a, b, h in [(-18, 0, 40), (20, 6, 34)]]
    def i_morro(s, x, y): [s.montanha(x + a, y + b, h, (138, 148, 98), 0, "morro") for a, b, h in [(-18, 0, 30), (17, 3, 34)]]
    def i_vulcao(s, x, y): s.montanha(x, y + 12, 62, (112, 88, 80)); s.pol([(x - 9, y - 42), (x + 8, y - 43), (x + 3, y - 22), (x - 1, y - 30), (x - 6, y - 14)], (226, 96, 40)); s.fumaca(x + 3, y - 54, 6)
    def i_pedras(s, x, y): [s.pol([(x + a - r, y + b), (x + a - r * .7, y + b - r), (x + a + r * .6, y + b - r * 1.1), (x + a + r, y + b)], (184, 178, 166), 1.2) for a, b, r in [(-15, -4, 9), (12, -7, 11), (-2, 8, 8)]]
    def i_forca(s, x, y): s.linha([(x - 7, y + 9), (x - 7, y - 22), (x + 9, y - 22), (x + 9, y - 12)], (86, 58, 38, 255), 3)
    def i_placa(s, x, y): s.linha([(x, y + 12), (x, y - 26)], (96, 66, 44, 255), 3.2); s.pol([(x, y - 25), (x + 21, y - 25), (x + 27, y - 20), (x + 21, y - 15), (x, y - 15)], (196, 160, 108), 1.1); s.pol([(x, y - 12), (x - 19, y - 12), (x - 25, y - 7), (x - 19, y - 2), (x, y - 2)], (182, 146, 96), 1.1)
    def i_runas(s, x, y):
        for a, b, h in [(-24, -2, 24), (-10, -11, 28), (8, -11, 27), (23, -3, 25), (-14, 9, 22), (12, 10, 23)]: s.pol([(x + a - 5, y + b), (x + a - 4, y + b - h * .85), (x + a, y + b - h), (x + a + 5, y + b - h * .8), (x + a + 5, y + b)], (166, 166, 162), 1.2); s.linha([(x + a - 1, y + b - h * .65), (x + a + 2, y + b - h * .5), (x + a - 1, y + b - h * .35)], (90, 150, 170, 230), 1.2)
    def i_espada(s, x, y): s.i_pedras(x, y + 8); s.linha([(x, y + 4), (x, y - 28)], (220, 226, 232, 255), 4); s.linha([(x - 9, y - 27), (x + 9, y - 27)], (196, 150, 58, 255), 3.2); s.linha([(x, y - 28), (x, y - 38)], (120, 80, 48, 255), 3)
    def i_arvore_gigante(s, x, y): s.arvore(x, y + 14, 92, "folha")
    def i_freixo(s, x, y): s.arvore(x, y + 14, 96, "claro")
    def i_poco(s, x, y): s.ret(x - 12, y - 4, x + 12, y + 9, (172, 168, 160)); s.eli(x, y - 4, 12, 5, (40, 52, 60, 255), (*s.tinta, 230), 1.2); [s.linha([(x + a, y - 4), (x + a, y - 24)], (104, 72, 48, 255), 2.4) for a in (-10, 10)]; s.pol([(x - 17, y - 22), (x, y - 35), (x + 17, y - 22)], (140, 78, 54), 1.2)
    def i_doce(s, x, y): s.casa(x, y + 8, 17, (226, 128, 150), (206, 152, 96)); [s.eli(x + a, y + b, 2.6, 2.6, c) for a, b, c in ((-12, -12, (250, 240, 230, 255)), (-4, -16, (130, 200, 170, 255)), (4, -13, (250, 220, 110, 255)))]; s.linha([(x - 22, y + 10), (x - 22, y - 8), (x - 17, y - 12)], (214, 60, 60, 255), 3)
    def i_vagas(s, x, y): s.arco(x, y, 26, 11, 200, 340, (220, 236, 236, 230), 2.4); s.arco(x - 6, y + 9, 20, 9, 200, 340, (220, 236, 236, 200), 2)
    def i_naufragio(s, x, y): s.pol([(x - 28, y - 2), (x + 18, y - 16), (x + 26, y - 2), (x + 4, y + 11), (x - 18, y + 12)], (104, 76, 54), 1.4); s.linha([(x - 2, y - 6), (x - 16, y - 36)], (*s.tinta, 255), 2.4); s.pol([(x - 14, y - 33), (x + 4, y - 24), (x - 6, y - 14)], (206, 198, 180, 210), 1); s.i_vagas(x, y + 10)
    def i_navio(s, x, y): s.navio(x, y + 6, 20)
    def i_navio_negro(s, x, y): s.navio(x, y + 6, 20, (62, 58, 64), (150, 44, 40))
    def i_redemoinho(s, x, y): [s.arco(x, y, r, r * .5, 40 + r * 9, 300 + r * 9, (222, 238, 238, 230), 2.2) for r in (30, 22, 14, 7)]
    def i_forte(s, x, y): s.ret(x - 28, y - 14, x + 28, y + 8, (200, 188, 164), 1.4); [s.torre(x + a, y + 9, 8, 24, None, (200, 188, 164)) for a in (-28, 28)]; s.fatia(x, y + 8, 6, 14, 180, 360, (40, 30, 24, 255)); s.linha([(x, y - 14), (x, y - 36)], (*s.tinta, 255), 1.6); s.pol([(x, y - 36), (x + 17, y - 31), (x, y - 26)], (170, 56, 48), 1)
    def i_salao(s, x, y):
        s.pol([(x - 30, y + 8), (x - 26, y - 8), (x + 26, y - 8), (x + 30, y + 8)], (150, 112, 76), 1.2); s.pol([(x - 34, y - 4), (x - 20, y - 28), (x + 20, y - 28), (x + 34, y - 4)], (112, 82, 56), 1.4); [s.linha([(x + a, y - 28), (x + a * 1.6, y - 4)], (*s.tinta, 110), 1) for a in (-14, -5, 5, 14)]; s.linha([(x - 20, y - 28), (x - 28, y - 38)], (*s.tinta, 255), 2.4); s.linha([(x + 20, y - 28), (x + 28, y - 38)], (*s.tinta, 255), 2.4); s.ret(x - 5, y - 4, x + 5, y + 8, (58, 40, 30))
    def i_aldeia_viking(s, x, y): s.i_vila(x, y + 8, ((104, 84, 60), (124, 116, 74)), (170, 134, 92)); s.pol([(x - 20, y - 12), (x - 10, y - 30), (x + 14, y - 30), (x + 24, y - 12)], (112, 82, 56), 1.3)
    def i_vila_grega(s, x, y): s.i_vila(x, y, ((196, 104, 70), (206, 122, 84)), (246, 242, 232))
    def i_cidade_grega(s, x, y): s.i_cidade(x, y + 6, ((196, 104, 70), (206, 122, 84)), (196, 104, 70), (246, 242, 232)); s.i_templo(x + 4, y - 22)
    def i_arena(s, x, y): s.eli(x, y, 30, 17, (206, 190, 158, 255), (*s.tinta, 235), 1.6); s.eli(x, y, 22, 11, (178, 158, 122, 255), (*s.tinta, 200), 1.2); s.eli(x, y + 1, 14, 6.5, (226, 206, 160, 255), (*s.tinta, 170), 1)
    def i_labirinto(s, x, y, cor=(96, 124, 72)):
        for r in (27, 19, 11): s.d.rectangle([(x - r) * E2, (y - r * .75) * E2, (x + r) * E2, (y + r * .75) * E2], outline=(*s.tinta, 255), width=int(5 * E2)); s.d.rectangle([(x - r) * E2 + 2, (y - r * .75) * E2 + 2, (x + r) * E2 - 2, (y + r * .75) * E2 - 2], outline=(*cor, 255), width=int(3.6 * E2))
        s.ret(x - 4, y + 16, x + 4, y + 23, (196, 184, 140), 0); s.ret(x + 14, y - 4, x + 23, y + 3, (196, 184, 140), 0)
    def i_labirinto_pedra(s, x, y): s.i_labirinto(x, y, (202, 192, 170))
    def i_estatua(s, x, y): s.ret(x - 11, y, x + 11, y + 11, (186, 180, 168)); s.pol([(x - 8, y), (x - 6, y - 20), (x + 6, y - 20), (x + 8, y)], (206, 202, 190), 1.2); s.eli(x, y - 26, 5.5, 6.5, (206, 202, 190, 255), (*s.tinta, 230), 1.2); s.linha([(x + 5, y - 18), (x + 16, y - 34)], (206, 202, 190, 255), 3.6)
    def i_pagode(s, x, y):
        for k, l in enumerate((20, 16, 12)): b = y + 10 - k * 17; s.ret(x - l * .72, b - 11, x + l * .72, b, (214, 196, 166)); s.pol([(x - l * 1.45, b - 9), (x - l * .8, b - 17), (x + l * .8, b - 17), (x + l * 1.45, b - 9)], (72, 84, 98), 1.2)
        s.linha([(x, y - 41), (x, y - 54)], (*s.tinta, 255), 2)
    def i_torii(s, x, y): [s.linha([(x + a, y + 11), (x + a * .9, y - 20)], (190, 62, 44, 255), 4) for a in (-15, 15)]; s.linha([(x - 25, y - 25), (x, y - 22), (x + 25, y - 25)], (60, 44, 44, 255), 5); s.linha([(x - 23, y - 21), (x + 23, y - 21)], (190, 62, 44, 255), 3.6); s.linha([(x - 18, y - 11), (x + 18, y - 11)], (190, 62, 44, 255), 3)
    def i_castelo_jp(s, x, y):
        s.pol([(x - 34, y + 12), (x - 26, y - 6), (x + 26, y - 6), (x + 34, y + 12)], (150, 144, 136), 1.3)
        for k, l in enumerate((25, 19, 13)): b = y - 4 - k * 16; s.ret(x - l * .8, b - 11, x + l * .8, b, (240, 236, 226)); s.pol([(x - l * 1.25, b - 8), (x - l * .7, b - 17), (x + l * .7, b - 17), (x + l * 1.25, b - 8)], (62, 74, 92), 1.2)
    def i_vila_jp(s, x, y): s.i_vila(x, y, ((92, 98, 104), (128, 104, 70)), (232, 222, 200))
    def i_cidade_jp(s, x, y): s.i_cidade(x, y + 4, ((92, 98, 104), (112, 104, 96), (128, 104, 70)), (72, 84, 98), (232, 222, 200)); s.i_pagode(x + 4, y - 16)
    def i_oca(s, x, y): [(s.pol([(x + a - 14, y + b)] + [(x + a + 14 * math.cos(t), y + b - 21 * math.sin(t)) for t in np.linspace(math.pi, 0, 9)] + [(x + a + 14, y + b)], (188, 154, 96), 1.2), s.fatia(x + a, y + b, 4, 9, 180, 360, (62, 42, 28, 255))) for a, b in ((-18, -3), (16, -7), (0, 12))]
    def i_vila_br(s, x, y): s.i_vila(x, y, ((196, 98, 58), (182, 88, 52)), (246, 238, 220)); s.ret(x - 4, y - 33, x + 6, y - 14, (246, 238, 220)); s.pol([(x - 6, y - 32), (x + 1, y - 43), (x + 8, y - 32)], (92, 136, 160), 1)
    def i_casarao(s, x, y): s.ret(x - 27, y - 12, x + 27, y + 9, (240, 232, 214), 1.3); s.pol([(x - 32, y - 11), (x - 21, y - 26), (x + 21, y - 26), (x + 32, y - 11)], (178, 90, 56), 1.3); [s.ret(x + a - 3, y - 6, x + a + 3, y + 3, (76, 112, 128), .8) for a in (-20, -10, 10, 20)]; s.ret(x - 4, y - 4, x + 4, y + 9, (92, 60, 40), 1)
    def i_mansao(s, x, y): s.i_casarao(x, y); s.torre(x - 26, y + 8, 8, 34, (88, 72, 92), (222, 214, 200)); s.torre(x + 26, y + 8, 8, 34, (88, 72, 92), (222, 214, 200))
    def i_mansao_sombria(s, x, y): s.ret(x - 24, y - 14, x + 24, y + 9, (112, 104, 108), 1.3); s.pol([(x - 28, y - 13), (x - 8, y - 32), (x + 12, y - 28), (x + 28, y - 13)], (62, 54, 64), 1.3); s.torre(x + 22, y + 8, 7, 36, (54, 46, 58), (112, 104, 108)); [s.ret(x + a - 3, y - 8, x + a + 3, y + 1, (232, 190, 90), .8) for a in (-16, -5, 8)]
    def i_cachoeira(s, x, y): s.i_montanha(x, y, (126, 134, 118), 0); s.pol([(x - 5, y - 28), (x + 5, y - 28), (x + 9, y + 12), (x - 9, y + 12)], (196, 226, 236, 245)); s.eli(x, y + 14, 17, 6, (132, 188, 204, 255))
    def i_lago(s, x, y): s.eli(x, y, 32, 14, (118, 170, 186, 255), (*s.tinta, 160), 1.2); s.eli(x - 5, y - 2, 18, 6, (164, 206, 214, 255))
    # velho oeste
    def i_faroeste(s, x, y):
        for k, (a, b, l, h, c) in enumerate([(-28, -4, 10, 21, (190, 142, 96)), (-7, -7, 11, 27, (208, 172, 122)), (16, -5, 11, 22, (170, 112, 80)), (-19, 13, 11, 20, (204, 164, 112)), (6, 14, 12, 23, (178, 124, 84)), (29, 12, 9, 18, (198, 154, 108))]): s.ret(x + a - l, y + b - h, x + a + l, y + b, c); s.ret(x + a - l * 1.12, y + b - h * .42, x + a + l * 1.12, y + b - h * .32, (112, 76, 52), .8); s.ret(x + a - 2.6, y + b - 8, x + a + 2.6, y + b, (72, 48, 36), .7)
    def i_fantasma(s, x, y): [s.pol([(x + a - 10, y + b), (x + a - 8, y + b - 20), (x + a + 11, y + b - 15), (x + a + 9, y + b)], (150, 134, 118), 1.1) for a, b in ((-24, -4), (0, -8), (22, 0), (-10, 13), (13, 15))]; [s.linha([(x + a, y + b), (x + a + 9, y + b - 10)], (*s.tinta, 200), 1.6) for a, b in ((-28, -8), (-4, -12), (16, -2))]
    def i_estacao(s, x, y): s.casa(x - 6, y + 2, 14, (118, 72, 58), (206, 172, 126)); s.linha([(x - 42, y + 12), (x + 42, y + 12)], (*s.tinta, 255), 1.6); s.linha([(x - 42, y + 18), (x + 42, y + 18)], (*s.tinta, 255), 1.6); [s.linha([(x + a, y + 10), (x + a - 2, y + 20)], (104, 74, 52, 255), 2) for a in range(-40, 42, 8)]; s.ret(x + 14, y - 4, x + 38, y + 11, (62, 66, 74)); s.ret(x + 32, y - 14, x + 37, y - 4, (62, 66, 74)); s.fumaca(x + 35, y - 18, 3.6, (180, 176, 172), 5)
    def i_caixa_dagua(s, x, y): [s.linha([(x + a, y + 12), (x + a * .7, y - 14)], (*s.tinta, 255), 2) for a in (-13, 13, 0)]; s.ret(x - 13, y - 34, x + 13, y - 13, (164, 118, 80)); s.pol([(x - 15, y - 33), (x, y - 45), (x + 15, y - 33)], (112, 76, 54), 1.2)
    # mundo moderno
    def i_predios(s, x, y): [s.bloco(x + a, y + b, l, h, cor=c) for a, b, l, h, c in ((-26, -2, 10, 34, (188, 180, 168)), (-4, -7, 11, 56, (162, 172, 184)), (21, -3, 10, 40, (196, 176, 152)), (-14, 14, 11, 26, (176, 166, 156)), (11, 15, 11, 32, (182, 186, 188)))]
    def i_predios_ruina(s, x, y):
        for a, b, l, h in ((-26, -2, 10, 28), (-3, -7, 11, 46), (22, -2, 10, 32), (-12, 14, 11, 19), (13, 15, 11, 24)): s.pol([(x + a - l, y + b), (x + a - l, y + b - h), (x + a - l * .3, y + b - h * .82), (x + a + l * .2, y + b - h * .95), (x + a + l, y + b - h * .55), (x + a + l, y + b)], (142, 134, 124), 1.3); [s.ret(x + a - l + 3 + i * 5, y + b - j * 7 - 6, x + a - l + 6 + i * 5, y + b - j * 7 - 2, (56, 52, 50), 0) for i in range(3) for j in range(int(h * .55 / 7))]
    def i_sucata(s, x, y): [s.pol([(x + a - 12, y + b), (x + a - 12, y + b - h), (x + a + 2, y + b - h - 5), (x + a + 12, y + b - h + 2), (x + a + 12, y + b)], c, 1.2) for a, b, h, c in ((-22, -2, 15, (150, 96, 66)), (2, -6, 19, (122, 128, 124)), (24, 0, 14, (168, 124, 74)), (-9, 13, 13, (132, 108, 92)), (14, 15, 15, (146, 82, 60)))]; s.linha([(x + 2, y - 28), (x + 2, y - 44)], (*s.tinta, 255), 1.6); s.pol([(x + 2, y - 44), (x + 18, y - 40), (x + 2, y - 35)], (196, 120, 60), 1)
    def i_posto(s, x, y): s.ret(x - 26, y - 20, x + 14, y - 13, (190, 66, 52)); [s.linha([(x + a, y - 13), (x + a, y + 9)], (*s.tinta, 255), 2) for a in (-21, 9)]; [s.ret(x + a - 4, y - 4, x + a + 4, y + 9, (214, 206, 190)) for a in (-12, 0)]; s.linha([(x + 25, y + 9), (x + 25, y - 34)], (*s.tinta, 255), 2.2); s.eli(x + 25, y - 34, 9, 9, (226, 186, 74, 255), (*s.tinta, 235), 1.3)
    def i_hospital(s, x, y): s.bloco(x - 2, y + 9, 22, 32, .3, (226, 224, 218)); s.eli(x - 8, y - 28, 9, 9, (250, 250, 248, 255), (*s.tinta, 235), 1.2); s.ret(x - 10, y - 34, x - 6, y - 22, (196, 50, 46), 0); s.ret(x - 14, y - 30, x - 2, y - 26, (196, 50, 46), 0)
    def i_escola_moderna(s, x, y): s.ret(x - 32, y - 13, x + 32, y + 9, (200, 132, 96), 1.3); s.ret(x - 10, y - 25, x + 10, y + 9, (214, 148, 108), 1.3); [s.ret(x + a, y - 7, x + a + 6, y, (90, 116, 134), .6) for a in (-28, -19, 14, 23)]; s.eli(x, y - 16, 4, 4, (246, 240, 224, 255), (*s.tinta, 230), 1); s.ret(x - 4, y - 2, x + 4, y + 9, (72, 54, 44), .8)
    def i_loja(s, x, y): s.ret(x - 32, y - 16, x + 32, y + 9, (212, 204, 190), 1.3); s.ret(x - 32, y - 23, x + 32, y - 14, (66, 122, 142), 1.2); [s.ret(x + a, y - 7, x + a + 11, y + 6, (126, 162, 176), .8) for a in (-27, -12, 3, 17)]
    def i_usina(s, x, y):
        for a in (-15, 14): s.pol([(x + a - 14, y + 9), (x + a - 8, y - 12), (x + a - 10, y - 32), (x + a + 10, y - 32), (x + a + 8, y - 12), (x + a + 14, y + 9)], (204, 200, 192), 1.4); s.pol([(x + a + 3, y + 9), (x + a + 3, y - 32), (x + a + 10, y - 32), (x + a + 8, y - 12), (x + a + 14, y + 9)], (158, 154, 148)); s.fumaca(x + a, y - 38, 5, (214, 212, 208), 4)
    def i_fabrica(s, x, y): s.pol([(x - 30, y + 9), (x - 30, y - 13), (x - 16, y - 4), (x - 16, y - 13), (x - 2, y - 4), (x - 2, y - 13), (x + 12, y - 4), (x + 12, y + 9)], (164, 104, 80), 1.4); [(s.ret(x + a, y - 38, x + a + 7, y + 9, (142, 86, 68)), s.fumaca(x + a + 4, y - 43, 4.6)) for a in (14, 25)]
    def i_antena(s, x, y): s.linha([(x - 14, y + 11), (x, y - 44), (x + 14, y + 11)], (*s.tinta, 255), 2.2); [s.linha([(x - w, y - h), (x + w, y - h - 7)], (*s.tinta, 255), 1.4) for w, h in ((11, 0), (8, 12), (5, 23))]; s.eli(x, y - 45, 3.4, 3.4, (214, 60, 50, 255)); [s.arco(x, y - 45, r, r, a, a + 70, (214, 90, 60, 220), 1.6) for r in (10, 16) for a in (-35, 145)]
    def i_bunker(s, x, y): s.pol([(x - 32, y + 10), (x - 20, y - 9), (x + 20, y - 9), (x + 32, y + 10)], (150, 148, 138), 1.4); s.eli(x, y + 2, 11, 9, (104, 108, 108, 255), (*s.tinta, 240), 1.6); s.eli(x, y + 2, 4, 3.4, (212, 172, 60, 255), (*s.tinta, 220), 1)
    def i_cratera(s, x, y): s.eli(x, y, 32, 15, (150, 124, 92, 255), (*s.tinta, 210), 1.6); s.eli(x + 1, y + 2, 23, 9.5, (92, 78, 64, 255)); s.eli(x + 1, y + 4, 12, 4.6, (150, 206, 92, 230))
    def i_missil(s, x, y): s.pol([(x - 8, y + 11), (x - 8, y - 24), (x, y - 42), (x + 8, y - 24), (x + 8, y + 11)], (204, 200, 190), 1.3); s.ret(x - 8, y - 14, x + 8, y - 8, (196, 60, 46), 0); [s.pol([(x + a * 8, y + 11), (x + a * 17, y + 13), (x + a * 8, y - 3)], (150, 146, 138), 1.1) for a in (-1, 1)]
    def i_comboio(s, x, y): [(s.ret(x + a - 11, y + b - 13, x + a + 9, y + b, c), s.ret(x + a + 9, y + b - 9, x + a + 15, y + b, s.esc(c, .8)), [s.eli(x + a + w, y + b + 1, 3.6, 3.6, (40, 36, 34, 255)) for w in (-7, 9)]) for a, b, c in ((-22, -5, (170, 110, 66)), (14, -9, (126, 128, 116)), (-3, 13, (184, 148, 84)))]
    def i_barragem(s, x, y): s.pol([(x - 36, y - 16), (x + 36, y - 16), (x + 26, y + 12), (x - 26, y + 12)], (196, 192, 182), 1.5); [s.pol([(x + a - 4, y - 6), (x + a + 4, y - 6), (x + a + 6, y + 13), (x + a - 6, y + 13)], (170, 210, 220)) for a in (-15, 0, 15)]
    def i_aviao(s, x, y): s.eli(x, y, 32, 7, (216, 214, 208, 255), (*s.tinta, 235), 1.3); s.pol([(x - 4, y), (x + 9, y), (x - 8, y + 23), (x - 15, y + 21)], (188, 186, 180), 1.2); s.pol([(x - 2, y - 3), (x + 8, y - 4), (x + 2, y - 19), (x - 4, y - 18)], (188, 186, 180), 1.2); s.pol([(x - 31, y - 2), (x - 39, y - 18), (x - 31, y - 17), (x - 22, y - 4)], (176, 84, 62), 1.2)
    def i_roda_gigante(s, x, y):
        s.linha([(x - 12, y + 12), (x, y - 17), (x + 12, y + 12)], (*s.tinta, 255), 2.6); s.eli(x, y - 17, 25, 25, None, (198, 72, 60, 255), 2.4)
        for k in range(8): a = k * math.pi / 4; s.linha([(x, y - 17), (x + math.cos(a) * 25, y - 17 + math.sin(a) * 25)], (150, 140, 130, 255), 1.2); s.eli(x + math.cos(a) * 25, y - 17 + math.sin(a) * 25, 4.6, 4.6, [(226, 180, 70, 255), (92, 150, 168, 255)][k % 2], (*s.tinta, 220), 1)
    def i_circo(s, x, y): s.pol([(x - 30, y + 9), (x - 28, y - 7), (x, y - 34), (x + 28, y - 7), (x + 30, y + 9)], (232, 224, 206), 1.4); [s.pol([(x + a * .15, y - 34), (x + a, y - 7), (x + a, y + 9), (x + a + 9, y + 9), (x + a + 9, y - 7)], (190, 58, 50)) for a in (-28, -9, 10)]; s.linha([(x, y - 34), (x, y - 44)], (*s.tinta, 255), 1.6); s.pol([(x, y - 44), (x + 12, y - 40), (x, y - 36)], (226, 180, 70), 1)
    def i_museu(s, x, y): s.i_templo(x, y); s.fatia(x, y - 24, 14, 14, 180, 360, (110, 146, 138, 255)); s.linha([(x, y - 38), (x, y - 45)], (*s.tinta, 255), 1.6)
    def i_domo(s, x, y): s.ret(x - 18, y - 6, x + 18, y + 9, (204, 198, 186), 1.3); s.fatia(x, y - 5, 20, 22, 180, 360, (*s.tinta, 255)); s.fatia(x, y - 5, 18.5, 20.5, 180, 360, (122, 142, 156, 255)); s.pol([(x - 1, y - 25), (x + 6, y - 24), (x + 4, y - 7), (x - 3, y - 7)], (52, 60, 72)); s.linha([(x + 3, y - 18), (x + 19, y - 36)], (196, 160, 84, 255), 3.6)
    def i_estufa(s, x, y): s.ret(x - 28, y - 9, x + 28, y + 9, (186, 220, 206), 1.4); s.pol([(x - 28, y - 9), (x - 18, y - 24), (x + 18, y - 24), (x + 28, y - 9)], (206, 234, 222), 1.4); [s.linha([(x + a, y + 9), (x + a, y - 9), (x + a * .65, y - 24)], (90, 118, 106, 230), 1.2) for a in (-19, -9, 0, 9, 19)]; [s.eli(x + a, y + 3, 5, 5, (92, 138, 72, 255)) for a in (-22, -5, 14)]
    def i_livros(s, x, y): s.i_museu(x, y)
    def i_poste(s, x, y): [(s.linha([(x + a, y + 10), (x + a, y - 22)], (*s.tinta, 255), 2.2), s.eli(x + a, y - 25, 9, 9, (255, 220, 120, 70)), s.eli(x + a, y - 25, 4.4, 4.4, (255, 226, 140, 255), (*s.tinta, 230), 1)) for a in (-17, 0, 17)]
    def i_dirigivel(s, x, y): s.linha([(x, y - 8), (x, y + 14)], (*s.tinta, 255), 1.6); s.eli(x, y - 24, 34, 13, (190, 152, 100, 255), (*s.tinta, 240), 1.5); [s.arco(x, y - 24, r, 13, 270, 450, (*s.tinta, 130), 1) for r in (10, 22)]; s.ret(x - 11, y - 11, x + 9, y - 5, (112, 78, 56)); s.pol([(x - 32, y - 28), (x - 43, y - 37), (x - 43, y - 13), (x - 32, y - 20)], (164, 76, 58), 1.2)
    def i_teatro(s, x, y): s.i_templo(x, y); s.ret(x - 27, y - 14, x + 27, y - 8, (178, 48, 46), .8)
    def i_parlamento(s, x, y): s.ret(x - 38, y - 12, x + 26, y + 10, (206, 180, 130), 1.3); [s.torre(x + a, y + 10, 3.4, 26, (112, 104, 92), (206, 180, 130)) for a in (-38, -20, -2, 14)]; s.torre(x + 30, y + 10, 8, 50, (92, 104, 100), (214, 188, 136)); s.eli(x + 28, y - 30, 5.6, 5.6, (246, 240, 220, 255), (*s.tinta, 240), 1.1)
    def i_delegacia(s, x, y): s.bloco(x, y + 9, 22, 28, .3, (150, 164, 184)); s.pol([(x - 6 + math.cos(-math.pi / 2 + k * math.pi / 5) * (11 if k % 2 == 0 else 5), y - 34 + math.sin(-math.pi / 2 + k * math.pi / 5) * (11 if k % 2 == 0 else 5)) for k in range(10)], (230, 190, 72), 1.2)
    def i_prisao(s, x, y): s.ret(x - 32, y - 17, x + 32, y + 10, (150, 148, 144), 1.5); [s.torre(x + a, y + 10, 7, 32, None, (166, 164, 158)) for a in (-32, 32)]; [s.linha([(x + a, y - 11), (x + a, y + 4)], (*s.tinta, 255), 1.8) for a in range(-18, 20, 6)]
    def i_banco(s, x, y): s.i_templo(x, y); s.eli(x, y - 20, 5, 5, (226, 182, 72, 255), (*s.tinta, 230), 1)
    def i_torre_vidro(s, x, y, cor=(120, 160, 188)): s.bloco(x, y + 11, 13, 78, .5, cor, (206, 228, 240)); s.linha([(x - 2, y - 72), (x - 2, y - 92)], (*s.tinta, 255), 1.8)
    def i_metro(s, x, y): s.ret(x - 23, y - 7, x + 23, y + 11, (66, 72, 84), 1.4); [s.ret(x - 19 + k * 4, y - 3 + k * 3, x + 19, y + k * 3, (134 - k * 18,) * 3, 0) for k in range(4)]; s.linha([(x + 27, y + 11), (x + 27, y - 25)], (*s.tinta, 255), 2.4); s.eli(x + 27, y - 29, 9.5, 9.5, (46, 118, 172, 255), (245, 245, 245, 255), 2); s.linha([(x + 22.6, y - 25), (x + 23.6, y - 33), (x + 27, y - 28), (x + 30.4, y - 33), (x + 31.4, y - 25)], (250, 250, 250, 255), 1.7)
    def i_guindaste(s, x, y): s.linha([(x - 9, y + 11), (x - 9, y - 40)], (206, 140, 52, 255), 4.4); s.linha([(x - 26, y - 34), (x + 32, y - 34)], (206, 140, 52, 255), 3.6); s.linha([(x + 22, y - 34), (x + 22, y - 13)], (*s.tinta, 255), 1.4); [s.ret(x + a, y + b - 9, x + a + 17, y + b, c) for a, b, c in ((-34, 12, (70, 112, 142)), (2, 12, (172, 74, 56)), (13, 2, (196, 156, 72)), (22, 12, (92, 132, 96)))]
    def i_mercado(s, x, y): [(s.ret(x + a - 11, y + b - 9, x + a + 11, y + b, (196, 158, 112)), [s.pol([(x + a - 13 + k * 5.2, y + b - 9), (x + a - 11 + k * 4.4, y + b - 19), (x + a - 6.6 + k * 4.4, y + b - 19), (x + a - 7.8 + k * 5.2, y + b - 9)], c if k % 2 else (240, 232, 214)) for k in range(5)]) for a, b, c in ((-17, -2, (190, 66, 52)), (15, -5, (70, 122, 148)), (-2, 15, (212, 156, 62)))]
    def i_parque(s, x, y): s.i_bosque(x, y); s.eli(x + 2, y + 14, 15, 5, (112, 168, 188, 255), (*s.tinta, 140), 1)

def papel(img, n3, escuro=.70, quente=(1.0, .975, .92), grao=3.4, sombra=130):
    """Grão, manchas e borda escurecida."""
    a = np.asarray(img, np.float32); gr = nd.gaussian_filter(np.random.default_rng(5).normal(0, 1, (H, W)).astype(np.float32), .8) * grao + n3 * 2.2
    v = np.clip(np.minimum.reduce([xx, yy, W - xx, H - yy]) / sombra, 0, 1); a = (a * np.array(quente, np.float32) + gr[..., None]) * (escuro + (1 - escuro) * v[..., None] ** .7)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
def respiro(lugares, r=95):
    """1 longe dos lugares, perto de 0 em cima deles: névoa e brilho não escondem os símbolos."""
    m = np.ones((H, W), np.float32)
    for l in lugares: m = np.minimum(m, 1 - .82 * np.exp(-(((xx - l["x"]) / r) ** 2 + ((yy - l["y"] + 16) / r) ** 2) ** 2))
    return m
def rosa(t, x, y, r=66, claro=(238, 226, 192), escuro=(120, 84, 56)):
    t.eli(x, y, r * .74, r * .74, None, (*claro, 210), 2)
    for k in range(8):
        a = k * math.pi / 4; R = r if k % 2 == 0 else r * .55
        for s, c in ((-1, claro), (1, escuro)): b = a + s * math.pi / 9; t.pol([(x, y), (x + math.sin(b) * R * .26, y - math.cos(b) * R * .26), (x + math.sin(a) * R, y - math.cos(a) * R)], c)
