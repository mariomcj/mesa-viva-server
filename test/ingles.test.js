/**
 * Testes do inglês (leva 22): o servidor guarda tudo em português e manda o inglês para o aparelho em inglês.
 * Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-ingles-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");
const EN = require("../ingles");
const C = require("../catalogo");
const EQ = require("../equipamentos");
const NV = require("../novidades");
const PG = require("../progressao");
const T = require("../temas");
const { NOMES } = require("../nomes-temas");

// ───────── Dicionário e frases ─────────

test("termos: magias, técnicas, armas, peças, itens, talentos e os nomes de todos os temas têm inglês", () => {
  const sem = [];
  const conferir = (s) => { if (s && !EN.termo(s)) sem.push(s); };
  for (const m of C.MAGIAS) { conferir(m.nome); conferir(m.descricao); }
  for (const t of C.TECNICAS) { conferir(t.nome); conferir(t.descricao); }
  for (const a of C.ARMAS) conferir(a.nome);
  for (const p of EQ.PECAS) conferir(p.base);
  for (const i of [...Object.values(NV.POCOES), ...Object.values(NV.TONICOS), ...Object.values(NV.RELIQUIAS)]) { conferir(i.nome); conferir(i.descricao); }
  for (const t of Object.values(PG.TALENTOS)) conferir(t.nome);
  for (const [id, n] of Object.entries(NOMES)) {
    for (const cat of ["racas", "classes"]) for (const v of Object.values(n[cat])) conferir(v.nome);
    for (const cat of ["magias", "tecnicas"]) for (const v of Object.values(n[cat])) conferir(v);
    assert.ok(EN.TEMAS_EN[id], `tema ${id} sem nome em inglês`);
  }
  assert.deepEqual(sem, []);
  for (const t of T.listaPublica().temas) assert.ok(EN.TEMAS_EN[t.id], t.id);
});

test("termos compostos: arma do saque, peça com epíteto, descrições, salvaguarda e rótulo da rolagem", () => {
  assert.equal(EN.termo("Espada longa de fogo +2"), "Longsword of fire +2");
  assert.equal(EN.termo("Botas de couro da Vigília +1"), "Leather boots of the Vigil +1");
  assert.equal(EN.termo("Espada longa (1d8, marcial, corpo a corpo): +1 no acerto e no dano."), "Longsword (1d8, martial, melee): +1 to hit and damage.");
  assert.equal(EN.termo("Botas de couro (pés): +1 na iniciativa e +1 na defesa (CA)."), "Leather boots (feet): +1 to initiative and +1 to defense (AC).");
  assert.equal(EN.termo("Salvaguarda de Destreza"), "Dexterity saving throw");
  assert.equal(EN.termo("Espada longa vs Goblin 2"), "Longsword vs Goblin 2");
  assert.equal(EN.termo("Percepção (chance 40%)"), "Perception (chance 40%)");
  assert.equal(EN.termo("Poção de cura (×2)"), "Healing potion (×2)");
  assert.equal(EN.termo("Um nome que a IA inventou"), null);
});

test("frases do diário: rolagens, golpes, uso de item, mapa, evolução e votação", () => {
  const casos = {
    "Bia · Espada longa vs Goblin: 12+5 = 17 vs CA 13 (dado real)": "Bia · Longsword vs Goblin: 12+5 = 17 vs AC 13 (real die)",
    "Bia · Salvaguarda de Força: 12−1 = 11 vs CD 13": "Bia · Strength saving throw: 12−1 = 11 vs DC 13",
    "Orc ataca Mário: 14+3 = 17 vs CA 15 (cobertura +2) → crítico, acertou, 9 de dano — Mário cai": "Orc attacks Mário: 14+3 = 17 vs AC 15 (cover +2) → critical, hit, 9 damage — Mário falls",
    "Ana usa Poção de cura em Bia: Bia recupera 7 PV": "Ana uses Healing potion on Bia: Bia recovers 7 HP",
    "Goblin avança para C4, ao lado de Ana e Bia.": "Goblin moves to C4, next to Ana and Bia.",
    "Bia evoluiu: +2 FOR, aprendeu Bola de Fogo, Investida.": "Bia leveled up: +2 STR, learned Fireball, Charge.",
    "Ataca Goblin com Granada Incendiária.": "Attacks Goblin with Incendiary Grenade.",
    "Votação encerrada: \"Descer?\" — o grupo escolheu \"Sim\". Placar: Sim: 2 · Não: 1.": "Vote closed: \"Descer?\" — the party chose \"Sim\". Score: Sim: 2 · Não: 1.",
    "Combate encerrado. Vitória do grupo!": "Combat is over. The party wins!",
    "Ato 2 — O Meio": "Act 2 — The Middle",
    "acertou, 8 de dano": "hit, 8 damage",
    "crítico! fraqueza: 12 de dano": "critical! weakness: 12 damage",
  };
  for (const [pt, en] of Object.entries(casos)) assert.equal(EN.traduzir(pt), en, pt);
  assert.equal(EN.traduzir("Uma frase que o jogador escreveu."), null);
});

test("todas as mensagens de erro fixas do jogo têm inglês (fora as do painel e da configuração do servidor)", () => {
  const raiz = path.join(__dirname, "..");
  const fora = /ADMIN_PASS|API key|state obrigatório|GOOGLE_PLAY_SERVICE_ACCOUNT|eventoAtivo/;
  const sem = [];
  for (const f of fs.readdirSync(raiz).filter((f) => f.endsWith(".js") && f !== "ingles.js")) {
    const s = fs.readFileSync(path.join(raiz, f), "utf8");
    for (const m of s.matchAll(/erro\(res, \d+, "([^"]+)"\)/g)) if (!fora.test(m[1]) && !EN.traduzir(m[1])) sem.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(sem, []);
});

test("entrada do diário: textoEn/resEn ao lado, o texto em português intacto e a narração sem tradução", () => {
  const e = EN.entradaEmIngles({ tipo: "roll", texto: "Ana · Percepção: 3+1 = 4 vs CD 12", res: "falha" });
  assert.equal(e.texto, "Ana · Percepção: 3+1 = 4 vs CD 12");
  assert.equal(e.textoEn, "Ana · Perception: 3+1 = 4 vs DC 12");
  assert.equal(e.resEn, "failure");
  const n = EN.entradaEmIngles({ tipo: "narr", texto: "A chuva cai." });
  assert.equal(n.textoEn, undefined);
});

// ───────── API ─────────

let base, ana;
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
const post = (rota, corpo, o = {}) => api("POST", rota, { ...o, corpo });
const get = (rota, o = {}) => api("GET", rota, o);

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await post("/api/auth/registrar", { nome: "Ana", email: "ana@ingles.br", senha: "senha123" });
  ana = { token: r.d.token, id: r.d.usuario.id };
});

test("API em inglês: temas, erros, nomes do tema e termos; em português nada muda", async () => {
  const pt = await get("/api/temas", { token: ana.token });
  const en = await get("/api/temas", { token: ana.token, idioma: "en" });
  assert.equal(pt.d.temas.find((t) => t.id === "classico").nome, T.temaPorId("classico").nome);
  assert.equal(en.d.temas.find((t) => t.id === "classico").nome, "Classic Fantasy");
  assert.equal(en.d.duracoes.find((d) => d.id === "campanha").nome, "Campaign");

  assert.equal((await get("/api/mesa/ZZZZZ", { token: ana.token })).d.error, "Mesa não encontrada.");
  assert.equal((await get("/api/mesa/ZZZZZ", { token: ana.token, idioma: "en" })).d.error, "Table not found.");

  const { d } = await post("/api/mesa/criar", { nome: "Ana", tema: "cyberpunk" }, { token: ana.token });
  const ficha = { nome: "Ana", raca: "Anão", classe: "Mago", atributos: { for: 10, des: 12, con: 14, int: 16, sab: 12, car: 10 },
    ca: 12, pericias: ["Arcanismo"], ataques: [{ nome: "Adaga", bonus: 3, dano: "1d4+1" }] };
  assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha }, { token: ana.token })).st, 200);

  const mPt = await get(`/api/mesa/${d.codigo}`, { token: ana.token });
  const mEn = await get(`/api/mesa/${d.codigo}`, { token: ana.token, idioma: "en" });
  assert.equal(mPt.d.termos, undefined);
  assert.equal(mEn.d.temaNome, "Neon and Chrome");
  assert.equal(mEn.d.nomes.magias["Bola de Fogo"], "Incendiary Grenade");
  assert.equal(mEn.d.termos["Adaga"], "Dagger");
  assert.equal(mEn.d.termos["Anão"], EN.termo("Anão"));
  assert.equal(mEn.d.termos["Poção de cura"], "Healing potion");
  assert.equal(mEn.d.termos["Arcanismo"], "Arcana");

  // o diário guarda o português; o inglês só vai ao lado
  const linha = db.prepare("INSERT INTO log (codigo, t, tipo, texto, res, ok) VALUES (?, ?, ?, ?, ?, ?)");
  linha.run(d.codigo, Date.now(), "sys", "Mesa criada.", null, null);
  linha.run(d.codigo, Date.now(), "roll", "Ana · Percepção: 3+1 = 4 vs CD 12", "falha", 0);
  linha.run(d.codigo, Date.now(), "narr", "A chuva de neon cai sobre a cidade.", null, null);
  const lPt = await get(`/api/mesa/${d.codigo}/log`, { token: ana.token });
  const lEn = await get(`/api/mesa/${d.codigo}/log`, { token: ana.token, idioma: "en" });
  const lista = (r) => (Array.isArray(r.d) ? r.d : r.d.log);
  const criada = lista(lEn).find((e) => e.texto === "Mesa criada.");
  assert.ok(criada, JSON.stringify(lista(lEn)));
  assert.equal(criada.textoEn, "Table created.");
  const rolagem = lista(lEn).find((e) => e.tipo === "roll");
  assert.equal(rolagem.texto, "Ana · Percepção: 3+1 = 4 vs CD 12");
  assert.equal(rolagem.textoEn, "Ana · Perception: 3+1 = 4 vs DC 12");
  assert.equal(rolagem.resEn, "failure");
  assert.equal(lista(lEn).find((e) => e.tipo === "narr").textoEn, undefined);
  assert.ok(lista(lPt).every((e) => e.textoEn === undefined && e.resEn === undefined));

  const mesas = await get("/api/user/mesas", { token: ana.token, idioma: "en" });
  assert.equal(mesas.d.mesas.find((m) => m.codigo === d.codigo).temaNome, "Neon and Chrome");
});
