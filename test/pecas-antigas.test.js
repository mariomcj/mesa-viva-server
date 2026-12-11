/**
 * Peças antigas: armaduras, elmos, botas, escudos, colares e bichos que estavam no inventário antes dos espaços de
 * equipamento (ou que o Mestre ainda põe na criação) passam a ser vestíveis, com +1 no bônus principal.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const EQ = require("../equipamentos");
const NV = require("../novidades");

const antigo = (nome, tipo = "equipamento", extra = {}) => ({ nome, qtd: 1, tipo, efeito: "", descricao: "", ...extra });
const base = (nome) => EQ.pecaLegada(nome)?.base || null;

test("reconhece pelo nome o que o item é", () => {
  assert.equal(base("Armadura de couro"), "Gibão de couro");
  assert.equal(base("Cota de malha élfica"), "Cota de malha");
  assert.equal(base("Armadura de pneus e placas"), "Cota de malha");
  assert.equal(base("Elmo com chifres"), "Elmo de ferro");
  assert.equal(base("Chapéu de couro"), "Chapéu de aventureiro");
  assert.equal(base("Máscara de gás"), "Máscara");
  assert.equal(base("Óculos de proteção"), "Óculos de proteção");
  assert.equal(base("Jaqueta blindada"), "Jaqueta reforçada");
  assert.equal(base("Uniforme com o brasão da casa"), "Túnica encantada");
  assert.equal(base("Manto de pele de lobo"), "Capa de viagem");     // roupa antes de bicho
  assert.equal(base("Capa com capuz"), "Capa de viagem");
  assert.equal(base("Escudo redondo pintado"), "Escudo");
  assert.equal(base("Um par de botas"), "Botas de couro");
  assert.equal(base("Luvas de couro"), "Luvas de couro");
  assert.equal(base("Grevas"), "Grevas de aço");
  assert.equal(base("Amuleto do martelo"), "Medalhão do guardião");
  assert.equal(base("Terço"), "Medalhão do guardião");
  assert.equal(base("Anel de sinete"), "Anel");
  assert.equal(base("Seu fiel corvo"), "Corvo treinado");
  assert.equal(base("Coruja de estimação"), "Coruja");
  assert.equal(base("Um robô ajudante"), "Robô ajudante");
  assert.equal(base("Furão"), "Bicho de estimação");
  for (const nada of ["Corda", "Espada longa", "Dente de lobo", "Lanterna de cabeça", "Mochila", "Poção de cura", "Cinto com bolsos", "Livro de feitiços"]) {
    assert.equal(EQ.pecaLegada(nada), null, nada);
  }
});

test("o item antigo vira peça ao ler a ficha, mantém o nome e serve a qualquer classe", () => {
  const f = R.normalizarFicha({ nome: "Bia", classe: "Mago", inventario: [antigo("Cota de malha élfica"), antigo("Colar de prata", "outro"), antigo("Corda")] }, "b");
  const cota = f.inventario.find((i) => i.nome === "Cota de malha élfica");
  assert.deepEqual(cota.peca, { base: "Cota de malha", espaco: "peito", principal: "ca", bonus: 1, legado: true });
  assert.equal(cota.raridade, undefined);
  const colar = f.inventario.find((i) => i.nome === "Colar de prata");
  assert.equal(colar.tipo, "equipamento");
  assert.equal(colar.peca.espaco, "amuleto");
  assert.equal(f.inventario.find((i) => i.nome === "Corda").peca, undefined);
  // a Cota é de classe pesada, mas a antiga serve ao Mago
  assert.deepEqual(EQ.equipar(f, "Cota de malha élfica"), { ok: true, espaco: "peito", antes: null, depois: "Cota de malha élfica" });
  assert.deepEqual(EQ.equipar(f, "Colar de prata").ok, true);
  const g = R.normalizarFicha(f, "b");
  assert.deepEqual(g.equipados, { peito: "Cota de malha élfica", amuleto: "Colar de prata" });
  const b = EQ.bonusDoEquipamento(g);
  assert.equal(b.ca, 1);
  assert.equal(b.resistencia, 1);
  // ler de novo não muda nada
  assert.deepEqual(R.normalizarFicha(g, "b").inventario, g.inventario);
  const painel = EQ.painelDeEquipamento(g);
  const linha = painel.pecas.find((p) => p.nome === "Cota de malha élfica");
  assert.equal(linha.veste, true);
  assert.equal(linha.vestida, true);
  assert.equal(linha.valor, 0);
  assert.equal(linha.legado, true);
  assert.equal(linha.texto, "+1 na defesa (CA)");
});

test("não mexe no que já tem dono: armas, itens do saque, peças novas, consumíveis; o bônus antigo não sobe", () => {
  assert.equal(R.normalizarItem(antigo("Espada longa")).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Coroa de um rei esquecido", "outro", { raridade: "lendario" })).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Anel de prata gravado", "outro", { raridade: "raro" })).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Botas de couro", "rapido")).peca, undefined);
  const nova = EQ.itemDaPeca(EQ.pecaBase("Botas de couro"), "raro");
  assert.deepEqual(R.normalizarItem(nova).peca, nova.peca);
  // quem tenta inflar a peça antiga fica com +1
  assert.deepEqual(R.normalizarItem(antigo("Escudo", "equipamento", { peca: { base: "Escudo", bonus: 3, bonus2: 2, legado: true } })).peca,
    { base: "Escudo", espaco: "maos", principal: "ca", bonus: 1, legado: true });
  // base só de peça antiga é sempre antiga
  assert.equal(EQ.pecaValida({ base: "Escudo", bonus: 3 }).legado, true);
});

test("saque e loja só usam as peças novas; a loja não compra a peça antiga", () => {
  const ficha = { classe: "Guerreiro", nivel: 5 };
  let n = 0;
  const rng = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 400; i++) assert.ok(!EQ.pecaBase(EQ.gerarPeca(ficha, "raro", rng).peca.base).soLegado);
  for (const classe of ["Guerreiro", "Ladino", "Mago", "Clérigo"]) {
    for (const l of NV.lojaDaFicha({ classe })) if (l.item?.peca) assert.ok(!EQ.pecaBase(l.item.peca.base).soLegado, l.id);
  }
  const escudo = R.normalizarItem(antigo("Escudo de carvalho"));
  assert.equal(NV.valorDeVenda(escudo), 0);
  assert.ok(NV.valorDeVenda(EQ.itemDaPeca(EQ.pecaBase("Botas de couro"), "incomum")) > 0);
  // os nomes das peças novas cabem no item em todas as raridades
  for (const p of EQ.PECAS) for (const r of EQ.RARIDADES) assert.ok(EQ.nomeDaPeca(p, r).length <= 40);
});
