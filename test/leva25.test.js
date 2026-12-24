/**
 * Leva 25 sem servidor: raças e classes novas, condições, magias e técnicas de efeito, forja com joias e o
 * balanceamento dos inimigos pelo poder do grupo.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");

const R = require("../regras");
const C = require("../catalogo");
const MP = require("../mapa");
const MH = require("../melhorias");
const EF = require("../efeitos");
const FJ = require("../forja");
const B = require("../balanco");
const NV = require("../novidades");
const PG = require("../progressao");

const at = (o = {}) => ({ for: 10, des: 14, con: 12, int: 10, sab: 12, car: 8, ...o });
const ficha = (o = {}) => R.normalizarFicha({ nome: "Teste", raca: "Humano", classe: "Guerreiro", nivel: 1, atributos: at(), ca: 14,
  ataques: [{ nome: "Espada longa", bonus: 4, dano: "1d8+2" }], ...o }, o.uid || "u1");
/** rng que devolve os valores da lista, em ordem (e repete o último). */
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

// ── Raças e classes ──

test("raças e classes novas: listas, dado de vida, CA do Artífice e do Monge, linhagem do Draconato", () => {
  for (const r of ["Orc", "Draconato", "Gnomo", "Infernal"]) assert.ok(R.RACAS.includes(r), r);
  for (const c of ["Artífice", "Monge"]) assert.ok(R.CLASSES.includes(c), c);
  const art = ficha({ classe: "Artífice", atributos: at({ des: 14, int: 16 }), ca: 10 });
  assert.equal(art.ca, 13, "Artífice: 10 + Des + 1");
  assert.equal(art.pvMax, 8 + 1);
  const monge = ficha({ classe: "Monge", atributos: at({ des: 16, sab: 14 }), ca: 10, ataques: [] });
  assert.equal(monge.ca, 15, "Monge: 10 + Des + Sab");
  assert.equal(monge.ataques[0].nome, "Golpe desarmado", "o Monge sempre tem o golpe desarmado");
  assert.equal(monge.ataques[0].dano, "1d6+3");
  assert.equal(ficha({ raca: "Draconato" }).linhagem, "fogo", "sem linhagem: fogo");
  assert.equal(ficha({ raca: "Draconato", linhagem: "gelo" }).linhagem, "gelo");
  assert.equal(ficha({ raca: "Draconato", linhagem: "lava" }).linhagem, "fogo");
  assert.equal(ficha({ raca: "Elfo", linhagem: "gelo" }).linhagem, undefined, "só o Draconato tem linhagem");
});

test("Monge: dado das artes marciais sobe no 5, 11 e 17; deslocamento +1 no 2 e +2 no 10; Gnomo anda 5", () => {
  assert.deepEqual([1, 5, 11, 17].map(R.dadoMarcial), ["1d6", "1d8", "1d10", "1d12"]);
  const m5 = ficha({ classe: "Monge", nivel: 5, atributos: at({ des: 16 }), ataques: [{ nome: "Golpe desarmado", bonus: 0, dano: "1d4" }, { nome: "Manoplas", bonus: 5, dano: "1d4+3" }] });
  assert.equal(m5.ataques.find((a) => a.nome === "Golpe desarmado").dano, "1d8+3");
  assert.equal(m5.ataques.find((a) => a.nome === "Manoplas").dano, "1d8+3", "as manoplas usam o dado marcial quando ele é maior");
  assert.equal(MP.deslocamentoBase(ficha({ classe: "Monge", nivel: 1 })), 6);
  assert.equal(MP.deslocamentoBase(ficha({ classe: "Monge", nivel: 2 })), 7);
  assert.equal(MP.deslocamentoBase(ficha({ classe: "Monge", nivel: 10 })), 8);
  assert.equal(MP.deslocamentoBase(ficha({ raca: "Gnomo" })), 5);
  assert.equal(MP.comCondicoes(6, [{ tipo: "lento", turnos: 2 }]), 3);
  assert.equal(MP.comCondicoes(6, [{ tipo: "preso", turnos: 1 }]), 0);
  assert.equal(MP.comCondicoes(6, [{ tipo: "veloz", turnos: 1 }]), 8);
});

test("raças: resistências (Anão, Infernal, Draconato) e Humano com 1 ponto de atributo a mais", () => {
  assert.deepEqual(R.resistencias(ficha({ raca: "Anão" })), ["veneno"]);
  assert.deepEqual(R.resistencias(ficha({ raca: "Infernal" })), ["fogo"]);
  assert.deepEqual(R.resistencias(ficha({ raca: "Draconato", linhagem: "raio" })), ["raio"]);
  assert.deepEqual(R.resistencias({ nome: "Lobo", pv: 5 }), [], "inimigo sem resistências");
  const blindado = ficha({ status: [{ tipo: "blindado", turnos: 3, elemento: "todos" }] });
  assert.deepEqual(R.resistencias(blindado).sort(), [...R.ELEMENTOS].sort(), "Armadura Infundida: todos os elementos");
  const soma = (f) => Object.values(f.atributos).reduce((s, v) => s + v, 0);
  const alto = at({ for: 17, des: 17, con: 17, int: 10, sab: 8, car: 8 });   // 77: acima do limite
  assert.equal(soma(ficha({ raca: "Humano", atributos: alto })) - soma(ficha({ raca: "Elfo", atributos: alto })), 1);
  assert.equal(PG.efeitos(ficha({ raca: "Elfo" })).iniciativa, 1, "Elfo: +1 na iniciativa");
});

// ── Condições ──

test("condições: Elfo não dorme; ninguém perde a vez duas vezes seguidas; dano da condição respeita a resistência", () => {
  const elfo = ficha({ raca: "Elfo" });
  assert.match(MH.aplicarStatus(elfo, "adormecido", 3), /não cai no sono/);
  assert.equal((elfo.status || []).length, 0);
  const c = { rodada: 1 };
  const ogro = { id: "ini_0", nome: "Ogro", pv: 30, pvMax: 30, status: [] };
  MH.aplicarStatus(ogro, "atordoado", 3);
  assert.equal(MH.processarStatus(ogro, c).pula, true);
  const r2 = MH.processarStatus(ogro, c);
  assert.equal(r2.pula, false, "na vez seguinte ele age");
  assert.match(r2.linhas.join(" "), /não perde a vez duas vezes seguidas/);
  const anao = ficha({ raca: "Anão", status: [{ tipo: "envenenado", turnos: 2 }] });
  const pv = anao.pv;
  MH.processarStatus(anao);
  assert.equal(pv - anao.pv, 1, "veneno: 2 vira 1 no Anão");
  assert.deepEqual(MH.caDasCondicoes({ status: [{ tipo: "escudo", turnos: 1 }, { tipo: "lento", turnos: 1 }] }).valor, 3);
});

// ── Magias e técnicas de efeito ──

const ctxCom = (fichas, inimigos) => ({ codigo: "X", mesa: { combate: { rodada: 1, vez: 0, ordem: fichas.map((f) => ({ id: f.uid, tipo: "pj", nome: f.nome })), inimigos, posicoes: {} }, mundo: null }, fichas: Object.fromEntries(fichas.map((f) => [f.uid, f])) });
const inimigo = (id, o = {}) => ({ id, nome: `Goblin ${id}`, pv: 7, pvMax: 7, ca: 13, ataque: 4, dano: "1d6+2", status: [], ...o });

test("todas as magias e técnicas de utilidade do catálogo têm efeito no jogo (nenhuma é só narração)", () => {
  for (const m of C.MAGIAS.filter((x) => x.tipo === "utilidade")) assert.ok(m.util || m.teleporte, `${m.nome}: sem efeito`);
  for (const t of C.TECNICAS.filter((x) => !x.dano)) assert.ok(t.util, `${t.nome}: sem efeito`);
});

test("Escudo Arcano, Bênção, Restauração Menor e Contramágica: efeito no alvo certo", () => {
  const mago = ficha({ uid: "m", classe: "Mago", atributos: at({ int: 16 }) });
  const aliado = ficha({ uid: "a", nome: "Bia" });
  aliado.pv = 2;
  const ctx = ctxCom([mago, aliado], [inimigo("ini_0")]);
  const escudo = EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Escudo Arcano"), "", {});
  escudo.aplicar();
  assert.equal(MH.statusDe(mago, "escudo").turnos, 1);
  const bencao = EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Bênção"), "", {}).aplicar();
  assert.ok(MH.temStatus(mago, "abencoado") && MH.temStatus(aliado, "abencoado"));
  assert.ok(bencao.mudadas.includes(aliado), "a ficha do aliado é gravada");
  aliado.status = [{ tipo: "envenenado", turnos: 3 }, { tipo: "abencoado", turnos: 2 }];
  const rest = EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Restauração Menor"), "a", { alvoDeCura: () => ({ alvo: aliado }) }).aplicar();
  assert.ok(!MH.temStatus(aliado, "envenenado") && MH.temStatus(aliado, "abencoado"), "tira só as ruins");
  assert.ok(rest.cura >= 1 && aliado.pv > 2);
  const gob = ctx.mesa.combate.inimigos[0];
  gob.status = [{ tipo: "protegido", turnos: 2 }];
  gob.ataque = 0;   // salvaguarda fraca: falha quase sempre
  let falhou = false;
  for (let i = 0; i < 20 && !falhou; i++) {
    gob.status = [{ tipo: "protegido", turnos: 2 }];
    const r = EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Contramágica"), "ini_0", {}).aplicar();
    if (/falha/.test(r.linhas.join(" "))) { falhou = true; assert.ok(MH.temStatus(gob, "atordoado") && !MH.temStatus(gob, "protegido")); }
  }
  assert.ok(falhou);
  assert.equal(EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Contramágica"), "a", {}).erro, "Essa magia é para um inimigo.");
});

test("Sono: reserva de PV derruba os mais fracos; chefe dorme 1 turno; golpe acorda", () => {
  const mago = ficha({ uid: "m", classe: "Mago" });
  const ctx = ctxCom([mago], [inimigo("ini_0", { pv: 3 }), inimigo("ini_1", { pv: 4 }), inimigo("ini_2", { pv: 60, pvMax: 60 })]);
  const orig = Math.random;
  Math.random = () => 0.99;   // 5d8 = 40
  try { EF.planejarUtilidade(ctx, mago, C.magiaDoCatalogo("Sono"), "ini_0", {}).aplicar(); } finally { Math.random = orig; }
  const [a, b, chefe] = ctx.mesa.combate.inimigos;
  assert.ok(MH.temStatus(a, "adormecido") && MH.temStatus(b, "adormecido"));
  assert.ok(!MH.temStatus(chefe, "adormecido"), "60 PV: maior que a reserva");
  const op = EF.opcoesDeRolagem(ctx, mago, {});
  op.ajustarDano({ alvo: "ini_0" }, a, 1, false).depois();
  assert.ok(!MH.temStatus(a, "adormecido"), "o golpe acorda");
});

test("técnicas de efeito do Monge: Defesa Paciente (blindado), Integridade Corporal uma vez por combate", () => {
  const monge = ficha({ uid: "m", classe: "Monge", nivel: 9, atributos: at({ des: 16, sab: 14 }), ataques: [{ nome: "Golpe desarmado" }, { nome: "Defesa Paciente" }, { nome: "Integridade Corporal" }] });
  assert.ok(monge.ataques.find((a) => a.nome === "Defesa Paciente").utilidade);
  const ctx = ctxCom([monge], [inimigo("ini_0")]);
  EF.planejarUtilidade(ctx, monge, C.tecnicaDoCatalogo("Defesa Paciente"), "", {}).aplicar();
  assert.ok(MH.temStatus(monge, "blindado"));
  monge.pv = 1;
  EF.planejarUtilidade(ctx, monge, C.tecnicaDoCatalogo("Integridade Corporal"), "", {}).aplicar();
  assert.ok(monge.pv > 1);
  assert.match(EF.planejarUtilidade(ctx, monge, C.tecnicaDoCatalogo("Integridade Corporal"), "", {}).erro, /uma vez por combate/);
});

test("rolagem: bênção soma 1d4, orientação some depois de usada, iludido tira 2 do inimigo, escudo do alvo sobe a CA", () => {
  const f = ficha({ uid: "a", status: [{ tipo: "abencoado", turnos: 2 }, { tipo: "orientado", turnos: 3 }] });
  const ctx = ctxCom([f], [inimigo("ini_0", { status: [{ tipo: "escudo", turnos: 1 }] })]);
  const rol = { tipo: "ataque", rotulo: "Espada longa vs Goblin", bonus: 4, cd: 13, alvo: "ini_0", motivo: "Espada longa", alcance: "corpo" };
  EF.aoMontarRolagem(ctx, f, rol, {});
  assert.ok(rol.bonus >= 6 && rol.bonus <= 12, `bônus ${rol.bonus}`);
  assert.equal(rol.cd, 18, "escudo do alvo: +5");
  assert.ok(!MH.temStatus(f, "orientado") && rol.gastouOrientacao);
  const turno = EF.opcoesDeTurno({});
  assert.equal(turno.bonusAtaque({ nome: "Orc", status: [{ tipo: "iludido", turnos: 2 }] }, f).valor, -2);
});

test("raças no combate: Meio-orc fica com 1 PV, Infernal revida com fogo, Halfling rola de novo o 1 (uma vez cada)", () => {
  const c = { rodada: 1 };
  const meio = ficha({ uid: "m", raca: "Meio-orc" });
  meio.pv = 0;
  const op = EF.opcoesDeTurno({}, () => 0.99);
  assert.match(op.aoAcertar({ nome: "Orc", pv: 10, ataque: 4 }, meio, 9, c).join(" "), /fica com 1 PV/);
  assert.equal(meio.pv, 1);
  meio.pv = 0;
  op.aoAcertar({ nome: "Orc", pv: 10, ataque: 4 }, meio, 9, c);
  assert.equal(meio.pv, 0, "só uma vez por combate");
  const inf = ficha({ uid: "i", raca: "Infernal" });
  const orc = { nome: "Orc", pv: 30, pvMax: 30, ataque: 4 };
  assert.match(op.aoAcertar(orc, inf, 3, c).join(" "), /Repreensão infernal/);
  assert.ok(orc.pv < 30);
  const hal = ficha({ uid: "h", raca: "Halfling" });
  assert.equal(EF.sorteHalfling(c, hal, 1, () => 0.5).natural, 11);
  assert.equal(EF.sorteHalfling(c, hal, 1, () => 0.5).natural, 1, "só uma vez");
  assert.equal(EF.sorteHalfling(c, ficha({ uid: "x" }), 1).natural, 1, "outras raças não");
});

test("ações de raça: sopro do Draconato (dano no elemento, uma vez), ilusão do Gnomo, Agressivo do Orc", () => {
  const dra = ficha({ uid: "d", raca: "Draconato", linhagem: "gelo", nivel: 6, atributos: at({ con: 14 }) });
  const ctx = ctxCom([dra], [inimigo("ini_0", { pv: 40, pvMax: 40, ataque: 0 })]);
  const r = EF.acaoRacial(ctx, dra, "sopro", "ini_0", {}, () => 0.99);
  assert.ok(r.rolagem && /sopro dracônico \(gelo/.test(r.rolagem.texto));
  assert.ok(ctx.mesa.combate.inimigos[0].pv <= 40 - 9, "3d6 no nível 6");
  assert.match(EF.acaoRacial(ctx, dra, "sopro", "ini_0", {}).erro, /uma vez por combate/);
  assert.equal(EF.dadosDoSopro(16), "5d6");
  const gno = ficha({ uid: "g", raca: "Gnomo" });
  const ctx2 = ctxCom([gno], [inimigo("ini_0")]);
  assert.equal(EF.acaoRacial(ctx2, gno, "ilusao", "ini_0", {}).bonus, true);
  assert.ok(MH.temStatus(ctx2.mesa.combate.inimigos[0], "iludido"));
  const orc = ficha({ uid: "o", raca: "Orc" });
  const desl = { total: 6, usado: 0 };
  const ctx3 = ctxCom([orc], [inimigo("ini_0")]);
  ctx3.mesa.combate.mapa = { colunas: 10, linhas: 10, terreno: [] };
  EF.acaoRacial(ctx3, orc, "agressivo", "", { deslocamentoDe: () => desl });
  assert.equal(desl.total, 9);
  assert.equal(EF.acaoRacial(ctx3, ficha({ uid: "h" }), "sopro", "", {}).erro, "Sua raça não tem essa ação.");
});

// ── Forja ──

const armeiro = (o = {}) => ficha({ uid: "f", nivel: 5, ouro: 1000, inventario: [
  { nome: "Espada longa", qtd: 1, tipo: "equipamento" }, { nome: "Rubi lascado", qtd: 4, tipo: "outro" }, { nome: "Safira lapidada", qtd: 1, tipo: "outro" }], ...o });

test("joias: reconhecidas pelo nome, item com código, qualidades e valores de referência", () => {
  assert.equal(FJ.joiaPeloNome("Rubi lapidado"), "rubi:lapidada");
  assert.equal(FJ.joiaPeloNome("Safira"), "safira:imperfeita");
  assert.equal(FJ.joiaPeloNome("Rubi do rei"), "");
  assert.deepEqual(FJ.QUALIDADES.map((q) => [q.dado, q.nivel, q.valor]), [["1d4", 1, 10], ["1d6", 3, 50], ["1d8", 5, 100], ["2d6", 9, 500], ["2d8", 13, 1000]]);
  const f = armeiro();
  assert.equal(R.itemDaFicha(f, "Rubi lascado").joia, "rubi:lascada");
  assert.equal(NV.valorDeVenda(R.itemDaFicha(f, "Rubi lascado")), 4, "a loja paga 40%");
});

test("forja: engastar dá o dado no elemento da joia, muda o nome e cobra; tirar devolve; potência abre encaixes", () => {
  const f = armeiro();
  const r = FJ.engastar(f, "Espada longa", "Rubi lascado");
  assert.ok(r.ok, r.erro);
  assert.equal(r.item, "Espada longa de Rubi");
  assert.equal(f.ouro, 1000 - 5);
  const it = R.itemDaFicha(f, "Espada longa de Rubi");
  assert.deepEqual(it.arma.joias, ["rubi:lascada"]);
  assert.equal(R.itemDaFicha(f, "Rubi lascado").qtd, 3);
  assert.match(FJ.engastar(f, "Espada longa de Rubi", "Safira lapidada").erro, /não tem encaixe livre/);
  assert.match(FJ.melhorar(f, "Espada longa de Rubi").linha, /Espada longa de Rubi \+1/);
  assert.equal(f.ouro, 995 - 150);
  const e2 = FJ.engastar(f, "Espada longa de Rubi +1", "Safira lapidada");
  assert.equal(e2.item, "Espada longa de Safira +1", "a joia mais valiosa dá o nome");
  assert.equal(f.ataques[0].nome, "Espada longa de Safira +1", "o ataque equipado acompanha");
  // o dado da joia entra no ataque, no elemento dela
  const ctx = ctxCom([f], [inimigo("ini_0", { fraquezas: ["gelo"] })]);
  const rol = { tipo: "ataque", rotulo: "Espada longa de Safira +1 vs Goblin", bonus: 4, cd: 13, alvo: "ini_0", motivo: "Espada longa de Safira +1", alcance: "corpo" };
  EF.aoMontarRolagem(ctx, f, rol, {});
  assert.deepEqual(rol.extras.map((x) => [x.dado, x.elemento]), [["1d4", "fogo"], ["1d8", "gelo"]]);
  const d = EF.opcoesDeRolagem(ctx, f, {}).ajustarDano(rol, ctx.mesa.combate.inimigos[0], 5, false);
  assert.ok(d.dano >= 5 + 1 + 2, "fraqueza no gelo: dobra");
  assert.match(d.avisos.join(" "), /Dano extra: \d+ de fogo, \d+ de gelo \(fraqueza\)/);
  // tirar a joia: devolve ao inventário e cobra metade do valor
  const antes = f.ouro;
  const t = FJ.remover(f, "Espada longa de Safira +1", 1);
  assert.ok(t.ok, t.erro);
  assert.equal(antes - f.ouro, 50);
  assert.equal(R.itemDaFicha(f, "Safira lapidada").qtd, 1);
  // a arma continua válida depois de gravada e lida
  const lida = R.normalizarFicha(JSON.parse(JSON.stringify(f)), "f");
  assert.deepEqual(R.itemDaFicha(lida, "Espada longa de Rubi +1").arma.joias, ["rubi:lascada"]);
});

test("forja: nível mínimo da joia e da potência; 3 joias iguais viram uma melhor; Artífice paga menos", () => {
  const f = armeiro({ nivel: 1 });
  assert.match(FJ.engastar(f, "Espada longa", "Safira lapidada").erro, /pede o nível 5/);
  assert.match(FJ.melhorar(f, "Espada longa").erro, /pede o nível 4/);
  const c = FJ.combinar(f, "Rubi lascado");
  assert.ok(c.ok, c.erro);
  assert.equal(R.itemDaFicha(f, "Rubi lascado").qtd, 1);
  assert.equal(R.itemDaFicha(f, "Rubi imperfeito").qtd, 1);
  assert.equal(f.ouro, 1000 - 10);
  assert.match(FJ.combinar(f, "Rubi lascado").erro, /Precisa de 3/);
  const art = armeiro({ classe: "Artífice", atributos: at({ int: 16 }) });
  FJ.engastar(art, "Espada longa", "Rubi lascado");
  assert.equal(art.ouro, 1000 - 4, "25% mais barato");
  FJ.combinar(art, "Rubi lascado");
  assert.equal(art.ouro, 996, "combinar de graça");
  assert.ok(FJ.remover(art, "Espada longa de Rubi", 0).ok);
  assert.equal(art.ouro, 996, "tirar de graça");
});

test("forja: arma especial do saque com elemento usa um encaixe; o saque e a loja têm joias", () => {
  const f = ficha({ nivel: 9, ouro: 500, inventario: [{ nome: "Espada longa de fogo +1", qtd: 1, tipo: "equipamento", raridade: "raro", arma: { base: "Espada longa", bonus: 1, extra: "1d4", elemento: "fogo" } },
    { nome: "Safira imperfeita", qtd: 2, tipo: "outro" }] });
  assert.deepEqual(FJ.encaixes(R.itemDaFicha(f, "Espada longa de fogo +1").arma), { total: 2, usados: 1, livres: 1 });
  const e = FJ.engastar(f, "Espada longa de fogo +1", "Safira imperfeita");
  assert.ok(e.ok, e.erro);
  assert.match(FJ.engastar(f, e.item, "Safira imperfeita").erro, /encaixe/);
  const saque = NV.gerarSaque({ nivel: 3, classe: "Guerreiro" }, seq(0.9, 0.9, 0.9, 0.99, 0.1));
  assert.ok(saque[0].item?.joia || saque[0].tipo === "ouro" || saque[0].item, "o primeiro é um consumível ou joia");
  let joias = 0;
  for (let i = 0; i < 200; i++) if (NV.gerarSaque({ nivel: 1, classe: "Mago" })[0].item?.joia) joias++;
  assert.ok(joias > 20, `joias no saque: ${joias}/200`);
  const loja = NV.lojaDaFicha(ficha({ classe: "Monge" }));
  assert.ok(loja.some((l) => l.id === "joia:rubi:lascada" && l.preco === 15));
  // todas as qualidades à venda, 6 joias × 5, e a loja nunca paga mais do que cobra
  const joiasDaLoja = loja.filter((l) => l.item.joia);
  assert.equal(joiasDaLoja.length, 30);
  assert.ok(loja.some((l) => l.id === "joia:onix:perfeita" && l.preco === 1200 && l.item.raridade === "lendario"));
  for (const l of joiasDaLoja) assert.ok(FJ.valorDeVenda(l.item.joia) < l.preco, l.id);
  assert.ok(loja.some((l) => l.id === "arma:Manoplas"), "a loja vende armas para o Monge");
  assert.ok(NV.lojaDaFicha(ficha({ classe: "Artífice" })).some((l) => l.id === "arma:Pistola"));
});

// ── Balanceamento ──

test("balanceamento: o encontro se ajusta ao poder do grupo, dentro dos limites, do nível 1 ao 20", () => {
  assert.deepEqual(R.fatorNivel(20), { pv: 4.5, ca: 8, atk: 9, dano: 10, dados: 2 });
  for (const nivel of [1, 5, 10, 15, 20]) {
    const grupo = ["Guerreiro", "Mago", "Clérigo", "Monge"].map((classe, i) => ficha({ uid: `u${i}`, classe, nivel, atributos: at({ for: 16, des: 16, int: 16, sab: 16 }), ca: 15 + Math.floor(nivel / 4) }));
    const g = B.poderDoGrupo(grupo);
    const lista = R.escalarEncontro([{ nome: "Capanga", pv: 7, ca: 13, ataque: 4, dano: "1d6+2" }, { nome: "Bruto", pv: 12, ca: 14, ataque: 5, dano: "1d8+3" }], 4, nivel, grupo);
    assert.equal(lista.length, 5);
    for (const i of lista) {
      assert.ok(i.ca >= Math.round(g.bonus + 9) - 2 && i.ca <= Math.round(g.bonus + 9) + 1, `nível ${nivel}: CA ${i.ca}`);
      assert.ok(i.ataque <= Math.round(g.ca - 11), `nível ${nivel}: ataque ${i.ataque}`);
      assert.ok(B.media(i.dano) <= Math.max(g.pvMenor * 0.4, 4.5) + 0.5, `nível ${nivel}: dano ${i.dano}`);
    }
    const pv = lista.reduce((s, i) => s + i.pv, 0);
    const porRodada = g.dano * B.chance(g.bonus, lista.reduce((s, i) => s + i.ca, 0) / lista.length) * 1.05;
    assert.ok(pv >= porRodada * 2 * 0.9 - lista.length && pv <= porRodada * 3 * 0.9 + lista.length, `nível ${nivel}: ${pv} PV`);
  }
  // sem o grupo, só a escala pelo nível (como antes)
  assert.deepEqual(R.escalarEncontro([{ nome: "Lobo", pv: 10, ca: 12, ataque: 3, dano: "1d6+1" }], 1, 1), [{ nome: "Lobo", pv: 10, ca: 12, ataque: 3, dano: "1d6+1" }]);
});

test("inimigos: salvaguarda cresce com o nível do encontro e o chefe ganha +2", () => {
  assert.equal(EF.bonusSalvaInimigo({ ataque: 4, pvMax: 10 }), 2);
  assert.equal(EF.bonusSalvaInimigo({ ataque: 14, pvMax: 10 }), 7);
  assert.equal(EF.bonusSalvaInimigo({ ataque: 14, pvMax: 80 }), 9);
  assert.ok(EF.ehConjuradorInimigo({ nome: "Xamã goblin" }));
  assert.ok(!EF.ehConjuradorInimigo({ nome: "Lobo" }));
  assert.equal(EF.elementoDoInimigo({ nome: "Elemental de Fogo" }), "fogo");
  const heroi = ficha({ raca: "Anão" });
  assert.equal(EF.opcoesDeTurno({}).ajustarDanoNoHeroi({ nome: "Aranha", elemento: "veneno" }, heroi, 10).dano, 5);
});
