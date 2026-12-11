/**
 * Peças antigas: armaduras, elmos, botas, escudos, colares e bichos que estavam no inventário antes dos espaços de
 * equipamento (ou que o Mestre ainda põe na criação) passam a ser vestíveis, com raridade e bônus sorteados uma vez
 * (semente: jogador + nome), e a loja compra pelo valor da raridade.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../regras");
const EQ = require("../equipamentos");
const NV = require("../novidades");

const antigo = (nome, tipo = "equipamento", extra = {}) => ({ nome, qtd: 1, tipo, efeito: "", descricao: "", ...extra });
const base = (nome) => EQ.pecaLegada(nome)?.peca.base || null;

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
  assert.equal(cota.peca.base, "Cota de malha");
  assert.equal(cota.peca.espaco, "peito");
  assert.equal(cota.peca.principal, "ca");
  assert.equal(cota.peca.legado, true);
  assert.ok(["incomum", "raro", "epico", "lendario"].includes(cota.raridade));
  assert.equal(cota.peca.bonus, EQ.BONUS_DA_RARIDADE[cota.raridade].p);
  assert.equal(cota.peca.bonus2 || 0, EQ.BONUS_DA_RARIDADE[cota.raridade].s);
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
  assert.ok(b.ca >= 1);
  assert.ok(b.resistencia >= 1);
  // ler de novo não muda nada
  assert.deepEqual(R.normalizarFicha(g, "b").inventario, g.inventario);
  const painel = EQ.painelDeEquipamento(g);
  const linha = painel.pecas.find((p) => p.nome === "Cota de malha élfica");
  assert.equal(linha.veste, true);
  assert.equal(linha.vestida, true);
  assert.equal(linha.valor, EQ.VALOR_DA_PECA[cota.raridade]);
  assert.equal(linha.legado, true);
  assert.equal(linha.texto, EQ.textoDaPeca(cota.peca));
});

test("o sorteio é fixo por jogador e item, varia entre jogadores e segue os pesos", () => {
  const ler = (uid) => R.normalizarFicha({ nome: "X", classe: "Ladino", inventario: [antigo("Botas de viagem")] }, uid).inventario[0];
  assert.deepEqual(ler("u1"), ler("u1"));
  const vistas = new Set();
  const conta = { incomum: 0, raro: 0, epico: 0, lendario: 0 };
  for (let i = 0; i < 2000; i++) {
    const it = ler(`jogador-${i}`);
    conta[it.raridade]++;
    if (it.peca.secundario) {
      assert.notEqual(it.peca.secundario, it.peca.principal);
      vistas.add(it.peca.secundario);
    }
  }
  assert.ok(conta.incomum > 950 && conta.incomum < 1250, JSON.stringify(conta));
  assert.ok(conta.raro > 480 && conta.raro < 720, JSON.stringify(conta));
  assert.ok(conta.epico > 160 && conta.epico < 330, JSON.stringify(conta));
  assert.ok(conta.lendario > 20 && conta.lendario < 110, JSON.stringify(conta));
  assert.equal(vistas.size, EQ.CATEGORIAS.length - 1, "o secundário pode cair em qualquer tipo menos o principal");
  // peça antiga gravada antes do sorteio (+1, sem raridade) ganha o sorteio
  const velha = R.normalizarItem(antigo("Botas de viagem", "equipamento", { peca: { base: "Botas de couro", bonus: 1, legado: true } }), "u1");
  assert.deepEqual(velha, ler("u1"));
  // na criação o servidor passa o uid: o mesmo jogador vê o mesmo sorteio quando a ficha é lida depois
  assert.deepEqual(R.juntarItens([antigo("Botas de viagem")], "u7")[0], ler("u7"));
});

test("não mexe no que já tem dono: armas, itens do saque, peças novas, consumíveis; o bônus antigo não sobe", () => {
  assert.equal(R.normalizarItem(antigo("Espada longa")).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Coroa de um rei esquecido", "outro", { raridade: "lendario" })).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Anel de prata gravado", "outro", { raridade: "raro" })).peca, undefined);
  assert.equal(R.normalizarItem(antigo("Botas de couro", "rapido")).peca, undefined);
  const nova = EQ.itemDaPeca(EQ.pecaBase("Botas de couro"), "raro");
  assert.deepEqual(R.normalizarItem(nova).peca, nova.peca);
  // peça antiga não passa de +2 e +2, e o secundário não repete o principal
  assert.deepEqual(R.normalizarItem(antigo("Escudo", "equipamento", { raridade: "lendario", peca: { base: "Escudo", bonus: 3, secundario: "ataque", bonus2: 9, legado: true } })).peca,
    { base: "Escudo", espaco: "maos", principal: "ca", bonus: 2, secundario: "ataque", bonus2: 2, legado: true });
  assert.deepEqual(EQ.pecaValida({ base: "Escudo", bonus: 1, secundario: "ca", bonus2: 1, legado: true }),
    { base: "Escudo", espaco: "maos", principal: "ca", bonus: 1, legado: true });
  // base só de peça antiga é sempre antiga
  assert.equal(EQ.pecaValida({ base: "Escudo", bonus: 3 }).legado, true);
});

test("saque e loja só usam as peças novas; a loja compra a peça antiga pelo valor da raridade", () => {
  const ficha = { classe: "Guerreiro", nivel: 5 };
  let n = 0;
  const rng = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 400; i++) assert.ok(!EQ.pecaBase(EQ.gerarPeca(ficha, "raro", rng).peca.base).soLegado);
  for (const classe of ["Guerreiro", "Ladino", "Mago", "Clérigo"]) {
    for (const l of NV.lojaDaFicha({ classe })) if (l.item?.peca) assert.ok(!EQ.pecaBase(l.item.peca.base).soLegado, l.id);
  }
  const escudo = R.normalizarItem(antigo("Escudo de carvalho"), "u1");
  assert.equal(NV.valorDeVenda(escudo), EQ.VALOR_DA_PECA[escudo.raridade]);
  assert.ok(NV.valorDeVenda(escudo) >= 40);
  assert.ok(NV.valorDeVenda(EQ.itemDaPeca(EQ.pecaBase("Botas de couro"), "incomum")) > 0);
  // os nomes das peças novas cabem no item em todas as raridades
  for (const p of EQ.PECAS) for (const r of EQ.RARIDADES) assert.ok(EQ.nomeDaPeca(p, r).length <= 40);
});
