"""Mapa de cidade: quarteirões em bairros, avenidas entre os lugares, rio, mar e parques. Três caras: neon, vapor e moderna."""
from mundos.base import *

CARAS = {
    "neon": dict(rua=(24, 24, 40), rua2=(34, 30, 54), agua1=(26, 58, 84), agua2=(10, 20, 38), parque=(20, 56, 54), predios=[(44, 46, 72), (54, 48, 80), (36, 52, 74), (62, 50, 74)], jan=[(255, 206, 120), (110, 230, 240), (250, 110, 200)], tinta=(8, 8, 18), avenida=(56, 46, 84), papel=dict(escuro=.6, quente=(1, 1, 1), grao=2.2)),
    "vapor": dict(rua=(150, 134, 108), rua2=(136, 118, 94), agua1=(126, 134, 116), agua2=(80, 92, 86), parque=(112, 120, 78), predios=[(150, 100, 74), (134, 92, 72), (164, 122, 88), (118, 94, 82), (142, 112, 84)], jan=[(236, 198, 110)], tinta=(48, 38, 32), avenida=(184, 166, 132), papel=dict(escuro=.62, quente=(1.0, .965, .88), grao=4)),
    "moderna": dict(rua=(186, 184, 180), rua2=(176, 176, 172), agua1=(120, 178, 200), agua2=(56, 112, 152), parque=(134, 172, 100), predios=[(206, 196, 180), (190, 198, 206), (214, 178, 142), (178, 170, 166), (164, 186, 204), (200, 152, 124)], jan=[(84, 106, 130)], tinta=(44, 42, 48), avenida=(226, 222, 212), papel=dict(escuro=.76, quente=(1, .99, .96), grao=2.6)),
}
def desenhar(c, lugares, sem):
    rng = np.random.default_rng(sem); K = {**CARAS[c["cara"]], **c.get("pal", {})}; n1, n2, n3 = ruido(260, 5, sem), ruido(80, 4, sem + 1), ruido(420, 4, sem + 2)
    im = Image.new("L", (W, H), 255 if c.get("terra") == "tudo" else 0); d = ImageDraw.Draw(im)
    if c.get("terra") != "tudo":
        for p in c["terra"]: d.polygon(p, fill=255)
    alt = nd.gaussian_filter(np.asarray(im, np.float32) / 255, 14) - .5 + n2 * .03
    rios = [(suave(r, 20), l) for r, l in c.get("rios", [])]; rio = np.zeros((H, W), bool)
    for q, l in rios: rio |= nd.distance_transform_edt(~mascara([(q, 2)])) < l / 2 + n2 * 2
    mar_puro = alt <= 0
    for x, y, r in c.get("ilhas", []): alt = np.maximum(alt, mancha(x, y, r, r * .75, 1.3) - .5 + n2 * .04)
    for l in lugares:
        if l.get("agua"): continue
        alt += mancha(l["x"], l["y"], 60, forca=.5) * (~rio)
    alt = np.where(rio, -1, alt); b = alt > 0; dt, dm = nd.distance_transform_edt(b), nd.distance_transform_edt(~b)
    parque = np.zeros((H, W), bool)
    for x, y, rx, ry in c.get("parques", []): parque |= ((np.abs(xx - x) / rx) ** 4 + (np.abs(yy - y) / ry) ** 4) < 1 + n2 * .03
    cor = np.zeros((H, W, 3), np.float32) + np.array(K["rua"], np.float32); cor = mistura(cor, K["rua2"], np.clip(n1 * .4 + .4, 0, 1)); cor = mistura(cor, K["parque"], nd.gaussian_filter((parque & b).astype(np.float32), 2)); cor *= (1 + n2 * .02)[..., None]
    p = np.clip(dm / 150, 0, 1)[..., None] ** .7; ag = np.array(K["agua1"], np.float32) * (1 - p) + np.array(K["agua2"], np.float32) * p
    for d_, f in [(8, .2), (20, .12)]: ag += (255 - ag) * (np.exp(-((dm - d_ - n2 * 1.4) / 1.6) ** 2) * f)[..., None]
    rio_ok = rio & ~nd.binary_dilation(mar_puro, iterations=6); custo = 1 + np.clip(ruido(120, 3, sem + 7), -1, 1) * .22 + parque * .5 + rio_ok * 1.4 + np.exp(-dt / 14) * .8
    cam = rotas(lugares, custo, ~b & ~rio_ok, [float(dt[int(l["y"]), int(l["x"])]) if not l.get("agua") else 0 for l in lugares], **c.get("rotas", {}))
    fundo = np.where(b[..., None], cor, ag); t = Tela(fundo, rng, K["tinta"]); neon = K is not None and c["cara"] == "neon"
    borda = Image.fromarray(((nd.binary_dilation(b, iterations=2) & ~nd.binary_erosion(b, iterations=2)) * 220).astype(np.uint8)).resize(t.img.size, Image.BICUBIC); t.img.paste(Image.new("RGB", t.img.size, t.esc(K["tinta"], 1.3)), mask=borda); t.novo()
    luz = Image.new("RGB", (W, H)); dl = ImageDraw.Draw(luz); TONS = [(255, 60, 170), (40, 220, 240), (150, 90, 255), (255, 170, 60)]
    # ruas: a ponte aparece sozinha onde a avenida cruza o rio
    for k, (a, z, tipo, q) in enumerate(cam):
        if tipo == "barco": t.tracejado(q, 20, 9, (240, 244, 236, 190), 2.6); continue
        l = 13 if tipo == "estrada" else 7
        sobre = [rio[int(min(H - 1, max(0, y))), int(min(W - 1, max(0, x)))] for x, y in q]; i = 0
        while i < len(q):
            if sobre[i]:
                j = i
                while j < len(q) and sobre[j]: j += 1
                s = q[max(0, i - 3):j + 3]; t.linha([(x + 3, y + 9) for x, y in s], (0, 0, 0, 80), l + 10); t.linha(s, (*K["tinta"], 255), l + 9); t.linha(s, (*t.esc(K["avenida"], .8), 255), l + 5); i = j
            i += 1
        t.linha(q, (*t.esc(K["tinta"], 1.2), 170), l + 3); t.linha(q, (*K["avenida"], 255), l)
        if neon: tom = TONS[k % 2]; dl.line([tuple(p) for p in q], fill=tom, width=9 if tipo == "estrada" else 5); t.linha(q, (*tom, 255), 2.4 if tipo == "estrada" else 1.4)
        elif c["cara"] == "moderna" and tipo == "estrada": t.tracejado(q, 24, 12, (250, 214, 96, 255), 1.6)
    oc = mascara([(q[3], 34 if q[2] == "estrada" else 24) for q in cam if q[2] != "barco"], [(l["x"], l["y"] - 8, 62) for l in lugares])
    # bairros: cada um com o próprio alinhamento
    n = c.get("bairros", 30); cx, cy = rng.uniform(0, W, n), rng.uniform(0, H, n); ang = rng.uniform(-.6, .6, n) if c["cara"] != "moderna" else rng.choice([0, .12, -.2, .32], n); tam = rng.uniform(62, 88, n); altos = c.get("altos", [])
    gy, gx = np.mgrid[0:H:8, 0:W:8]; dist = np.stack([(gx - cx[k]) ** 2 + ((gy - cy[k]) * 1.2) ** 2 for k in range(n)]); dono = dist.argmin(0); ord2 = np.partition(dist, 1, 0); fresta = np.sqrt(ord2[1]) - np.sqrt(ord2[0]) < 16
    predios = []
    for k in range(n):
        ca, sa = math.cos(ang[k]), math.sin(ang[k]); lw, lh = tam[k], tam[k] * .68
        for i in range(-26, 27):
            for j in range(-34, 35):
                x, y = cx[k] + i * lw * ca - j * lh * sa, cy[k] + i * lw * sa + j * lh * ca
                if not (6 < x < W - 6 and 6 < y < H - 6) or dono[int(y) // 8, int(x) // 8] != k or fresta[int(y) // 8, int(x) // 8]: continue
                m = max([mancha_p(x, y, *q) for q in altos] or [0]); nx, ny = (2, 1) if m > .5 else (3, 2) if rng.random() < .7 else (2, 2)
                for u in range(nx):
                    for v in range(ny):
                        w, h = (lw - 12) / nx, (lh - 11) / ny; px, py = -lw / 2 + 6 + w * (u + .5), -lh / 2 + 5 + h * (v + .5); X, Y = x + px * ca - py * sa, y + px * sa + py * ca
                        if not (8 < X < W - 8 and 8 < Y < H - 8): continue
                        iy, ix = int(Y), int(X)
                        if dt[iy, ix] < 20 or oc[iy, ix] or parque[iy, ix] or rng.random() < .05: continue
                        hh = (7 + 9 * rng.random() + m * 62 * rng.uniform(.3, 1)) * c.get("altura", 1); q = [(X + a * ca - e * sa, Y + a * sa + e * ca) for a, e in ((-w / 2 + 1, -h / 2 + 1), (w / 2 - 1, -h / 2 + 1), (w / 2 - 1, h / 2 - 1), (-w / 2 + 1, h / 2 - 1))]
                        if oc[max(0, int(iy - hh)), ix] and hh > 14: hh = 10
                        predios.append((Y + h / 2, q, hh, K["predios"][rng.integers(len(K["predios"]))]))
    arvs = []
    if parque.any():
        ys, xs = np.nonzero(parque & b & ~oc & (dt > 10)); sel = rng.permutation(len(ys))[:int(len(ys) / 520)]; arvs = [(ys[i], xs[i]) for i in sel]
    tipos_arv = c.get("arv", ["folha", "claro"])
    fila = [(y, "p", (q, h, k)) for y, q, h, k in predios] + [(y, "a", x) for y, x in arvs]
    for y, que, v in sorted(fila, key=lambda z: z[0]):
        if que == "a": t.arvore(v, y, rng.uniform(17, 25), tipos_arv[rng.integers(len(tipos_arv))]); continue
        q, h, k = v; k = t.esc(k, rng.uniform(.86, 1.14)); tp = [(x, yy_ - h) for x, yy_ in q]
        for i, f in ((2, .74), (1, .56)): t.pol([q[i], q[(i + 1) % 4], tp[(i + 1) % 4], tp[i]], t.esc(k, f), .7, 200)
        if ang is not None and q[0][1] > q[1][1]: t.pol([q[3], q[0], tp[0], tp[3]], t.esc(k, .9), .7, 200)
        t.pol(tp, t.esc(k, 1.12 if not neon else 1.05), .8, 220)
        if h > 13:
            (x1, y1), (x2, y2) = q[3], q[2]; esc_ = K["jan"][rng.integers(len(K["jan"]))]
            for a in np.arange(.15, .9, .19):
                for e in np.arange(5, h - 3, 6.5):
                    if rng.random() < (.55 if neon else .8): X, Y = x1 + (x2 - x1) * a, y1 + (y2 - y1) * a - e; t.ret(X - 1.2, Y - 1.5, X + 1.2, Y + 1.5, esc_, 0)
        if neon and rng.random() < .16: tom = TONS[rng.integers(4)]; t.linha([*tp, tp[0]], (*tom, 255), 1.5); dl.line([tuple(p) for p in [*tp, tp[0]]], fill=tom, width=4)
        if c["cara"] == "vapor" and rng.random() < .10: x0, y0 = tp[1]; t.ret(x0 - 5, y0 - 9, x0 - 1, y0 + 2, (104, 74, 60), .8); t.fumaca(x0 - 2, y0 - 12, 3.4, (212, 200, 176), 5, 95)
        if c["cara"] == "moderna" and h > 30 and rng.random() < .4: x0, y0 = (tp[0][0] + tp[2][0]) / 2, (tp[0][1] + tp[2][1]) / 2; t.linha([(x0, y0), (x0, y0 - 12)], (*K["tinta"], 230), 1.2)
    for x, y, nome in c.get("enfeites", []): t.simbolo(nome, x, y)
    for l in sorted(lugares, key=lambda l: l["y"]):
        if neon: x, y = l["x"], l["y"]; tom = TONS[(l["x"] // 7) % 4]; t.eli(x, y + 2, 46, 25, (18, 18, 34, 235), (*tom, 255), 2.2); dl.ellipse([x - 48, y - 25, x + 48, y + 29], outline=tom, width=7)
        elif not l.get("agua"): t.eli(l["x"], l["y"] + 3, 46, 24, (*K["avenida"], 235), (*K["tinta"], 120), 1)
        t.simbolo(l["icone"], l["x"], l["y"])
    for x, y, s in c.get("barcos", []): t.barco(x, y, s)
    if c.get("rosa"): rosa(t, *c["rosa"], 66, *(((120, 230, 240), (150, 60, 160)) if neon else ()))
    img = t.img.resize((W, H), Image.LANCZOS)
    if neon:
        a = np.asarray(img, np.float32); g = np.asarray(luz, np.float32); brilho = sum(np.stack([nd.gaussian_filter(g[..., i], s) for i in range(3)], -1) * f for s, f in ((5, .75), (20, .9), (60, .7))) * respiro(lugares, 44)[..., None]; chuva = np.clip(n1 * .5, 0, 1)[..., None] * np.array([26, 16, 44], np.float32)
        img = Image.fromarray(np.clip(a + brilho + chuva, 0, 255).astype(np.uint8))
    if c.get("nevoa"):
        nv = nd.gaussian_filter(np.clip(ruido(330, 5, sem + 5) * .5 + .15, 0, 1), 10) * c["nevoa"][3] * respiro(lugares); img = Image.fromarray(np.clip(mistura(np.asarray(img, np.float32), c["nevoa"][:3], nv), 0, 255).astype(np.uint8))
    return papel(img, n3, **K["papel"]), cam
def mancha_p(x, y, a, b, rx, ry): return math.exp(-(((x - a) / rx) ** 2 + ((y - b) / ry) ** 2))
