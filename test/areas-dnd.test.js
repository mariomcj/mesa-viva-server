/**
 * Áreas como no D&D (0.2.30): o cone não estica e abre 53°; a salvaguarda é a da magia (Constituição, Sabedoria);
 * o Sono e o sopro do Draconato miram uma casa do mapa.
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-areas-"));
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
  mario = await conta("Mário", "mario@areas.br");
  lucia = await conta("Lúcia", "lucia@areas.br");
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

const EF = require("../efeitos");
const casasDoCone = (n, de, p, col = 41, lin = 41) => AR.casasDaArea({ forma: "cone", tamanho: n }, de, p, fnsMapa(col, lin), col, lin);

test("cone: 1, 3 e 3 casas por fileira; tocar longe só dá a direção", () => {
  const de = { x: 20, y: 20 }, perto = casasDoCone(3, de, { x: 20, y: 19 });
  assert.deepEqual([1, 2, 3].map((d) => perto.filter((k) => k.y === 20 - d).length), [1, 3, 3]);
  assert.deepEqual(casasDoCone(3, de, { x: 20, y: 5 }), perto, "tocar a 15 casas não estica");
  assert.equal(casasDoCone(3, de, { x: 21, y: 19 }).length, 9, "na diagonal");
  assert.equal(casasDoCone(8, de, { x: 20, y: 19 }).length, 40, "Cone de Frio");
  const longe = AR.planejarArea({ forma: "cone", tamanho: 3 }, "corpo", { x: 4, y: 12 }, { x: 4, y: 1 }, null, [ini("a", 4, 1)], fnsMapa());
  assert.deepEqual(longe, { erro: "A área não pega nenhum inimigo: escolha outro ponto." });
});

test("salvaguarda: Destreza é a do inimigo; Constituição e Sabedoria saem do ataque, com +2 no chefe", () => {
  assert.deepEqual(["des", "con", "sab"].map((a) => R.bonusSalvaInimigo({ des: 1, ataque: 6, pvMax: 20 }, a)), [1, 3, 3]);
  assert.equal(R.bonusSalvaInimigo({ des: 1, ataque: 6, pvMax: 60 }, "con"), 5);
  assert.equal(EF.bonusSalvaInimigo({ des: 1, ataque: 6, pvMax: 60 }), 5, "o sopro e a Contramágica seguem iguais");
  const salvas = Object.fromEntries(Object.entries(C.AREAS).filter(([, a]) => a.magia).map(([n, a]) => [n, a.salva]));
  assert.deepEqual([salvas["Cone de Frio"], salvas["Espíritos Guardiões"], salvas["Bola de Fogo"]], ["con", "sab", "des"]);

  // des alta não ajuda contra o Cone de Frio; e o aliado usa a própria Constituição
  const rola = (salva) => {
    const c = { inimigos: [gob(0, { ...forte, des: 9, ataque: 2 })] }, lu = { uid: "lu", nome: "Lúcia", pv: 90, atributos: { des: 10, con: 18 } };
    const r = R.resolverRolagem({ tipo: "ataque", rotulo: "x", bonus: 0, cd: 13, dano: "4", alvo: "ini_0", area: { todos: true, salva, alvos: [], aliados: [{ id: "lu" }] } }, 10, c, "M",
      { salvaguarda: () => 9, aliadoDaArea: () => lu });
    return [r.principal.metade, r.aliados[0].metade, /salvaguarda de (\S+) contra/.exec(r.descricao)[1]];
  };
  assert.deepEqual(rola("des"), [true, false, "Destreza"]);
  assert.deepEqual(rola("con"), [false, true, "Constituição"]);
  assert.deepEqual(rola(undefined), [true, false, "Destreza"], "rolagem que já estava pendente");
});

test("Cone de Frio pela rota: diz Constituição, e tocar longe demais não gasta a mana nem a ação", async () => {
  const codigo = await mesaEmJogo([mario]);
  const FRIO = C.magiaParaFicha(C.magiaDoCatalogo("Cone de Frio"), 9);
  virarMago(codigo, mario, [FRIO]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 13], ini_0: [4, 3] } }));
  const mana = lerFicha(codigo, mario).mana;
  const longe = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Cone de Frio", centro: { x: 4, y: 3 } }, mario);
  assert.deepEqual([longe.st, longe.d.error, lerFicha(codigo, mario).mana], [409, "A área não pega nenhum inimigo: escolha outro ponto.", mana]);
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, forte)], posicoes: { [mario.id]: [4, 13], ini_0: [4, 5] } }));
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Cone de Frio", centro: { x: 4, y: 3 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.area.salva, "con");
  const aviso = textos(codigo).find((t) => t.includes("salvaguarda de Constituição"));
  assert.ok(aviso);
  assert.match(EN.traduzir(aviso), /Constitution saving throw/);
});

test("Sono numa casa: pega quem a névoa alcança, sem passar do muro; casa ruim não gasta a mana; sem casa, segue no inimigo", async () => {
  const codigo = await mesaEmJogo([mario]);
  const SONO = C.magiaParaFicha(C.magiaDoCatalogo("Sono"), 5);
  virarMago(codigo, mario, [SONO]);
  const fraco = { pv: 1, pvMax: 30 };
  const c = combateFixo({ pjs: [mario], inimigos: [gob(0, fraco), gob(1, fraco), gob(2, fraco)], posicoes: { [mario.id]: [4, 12], ini_0: [3, 5], ini_1: [5, 5], ini_2: [9, 5] } });
  injetar(codigo, c);
  const mana = lerFicha(codigo, mario).mana;
  const vazio = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Sono", centro: { x: 1, y: 11 } }, mario);
  assert.deepEqual([vazio.st, lerFicha(codigo, mario).mana], [409, mana]);
  const e = await estado(codigo, mario);
  assert.equal(e.areas.Sono, undefined, "o app antigo continua mirando um inimigo");
  assert.deepEqual([e.areasUteis.Sono.forma, e.areasUteis.Sono.tamanho, e.areasUteis.Sono.grupo], ["explosao", 2, false]);
  const r = await post("/api/acao-combate", { codigo, tipo: "magia", nome: "Sono", centro: { x: 4, y: 5 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.ok(textos(codigo).includes("Conjura Sono na casa E6."), textos(codigo).join(" | "));
  assert.ok(textos(codigo).some((t) => /^Goblin [12] e Goblin [12] caem no sono\.$/.test(t)), textos(codigo).join(" | "));

  // o mesmo muro da prévia: centro em (4,5), muro em (5,5), quem está em (6,5) escapa
  const muro = combateFixo({ pjs: [mario], inimigos: [gob(0, fraco), gob(1, fraco)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 5], ini_1: [6, 5] } });
  muro.mapa.terreno = [{ tipo: "obstaculo", x: 5, y: 5, l: 1, a: 1, nome: "muro" }];
  for (const [centro, alvo] of [[{ x: 4, y: 5 }, ""], [null, "ini_0"]]) {
    const ctx = { mesa: { combate: structuredClone(muro), mundo: {} }, fichas: { [mario.id]: lerFicha(codigo, mario) } };
    EF.planejarUtilidade(ctx, ctx.fichas[mario.id], C.magiaDoCatalogo("Sono"), alvo, { centro }).aplicar();
    assert.deepEqual(ctx.mesa.combate.inimigos.map((i) => (i.status || []).length), [1, 0], centro ? "na casa" : "no inimigo");
  }
});

test("sopro do Draconato: a casa dá a direção; sem ninguém no cone não gasta o uso; o app recebe a área", async () => {
  const codigo = await mesaEmJogo([mario]);
  editarFicha(codigo, mario, (f) => { f.raca = "Draconato"; f.linhagem = "gelo"; });
  const comb = () => combateFixo({ pjs: [mario], inimigos: [gob(0, forte), gob(1, forte), gob(2, forte)], posicoes: { [mario.id]: [4, 8], ini_0: [4, 6], ini_1: [5, 5], ini_2: [4, 10] } });
  injetar(codigo, comb());
  assert.deepEqual((await estado(codigo, mario)).acoesRaciais.Draconato.area, { forma: "cone", tamanho: 3, corte: AR.CORTE_CONE, alcance: "corpo", magia: true, salva: "des", grupo: false });
  const nada = await post("/api/acao-racial", { codigo, tipo: "sopro", centro: { x: 0, y: 8 } }, mario);
  assert.deepEqual([nada.st, lerCombate(codigo).racial?.[mario.id]?.sopro || false], [409, false]);
  const r = await post("/api/acao-racial", { codigo, tipo: "sopro", centro: { x: 4, y: 2 } }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const d = db.prepare("SELECT dados FROM log WHERE codigo = ? AND tipo = 'roll' ORDER BY id").all(codigo).map((l) => JSON.parse(l.dados || "{}")).find((x) => x.zona);
  assert.deepEqual([d.area.map((a) => a.id), d.zona.casas.length], [["ini_0", "ini_1"], 7]);
});
