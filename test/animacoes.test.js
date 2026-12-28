// Leva 21: a forma de cada golpe e o desenho das magias sem ataque (só escolhem a animação no app).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const AN = require("../animacoes");
const R = require("../regras");
const C = require("../catalogo");

test("forma do golpe: cada arma do catálogo tem uma forma do seu alcance", () => {
  for (const a of C.ARMAS) {
    const f = AN.formaDoGolpe({ nome: a.nome, alcance: a.alcance });
    assert.ok(AN.FORMAS[a.alcance].includes(f), `${a.nome} → ${f}`);
  }
  const f = (nome, alcance = "corpo", exibido = "") => AN.formaDoGolpe({ nome, alcance, exibido });
  assert.equal(f("Espada longa"), "lamina");
  assert.equal(f("Machado grande"), "pesada");
  assert.equal(f("Martelo de guerra"), "pesada");
  assert.equal(f("Lança"), "estocada");
  assert.equal(f("Chicote"), "chicote");
  assert.equal(f("Golpe giratório"), "giro");
  assert.equal(f("Arco longo", "distancia"), "flecha");
  assert.equal(f("Besta pesada", "distancia"), "virote");
  assert.equal(f("Funda", "distancia"), "pedra");
  assert.equal(f("Adaga", "distancia"), "arremesso");
  assert.equal(f("Arremesso de lança", "distancia"), "arremesso");
  // o nome do tema vale primeiro para armas: o "Arco longo" do tema futurista é um rifle
  assert.equal(f("Arco longo", "distancia", "Rifle de plasma"), "tiro");
  assert.equal(f("Espada longa", "corpo", "Soco-inglês"), "punho");
  assert.equal(f("Coisa inventada"), "lamina");
  assert.equal(f("Coisa inventada", "distancia"), "flecha");
});

test("forma do golpe: magias de dano do catálogo", () => {
  const m = (nome) => { const x = C.magiaDoCatalogo(nome); return AN.formaDoGolpe({ nome, alcance: x.alcance, magia: true }); };
  assert.equal(m("Mísseis Mágicos"), "misseis");
  assert.equal(m("Bola de Fogo"), "bola");
  assert.equal(m("Relâmpago"), "relampago");
  assert.equal(m("Raio de Gelo"), "raio");
  assert.equal(m("Raio Ardente"), "raio");
  assert.equal(m("Toque Chocante"), "toque");
  assert.equal(m("Mãos Flamejantes"), "cone");
  assert.equal(m("Cone de Frio"), "cone");
  assert.equal(m("Tempestade de Gelo"), "queda");
  assert.equal(m("Chama Sagrada"), "queda");
  assert.equal(m("Coluna de Chamas"), "queda");
  assert.equal(m("Arma Espiritual"), "espiritual");
  assert.equal(m("Espíritos Guardiões"), "espiritual");
  assert.equal(m("Infligir Ferimentos"), "toque");
  for (const x of C.MAGIAS.filter((x) => x.tipo === "dano")) assert.ok(AN.FORMAS.magia.includes(m(x.nome)), x.nome);
  // o mecânico manda na magia, mesmo com o nome do tema diferente
  assert.equal(AN.formaDoGolpe({ nome: "Bola de Fogo", exibido: "Granada de plasma", alcance: "distancia", magia: true }), "bola");
  assert.equal(AN.formaDoGolpe({ nome: "Magia nova", alcance: "distancia", magia: true }), "orbe");
});

test("golpe do inimigo: pela criatura e pelo alcance", () => {
  const g = (nome, tipo, alcance = "corpo") => AN.golpeDoInimigo({ nome, tipo, alcance });
  assert.deepEqual(g("Lobo 1", "lobo"), { tipo: "corpo", forma: "mordida" });
  assert.deepEqual(g("Urso pardo", "urso"), { tipo: "corpo", forma: "garra" });
  assert.deepEqual(g("Dragão jovem", "dragão"), { tipo: "corpo", forma: "garra" });
  assert.deepEqual(g("Goblin 2", "goblin"), { tipo: "corpo", forma: "lamina" });
  assert.deepEqual(g("Ogro", "ogro"), { tipo: "corpo", forma: "pesada" });
  assert.deepEqual(g("Golem de pedra", "golem"), { tipo: "corpo", forma: "pesada" });
  assert.deepEqual(g("Goblin Arqueiro", "goblin", "distancia"), { tipo: "distancia", forma: "flecha" });
  assert.deepEqual(g("Drone de segurança", "drone", "distancia"), { tipo: "distancia", forma: "tiro" });
  assert.deepEqual(g("Cultista", "cultista", "distancia"), { tipo: "magia", forma: "orbe" });
  assert.deepEqual(g("Coisa", undefined), { tipo: "corpo", forma: "lamina" });
});

test("efeito das magias sem ataque", () => {
  const e = (nome) => AN.efeitoDaMagia(C.magiaDoCatalogo(nome), C.magiaDoCatalogo(nome));
  assert.equal(e("Curar Ferimentos Leves"), "cura");
  assert.equal(e("Palavra Curativa"), "cura");
  assert.equal(e("Passo Nebuloso"), "teleporte");
  assert.equal(e("Porta Dimensional"), "teleporte");
  assert.equal(e("Escudo Arcano"), "escudo");
  assert.equal(e("Muralha de Pedra"), "escudo");
  assert.equal(e("Sono"), "sono");
  assert.equal(e("Contramágica"), "contramagica");
  assert.equal(e("Bênção"), "bencao");
  assert.equal(e("Orientação"), "bencao");
  assert.equal(e("Mãos Mágicas"), "magia");
  for (const x of C.MAGIAS.filter((x) => x.tipo !== "dano")) assert.ok(AN.EFEITOS.includes(e(x.nome)), x.nome);
});

test("a rolagem do ataque leva a forma; o inimigo também", () => {
  const combate = { inimigos: [{ id: "g1", nome: "Goblin", pv: 30, pvMax: 30, ca: 10 }] };
  const rol = { id: "1", jogador: "u1", tipo: "ataque", rotulo: "Machado de batalha vs Goblin", motivo: "Machado de batalha", bonus: 5, cd: 10, dano: "1d8", alvo: "g1" };
  assert.deepEqual(R.resolverRolagem(rol, 15, combate, "Ana").dados.golpe, { tipo: "corpo", forma: "pesada" });
});

test("material do alvo: metal, osso e pedra, ou carne (só o som do golpe)", () => {
  const m = (nome, tipo = "") => AN.materialDoInimigo({ nome, tipo });
  for (const n of ["Cavaleiro negro", "Robô de segurança", "Armadura animada", "Golem de ferro"]) assert.equal(m(n), "metal", n);
  for (const n of ["Esqueleto 2", "Cavaleiro esqueleto", "Gárgula", "Golem de pedra", "Golem", "Árvore viva"]) assert.equal(m(n), "osso", n);
  for (const n of ["Goblin 1", "Lobo", "Golem de carne", "Vespa gigante", ""]) assert.equal(m(n), "", n);
  const c = { inimigos: [{ id: "e1", nome: "Esqueleto", tipo: "esqueleto", pv: 30, pvMax: 30, ca: 13 }, { id: "g1", nome: "Goblin", tipo: "goblin", pv: 30, pvMax: 30, ca: 13 }] };
  const rol = (alvo) => ({ id: "r", tipo: "ataque", alcance: "corpo", alvo, rotulo: "Espada longa vs X", motivo: "Espada longa", bonus: 5, cd: 13, dano: "1d8" });
  assert.deepEqual(R.resolverRolagem(rol("e1"), 15, c, "Ana").dados.golpe, { tipo: "corpo", forma: "lamina", material: "osso" });
  assert.deepEqual(R.resolverRolagem(rol("g1"), 15, c, "Ana").dados.golpe, { tipo: "corpo", forma: "lamina" });
  const EQ = require("../equipamentos");
  const f = { classe: "Guerreiro", inventario: [{ nome: "Cota velha", qtd: 1, tipo: "equipamento", peca: { base: "Cota de malha", bonus: 1 } }], equipados: { peito: "Cota velha" } };
  assert.equal(EQ.materialDaArmadura(f), "metal");
  assert.equal(EQ.materialDaArmadura({ ...f, equipados: {} }), "");
});
