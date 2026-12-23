/**
 * Excluir a mesa (0.2.22): só o dono; a mesa some da lista de todos, ninguém entra nem lê, a IA para de agir nela,
 * e os dados ficam guardados (exclusão suave). Servidor de verdade (banco temporário, Mestre falso).
 * Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-excluir-"));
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
const { server, db } = require("../server");

let base;
before(async () => { await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, idioma } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idioma) headers["X-Idioma"] = idioma;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, j, idioma) => api("POST", rota, { corpo, token: j?.token, idioma });
const get = (rota, j) => api("GET", rota, { token: j?.token });

async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome) => ({ nome, raca: "Anão", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });

test("excluir a mesa: só o dono; some da lista de todos, ninguém entra, e os dados ficam guardados", async () => {
  const ana = await conta("Ana", "ana@ex.com"), beto = await conta("Beto", "beto@ex.com"), caio = await conta("Caio", "caio@ex.com");
  const { d } = await post("/api/mesa/criar", { nome: "Ana" }, ana);
  const codigo = d.codigo;
  await post(`/api/mesa/entrar/${codigo}`, { nome: "Beto" }, beto);
  db.prepare("DELETE FROM criacoes WHERE uid = ?").run(ana.id);
  assert.equal((await post("/api/salvar-ficha", { codigo, ficha: fichaBase("Ana") }, ana)).st, 200);
  // uma segunda mesa da Ana, que fica
  const outra = (await post("/api/mesa/criar", { nome: "Ana" }, ana)).d.codigo;

  // quem não é dono não exclui (nem um jogador da mesa, nem um estranho)
  let r = await post(`/api/mesa/${codigo}/excluir`, {}, beto);
  assert.equal(r.st, 403);
  assert.equal(r.d.error, "Só o dono da mesa pode excluí-la.");
  assert.equal((await post(`/api/mesa/${codigo}/excluir`, {}, caio)).st, 403);
  r = await post(`/api/mesa/${codigo}/excluir`, {}, beto, "en");
  assert.equal(r.d.error, "Only the table owner can delete it.");
  assert.equal((await post(`/api/mesa/XXXXX/excluir`, {}, ana)).st, 404);
  assert.equal((await post(`/api/mesa/!/excluir`, {}, ana)).st, 400);

  assert.equal((await get(`/api/mesa/${codigo}`, beto)).st, 200);
  r = await post(`/api/mesa/${codigo}/excluir`, {}, ana);
  assert.equal(r.st, 200, JSON.stringify(r.d));

  // some da lista dos dois; a outra mesa da Ana fica
  const listaAna = (await get("/api/user/mesas", ana)).d.mesas.map((m) => m.codigo);
  assert.deepEqual(listaAna, [outra]);
  assert.deepEqual((await get("/api/user/mesas", beto)).d.mesas, []);
  // ninguém lê nem entra de novo, nem o dono; e não exclui duas vezes
  assert.equal((await get(`/api/mesa/${codigo}`, ana)).st, 404);
  assert.equal((await get(`/api/mesa/${codigo}`, beto)).st, 404);
  assert.equal((await post(`/api/mesa/entrar/${codigo}`, { nome: "Caio" }, caio)).st, 404);
  assert.equal((await post(`/api/mesa/${codigo}/excluir`, {}, ana)).st, 404);
  // exclusão suave: a mesa e a ficha ficam no banco, fora de jogo (a IA não age em mesa fora da fase de jogo)
  const linha = db.prepare("SELECT fase, excluidaEm, combate FROM mesas WHERE codigo = ?").get(codigo);
  assert.equal(linha.fase, "excluida");
  assert.ok(linha.excluidaEm > 0);
  assert.equal(linha.combate, null);
  assert.ok(db.prepare("SELECT 1 FROM fichas WHERE codigo = ?").get(codigo));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM membros WHERE codigo = ?").get(codigo).n, 0);
  // o código não volta a ser sorteado para outra mesa
  assert.ok(db.prepare("SELECT 1 FROM mesas WHERE codigo = ?").get(codigo));
  // a outra mesa segue normal
  assert.equal((await get(`/api/mesa/${outra}`, ana)).st, 200);
});
