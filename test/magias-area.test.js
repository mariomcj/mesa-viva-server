/**
 * Magias de área: as formas (explosão, aura, cone, linha), o dano nos outros da área com a salvaguarda (metade)
 * e a conjuração de verdade no mapa. Servidor de verdade, banco temporário, Mestre falso.
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-area-"));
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
const AR = require("../area");
const C = require("../catalogo");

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
  mario = await conta("Mário", "mario@area.br");
  lucia = await conta("Lúcia", "lucia@area.br");
});


const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const fns = { distancia: dist, visao: () => true };
const ini = (id, x, y) => ({ id, pos: { x, y } });

// ── Regras puras ──

test("area.js: explosão em volta do alvo, aura em volta de quem conjura, cone à frente e linha", () => {
  const eu = { x: 0, y: 0 }, alvo = { x: 6, y: 0 };
  const todos = [ini("alvo", 6, 0), ini("perto", 7, 1), ini("borda", 8, 2), ini("fora", 9, 0), ini("meu", 1, 1)];
  assert.deepEqual(AR.atingidos({ forma: "explosao", tamanho: 2 }, eu, alvo, "alvo", todos, fns), ["perto", "borda"], "até 2 casas do alvo, sem ele");
  assert.deepEqual(AR.atingidos({ forma: "explosao", tamanho: 1 }, eu, alvo, "alvo", todos, fns), ["perto"]);
  assert.deepEqual(AR.atingidos({ forma: "aura", tamanho: 2 }, eu, { x: 1, y: 0 }, "x", todos, fns), ["meu"]);
  // cone para a direita: 53° no total, como no D&D (a largura é igual à distância)
  const cone = [ini("a", 2, 0), ini("largo", 2, 2), ini("c", 3, 1), ini("atras", -1, 0), ini("lado", 0, 3), ini("longe", 4, 0)];
  assert.deepEqual(AR.atingidos({ forma: "cone", tamanho: 3 }, eu, { x: 1, y: 0 }, "x", cone, fns), ["a", "c"]);
  // linha: uma casa de largura, só para a frente, até o tamanho
  const linha = [ini("l1", 3, 0), ini("l2", 11, 0), ini("ao_lado", 3, 1), ini("atras", -2, 0), ini("alem", 13, 0)];
  assert.deepEqual(AR.atingidos({ forma: "linha", tamanho: 12 }, eu, { x: 1, y: 0 }, "x", linha, fns), ["l1", "l2"]);
  // a área não atravessa obstáculo: sem linha de visão a partir do centro, fica de fora
  assert.deepEqual(AR.atingidos({ forma: "explosao", tamanho: 2 }, eu, alvo, "alvo", todos, { ...fns, visao: (a, b) => b.x !== 8 }), ["perto"]);
  assert.deepEqual(AR.atingidos(null, eu, alvo, "alvo", todos, fns), []);
  assert.equal(AR.cdDaArea(5), 13);
  assert.equal(AR.textoDaArea({ forma: "cone", tamanho: 1 }), "cone de 1 casa");
  // o catálogo: as 7 magias de área
  assert.deepEqual(C.MAGIAS.filter((m) => m.area).map((m) => `${m.nome}: ${m.area.forma} ${m.area.tamanho}`), [
    "Mãos Flamejantes: cone 3", "Bola de Fogo: explosao 2", "Relâmpago: linha 12", "Tempestade de Gelo: explosao 2",
    "Cone de Frio: cone 8", "Espíritos Guardiões: aura 2", "Coluna de Chamas: explosao 1",
    "Granada Alquímica: explosao 1", "Canhão Arcano: linha 8", "Tempestade de Engrenagens: aura 2"]);   // leva 25: Artífice
});

test("rolagem de área: o alvo leva o dano todo; os outros, o mesmo dado, ou metade se passarem na salvaguarda; errou, ninguém", () => {
  const combate = { inimigos: [gob(0), gob(1, { des: 0 }), gob(2, { des: 0 }), gob(3, { pv: 0 })] };
  const rol = { tipo: "ataque", rotulo: "Bola de Fogo vs Goblin 1", bonus: 5, cd: 13, dano: "10", magia: true, alvo: "ini_0",
    area: { forma: "explosao", tamanho: 2, cd: 13, alvos: ["ini_1", "ini_2", "ini_3"] } };
  const salvas = { ini_1: 20, ini_2: 3 };
  const r = R.resolverRolagem(rol, 15, combate, "Lia", { salvaguarda: (i) => salvas[i.id] });
  assert.equal(r.dano, 10);
  assert.deepEqual(combate.inimigos.map((i) => i.pv), [20, 25, 20, 0], "metade para quem passou; o caído fica como está");
  assert.deepEqual(r.area.map((a) => [a.nome, a.dano, a.metade]), [["Goblin 2", 5, true], ["Goblin 3", 10, false]]);
  assert.deepEqual(r.dados.area, [{ id: "ini_1", nome: "Goblin 2", dano: 5, metade: true }, { id: "ini_2", nome: "Goblin 3", dano: 10, metade: false }]);
  assert.match(r.descricao, /A área pega também: Goblin 2, 5 de dano \(salvaguarda: metade\); Goblin 3, 10 de dano\./);

  const c2 = { inimigos: [gob(0), gob(1)] };
  const errou = R.resolverRolagem({ ...rol, area: { ...rol.area, alvos: ["ini_1"] } }, 2, c2, "Lia", { salvaguarda: () => 1 });
  assert.equal(errou.sucesso, false);
  assert.deepEqual(c2.inimigos.map((i) => i.pv), [30, 30]);
  assert.equal(errou.area, undefined);
});

// ── Conjurando no mapa ──

const BOLA = C.magiaParaFicha(C.magiaDoCatalogo("Bola de Fogo"), 5);
const virarMago = (codigo, j) => editarFicha(codigo, j, (f) => {
  f.classe = "Mago"; f.nivel = 5; f.atributos.int = 16; f.mana = 20; f.manaMax = 20; f.magias = [BOLA];
});

test("Bola de Fogo no mapa (tocando o inimigo, como no app antigo): a área se centra nele, todos salvam; quem está longe ou atrás do muro escapa", async () => {
  const codigo = await mesaEmJogo([mario]);
  virarMago(codigo, mario);
  const c = combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 }), gob(1, { pv: 99, pvMax: 99 }), gob(2, { pv: 99, pvMax: 99 }), gob(3, { pv: 99, pvMax: 99 })],
    posicoes: { [mario.id]: [4, 13], ini_0: [4, 4], ini_1: [5, 5], ini_2: [4, 0], ini_3: [2, 4] } });
  c.mapa.terreno = [{ tipo: "obstaculo", x: 3, y: 3, l: 1, a: 3, nome: "Pilar" }];     // entre o alvo e o Goblin 4
  injetar(codigo, c);
  const antes = textos(codigo).length;
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const { forma, tamanho, cd, alvos, todos, ponto } = r.d.rolagem.area;
  assert.deepEqual({ forma, tamanho, cd, alvos, todos, ponto }, { forma: "explosao", tamanho: 2, cd: r.d.rolagem.bonus + 8, alvos: ["ini_1"], todos: true, ponto: { x: 4, y: 4 } });
  const rr = await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario);
  assert.equal(rr.st, 200, JSON.stringify(rr.d));
  const novos = textos(codigo).slice(antes);
  assert.ok(novos.includes("Conjura Bola de Fogo em Goblin 1."), novos.join(" | "));
  assert.ok(novos.includes("Bola de Fogo pega Goblin 1 e Goblin 2: cada um faz a salvaguarda de Destreza."), novos.join(" | "));
  assert.ok(novos.some((t) => /^Goblin 2 (também é atingido pela área|se esquiva em parte da área): \d+ de dano\.$/.test(t)), novos.join(" | "));
  const pv = Object.fromEntries(lerCombate(codigo).inimigos.map((i) => [i.id, i.pv]));
  assert.ok(pv.ini_0 < 99 && pv.ini_1 < 99, JSON.stringify(pv));
  assert.equal(pv.ini_2, 99, "a 4 casas do alvo: fora da explosão");
  assert.equal(pv.ini_3, 99, "atrás do pilar: a explosão não chega");
});

test("sem mapa ou sem ninguém por perto: a magia de área pega só o alvo, sem aviso", async () => {
  const codigo = await mesaEmJogo([mario]);
  virarMago(codigo, mario);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0), gob(1)], posicoes: { [mario.id]: [4, 13], ini_0: [4, 4], ini_1: [9, 0] } }));
  const antes = textos(codigo).length;
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.rolagem.area.alvos, []);
  assert.ok(!textos(codigo).slice(antes).some((t) => /pega também/.test(t)));

  const c = combateFixo({ pjs: [mario], inimigos: [gob(0), gob(1)], posicoes: {} });
  delete c.mapa; c.posicoes = {};
  injetar(codigo, c);
  const r2 = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", alvo: "ini_0" }, mario);
  assert.equal(r2.st, 200, JSON.stringify(r2.d));
  assert.equal(r2.d.rolagem.area, undefined);
});

test("Golpe giratório do Guerreiro: avança até o alvo e acerta também os inimigos colados nele", async () => {
  const codigo = await mesaEmJogo([mario]);
  const giro = R.ataqueDaTecnica(C.tecnicaDoCatalogo("Golpe giratório"), { for: 16 }, 3);
  editarFicha(codigo, mario, (f) => { f.nivel = 5; f.ataques = [...f.ataques, giro]; });
  const forte = { pv: 99, pvMax: 99 };
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte), gob(1, forte), gob(2, forte)],
    posicoes: { [mario.id]: [4, 6], ini_0: [4, 4], ini_1: [5, 4], ini_2: [8, 0] } }));
  const antes = textos(codigo).length;
  const r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Golpe giratório", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.rolagem.area, { forma: "aura", tamanho: 1, cd: giro.bonus + 8, alvos: ["ini_1"] });
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario)).st, 200);
  const novos = textos(codigo).slice(antes);
  assert.ok(novos.includes("Golpe giratório pega também Goblin 2, se acertar."), novos.join(" | "));
  const pv = Object.fromEntries(lerCombate(codigo).inimigos.map((i) => [i.id, i.pv]));
  assert.ok(pv.ini_0 < 99 && pv.ini_1 < 99, JSON.stringify(pv));
  assert.equal(pv.ini_2, 99, "longe: fora do giro");
  assert.deepEqual(C.TECNICAS.filter((t) => t.area).map((t) => t.nome), ["Golpe giratório", "Chute Giratório"]);   // leva 25: Monge
});
