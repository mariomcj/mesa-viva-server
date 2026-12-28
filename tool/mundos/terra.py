"""Mapa de região: terra, mar, relevo, matas, estradas e lugares. Cada tema muda as cores, a vegetação e o recorte."""
from mundos.base import *

PAL = dict(chao=(176, 177, 116), chao2=(196, 184, 124), chao3=(140, 157, 92), seco=(186, 168, 112), mata=(98, 124, 72), deserto=(225, 200, 140), pantano=(104, 113, 76), neve=(238, 240, 240), praia=(222, 205, 156),
           mar1=(128, 172, 168), mar2=(48, 84, 106), rio=(112, 158, 160), estrada=(226, 202, 152), estrada2=(92, 68, 46), trilha=(96, 66, 44), rocha=(142, 140, 136), tinta=(58, 44, 34))

def relevo(c, lugares, sem):
    n1, n2, n3 = ruido(260, 6, sem), ruido(90, 5, sem + 1), ruido(420, 4, sem + 2); im = Image.new("L", (W, H)); d = ImageDraw.Draw(im)
    if c.get("terra") == "tudo": t = np.ones((H, W), np.float32)
    else:
        for p in c["terra"]: d.polygon(p, fill=255)
        t = nd.gaussian_filter(np.asarray(im, np.float32) / 255, c.get("borrao", 45))
    for x, y, r in c.get("ilhas", []): t = np.maximum(t, mancha(x, y, r, r * .8, 1.25))
    a = t - .5 + n1 * c.get("costa1", .085) + n2 * .055 if c.get("terra") != "tudo" else t
    for l in lugares:
        if not l.get("agua"): a += mancha(l["x"], l["y"], 62, forca=.42)
    for x, y, rx, ry in c.get("lagos", []): a -= mancha(x, y, rx, ry, 1.8) * (1 + n2 * .06)
    for l in lugares:
        if l["tipo"] == "ilha" and not l.get("agua"): a += mancha(l["x"], l["y"], 50, 38, 1.7)
    rot, _ = nd.label(a > 0); tam = np.bincount(rot.ravel()); b = (a > 0) & (tam[rot] > 700); return b, n1, n2, n3

def desenhar(c, lugares, sem):
    rng = np.random.default_rng(sem); P = {**PAL, **c.get("pal", {})}; b, n1, n2, n3 = relevo(c, lugares, sem); dm, dt = nd.distance_transform_edt(~b), nd.distance_transform_edt(b)
    blobs = lambda nome, tipo, r, f, cor=.12: np.clip(np.maximum.reduce([np.zeros((H, W), np.float32)] + [mancha(*q) for q in c.get(nome, [])] + [mancha(l["x"], l["y"], r[0], r[1], f) for l in lugares if l["tipo"] == tipo and not l.get("liso")]) + n2 * cor - .55, 0, 1)
    mata, deserto, pantano = blobs("mata", "floresta", (165, 122), 1.35, .16), blobs("deserto", "deserto", (170, 120), 1.4), blobs("pantano", "pantano", (150, 105), 1.4)
    if c.get("deserto_geral"): deserto = np.maximum(deserto, np.clip(c["deserto_geral"] + n1 * .22, 0, 1) * (1 - np.clip(mata * 2, 0, 1)) * (1 - np.clip(pantano * 2, 0, 1)))
    ny = c.get("neve"); neve = np.clip((ny - yy + n1 * 34) / 120, 0, 1) if ny else np.zeros((H, W), np.float32)
    for q in c.get("gelo", []): neve = np.maximum(neve, np.clip(mancha(*q) + n2 * .1 - .5, 0, 1))
    cor = np.zeros((H, W, 3), np.float32) + np.array(P["chao"], np.float32)
    for nome, m in (("chao2", np.clip(n1 * .35 + .3, 0, .8)), ("chao3", np.clip(n3 * .4 + .15, 0, .7)), ("mata", mata * .8), ("deserto", np.clip(deserto * 1.6, 0, 1)), ("pantano", np.clip(pantano * 1.5, 0, .95)), ("neve", np.clip(neve * 1.25, 0, .96)), ("praia", np.clip(1 - dt / 13, 0, 1) * .8 * (1 - neve))): cor = mistura(cor, P[nome], m)
    for x, y, r, k, f in c.get("tinge", []): cor = mistura(cor, k, np.clip(mancha(x, y, r, r * .8, f) + n2 * .06, 0, .85))
    rel = nd.gaussian_filter(n1 * 16 + n2 * 6 + n3 * 10, 3); gy, gx = np.gradient(rel); cor *= (1 + np.clip(-(gx + gy) * .24, -.13, .13))[..., None]; cor *= (1 + np.sin((yy + n1 * 26 + xx * .25) / 9) * deserto * .045)[..., None]
    p = np.clip(dm / 330, 0, 1)[..., None] ** .6; mar = np.array(P["mar1"], np.float32) * (1 - p) + np.array(P["mar2"], np.float32) * p; mar *= (1 + n1 * .018 + n2 * .013)[..., None]
    for d_, f in [(9, .30), (22, .20), (38, .13), (57, .08)]: mar += (255 - mar) * (np.exp(-((dm - d_ - n2 * 1.6) / 1.7) ** 2) * f * c.get("espuma", 1))[..., None]
    t = Tela(np.where(b[..., None], cor, mar), rng, P["tinta"])
    borda = Image.fromarray(((nd.binary_dilation(b) & ~nd.binary_erosion(b)) * 200).astype(np.uint8)).resize(t.img.size, Image.BICUBIC); t.img.paste(Image.new("RGB", t.img.size, P["tinta"]), mask=borda); t.novo()
    # rios: param na beira da água
    rios = []
    for r in c.get("rios", []):
        larg = 1.0
        if isinstance(r, tuple): r, larg = r
        q = tremer(rng, r, 7, 40); fora = [dm[min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x)))] > 5 for x, y in q]; i, f = 0, len(q)
        while i < f and fora[i]: i += 1
        while f > i and fora[f - 1]: f -= 1
        q = q[i:f]; n = len(q)
        if n < 4: continue
        rios.append((q, 12 * larg))
        for w, k in ((4.5, t.esc(P["rio"], .6)), (2.4, P["rio"])):
            for j in range(n - 1): t.linha(q[j:j + 2], (*k, 255), (w + (7 if w > 3 else 6.4) * j / n) * larg)
    # montanhas: onde ficam entra na conta das estradas
    serras = [(s, l, a) for s, l, a in c.get("serras", [])] + [([(l["x"] - 120, l["y"] - 34), (l["x"] + 120, l["y"] - 40)], 36, c.get("alt", 60)) for l in lugares if l["tipo"] in ("montanha", "mina") and not l.get("liso")]
    alto = np.zeros((H, W), np.float32)
    for s, l, a in serras: alto = np.maximum(alto, nd.gaussian_filter(mascara([(s, l * 1.6)]).astype(np.float32), 14))
    rio_m = mascara([(q, 14) for q, _ in rios])
    custo = 1 + alto * 2.6 + rio_m * 1.6 + pantano * 1.2 + mata * .5 + np.clip(ruido(160, 3, sem + 9), -1, 1) * .28 + np.exp(-dt / 16) * 1.5
    cam = rotas(lugares, custo, ~b, [0 if l.get("agua") else float(dt[int(l["y"]), int(l["x"])]) for l in lugares], **c.get("rotas", {}))
    oc = mascara([(q[3], 26) for q in cam if q[2] != "barco"] + [(q, l + 10) for q, l in rios], [(l["x"], l["y"], 42) for l in lugares])
    oc_m = nd.binary_dilation(mascara([(q[3], 26) for q in cam if q[2] != "barco"], [(l["x"], l["y"] + 14, 54) for l in lugares]), iterations=5)
    coisas = []; forma = c.get("forma", "pico")
    for s, l, a in serras:
        for (x1, y1), (x2, y2) in zip(s, s[1:]):
            for k in range(int(math.hypot(x2 - x1, y2 - y1) / c.get("passo_monte", 11))):
                u = rng.random(); w = rng.normal() * .55; x, y = x1 + (x2 - x1) * u + rng.normal() * l * .5, y1 + (y2 - y1) * u + w * l; h = a * rng.uniform(.7, 1.25) * (1 - .42 * min(1, abs(w)))
                if 20 < x < W - 20 and 20 < y < H - 8 and dt[int(y), int(x)] > 20 and not oc_m[int(max(0, y - h * .3)), int(x)] and not oc_m[int(y), int(x)]: coisas.append((y, "m", x, h))
    monte = mascara(circulos=[(x, y - h * .25, h * .42) for y, _, x, h in coisas]); postos = set(); arv = {"mata": ["folha", "folha", "folha", "pinho"], "campo": ["claro", "claro", "pinho"], "brejo": ["brejo"], "neve": ["pinho"], "deserto": [], **c.get("arv", {})}
    for x, y in zip(rng.uniform(4, W - 4, 60000), rng.uniform(8, H - 2, 60000)):
        i, j = int(y), int(x)
        if not b[i, j] or dt[i, j] < 9 or oc[i, j] or oc[max(0, i - 12), j] or monte[i, j]: continue
        f, nv, ds = mata[i, j], neve[i, j], deserto[i, j]; den = max(f * 1.5, pantano[i, j] * .33, c.get("campo", .012) if ds < .1 else c.get("no_deserto", 0), .13 * nv if c.get("mata_na_neve", 1) else 0)
        q = (int(x / 15), int(y / 11))
        if rng.random() > den or any((q[0] + a, q[1]) in postos for a in (0, 1, -1)): continue
        tipo = "deserto" if ds > .1 and f < .15 else "neve" if nv > .3 else "brejo" if pantano[i, j] > .2 else "mata" if f > .15 else "campo"
        for x0, y0, r0, nome in c.get("bosques", []):
            if math.hypot(x - x0, (y - y0) * 1.2) < r0: tipo = nome
        lista = arv.get(tipo, [tipo] if tipo not in arv else [])
        if lista: postos.add(q); coisas.append((y, lista[rng.integers(len(lista))], x, rng.uniform(19, 28) * c.get("porte", 1)))
    for a, z, tipo, q in cam:
        if tipo == "estrada": t.linha(q, (*P["estrada2"], 130), 7.4); t.linha(q, (*P["estrada"], 255), 4.6)
        elif tipo == "trilha": t.tracejado(q, 17, 10, (*P["trilha"], 235), 3)
        else: t.tracejado(q, 20, 9, (240, 244, 236, 190), 2.6)
    for tr in c.get("trilhos", []):                                             # ferrovia
        q = suave(tr, 24); t.linha(q, (70, 58, 50, 255), 5.4); t.linha(q, (*P["chao2"], 255), 2.6); cc = np.cumsum([0] + [math.dist(u, v) for u, v in zip(q, q[1:])])
        for s in np.arange(0, cc[-1] - 6, 13): (xa, ya), (xb, yb) = [(np.interp(v, cc, [p[0] for p in q]), np.interp(v, cc, [p[1] for p in q])) for v in (s, s + 3)]; k = math.atan2(yb - ya, xb - xa) + math.pi / 2; t.linha([(xa - math.cos(k) * 7, ya - math.sin(k) * 7), (xa + math.cos(k) * 7, ya + math.sin(k) * 7)], (70, 58, 50, 255), 2.6)
    for y, tipo, x, h in sorted(coisas):
        nv = float(neve[int(min(H - 1, y)), int(x)])
        if tipo == "m": rc = np.array(P["rocha"]) * rng.uniform(.93, 1.06); t.montanha(x, y, h, rc, (.34 + .4 * nv if (h > c.get("neve_no_alto", 46) or nv > .3) and not c.get("sem_neve") else 0), forma if forma != "mista" else ("mesa" if rng.random() < .6 else "pico"))
        else: t.arvore(x, y, h, tipo, nv)
    for x, y, nome in c.get("enfeites", []): t.simbolo(nome, x, y)
    for l in sorted(lugares, key=lambda l: l["y"]): t.simbolo(l["icone"], l["x"], l["y"])
    for x, y, s in c.get("barcos", []): t.barco(x, y, s)
    if c.get("rosa"): rosa(t, *c["rosa"])
    img = t.img.resize((W, H), Image.LANCZOS)
    if c.get("nevoa"):
        nv = nd.gaussian_filter(np.clip(ruido(330, 5, sem + 5) * .5 + .15, 0, 1), 12) * c["nevoa"][3] * respiro(lugares); a = np.asarray(img, np.float32); img = Image.fromarray(np.clip(mistura(a, c["nevoa"][:3], nv), 0, 255).astype(np.uint8))
    return papel(img, n3, **c.get("papel", {})), [(a, z, tp, q) for a, z, tp, q in cam]
