/**
 * Modo grátis: sem créditos, a mesa continua só com a narração (modelo Rápido, sem imagem nem vídeo), com limite
 * por líder e por dia. Servidor de verdade, banco temporário e Mestre falso.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-gratis-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.ADMIN_PASS = "senha-do-admin-de-teste";
process.env.MODELO_RAPIDO = "teste/rapido";
process.env.MODELO_CAPRICHADO = "teste/caprichado";
for (const k of ["COBRANCA_ATIVA", "CREDITOS_INICIAIS", "IMAGENS_DE_FUNDO", "IMAGENS_DE_MAPA", "ICONES_INIMIGOS", "QUALIDADE_ARCO"]) delete process.env[k];
const { registro } = require("./mestre-falso");

// Cada narração custa US$ 0,01; os modelos pedidos ficam anotados
const modelos = [];
const falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  const r = await falso(url, opts);
  if (!String(url).startsWith("https://openrouter.ai/api/v1/chat")) return r;
  modelos.push(JSON.parse(opts.body).model);
  const j = await r.json();
  j.usage = { prompt_tokens: 1000, completion_tokens: 200, cost: 0.01 };
  return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
};

const CR = require("../creditos");
const { server, db } = require("../server");

let base, adm, lia, rui;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, corpo, { token, admin, en } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (admin) headers["X-Admin-Token"] = admin;
  if (en) headers["x-idioma"] = "en";
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  return { st: r.status, d: await r.json() };
}
const post = (rota, corpo, o) => api("POST", rota, corpo, o);
const get = (rota, o) => api("GET", rota, undefined, o);
const configurar = async (c) => { const r = await api("PUT", "/api/admin/creditos/config", c, { admin: adm }); assert.equal(r.st, 200, JSON.stringify(r.d)); return r.d.config; };
const agir = (codigo, quem, texto = "olho a taverna", o = {}) => post("/api/agir", { codigo, texto }, { token: quem.token, ...o });
const zerar = (j) => db.prepare("UPDATE creditos_saldos SET saldo = 0 WHERE conta = ?").run(j.id);
const usadas = (j) => db.prepare("SELECT COUNT(*) AS n FROM uso_ia_mesa WHERE conta = ? AND cobrado = 3").get(j.id).n;
const esquecer = (j) => db.prepare("DELETE FROM uso_ia_mesa WHERE conta = ? AND cobrado = 3").run(j.id);
const respirar = () => new Promise((ok) => setTimeout(ok, 60));

async function conta(nome) {
  const { d } = await post("/api/auth/registrar", { nome, email: `${nome.toLowerCase()}-gratis@teste.com`, senha: "senha123" });
  const j = { token: d.token, id: d.usuario.id, nome };
  await get("/api/conta/creditos", { token: j.token });
  return j;
}
async function mesa(dono, ...outros) {
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, { token: dono.token });
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, { token: j.token });
  for (const j of [dono, ...outros]) await post("/api/salvar-ficha", { codigo: d.codigo, ficha: { nome: j.nome, raca: "Humano", classe: "Guerreiro",
    atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 }, ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado", bonus: 5, dano: "1d8+3" }] } }, { token: j.token });
  return d.codigo;
}
const comecar = async (codigo, dono) => { const r = await post("/api/comecar-aventura", { codigo }, { token: dono.token }); assert.equal(r.st, 200, JSON.stringify(r.d)); };

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  lia = await conta("Lia"); rui = await conta("Rui");
  adm = (await post("/api/admin/login", { user: "admin", pass: "senha-do-admin-de-teste" })).d.token;
});

test("unidade: vem desligado, valores conferidos e o dia vira à meia-noite de Brasília", () => {
  const p = CR.normalizarConfig(null);
  assert.deepEqual([p.modoGratis, p.gratisPorDia, p.gratisCombate], [false, 30, 15]);
  const c = CR.normalizarConfig({ modoGratis: "sim", gratisPorDia: 0, gratisCombate: 999 });
  assert.deepEqual([c.modoGratis, c.gratisPorDia, c.gratisCombate], [false, 1, 100]);
  const meiaNoite = Date.UTC(2026, 11, 23, 3);
  assert.equal(CR.inicioDoDia(meiaNoite), meiaNoite);
  assert.equal(CR.inicioDoDia(meiaNoite - 1), meiaNoite - 86_400_000);
  assert.equal(CR.inicioDoDia(meiaNoite + 86_399_999), meiaNoite);
});

test("desligado: sem créditos o Mestre continua parando", async () => {
  const codigo = await mesa(lia); await comecar(codigo, lia);
  await configurar({ cobrancaAtiva: true });
  zerar(lia);
  assert.equal((await agir(codigo, lia)).st, 402);
  assert.equal((await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos.gratis, undefined);
});

test("ligado: começa a história e narra só com o modelo Rápido, sem gerar imagem nenhuma", async () => {
  await configurar({ modoGratis: true, gratisPorDia: 30 });
  const codigo = await mesa(lia, rui);
  await post("/api/configurar-mesa", { codigo, qualidade: "caprichado" }, { token: lia.token });
  await respirar();
  modelos.length = 0; registro.imagens.length = 0;
  await comecar(codigo, lia);
  assert.equal((await agir(codigo, rui)).st, 200);
  assert.equal((await agir(codigo, lia, "ataco os goblins e começa um combate")).st, 200);
  await respirar();
  assert.ok(modelos.length >= 4, String(modelos.length));
  assert.ok(modelos.every((m) => m === "teste/rapido"), modelos.join());
  assert.equal(registro.imagens.length, 0, "nem fundo, nem mapa, nem ícone");
  const fundo = db.prepare("SELECT fundo FROM mesas WHERE codigo = ?").get(codigo).fundo || "";
  assert.ok(!fundo.startsWith("data:"), "a ilustração de 'créditos insuficientes' não aparece");
  assert.equal(usadas(lia), modelos.length, "cada resposta do Mestre conta uma, na conta do líder");
  assert.equal(usadas(rui), 0);

  const im = await post("/api/gerar-imagem", { codigo, prompt: "um elfo" }, { token: rui.token });
  assert.equal(im.st, 402);
  assert.match(im.d.error, /só narra/);

  const mLia = (await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos;
  assert.equal(mLia.podeJogar, true);
  assert.equal(mLia.gratis.restantes, 30 - usadas(lia));
  assert.match(mLia.aviso, new RegExp(`Restam ${mLia.gratis.restantes} narrações`));
  assert.match((await get(`/api/mesa/${codigo}`, { token: rui.token, en: true })).d.creditos.aviso, /^Free mode/);
  assert.equal(db.prepare("SELECT qualidade FROM mesas WHERE codigo = ?").get(codigo).qualidade, "caprichado", "a escolha da mesa fica guardada");
});

test("limite do dia: vale para todas as mesas do líder, volta no dia seguinte e não prende o convidado", async () => {
  esquecer(lia);
  const a = await mesa(lia, rui), b = await mesa(lia);
  await comecar(a, lia); await comecar(b, lia);                 // 2 respostas cada (arco e abertura)
  await configurar({ gratisPorDia: 5 });
  assert.equal(usadas(lia), 4);
  assert.equal((await agir(a, lia)).st, 200);
  const r = await agir(b, lia);
  assert.equal(r.st, 402);
  assert.equal(r.d.semCreditos, true);
  assert.match(r.d.error, /meia-noite.*Ajustes → Créditos/);
  assert.match((await agir(a, rui)).d.error, /o líder adicionar créditos/);
  assert.match((await agir(a, lia, "olho", { en: true })).d.error, /come back at midnight/);
  const m = (await get(`/api/mesa/${a}`, { token: lia.token })).d;
  assert.deepEqual([m.creditos.podeJogar, m.creditos.gratis.restantes], [false, 0]);
  const c = (await get("/api/conta/creditos", { token: lia.token })).d;
  assert.deepEqual([c.podeJogar, c.saldo, c.gratis.usadas], [false, 0, 5]);
  assert.ok(c.gratis.voltaEm > Date.now() && c.gratis.voltaEm <= Date.now() + 86_400_000);
  assert.ok(!c.extrato.some((e) => e.tipo === "uso" && e.codigo === b), "narração grátis não aparece como gasto de créditos");

  // o dia seguinte: o uso de ontem não conta mais
  db.prepare("UPDATE uso_ia_mesa SET t = t - 86400000 WHERE conta = ? AND cobrado = 3").run(lia.id);
  assert.equal((await agir(b, lia)).st, 200);
});

test("luta em andamento passa do limite só até a folga", async () => {
  esquecer(lia);
  const codigo = await mesa(lia); await comecar(codigo, lia);   // 2 respostas
  await configurar({ gratisPorDia: 2, gratisCombate: 2 });
  assert.equal((await agir(codigo, lia)).st, 402, "fora de combate para no limite");
  const luta = JSON.stringify({ id: "x", rodada: 1, inimigos: [], ordem: [], vez: 0 });
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(luta, codigo);
  const m = (await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos;
  assert.equal(m.podeJogar, true);
  assert.match(m.aviso, /esta luta ainda pode terminar/);
  const uso = db.prepare("INSERT INTO uso_ia_mesa (t, conta, codigo, tipo, cobrado) VALUES (?, ?, ?, 'texto', 3)");
  uso.run(Date.now(), lia.id, codigo); uso.run(Date.now(), lia.id, codigo);
  assert.equal((await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos.podeJogar, false);
  assert.equal((await agir(codigo, lia)).st, 402);
  db.prepare("UPDATE mesas SET combate = NULL WHERE codigo = ?").run(codigo);
});

test("entrou crédito: volta ao normal na hora (modelo da mesa e imagens); acabou no meio, não gera mais imagem", async () => {
  await configurar({ gratisPorDia: 30 });
  esquecer(lia);
  const codigo = await mesa(lia);
  await post("/api/configurar-mesa", { codigo, qualidade: "caprichado" }, { token: lia.token });
  await comecar(codigo, lia);
  assert.equal((await post("/api/admin/creditos/adicionar", { conta: lia.id, quantidade: 5 }, { admin: adm })).st, 200);
  modelos.length = 0;
  assert.equal((await agir(codigo, lia)).st, 200);
  assert.deepEqual(modelos, ["teste/caprichado"]);
  assert.equal((await post("/api/gerar-imagem", { codigo, prompt: "um elfo" }, { token: lia.token })).st, 200);
  const m = (await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos;
  assert.deepEqual([m.gratis, m.podeJogar], [undefined, true]);

  // o último crédito vai na narração que abre a luta: o mapa já não é gerado
  await respirar();
  db.prepare("UPDATE creditos_saldos SET saldo = 0.01 WHERE conta = ?").run(lia.id);
  registro.imagens.length = 0;
  assert.equal((await agir(codigo, lia, "ataco os goblins e começa um combate")).st, 200);
  await respirar();
  assert.equal(registro.imagens.length, 0);
});

test("diário: avisa uma vez ao entrar no modo grátis e uma ao voltar, em cada mesa, e o Mestre não lê", async () => {
  await configurar({ gratisPorDia: 30 });
  esquecer(lia);
  await post("/api/admin/creditos/adicionar", { conta: lia.id, quantidade: 5 }, { admin: adm });
  const a = await mesa(lia, rui), b = await mesa(lia);
  await comecar(a, lia); await comecar(b, lia);
  const avisos = (c) => db.prepare("SELECT texto FROM log WHERE codigo = ? AND dados LIKE '%avisoCreditos%' ORDER BY id").all(c).map((l) => l.texto);
  assert.deepEqual(avisos(a), []);
  db.prepare("UPDATE creditos_saldos SET saldo = 0.01 WHERE conta = ?").run(lia.id);
  assert.equal((await agir(a, rui)).st, 200);                  // gasta o último crédito
  assert.equal(avisos(a).length, 1);
  assert.match(avisos(a)[0], /créditos do líder acabaram.*até 30 por dia/);
  assert.equal((await agir(a, lia)).st, 200);
  assert.ok(!registro.ultimoPrompt.includes("modo grátis"), "a narração não fala de créditos");
  assert.equal(avisos(a).length, 1, "uma vez só");
  assert.deepEqual(avisos(b), [], "a outra mesa só avisa quando jogar");
  assert.equal((await agir(b, lia)).st, 200);
  assert.equal(avisos(b).length, 1);
  const en = (await get(`/api/mesa/${a}/log`, { token: rui.token, en: true })).d;
  assert.match(JSON.stringify(en), /The leader is out of credits\. The adventure goes on in free mode: narration only, up to 30 a day/);

  await post("/api/admin/creditos/adicionar", { conta: lia.id, quantidade: 5 }, { admin: adm });
  await post("/api/admin/creditos/adicionar", { conta: lia.id, quantidade: 5 }, { admin: adm });
  for (const c of [a, b]) { assert.equal(avisos(c).length, 2); assert.match(avisos(c)[1], /créditos voltaram/); }
  assert.match(JSON.stringify((await get(`/api/mesa/${a}/log`, { token: rui.token, en: true })).d), /Credits are back/);
});

test("painel: custo real do modo grátis e quem comprou depois", async () => {
  esquecer(lia);
  zerar(lia);
  const codigo = await mesa(lia); await comecar(codigo, lia);
  await configurar({ gratisPorDia: 2 });
  let g = (await get("/api/admin/creditos", { admin: adm })).d.gratis;
  assert.deepEqual([g.contas, g.narracoes, g.custo, g.custoNarracao, g.limiteAtingido, g.compraram], [1, 2, 0.02, 0.01, 1, 0]);
  db.prepare("INSERT INTO creditos_extrato (conta, t, tipo, quantidade, saldo) VALUES (?, ?, 'compra', 5, 5)").run(lia.id, Date.now());
  g = (await get("/api/admin/creditos", { admin: adm })).d.gratis;
  assert.equal(g.compraram, 1);
  await configurar({ cobrancaAtiva: false });
  assert.equal((await get(`/api/mesa/${codigo}`, { token: lia.token })).d.creditos, undefined, "sem cobrança, nada de modo grátis");
});
