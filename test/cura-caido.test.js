/**
 * Cura com item num aliado pelo texto ("passo a poção no Thorin caído"): o código gasta o item de quem usa e rola a
 * cura do próprio item, em vez de só passar a poção para o inventário de quem está caído.
 * Servidor de verdade com banco temporário e Mestre falso. Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-cura-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.CARTOES_PASTA = path.join(pasta, "cartoes");
process.env.VIDEO_PASTA = path.join(pasta, "videos");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
process.env.ENCONTROS_DE_ESTRADA = "0";
process.env.PREMIOS_COMBATE = "0";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");
const I = require("../ingles");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = t; }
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
const fichaDe = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);
function mudarFicha(codigo, uid, fn) {
  const f = fichaDe(codigo, uid);
  fn(f);
  db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, uid);
}
const qtd = (f, nome) => (f.inventario || []).find((x) => x.nome === nome)?.qtd || 0;

let mario, lucia, codigo;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@cura.br");
  lucia = await conta("Lúcia", "lucia@cura.br");
  const { d } = await post("/api/mesa/criar", { nome: mario.nome }, mario);
  codigo = d.codigo;
  await post(`/api/mesa/entrar/${codigo}`, { nome: lucia.nome }, lucia);
  for (const j of [mario, lucia]) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
  }
  assert.equal((await post("/api/comecar-aventura", { codigo }, mario)).st, 200);
  mudarFicha(codigo, mario.id, (f) => {
    f.inventario = (f.inventario || []).filter((x) => !["Poção de cura", "Ataduras limpas"].includes(x.nome));
    f.inventario.push({ nome: "Poção de cura", qtd: 3, tipo: "pocao", efeito: "cura 2d4+2", descricao: "" },
      { nome: "Ataduras limpas", qtd: 1, tipo: "rapido", efeito: "cura 1d4+1", descricao: "" });
  });
});

const cair = () => mudarFicha(codigo, lucia.id, (f) => {
  f.pv = 0;
  f.inventario = (f.inventario || []).filter((x) => !["Poção de cura", "Ataduras limpas"].includes(x.nome));
});
async function agir(textoAcao) {
  const r = await post("/api/agir", { codigo, texto: textoAcao }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return (await get(`/api/mesa/${codigo}/log`, mario)).d;
}

test("o jeito antigo do Mestre (passar a poção para o caído) vira a cura de verdade: rola o dado e gasta a poção de quem usa", async () => {
  cair();
  const log = await agir("Passo a pocao para a Lúcia caída");
  const l = fichaDe(codigo, lucia.id), m = fichaDe(codigo, mario.id);
  assert.ok(l.pv >= 4 && l.pv <= 10, `PV da Lúcia: ${l.pv}`);
  assert.equal(qtd(l, "Poção de cura"), 0, "a poção não foi parar no inventário da Lúcia");
  assert.equal(qtd(m, "Poção de cura"), 2, "a poção saiu do Mário");
  const linha = log.find((e) => e.texto === `Mário usa Poção de cura em Lúcia: Lúcia recupera ${l.pv} PV`);
  assert.ok(linha, log.map((e) => e.texto).join(" | "));
  assert.equal(linha.tipo, "roll");
  assert.equal(linha.dados?.cura, true);
  assert.equal(I.paraIngles(linha.texto), `Mário uses Healing potion on Lúcia: Lúcia recovers ${l.pv} HP`);
  assert.ok(!log.some((e) => /ganhou 1× Poção de cura|perdeu 1× Poção de cura/.test(e.texto || "")), "sem as linhas de troca");
});

test("o \"usa\" do Mestre: as ataduras do Mário levantam a Lúcia", async () => {
  cair();
  const log = await agir("Enfaixo a Lúcia");
  const l = fichaDe(codigo, lucia.id), m = fichaDe(codigo, mario.id);
  assert.ok(l.pv >= 2 && l.pv <= 5, `PV da Lúcia: ${l.pv}`);
  assert.equal(qtd(m, "Ataduras limpas"), 0);
  assert.ok(log.some((e) => e.texto === `Mário usa Ataduras limpas em Lúcia: Lúcia recupera ${l.pv} PV`), log.map((e) => e.texto).join(" | "));
});

test("dar a poção a um aliado de pé continua sendo uma troca de inventário", async () => {
  mudarFicha(codigo, lucia.id, (f) => { f.pv = 3; f.inventario = (f.inventario || []).filter((x) => x.nome !== "Poção de cura"); });
  const antes = qtd(fichaDe(codigo, mario.id), "Poção de cura");
  await agir("Dou a pocao para a Lúcia guardar");
  const l = fichaDe(codigo, lucia.id);
  assert.equal(l.pv, 3);
  assert.equal(qtd(l, "Poção de cura"), 1);
  assert.equal(qtd(fichaDe(codigo, mario.id), "Poção de cura"), antes - 1);
});

test("o Mestre aprende o \"usa\" para curar com item", () => {
  const fonte = fs.readFileSync(path.join(__dirname, "..", "mestre.js"), "utf8");
  assert.match(fonte, /inclusive num aliado caído com 0 PV: mande em "itens" \{"alvo":"id de quem usa","usa":/);
  assert.match(fonte, /Não passe o item para o inventário do outro/);
});
