// Leva 0.2.9: cada ataque diz ao app como animar o golpe (corpo a corpo, à distância ou magia, com o elemento).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");

const combate = () => ({ inimigos: [{ id: "g1", nome: "Goblin", pv: 30, pvMax: 30, ca: 10 }] });
const rol = (extra) => ({ id: "1", jogador: "u1", tipo: "ataque", rotulo: "Arco vs Goblin", bonus: 5, cd: 10, dano: "1d6", alvo: "g1", ...extra });

test("golpe: distância, magia com elemento e rolagem antiga (corpo a corpo)", () => {
  assert.deepEqual(R.resolverRolagem(rol({ alcance: "distancia" }), 15, combate(), "Ana").dados.golpe, { tipo: "distancia", forma: "flecha" });
  assert.deepEqual(R.resolverRolagem(rol({ alcance: "distancia", magia: true, elemento: "fogo" }), 2, combate(), "Ana").dados.golpe, { tipo: "magia", elemento: "fogo", forma: "orbe" });
  assert.deepEqual(R.resolverRolagem(rol({ elemento: "inventado" }), 15, combate(), "Ana").dados.golpe, { tipo: "corpo", forma: "lamina" });
  // teste de perícia não tem golpe
  assert.equal(R.resolverRolagem({ tipo: "teste", rotulo: "Furtividade", bonus: 2, cd: 12 }, 15, null, "Ana").dados.golpe, undefined);
});

test("golpe: a rolagem montada pelo Mestre leva o alcance do ataque da ficha", () => {
  const ficha = R.normalizarFicha({ uid: "u1", nome: "Ana", classe: "Guerreiro", ataques: [{ nome: "Arco longo", bonus: 5, dano: "1d8+3" }] });
  const r = R.montarRolagem(ficha, { tipo: "ataque", ataque: "Arco longo", alvo: "g1" }, combate(), "x");
  assert.equal(r.alcance, "distancia");
});
