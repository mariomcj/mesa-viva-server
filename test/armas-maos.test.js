/**
 * Leva 29: armas nas mãos como no BG3 — dois conjuntos (corpo a corpo e à distância), cada um com a mão principal e
 * a outra mão; a arma de duas mãos ocupa o conjunto todo. A outra mão golpeia (ação bônus) com qualquer arma de uma
 * mão, de corpo a corpo ou à distância. Unidades puras e o servidor de verdade (banco temporário, Mestre falso).
 */
"use strict";
const { comVideo } = require("./video-dado-teste");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-maos-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");
const R = require("../regras");
const MP = require("../mapa");
const AX = require("../ataque-extra");
const C = require("../catalogo");
const EN = require("../ingles");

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

async function mesaEmJogo(jogadores, extras = {}) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, dono);
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, j);
  for (const j of jogadores) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
    if (extras[j.nome]) editarFicha(d.codigo, j, (f) => { Object.assign(f, extras[j.nome]); if (!("mana" in extras[j.nome])) delete f.mana; });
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
const gob = (i, extra = {}) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 7, pvMax: 7, ca: 13, ataque: 4, dano: "1", des: 2, alcance: "corpo", ...extra });
function combateFixo({ pjs, inimigos, posicoes, terreno = [] }) {
  return {
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "fixo",
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos,
    mapa: { colunas: 10, linhas: 14, descricao: "Campo de teste", terreno, imagem: "" },
    posicoes: Object.fromEntries(Object.entries(posicoes).map(([id, [x, y]]) => [id, { x, y }])), deslocamento: {},
  };
}
const injetar = (codigo, c) => db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(c), codigo);
const lerCombate = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");
const lerRolagem = (codigo) => JSON.parse(db.prepare("SELECT rolagem FROM mesas WHERE codigo = ?").get(codigo).rolagem || "null");
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;
const textos = (codigo) => db.prepare("SELECT texto FROM log WHERE codigo = ? ORDER BY id").all(codigo).map((r) => r.texto);
const tatica = (codigo, j, tipo, alvo) => post("/api/acao-tatica", { codigo, tipo, ...(alvo ? { alvo } : {}) }, j);
const atacar = (codigo, j, nome, alvo) => post("/api/acao-combate", { codigo, tipo: "ataque", nome, alvo }, j);
const rolar = async (codigo, j, valor) => post("/api/rolar", await comVideo(server, { codigo, valor }, j), j);

let mario, lucia;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@maos.br");
  lucia = await conta("Lúcia", "lucia@maos.br");
});

// ── Unidades ──

const inv = (...nomes) => nomes.map((nome) => ({ nome, qtd: 1, tipo: "equipamento" }));
const guerreiro = (ataques, inventario = ataques) => R.normalizarFicha({ nome: "Gil", classe: "Guerreiro", atributos: { for: 16, des: 14 },
  inventario: inv(...inventario), ataques: ataques.map((nome) => ({ nome })) }, "g");
const nomes = (f) => R.armasEquipadas(f).map((e) => e.ataque.nome);

// ── Unidades ──

test("mãos: cada conjunto tem a mão principal e a outra; a arma de duas mãos ocupa as duas", () => {
  const f = guerreiro(["Espada longa", "Arco longo", "Adaga"]);
  assert.deepEqual(f.maos, {
    corpo: { principal: "Espada longa", outra: "Adaga", duasMaos: false },
    distancia: { principal: "Arco longo", outra: null, duasMaos: true },
  });
  assert.deepEqual([R.conjuntoDaArma(C.armaDoCatalogo("Dardo")), R.maosDaArma(C.armaDoCatalogo("Arco curto")), R.maosDaArma(C.armaDoCatalogo("Espada longa"))],
    ["distancia", 2, 1], "versátil conta como uma mão");
  assert.equal(R.normalizarFicha({ nome: "Iris", classe: "Mago", ataques: [{ nome: "Centelha Arcana" }] }, "i").maos, undefined, "sem arma, sem mãos");
  const o = R.opcoesDeArmas(f);
  assert.deepEqual(o.maos, f.maos);
  assert.equal(o.podeEquiparNova, false, "as quatro mãos estão ocupadas");
  assert.deepEqual(o.opcoes.map((a) => [a.nome, a.conjunto, a.maos]), [["Espada longa", "corpo", 1], ["Arco longo", "distancia", 2], ["Adaga", "corpo", 1]]);
});

test("ficha antiga com armas que não cabem: a que sobra vai para o inventário", () => {
  const f = guerreiro(["Espada grande", "Machadinha", "Arco longo"], ["Espada grande", "Arco longo"]);
  assert.deepEqual(nomes(f), ["Espada grande", "Arco longo"]);
  assert.ok(R.itemDaFicha(f, "Machadinha"), "a machadinha (que não estava no inventário) foi guardada");
  assert.deepEqual(f.maos.corpo, { principal: "Espada grande", outra: null, duasMaos: true });
  // e normalizar de novo não muda nada
  assert.deepEqual(nomes(R.normalizarFicha(f, "g")), ["Espada grande", "Arco longo"]);
});

test("trocarArma com a mão: principal, outra, duas mãos tira as duas, e a de uma mão no lugar da de duas", () => {
  let f = guerreiro(["Espada longa"], ["Espada longa", "Adaga", "Espada curta", "Espada grande", "Machado de batalha"]);
  assert.deepEqual(R.trocarArma(f, null, "Adaga", "outra"), { ok: true, antes: null, depois: "Adaga", guardadas: [] });
  f = R.normalizarFicha(f, "g");
  assert.deepEqual([f.maos.corpo.principal, f.maos.corpo.outra], ["Espada longa", "Adaga"]);
  assert.deepEqual(R.trocarArma(f, null, "Espada curta", "principal"), { ok: true, antes: "Espada longa", depois: "Espada curta", guardadas: ["Espada longa"] });
  f = R.normalizarFicha(f, "g");
  assert.deepEqual([f.maos.corpo.principal, f.maos.corpo.outra], ["Espada curta", "Adaga"]);
  assert.deepEqual(R.trocarArma(f, null, "Espada grande", "principal").guardadas, ["Adaga", "Espada curta"], "duas mãos: as duas saem");
  f = R.normalizarFicha(f, "g");
  assert.deepEqual(f.maos.corpo, { principal: "Espada grande", outra: null, duasMaos: true });
  assert.deepEqual(R.trocarArma(f, null, "Machado de batalha", "outra").guardadas, ["Espada grande"]);
  f = R.normalizarFicha(f, "g");
  assert.deepEqual(f.maos.corpo, { principal: "Machado de batalha", outra: null, duasMaos: false }, "sozinha, vira a mão principal");
  for (const n of ["Espada longa", "Adaga", "Espada curta", "Espada grande"]) assert.ok(R.itemDaFicha(f, n), `${n} segue no inventário`);
  assert.equal(R.trocarArma(f, null, "Adaga", "pé").erro, "Escolha a mão: principal ou outra.");
  // arma à distância não mexe no corpo a corpo
  f = guerreiro(["Espada longa", "Adaga"], ["Espada longa", "Adaga", "Arco longo"]);
  assert.equal(R.trocarArma(f, null, "Arco longo", "principal").ok, true);
  assert.deepEqual(nomes(R.normalizarFicha(f, "g")), ["Espada longa", "Adaga", "Arco longo"]);
});

test("trocarArma do app antigo (sem mão): `de` sai e a nova entra; sem lugar e sem `de`, recusa sem mudar nada", () => {
  const f = guerreiro(["Espada curta", "Adaga"], ["Espada curta", "Adaga", "Espada grande", "Maça"]);
  const antes = JSON.stringify(f);
  assert.equal(R.trocarArma(f, "", "Maça").erro, "Suas armas corpo a corpo já ocupam as duas mãos (Espada curta e Adaga): escolha qual sai.");
  assert.equal(JSON.stringify(f), antes, "nada mudou");
  assert.deepEqual(R.trocarArma(f, "Adaga", "Espada grande").guardadas, ["Adaga", "Espada curta"], "a de duas mãos abre o conjunto todo");
  assert.deepEqual(nomes(f), ["Espada grande"]);
});

test("guardarArma: volta para o inventário; o único ataque fica", () => {
  const f = guerreiro(["Espada longa", "Adaga"]);
  assert.deepEqual(R.guardarArma(f, "Adaga"), { ok: true, guardada: "Adaga" });
  assert.deepEqual(nomes(f), ["Espada longa"]);
  assert.ok(R.itemDaFicha(f, "Adaga"));
  assert.equal(R.guardarArma(f, "Adaga").erro, "Essa arma não está nas suas mãos.");
  assert.equal(R.guardarArma(f, "Espada longa").erro, "Espada longa é o seu único ataque: pegue outra arma antes de guardar.");
});

test("outra mão: qualquer arma de uma mão do mesmo conjunto, também à distância; duas mãos ou conjuntos diferentes, não", () => {
  assert.equal(AX.segundaArma(guerreiro(["Espada longa", "Adaga"]), "Espada longa").nome, "Adaga", "não precisa ser leve");
  assert.equal(AX.segundaArma(guerreiro(["Espada longa", "Adaga"]), "Adaga").nome, "Espada longa");
  assert.equal(AX.segundaArma(guerreiro(["Besta de mão", "Pistola"]), "Besta de mão").nome, "Pistola", "à distância também");
  assert.equal(AX.segundaArma(guerreiro(["Espada longa", "Besta de mão"]), "Espada longa"), null, "uma em cada conjunto");
  assert.equal(AX.segundaArma(guerreiro(["Espada grande", "Pistola"]), "Espada grande"), null);
  assert.equal(AX.segundaArma(guerreiro(["Espada longa", "Arco longo", "Adaga"]), "Arco longo"), null);
  assert.equal(AX.segundaArma(guerreiro(["Besta de mão", "Pistola"]), "Pistola").nome, "Besta de mão");
});

// ── Servidor ──

test("API: trocar com a mão, guardar, o diário e as mãos na resposta", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { inventario: inv("Machado de batalha", "Adaga", "Espada grande") } });
  let r = await post("/api/trocar-arma", { codigo, para: "Adaga", mao: "outra" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.maos.corpo, { principal: "Machado de batalha", outra: "Adaga", duasMaos: false });
  r = await get(`/api/mesa/${codigo}/armas`, mario);
  assert.deepEqual(r.d.maos.corpo, { principal: "Machado de batalha", outra: "Adaga", duasMaos: false });
  assert.deepEqual(lerFicha(codigo, mario).maos.corpo, { principal: "Machado de batalha", outra: "Adaga", duasMaos: false });
  r = await post("/api/trocar-arma", { codigo, para: "Espada grande", mao: "principal" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.guardadas, ["Adaga", "Machado de batalha"]);
  assert.ok(textos(codigo).includes("Mário guarda Adaga e Machado de batalha e empunha Espada grande."));
  assert.ok(EN.traduzir("Mário guarda Adaga e Machado de batalha e empunha Espada grande."));
  // a de uma mão na outra mão, com a de duas mãos em uso: a de duas sai e a nova fica sozinha (mão principal)
  r = await post("/api/trocar-arma", { codigo, para: "Adaga", mao: "outra" }, mario);
  assert.deepEqual([r.st, r.d.guardadas, r.d.maos.corpo.principal], [200, ["Espada grande"], "Adaga"]);
  assert.equal((await post("/api/guardar-arma", { codigo, nome: "Adaga" }, mario)).d.error, "Adaga é o seu único ataque: pegue outra arma antes de guardar.");
  r = await post("/api/trocar-arma", { codigo, para: "Machado de batalha", mao: "outra" }, mario);
  assert.deepEqual(r.d.maos.corpo, { principal: "Adaga", outra: "Machado de batalha", duasMaos: false });
  r = await post("/api/guardar-arma", { codigo, nome: "Adaga" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.maos.corpo, { principal: "Machado de batalha", outra: null, duasMaos: false });
  assert.ok(textos(codigo).includes("Mário guarda Adaga."));
  assert.ok(EN.traduzir("Mário guarda Adaga."));
  assert.equal((await post("/api/guardar-arma", { codigo, nome: "Adaga" }, mario)).d.error, "Essa arma não está nas suas mãos.");
});

test("API: guardar em combate conta como a troca do turno", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { inventario: inv("Machado de batalha", "Adaga"), ataques: [{ nome: "Machado de batalha" }, { nome: "Adaga" }] } });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 6], ini_0: [4, 2] } }));
  assert.equal((await post("/api/guardar-arma", { codigo, nome: "Adaga" }, mario)).st, 200);
  const r = await post("/api/trocar-arma", { codigo, para: "Adaga", mao: "outra" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Você já trocou de arma neste turno."]);
});

test("API: a outra mão à distância golpeia sem inimigo colado (besta de mão e pistola)", async () => {
  const duas = { inventario: inv("Besta de mão", "Pistola"), ataques: [{ nome: "Besta de mão" }, { nome: "Pistola" }] };
  const codigo = await mesaEmJogo([mario], { "Mário": duas });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0, { pv: 99, pvMax: 99 })], posicoes: { [mario.id]: [4, 9], ini_0: [4, 4] } }));
  let r = await atacar(codigo, mario, "Besta de mão", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  await rolar(codigo, mario, 2);
  r = await post("/api/ataque-bonus", { codigo, alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.segundaArma, true);
  assert.ok(textos(codigo).includes("Golpeia Goblin 1 com Pistola na outra mão."));
});
