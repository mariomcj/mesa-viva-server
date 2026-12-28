/**
 * Aparência no mapa 3D escolhida na ficha (0.2.32), com o servidor de verdade (banco temporário).
 * Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-aparencia-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.RATE_MULTIPLICADOR = "1000";
require("./mestre-falso");
const { server, db } = require("../server");

let base, ana, codigo;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
async function api(metodo, rota, corpo, token = ana?.token) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2", "x-app-build": "43" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  return { st: r.status, d: await r.json().catch(() => null) };
}
const ficha = (x) => ({ nome: "Ana", raca: "Humano", classe: "Mago", sexo: "Feminino", ...x });
const salvar = (f) => api("POST", "/api/salvar-ficha", { codigo, ficha: f });
const lida = async () => (await api("GET", `/api/mesa/${codigo}/fichas`)).d[ana.id];

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await api("POST", "/api/auth/registrar", { nome: "Ana", email: "ana@aparencia.br", senha: "senha123" }, null);
  ana = { token: r.d.token, id: r.d.usuario.id };
  const m = await api("POST", "/api/criar-mesa", { nome: "Ana", tema: "classico" });
  codigo = m.d.codigo; assert.ok(codigo, JSON.stringify(m.d));
});

test("no saguão: a escolha é guardada e vai no corpo 3D; o app antigo, que não manda o campo, não apaga", async () => {
  assert.equal((await salvar(ficha({ aparencia: { cabelo: "longo", corCabelo: "#e0b964", moicano: 1 } }))).st, 200);
  let f = await lida();
  assert.deepEqual(f.aparencia, { cabelo: "longo", corCabelo: "#e0b964" });
  assert.deepEqual(f.figura.escolhas, f.aparencia);
  await salvar(ficha());
  assert.deepEqual((await lida()).aparencia, { cabelo: "longo", corCabelo: "#e0b964" });
  await salvar(ficha({ aparencia: {} }));
  f = await lida();
  assert.deepEqual(f.aparencia, {}, "voltar tudo para o automático"); assert.equal(f.figura.escolhas, undefined);
});

test("com a aventura começada: a aparência muda, o resto continua travado", async () => {
  db.prepare("UPDATE mesas SET fase = 'jogo' WHERE codigo = ?").run(codigo);
  assert.equal((await salvar(ficha({ classe: "Guerreiro", raca: "Orc", aparencia: { barba: "curta", pele: 3, adorno: false } }))).st, 200);
  const f = await lida();
  assert.equal(f.classe, "Mago"); assert.equal(f.raca, "Humano");
  assert.deepEqual(f.aparencia, { barba: "curta", pele: 3, adorno: false });
  await salvar(ficha());
  assert.deepEqual((await lida()).aparencia, { barba: "curta", pele: 3, adorno: false }, "app antigo não apaga");
});

test("prévia: responde o corpo da ficha em edição, sem gravar nada", async () => {
  const antes = JSON.stringify(await lida());
  const r = await api("POST", "/api/figura", { ficha: ficha({ raca: "Draconato", linhagem: "gelo", classe: "Guerreiro", sexo: "Masculino", conceito: "segredo: careca" }) });
  assert.equal(r.st, 200); assert.equal(r.d.id, ana.id);
  assert.equal(r.d.figura.raca, "draconato"); assert.equal(r.d.figura.linhagem, "gelo"); assert.equal(r.d.figura.cabelo, "careca");
  assert.ok(!JSON.stringify(r.d).includes("segredo"));
  assert.equal(JSON.stringify(await lida()), antes);
  for (const ruim of [undefined, null, [], "x"]) assert.equal((await api("POST", "/api/figura", { ficha: ruim })).st, 400);
  assert.equal((await api("POST", "/api/figura", { ficha: {} }, "errado")).st, 401);
});
