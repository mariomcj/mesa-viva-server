/**
 * Aviso de versão nova no diário da mesa para quem está com o app desatualizado.
 * Funções puras e o servidor de verdade (banco temporário, Mestre falso).
 */
"use strict";
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-aviso-versao-"));
const ARQ = path.join(pasta, "mesa-viva-latest.json");
fs.writeFileSync(ARQ, JSON.stringify({ versionCode: 17, versionName: "0.2.6" }));
process.env.ARQ_VERSAO_APP = ARQ;
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
delete process.env.ADMIN_PASS;
delete process.env.AVISO_VERSAO;
require("./mestre-falso");
const { server, db } = require("../server");
const AVV = require("../aviso-versao");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
beforeEach(() => AVV._limpar());

const V = { versionCode: 17, versionName: "0.2.6" };
const log3 = [{ id: 1, t: 10, tipo: "sys", texto: "A sessão começou." }, { id: 2, t: 20, tipo: "narr", texto: "Era uma vez." }, { id: 3, t: 30, tipo: "acao", texto: "Abro a porta." }];

test("versaoMaisNova lê o arquivo e recusa arquivo quebrado ou ausente", () => {
  assert.deepEqual(AVV.versaoMaisNova(ARQ, 0), V);
  const ruim = path.join(pasta, "ruim.json");
  fs.writeFileSync(ruim, "{ nada");
  assert.equal(AVV.versaoMaisNova(ruim, 0), null);
  fs.writeFileSync(ruim, JSON.stringify({ versionCode: "x", versionName: "0.2.6" }));
  assert.equal(AVV.versaoMaisNova(ruim, 1e9), null);
  fs.writeFileSync(ruim, JSON.stringify({ versionCode: 17, versionName: "<b>oi</b>" }));
  assert.equal(AVV.versaoMaisNova(ruim, 2e9), null);
  assert.equal(AVV.versaoMaisNova(path.join(pasta, "nao-existe.json"), 3e9), null);
});

test("buildDoApp só aceita inteiro positivo", () => {
  assert.equal(AVV.buildDoApp("18"), 18);
  for (const v of [undefined, "", "abc", "-3", "1.5", "0"]) assert.equal(AVV.buildDoApp(v), 0, String(v));
});

test("app sem versão ou atrasado ganha a linha logo depois da última entrada; app em dia, não", () => {
  const sem = AVV.comAviso(log3, { codigo: "A", uid: "u1", versao: V, t: 0 });
  assert.equal(sem.length, 4);
  assert.deepEqual(sem.slice(0, 3), log3);
  assert.equal(sem[3].id, "versao-3");
  assert.equal(sem[3].tipo, "sys");
  assert.equal(sem[3].t, 30);
  assert.match(sem[3].texto, /0\.2\.6 já está na Google Play\. Se o seu app é de uma versão anterior/);
  assert.equal(log3.length, 3, "não altera o diário recebido");

  const atrasado = AVV.comAviso(log3, { codigo: "A", uid: "u2", build: 16, versao: V, t: 0 });
  assert.match(atrasado[3].texto, /^O Mesa Viva 0\.2\.6 já está na Google Play\. Atualize o app/);
  assert.match(AVV.comAviso(log3, { codigo: "A", uid: "u3", build: 16, idioma: "en", versao: V, t: 0 })[3].texto, /is out on Google Play/);

  assert.equal(AVV.comAviso(log3, { codigo: "A", uid: "u4", build: 17, versao: V, t: 0 }), log3);
  assert.equal(AVV.comAviso(log3, { codigo: "A", uid: "u4", build: 18, versao: V, t: 0 }), log3);
  assert.equal(AVV.comAviso(log3, { codigo: "A", uid: "u4", versao: null, t: 0 }), log3);
  assert.deepEqual(AVV.comAviso([], { codigo: "A", uid: "u4", versao: V, t: 0 }), []);
});

test("a linha fica presa onde apareceu, sai da janela com a história e volta depois de 12 horas", () => {
  const o = { codigo: "A", uid: "u1", versao: V };
  AVV.comAviso(log3, { ...o, t: 0 });
  const mais = [...log3, { id: 4, t: 40, tipo: "narr", texto: "A porta range." }];
  const depois = AVV.comAviso(mais, { ...o, t: 1000 });
  assert.deepEqual(depois.map((e) => e.id), [1, 2, 3, "versao-3", 4], "continua depois da entrada 3");

  const janela = [{ id: 5, t: 50, tipo: "narr", texto: "..." }, { id: 6, t: 60, tipo: "narr", texto: "..." }];
  assert.equal(AVV.comAviso(janela, { ...o, t: 2000 }), janela, "a entrada 3 saiu da janela: sem linha");
  assert.deepEqual(AVV.comAviso(janela, { ...o, t: AVV.REAVISO_MS + 1 }).map((e) => e.id), [5, 6, "versao-6"], "12 horas depois, aparece de novo no fim");

  // outro jogador, outra mesa: âncoras separadas
  assert.deepEqual(AVV.comAviso(mais, { ...o, uid: "u9", t: 3000 }).map((e) => e.id), [1, 2, 3, 4, "versao-4"]);
  assert.deepEqual(AVV.comAviso(mais, { ...o, codigo: "B", t: 3000 }).map((e) => e.id), [1, 2, 3, 4, "versao-4"]);
});

test("AVISO_VERSAO=0 desliga", () => {
  process.env.AVISO_VERSAO = "0";
  try { assert.equal(AVV.comAviso(log3, { codigo: "A", uid: "u1", versao: V, t: 0 }), log3); }
  finally { delete process.env.AVISO_VERSAO; }
});

test("servidor: o diário traz o aviso para o app sem versão e para o atrasado, nunca grava no banco", async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch(base + "/api/auth/registrar", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome: "Ana", email: "ana@aviso.br", senha: "senha123" }) });
  const { token } = await r.json();
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const { codigo } = await (await fetch(base + "/api/mesa/criar", { method: "POST", headers: auth, body: JSON.stringify({ nome: "Ana" }) })).json();
  const lerLog = async (extra = {}) => (await fetch(`${base}/api/mesa/${codigo}/log`, { headers: { ...auth, ...extra } })).json();

  const noBanco = () => db.prepare("SELECT COUNT(*) c FROM log WHERE codigo = ?").get(codigo).c;
  const antes = noBanco();
  if (!antes) {   // mesa recém-criada pode não ter diário: põe uma linha para ancorar
    db.prepare("INSERT INTO log (codigo, t, tipo, texto) VALUES (?, ?, 'sys', 'Mesa criada.')").run(codigo, Date.now());
  }
  const velho = await lerLog();
  const ultimo = velho[velho.length - 1];
  assert.equal(ultimo.tipo, "sys");
  assert.match(ultimo.texto, /0\.2\.6 já está na Google Play/);
  assert.match(String(ultimo.id), /^versao-\d+$/);

  const atrasado = await lerLog({ "X-App-Build": "16" });
  assert.match(atrasado[atrasado.length - 1].texto, /Atualize o app/);
  const emDia = await lerLog({ "X-App-Build": "17" });
  assert.ok(emDia.every((e) => !String(e.id).startsWith("versao-")));
  assert.equal(noBanco(), antes || 1, "a linha do aviso não vai para o banco");
});
