/** Variedade do Mestre: criaturas por tema, sorteio sem repetir, diário relido, palavras gastas e ícones reaproveitados. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3");
const E = require("../encontros");
const F = require("../figura3d");
const T = require("../temas");
const M = require("../mestre");
const IC = require("../icones");

test("criaturas: todos os temas têm uma lista grande e cada tipo tem corpo no mapa 3D", () => {
  assert.deepEqual(Object.keys(E.CRIATURAS).sort(), T.TEMAS.map((t) => t.id).sort());
  for (const [tema, lista] of Object.entries(E.CRIATURAS)) {
    assert.ok(lista.length >= 25, `${tema}: ${lista.length}`);
    assert.equal(new Set(lista.map((c) => c.tipo)).size, lista.length, `${tema} sem tipo repetido`);
    for (const c of lista) {
      const f = F.figuraDoInimigo({ tipo: c.tipo, nome: c.tipo });
      assert.ok(f.raca || f.criatura, `${tema}: ${c.tipo} sem corpo`);
      assert.ok(E.PAPEIS[c.papel] && c.min >= 1 && c.min <= c.max && c.max <= 20 && c.regioes.length && c.regioes.every(Boolean), `${tema}: ${c.tipo}`);
      assert.ok(c.tipo.length <= 40);
    }
  }
});

test("sorteio: 6 espécies diferentes, estável até a próxima luta, muda depois dela e não traz as das últimas lutas", () => {
  const p = { tema: "classico", nivel: 3, regiao: "mata", semente: "ABCDE" };
  const a = E.candidatos({ ...p, lutas: [] });
  assert.equal(a.length, 6);
  assert.equal(new Set(a.map((c) => E.especie(c.tipo))).size, 6);
  assert.deepEqual(E.candidatos({ ...p, lutas: [] }), a, "o Mestre vê os mesmos tipos até a luta acontecer");
  assert.ok(a.every((c) => c.min <= 3), "nada forte demais para o nível");
  assert.notDeepEqual(E.candidatos({ ...p, semente: "OUTRA", lutas: [] }).map((c) => c.tipo), a.map((c) => c.tipo));
  const lutas = [{ n: 1, tipos: ["lobo atroz", "goblin"] }, { n: 2, tipos: ["bandido"] }];
  for (const s of ["A", "B", "C", "D", "E"]) for (const c of E.candidatos({ ...p, semente: s, lutas })) assert.ok(!["lobo", "goblin", "bandido"].includes(E.especie(c.tipo)), c.tipo);
});

test("sorteio: em 12 lutas seguidas, em qualquer tema, quase nada se repete", () => {
  for (const tema of Object.keys(E.CRIATURAS)) {
    let repetidas = 0, especies = 0;
    for (let m = 0; m < 15; m++) {
      const lutas = [], rng = E.sorteioFixo(`${tema}${m}`), regioes = Object.values(E.REGIOES);
      for (let i = 0; i < 12; i++) {
        const c = E.candidatos({ tema, nivel: 1 + Math.floor(i / 2), regiao: regioes[Math.floor(rng() * 8)], lutas, semente: `M${m}` });
        const a = Math.floor(rng() * 6), tipos = [c[a].tipo, c[(a + 1 + Math.floor(rng() * 5)) % 6].tipo];
        repetidas += tipos.filter((t) => lutas.slice(-E.LUTAS_SEM_REPETIR).some((l) => l.tipos.some((x) => E.especie(x) === E.especie(t)))).length;
        lutas.push({ n: i + 1, tipos });
      }
      especies += new Set(lutas.flatMap((l) => l.tipos.map(E.especie))).size;
    }
    assert.ok(repetidas / (15 * 24) < 0.05, `${tema}: ${repetidas} repetidas`);
    assert.ok(especies / 15 >= 15, `${tema}: ${especies / 15} espécies em 12 lutas`);
  }
});

test("região pelo nome da cena, em português e inglês", () => {
  for (const [cena, r] of [["Trilha da Pedreira", "estrada"], ["Galerias da Mina", "subsolo"], ["Taverna Javali Cego", "povoado"], ["Pântano Negro", "ermo"], ["The Old Harbor", "agua"], ["Ruínas de Alvor", "ruina"], ["Xyz", ""], ["", ""]]) assert.equal(E.regiaoDaCena(cena), r, cena);
});

test("diário: as narrações não somem depois de uma luta cheia de rolagens; tudo na ordem e sem repetir", () => {
  const linhas = [];
  let id = 0;
  for (let i = 0; i < 12; i++) { linhas.push({ id: ++id, tipo: "acao", texto: `ação ${i}` }); linhas.push({ id: ++id, tipo: "narr", texto: `narração ${i}` }); }
  for (let i = 0; i < 30; i++) linhas.push({ id: ++id, tipo: "roll", texto: `rolagem ${i}` });
  const h = E.historico(linhas);
  assert.equal(h.filter((l) => l.tipo === "narr").length, 9);
  assert.equal(h.filter((l) => l.tipo === "narr").at(-1).texto, "narração 11");
  assert.equal(h.filter((l) => l.tipo === "roll").length, 8);
  assert.deepEqual(h.map((l) => l.id), [...new Set(h.map((l) => l.id))].sort((a, b) => a - b));
  assert.deepEqual(E.historico([]), []);
});

test("palavras gastas: só as de conteúdo, em 3 narrações ou mais; nomes próprios ficam de fora", () => {
  const n = ["A névoa cobre a trilha. Odila observa.", "A névoa desce sobre a ponte. Então Odila sorri.", "Entre a névoa, um vulto. Ali Odila espera.", "O vento sopra."];
  assert.deepEqual(E.palavrasGastas(n), ["névoa"]);
  assert.deepEqual(E.palavrasGastas(n, ["Vale da Névoa"]), []);
  const b = E.blocoAntiRepeticao({ recentes: n.map((texto) => ({ tipo: "narr", texto })), semente: "A", total: 1 });
  assert.match(b, /Palavras gastas.*névoa/); assert.match(b, /Não comece como as últimas.*"A névoa cobre a…"/);
  const ganchos = new Set(Array.from({ length: E.GANCHOS.length }, (_, total) => E.blocoAntiRepeticao({ semente: "A", total }).match(/couber na cena: (.+)\.$/)[1]));
  assert.equal(ganchos.size, E.GANCHOS.length, "todos os ganchos passam antes de repetir");
});

test("semRepetir: passa por todos antes de voltar, e não repete o último ao recomeçar", () => {
  let usados = [];
  const saiu = [];
  for (let i = 0; i < 18; i++) { const s = E.semRepetir(6, usados); saiu.push(s.i); usados = s.usados; }
  for (const k of [0, 1]) assert.equal(new Set(saiu.slice(k * 6, k * 6 + 6)).size >= 5, true);
  assert.equal(new Set(saiu.slice(0, 6)).size, 6);
  for (let i = 1; i < saiu.length; i++) assert.notEqual(saiu[i], saiu[i - 1]);
});

test("aventura nova: recebe criaturas sorteadas e os títulos recentes; a semente recente não volta", () => {
  const tema = T.temaPorId("classico");
  const p = M.promptArco({ tema, duracao: "curta", fichas: [], semente: "x", tempero: "y", criaturas: ["gnoll", "gosma"], evitar: ["O Sino Partido"] });
  assert.match(p, /use de 2 a 4 destas.*gnoll, gosma/); assert.match(p, /O Sino Partido/);
  assert.doesNotMatch(M.promptArco({ tema, duracao: "curta", fichas: [], semente: "x", tempero: "y" }), /undefined|Aventuras que já existem/);
  const resta = tema.sementes.at(-1);
  for (let i = 0; i < 20; i++) assert.equal(T.sortearSemente(tema, tema.sementes.slice(0, -1)), resta);
  assert.ok(tema.sementes.includes(T.sortearSemente(tema, tema.sementes)));
});

test("ícones: tipo novo usa o ícone de uma criatura com a mesma aparência, sem pedir à IA", async () => {
  let pedidos = 0;
  const ICONES = IC.criarIcones({ db: new Database(":memory:"), gerarImagem: async () => { pedidos++; return null; } });
  ICONES.guardar("classico:lobo", "/icones/lobo.png", "lobo");
  ICONES.guardar("classico:mercenario", "/icones/mercenario.png", "mercenário");
  const c = { inimigos: [{ nome: "Fera", tipo: "lobo atroz" }, { nome: "Sir Aldo", tipo: "cavaleiro renegado" }] };
  assert.equal(ICONES.completar(c, T.temaPorId("classico"), "A"), true);
  assert.deepEqual(c.inimigos.map((i) => i.icone), ["/icones/lobo.png", "/icones/mercenario.png"]);
  assert.equal(pedidos, 0);
  const s = { inimigos: [{ nome: "Lobo", tipo: "lobo" }, { nome: "Segurança", tipo: "cavaleiro" }] };   // bicho serve de outro tema; gente, não
  ICONES.completar(s, T.temaPorId("cyberpunk"), "B");
  assert.deepEqual(s.inimigos.map((i) => i.icone), ["/icones/lobo.png", undefined]);
  assert.equal(pedidos, 1);
});
