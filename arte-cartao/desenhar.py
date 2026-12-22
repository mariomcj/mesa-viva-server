"""
Arte fixa do cartão dos prêmios da batalha (premios.js): coroa, louros, cantos da moldura, divisor, faixa do Herói,
letreiros do topo e os emblemas de cada título. Roda só na máquina de desenvolvimento (Python + Pillow + numpy);
os PNGs que saem daqui vão no repositório e o servidor só os sobrepõe com o ffmpeg (sem IA).

    python arte-cartao/desenhar.py [pasta-da-fonte-serifada.ttf]
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
S = 4  # supersampling: desenha 4x maior e reduz (bordas lisas)
FONTE = sys.argv[1] if len(sys.argv) > 1 else "C:/Windows/Fonts/BOOKOSB.TTF"

OURO_CLARO = (255, 240, 178)
OURO = (242, 193, 78)
OURO_FUNDO = (164, 106, 22)
CONTORNO = (58, 32, 8)


def mascara(w, h):
    m = Image.new("L", (w * S, h * S), 0)
    return m, ImageDraw.Draw(m)


def degrade_vertical(w, h, cores, y0=0.0, y1=1.0):
    """Imagem RGB com um degradê vertical por várias cores (0..1 em [y0, y1])."""
    ys = np.clip((np.linspace(0, 1, h)[:, None] - y0) / max(1e-6, y1 - y0), 0, 1)
    pos = np.linspace(0, 1, len(cores))
    canais = [np.interp(ys, pos, [c[k] for c in cores]) for k in range(3)]
    arr = np.stack([np.repeat(c, w, axis=1) for c in canais], axis=2)
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def ouro(w, h, brilho=True):
    img = degrade_vertical(w, h, [OURO_CLARO, OURO, (214, 152, 44), OURO_FUNDO])
    if brilho:  # um reflexo diagonal claro
        yy, xx = np.mgrid[0:h, 0:w]
        faixa = np.exp(-(((xx * 0.55 + yy) / max(w, h) - 0.42) ** 2) / 0.004)
        arr = np.asarray(img).astype(float)
        arr = arr + (255 - arr) * (faixa[..., None] * 0.45)
        img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
    return img


def compor(base, m, preenchimento, contorno=CONTORNO, grossura=2, sombra=True):
    """Pinta a forma `m` (máscara em escala S) sobre `base` (RGBA, escala S) com contorno e uma sombra leve."""
    W, H = base.size
    if sombra:
        sm = m.filter(ImageFilter.MaxFilter(1 + 2 * (grossura * S // 2 * 2 // 2 + 1))).filter(ImageFilter.GaussianBlur(3 * S))
        camada = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        camada.putalpha(sm.point(lambda v: int(v * 0.55)))
        desloc = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        desloc.paste(camada, (0, 2 * S))
        base.alpha_composite(desloc)
    if grossura:
        k = 2 * grossura * S + 1
        borda = m.filter(ImageFilter.MaxFilter(k if k % 2 else k + 1))
        cor = Image.new("RGBA", (W, H), contorno + (255,))
        cor.putalpha(borda)
        base.alpha_composite(cor)
    if isinstance(preenchimento, tuple):
        preenchimento = Image.new("RGB", (W, H), preenchimento)
    elif preenchimento.size != (W, H):
        preenchimento = preenchimento.resize((W, H))
    p = preenchimento.convert("RGBA")
    p.putalpha(m)
    base.alpha_composite(p)


def reduzir(img, w, h):
    return img.resize((w, h), Image.LANCZOS)


def salvar(img, nome):
    img.save(os.path.join(AQUI, nome), optimize=True)
    print("ok", nome, img.size)


# ── Coroa ──

def coroa():
    w, h = 320, 236
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    m, d = mascara(w, h)
    q = lambda pts: [(x * S, y * S) for x, y in pts]
    # o corpo: base curva e cinco pontas (a do meio mais alta)
    topo_base = 150
    pts = [(38, 190), (30, topo_base - 6), (22, 72), (78, 128), (104, 52), (132, 116), (160, 22), (188, 116), (216, 52),
           (242, 128), (298, 72), (290, topo_base - 6), (282, 190)]
    d.polygon(q(pts), fill=255)
    d.chord(q([(38, 168), (282, 212)]), 0, 180, fill=255)
    compor(base, m, ouro(w * S, h * S), grossura=3)
    # a faixa da base, mais escura, com os frisos
    m2, d2 = mascara(w, h)
    d2.polygon(q([(36, 150), (284, 150), (284, 192), (36, 192)]), fill=255)
    d2.chord(q([(36, 172), (284, 214)]), 0, 180, fill=255)
    d2.chord(q([(36, 132), (284, 168)]), 0, 180, fill=0)
    faixa = degrade_vertical(w * S, h * S, [(250, 214, 120), (205, 140, 36), (140, 86, 14)], 0.6, 0.92)
    compor(base, m2, faixa, grossura=2, sombra=False)
    # bolas nas pontas
    for cx, cy, r in [(22, 66, 13), (104, 46, 12), (160, 16, 15), (216, 46, 12), (298, 66, 13)]:
        mb, db = mascara(w, h)
        db.ellipse(q([(cx - r, cy - r), (cx + r, cy + r)]), fill=255)
        compor(base, mb, ouro(w * S, h * S), grossura=2, sombra=False)
    # pedras: rubi no meio, safiras e esmeraldas dos lados
    def pedra(cx, cy, rx, ry, cor, clara):
        mp, dp = mascara(w, h)
        dp.ellipse(q([(cx - rx, cy - ry), (cx + rx, cy + ry)]), fill=255)
        compor(base, mp, degrade_vertical(w * S, h * S, [clara, cor, tuple(int(c * 0.45) for c in cor)], (cy - ry) / h, (cy + ry) / h),
               contorno=(40, 20, 6), grossura=2, sombra=False)
        mr, dr = mascara(w, h)
        dr.ellipse(q([(cx - rx * 0.55, cy - ry * 0.7), (cx - rx * 0.05, cy - ry * 0.2)]), fill=200)
        compor(base, mr, (255, 255, 255), grossura=0, sombra=False)
    pedra(160, 172, 20, 15, (200, 24, 40), (255, 140, 150))
    pedra(94, 172, 12, 11, (30, 90, 210), (150, 200, 255))
    pedra(226, 172, 12, 11, (30, 90, 210), (150, 200, 255))
    pedra(56, 174, 8, 8, (20, 150, 80), (150, 240, 180))
    pedra(264, 174, 8, 8, (20, 150, 80), (150, 240, 180))
    pedra(160, 96, 11, 13, (200, 24, 40), (255, 140, 150))
    salvar(reduzir(base, w, h), "coroa.png")


# ── Louros: dois ramos em volta do retrato do Herói (feitos para um retrato de 300 px) ──

def folha(d, cx, cy, ang, comp, larg, cor=255):
    pts = []
    for i in range(21):
        t = i / 20
        pts.append((t * comp, math.sin(math.pi * t) ** 0.8 * larg / 2))
    pts += [(t, -y) for t, y in reversed(pts)]
    c, s = math.cos(ang), math.sin(ang)
    d.polygon([((cx + x * c - y * s) * S, (cy + x * s + y * c) * S) for x, y in pts], fill=cor)


def louros():
    w, h = 520, 440
    cx, cy, R = w / 2, 196, 186
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    for lado in (-1, 1):
        m, d = mascara(w, h)
        # o galho: um arco de baixo (perto do meio) até em cima
        galho = []
        for i in range(60):
            a = math.radians(100 - i * 2.7)  # de baixo para cima
            galho.append((cx + lado * R * math.cos(a) * -1 if False else cx - lado * R * math.cos(math.radians(90 + (i * 2.7 - 10))), cy + R * math.sin(math.radians(90 + (i * 2.7 - 10)))))
        d.line([(x * S, y * S) for x, y in galho], fill=255, width=5 * S)
        # folhas dos dois lados do galho, maiores embaixo
        for k in range(12):
            graus = 90 + (k * 12.5 + 6)
            a = math.radians(graus)
            px, py = cx - lado * R * math.cos(a), cy + R * math.sin(a)
            tang = math.atan2(R * math.cos(a), lado * R * math.sin(a))  # direção do galho, subindo
            tam = 62 - k * 2.2
            for fora in (1, -1):
                ang = tang + fora * lado * math.radians(38) + (math.pi if False else 0)
                folha(d, px, py, -ang if False else ang, tam, tam * 0.42)
        compor(base, m, ouro(w * S, h * S, brilho=False), grossura=2)
        # a nervura das folhas, um tom mais escuro
    salvar(reduzir(base, w, h), "louros.png")


# ── Canto da moldura (o de cima, à esquerda; os outros são espelhados no ffmpeg) ──

def canto():
    w = h = 190
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    m, d = mascara(w, h)
    # duas linhas em L (a de fora mais grossa), com uma folha na ponta de cada braço
    d.line([(16 * S, 178 * S), (16 * S, 16 * S), (178 * S, 16 * S)], fill=255, width=6 * S, joint="curve")
    d.line([(32 * S, 132 * S), (32 * S, 32 * S), (132 * S, 32 * S)], fill=255, width=3 * S, joint="curve")
    folha(d, 16, 172, math.pi / 2, 22, 12)
    folha(d, 172, 16, 0, 22, 12)
    folha(d, 32, 128, math.pi / 2, 18, 10)
    folha(d, 128, 32, 0, 18, 10)
    # o leque de arcos no canto, entre as linhas
    for r in (26, 40, 54):
        d.arc([(32 - r) * S, (32 - r) * S, (32 + r) * S, (32 + r) * S], 0, 90, fill=255, width=3 * S)
    for a in (15, 45, 75):
        x, y = 32 + 56 * math.cos(math.radians(a)), 32 + 56 * math.sin(math.radians(a))
        d.ellipse([(x - 5) * S, (y - 5) * S, (x + 5) * S, (y + 5) * S], fill=255)
    # a roseta no vértice
    d.polygon([(16 * S, -2 * S), (34 * S, 16 * S), (16 * S, 34 * S), (-2 * S, 16 * S)], fill=255)
    compor(base, m, ouro(w * S, h * S), grossura=1)
    m, d = mascara(w, h)
    d.ellipse([9 * S, 9 * S, 23 * S, 23 * S], fill=255)
    compor(base, m, degrade_vertical(w * S, h * S, [(255, 140, 150), (200, 24, 40), (90, 10, 18)], 9 / h, 23 / h), contorno=(40, 20, 6), grossura=1, sombra=False)
    salvar(reduzir(base, w, h), "canto.png")


# ── Divisor: linha que some nas pontas, com o losango no meio ──

def divisor():
    w, h = 640, 34
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    m, d = mascara(w, h)
    d.rectangle([20 * S, 15 * S, (w - 20) * S, 19 * S], fill=255)
    d.polygon([((w / 2) * S, 2 * S), ((w / 2 + 15) * S, 17 * S), ((w / 2) * S, 32 * S), ((w / 2 - 15) * S, 17 * S)], fill=255)
    for dx in (-34, 34):
        d.ellipse([((w / 2 + dx) - 5) * S, 12 * S, ((w / 2 + dx) + 5) * S, 22 * S], fill=255)
    # some nas pontas
    xs = np.abs(np.linspace(-1, 1, w * S))
    fade = np.clip((1 - xs) / 0.45, 0, 1)
    arr = (np.asarray(m).astype(float) * fade[None, :]).astype(np.uint8)
    m = Image.fromarray(arr, "L")
    compor(base, m, ouro(w * S, h * S, brilho=False), grossura=0, sombra=False)
    salvar(reduzir(base, w, h), "divisor.png")


# ── Faixa do Herói (o texto vai por cima, no ffmpeg) ──

def faixa():
    w, h = 700, 120
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    q = lambda pts: [(x * S, y * S) for x, y in pts]
    escuro = degrade_vertical(w * S, h * S, [(120, 22, 26), (70, 10, 14)])
    # as pontas de trás, com o corte em V
    for lado in (-1, 1):
        m, d = mascara(w, h)
        x0 = 0 if lado < 0 else w
        pts = [(x0 + lado * -150, 34), (x0 - lado * 4, 34), (x0 + lado * -40, 70), (x0 - lado * 4, 106), (x0 + lado * -150, 106)]
        d.polygon(q(pts), fill=255)
        compor(base, m, escuro, contorno=(40, 8, 6), grossura=2)
        # a dobra
        m, d = mascara(w, h)
        xi = 104 if lado < 0 else w - 104
        d.polygon(q([(xi, 92), (xi - lado * 44, 106), (xi, 106)]), fill=255)
        compor(base, m, (46, 4, 6), contorno=(30, 4, 4), grossura=1, sombra=False)
    # o meio
    m, d = mascara(w, h)
    d.polygon(q([(104, 14), (w - 104, 14), (w - 104, 92), (104, 92)]), fill=255)
    meio = degrade_vertical(w * S, h * S, [(214, 58, 52), (170, 30, 32), (112, 16, 20)], 14 / h, 92 / h)
    compor(base, m, meio, contorno=(46, 8, 6), grossura=2)
    # frisos dourados em cima e embaixo
    for y in (20, 82):
        m, d = mascara(w, h)
        d.rectangle(q([(108, y), (w - 108, y + 4)]), fill=255)
        compor(base, m, ouro(w * S, h * S, brilho=False), grossura=0, sombra=False)
    salvar(reduzir(base, w, h), "faixa.png")


# ── Letreiros do topo, em ouro ──

def letreiro(texto, nome, tam=118):
    fonte = ImageFont.truetype(FONTE, tam * S)
    caixa = fonte.getbbox(texto)
    tw, th = caixa[2] - caixa[0], caixa[3] - caixa[1]
    pad = 16
    w, h = tw // S + 2 * pad, th // S + 2 * pad
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    m, d = mascara(w, h)
    d.text((pad * S - caixa[0], pad * S - caixa[1]), texto, font=fonte, fill=255)
    g = degrade_vertical(w * S, h * S, [(255, 248, 210), (255, 222, 120), (232, 168, 52), (176, 104, 18), (238, 190, 90)], pad / h, 1 - pad / h)
    compor(base, m, g, contorno=(48, 24, 6), grossura=3)
    # um brilho fino na parte de cima das letras
    salvar(reduzir(base, w, h), nome)


# ── Emblemas dos títulos: medalhão colorido com o desenho em creme ──

CREME = (252, 242, 214)


def emblema(nome, cor, desenho):
    w = h = 112
    base = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    m, d = mascara(w, h)
    d.ellipse([4 * S, 4 * S, (w - 4) * S, (h - 4) * S], fill=255)
    compor(base, m, ouro(w * S, h * S), grossura=2)
    m, d = mascara(w, h)
    d.ellipse([12 * S, 12 * S, (w - 12) * S, (h - 12) * S], fill=255)
    clara = tuple(min(255, int(c * 1.5 + 30)) for c in cor)
    funda = tuple(int(c * 0.45) for c in cor)
    compor(base, m, degrade_vertical(w * S, h * S, [clara, cor, funda], 0.1, 0.9), contorno=(30, 16, 6), grossura=1, sombra=False)
    m, d = mascara(w, h)
    k = S * (w - 32) / 100.0
    off = 16 * S
    P = lambda pts: [(off + x * k, off + y * k) for x, y in pts]
    furos = desenho(d, P, k, off)
    if furos:
        d2 = ImageDraw.Draw(m)
        for f in furos:
            f(d2, P, k, off)
    compor(base, m, CREME, contorno=(28, 14, 4), grossura=1, sombra=False)
    salvar(reduzir(base, w, h), os.path.join("emblemas", f"{nome}.png"))


def el(d, P, cx, cy, rx, ry, fill=255):
    (x0, y0), (x1, y1) = P([(cx - rx, cy - ry), (cx + rx, cy + ry)])
    d.ellipse([x0, y0, x1, y1], fill=fill)


def g_coroa(d, P, k, o):
    d.polygon(P([(12, 78), (8, 30), (30, 52), (50, 18), (70, 52), (92, 30), (88, 78)]), fill=255)
    d.rectangle(P([(12, 80), (88, 90)])[0] + P([(88, 90)])[0], fill=255)
    for cx, cy in [(8, 26), (50, 14), (92, 26)]:
        el(d, P, cx, cy, 7, 7)


def g_caveira(d, P, k, o):
    el(d, P, 50, 42, 36, 34)
    d.rounded_rectangle(P([(28, 58), (72, 88)])[0] + P([(72, 88)])[0], radius=6 * k, fill=255)
    return [lambda d2, P, k, o: (el(d2, P, 36, 46, 10, 11, 0), el(d2, P, 64, 46, 10, 11, 0),
                                 d2.polygon(P([(50, 58), (44, 70), (56, 70)]), fill=0),
                                 [d2.rectangle(P([(x, 78), (x + 3, 90)])[0] + P([(x + 3, 90)])[0], fill=0) for x in (38, 48.5, 59)])]


def g_coracao(d, P, k, o):
    el(d, P, 31, 36, 22, 22)
    el(d, P, 69, 36, 22, 22)
    d.polygon(P([(10, 44), (90, 44), (50, 90)]), fill=255)
    return [lambda d2, P, k, o: (d2.rectangle(P([(45, 28), (55, 66)])[0] + P([(55, 66)])[0], fill=0),
                                 d2.rectangle(P([(31, 42), (69, 52)])[0] + P([(69, 52)])[0], fill=0))]


def g_martelo(d, P, k, o):
    d.polygon(P([(14, 18), (62, 18), (68, 24), (68, 44), (62, 50), (14, 50), (8, 44), (8, 24)]), fill=255)
    d.polygon(P([(32, 50), (44, 50), (48, 94), (28, 94)]), fill=255)


def g_adaga(d, P, k, o):
    d.polygon(P([(42, 8), (58, 8), (58, 22), (42, 22)]), fill=255)
    el(d, P, 50, 6, 7, 6)
    d.polygon(P([(20, 26), (80, 26), (80, 34), (20, 34)]), fill=255)
    d.polygon(P([(40, 36), (60, 36), (50, 96)]), fill=255)


def g_estrela(d, P, k, o):
    pts = []
    for i in range(16):
        a = math.pi / 8 * i - math.pi / 2
        r = 46 if i % 2 == 0 else 20
        pts.append((50 + r * math.cos(a), 50 + r * math.sin(a)))
    d.polygon(P(pts), fill=255)


def g_escudo(d, P, k, o):
    d.polygon(P([(12, 10), (88, 10), (88, 46), (78, 70), (50, 94), (22, 70), (12, 46)]), fill=255)
    return [lambda d2, P, k, o: d2.polygon(P([(46, 18), (54, 18), (54, 80), (50, 84), (46, 80)]), fill=0),
            lambda d2, P, k, o: d2.polygon(P([(20, 36), (80, 36), (80, 44), (20, 44)]), fill=0)]


def g_raio(d, P, k, o):
    d.polygon(P([(58, 4), (20, 56), (46, 56), (36, 96), (80, 38), (54, 38), (66, 4)]), fill=255)


def g_corrente(d, P, k, o):
    # três elos em diagonal: os das pontas de frente (vazados), o do meio de lado (uma barra que liga os dois)
    for cx, cy in [(25, 75), (75, 25)]:
        a, b = (cx - 9, cy + 9), (cx + 9, cy - 9)
        d.line(P([a, b]), fill=255, width=int(30 * k))
        el(d, P, a[0], a[1], 15, 15)
        el(d, P, b[0], b[1], 15, 15)
        d.line(P([a, b]), fill=0, width=int(12 * k))
        el(d, P, a[0], a[1], 6, 6, 0)
        el(d, P, b[0], b[1], 6, 6, 0)
    d.line(P([(36, 64), (64, 36)]), fill=255, width=int(11 * k))
    el(d, P, 36, 64, 5.5, 5.5)
    el(d, P, 64, 36, 5.5, 5.5)


def g_olho(d, P, k, o):
    pts = [(6 + 88 * i / 30, 50 - 34 * math.sin(math.pi * i / 30)) for i in range(31)]
    pts += [(6 + 88 * i / 30, 50 + 34 * math.sin(math.pi * i / 30)) for i in range(30, -1, -1)]
    d.polygon(P(pts), fill=255)
    return [lambda d2, P, k, o: el(d2, P, 50, 50, 20, 20, 0), lambda d2, P, k, o: el(d2, P, 50, 50, 11, 11, 255),
            lambda d2, P, k, o: el(d2, P, 45, 45, 4, 4, 0)]


def g_fantasma(d, P, k, o):
    el(d, P, 50, 40, 34, 34)
    pts = [(16, 40), (84, 40), (84, 92)]
    for i in range(7):
        x = 84 - i * (68 / 6)
        pts.append((x, 92 if i % 2 == 0 else 80))
    pts.append((16, 40))
    d.polygon(P(pts), fill=255)
    return [lambda d2, P, k, o: (el(d2, P, 38, 42, 7, 10, 0), el(d2, P, 62, 42, 7, 10, 0), el(d2, P, 50, 64, 8, 8, 0))]


def bezier(p0, p1, p2, p3, n=24):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * e for a, b, c, e in zip(p0, p1, p2, p3))
            for t in (i / n for i in range(n + 1))]


def g_chama(d, P, k, o):
    # a chama: fundo redondo, os lados subindo em S até a ponta, e uma língua menor à direita
    fundo = [(50 + 30 * math.cos(math.radians(a)), 66 + 28 * math.sin(math.radians(a))) for a in range(0, 181, 10)]
    esquerda = bezier((20, 66), (14, 44), (36, 34), (44, 4))
    direita = bezier((44, 4), (66, 26), (88, 40), (80, 66))
    d.polygon(P(fundo + esquerda + direita), fill=255)
    d.polygon(P(bezier((72, 44), (82, 34), (86, 26), (84, 14)) + bezier((84, 14), (96, 34), (92, 52), (80, 62))), fill=255)
    return [lambda d2, P, k, o: d2.polygon(P([(50 + 14 * math.cos(math.radians(a)), 74 + 13 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
                                                + bezier((36, 74), (36, 62), (46, 56), (48, 40)) + bezier((48, 40), (58, 54), (66, 62), (64, 74))), fill=0)]


def g_d20(d, P, k, o):
    hexa = [(50 + 44 * math.cos(math.radians(90 + 60 * i)), 50 - 44 * math.sin(math.radians(90 + 60 * i))) for i in range(6)]
    d.polygon(P(hexa), fill=255)
    tri = [(50, 22), (76, 66), (24, 66)]
    return [lambda d2, P, k, o: d2.line(P(tri + [tri[0]]), fill=0, width=int(5 * k)),
            lambda d2, P, k, o: [d2.line(P([a, b]), fill=0, width=int(4 * k)) for a, b in
                                 [(tri[0], hexa[0]), (tri[1], hexa[4]), (tri[1], hexa[5]), (tri[2], hexa[2]), (tri[2], hexa[1]), (tri[0], hexa[1]), (tri[0], hexa[5]), (tri[1], hexa[3]), (tri[2], hexa[3])]]]


def g_alvo(d, P, k, o):
    el(d, P, 46, 54, 40, 40)
    return [lambda d2, P, k, o: el(d2, P, 46, 54, 30, 30, 0), lambda d2, P, k, o: el(d2, P, 46, 54, 21, 21, 255),
            lambda d2, P, k, o: el(d2, P, 46, 54, 11, 11, 0), lambda d2, P, k, o: el(d2, P, 46, 54, 5, 5, 255),
            lambda d2, P, k, o: d2.line(P([(48, 52), (90, 10)]), fill=255, width=int(6 * k)),
            lambda d2, P, k, o: d2.polygon(P([(96, 4), (96, 22), (88, 14), (78, 4)]), fill=255)]


def g_ampulheta(d, P, k, o):
    d.rectangle(P([(16, 6), (84, 16)])[0] + P([(84, 16)])[0], fill=255)
    d.rectangle(P([(16, 84), (84, 94)])[0] + P([(84, 94)])[0], fill=255)
    d.polygon(P([(24, 16), (76, 16), (54, 50), (76, 84), (24, 84), (46, 50)]), fill=255)
    return [lambda d2, P, k, o: d2.polygon(P([(32, 22), (68, 22), (50, 44)]), fill=0),
            lambda d2, P, k, o: d2.polygon(P([(50, 58), (66, 78), (34, 78)]), fill=0),
            lambda d2, P, k, o: d2.polygon(P([(50, 64), (60, 78), (40, 78)]), fill=255)]


def g_pena(d, P, k, o):
    pts = []
    for i in range(41):
        t = i / 40
        x = 14 + 72 * t
        y = 86 - 72 * t
        lar = 18 * math.sin(math.pi * t) ** 0.7
        pts.append((x - lar * 0.7, y - lar * 0.7))
    for i in range(40, -1, -1):
        t = i / 40
        x = 14 + 72 * t
        y = 86 - 72 * t
        lar = 18 * math.sin(math.pi * t) ** 0.7
        pts.append((x + lar * 0.7, y + lar * 0.7))
    d.polygon(P(pts), fill=255)
    d.line(P([(6, 94), (30, 70)]), fill=255, width=int(5 * k))
    return [lambda d2, P, k, o: d2.line(P([(20, 80), (84, 16)]), fill=0, width=int(3 * k)),
            lambda d2, P, k, o: [d2.line(P([(30 + j * 12, 70 - j * 12), (30 + j * 12 + 10, 70 - j * 12 + 6)]), fill=0, width=int(3 * k)) for j in range(4)]]


def g_bandeira(d, P, k, o):
    d.rectangle(P([(16, 6), (24, 96)])[0] + P([(24, 96)])[0], fill=255)
    pts = [(24, 12)] + [(24 + 64 * i / 20, 12 + 6 * math.sin(math.pi * 2 * i / 20)) for i in range(21)]
    pts += [(24 + 64 * i / 20, 54 + 6 * math.sin(math.pi * 2 * i / 20)) for i in range(20, -1, -1)]
    d.polygon(P(pts), fill=255)


def g_espada(d, P, k, o):
    d.polygon(P([(44, 64), (44, 16), (50, 4), (56, 16), (56, 64)]), fill=255)
    d.rectangle(P([(24, 64), (76, 72)])[0] + P([(76, 72)])[0], fill=255)
    d.rectangle(P([(45, 72), (55, 90)])[0] + P([(55, 90)])[0], fill=255)
    el(d, P, 50, 93, 7, 6)


EMBLEMAS = [
    ("heroi", (196, 134, 20), g_coroa), ("ceifador", (110, 24, 30), g_caveira), ("anjo", (36, 130, 82), g_coracao),
    ("mao_pesada", (168, 52, 30), g_martelo), ("misericordia", (130, 20, 40), g_adaga), ("golpe_do_dia", (200, 96, 20), g_estrela),
    ("muralha", (40, 82, 150), g_escudo), ("tempestade", (64, 54, 160), g_raio), ("amarras", (96, 60, 130), g_corrente),
    ("sentinela", (26, 110, 120), g_olho), ("terror", (70, 30, 90), g_fantasma), ("fenix", (210, 70, 20), g_chama),
    ("abencoado", (200, 150, 30), g_d20), ("olho_de_aguia", (50, 120, 60), g_alvo), ("por_um_fio", (140, 70, 40), g_ampulheta),
    ("intocavel", (60, 140, 190), g_pena), ("amaldicoado", (60, 24, 80), g_d20), ("pacifista", (90, 110, 130), g_bandeira),
    ("escudeiro", (100, 100, 112), g_espada),
]


if __name__ == "__main__":
    os.makedirs(os.path.join(AQUI, "emblemas"), exist_ok=True)
    coroa()
    louros()
    canto()
    divisor()
    faixa()
    letreiro("VITÓRIA!", "titulo-vitoria-pt.png")
    letreiro("VICTORY!", "titulo-vitoria-en.png")
    letreiro("A LUTA ACABOU", "titulo-fim-pt.png", 92)
    letreiro("THE FIGHT IS OVER", "titulo-fim-en.png", 84)
    for nome, cor, desenho in EMBLEMAS:
        emblema(nome, cor, desenho)
