/**
 * Com o servidor de verdade (banco temporário): o pedido de narração depois do golpe traz o estado do alvo
 * que bate com a vida guardada, e o dano da história num inimigo tem teto de 18 e diz "e cai".
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-morte-"));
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
const fotos = new Map();   // pedido de narração → combates guardados naquela hora (a luta pode acabar logo depois)
const falso = globalThis.fetch;
const resposta = (obj) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(obj) } }], usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.0001 } }),
  { status: 200, headers: { "Content-Type": "application/json" } });
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    const prompt = JSON.parse(opts.body).messages.map((x) => x.content).join("\n");
    prompts.push(prompt);
    if (prompt.includes("Resultado de um teste")) fotos.set(prompt, db.prepare("SELECT codigo, combate FROM mesas").all());
    const ev = prompt.slice(prompt.lastIndexOf("EVENTO:"));
    if (/declara a ação: "derrubo o lustre/i.test(ev)) {
      const alvo = (prompt.match(/\[id (ini_\d+)\]: PV [1-9]/) || [])[1];
      return resposta({ narracao: "O lustre despenca sobre o goblin.", efeitos: [{ alvo, dano: "20d6" }] });
    }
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
const combateDb = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");
const agir = async (codigo, texto) => { const r = await post("/api/agir", { codigo, texto }, { token: ana.token }); assert.equal(r.st, 200, JSON.stringify(r.d)); return r.d; };

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await post("/api/auth/registrar", { nome: "Ana", email: "ana@morte.br", senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  ana = { token: r.d.token, id: r.d.usuario.id, nome: "Ana" };
});

/** Mesa com a Ana e dois goblins no mapa, na vez dela. */
async function mesaEmCombate() {
  const { d } = await post("/api/mesa/criar", { nome: "Ana" }, { token: ana.token });
  await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase("Ana") }, { token: ana.token });
  const r = await post("/api/comecar-aventura", { codigo: d.codigo }, { token: ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  await agir(d.codigo, "Procuro o goblin na trilha");
  assert.ok(combateDb(d.codigo), "o combate começou");
  return d.codigo;
}

test("depois do golpe, o Mestre recebe como o alvo ficou, igual à vida guardada", async () => {
  const codigo = await mesaEmCombate();
  const { rolagem } = await agir(codigo, "Ataco o goblin com o machado");
  assert.ok(rolagem, "pediu a rolagem do ataque");
  const r = await post("/api/rolar", await comVideo(server, { codigo, valor: 15 }, { token: ana.token }), { token: ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const pedido = prompts.filter((p) => p.includes("Resultado de um teste")).at(-1);
  const naHora = JSON.parse(fotos.get(pedido).find((m) => m.codigo === codigo).combate);
  const alvo = naHora.inimigos.find((i) => i.id === rolagem.alvo);
  assert.ok(pedido.includes("COMO FICARAM OS INIMIGOS (decidido pelo código)"));
  if (alvo.pv > 0) {
    assert.ok(pedido.includes(`${alvo.nome} fica com ${alvo.pv} de ${alvo.pvMax} PV: ferido, mas ainda de pé e lutando.`), pedido.slice(-600));
    assert.match(pedido, /Quem ainda tem PV NÃO morre/);
  } else {
    assert.ok(pedido.includes(`${alvo.nome} cai: 0 PV, fora da luta.`), pedido.slice(-600));
  }
});

test("dano da história num inimigo: no máximo 18, e o diário diz que ele caiu", async () => {
  const codigo = await mesaEmCombate();
  const antes = combateDb(codigo).inimigos.filter((i) => i.pv > 0);
  await agir(codigo, "Derrubo o lustre em cima deles");
  const pedido = prompts.filter((p) => p.includes("declara a ação: \"Derrubo o lustre")).at(-1);
  assert.match(pedido, /mande em "efeitos" \{"alvo":"id do inimigo","dano":"2d6"\}/);
  const depois = combateDb(codigo)?.inimigos || [];
  const ferido = antes.find((a) => (depois.find((i) => i.id === a.id)?.pv ?? 0) < a.pv);
  assert.ok(ferido, "algum goblin levou o dano");
  const pvDepois = depois.find((i) => i.id === ferido.id)?.pv ?? 0;
  assert.equal(ferido.pv - pvDepois, Math.min(18, ferido.pv), "20d6 vira no máximo 18");
  const log = (await get(`/api/mesa/${codigo}/log`, { token: ana.token })).d;
  const linhas = (Array.isArray(log) ? log : log.log || log.entradas || []).map((e) => e.texto);
  assert.ok(linhas.some((t) => t === `${ferido.nome} sofre 18 de dano${pvDepois <= 0 ? " e cai" : ""}`), JSON.stringify(linhas.slice(-6)));
});
