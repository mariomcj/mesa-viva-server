/**
 * Leva 28: o turno como no Baldur's Gate 3 — heróis seguidos na iniciativa agem juntos (bloco), andar depois da
 * ação, testes contra a morte, Levantar, Empurrar (ação bônus), golpe com a segunda arma, Ataque Extra no nível 5,
 * Escudo Arcano e Contramágica como reações automáticas, terreno alto e chão em chamas ou congelado.
 * Unidades puras e o servidor de verdade (banco temporário, Mestre falso).
 */
"use strict";
const { comVideo } = require("./video-dado-teste");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-bg3-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db, encerrarTurnosParados } = require("../server");
const R = require("../regras");
const MO = require("../morte");
const MP = require("../mapa");
const SU = require("../superficies");
const AX = require("../ataque-extra");
const RM = require("../reacoes-magicas");
const PU = require("../push");
const EN = require("../ingles");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, j) => api("POST", rota, { corpo, token: j?.token });
const get = (rota, j) => api("GET", rota, { token: j?.token });

async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome) => ({ nome, raca: "Anão", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });

async function mesaEmJogo(jogadores, extras = {}) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, dono);
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, j);
  for (const j of jogadores) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
    if (extras[j.nome]) editarFicha(d.codigo, j, (f) => { Object.assign(f, extras[j.nome]); if (!("mana" in extras[j.nome])) delete f.mana; });
  }
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, dono)).st, 200);
  return d.codigo;
}
const lerFicha = (codigo, j) => R.normalizarFicha(JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, j.id).dados), j.id);
function editarFicha(codigo, j, fn) {
  const f = JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, j.id).dados);
  fn(f);
  db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, j.id);
}
const gob = (i, extra = {}) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 7, pvMax: 7, ca: 13, ataque: 4, dano: "1", des: 2, alcance: "corpo", ...extra });
function combateFixo({ pjs, inimigos, posicoes, terreno = [] }) {
  return {
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "fixo",
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos,
    mapa: { colunas: 10, linhas: 14, descricao: "Campo de teste", terreno, imagem: "" },
    posicoes: Object.fromEntries(Object.entries(posicoes).map(([id, [x, y]]) => [id, { x, y }])), deslocamento: {},
  };
}
const injetar = (codigo, c) => db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(c), codigo);
const lerCombate = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");
const lerRolagem = (codigo) => JSON.parse(db.prepare("SELECT rolagem FROM mesas WHERE codigo = ?").get(codigo).rolagem || "null");
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;
const textos = (codigo) => db.prepare("SELECT texto FROM log WHERE codigo = ? ORDER BY id").all(codigo).map((r) => r.texto);
const tatica = (codigo, j, tipo, alvo) => post("/api/acao-tatica", { codigo, tipo, ...(alvo ? { alvo } : {}) }, j);
const atacar = (codigo, j, nome, alvo) => post("/api/acao-combate", { codigo, tipo: "ataque", nome, alvo }, j);
const rolar = async (codigo, j, valor) => post("/api/rolar", await comVideo(server, { codigo, valor }, j), j);

let mario, lucia;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@bg3.br");
  lucia = await conta("Lúcia", "lucia@bg3.br");
});

// ── Unidades ──

test("testes contra a morte: 10+ sucesso, menos falha, 1 vale duas, 20 levanta; 3 sucessos estável, 3 falhas fora", () => {
  const dados = (...v) => () => v.shift();
  let f = { nome: "Ana", pv: 0 };
  const rolarSeq = dados(12, 5, 15, 10);
  assert.match(MO.testeDeMorte(f, null, rolarSeq).linhas[0], /^Ana luta pela vida: 12 no teste contra a morte, sucesso \(1\/3 sucessos, 0\/3 falhas\)\.$/);
  MO.testeDeMorte(f, null, rolarSeq);
  MO.testeDeMorte(f, null, rolarSeq);
  const r = MO.testeDeMorte(f, null, rolarSeq);
  assert.deepEqual(f.morte, { sucessos: 3, falhas: 1, estavel: true });
  assert.equal(r.linhas[1], "Ana fica estável: não corre mais perigo, mas segue caído até alguém levantá-lo.");
  assert.deepEqual(MO.testeDeMorte(f, null, () => 20), { linhas: [], mudou: false }, "estável não rola mais");

  f = { nome: "Bia", pv: 0 };
  assert.match(MO.testeDeMorte(f, null, () => 1).linhas[0], /duas falhas \(0\/3 sucessos, 2\/3 falhas\)/);
  const fim = MO.testeDeMorte(f, null, () => 4);
  assert.equal(fim.linhas[1], "Bia sofre a terceira falha e fica fora de combate até o fim da luta.");
  assert.equal(MO.foraDeCombate(f), true);

  f = { nome: "Caio", pv: 0, morte: { sucessos: 1, falhas: 2 } };
  assert.deepEqual(MO.testeDeMorte(f, null, () => 20).linhas, ["Caio tira 20 no teste contra a morte e se levanta com 1 PV!"]);
  assert.deepEqual([f.pv, f.morte], [1, undefined]);
  assert.deepEqual(MO.testeDeMorte({ nome: "De pé", pv: 5 }, null, () => 1), { linhas: [], mudou: false });
  // a ficha guarda os testes só enquanto está caída, e só valores válidos
  assert.deepEqual(R.testesDeMorteValidos({ sucessos: 9, falhas: -1, fora: true, lixo: 1 }), { sucessos: 3, falhas: 0, fora: true });
  assert.equal(R.normalizarFicha({ nome: "X", pv: 3, morte: { sucessos: 1, falhas: 0 } }, "x").morte, undefined);
  for (const l of ["Ana luta pela vida: 12 no teste contra a morte, sucesso (1/3 sucessos, 0/3 falhas).", r.linhas[1], fim.linhas[1]]) assert.ok(EN.traduzir(l), l);
});

test("bloco: heróis seguidos na iniciativa agem juntos; os inimigos esperam todos encerrarem", () => {
  const fichas = { a: { uid: "a", nome: "Ana", pv: 10 }, b: { uid: "b", nome: "Beto", pv: 10 } };
  const c = { rodada: 1, vez: 0, ordem: [{ id: "a", tipo: "pj", nome: "Ana" }, { id: "b", tipo: "pj", nome: "Beto" }, { id: "ini_0", tipo: "ini", nome: "Goblin" }],
    inimigos: [{ id: "ini_0", nome: "Goblin", pv: 5, ca: 10, ataque: 2, dano: "1" }] };
  R.passarVez(c, fichas, null);
  assert.deepEqual(R.membrosDaVez(c).sort(), ["a", "b"]);
  assert.equal(R.naVez(c, "b"), true);
  const chave = R.chaveDaVez(c);
  // Ana encerra: a vez fica com Beto, ninguém ataca
  let o = R.passarVez(c, fichas, "a");
  assert.equal(R.vezAtual(c).id, "b");
  assert.ok(!o.some((x) => /ataca/.test(x.linha)));
  assert.deepEqual(R.membrosDaVez(c), ["b"]);
  assert.equal(R.chaveDaVez(c), chave, "o bloco é uma vez só: a mesma chave (o push não repete)");
  // Beto encerra: o goblin age e a rodada 2 começa com um bloco novo
  o = R.passarVez(c, fichas, "b");
  assert.ok(o.some((x) => /^Goblin ataca /.test(x.linha)));
  assert.equal(c.rodada, 2);
  assert.deepEqual(R.membrosDaVez(c).sort(), ["a", "b"]);
  // sem bloco (opção desligada), só um por vez
  const c2 = { rodada: 1, vez: 0, ordem: c.ordem, inimigos: c.inimigos };
  R.passarVez(c2, fichas, null, { bloco: false });
  assert.deepEqual(R.membrosDaVez(c2), ["a"]);
  // o push avisa os dois, com a mesma chave da vez
  const avisos = PU.vezesDeJogadores({ ...c, id: "cb" }, R);
  assert.deepEqual(avisos.map((v) => v.uid).sort(), ["a", "b"]);
  assert.ok(avisos.every((v) => v.chave.startsWith(`cb|${R.chaveDaVez(c)}|`)));
});

test("bloco: quem está caído rola o teste contra a morte e não entra; com o grupo todo caído não rola", () => {
  const fichas = { a: { uid: "a", nome: "Ana", pv: 0 }, b: { uid: "b", nome: "Beto", pv: 10 } };
  const c = { rodada: 1, vez: 0, ordem: [{ id: "a", tipo: "pj", nome: "Ana" }, { id: "b", tipo: "pj", nome: "Beto" }, { id: "ini_0", tipo: "ini", nome: "Goblin" }],
    inimigos: [{ id: "ini_0", nome: "Goblin", pv: 5, ca: 10, ataque: 2, dano: "1" }] };
  const o = R.passarVez(c, fichas, null, { testeDeMorte: (f) => MO.testeDeMorte(f, c, () => 11) });
  assert.ok(o.some((x) => /^Ana luta pela vida: 11/.test(x.linha)));
  assert.deepEqual(R.membrosDaVez(c), ["b"]);
  // com todos caídos, ninguém rola: o combate acaba
  const todos = { a: { uid: "a", nome: "Ana", pv: 0 }, b: { uid: "b", nome: "Beto", pv: 0 } };
  const c2 = { rodada: 1, vez: 0, ordem: c.ordem, inimigos: c.inimigos };
  const o2 = R.passarVez(c2, todos, null, { testeDeMorte: (f) => MO.testeDeMorte(f, c2, () => 11) });
  assert.ok(!o2.some((x) => /luta pela vida/.test(x.linha)));
});

test("terreno alto: +2 para quem atira de cima, −2 contra quem está no alto; a IA e o mapa padrão conhecem o tipo", () => {
  const mapa = { colunas: 10, linhas: 10, terreno: [{ tipo: "alto", x: 0, y: 0, l: 2, a: 2, nome: "Colina" }] };
  assert.equal(MP.noAlto(mapa, { x: 1, y: 1 }), true);
  assert.equal(MP.noAlto(mapa, { x: 5, y: 5 }), false);
  assert.equal(MP.ajusteDeAltura(mapa, { x: 0, y: 0 }, { x: 5, y: 5 }), MP.BONUS_ALTURA);
  assert.equal(MP.ajusteDeAltura(mapa, { x: 5, y: 5 }, { x: 0, y: 0 }), -MP.BONUS_ALTURA);
  assert.equal(MP.ajusteDeAltura(mapa, { x: 0, y: 0 }, { x: 1, y: 1 }), 0, "os dois no alto: nada muda");
  assert.equal(MP.custoEntrar(MP.tipoEm(mapa, 0, 0)), 1, "subir não custa mais");
  assert.ok(EN.traduzir("O chão pega fogo em 4 casas até o fim da próxima rodada."));
});

test("superfícies: o fogo queima quem atravessa e quem começa a vez nele; o gelo vira terreno difícil; um apaga o outro", () => {
  const c = { rodada: 3, mapa: { colunas: 6, linhas: 6, terreno: [] }, posicoes: { a: { x: 1, y: 1 } } };
  assert.equal(SU.tipoDaMagia("Bola de Fogo"), "fogo");
  assert.equal(SU.tipoDaMagia("Cone de Frio"), "gelo");
  assert.equal(SU.tipoDaMagia("Raio de Gelo"), null, "o truque não congela o chão");
  assert.equal(SU.criar(c, "fogo", [{ x: 1, y: 1 }, { x: 2, y: 1 }]), 2);
  assert.equal(SU.em(c, { x: 2, y: 1 }), "fogo");
  const heroi = { uid: "a", nome: "Ana", pv: 5 };
  assert.deepEqual(SU.aoAtravessar(c, heroi, [{ x: 2, y: 1 }, { x: 3, y: 1 }], () => 2), ["Ana atravessa o chão em chamas: 2 de dano de fogo."]);
  assert.equal(heroi.pv, 3);
  const op = SU.opcoesDeTurno(c, {}, () => 4);
  const t = op.inicioDoTurno(heroi, "pj", c);
  assert.deepEqual([t.linhas[0], t.pula, heroi.pv], ["Ana começa a vez no chão em chamas: 4 de dano de fogo — Ana cai.", true, 0]);
  // o gelo apaga o fogo na mesma casa e deixa o chão difícil
  SU.criar(c, "gelo", [{ x: 2, y: 1 }]);
  assert.equal(SU.em(c, { x: 2, y: 1 }), "gelo");
  assert.equal(SU.em(c, { x: 1, y: 1 }), "fogo");
  assert.equal(MP.custoEntrar(MP.tipoEm(c.mapa, 2, 1)), 2, "gelo: terreno difícil");
  assert.equal(MP.custoEntrar(MP.tipoEm(c.mapa, 1, 1)), 1, "fogo não atrasa: só queima");
  // dura até o fim da próxima rodada
  c.rodada = 4; SU.limpar(c); assert.equal(SU.lista(c).length, 2);
  c.rodada = 5; SU.limpar(c); assert.equal(c.mapa.superficies, undefined);
});

test("Ataque Extra (Guerreiro e Monge no nível 5) e a arma da segunda mão", () => {
  const f = R.normalizarFicha({ nome: "Gil", classe: "Guerreiro", nivel: 5, atributos: { for: 16, des: 14 },
    inventario: [{ nome: "Espada curta", qtd: 1, tipo: "equipamento" }, { nome: "Adaga", qtd: 1, tipo: "equipamento" }], ataques: [{ nome: "Espada curta" }, { nome: "Adaga" }] }, "g");
  assert.equal(AX.temAtaqueExtra(f), true);
  assert.equal(AX.temAtaqueExtra({ ...f, nivel: 4 }), false);
  assert.equal(AX.temAtaqueExtra({ ...f, classe: "Mago" }), false);
  assert.equal(AX.querSegundoGolpe(f, { tipo: "ataque", motivo: "Espada curta" }), true);
  for (const extra of [{ magia: true }, { extra: true }, { segundaArma: true }, { area: {} }]) assert.equal(AX.querSegundoGolpe(f, { tipo: "ataque", ...extra }), false);
  assert.equal(AX.querSegundoGolpe(f, { tipo: "teste" }), false);
  assert.equal(AX.semModificador("1d6+3"), "1d6");
  assert.equal(AX.segundaArma(f, "Espada curta", MP.alcanceDoAtaque).nome, "Adaga");
  assert.equal(AX.segundaArma(f, "Machado", MP.alcanceDoAtaque), null, "a ação não foi com uma das armas");
  const umaSo = R.normalizarFicha({ nome: "Gil", classe: "Guerreiro", inventario: [{ nome: "Espada curta", qtd: 1, tipo: "equipamento" }], ataques: [{ nome: "Espada curta" }] }, "g");
  assert.equal(AX.segundaArma(umaSo, "Espada curta", MP.alcanceDoAtaque), null);
});

test("reações: Escudo Arcano só quando faz o golpe errar; Contramágica contra magia à distância; a regra \"nunca\" desliga", () => {
  const maga = () => R.normalizarFicha({ nome: "Iris", classe: "Mago", nivel: 5, atributos: { int: 16, des: 14 }, mana: 10,
    magias: [{ nome: "Escudo Arcano" }, { nome: "Contramágica" }] }, "i");
  let f = maga();
  const c = { rodada: 1, reacoes: {} };
  const mudadas = new Set();
  let op = RM.opcoesDeTurno(c, { i: f }, mudadas, {});
  assert.equal(op.aoSerAtingido({ nome: "Orc" }, f, { total: 25, ca: 15 }), null, "nem com +5 erraria: não gasta");
  const r = op.aoSerAtingido({ nome: "Orc" }, f, { total: 17, ca: 15 });
  assert.deepEqual([r.ca, r.texto, r.linhas[0]], [5, "Escudo Arcano +5", "Iris reage com Escudo Arcano: CA +5 contra o golpe de Orc."]);
  assert.equal(f.mana, 10 - R.magiaDaFicha(f, "Escudo Arcano").custo);
  assert.ok(mudadas.has(f));
  assert.equal(op.aoSerAtingido({ nome: "Orc" }, f, { total: 17, ca: 15 }), null, "uma reação por rodada");
  assert.ok(EN.traduzir(r.linhas[0]));
  // regra "nunca"
  f = maga(); f.reacoes = { escudo: "nunca" };
  op = RM.opcoesDeTurno({ rodada: 1 }, { i: f }, new Set(), {});
  assert.equal(op.aoSerAtingido({ nome: "Orc" }, f, { total: 17, ca: 15 }), null);
  // Contramágica: só contra magia (à distância com elemento); d20 + bônus de magia contra 10 + ataque do inimigo
  f = maga();
  op = RM.opcoesDeTurno({ rodada: 1 }, { i: f }, new Set(), { rolar: () => 15 });
  assert.equal(op.antesDoGolpe({ nome: "Orc", alcance: "corpo" }), null);
  const cm = op.antesDoGolpe({ nome: "Xamã", alcance: "distancia", elemento: "fogo", ataque: 5 });
  assert.equal(cm.cancelado, true);
  assert.match(cm.linhas[0], /^Iris reage com Contramágica contra a magia de Xamã: 15\+\d+ = \d+ vs CD 15, a magia se desfaz no ar\.$/);
  assert.ok(EN.traduzir(cm.linhas[0]), cm.linhas[0]);
  assert.deepEqual(R.reacoesValidas({ escudo: "nunca", contramagica: "sempre", outra: "nunca" }), { escudo: "nunca" });
  assert.equal(R.reacoesValidas({ escudo: "sempre" }), null);
});

// ── Servidor ──

test("bloco no servidor: os dois heróis agem na mesma vez, cada um com o seu turno; o goblin espera os dois", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: [] }, "Lúcia": { inventario: [] } });
  const c = combateFixo({ pjs: [mario, lucia], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [3, 12], [lucia.id]: [5, 12], ini_0: [4, 2] } });
  c.bloco = { rodada: 1, inicio: 0, ids: [mario.id, lucia.id], feitos: [] };     // como o passarVez monta no começo do combate
  injetar(codigo, c);
  let m = await estado(codigo, mario);
  assert.deepEqual([...m.combate.membrosVez].sort(), [mario.id, lucia.id].sort());
  assert.equal((await estado(codigo, lucia)).combate.turno.id, lucia.id, "cada um do bloco recebe o próprio turno");
  assert.equal(m.combate.turno.id, mario.id);
  // a Lúcia anda e encerra antes do Mário: a vez continua dele
  assert.equal((await post("/api/mover", { codigo, x: 5, y: 10 }, lucia)).st, 200);
  assert.equal((await post("/api/encerrar-turno", { codigo }, lucia)).st, 200);
  m = await estado(codigo, mario);
  assert.deepEqual(m.combate.membrosVez, [mario.id]);
  assert.equal(m.combate.rodada, 1);
  assert.equal((await post("/api/mover", { codigo, x: 3, y: 11 }, lucia)).d.error, "Não é a sua vez.", "quem encerrou espera a próxima rodada");
  assert.equal((await post("/api/mover", { codigo, x: 3, y: 10 }, mario)).st, 200);
  assert.equal((await post("/api/encerrar-turno", { codigo }, mario)).st, 200);
  m = await estado(codigo, mario);
  assert.equal(m.combate.rodada, 2);
  assert.ok(textos(codigo).some((t) => /^Goblin 1 avança/.test(t)), "o goblin agiu depois dos dois");
  assert.deepEqual([...m.combate.membrosVez].sort(), [mario.id, lucia.id].sort());
});

test("Levantar: ação ao lado do aliado caído, volta com 1 PV; fora de combate ninguém levanta", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Lúcia": { inventario: [] } });
  const c = combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [3, 12], [lucia.id]: [5, 12], ini_0: [4, 0] } });
  injetar(codigo, c);
  editarFicha(codigo, lucia, (f) => { f.pv = 0; f.morte = { sucessos: 1, falhas: 1 }; });
  let r = await tatica(codigo, mario, "levantar", lucia.id);
  assert.deepEqual([r.st, r.d.error], [409, "Para levantar Lúcia, fique ao lado dele."]);
  assert.equal((await post("/api/mover", { codigo, x: 4, y: 12 }, mario)).st, 200);
  r = await tatica(codigo, mario, "levantar", lucia.id);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const f = lerFicha(codigo, lucia);
  assert.deepEqual([f.pv, f.morte], [1, undefined]);
  assert.ok(textos(codigo).includes("Mário levanta Lúcia, que volta à luta com 1 PV."));
  assert.equal(lerCombate(codigo).turnos?.[mario.id]?.acaoUsada ?? lerCombate(codigo).turno.acaoUsada, true);
  // fora de combate (3 falhas): não levanta
  const codigo2 = await mesaEmJogo([mario, lucia]);
  injetar(codigo2, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 0] } }));
  editarFicha(codigo2, lucia, (x) => { x.pv = 0; x.morte = { sucessos: 0, falhas: 3, fora: true }; });
  r = await tatica(codigo2, mario, "levantar", lucia.id);
  assert.deepEqual([r.st, r.d.error], [409, "Lúcia está fora de combate até o fim da luta."]);
  for (const t of ["Mário levanta Lúcia, que volta à luta com 1 PV.", "Lúcia está fora de combate até o fim da luta.", "Para levantar Lúcia, fique ao lado dele."]) assert.ok(EN.traduzir(t), t);
});

test("Empurrar: ação bônus contra o inimigo ao lado (Força contra Destreza); a ação continua livre; uma por turno", async () => {
  const codigo = await mesaEmJogo([mario]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 6], ini_0: [4, 5] } }));
  let r = await tatica(codigo, mario, "empurrar", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const t = textos(codigo);
  const linha = t.find((x) => /^Mário empurra Goblin 1 para E5|^Goblin 1 resiste ao empurrão de Mário/.test(x)) || t.find((x) => /empurr/.test(x));
  assert.ok(linha, t.slice(-5).join(" | "));
  assert.ok(EN.traduzir(linha), linha);
  const c = lerCombate(codigo);
  const turno = c.turnos?.[mario.id] || c.turno;
  assert.deepEqual([turno.bonusUsada, !!turno.acaoUsada], [true, false]);
  if (/empurra Goblin 1 para/.test(linha)) assert.deepEqual(c.posicoes.ini_0, { x: 4, y: 4 });
  r = await tatica(codigo, mario, "empurrar", "ini_0");
  assert.deepEqual([r.st, r.d.error], [409, "Você já usou sua ação bônus neste turno."]);
  // sem mapa não há empurrão
  const semMapa = lerCombate(codigo); delete semMapa.mapa; delete semMapa.posicoes; semMapa.turnos = {}; semMapa.turno = null;
  injetar(codigo, semMapa);
  assert.equal((await tatica(codigo, mario, "empurrar", "ini_0")).st, 409);
});

test("segunda arma: depois do ataque com uma arma, a outra golpeia como ação bônus (sem o modificador no dano)", async () => {
  const duas = { inventario: [{ nome: "Espada curta", qtd: 1, tipo: "equipamento" }, { nome: "Adaga", qtd: 1, tipo: "equipamento" }], ataques: [{ nome: "Espada curta" }, { nome: "Adaga" }] };
  const codigo = await mesaEmJogo([mario], { "Mário": duas });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 6], ini_0: [4, 5] } }));
  let r = await post("/api/ataque-bonus", { codigo, alvo: "ini_0" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Primeiro ataque com uma arma; depois a outra mão golpeia."]);
  r = await atacar(codigo, mario, "Espada curta", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  await rolar(codigo, mario, 2);
  r = await post("/api/ataque-bonus", { codigo, alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.segundaArma, true);
  assert.match(r.d.rolagem.rotulo, /\(segunda arma\)$/);
  assert.doesNotMatch(r.d.rolagem.dano, /\+\d+$/);
  assert.ok(textos(codigo).includes("Golpeia Goblin 1 com Adaga na outra mão."));
  assert.ok(EN.traduzir("Golpeia Goblin 1 com Adaga na outra mão."));
  await rolar(codigo, mario, 2);
  r = await post("/api/ataque-bonus", { codigo, alvo: "ini_0" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Você já usou sua ação bônus neste turno."]);
  // com uma arma só, não há segunda
  const codigo2 = await mesaEmJogo([mario]);
  injetar(codigo2, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 6], ini_0: [4, 5] } }));
  assert.equal((await atacar(codigo2, mario, "Machado de batalha", "ini_0")).st, 200);
  await rolar(codigo2, mario, 2);
  r = await post("/api/ataque-bonus", { codigo: codigo2, alvo: "ini_0" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Para golpear com a outra mão, leve uma arma de uma mão em cada mão, do mesmo jeito que atacou (corpo a corpo ou à distância)."]);
});

test("Ataque Extra no servidor: o Guerreiro de nível 5 ataca duas vezes na mesma ação; o de nível 4, uma", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { nivel: 5 } });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 6], ini_0: [4, 5] } }));
  assert.equal((await atacar(codigo, mario, "Machado de batalha", "ini_0")).st, 200);
  await rolar(codigo, mario, 2);
  const rol = lerRolagem(codigo);
  assert.ok(rol, "o segundo golpe ficou pendente");
  assert.equal(rol.extra, true);
  assert.match(rol.rotulo, /\(Ataque Extra\)$/);
  const linha = textos(codigo).find((t) => t.startsWith("Ataque Extra: "));
  assert.equal(linha, "Ataque Extra: Mário ataca Goblin 1 com Machado de batalha. Role o dado.");
  assert.ok(EN.traduzir(linha), linha);
  await rolar(codigo, mario, 2);
  assert.equal(lerRolagem(codigo), null, "não há terceiro golpe");
  const c = lerCombate(codigo);
  assert.equal((c.turnos?.[mario.id] || c.turno).acaoUsada, true);

  const codigo4 = await mesaEmJogo([mario], { "Mário": { nivel: 4 } });
  injetar(codigo4, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 6], ini_0: [4, 5] } }));
  assert.equal((await atacar(codigo4, mario, "Machado de batalha", "ini_0")).st, 200);
  await rolar(codigo4, mario, 2);
  assert.equal(lerRolagem(codigo4), null);
});

test("reações na ficha e testes contra a morte na mesa: só valores válidos; só o dono muda a mesa", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  assert.equal((await post("/api/reacoes", { codigo, escudo: "talvez" }, mario)).st, 400);
  let r = await post("/api/reacoes", { codigo, escudo: "nunca" }, mario);
  assert.deepEqual(r.d.reacoes, { escudo: "nunca", contramagica: "sempre" });
  assert.deepEqual(lerFicha(codigo, mario).reacoes, { escudo: "nunca" });
  r = await post("/api/reacoes", { codigo, escudo: "sempre" }, mario);
  assert.equal(lerFicha(codigo, mario).reacoes, undefined, "tudo no padrão: nada guardado");

  assert.equal((await estado(codigo, mario)).testesMorte, true, "ligado por padrão");
  assert.equal((await post("/api/configurar-mesa", { codigo, testesMorte: false }, lucia)).st, 403);
  assert.equal((await post("/api/configurar-mesa", { codigo, testesMorte: false }, mario)).st, 200);
  assert.equal((await estado(codigo, lucia)).testesMorte, false);
  assert.ok(EN.traduzir("Só o dono da mesa muda os testes contra a morte."));
});

test("turno parado depois da ação passa sozinho (FIM_TURNO_S); antes da ação, não", async () => {
  const codigo = await mesaEmJogo([mario]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 12], ini_0: [4, 0] } }));
  await encerrarTurnosParados(Date.now() + 10 * 60_000);       // (as outras mesas deste arquivo também passam)
  assert.equal(lerCombate(codigo).rodada, 1, "sem ação feita, o turno não acaba sozinho");
  assert.equal((await post("/api/agir", { codigo, texto: "Olho em volta" }, mario)).st, 200);
  assert.equal(lerCombate(codigo).rodada, 1);
  assert.ok(await encerrarTurnosParados(Date.now() + 10 * 60_000) >= 1);
  assert.equal(lerCombate(codigo).rodada, 2);
  assert.ok(textos(codigo).includes("Mário encerra o turno."));
});
