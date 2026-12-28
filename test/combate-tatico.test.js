/**
 * Combate tático (0.2.22): a magia de área mira uma casa e todos dentro salvam; o flanco; as ações táticas
 * (esquivar, disparada, desengajar, ajudar). Regras puras e o servidor de verdade (banco temporário, Mestre falso).
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-tatico-"));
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
  mario = await conta("Mário", "mario@tatico.br");
  lucia = await conta("Lúcia", "lucia@tatico.br");
});


const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const TT = require("../tatica");
const ini = (id, x, y) => ({ id, pos: { x, y } });
const MP = require("../mapa");
const EN = require("../ingles");
const fnsMapa = (colunas = 10, linhas = 14, muro = () => false) => ({ dentro: (x, y) => x >= 0 && y >= 0 && x < colunas && y < linhas,
  distancia: dist, visao: (a, b) => !muro(a, b), alcanceMax: 12 });
const BOLA = C.magiaParaFicha(C.magiaDoCatalogo("Bola de Fogo"), 5);
const MAOS = C.magiaParaFicha(C.magiaDoCatalogo("Mãos Flamejantes"), 5);
const virarMago = (codigo, j, magias = [BOLA]) => editarFicha(codigo, j, (f) => {
  f.classe = "Mago"; f.nivel = 5; f.atributos.int = 16; f.mana = 20; f.manaMax = 20; f.magias = magias;
});
const forte = { pv: 99, pvMax: 99 };
const acaoTatica = (codigo, j, tipo, alvo) => post("/api/acao-tatica", { codigo, tipo, ...(alvo ? { alvo } : {}) }, j);
const ultimaRolagem = (codigo) => JSON.parse(db.prepare("SELECT dados FROM log WHERE codigo = ? AND tipo = 'roll' ORDER BY id DESC").get(codigo)?.dados || "null");

// ── Regras puras: a área numa casa ──

test("planejarArea: explosão numa casa vazia pega quem está perto, do mais perto ao mais longe; aura ignora o ponto", () => {
  const inimigos = [ini("a", 4, 3), ini("b", 5, 5), ini("c", 9, 0)];
  const p = AR.planejarArea({ forma: "explosao", tamanho: 2 }, "distancia", { x: 4, y: 13 }, { x: 5, y: 4 }, null, inimigos, fnsMapa());
  assert.deepEqual(p, { ponto: { x: 5, y: 4 }, ids: ["a", "b"] });
  const aura = AR.planejarArea({ forma: "aura", tamanho: 2 }, "corpo", { x: 4, y: 5 }, { x: 0, y: 0 }, null, inimigos, fnsMapa());
  assert.deepEqual(aura, { ponto: { x: 4, y: 5 }, ids: ["b", "a"] });      // o mais perto de quem conjura primeiro
  // cone: a casa dá a direção
  const cone = AR.planejarArea({ forma: "cone", tamanho: 3 }, "corpo", { x: 4, y: 6 }, { x: 4, y: 5 }, null, inimigos, fnsMapa());
  assert.ok(cone.ids.includes("a") && !cone.ids.includes("c"));
});

test("planejarArea: longe demais, sem visão, na própria casa, fora do mapa ou sem ninguém dentro é recusado", () => {
  const inimigos = [ini("a", 4, 3)];
  const de = { x: 4, y: 13 }, area = { forma: "explosao", tamanho: 2 };
  assert.equal(AR.planejarArea(area, "distancia", de, { x: 4, y: 0 }, null, inimigos, fnsMapa()).erro, "Longe demais: a magia alcança até 12 casas.");
  assert.equal(AR.planejarArea(area, "distancia", de, { x: 4, y: 4 }, null, inimigos, fnsMapa(10, 14, () => true)).erro, "Sem linha de visão até essa casa.");
  assert.equal(AR.planejarArea(area, "distancia", de, { x: 4, y: 13 }, null, inimigos, fnsMapa()).erro, "Escolha outra casa: a explosão não cai em você.");
  assert.equal(AR.planejarArea(area, "distancia", de, { x: 40, y: 4 }, null, inimigos, fnsMapa()).erro, "Essa casa fica fora do mapa.");
  assert.equal(AR.planejarArea(area, "distancia", de, { x: 0, y: 10 }, null, inimigos, fnsMapa()).erro, "A área não pega nenhum inimigo: escolha outro ponto.");
  assert.equal(AR.planejarArea(area, "distancia", de, null, null, inimigos, fnsMapa()).erro, "Escolha no mapa onde a magia cai.");
  // sem ponto, vale o inimigo tocado (app antigo)
  assert.deepEqual(AR.planejarArea(area, "distancia", de, null, { x: 4, y: 3 }, inimigos, fnsMapa()).ids, ["a"]);
});

test("casasDaArea: a explosão de 1 casa cobre 9 casas em volta do ponto", () => {
  const casas = AR.casasDaArea({ forma: "explosao", tamanho: 1 }, { x: 0, y: 13 }, { x: 5, y: 5 }, fnsMapa(), 10, 14);
  assert.equal(casas.length, 9);
  assert.ok(casas.some((k) => k.x === 5 && k.y === 5) && casas.some((k) => k.x === 4 && k.y === 4));
});

test("resolverRolagem da magia de área: sem ataque, a força é o d20 + bônus (nunca menos que a CD) e cada um salva", () => {
  const combate = () => ({ inimigos: [{ id: "a", nome: "Bruto", pv: 50, pvMax: 50, des: 0 }, { id: "b", nome: "Batedor", pv: 50, pvMax: 50, des: 0 }] });
  const rol = { tipo: "ataque", rotulo: "Bola de Fogo vs Bruto, Batedor", bonus: 5, cd: 13, dano: "10", alvo: "a",
    area: { forma: "explosao", tamanho: 2, cd: 13, alvos: ["b"], todos: true, casas: [{ x: 1, y: 1 }] } };
  // d20 10 → força 15; salvaguarda 10 falha: dano inteiro nos dois
  let c = combate();
  let r = R.resolverRolagem(rol, 10, c, "Ana", { salvaguarda: () => 10 });
  assert.equal(r.sucesso, true);
  assert.deepEqual(c.inimigos.map((i) => i.pv), [40, 40]);
  assert.deepEqual(r.principal, { id: "a", nome: "Bruto", dano: 10, metade: false, salvaguarda: 10, caiu: false });
  assert.match(r.descricao, /força 15\. Cada inimigo na área fez a salvaguarda de Destreza contra 15: Bruto, 10 de dano; Batedor, 10 de dano\./);
  assert.deepEqual(r.dados.zona, { forma: "explosao", casas: [{ x: 1, y: 1 }] });
  // d20 2 → força 7, mas vale a CD 13; salvaguarda 13 passa: metade
  c = combate();
  r = R.resolverRolagem(rol, 2, c, "Ana", { salvaguarda: () => 13 });
  assert.deepEqual(c.inimigos.map((i) => i.pv), [45, 45]);
  assert.match(r.descricao, /força 13/);
  // 1 natural: todos se esquivam em parte
  c = combate();
  r = R.resolverRolagem(rol, 1, c, "Ana", { salvaguarda: () => 1 });
  assert.deepEqual(c.inimigos.map((i) => i.pv), [45, 45]);
  assert.match(r.descricao, /1 natural: todos se esquivam em parte/);
  // 20 natural: crítico
  assert.match(R.resolverRolagem(rol, 20, combate(), "Ana", { salvaguarda: () => 1 }).descricao, /CRÍTICO! dano em dobro/);
});

// ── No servidor: a magia mira uma casa ──

test("Bola de Fogo numa casa vazia: pega os dois goblins perto, todos salvam, o diário diz a casa e a TV recebe a área", async () => {
  const codigo = await mesaEmJogo([mario]);
  virarMago(codigo, mario);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte), gob(1, forte), gob(2, forte)], posicoes: { [mario.id]: [4, 13], ini_0: [4, 4], ini_1: [5, 6], ini_2: [9, 0] } }));
  const antes = textos(codigo).length, mana = lerFicha(codigo, mario).mana;
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", centro: { x: 4, y: 5 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const a = r.d.rolagem.area;
  assert.deepEqual([a.todos, a.ponto, a.alvos, r.d.rolagem.alvo, r.d.rolagem.cd], [true, { x: 4, y: 5 }, ["ini_1"], "ini_0", r.d.rolagem.bonus + 8]);
  assert.equal(r.d.rolagem.rotulo, "Bola de Fogo vs Goblin 1, Goblin 2");
  assert.ok(a.casas.some((k) => k.x === 4 && k.y === 5) && a.casas.length === 25, String(a.casas.length));
  assert.equal(lerFicha(codigo, mario).mana, mana - BOLA.custo);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 10 }, mario), mario)).st, 200);
  const novos = textos(codigo).slice(antes);
  assert.ok(novos.includes(`Conjura Bola de Fogo na casa ${MP.rotulo({ x: 4, y: 5 })}.`), novos.join(" | "));
  assert.ok(novos.includes("Bola de Fogo pega Goblin 1 e Goblin 2: cada um faz a salvaguarda de Destreza."), novos.join(" | "));
  assert.ok(novos.some((t) => /^Mário · Bola de Fogo vs Goblin 1, Goblin 2: 10\+\d+ = \d+ vs CD \d+ \(dado real\)$/.test(t)), novos.join(" | "));
  const pv = Object.fromEntries(lerCombate(codigo).inimigos.map((i) => [i.id, i.pv]));
  assert.ok(pv.ini_0 < 99 && pv.ini_1 < 99 && pv.ini_2 === 99, JSON.stringify(pv));
  assert.equal(ultimaRolagem(codigo).zona.forma, "explosao");
  for (const t of novos.filter((x) => /Conjura|pega |se esquiva|atingido/.test(x))) assert.ok(EN.traduzir(t), `sem inglês: ${t}`);
});

test("casa longe, sem ninguém na área ou explosão em si mesmo: recusa sem gastar a mana nem a ação", async () => {
  const codigo = await mesaEmJogo([mario]);
  virarMago(codigo, mario);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 13], ini_0: [4, 4] } }));
  const mana = lerFicha(codigo, mario).mana;
  for (const [centro, msg] of [[{ x: 4, y: 0 }, "Longe demais: a magia alcança até 12 casas."], [{ x: 0, y: 11 }, "A área não pega nenhum inimigo: escolha outro ponto."],
    [{ x: 4, y: 13 }, "Escolha outra casa: a explosão não cai em você."]]) {
    const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", centro }, mario);
    assert.deepEqual([r.st, r.d.error], [409, msg]);
  }
  assert.equal(lerFicha(codigo, mario).mana, mana);
  assert.equal(lerCombate(codigo).turno?.acaoUsada || false, false);
});

test("Mãos Flamejantes (cone): a casa escolhida dá a direção, e só pega quem está à frente", async () => {
  const codigo = await mesaEmJogo([mario]);
  virarMago(codigo, mario, [MAOS]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte), gob(1, forte)], posicoes: { [mario.id]: [4, 8], ini_0: [4, 6], ini_1: [4, 10] } }));
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Mãos Flamejantes", centro: { x: 4, y: 7 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual([r.d.rolagem.alvo, r.d.rolagem.area.alvos], ["ini_0", []]);
});

test("o app recebe a área de cada magia e técnica e os números das ações táticas", async () => {
  const codigo = await mesaEmJogo([mario]);
  const e = await estado(codigo, mario);
  assert.deepEqual(e.areas["Bola de Fogo"], { forma: "explosao", tamanho: 2, alcance: "distancia", magia: true, salva: "des" });
  assert.deepEqual(e.areas["Golpe giratório"], { forma: "aura", tamanho: 1, alcance: "corpo", magia: false });
  assert.deepEqual(e.taticas, { acoes: ["esquivar", "disparada", "desengajar", "ajudar", "levantar", "empurrar"], bonus: ["empurrar"], flanco: 2, ajuda: 2, esquiva: 4,
    altura: 2, fimTurnoS: 90 });
});

// ── Flanco e ajuda ──

test("flanco: com um aliado do outro lado do inimigo, o corpo a corpo ganha +2; fora da casa oposta, nada", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 5], [lucia.id]: [4, 3], ini_0: [4, 4] } }));
  const r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const comFlanco = r.d.rolagem.bonus;
  assert.ok(textos(codigo).includes("Mário flanqueia o alvo com Lúcia: +2 no ataque."));
  assert.ok(EN.traduzir("Mário flanqueia o alvo com Lúcia: +2 no ataque."));

  const codigo2 = await mesaEmJogo([mario, lucia]);
  injetar(codigo2, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 5], [lucia.id]: [5, 3], ini_0: [4, 4] } }));
  const r2 = await post("/api/acao-combate", { codigo: codigo2, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario);
  assert.equal(r2.st, 200, JSON.stringify(r2.d));
  assert.equal(comFlanco - r2.d.rolagem.bonus, 2);
  assert.equal(TT.aliadoNoFlanco({ posicoes: { m: { x: 4, y: 5 }, l: { x: 4, y: 3 }, g: { x: 4, y: 4 } } }, "m", "g", { l: { uid: "l", pv: 0 } }, dist), null, "caído não flanqueia");
});

test("ajudar: colado no inimigo, dá +2 ao próximo ataque de um aliado contra ele, e a ajuda se gasta", async () => {
  const codigo = await mesaEmJogo([lucia, mario]);
  injetar(codigo, combateFixo({ pjs: [lucia, mario], inimigos: [gob(0, forte), gob(1, forte)], posicoes: { [lucia.id]: [4, 3], [mario.id]: [2, 9], ini_0: [4, 4], ini_1: [9, 0] } }));
  let r = await acaoTatica(codigo, lucia, "ajudar", "ini_1");
  assert.deepEqual([r.st, r.d.error], [409, "Para ajudar, fique ao lado de Goblin 2."]);
  r = await acaoTatica(codigo, lucia, "ajudar", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(lerCombate(codigo).ajudas, [{ de: lucia.id, deNome: "Lúcia", alvo: "ini_0", alvoNome: "Goblin 1" }]);
  assert.ok(textos(codigo).includes("Lúcia distrai Goblin 1: o próximo ataque de um aliado contra ele ganha +2."));
  r = await acaoTatica(codigo, lucia, "esquivar");
  assert.deepEqual([r.st, r.d.error], [409, "Você já fez sua ação neste turno."]);
  if (vezDe(lerCombate(codigo)) === lucia.id) assert.equal((await post("/api/encerrar-turno", { codigo }, lucia)).st, 200);
  assert.equal(vezDe(lerCombate(codigo)), mario.id);
  r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.ok(textos(codigo).includes("Com a ajuda de Lúcia, Mário ganha +2 no ataque."));
  assert.deepEqual(lerCombate(codigo).ajudas, []);
  for (const t of ["Lúcia distrai Goblin 1: o próximo ataque de um aliado contra ele ganha +2.", "Com a ajuda de Lúcia, Mário ganha +2 no ataque.", "Ajuda um aliado."]) assert.ok(EN.traduzir(t), t);
});

// ── Esquivar, disparada e desengajar ──

test("esquivar: CA +4 contra os ataques até a próxima vez, e depois a condição sai", async () => {
  const codigo = await mesaEmJogo([mario]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { ...forte, ataque: 30 })], posicoes: { [mario.id]: [4, 5], ini_0: [4, 4] } }));
  const r = await acaoTatica(codigo, mario, "esquivar");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(lerFicha(codigo, mario).status, [{ tipo: "esquivando", turnos: 1 }]);
  assert.ok(textos(codigo).includes("Mário entra em guarda e se esquiva: CA +4 até a próxima vez."));
  const mover = await post("/api/mover", { codigo, x: 3, y: 5 }, mario);           // segue colado no goblin: sem ataque de oportunidade
  assert.equal(mover.st, 200, "leva 28: dá para andar depois da ação");
  if (vezDe(lerCombate(codigo)) === mario.id) assert.equal((await post("/api/encerrar-turno", { codigo }, mario)).st, 200);
  const t = textos(codigo);
  const golpe = t.find((x) => /^Goblin 1 ataca Mário: /.test(x)) || "";
  assert.match(golpe, /\(esquivando \+4\)/, t.slice(-6).join(" | "));
  assert.match(EN.entradaEmIngles({ tipo: "roll", texto: golpe }).textoEn || EN.traduzir(golpe) || "", /\(dodging \+4\)/);
  assert.ok(t.includes("Mário não está mais esquivando."), t.slice(-6).join(" | "));
  assert.deepEqual((lerFicha(codigo, mario).status || []).filter((s) => s.tipo === "esquivando"), []);   // o golpe do inimigo forte pode deixar outra condição
  assert.ok(EN.traduzir("Mário entra em guarda e se esquiva: CA +4 até a próxima vez."));
});

test("disparada: o deslocamento dobra e dá para andar depois da ação; a vez passa quando ele acaba", async () => {
  const codigo = await mesaEmJogo([mario]);
  editarFicha(codigo, mario, (f) => { f.inventario = []; });     // sem item rápido: a vez acaba sozinha
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 13], ini_0: [9, 0] } }));
  const r = await acaoTatica(codigo, mario, "disparada");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.restante, 10, "anão: 5 casas, dobradas");
  let m = await post("/api/mover", { codigo, x: 4, y: 8 }, mario);
  assert.equal(m.st, 200, JSON.stringify(m.d));
  assert.equal(m.d.restante, 5);
  assert.equal(vezDe(lerCombate(codigo)), mario.id, "ainda tem deslocamento: a vez continua");
  m = await post("/api/mover", { codigo, x: 4, y: 3 }, mario);
  assert.equal(m.st, 200, JSON.stringify(m.d));
  assert.equal(m.d.restante, 0);
  const c = lerCombate(codigo);
  assert.ok(c.rodada > 1 || vezDe(c) !== mario.id, "sem deslocamento: a vez passa");
  assert.ok(textos(codigo).includes("Mário dispara: o deslocamento dobra neste turno (10 casas para andar)."));
});

test("desengajar: sair de perto do inimigo não provoca ataque de oportunidade (sem desengajar, provoca)", async () => {
  const sair = async (desengaja) => {
    const codigo = await mesaEmJogo([mario]);
    injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { ...forte, ataque: 30 })], posicoes: { [mario.id]: [4, 5], ini_0: [4, 4] } }));
    if (desengaja) assert.equal((await acaoTatica(codigo, mario, "desengajar")).st, 200);
    const antes = textos(codigo).length;
    const m = await post("/api/mover", { codigo, x: 4, y: 8 }, mario);
    assert.equal(m.st, 200, JSON.stringify(m.d));
    return textos(codigo).slice(antes);
  };
  assert.ok((await sair(false)).some((t) => /^Ataque de oportunidade!/.test(t)));
  assert.ok(!(await sair(true)).some((t) => /^Ataque de oportunidade!/.test(t)));
});

test("disparada e desengajar só com mapa; ação desconhecida é recusada", async () => {
  const codigo = await mesaEmJogo([mario]);
  const c = combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: {} });
  delete c.mapa; c.posicoes = {};
  injetar(codigo, c);
  assert.deepEqual((await acaoTatica(codigo, mario, "disparada")).d.error, "Esta ação só vale num combate com mapa.");
  assert.deepEqual((await acaoTatica(codigo, mario, "voar")).st, 400);
  assert.equal((await acaoTatica(codigo, mario, "esquivar")).st, 200, "esquivar vale sem mapa");
});

// ── Fogo amigo ──

test("fogo amigo: a explosão pega o aliado dentro dela, avisa antes e tira PV dele; quem conjura nunca é pego", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  virarMago(codigo, mario);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0, forte), gob(1, forte)], posicoes: { [mario.id]: [4, 13], [lucia.id]: [4, 6], ini_0: [4, 4], ini_1: [5, 5] } }));
  assert.equal((await estado(codigo, mario)).fogoAmigo, true, "ligado por padrão");
  const pvAntes = lerFicha(codigo, lucia).pv, antes = textos(codigo).length;
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", centro: { x: 4, y: 5 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.rolagem.area.aliados, [{ id: lucia.id, nome: "Lúcia" }]);
  assert.ok(textos(codigo).includes("Fogo amigo: Bola de Fogo pega também Lúcia, do grupo."));
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 10 }, mario), mario)).st, 200);
  const novos = textos(codigo).slice(antes);
  const linha = novos.find((t) => /fogo amigo/i.test(t) && /de dano/.test(t));
  assert.ok(linha, novos.join(" | "));
  assert.ok(EN.traduzir(linha), `sem inglês: ${linha}`);
  assert.ok(lerFicha(codigo, lucia).pv < pvAntes, "Lúcia perde PV");
  assert.ok(lerFicha(codigo, mario).pv > 0);
});

test("fogo amigo: desligado pelo dono, ou com o app antigo (tocando no inimigo), o aliado não é pego", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  virarMago(codigo, mario);
  const montar = () => injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 13], [lucia.id]: [4, 5], ini_0: [4, 4] } }));
  // app antigo: sem a casa escolhida, sem fogo amigo
  montar();
  let r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.area.aliados, undefined);
  // só o dono muda; desligado, a casa escolhida também poupa o grupo
  assert.deepEqual((await config(codigo, lucia, { fogoAmigo: false })).st, 403);
  assert.equal((await config(codigo, mario, { fogoAmigo: false })).st, 200);
  assert.equal((await estado(codigo, mario)).fogoAmigo, false);
  montar();
  r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Bola de Fogo", centro: { x: 4, y: 4 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.area.aliados, undefined);
});

test("resolverRolagem: o aliado salva com a Destreza dele e leva metade se passar", () => {
  const lu = { uid: "lu", nome: "Lúcia", pv: 20, atributos: { des: 14 } };
  const rol = { tipo: "ataque", rotulo: "Bola de Fogo vs Bruto", bonus: 5, cd: 13, dano: "10", alvo: "a",
    area: { forma: "explosao", tamanho: 2, cd: 13, alvos: [], todos: true, aliados: [{ id: "lu", nome: "Lúcia" }] } };
  const combate = { inimigos: [{ id: "a", nome: "Bruto", pv: 50, pvMax: 50, des: 0 }] };
  let r = R.resolverRolagem(rol, 10, combate, "Ana", { salvaguarda: () => 10, aliadoDaArea: (id) => (id === "lu" ? lu : null) });
  assert.deepEqual(r.aliados, [{ id: "lu", nome: "Lúcia", dano: 10, metade: false, caiu: false }]);   // 10 + 2 = 12 < força 15
  assert.equal(lu.pv, 10);
  assert.match(r.descricao, /Fogo amigo, aliados na área: Lúcia, 10 de dano\./);
  r = R.resolverRolagem(rol, 10, { inimigos: [{ id: "a", nome: "Bruto", pv: 50, pvMax: 50 }] }, "Ana", { salvaguarda: () => 13, aliadoDaArea: () => lu });
  assert.deepEqual([r.aliados[0].dano, r.aliados[0].metade, lu.pv], [5, true, 5]);              // 13 + 2 = 15: metade
});
