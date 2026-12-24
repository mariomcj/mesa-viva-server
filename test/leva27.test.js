/**
 * Leva 27 (0.2.24+35), regras sem banco: inimigos um por vez, votação do descanso, 4ª opção de saque do Herói da Batalha,
 * todo item com uso ou venda e o mercado dos jogadores.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const { pausaDosInimigos } = require("../inimigos-pausa");

const heroi = () => {
  const a = R.normalizarFicha({ nome: "Ana", classe: "Guerreiro", raca: "Humano", ca: 10, pv: 500, ataques: [{ nome: "Espada", bonus: 5, dano: "1d8+3" }] }, "a");
  a.pvMax = 500; a.pv = 500;
  return a;
};
const tresGoblins = () => ({ rodada: 1, vez: 0,
  ordem: [{ id: "a", tipo: "pj", nome: "Ana" }, { id: "g1", tipo: "ini", nome: "Goblin 1" }, { id: "g2", tipo: "ini", nome: "Goblin 2" }, { id: "g3", tipo: "ini", nome: "Goblin 3" }],
  inimigos: ["g1", "g2", "g3"].map((id, i) => ({ id, nome: `Goblin ${i + 1}`, pv: 7, pvMax: 7, ca: 12, ataque: 4, dano: "1d6", des: 0 })) });

test("inimigos um por vez: cada chamada resolve um inimigo e avisa que há mais; a última para na vez do jogador", () => {
  const c = tresGoblins(), fichas = { a: heroi() };
  const passos = [];
  let o = R.passarVez(c, fichas, "a", { umInimigo: true });
  passos.push(o);
  while (o.maisInimigos && passos.length < 10) { o = R.passarVez(c, fichas, null, { umInimigo: true }); passos.push(o); }
  assert.equal(passos.length, 3, "três inimigos, três passos");
  assert.deepEqual(passos.map((p) => !!p.maisInimigos), [true, true, false]);
  for (const [i, p] of passos.entries()) assert.ok(p.some((x) => x.linha.startsWith(`Goblin ${i + 1}`)), `o passo ${i + 1} é do Goblin ${i + 1}: ${p.map((x) => x.linha)}`);
  assert.equal(R.vezAtual(c).id, "a", "volta para a Ana");
  assert.equal(c.rodada, 2);
});

test("sem a opção, todos os inimigos agem de uma vez, como antes", () => {
  const c = tresGoblins();
  const o = R.passarVez(c, { a: heroi() }, "a");
  assert.equal(o.maisInimigos, undefined);
  assert.equal(new Set(o.map((x) => x.linha.slice(0, 8))).size, 3);
  assert.equal(R.vezAtual(c).id, "a");
});

test("inimigo morto não ganha pausa: o passo pula direto para o próximo vivo", () => {
  const c = tresGoblins();
  c.inimigos[1].pv = 0;
  const p1 = R.passarVez(c, { a: heroi() }, "a", { umInimigo: true });
  assert.equal(p1.maisInimigos, true);
  const p2 = R.passarVez(c, { a: heroi() }, null, { umInimigo: true });
  assert.ok(p2.some((x) => x.linha.startsWith("Goblin 3")));
  assert.ok(!p2.maisInimigos);
});

test("pausa: 1,5 s com poucos inimigos, menor com muitos (a fase fica perto de 8 s), 0 nos testes e configurável", () => {
  const com = (n) => ({ inimigos: Array.from({ length: n }, (_, i) => ({ id: `i${i}`, pv: 5 })) });
  assert.equal(pausaDosInimigos(com(3), {}), 1500);
  assert.equal(pausaDosInimigos(com(8), {}), 1000);
  assert.equal(pausaDosInimigos(com(30), {}), 600, "nunca abaixo de 40% da base");
  assert.equal(pausaDosInimigos(com(3), { NODE_TEST_CONTEXT: "child" }), 0);
  assert.equal(pausaDosInimigos(com(3), { PAUSA_INIMIGOS_MS: "0" }), 0);
  assert.equal(pausaDosInimigos(com(2), { PAUSA_INIMIGOS_MS: "2000", NODE_TEST_CONTEXT: "child" }), 2000);
});

// ── Herói da Batalha: 4ª opção de saque ──
const NV = require("../novidades");
test("Herói da Batalha: a 4ª opção é incomum ou melhor, de qualquer tipo, marcada como do herói", () => {
  const vistos = new Set();
  for (const [nivel, classe] of [[1, "Guerreiro"], [1, "Mago"], [5, "Ladino"], [12, "Clérigo"]]) {
    const f = R.normalizarFicha({ nome: "Ana", raca: "Humano", classe, nivel }, "a");
    for (let i = 0; i < 150; i++) {
      const op = NV.opcaoDoHeroi(f);
      assert.equal(op.heroi, true);
      assert.equal(op.tipo, "item");
      assert.notEqual(op.raridade, "comum", JSON.stringify(op));
      assert.notEqual(op.item.raridade || op.raridade, "comum");
      vistos.add(op.item.joia ? "joia" : op.item.arma ? "arma" : op.item.peca ? "peca" : op.item.tipo);
    }
  }
  for (const t of ["joia", "arma", "peca", "pocao"]) assert.ok(vistos.has(t), `${t} aparece (${[...vistos]})`);
});

// ── Nenhum item parado: todo item vende, menos o da história ──
const IU = require("../itens-uteis");
test("itens: equipamento de aventura, munição, tesouro e desconhecido vendem; chave, carta e mapa são da história", () => {
  const v = (nome, extra = {}) => NV.valorDeVenda(R.normalizarItem({ nome, qtd: 1, tipo: "outro", ...extra }));
  assert.equal(v("Corda de cânhamo"), 2);
  assert.equal(v("Tochas"), 1);
  assert.equal(v("Mochila de couro"), 4);
  assert.equal(v("Ferramentas de ladrão"), 10);
  assert.equal(v("Cálice de prata"), 10, "tesouro");
  assert.equal(v("Flechas", { tipo: "municao" }), 1);
  assert.equal(v("Pena de grifo"), 2, "item antigo desconhecido vende pelo valor-base");
  assert.equal(v("Pena de grifo", { raridade: "raro" }), 20, "a raridade multiplica");
  assert.ok(v("Poção de cura", { tipo: "pocao", efeito: "cura 2d4+2" }) > 0, "o que já vendia continua");
  for (const n of ["Chave da cripta", "Carta lacrada do barão", "Mapa do tesouro", "Diário do capitão"]) {
    assert.equal(v(n), 0, n);
    assert.equal(IU.daHistoria(R.normalizarItem({ nome: n, tipo: "outro" })), true, n);
  }
  // o Mestre deu: marcado como da história quando pediu ou quando o jogo não reconhece
  const marca = (nome, pedido, extra = {}) => IU.origemAoGanhar(R.normalizarItem({ nome, tipo: "outro", ...extra }), pedido);
  assert.equal(marca("Pena de grifo", false), "historia");
  assert.equal(marca("Corda", false), "");
  assert.equal(marca("Corda élfica do rei", true), "historia", "o Mestre pode marcar até uma corda");
  assert.equal(marca("Poção de cura", true, { tipo: "pocao", efeito: "cura 2d4+2" }), "", "consumível nunca é da história");
  assert.equal(marca("Rubi lapidado", true), "", "joia nunca é da história");
  // a marca fica guardada e tira a venda
  const it = R.normalizarItem({ nome: "Pena de grifo", tipo: "outro", origem: "historia" });
  assert.equal(it.origem, "historia");
  assert.equal(NV.valorDeVenda(it), 0);
  assert.equal(R.normalizarItem({ nome: "Pena de grifo", tipo: "outro", origem: "qualquer" }).origem, undefined);
});
