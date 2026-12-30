/**
 * Chefe único, regras sem banco: quem conta como chefe, a luta que não o copia, os golpes de quem luta sozinho,
 * os passos divididos entre os golpes e o equilíbrio. Rodar: npm test
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const MP = require("../mapa");
const E = require("../encontros");
const B = require("../balanco");

const dragao = { nome: "Vermithrax", tipo: "dragão", pv: 90, ca: 15, ataque: 6, dano: "2d8+4" };
const nomes = (l, n = 4, nivel = 5) => R.escalarEncontro(l, n, nivel).map((i) => i.nome);
const chefes = (l, n = 4, nivel = 1) => [...E.chefesDaLuta(l, n, nivel)].map((i) => i.nome);
const heroi = (uid, pv = 500) => { const f = R.normalizarFicha({ nome: uid.toUpperCase(), classe: "Guerreiro", raca: "Humano", ca: 10, ataques: [{ nome: "Espada", bonus: 5, dano: "1d8+3" }] }, uid); f.pvMax = pv; f.pv = pv; return f; };

test("chefe: pela marca do Mestre, pela espécie, pelo título, pela vida e quando vem sozinho com a vida de um grupo", () => {
  assert.deepEqual(chefes([{ nome: "Grisalho", tipo: "lobo", pv: 9, chefe: true }, { nome: "Lobo", tipo: "lobo", pv: 9 }]), ["Grisalho"]);
  assert.deepEqual(chefes([dragao, { nome: "Kobold", tipo: "kobold", pv: 60 }]), ["Vermithrax"]);
  assert.deepEqual(chefes([{ nome: "Capitão Voss", tipo: "pirata", pv: 8 }, { nome: "Pirata", tipo: "pirata", pv: 7 }]), ["Capitão Voss"]);
  assert.deepEqual(chefes([{ nome: "Bruta", tipo: "ogro", pv: 40 }, { nome: "Goblin", tipo: "goblin", pv: 7 }, { nome: "Goblin 2", tipo: "goblin", pv: 7 }]), ["Bruta"]);
  assert.deepEqual(chefes([{ nome: "Grok", tipo: "ogro", pv: 90 }], 4, 5), ["Grok"]);
  // inimigo comum não é chefe: nem o mais forte do bando, nem quem só cita um rei, nem uma marca que não é true
  assert.deepEqual(chefes([{ nome: "Bruto", tipo: "capanga", pv: 12 }, { nome: "Capanga", tipo: "capanga", pv: 7 }]), []);
  assert.deepEqual(chefes([{ nome: "Guarda do Rei", tipo: "soldado", pv: 10, chefe: "sim" }]), []);
  assert.deepEqual(chefes([{ nome: "Lobo", pv: 7 }]), []);
  assert.deepEqual(chefes([{ nome: "Lobo", pv: 10 }], 1), [], "um herói só contra um inimigo só é uma luta comum");
  assert.deepEqual(chefes([{ nome: 5, tipo: null }]), []);
});

test("chefe: nunca é copiado; quem faz número são os capangas", () => {
  assert.deepEqual(nomes([dragao]), ["Vermithrax"]);
  assert.deepEqual(nomes([dragao, { nome: "Cultista", tipo: "cultista", pv: 20 }]), ["Vermithrax", "Cultista", "Cultista II", "Cultista III", "Cultista IV"]);
  assert.deepEqual(nomes([{ ...dragao, nome: "Presa" }, { ...dragao, nome: "Garra" }]), ["Presa", "Garra"]);
  assert.deepEqual(nomes([{ nome: "Lobo", tipo: "lobo", pv: 10 }]).length, 5, "o bando de inimigos comuns continua completando");
  // lista grande demais: o chefe marcado fica, mesmo com pouca vida
  const muitos = Array.from({ length: 12 }, (_, i) => ({ nome: `Orc ${i}`, tipo: "orc", pv: 30 }));
  assert.ok(nomes([...muitos, { nome: "Zarok", tipo: "xamã", pv: 9, chefe: true }]).includes("Zarok"));
});

test("chefe sozinho: golpes pelo tamanho do grupo; o Mestre não decide isso", () => {
  assert.deepEqual([1, 2, 3, 4, 6, 10, 20].map((n) => R.golpesDoChefe(n, 5)), [1, 1, 1, 2, 3, 5, 5]);
  assert.deepEqual([1, 4, 6].map((n) => R.golpesDoChefe(n, 1)), [1, 1, 2]);
  assert.equal(R.escalarEncontro([{ ...dragao, golpes: 9 }], 4, 5)[0].golpes, 2);
  const com = R.escalarEncontro([{ ...dragao, golpes: 9 }, { nome: "Cultista", tipo: "cultista", pv: 20, golpes: 3 }], 4, 5);
  assert.ok(com.every((i) => i.golpes === undefined), "com capangas, um golpe cada");
  const c = R.iniciarCombate([heroi("a")], R.escalarEncontro([dragao], 4, 5));
  assert.deepEqual([c.inimigos[0].chefe, c.inimigos[0].golpes], [true, 2]);
  assert.equal(R.criarInimigo("ini_9", { ...dragao, golpes: 9 }).golpes, undefined, "reforço mandado pelo Mestre não ganha golpes");
  const comum = R.criarInimigo("ini_0", { nome: "Lobo", pv: 7 });
  assert.ok(!("chefe" in comum) && !("golpes" in comum), "o inimigo comum continua igual");
});

const luta = (golpes) => ({ rodada: 1, vez: 0, ordem: [{ id: "a", tipo: "pj" }, { id: "b", tipo: "pj" }, { id: "d", tipo: "ini" }],
  inimigos: [{ id: "d", nome: "Vermithrax", pv: 90, pvMax: 90, ca: 15, ataque: 50, dano: "1d4", chefe: true, golpes }] });
/** Sem o 1 natural, que erra até com bônus 50: o dado fica sempre no meio. */
const semErro = (f) => { const antes = Math.random; Math.random = () => .5; try { return f(); } finally { Math.random = antes; } };
const ataques = (o) => o.filter((x) => /^Vermithrax ataca/.test(x.linha)).length;

test("chefe sozinho: os golpes saem um por vez, e condições e moral só rodam no começo do turno", () => {
  const c = luta(3), fichas = { a: heroi("a"), b: heroi("b") };
  let comecos = 0, morais = 0; const op = { umInimigo: true, bloco: false, inicioDoTurno: (q, tipo) => { if (tipo === "ini") comecos++; return {}; }, foge: () => { morais++; return false; } };
  c.vez = 1;
  const passos = [R.passarVez(c, fichas, "b", op)];
  while (passos.at(-1).maisInimigos && passos.length < 9) passos.push(R.passarVez(JSON.parse(JSON.stringify(c)) && c, fichas, null, op));
  assert.deepEqual(passos.map(ataques), [1, 1, 1]);
  assert.deepEqual([comecos, morais, c.golpes, R.vezAtual(c).id, c.rodada], [1, 1, undefined, "a", 2]);
  // sem pausa (todos de uma vez), dá no mesmo
  const c2 = luta(5); c2.vez = 1;
  assert.equal(ataques(R.passarVez(c2, fichas, "b", { bloco: false })), 5);
  assert.equal(R.vezAtual(c2).id, "a");
});

test("chefe sozinho: quem cai não apanha de novo, e com todos no chão ele para", () => {
  const c = luta(5), fichas = { a: heroi("a", 1), b: heroi("b", 1) }; c.vez = 1;
  assert.equal(ataques(semErro(() => R.passarVez(c, fichas, "b", { bloco: false }))), 2);
  assert.ok(fichas.a.pv === 0 && fichas.b.pv === 0);
});

test("chefe sozinho: os passos do turno se dividem entre os golpes", () => {
  const c = { ...luta(2), mapa: { colunas: 10, linhas: 14, terreno: [] }, posicoes: { a: { x: 5, y: 6 }, b: { x: 5, y: 13 }, d: { x: 5, y: 1 } } };
  const a = heroi("a", 1), b = heroi("b"), fichas = { a, b }; c.vez = 1;
  const o = semErro(() => R.passarVez(c, fichas, "b", { bloco: false, tatica: MP.criarTatica(c) }));
  assert.equal(a.pv, 0, "alcança e derruba o primeiro");
  const p = c.posicoes.d;
  assert.ok(MP.distancia({ x: 5, y: 1 }, p) <= MP.PASSOS_INIMIGO, `andou no máximo um turno de passos: ${JSON.stringify(p)}`);
  assert.equal(b.pv, 500, "longe demais para o segundo golpe");
  assert.ok(!o.some((x) => /não encontra caminho/.test(x.linha)));
  assert.equal(c.golpes, undefined);
});

test("equilíbrio: o chefe sozinho aguenta de 2 a 3 rodadas de dano cheio e o bônus do golpe respeita os 40% do mais frágil", () => {
  for (const nivel of [1, 5, 10, 20]) {
    const grupo = ["Guerreiro", "Mago", "Clérigo", "Monge"].map((classe, i) => R.normalizarFicha({ nome: classe, raca: "Humano", classe, nivel, ca: 15,
      atributos: { for: 16, des: 16, con: 14, int: 16, sab: 16, car: 8 }, ataques: [{ nome: "Espada longa", bonus: 5, dano: "1d8+3" }] }, `u${i}`));
    const g = B.poderDoGrupo(grupo), [d, ...resto] = R.escalarEncontro([{ ...dragao, pv: 32 * nivel }], 4, nivel, grupo);
    assert.equal(resto.length, 0);
    const porRodada = g.dano * B.chance(g.bonus, d.ca) * 1.05;
    assert.ok(d.pv >= porRodada * 1.8 - 1 && d.pv <= porRodada * 2.7 + 1, `nível ${nivel}: ${d.pv} PV`);
    // o ajuste só tira o bônus fixo, nunca os dados: acima do limite, só o dano dos dados
    assert.ok(B.media(d.dano) <= g.pvMenor * 0.4 + 0.5 || /^\d+d\d+$/.test(d.dano), `nível ${nivel}: ${d.dano}`);
  }
});
