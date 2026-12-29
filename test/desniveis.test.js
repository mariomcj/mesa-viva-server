/** Desníveis: o terreno alto de toda luta e os andares da masmorra (escadas entre as salas). */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../mapa"), M = require("../masmorra");

const combate = () => ({ ordem: [{ id: "u1", tipo: "pj" }, { id: "u2", tipo: "pj" }, { id: "i1", tipo: "ini" }], inimigos: [{ id: "i1", nome: "Lobo" }] });
const altos = (m) => m.terreno.filter((t) => t.tipo === "alto");

test("toda luta tem um terreno alto, fora das largadas, e quem está no mapa continua alcançável", () => {
  let com = 0;
  for (let s = 1; s <= 200; s++) {
    const c = combate(), cena = ["uma taverna cheia", "a floresta escura", "a cripta", "a praça da vila"][s % 4];
    G.prepararCombate(c, { mapa: null }, { cena, rng: G.rngComSemente(s) });
    const l = altos(c.mapa); if (l.length) com++;
    for (const t of l) assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.l <= c.mapa.colunas && t.y + t.a <= c.mapa.linhas);
    assert.ok(G.conectado(c.mapa, c.posicoes), `semente ${s}: alguém ficou isolado`);
  }
  assert.ok(com >= 180, `só ${com} de 200 lutas tiveram terreno alto`);
});

test("o terreno alto do Mestre fica como veio; o sorteado só usa casas livres", () => {
  const dele = { colunas: 10, linhas: 10, terreno: [{ tipo: "alto", x: 4, y: 4, l: 2, a: 2, nome: "Colina" }] };
  assert.deepEqual(G.garantirAlto(structuredClone(dele), { rng: () => 0 }), dele);
  const m = { colunas: 10, linhas: 10, terreno: [{ tipo: "parede", x: 0, y: 3, l: 3, a: 4, nome: "Muro" }] };
  const [a] = altos(G.garantirAlto(m, { cena: "a floresta", rng: () => 0 }));
  assert.ok(a && a.x >= 3 && a.y >= 3 && a.y + a.a <= 7, JSON.stringify(a));
});

test("masmorra: há escadas entre as salas, e cada corredor liga as duas alturas sem pular nenhuma casa", () => {
  const tipos = [...M.TIPOS], por = {};
  for (let i = 0; i < 120; i++) {
    const m = M.gerar("t" + i, tipos[i % tipos.length], 1 + (i % 12)), n = M.niveis(m);
    assert.equal(n.size, m.salas.length); assert.equal(n.get(m.salas[0].id), 0);
    assert.deepEqual([...M.niveis(m)], [...n], "o nível não pode mudar de uma leitura para a outra");
    for (const k of m.ligacoes) {
      const a = n.get(k.de), b = n.get(k.para), d = Math.abs(a - b), e = k.lado === "l" ? 0 : 1; por[Math.min(d, 2)] = (por[Math.min(d, 2)] || 0) + 1;
      const t = M.trechos(k, a, b).sort((p, q) => p[e] - q[e]), casas = (l) => { const c = new Set(); for (const [x, y, w, h] of l) for (let j = y; j < y + h; j++) for (let q = x; q < x + w; q++) c.add(q + "," + j); return c; };
      assert.deepEqual(casas(t), new Set([...casas(k.caixas)].filter((c) => casas(t).has(c)))); assert.equal(casas(t).size, casas(k.caixas).size);
      assert.ok(Math.abs(t[0][4] - a) < 1e-9 && Math.abs(t.at(-1)[5] - b) < 1e-9);
    }
  }
  assert.ok(por[1] > 5 * (por[0] || 0) && (por[2] || 0) < por[1] / 50, JSON.stringify(por));
});
