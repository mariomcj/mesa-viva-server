/**
 * A CA de um personagem é uma só em todo lugar: a da ficha mais talentos, subclasse e peças vestidas.
 * É a que o inimigo precisa vencer, a que o Mestre (IA) lê no contexto e a que a TV mostra.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const PG = require("../progressao");
const M = require("../mestre");
const P = require("../projecao");

// "Manto escuro" do jogador u3: peça antiga sorteada com +1 nas salvaguardas e +1 na defesa (CA)
const ficha = () => R.normalizarFicha({ nome: "Vlatus", raca: "Humano", classe: "Guerreiro", nivel: 3, pv: 20, pvMax: 20, ca: 14,
  talentos: ["couraca"], inventario: [{ nome: "Manto escuro", qtd: 1, tipo: "equipamento" }], equipados: { peito: "Manto escuro" } }, "u3");

test("CA com o manto vestido e Couraça: a mesma no ataque do inimigo, no contexto do Mestre e na TV", () => {
  const f = ficha();
  assert.equal(f.bonusEquipamento?.ca, 1, JSON.stringify(f.bonusEquipamento));
  assert.equal(PG.efeitos(f).ca, 2, "Couraça +1 e manto +1");
  const c = { rodada: 1, vez: 0, ordem: [{ tipo: "inimigo", id: "g1" }, { tipo: "pj", id: "u3" }], inimigos: [{ id: "g1", nome: "Goblin", pv: 7, pvMax: 7, ca: 12, ataque: 30, dano: "1d4" }] };
  const linha = R.passarVez(c, { u3: f }, null, PG.opcoesDeTurno(() => 1)).map((o) => o.linha).join(" / ");
  assert.match(linha, /vs CA 16 \(talentos e equipamento \+2\)/, linha);
  assert.match(M.resumoFicha(ficha()), /, CA 16, /);
  assert.equal(P.fichaPublica(ficha(), true).ca, 16);
});

test("sem talento nem peça: a CA da ficha, como antes", () => {
  const f = R.normalizarFicha({ nome: "Ana", raca: "Humano", classe: "Mago", nivel: 1, pv: 8, pvMax: 8, ca: 12 }, "u1");
  assert.match(M.resumoFicha(f), /, CA 12, /);
  assert.equal(P.fichaPublica(f, false).ca, 12);
});
