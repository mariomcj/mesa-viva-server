/**
 * Mestre veterano com o servidor de verdade (banco temporário) e o Mestre falso: o arco com ameaças e segredos,
 * os relógios no diário e no prompt, o sucesso com custo e a complicação no teste, o dia que vira com boato,
 * o resumo do ato e o que o app não pode ver.
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-veterano-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.ENCONTROS_DE_ESTRADA = "0";
require("./mestre-falso");

const prompts = [];
const ARCO = {
  titulo: "O Sino Roubado", premissa: "Um sino sumiu.", vilao: { nome: "Vária Corvo", motivacao: "silenciar a cidade" },
  atos: [{ nome: "A Chegada", objetivo: "Descobrir quem roubou o sino.", segredo: "S1", cenas: ["C1"] },
    { nome: "O Cerco", objetivo: "Achar o esconderijo.", segredo: "S2", cenas: ["C2"] },
    { nome: "O Último Toque", objetivo: "Recuperar o sino.", segredo: "S3", cenas: ["C3"] }],
  desfechos: ["Vitória", "Derrota", "Meio-termo"],
  ameacas: [{ nome: "O ritual na torre", partes: 8, consequencia: "CONSEQUENCIA-portal" }],
  segredos: ["SEGREDO-A", "SEGREDO-B", "SEGREDO-C"],
};
const RESPOSTAS = {
  "examino o altar": () => ({ narracao: "Há cera fresca no altar.", relogios: { "o ritual na torre": 2 }, revelou: [1] }),
  "abro a fechadura": () => ({ narracao: "A fechadura é velha.", teste: { tipo: "pericia", pericia: "Prestidigitação", cd: 13, motivo: "abrir a porta" } }),
  "salto o muro": () => ({ narracao: "O muro é alto.", teste: { tipo: "salvaguarda", atributo: "des", cd: 13, motivo: "não cair" } }),
};
const falso = globalThis.fetch;
const resposta = (obj) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }], usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.0001 } }),
  { status: 200, headers: { "Content-Type": "application/json" } });
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    const prompt = JSON.parse(opts.body).messages.map((x) => x.content).join("\n");
    prompts.push(prompt);
    if (prompt.includes("TAREFA: CRIAR O ARCO DA AVENTURA")) return resposta(ARCO);
    const m = prompt.slice(prompt.lastIndexOf("EVENTO:")).match(/^EVENTO: .+? \(id (\w+)\) declara a ação: "([\s\S]*?)"\n/);
    const chave = m && Object.keys(RESPOSTAS).find((k) => m[2].toLowerCase().includes(k));
    if (chave) return resposta(RESPOSTAS[chave]());
  }
  return falso(url, opts);
};
const { server, db } = require("../server");

let base, ana;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, o = {}) => api("POST", rota, { ...o, corpo });
const get = (rota, o = {}) => api("GET", rota, o);
const fichaBase = (nome) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
const mesaDb = (codigo) => db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
const estado = (codigo) => JSON.parse(mesaDb(codigo).veterano || "null");
const diario = async (codigo) => (await get(`/api/mesa/${codigo}/log`, { token: ana.token })).d;
const agir = async (codigo, texto) => { const r = await post("/api/agir", { codigo, texto }, { token: ana.token }); assert.equal(r.st, 200, JSON.stringify(r.d)); return r.d; };
/** O último prompt de narração (o que tem o contexto da mesa). */
const ultimo = () => prompts.filter((p) => p.includes("CONTEXTO DA SESSÃO")).at(-1);

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await post("/api/auth/registrar", { nome: "Ana", email: "ana@veterano.br", senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  ana = { token: r.d.token, id: r.d.usuario.id, nome: "Ana" };
});

async function mesaEmJogo() {
  const { d } = await post("/api/mesa/criar", { nome: "Ana" }, { token: ana.token });
  await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase("Ana") }, { token: ana.token });
  const r = await post("/api/comecar-aventura", { codigo: d.codigo }, { token: ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return d.codigo;
}

test("relógios e segredos: saem do arco, a IA marca e revela, o diário mostra e o app não vê nada disso", async () => {
  const codigo = await mesaEmJogo();
  assert.deepEqual(JSON.parse(mesaDb(codigo).arco).ameacas, ARCO.ameacas);
  await agir(codigo, "Olho em volta");
  assert.match(ultimo(), /- "O ritual na torre": 0\/8 — quando completar: CONSEQUENCIA-portal/);
  assert.match(ultimo(), /\[1\] SEGREDO-A \[2\] SEGREDO-B \[3\] SEGREDO-C/);
  assert.match(ultimo(), /ARBITRAGEM \(o juiz é você, e a ficha manda\)/);

  await agir(codigo, "Examino o altar");
  const linhas = (await diario(codigo)).map((e) => e.texto);
  assert.ok(linhas.includes("Ameaça avança — O ritual na torre: 2/8"), linhas.join(" | "));
  assert.deepEqual([estado(codigo).relogios[0].marcadas, estado(codigo).revelados], [2, [0]]);
  await agir(codigo, "Olho em volta");
  assert.ok(!ultimo().includes("SEGREDO-A") && ultimo().includes("[2] SEGREDO-B"));

  // o app não recebe o estado, os segredos nem a consequência
  const pub = (await get(`/api/mesa/${codigo}`, { token: ana.token })).d;
  assert.ok(!("veterano" in pub));
  assert.ok(!/SEGREDO-|CONSEQUENCIA-/.test(JSON.stringify(pub)));

  // o dia vira: a ameaça anda e uma facção (o vilão) age longe do grupo
  await agir(codigo, "Durmo na estalagem");
  const depois = (await diario(codigo)).map((e) => e.texto);
  const dia = depois.findIndex((t) => /^Dia 2 começa/.test(t));
  assert.ok(dia >= 0 && depois[dia + 1] === "Ameaça avança — O ritual na torre: 3/8", depois.join(" | "));
  assert.match(estado(codigo).boato.texto, /^Vária Corvo e os seus /);
  await agir(codigo, "Olho em volta");
  assert.match(ultimo(), /BOATO DO DIA[^\n]*Vária Corvo e os seus/);

  // reiniciar apaga
  assert.equal((await post("/api/reiniciar-mesa", { codigo }, { token: ana.token })).st, 200);
  assert.equal(mesaDb(codigo).veterano, null);
});

test("teste de perícia: por pouco é sucesso com custo; mais longe, falha com complicação; salvaguarda que falha não ganha complicação", async () => {
  const codigo = await mesaEmJogo();
  const rolar = async (acao, margem) => {
    const { rolagem } = await agir(codigo, acao);
    const valor = rolagem.cd + margem - rolagem.bonus;
    assert.ok(valor >= 2 && valor <= 19, `valor ${valor}`);
    const r = await post("/api/rolar", await comVideo(server, { codigo, valor }, { token: ana.token }), { token: ana.token });
    assert.equal(r.st, 200, JSON.stringify(r.d));
    return { r: r.d, linha: (await diario(codigo)).filter((e) => e.tipo === "roll").pop(), prompt: ultimo() };
  };
  let x = await rolar("Abro a fechadura", -2);
  assert.deepEqual([x.r.sucesso, x.linha.res, x.linha.ok], [true, "sucesso, com custo", true]);
  assert.match(x.prompt, /— sucesso com custo\.\nSUCESSO COM CUSTO: Ana consegue o que tentou, mas paga um preço — /);
  x = await rolar("Abro a fechadura", -5);
  assert.deepEqual([x.r.sucesso, x.linha.res], [false, "falha"]);
  assert.match(x.prompt, /— falha\.\nFALHA COM COMPLICAÇÃO: /);
  x = await rolar("Salto o muro", -5);
  assert.equal(x.r.sucesso, false);
  assert.ok(!/COMPLICAÇÃO|CUSTO:/.test(x.prompt));
  // a vida nunca cai a zero por um custo
  const f = JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ?").get(codigo).dados);
  assert.ok(f.pv >= 1);
});

test("o ato que termina deixa o resumo guardado para os atos seguintes; o ponto de salvamento leva o estado junto", async () => {
  const codigo = await mesaEmJogo();
  // o Mestre falso cumpre o objetivo do ato 1 sem mandar resumo: fica o resumo da abertura ("O grupo chegou à praça.")
  await agir(codigo, "Cumpro o objetivo");
  assert.equal(mesaDb(codigo).ato, 2);
  assert.deepEqual(estado(codigo).resumosAtos, { 1: "O grupo chegou à praça." });
  await agir(codigo, "Olho em volta");
  assert.match(ultimo(), /O QUE JÁ ACONTECEU NOS ATOS ANTERIORES[^\n]*\nAto 1: O grupo chegou à praça\./);

  const ponto = await post("/api/salvamento/criar", { codigo }, { token: ana.token });
  assert.equal(ponto.st, 200, JSON.stringify(ponto.d));
  await agir(codigo, "Examino o altar");
  assert.equal(estado(codigo).relogios[0].marcadas, 2);
  assert.equal((await post("/api/salvamento/restaurar", { codigo, id: ponto.d.id }, { token: ana.token })).st, 200);
  assert.equal(estado(codigo).relogios[0].marcadas, 0);
});

test("inglês: as linhas novas do diário têm tradução", () => {
  const EN = require("../ingles");
  assert.equal(EN.traduzir("Ameaça avança — O ritual na torre: 3/8"), "Threat advances — O ritual na torre: 3/8");
  assert.equal(EN.traduzir("Ameaça completa — O ritual na torre!"), "Threat complete — O ritual na torre!");
  assert.equal(EN.traduzir("Ana se machuca no esforço: 2 de dano."), "Ana gets hurt in the effort: 2 damage.");
  assert.equal(EN.traduzir("sucesso, com custo"), "success, at a cost");
  assert.match(EN.traduzir("Bandido larga as armas e se rende."), /drops their weapons and surrenders\.$/);
  assert.match(EN.traduzir("Lobo perde a coragem e foge do combate."), /loses heart and flees the combat\.$/);
});
