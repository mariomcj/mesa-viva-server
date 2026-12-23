/**
 * O Mestre só narra a queda de quem o código derrubou: o estado de cada inimigo depois do golpe vai no pedido,
 * a regra está nas instruções e o dano da história num inimigo tem teto e avisa quem cai.
 * Rodar: npm test
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const M = require("../mestre");

const combate = () => ({ inimigos: [
  { id: "ini_0", nome: "Bandido", pv: 4, pvMax: 13 },
  { id: "ini_1", nome: "Arqueira", pv: 0, pvMax: 9 },
  { id: "ini_2", nome: "Cão", pv: 6, pvMax: 6 }] });

test("golpe que fere sem derrubar: diz os PV que sobram e proíbe a morte na narração", () => {
  const t = R.estadoDosAlvos({ tipo: "ataque", alvo: "ini_0" }, combate(), { sucesso: true, dano: 9 });
  assert.match(t, /^COMO FICARAM OS INIMIGOS \(decidido pelo código\): Bandido fica com 4 de 13 PV: ferido, mas ainda de pé e lutando\./);
  assert.match(t, /Quem ainda tem PV NÃO morre, não cai e não foge/);
});

test("golpe que derruba: diz que caiu e não traz a proibição", () => {
  const t = R.estadoDosAlvos({ tipo: "ataque", alvo: "ini_1" }, combate(), { sucesso: true, dano: 9 });
  assert.equal(t, "COMO FICARAM OS INIMIGOS (decidido pelo código): Arqueira cai: 0 PV, fora da luta.");
});

test("golpe que erra e magia de área: cada um com o seu estado", () => {
  assert.match(R.estadoDosAlvos({ tipo: "ataque", alvo: "ini_2" }, combate(), { sucesso: false }), /Cão não foi atingido e segue com 6 de 6 PV: de pé e lutando\./);
  const area = R.estadoDosAlvos({ tipo: "ataque", alvo: "ini_0" }, combate(),
    { sucesso: true, dano: 9, area: [{ id: "ini_1", dano: 9 }, { id: "ini_2", dano: 0 }] });
  assert.match(area, /Bandido fica com 4 de 13 PV.* Arqueira cai: 0 PV, fora da luta\. Cão fica com 6 de 6 PV/);
});

test("teste de perícia, sem combate ou sem alvo: nada a dizer", () => {
  assert.equal(R.estadoDosAlvos({ tipo: "teste" }, combate(), { sucesso: true }), "");
  assert.equal(R.estadoDosAlvos({ tipo: "ataque", alvo: "ini_0" }, null, { sucesso: true }), "");
  assert.equal(R.estadoDosAlvos({ tipo: "ataque", alvo: "ninguém" }, combate(), { sucesso: true }), "");
});

test("as instruções do Mestre dizem que quem derruba é o código", () => {
  assert.match(M.REGRAS, /Quem decide se um inimigo cai é o código\./);
  assert.match(M.FORMATO, /o alvo do dano pode ser o id de um inimigo/);
});
