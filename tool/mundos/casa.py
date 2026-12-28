"""Mapa da mansão: a planta da casa por cima do terreno. Os cômodos se ligam pelas portas."""
from mundos.base import *
from mundos import terra

PISO = {"madeira": (176, 128, 84), "escuro": (120, 84, 60), "xadrez": (222, 214, 198), "tapete": (142, 54, 52), "verde": (92, 118, 88), "pedra": (150, 148, 142), "azul": (84, 102, 130)}
def movel(t, r, que):
    x1, y1, x2, y2 = r; cx, cy = (x1 + x2) / 2, (y1 + y2) / 2; M, E = (110, 72, 46), (84, 54, 38); q = t.ret
    if que == "livros":
        for a in np.arange(x1 + 14, x2 - 40, 44): q(a, y1 + 10, a + 38, y1 + 26, E); [q(a + 3 + k * 5, y1 + 12, a + 7 + k * 5, y1 + 24, [(160, 60, 52), (76, 112, 92), (196, 160, 80), (80, 92, 130)][int(a + k) % 4], 0) for k in range(7)]
        q(cx - 70, cy + 34, cx - 10, cy + 62, M); q(cx + 34, cy + 36, cx + 62, cy + 62, (150, 62, 54))
    elif que == "jantar":
        q(cx - 96, cy + 14, cx + 96, cy + 52, M); [q(cx - 90 + k * 30, cy + 2, cx - 74 + k * 30, cy + 12, E) for k in range(7)]; [q(cx - 90 + k * 30, cy + 55, cx - 74 + k * 30, cy + 65, E) for k in range(7)]; [t.eli(cx - 80 + k * 32, cy + 33, 7, 7, (240, 236, 226, 255), (*t.tinta, 200), 1) for k in range(6)]
    elif que == "piano": t.pol([(cx - 90, cy + 20), (cx - 30, cy + 20), (cx - 18, cy + 44), (cx - 44, cy + 74), (cx - 90, cy + 74)], (40, 34, 36), 1.4); q(cx - 90, cy + 66, cx - 40, cy + 76, (240, 236, 226)); [q(cx + 20 + k * 26, cy + 40, cx + 38 + k * 26, cy + 58, (150, 62, 54)) for k in range(3)]
    elif que == "bilhar": q(cx - 74, cy + 18, cx + 54, cy + 74, (88, 58, 38), 1.6); q(cx - 66, cy + 26, cx + 46, cy + 66, (56, 122, 82)); [t.eli(cx - 40 + k * 17, cy + 42 + (k % 3) * 7, 3.6, 3.6, c, None) for k, c in enumerate([(240, 240, 232, 255), (206, 60, 50, 255), (226, 180, 70, 255), (60, 90, 160, 255), (40, 36, 36, 255)])]
    elif que == "cozinha": q(x1 + 14, y1 + 12, x2 - 14, y1 + 30, (196, 190, 178)); [t.eli(x1 + 40 + k * 26, y1 + 21, 7, 7, (60, 56, 56, 255)) for k in range(4)]; q(cx - 60, cy + 26, cx + 50, cy + 58, (196, 158, 112)); [q(x2 - 34, y1 + 40 + k * 22, x2 - 14, y1 + 58 + k * 22, (170, 176, 180)) for k in range(2)]
    elif que == "adega":
        for k in range(6): t.eli(x1 + 32 + k * 44, y1 + 32, 17, 17, (136, 88, 54, 255), (*t.tinta, 255), 1.6); t.eli(x1 + 32 + k * 44, y1 + 32, 11, 11, None, (84, 54, 38, 255), 1.4)
        for k in range(3): q(cx - 100 + k * 74, cy + 34, cx - 44 + k * 74, cy + 62, E); [t.eli(cx - 92 + k * 74 + j * 13, cy + 48, 4, 4, (92, 130, 96, 255)) for j in range(4)]
    elif que == "escritorio": q(cx - 50, cy + 26, cx + 50, cy + 56, M); q(cx - 14, cy + 60, cx + 14, cy + 78, (70, 88, 74)); q(x1 + 12, y1 + 14, x1 + 28, y1 + 110, E); t.eli(cx + 30, cy + 40, 7, 7, (120, 180, 120, 255), (*t.tinta, 220), 1)
    elif que == "baile": t.eli(cx, cy + 6, 96, 58, None, (196, 156, 90, 220), 3); t.eli(cx, cy + 6, 74, 42, None, (196, 156, 90, 200), 2); [t.eli(x1 + 26 + k * (x2 - x1 - 52) / 3, y2 - 22, 9, 9, (92, 134, 78, 255), (*t.tinta, 200), 1) for k in range(4)]
    elif que == "hall": q(cx - 34, cy + 28, cx + 34, y2 - 6, (156, 54, 50), 1.2); [q(cx - 122 + k * 9, y1 + 12, cx - 115 + k * 9, y1 + 74, (188, 146, 100), .8) for k in range(8)]; [q(cx + 52 + k * 9, y1 + 12, cx + 59 + k * 9, y1 + 74, (188, 146, 100), .8) for k in range(8)]
    elif que == "quartos":
        n = max(2, int((x2 - x1) / 130))
        for k in range(n): a = x1 + 18 + k * (x2 - x1 - 20) / n; q(a, y1 + 16, a + 52, y1 + 82, (214, 206, 190)); q(a, y1 + 44, a + 52, y1 + 82, [(92, 108, 142), (142, 70, 66), (94, 122, 92)][k % 3]); q(a + 8, y1 + 20, a + 44, y1 + 34, (246, 244, 236))
    elif que == "plantas":
        for k in range(9): t.arvore(x1 + 30 + (k % 5) * (x2 - x1 - 60) / 4, y1 + (56 if k < 5 else y2 - y1 - 18), 34, ["palmeira", "selva", "folha"][k % 3])
        t.eli(cx, cy + 34, 34, 16, (120, 176, 186, 255), (*t.tinta, 200), 1.4)
def desenhar(c, lugares, sem):
    com = {s[0]: s for s in c["comodos"]}; fora = [l for l in lugares if l["id"] not in com]; X1, Y1, X2, Y2 = c["casa"]
    guarda = terra.rotas
    def rotas_da_casa(ls, custo, agua, costa, **k):                             # por fora, a casa é uma parede; por dentro, só as portas
        cs = custo.copy(); cs[Y1 - 26:Y2 + 26, X1 - 26:X2 + 26] = 60; return guarda(ls, cs, agua, costa, **k)
    terra.rotas = rotas_da_casa
    ligados = []; idx = {l["id"]: i for i, l in enumerate(lugares)}
    try: cc = {**c, "rotas": {**c.get("rotas", {}), "avulsos": list(com)}}; terreno, cam = terra.desenhar({**cc, "enfeites": []}, [dict(l) if l["id"] not in com else {**l, "icone": "nada", "liso": 1, "tipo": "vila"} for l in lugares], sem)
    finally: terra.rotas = guarda
    t = Tela(np.asarray(terreno, np.float32), np.random.default_rng(sem), (44, 34, 32)); t.d.rectangle([(X1 + 16) * E2, (Y1 + 20) * E2, (X2 + 24) * E2, (Y2 + 30) * E2], fill=(0, 0, 0, 80))
    for nome, x1, y1, x2, y2, piso, que in c["comodos"]:
        k = PISO[piso]; t.ret(x1, y1, x2, y2, k, 0)
        if piso in ("madeira", "escuro"):
            for y in np.arange(y1 + 12, y2, 12): t.linha([(x1, y), (x2, y)], (*t.esc(k, .8), 255), 1)
        elif piso in ("xadrez", "pedra"):
            for i, a in enumerate(np.arange(x1, x2, 26)):
                for j, e in enumerate(np.arange(y1, y2, 26)):
                    if (i + j) % 2: t.ret(a, e, min(x2, a + 26), min(y2, e + 26), t.esc(k, .78), 0)
        else: t.linha([(x1 + 16, y1 + 16), (x2 - 16, y1 + 16), (x2 - 16, y2 - 16), (x1 + 16, y2 - 16), (x1 + 16, y1 + 16)], (*t.esc(k, 1.35), 255), 2.4)
        movel(t, (x1, y1, x2, y2), que)
    for nome, x1, y1, x2, y2, *_ in c["comodos"]: t.linha([(x1, y1), (x2, y1), (x2, y2), (x1, y2), (x1, y1), (x2, y1)], (50, 38, 36, 255), 11); 
    for nome, x1, y1, x2, y2, *_ in c["comodos"]: t.linha([(x1, y1), (x2, y1), (x2, y2), (x1, y2), (x1, y1), (x2, y1)], (206, 194, 172, 255), 5)
    saida = list(cam)
    for a, b, (x, y) in c["portas"]:
        A, B = lugares[idx[a]], lugares[idx[b]];
        horiz = any(abs(y - s[k]) < 4 for s in c["comodos"] for k in (2, 4)); t.ret(x - (19 if horiz else 8), y - (8 if horiz else 19), x + (19 if horiz else 8), y + (8 if horiz else 19), (150, 100, 62), 1.2)
        saida.append((idx[a], idx[b], "estrada", suave([(A["x"], A["y"]), ((A["x"] + x) / 2, (A["y"] + y) / 2), (x, y), ((B["x"] + x) / 2, (B["y"] + y) / 2), (B["x"], B["y"])], 8)))
        if a not in com or b not in com:
            q = saida[-1][3]; F = [p for p in q if not (X1 - 4 < p[0] < X2 + 4 and Y1 - 4 < p[1] < Y2 + 4)]; t.linha(F, (92, 68, 46, 130), 7.4); t.linha(F, (226, 202, 152, 255), 4.6)
    for l in fora: t.simbolo(l["icone"], l["x"], l["y"])
    return t.img.resize((W, H), Image.LANCZOS), saida
