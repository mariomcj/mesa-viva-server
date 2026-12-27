/**
 * Música do combate pelo lugar da luta (ambiente-musica.js): floresta e pântano, taverna e cidade,
 * masmorra e caverna, e a geral para o resto; o combate novo já sai com o ambiente.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const AMB = require("../ambiente-musica");
const MP = require("../mapa");

test("ambiente da música: lê o lugar no mapa, em português e em inglês", () => {
  const casos = {
    "Taverna do Javali Dourado: mesas e balcão": "taverna",
    "Estalagem da estrada": "taverna",
    "Praça do mercado da vila": "taverna",
    "Ruas chuvosas da megacidade": "taverna",
    "Floresta densa de pinheiros": "floresta",
    "Pântano enevoado": "floresta",
    "Brejo dos sapos": "floresta",
    "Mangue na maré baixa": "floresta",
    "Masmorra sob o castelo": "masmorra",
    "Caverna dos goblins": "masmorra",
    "Cripta da capela": "masmorra",
    "Túneis do esgoto": "masmorra",
    "Ruínas subterrâneas": "masmorra",
    "Estrada de terra": "geral",
    "Passagem na montanha": "geral",
    "Convés do navio": "geral",
    "The Prancing Stag inn": "taverna",
    "Dense forest clearing": "floresta",
    "Flooded swamp": "floresta",
    "Goblin cave": "masmorra",
    "Old crypt": "masmorra",
    "Mountain pass": "geral",
    "": "geral",
  };
  for (const [descricao, esperado] of Object.entries(casos)) assert.equal(AMB.ambienteDoCombate({ descricao, terreno: [] }), esperado, descricao);
});

test("ambiente da música: o lugar citado primeiro vale; sem lugar no mapa, o terreno e depois a cena decidem", () => {
  assert.equal(AMB.ambienteDoCombate({ descricao: "Taverna à beira da floresta" }), "taverna");
  assert.equal(AMB.ambienteDoCombate({ descricao: "Clareira atrás da taverna" }), "floresta");
  assert.equal(AMB.ambienteDoCombate({ descricao: "Campo de batalha", terreno: [{ nome: "Árvores retorcidas" }, { nome: "Tronco caído" }] }, "Nas profundezas da caverna"), "masmorra");
  assert.equal(AMB.ambienteDoCombate({ descricao: "Campo de batalha", terreno: [{ nome: "Balcão da estalagem" }] }), "taverna");
  assert.equal(AMB.ambienteDoCombate(null, "A vila em chamas"), "taverna");
  assert.equal(AMB.ambienteDoCombate({ descricao: "Vilão no salão do trono" }), "geral", "vilão não é vila");
  assert.equal(AMB.ambienteValido("floresta"), "floresta");
  assert.equal(AMB.ambienteValido("<script>"), "geral");
});

test("ambiente da música: o combate novo sai com o ambiente do mapa (ou da cena)", () => {
  const c = { ordem: [{ id: "u1", tipo: "pj" }, { id: "ini_0", tipo: "ini" }], inimigos: [{ id: "ini_0", nome: "Lobo" }] };
  MP.prepararCombate(c, { mapa: { colunas: 10, linhas: 12, descricao: "Pântano enevoado", terreno: [] } }, { cena: "Na estrada", rng: () => 0.5 });
  assert.equal(c.ambiente, "floresta");
  const d = { ordem: [{ id: "u1", tipo: "pj" }], inimigos: [] };
  MP.prepararCombate(d, null, { cena: "Porão da taverna", rng: () => 0.5 });
  assert.ok(["taverna", "masmorra"].includes(d.ambiente), d.ambiente);
});
