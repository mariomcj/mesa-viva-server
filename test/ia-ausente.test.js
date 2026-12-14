/**
 * A IA joga pelo ausente (leva 23): o ajuste da mesa (só o dono muda), a vez vencida jogada pela IA (poção, ataque
 * com o dado rolado, avanço sem alvo, rolagem que ficou esperando, personagem caído) e a regra antiga dos 10 min
 * quando o ajuste está desligado. Servidor de verdade, banco temporário, Mestre falso; o relógio é o `inicioVez`.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-ausente-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";                 // sem o temporizador: os testes chamam jogarPelosAusentes()
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db, jogarPelosAusentes } = require("../server");
const R = require("../regras");
const AU = require("../ausente");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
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
const lerFicha = (codigo, j) => R.normalizarFicha(JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, j.id).dados), j.id);
function editarFicha(codigo, j, fn) {
  const f = JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, j.id).dados);
  fn(f);
  db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, j.id);
}
const MIN = 60_000;
const gob = (i, extra = {}) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 30, pvMax: 30, ca: 13, ataque: 4, dano: "1", des: 2, alcance: "corpo", ...extra });
/** Combate com mapa, na vez do primeiro jogador, que começou há `minutos`. */
function combateFixo({ pjs, inimigos, posicoes, minutos = 0 }) {
  return {
    rodada: 1, vez: 0, inicioVez: Date.now() - minutos * MIN, id: "fixo",
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos,
    mapa: { colunas: 10, linhas: 14, descricao: "Campo de teste", terreno: [], imagem: "" },
    posicoes: Object.fromEntries(Object.entries(posicoes).map(([id, [x, y]]) => [id, { x, y }])), deslocamento: {},
  };
}
const injetar = (codigo, c, rolagem = null) => db.prepare("UPDATE mesas SET combate = ?, rolagem = ? WHERE codigo = ?").run(JSON.stringify(c), rolagem ? JSON.stringify(rolagem) : null, codigo);
const lerMesa = (codigo) => db.prepare("SELECT combate, rolagem FROM mesas WHERE codigo = ?").get(codigo);
const lerCombate = (codigo) => JSON.parse(lerMesa(codigo).combate || "null");
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;
const textos = (codigo) => db.prepare("SELECT texto FROM log WHERE codigo = ? ORDER BY id").all(codigo).map((l) => l.texto);
const vezDe = (c) => c.ordem[c.vez % c.ordem.length].id;
const config = (codigo, j, campos) => post("/api/configurar-mesa", { codigo, ...campos }, j);

let mario, lucia;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@ausente.br");
  lucia = await conta("Lúcia", "lucia@ausente.br");
});

// ── Regras puras ──

test("ausente.js: padrão ligado com 30 min, tempos válidos, média de dano e ordem dos ataques e alvos", () => {
  assert.deepEqual(AU.configDaMesa({}), { ativo: true, minutos: 30 });
  assert.deepEqual(AU.configDaMesa({ iaAusente: 0, iaAusenteMin: 15 }), { ativo: false, minutos: 15 });
  assert.deepEqual(AU.configDaMesa({ iaAusente: 1, iaAusenteMin: 7 }), { ativo: true, minutos: 30 }, "tempo fora da lista volta ao padrão");
  assert.equal(AU.minutosValidos("45"), 45);
  assert.equal(AU.minutosValidos(3), null);
  assert.equal(AU.mediaDano("2d6+3"), 10);
  assert.equal(AU.mediaDano("1d8"), 4.5);
  assert.equal(AU.mediaDano("4"), 4);
  assert.equal(AU.mediaDano("lixo"), 0);
  const f = { ataques: [{ nome: "Adaga", bonus: 4, dano: "1d4+2" }, { nome: "Espada", bonus: 5, dano: "1d8+3" }],
    magias: [{ nome: "Raio de Gelo", tipo: "dano", efeito: "1d8", custo: 0 }, { nome: "Bola de Fogo", tipo: "dano", efeito: "8d6", custo: 4 }, { nome: "Curar", tipo: "cura", efeito: "1d8", custo: 0 }] };
  assert.deepEqual(AU.opcoesDeAtaque(f).map((o) => (o.ataque || o.magia).nome), ["Espada", "Adaga", "Raio de Gelo"], "magia que gasta mana e cura ficam de fora");
  const c = { mapa: {}, inimigos: [gob(0), gob(1), gob(2, { pv: 0 })], posicoes: { eu: { x: 0, y: 0 }, ini_0: { x: 5, y: 5 }, ini_1: { x: 1, y: 1 } } };
  assert.deepEqual(AU.alvosEmOrdem(c, "eu", (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).map((i) => i.id), ["ini_1", "ini_0"]);
  const vez = (x) => x.ordem[x.vez];
  const comb = { vez: 0, ordem: [{ id: "a", tipo: "pj" }], inicioVez: 1000 };
  assert.equal(AU.vezVencida(comb, {}, 1000 + 29 * MIN, vez), null);
  assert.equal(AU.vezVencida(comb, {}, 1000 + 30 * MIN, vez), "a");
  assert.equal(AU.vezVencida(comb, { iaAusente: 0 }, 1000 + 99 * MIN, vez), null, "desligado: nunca");
  assert.equal(AU.vezVencida({ ...comb, pausado: true }, {}, 1000 + 99 * MIN, vez), null, "pausado: o tempo não conta");
  assert.equal(AU.pocaoDeCura({ pv: 10, pvMax: 12, inventario: [{ nome: "Poção de cura", tipo: "pocao", qtd: 1, efeito: "cura 2d4+2" }] }, R.TIPOS_RAPIDOS), null);
  assert.equal(AU.pocaoDeCura({ pv: 4, pvMax: 12, inventario: [{ nome: "Poção de cura", tipo: "pocao", qtd: 1, efeito: "cura 2d4+2" }] }, R.TIPOS_RAPIDOS).nome, "Poção de cura");
});

// ── Ajuste da mesa ──

test("ajuste: vem ligado com 30 min; só o dono muda; reenviar o mesmo valor não é troca; tempo fora da lista é recusado", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  let m = await estado(codigo, lucia);
  assert.deepEqual([m.iaAusente, m.iaAusenteMin], [true, 30]);
  let r = await config(codigo, lucia, { iaAusente: false });
  assert.deepEqual([r.st, r.d.error], [403, "Só o dono da mesa muda a jogada da IA."]);
  assert.equal((await config(codigo, lucia, { iaAusente: true, iaAusenteMin: 30, cdVisivel: false })).st, 200, "o mesmo valor junto com outro ajuste passa");
  assert.equal((await estado(codigo, lucia)).cdVisivel, false);
  r = await config(codigo, mario, { iaAusenteMin: 7 });
  assert.deepEqual([r.st, r.d.error], [400, "Tempo inválido."]);
  assert.equal((await config(codigo, mario, { iaAusente: false, iaAusenteMin: 15 })).st, 200);
  m = await estado(codigo, lucia);
  assert.deepEqual([m.iaAusente, m.iaAusenteMin], [false, 15]);
  r = await api("POST", "/api/configurar-mesa", { corpo: { codigo, iaAusente: true }, token: lucia.token });
  assert.equal(r.st, 403);
});

// ── A IA joga ──

test("vez vencida: a IA ataca o inimigo mais perto (corpo a corpo avança), rola o dado e a vez passa", async () => {
  const codigo = await mesaEmJogo([mario]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0), gob(1)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 9], ini_1: [8, 2] }, minutos: 29 }));
  assert.equal(await jogarPelosAusentes(), 0, "29 min: ainda não");
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0), gob(1)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 9], ini_1: [8, 2] }, minutos: 31 }));
  const antes = textos(codigo).length;
  assert.equal(await jogarPelosAusentes(), 1);
  const novos = textos(codigo).slice(antes);
  assert.equal(novos[0], "Mário não jogou em 30 min: a IA joga a vez.");
  assert.equal(novos[1], "Ataca Goblin 1 com Machado de batalha.");
  assert.ok(novos.includes("Mário avança até Goblin 1."), novos.join(" | "));
  assert.ok(novos.some((t) => /^Mário · Machado de batalha vs Goblin 1: \d+\+5 = \d+ vs CA 13$/.test(t)), novos.join(" | "));
  const c = lerCombate(codigo);
  assert.equal(lerMesa(codigo).rolagem, null, "o dado foi rolado");
  assert.deepEqual(c.posicoes[mario.id], { x: 4, y: 10 });
  assert.equal(vezDe(c), mario.id, "os goblins jogaram e voltou ao Mário");
  assert.equal(c.rodada, 2);
  assert.ok(Date.now() - c.inicioVez < MIN, "a vez nova conta o tempo de novo");
  assert.equal(await jogarPelosAusentes(), 0, "a vez nova ainda não venceu");
  assert.equal(lerFicha(codigo, mario).inventario.find((i) => i.nome === "Poção de cura").qtd, 2, "vida cheia: não bebe poção");
});

test("vez vencida com pouca vida: bebe a poção e ataca; com outro tempo da mesa, vale o tempo novo", async () => {
  const codigo = await mesaEmJogo([mario]);
  assert.equal((await config(codigo, mario, { iaAusenteMin: 10 })).st, 200);
  editarFicha(codigo, mario, (f) => { f.pv = 2; });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 11] }, minutos: 11 }));
  const antes = textos(codigo).length;
  assert.equal(await jogarPelosAusentes(), 1);
  const novos = textos(codigo).slice(antes);
  assert.equal(novos[0], "Mário não jogou em 10 min: a IA joga a vez.");
  assert.match(novos[1], /^Mário usa Poção de cura: Mário recupera \d+ PV$/);
  assert.equal(novos[2], "Ataca Goblin 1 com Machado de batalha.");
  assert.equal(lerFicha(codigo, mario).inventario.find((i) => i.nome === "Poção de cura").qtd, 1);
});

test("sem alvo ao alcance: anda na direção do inimigo mais perto e a vez passa", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 13], [lucia.id]: [5, 13], ini_0: [4, 0] }, minutos: 40 }));
  const antes = textos(codigo).length;
  assert.equal(await jogarPelosAusentes(), 1);
  const novos = textos(codigo).slice(antes);
  assert.deepEqual(novos.slice(0, 2), ["Mário não jogou em 30 min: a IA joga a vez.", "Mário avança na direção de Goblin 1."]);
  const c = lerCombate(codigo);
  assert.ok(c.posicoes[mario.id].y < 13, JSON.stringify(c.posicoes[mario.id]));
  assert.equal(vezDe(c), lucia.id);
});

test("rolagem que ficou esperando o dado: a IA rola; personagem caído: a vez só passa", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  const c = combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 10], [lucia.id]: [5, 13], ini_0: [4, 9] }, minutos: 35 });
  c.turno = { id: mario.id, acaoUsada: true, itemUsado: false };
  const rol = { id: "1", jogador: mario.id, tipo: "ataque", rotulo: "Machado de batalha vs Goblin 1", bonus: 5, cd: 13, motivo: "Machado de batalha", dano: "1d8+3", alvo: "ini_0", alcance: "corpo" };
  injetar(codigo, c, rol);
  let antes = textos(codigo).length;
  assert.equal(await jogarPelosAusentes(), 1);
  let novos = textos(codigo).slice(antes);
  assert.ok(novos.some((t) => t.startsWith("Mário · Machado de batalha vs Goblin 1:")), novos.join(" | "));
  assert.ok(!novos.some((t) => t.startsWith("Ataca ")), "não ataca de novo");
  assert.equal(lerMesa(codigo).rolagem, null);
  assert.equal(vezDe(lerCombate(codigo)), lucia.id);

  editarFicha(codigo, mario, (f) => { f.pv = 0; });
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 10], [lucia.id]: [5, 13], ini_0: [4, 9] }, minutos: 35 }));
  antes = textos(codigo).length;
  assert.equal(await jogarPelosAusentes(), 1);
  novos = textos(codigo).slice(antes);
  assert.ok(!novos.some((t) => t.startsWith("Ataca ")), novos.join(" | "));
  assert.equal(vezDe(lerCombate(codigo)), lucia.id);
});

test("ligado: depois de 10 min ninguém pula a vez de quem sumiu; desligado: vale a regra antiga e a IA não joga", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  const posicoes = { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 2] };
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes, minutos: 12 }));
  let r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, lucia);
  assert.deepEqual([r.st, r.d.error], [409, "Vez de Mário."]);
  assert.equal(vezDe(lerCombate(codigo)), mario.id);

  assert.equal((await config(codigo, mario, { iaAusente: false })).st, 200);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes, minutos: 45 }));
  assert.equal(await jogarPelosAusentes(), 0, "desligado: a IA não joga");
  r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, lucia);
  assert.deepEqual([r.st, r.d.error], [409, "A vez mudou. Confira de quem é a vez e tente de novo."]);
  assert.equal(vezDe(lerCombate(codigo)), lucia.id);
});

test("combate pausado não conta: a IA não joga", async () => {
  const codigo = await mesaEmJogo([mario]);
  const c = combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 9] }, minutos: 90 });
  c.pausado = true;
  injetar(codigo, c);
  assert.equal(await jogarPelosAusentes(), 0);
});
