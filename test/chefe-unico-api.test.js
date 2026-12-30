/**
 * Chefe único com o servidor de verdade (banco temporário): o dragão que o Mestre manda sozinho continua sendo um só,
 * e os golpes dele saem um por vez, com a pausa entre eles. Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-chefe-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.ENCONTROS_DE_ESTRADA = "0";
process.env.PAUSA_INIMIGOS_MS = "250";          // os inimigos agem um por vez, com pausa curta
require("./mestre-falso");

const { server, db } = require("../server");

let base;
const gente = {};
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, build = 35 } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2", "x-app-build": String(build) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, o = {}) => api("POST", rota, { ...o, corpo });
const get = (rota, o = {}) => api("GET", rota, o);
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const fichaBase = (nome) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
const combateDb = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");
const fichaDb = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);
const gravarFicha = (codigo, uid, f) => db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, uid);
const linhasDoLog = async (codigo, quem) => {
  const log = (await get(`/api/mesa/${codigo}/log`, { token: quem.token })).d;
  return (Array.isArray(log) ? log : log.log || log.entradas || []).map((e) => e.texto);
};

async function pessoa(nome) {
  const r = await post("/api/auth/registrar", { nome, email: `${nome.toLowerCase()}@chefe.br`, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const n of ["Ana", "Bia", "Caio", "Duda"]) gente[n] = await pessoa(n);
});

/** Mesa com os jogadores dados (o primeiro é o dono), personagens criados e a aventura começada. */
async function mesaCom(nomes) {
  const dono = gente[nomes[0]];
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, { token: dono.token });
  for (const n of nomes.slice(1)) {
    const r = await post(`/api/mesa/entrar/${d.codigo}`, { nome: n }, { token: gente[n].token });
    assert.equal(r.st, 200, JSON.stringify(r.d));
  }
  for (const n of nomes) await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(n) }, { token: gente[n].token });
  const r = await post("/api/comecar-aventura", { codigo: d.codigo }, { token: dono.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return d.codigo;
}


function R_vez(codigo) {
  const c = combateDb(codigo);
  return c ? c.ordem[(Number(c.vez) || 0) % c.ordem.length].id : null;
}

test("chefe sozinho: um dragão só contra quatro heróis; dois golpes por rodada, um depois do outro", async () => {
  const nomes = ["Ana", "Bia", "Caio", "Duda"], codigo = await mesaCom(nomes);
  for (const n of nomes) { const f = fichaDb(codigo, gente[n].id); f.nivel = 5; gravarFicha(codigo, gente[n].id, f); }
  const r = await post("/api/agir", { codigo, texto: "Desafio Vermithrax" }, { token: gente.Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  for (let i = 0; i < 60 && combateDb(codigo)?.inimigosAgindo; i++) await esperar(100);
  const c = combateDb(codigo);
  assert.deepEqual(c.inimigos.map((i) => [i.nome, i.chefe, i.golpes]), [["Vermithrax", true, 2]], "um só, e o jogo decide os golpes");
  assert.equal(c.ordem.length, 5);
  assert.ok(c.inimigos[0].pvMax >= 40);

  // os quatro ao lado dele, com vida de sobra, e a última heroína encerra o turno
  const ini = c.inimigos[0], herois = c.ordem.filter((o) => o.tipo === "pj").map((o) => o.id);
  c.mapa.terreno = []; c.posicoes = { [ini.id]: { x: 5, y: 5 } };
  herois.forEach((id, i) => { c.posicoes[id] = { x: 4 + (i % 2) * 2, y: 4 + (i >> 1) * 2 }; });
  c.ordem = [...herois.map((id) => c.ordem.find((o) => o.id === id)), c.ordem.find((o) => o.tipo === "ini")];
  c.vez = 3; delete c.bloco; delete c.turnos; c.turno = null; ini.pv = ini.pvMax;
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify(c), codigo);
  for (const id of herois) { const f = fichaDb(codigo, id); f.pv = f.pvMax; gravarFicha(codigo, id, f); }
  const quem = Object.values(gente).find((g) => g.id === herois[3]), antes = (await linhasDoLog(codigo, quem)).filter((t) => /^Vermithrax ataca/.test(t)).length;
  const e = await post("/api/encerrar-turno", { codigo }, { token: quem.token });
  assert.equal(e.st, 200, JSON.stringify(e.d));
  const meio = combateDb(codigo);
  assert.ok(meio.inimigosAgindo && meio.golpes?.feitos === 1, "o segundo golpe espera a pausa");
  assert.equal(meio.ordem[meio.vez].id, ini.id, "a vez ainda é do dragão");
  for (let i = 0; i < 60 && combateDb(codigo).inimigosAgindo; i++) await esperar(100);
  const fim = combateDb(codigo);
  assert.equal(fim.golpes, undefined);
  assert.equal(fim.ordem[fim.vez].tipo, "pj", "depois dos golpes, a vez volta aos heróis");
  assert.equal((await linhasDoLog(codigo, quem)).filter((t) => /^Vermithrax ataca/.test(t)).length - antes, 2);
});
