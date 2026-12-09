/**
 * Aviso "Sua vez" por push (FCM): cliente do FCM com uma chave gerada na hora e o Google falso,
 * e o servidor de verdade (banco temporário, Mestre falso) mandando o push quando a vez passa.
 */
"use strict";
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const os = require("os");
const path = require("path");
const fs = require("fs");

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const CONTA = { project_id: "mesa-viva-teste", client_email: "push@mesa-viva-teste.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-push-"));
process.env.FCM_SERVICE_ACCOUNT = JSON.stringify(CONTA);
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
delete process.env.ADMIN_PASS;
require("./mestre-falso");

// Google falso: o OAuth devolve um token; o FCM guarda o que recebeu. O resto segue para o fetch de antes.
const google = { oauth: [], fcm: [], respostaFcm: () => new Response("{}", { status: 200 }) };
const fetchAntes = globalThis.fetch;
globalThis.fetch = async (url, op = {}) => {
  const u = String(url);
  if (u.startsWith("https://oauth2.googleapis.com/")) {
    google.oauth.push(op);
    return new Response(JSON.stringify({ access_token: "tok-falso", expires_in: 3600 }), { status: 200 });
  }
  if (u.startsWith("https://fcm.googleapis.com/")) {
    google.fcm.push({ url: u, op, corpo: JSON.parse(op.body) });
    return google.respostaFcm();
  }
  return fetchAntes(url, op);
};

const { server, db } = require("../server");
const PUSH = require("../push");

let base;
after(() => { globalThis.fetch = fetchAntes; server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
beforeEach(() => { google.oauth.length = 0; google.fcm.length = 0; google.respostaFcm = () => new Response("{}", { status: 200 }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, j) => api("POST", rota, { corpo, token: j?.token });
async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 14, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
async function mesaEmJogo(jogadores) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, dono);
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, j);
  for (const j of jogadores) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
  }
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, dono)).st, 200);
  return d.codigo;
}
function injetarCombate(codigo, pjs, extra = {}) {
  const gob = { id: "ini_0", nome: "Goblin 1", pv: 70, pvMax: 70, ca: 30, ataque: -20, dano: "1", des: 2, alcance: "corpo" };
  const c = { rodada: 1, vez: 0, inicioVez: Date.now(), id: `fixo-${Math.random()}`,
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), { id: gob.id, tipo: "ini", nome: gob.nome, ini: 5 }],
    inimigos: [gob], ...extra };
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(c), codigo);
}
const TOKEN_LUCIA = "fcm-token-da-lucia:" + "x".repeat(40);
const TOKEN_MARIO = "fcm-token-do-mario:" + "y".repeat(40);
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function pushesAte(n, ms = 2000) {
  const fim = Date.now() + ms;
  while (google.fcm.length < n && Date.now() < fim) await esperar(20);
  return google.fcm;
}

let mario, lucia;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@push.br");
  lucia = await conta("Lúcia", "lucia@push.br");
});

test("cliente do FCM: JWT assinado com a conta de serviço, token reaproveitado, mensagem com canal e etiqueta 'vez'", async () => {
  const pedidos = [];
  const fcm = PUSH.criarFcm({ contaServico: CONTA, fetch: async (url, op) => {
    pedidos.push({ url: String(url), op });
    if (String(url).includes("oauth2")) return new Response(JSON.stringify({ access_token: "abc", expires_in: 3600 }));
    return new Response("{}", { status: 200 });
  } });
  assert.equal(await fcm.enviar("tok1", { titulo: "Sua vez, Ana!", texto: "O combate espera.", dados: { tipo: "vez", codigo: "ABC" } }), "ok");
  assert.equal(await fcm.enviar("tok2", { titulo: "t", texto: "x" }), "ok");
  const oauth = pedidos.filter((p) => p.url.includes("oauth2"));
  assert.equal(oauth.length, 1, "o token de acesso vale 1 hora: um pedido só");
  const jwt = new URLSearchParams(oauth[0].op.body).get("assertion").split(".");
  const claims = JSON.parse(Buffer.from(jwt[1], "base64url"));
  assert.equal(claims.iss, CONTA.client_email);
  assert.equal(claims.scope, "https://www.googleapis.com/auth/firebase.messaging");
  assert.ok(crypto.verify("RSA-SHA256", Buffer.from(`${jwt[0]}.${jwt[1]}`), publicKey, Buffer.from(jwt[2], "base64url")), "assinatura confere");

  const envio = pedidos.find((p) => p.url.includes("fcm.googleapis.com"));
  assert.equal(envio.url, "https://fcm.googleapis.com/v1/projects/mesa-viva-teste/messages:send");
  assert.equal(envio.op.headers.Authorization, "Bearer abc");
  const m = JSON.parse(envio.op.body).message;
  assert.equal(m.token, "tok1");
  assert.deepEqual(m.notification, { title: "Sua vez, Ana!", body: "O combate espera." });
  assert.deepEqual(m.data, { tipo: "vez", codigo: "ABC" });
  assert.equal(m.android.priority, "high");
  assert.equal(m.android.notification.channel_id, "vez");
  assert.equal(m.android.notification.tag, "vez");
  assert.equal(m.android.notification.icon, "ic_notificacao");
});

test("cliente do FCM: token que não vale mais vira 'invalido'; sem conta de serviço, não há cliente", async () => {
  const fcm = PUSH.criarFcm({ contaServico: CONTA, fetch: async (url) => String(url).includes("oauth2")
    ? new Response(JSON.stringify({ access_token: "abc" }))
    : new Response(JSON.stringify({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 }) });
  assert.equal(await fcm.enviar("velho", { titulo: "t", texto: "x" }), "invalido");
  assert.equal(PUSH.criarFcm({ contaServico: "" }), null);
  assert.equal(PUSH.criarFcm({ contaServico: { client_email: "a", private_key: "b" } }), null, "sem project_id");
});

test("vezDeJogador: só jogador, nunca em pausa", () => {
  const R = require("../regras");
  const c = { id: "c", rodada: 2, vez: 1, ordem: [{ id: "u1", tipo: "pj", nome: "Ana" }, { id: "ini_0", tipo: "ini" }] };
  assert.equal(PUSH.vezDeJogador(c, R.vezAtual), null);
  assert.deepEqual(PUSH.vezDeJogador({ ...c, vez: 0 }, R.vezAtual), { uid: "u1", nome: "Ana", chave: "c|2:0|u1" });
  assert.equal(PUSH.vezDeJogador({ ...c, vez: 0, pausado: true }, R.vezAtual), null);
  assert.equal(PUSH.vezDeJogador(null, R.vezAtual), null);
});

test("POST /api/push-token: guarda, troca de dono, recusa token esquisito e remove", async () => {
  assert.equal((await post("/api/push-token", { token: "curto" }, lucia)).st, 400);
  assert.equal((await post("/api/push-token", { token: "a b<script>" + "x".repeat(30) }, lucia)).st, 400);
  const r = await post("/api/push-token", { token: TOKEN_LUCIA, idioma: "en" }, lucia);
  assert.deepEqual([r.st, r.d.ativo], [200, true]);
  assert.deepEqual(db.prepare("SELECT uid, idioma FROM push_tokens WHERE token = ?").get(TOKEN_LUCIA), { uid: lucia.id, idioma: "en" });
  // o mesmo aparelho entrou com outra conta: o token passa para ela
  await post("/api/push-token", { token: TOKEN_LUCIA }, mario);
  assert.equal(db.prepare("SELECT uid FROM push_tokens WHERE token = ?").get(TOKEN_LUCIA).uid, mario.id);
  // só o dono remove
  await post("/api/push-token", { token: TOKEN_LUCIA, remover: true }, lucia);
  assert.ok(db.prepare("SELECT 1 FROM push_tokens WHERE token = ?").get(TOKEN_LUCIA));
  await post("/api/push-token", { token: TOKEN_LUCIA, remover: true }, mario);
  assert.equal(db.prepare("SELECT 1 FROM push_tokens WHERE token = ?").get(TOKEN_LUCIA), undefined);
  assert.equal((await api("POST", "/api/push-token", { corpo: { token: TOKEN_LUCIA } })).st, 401);
});

test("no máximo 5 aparelhos por conta: o mais antigo sai", async () => {
  const beto = await conta("Beto", "beto@push.br");
  for (let i = 0; i < 7; i++) {
    await post("/api/push-token", { token: `aparelho-${i}-` + "z".repeat(30) }, beto);
    db.prepare("UPDATE push_tokens SET atualizado = ? WHERE token = ?").run(1000 + i, `aparelho-${i}-` + "z".repeat(30));
  }
  await post("/api/push-token", { token: "aparelho-6-" + "z".repeat(30) }, beto);
  const tokens = db.prepare("SELECT token FROM push_tokens WHERE uid = ? ORDER BY token").all(beto.id).map((r) => r.token.split("-")[1]);
  assert.deepEqual(tokens, ["2", "3", "4", "5", "6"]);
});

test("servidor: quando a vez passa para a Lúcia, o aparelho dela recebe 'Sua vez'; token morto é apagado", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  assert.equal((await post("/api/push-token", { token: TOKEN_LUCIA }, lucia)).st, 200);
  assert.equal((await post("/api/push-token", { token: TOKEN_MARIO }, mario)).st, 200);
  injetarCombate(codigo, [mario, lucia]);
  google.fcm.length = 0;

  assert.equal((await post("/api/encerrar-turno", { codigo }, mario)).st, 200);
  const enviados = await pushesAte(1);
  const paraLucia = enviados.filter((e) => e.corpo.message.token === TOKEN_LUCIA);
  assert.equal(paraLucia.length, 1, JSON.stringify(enviados.map((e) => e.corpo.message.token)));
  assert.equal(paraLucia[0].corpo.message.notification.title, "Sua vez, Lúcia!");
  assert.deepEqual(paraLucia[0].corpo.message.data, { tipo: "vez", codigo });
  assert.ok(!enviados.some((e) => e.corpo.message.token === TOKEN_MARIO), "quem encerrou o turno não recebe");

  // a vez volta para o Mário depois do goblin: ele recebe (o Google diz que o token dele morreu: apagado)
  google.fcm.length = 0;
  google.respostaFcm = () => new Response(JSON.stringify({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 });
  assert.equal((await post("/api/encerrar-turno", { codigo }, lucia)).st, 200);
  const segunda = await pushesAte(1);
  assert.ok(segunda.some((e) => e.corpo.message.token === TOKEN_MARIO), "vez do Mário depois do goblin");
  const fim = Date.now() + 2000;
  while (db.prepare("SELECT 1 FROM push_tokens WHERE token = ?").get(TOKEN_MARIO) && Date.now() < fim) await esperar(20);
  assert.equal(db.prepare("SELECT 1 FROM push_tokens WHERE token = ?").get(TOKEN_MARIO), undefined);
});

test("servidor: combate pausado não avisa; quem saiu da mesa não recebe", async () => {
  const PUSHinst = PUSH.instalar({ app: { post() {} }, db, authMw: null, erro: null, json: (s) => s, R: require("../regras"),
    fcm: { enviar: async (t) => { enviadosAqui.push(t); return "ok"; } } });
  const enviadosAqui = [];
  const codigo = await mesaEmJogo([mario, lucia]);
  await post("/api/push-token", { token: TOKEN_LUCIA }, lucia);
  const ordem = [{ id: mario.id, tipo: "pj", nome: "Mário" }, { id: lucia.id, tipo: "pj", nome: "Lúcia" }];
  const antes = { id: "c1", rodada: 1, vez: 0, ordem };
  assert.equal(PUSHinst.aoGravarCombate(codigo, antes, { ...antes, vez: 1, pausado: true }), null, "pausado");
  assert.equal(PUSHinst.aoGravarCombate(codigo, antes, antes), null, "a vez não mudou");
  assert.equal(await PUSHinst.aoGravarCombate(codigo, { ...antes, vez: 1, pausado: true }, { ...antes, vez: 1 }), 1, "voltou da pausa na vez dela");
  assert.equal(await PUSHinst.aoGravarCombate(codigo, antes, { ...antes, rodada: 2, vez: 1 }), 0, "menos de 5 s depois: não repete");
  db.prepare("DELETE FROM membros WHERE codigo = ? AND uid = ?").run(codigo, lucia.id);
  assert.equal(await PUSHinst.avisarVez(codigo + "X", lucia.id, "Lúcia"), 0, "não é da mesa");
  assert.deepEqual(enviadosAqui, [TOKEN_LUCIA]);
});
