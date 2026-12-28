"""Desenha os mapas do mundo dos temas (menos a Fantasia Clássica, que tem o próprio script), só com código: sem IA e sem imagem de fora.
Uso: python tool/desenhar-tema.py <tema> [<tema> ...]   (numpy, scipy e Pillow). Os lugares ficam em tool/mundos/temas.py.
Grava public/mundos/<tema>.json e .webp. Os nomes não vão na imagem: o app e a TV escrevem no idioma de cada um."""
import json, os, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mundos import terra, cidade, espaco, casa
from mundos.base import W, H, slug
from mundos.temas import TEMAS

ICONE = {"templo": "templo", "estrada": "pedras", "floresta": "bosque", "deserto": "dunas", "ilha": "torre"}
def lugares_de(t):
    saida = []
    for linha in t["lugares"].strip().splitlines():
        nome, en, tipo, icone, pos, nivel, ha = [p.strip() for p in linha.split("|")]; x, y, *resto = pos.split(",")
        l = dict(id=slug(nome), tipo=tipo, x=int(x), y=int(y), nivel=int(nivel), nome=nome, en=en, ha=ha, icone=icone or ICONE.get(tipo, tipo))
        for r in resto:
            if r == "agua": l["agua"] = 1
            elif r == "liso": l["liso"] = 1
            elif r[0] == "r": l["raio"] = int(r[1:])
        saida.append(l)
    return saida
pasta = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "mundos")
lin = lambda a: "[\n" + ",\n".join("  " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in a) + "\n ]"
for tema in sys.argv[1:]:
    ini = time.time(); t = TEMAS[tema]; ls = lugares_de(t); assert len({l["id"] for l in ls}) == len(ls), "lugar repetido"
    for i, a in enumerate(ls):
        for b in ls[i + 1:]:
            if ((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2) ** .5 < 135: print("  PERTO:", tema, a["id"], b["id"])
    img, cam = {"terra": terra, "cidade": cidade, "espaco": espaco, "casa": casa}[t.get("motor", "terra")].desenhar(t, ls, t["semente"]); img.save(os.path.join(pasta, tema + ".webp"), quality=t.get("qualidade", 80), method=6)
    curva = lambda q, a, b: [[a["x"], a["y"]]] + [[round(float(x)), round(float(y))] for x, y in q[4:-3:max(1, len(q) // 14)]] + [[b["x"], b["y"]]]
    m = dict(id=tema, nome=t["nome"], en=t["en"], versao=t.get("versao", 1), largura=W, altura=H, **({"como": t["como"]} if "como" in t else {}), **({"dentro": 1} if t.get("dentro") else {}),
             lugares=[{k: v for k, v in l.items() if k in ("id", "tipo", "x", "y", "nivel", "nome", "en", "ha")} for l in ls], caminhos=[{"de": ls[a]["id"], "para": ls[b]["id"], "tipo": tp, "curva": curva(q, ls[a], ls[b])} for a, b, tp, q in cam])
    open(os.path.join(pasta, tema + ".json"), "w", encoding="utf8", newline="\n").write("{\n" + ",\n".join(f' "{k}": ' + (lin(v) if isinstance(v, list) else json.dumps(v, ensure_ascii=False)) for k, v in m.items()) + "\n}\n")
    print(tema, len(ls), "lugares,", len(cam), "caminhos,", {k: sum(c[2] == k for c in cam) for k in ("estrada", "trilha", "barco")}, f"{time.time() - ini:.0f} s")
