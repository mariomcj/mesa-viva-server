/**
 * Mestre veterano (veterano.js), sem o servidor: sucesso com custo, moral e rendição, verbetes do livro de regras,
 * relógios de ameaça, segredos, boatos e o resumo dos atos. Banco em memória para os ganchos.
 * Rodar: npm test
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3");
const R = require("../regras");
const M = require("../mestre");
const V = require("../veterano");

/** rng que devolve os valores da lista, em ordem (e repete o último). */
const sequencia = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

test("sucesso com custo: de 1 a 3 abaixo da CD num teste; nunca em ataque, nunca no 1 natural, nada sem a faixa", () => {
  const teste = (natural, extra = {}) => R.resolverRolagem({ tipo: "teste", rotulo: "Furtividade", bonus: 3, cd: 12, faixaCusto: 3, ...extra }, natural, null, "Ana");
  assert.deepEqual([teste(9).sucesso, teste(9).custo], [true, undefined]);                  // 12: sucesso limpo
  assert.deepEqual([teste(8).sucesso, teste(8).custo], [true, true]);                       // 11
  assert.deepEqual([teste(6).sucesso, teste(6).custo], [true, true]);                       // 9 = CD − 3
  assert.match(teste(6).descricao, /— sucesso com custo\.$/);
  assert.deepEqual([teste(5).sucesso, teste(5).custo], [false, undefined]);                 // 8: falha
  assert.equal(R.resolverRolagem({ tipo: "teste", rotulo: "Atletismo", bonus: 15, cd: 17, faixaCusto: 3 }, 1, null, "Ana").sucesso, false);
  assert.equal(teste(8, { faixaCusto: undefined }).sucesso, false);                        // rolagem antiga, sem a faixa
  const ataque = R.resolverRolagem({ tipo: "ataque", rotulo: "Machado vs Goblin", bonus: 3, cd: 12, faixaCusto: 3, dano: "1d6", alvo: "g1" }, 8, { inimigos: [{ id: "g1", nome: "Goblin", pv: 7 }] }, "Ana");
  assert.deepEqual([ataque.sucesso, ataque.custo], [false, undefined]);
  // o selo que o app mostra
  const selo = require("../melhorias").seloDaRolagem;
  assert.equal(selo({ tipo: "teste", cd: 12 }, teste(8)), "sucesso, com custo");
  assert.equal(selo({ tipo: "teste", cd: 12 }, teste(5)), "");
  // desligado no .env
  process.env.MESTRE_SUCESSO_COM_CUSTO = "0";
  try { assert.equal(V.faixaDeCusto(), 0); } finally { delete process.env.MESTRE_SUCESSO_COM_CUSTO; }
  assert.equal(V.faixaDeCusto(), 3);
});

test("moral: destemidos e chefes lutam até o fim; o líder caído e a metade caída fazem testar uma vez; animais fogem, os outros podem se render", () => {
  const nunca = () => false;
  const c = (inimigos) => ({ inimigos });
  // esqueleto e chefe: nem com tudo contra
  const esq = { id: "e", nome: "Esqueleto guerreiro", pv: 1, pvMax: 10 };
  assert.equal(V.decidirMoral(esq, c([esq, { id: "x", nome: "Capitão", pv: 0, pvMax: 30 }]), [], () => true, () => 0.99), "");
  const chefe = { id: "b", nome: "Ogro", pv: 2, pvMax: 60 };
  assert.equal(V.decidirMoral(chefe, c([chefe]), [], () => true, () => 0), "");
  assert.equal(V.ehDestemido({ nome: "Zumbis da mina" }), true);
  assert.equal(V.ehAnimal({ nome: "Lobo cinzento" }), true);

  // o capitão caiu: o bandido testa (2d6 = 12 > 8) e se rende (rng < 0.5)
  const cap = { id: "c", nome: "Capitão Ferrugem", pv: 0, pvMax: 20 }, band = { id: "b1", nome: "Bandido", pv: 8, pvMax: 8 }, band2 = { id: "b2", nome: "Bandido", pv: 8, pvMax: 8 };
  const comb = c([cap, band, band2]);
  assert.equal(V.liderDe(comb.inimigos), cap);
  assert.equal(V.decidirMoral(band, comb, [], nunca, sequencia(0.99, 0.99, 0.1)), "rende");
  // o mesmo motivo não testa de novo
  assert.equal(V.decidirMoral(band, comb, [], nunca, () => 0.99), "");
  // dado baixo (2d6 = 2): segura a moral
  assert.equal(V.decidirMoral(band2, comb, [], nunca, () => 0), "");
  assert.deepEqual(comb.moral, { b1: ["lider"], b2: ["lider"] });
  // metade do grupo caiu (2 de 3): quem sobrou testa por esse motivo também
  band.pv = 0;
  assert.equal(V.decidirMoral(band2, comb, [], nunca, sequencia(0.99, 0.99, 0.9)), "foge");
  assert.deepEqual(comb.moral.b2, ["lider", "metade"]);

  // animal com metade da vida foge (nunca se rende)
  const lobo = { id: "l", nome: "Lobo", pv: 4, pvMax: 10 };
  assert.equal(V.decidirMoral(lobo, c([lobo, { id: "l2", nome: "Lobo", pv: 10, pvMax: 10 }]), [], nunca, () => 0.1), "foge");
  // a regra antiga (muito ferido e em desvantagem) continua valendo
  const g = { id: "g", nome: "Goblin", pv: 1, pvMax: 7 };
  assert.equal(V.decidirMoral(g, c([g]), [], () => true, () => 0.9), "foge");
});

test("passarVez: quem se rende sai do combate com o aviso certo; a fuga antiga continua igual", () => {
  const jogar = (resposta) => {
    const comb = R.iniciarCombate([{ uid: "a", nome: "Ana", pv: 10, pvMax: 10, ca: 12, atributos: { des: 10 } }], [{ nome: "Bandido", pv: 8, ca: 11, ataque: 3, dano: "1d4", des: 20 }]);
    comb.vez = comb.ordem.findIndex((o) => o.tipo === "ini");
    const linhas = R.passarVez(comb, { a: { uid: "a", nome: "Ana", pv: 10, pvMax: 10, ca: 12 } }, null, { foge: () => resposta });
    return { comb, texto: JSON.stringify(linhas) };
  };
  const r1 = jogar("rende");
  assert.match(r1.texto, /Bandido larga as armas e se rende\./);
  assert.deepEqual([r1.comb.inimigos[0].pv, r1.comb.inimigos[0].fugiu, r1.comb.inimigos[0].rendeu], [0, true, true]);
  assert.match(jogar("foge").texto, /Bandido perde a coragem e foge do combate\./);
  const r3 = jogar(true);
  assert.match(r3.texto, /Bandido está muito ferido e foge do combate\./);
  assert.equal(r3.comb.inimigos[0].rendeu, undefined);
});

test("verbetes: magias, técnicas e raças pelo nome (mecânico ou do tema); condições só nas linhas do jogo", () => {
  const achados = V.verbetesNoTexto("Ana conjura Raio de Gelo no goblin", null, "Goblin fica lento por 2 turnos.");
  assert.equal(achados.length, 2);
  assert.match(achados[0], /^Raio de Gelo: magia de Mago \(truque, sem custo\), dano 1d8/);
  assert.match(achados[1], /^lento: condição: anda metade/);
  // "preso" na narração é só uma palavra
  assert.deepEqual(V.verbetesNoTexto("O lustre está preso por uma corda velha."), []);
  // nome do tema
  const noTema = (n) => (n === "Mísseis Mágicos" ? "Balas de Prata" : n);
  assert.match(V.verbetesNoTexto("Dispara as Balas de Prata contra o coiote", noTema)[0], /^Mísseis Mágicos \(no tema: Balas de Prata\): magia/);
  // raça
  assert.match(V.verbetesNoTexto("O anão ri alto")[0], /^Anão: raça: Resistente a veneno/);
  assert.ok(V.verbetesNoTexto("Raio de Gelo, Mísseis Mágicos, Bola de Fogo, Escudo Arcano, Cura pelas Mãos, anão, elfo").length <= 4);
});

test("arco: ameaças e segredos entram na normalização e no pedido; os arcos de reserva trazem uma ameaça", () => {
  const atos = [{ objetivo: "a" }, { objetivo: "b" }, { objetivo: "c" }];
  const a = M.normalizarArco({ titulo: "T", atos, ameacas: [{ nome: "O ritual", partes: 4, consequencia: "o portal abre" }, { nome: "B", partes: 7 }, { nome: "C" }],
    segredos: ["um", " ", "dois", ...Array(12).fill("mais")] });
  assert.deepEqual(a.ameacas, [{ nome: "O ritual", partes: 4, consequencia: "o portal abre" }, { nome: "B", partes: 6, consequencia: "" }]);
  assert.equal(a.segredos.length, 10);
  assert.ok(!("ameacas" in M.normalizarArco({ titulo: "T", atos })));          // arco sem ameaças fica como antes
  const p = M.promptArco({ tema: require("../temas").temaPorId("classico"), duracao: "curta", fichas: [], tom: "epico" });
  assert.match(p, /"ameacas":\[\{"nome":"str","partes":6,"consequencia":"str"\}\],"segredos":\[/);
  assert.equal(M.arcoPedraFunda().ameacas[0].nome, "O cristal desperta");
  assert.equal(M.arcoPedraFunda().segredos.length, 6);
  assert.equal(M.arcoMinimo("faroeste").ameacas[0].partes, 6);
  // as regras de arbitragem estão no prompt do Mestre
  const ctx = M.contexto({ tema: "classico", duracao: "curta", fase: "jogo", resumo: "" }, [], []);
  assert.match(ctx, /ARBITRAGEM \(o juiz é você, e a ficha manda\):/);
  assert.match(ctx, /O jogador declara a tentativa, não o resultado/);
});

test("relógios: começam das ameaças do arco, marcam até completar, recuam e a TV só vê nome e partes", () => {
  const estado = V.normalizarEstado(null);
  assert.equal(V.iniciar(estado, { ameacas: [{ nome: "O ritual na torre", partes: 4, consequencia: "o portal abre" }] }), true);
  assert.equal(V.iniciar(estado, { ameacas: [] }), false);                                  // só uma vez
  const r = V.relogioPorNome(estado, "ritual na torre");
  assert.equal(r.nome, "O ritual na torre");
  assert.equal(V.marcar(r, 2), "Ameaça avança — O ritual na torre: 2/4");
  assert.equal(V.marcar(r, -1), "Ameaça recua — O ritual na torre: 1/4");
  assert.equal(V.marcar(r, 5), "Ameaça completa — O ritual na torre!");
  assert.equal(V.marcar(r, 1), "");                                                          // completo não anda mais
  assert.deepEqual(V.relogiosPublicos(estado), [{ nome: "O ritual na torre", partes: 4, marcadas: 4 }]);
  // estado que volta do banco: limpo e com limites
  const lido = V.normalizarEstado(JSON.stringify({ iniciado: true, relogios: [{ nome: "X", partes: 5, marcadas: 99 }], revelados: [1, 1, 30, -1], resumosAtos: { 1: "foi assim", 9: "não" } }));
  assert.deepEqual([lido.relogios[0].partes, lido.relogios[0].marcadas, lido.revelados, lido.resumosAtos], [6, 6, [1], { 1: "foi assim" }]);
});

test("bloco do contexto: relógio que completou, segredos ainda guardados, atos anteriores, boato, prisioneiros e a reação com a reputação", () => {
  const estado = V.normalizarEstado({ iniciado: true, relogios: [{ nome: "O ritual", partes: 4, marcadas: 4, consequencia: "o portal abre" }],
    revelados: [0], resumosAtos: { 1: "O grupo achou o sino.", 2: "não deve aparecer no ato 2" }, boato: { texto: "A Guilda espalhou uma mentira", narr: 0 }, prisioneiros: [{ nome: "Bandido" }] });
  const arco = { segredos: ["SEGREDO-A", "SEGREDO-B"] };
  const b = V.blocoDoContexto({ ato: 2 }, estado, { arco, reputacao: { "Guilda": 6, "Guarda": -2, "Neutros": 0 }, rng: () => 0.99, recentes: [] });
  assert.match(b, /RELÓGIOS DE AMEAÇA[\s\S]*- "O ritual": 4\/4 \(COMPLETO\) — quando completar: o portal abre/);
  assert.match(b, /O RELÓGIO "O ritual" ACABOU DE COMPLETAR[^\n]*o portal abre/);
  assert.ok(!b.includes("SEGREDO-A") && b.includes("[2] SEGREDO-B"));
  assert.match(b, /Ato 1: O grupo achou o sino\./);
  assert.ok(!b.includes("não deve aparecer"));
  assert.match(b, /BOATO DO DIA[^\n]*A Guilda espalhou uma mentira/);
  assert.match(b, /PRISIONEIROS[^\n]*Bandido/);
  assert.match(b, /2d6 = 12\): [^\n]*prestativo[^\n]*Guilda \+2; Guarda -1/);
  assert.match(b, /"relogios": \{"nome do relógio": 1\}/);
  assert.match(b, /"revelou": \[número\]/);
  assert.match(b, /"boato_usado": true/);
  // em combate: sem reação, boato nem prisioneiros; já avisado: sem a ordem da consequência
  estado.relogios[0].avisado = true;
  const emLuta = V.blocoDoContexto({ ato: 2, combate: { inimigos: [] } }, estado, { arco, recentes: [] });
  assert.ok(!/REAÇÃO|BOATO|PRISIONEIROS|ACABOU DE COMPLETAR/.test(emLuta));
  assert.equal(V.reacaoDe(2).split(":")[0], "hostil");
  assert.equal(V.reacaoDe(7).split(":")[0], "neutro");
  assert.deepEqual([6, 2, 1, -2, -5].map(V.ajusteDaReputacao), [2, 1, 0, -1, -2]);
});

// ── Ganchos com um banco em memória ──
function ambiente(arco) {
  const db = new Database(":memory:");
  db.exec(`CREATE TABLE mesas (codigo TEXT PRIMARY KEY, fase TEXT, tema TEXT, arco TEXT, ato INTEGER, arcoConcluido INTEGER, resumo TEXT, mundo TEXT, combate TEXT);
    CREATE TABLE log (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, tipo TEXT, texto TEXT);`);
  db.prepare("INSERT INTO mesas VALUES ('M1', 'jogo', 'classico', ?, 1, 0, 'resumo velho', ?, NULL)").run(JSON.stringify(arco), JSON.stringify({ reputacao: { "Guilda": 3 } }));
  const contextos = [];
  const salvarMesa = (codigo, campos) => {
    for (const [k, v] of Object.entries(campos)) db.prepare(`UPDATE mesas SET ${k} = ? WHERE codigo = ?`).run(v !== null && typeof v === "object" ? JSON.stringify(v) : v, codigo);
  };
  const fichas = [];
  const VET = V.instalar({ db, salvarMesa, salvarFicha: (c, f) => fichas.push({ ...f }), registrar: (codigo, ...e) => { for (const x of e) db.prepare("INSERT INTO log (codigo, tipo, texto) VALUES (?, ?, ?)").run(codigo, x.tipo, x.texto); },
    json: (v) => { try { return JSON.parse(v); } catch { return null; } },
    M: { acrescentarAoContexto: (f) => contextos.push(f), numAto: M.numAto, arcoEfetivo: () => null },
    T: { nomeNoTema: (t, n) => n, temaPorId: (id) => ({ id }) } });
  const estado = () => JSON.parse(db.prepare("SELECT veterano FROM mesas WHERE codigo = 'M1'").get().veterano || "null");
  const linhas = () => db.prepare("SELECT texto FROM log ORDER BY id").all().map((r) => r.texto);
  const contexto = (ato = 1) => contextos.map((f) => f({ codigo: "M1", fase: "jogo", ato, arcoConcluido: 0 })).join("");
  return { db, VET, estado, linhas, contexto, fichas };
}
const ARCO = { titulo: "T", vilao: { nome: "Vária Corvo" }, atos: [{ objetivo: "a" }, { objetivo: "b" }, { objetivo: "c" }],
  ameacas: [{ nome: "O ritual na torre", partes: 4, consequencia: "o portal abre" }], segredos: ["SEGREDO-A", "SEGREDO-B", "SEGREDO-C"] };

test("ganchos: o contexto inicia os relógios; a IA marca e revela; o dia vira com boato; a mesa parada empurra; o ato guarda o resumo", () => {
  const { VET, estado, linhas, contexto, db } = ambiente(ARCO);
  assert.match(contexto(), /- "O ritual na torre": 0\/4/);
  assert.equal(estado().relogios[0].marcadas, 0);

  const ctx = { codigo: "M1", mesa: { ato: 1, arcoConcluido: 0, resumo: "resumo velho" }, fichas: {} };
  VET.aoNarrar(ctx, { narracao: "x", relogios: { "o ritual na torre": 2, "não existe": 2 }, revelou: [1, 9] });
  assert.deepEqual(linhas(), ["Ameaça avança — O ritual na torre: 2/4"]);
  assert.deepEqual(estado().revelados, [0]);
  assert.ok(!contexto().includes("SEGREDO-A"));

  VET.aoVirarDia("M1", () => 0);                     // a primeira facção ("Guilda") e a primeira ação
  assert.equal(linhas().at(-1), "Ameaça avança — O ritual na torre: 3/4");
  assert.match(estado().boato.texto, /^Guilda ganhou terreno/);
  assert.match(contexto(), /BOATO DO DIA[^\n]*Guilda ganhou terreno/);
  VET.aoNarrar(ctx, { narracao: "x", boato_usado: true });
  assert.equal(estado().boato, null);

  VET.aoEmpurrar(ctx);                               // a mesa empacou: a ameaça completa
  assert.equal(linhas().at(-1), "Ameaça completa — O ritual na torre!");
  assert.match(contexto(), /ACABOU DE COMPLETAR/);
  VET.aoNarrar(ctx, { narracao: "o portal se abre" });            // a consequência foi narrada
  assert.ok(!contexto().includes("ACABOU DE COMPLETAR"));
  const n = linhas().length;
  VET.aoEmpurrar(ctx);                               // nada mais a encher
  assert.equal(linhas().length, n);

  // o ato vira nesta resposta (o arco já gravou o ato 2): o resumo do ato 1 fica guardado
  db.prepare("UPDATE mesas SET ato = 2 WHERE codigo = 'M1'").run();
  VET.aoNarrar(ctx, { narracao: "x", resumo: "No ato 1 o grupo achou o sino." });
  assert.deepEqual(estado().resumosAtos, { 1: "No ato 1 o grupo achou o sino." });
  assert.match(contexto(2), /Ato 1: No ato 1 o grupo achou o sino\./);
  assert.ok(!contexto(1).includes("ATOS ANTERIORES"));

  // a mesa que vai para o app não leva o estado
  const pub = { veterano: "segredo" };
  VET.mesaPublica(pub);
  assert.deepEqual(pub, {});
  assert.deepEqual(VET.relogiosDaMesa({ codigo: "M1", fase: "jogo" }), [{ nome: "O ritual na torre", partes: 4, marcadas: 4 }]);
  VET.aoReiniciar("M1");
  assert.equal(estado(), null);
});

test("ganchos: o custo sorteado (ferimento sem derrubar, a ameaça que avança), a complicação na falha e os prisioneiros do fim do combate", () => {
  const { VET, estado, linhas, fichas } = ambiente(ARCO);
  const ctx = { codigo: "M1", mesa: {}, fichas: {} };
  const rol = { tipo: "teste", rotulo: "Atletismo", cd: 12 };
  // custo 3 da lista = ferimento (1d4; rng 0.99 → 4), mas Ana só tem 2 PV: perde 1
  const i = V.CUSTOS.findIndex((c) => c.id === "ferimento");
  const ana = { uid: "a", nome: "Ana", pv: 2, pvMax: 10 };
  let r = VET.depoisDaRolagem(ctx, ana, rol, { sucesso: true, custo: true }, sequencia((i + 0.5) / V.CUSTOS.length, 0.99));
  assert.equal(ana.pv, 1);
  assert.deepEqual(r.linhas, ["Ana se machuca no esforço: 1 de dano."]);
  assert.match(r.texto, /^SUCESSO COM CUSTO: Ana consegue o que tentou, mas paga um preço — se machuca de leve no esforço \(1 de dano, já aplicado pelo jogo\)\./);
  assert.equal(fichas.length, 1);
  // com 1 PV, nada de dano
  r = VET.depoisDaRolagem(ctx, ana, rol, { sucesso: true, custo: true }, sequencia((i + 0.5) / V.CUSTOS.length, 0.99));
  assert.deepEqual([ana.pv, r.linhas], [1, []]);
  // o perigo avança: a ameaça anda uma parte
  const p = V.CUSTOS.findIndex((c) => c.id === "perigo");
  r = VET.depoisDaRolagem(ctx, ana, rol, { sucesso: true, custo: true }, () => (p + 0.5) / V.CUSTOS.length);
  assert.deepEqual(r.linhas, ["Ameaça avança — O ritual na torre: 1/4"]);
  assert.equal(estado().relogios[0].marcadas, 1);
  // falha de perícia: complicação; falha de salvaguarda e sucesso limpo: nada
  assert.match(VET.depoisDaRolagem(ctx, ana, rol, { sucesso: false }, () => 0).texto, /^FALHA COM COMPLICAÇÃO: a situação piora/);
  assert.equal(VET.depoisDaRolagem(ctx, ana, { ...rol, rotulo: "Salvaguarda de Destreza" }, { sucesso: false }).texto, "");
  assert.equal(VET.depoisDaRolagem(ctx, ana, rol, { sucesso: true }).texto, "");
  assert.equal(VET.depoisDaRolagem(ctx, ana, { tipo: "ataque" }, { sucesso: false }).texto, "");
  // a faixa só vai nos testes
  assert.equal(VET.antesDaRolagem({ tipo: "teste" }).faixaCusto, 3);
  assert.equal(VET.antesDaRolagem({ tipo: "ataque" }).faixaCusto, undefined);

  // quem se rendeu vira prisioneiro e some depois de algumas narrações fora de combate
  VET.aoFimDoCombate(ctx, { inimigos: [{ nome: "Bandido", rendeu: true, fugiu: true }, { nome: "Goblin", fugiu: true }] });
  assert.deepEqual(estado().prisioneiros, [{ nome: "Bandido", narr: 0 }]);
  for (let k = 0; k < 8; k++) VET.aoNarrar({ ...ctx, mesa: { ato: 1 } }, { narracao: "x" });
  assert.deepEqual(estado().prisioneiros, []);
  assert.ok(linhas().every((l) => !l.includes("undefined")));
});
