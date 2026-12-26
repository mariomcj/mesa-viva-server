/**
 * Leva 16: troca de arma pela proficiência da classe (SRD 5.1) e magias de teleporte que movem no mapa
 * (Passo Nebuloso como ação bônus, Porta Dimensional como ação). Servidor de verdade, banco temporário, Mestre falso.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-leva16-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");
const R = require("../regras");
const C = require("../catalogo");
const MP = require("../mapa");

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
const fichaBase = (nome) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 14, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }, { nome: "Golpe de escudo", bonus: 2, dano: "1d6+1" }] });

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
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;
const diario = async (codigo, j) => (await get(`/api/mesa/${codigo}/log`, j)).d;
const acao = (codigo, j, tipo, nome, alvo) => post("/api/acao-combate", { codigo, tipo, nome, alvo }, j);
const mover = (codigo, j, x, y, teleporte) => post("/api/mover", { codigo, x, y, ...(teleporte ? { teleporte: true } : {}) }, j);

let mario, lucia;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@leva16.br");
  lucia = await conta("Lúcia", "lucia@leva16.br");
});

// ── Regras: catálogo e proficiência ──

test("proficiência em armas por classe, como no SRD 5.1", () => {
  const nomes = (classe) => C.armasDaClasse(classe).map((a) => a.nome);
  assert.equal(nomes("Guerreiro").length, C.ARMAS.length, "Guerreiro: simples e marciais");
  assert.deepEqual(nomes("Mago").sort(), ["Adaga", "Besta leve", "Bordão", "Dardo", "Funda"]);
  assert.ok(nomes("Clérigo").includes("Maça") && !nomes("Clérigo").includes("Espada longa"), "Clérigo: só simples");
  const ladino = nomes("Ladino");
  for (const n of ["Rapieira", "Espada curta", "Espada longa", "Besta de mão", "Arco curto", "Adaga"]) assert.ok(ladino.includes(n), n);
  for (const n of ["Arco longo", "Machado grande", "Espada grande"]) assert.ok(!ladino.includes(n), n);
  // ataques das fichas que são armas (nome exato ou apelido); técnicas, magias e golpe de escudo não são
  assert.equal(C.armaDoAtaque("Cajado").nome, "Bordão");
  assert.equal(C.armaDoAtaque("martelo").nome, "Martelo leve");
  assert.equal(C.armaDoAtaque("Golpe de escudo"), null);
  assert.equal(C.armaDoAtaque("Centelha Arcana"), null);
});

test("ataque da arma: Força no corpo a corpo, Destreza à distância, o maior dos dois com acuidade", () => {
  const at = { for: 16, des: 12 }, prof = 2;
  assert.deepEqual(R.ataqueDaArma(C.armaDoCatalogo("Machado grande"), at, prof), { nome: "Machado grande", bonus: 5, dano: "1d12+3", alcance: "corpo" });
  assert.deepEqual(R.ataqueDaArma(C.armaDoCatalogo("Arco longo"), at, prof), { nome: "Arco longo", bonus: 3, dano: "1d8+1", alcance: "distancia" });
  assert.deepEqual(R.ataqueDaArma(C.armaDoCatalogo("Rapieira"), { for: 8, des: 18 }, 3), { nome: "Rapieira", bonus: 7, dano: "1d8+4", alcance: "corpo" });
  assert.deepEqual(R.ataqueDaArma(C.armaDoCatalogo("Adaga"), { for: 8, des: 10 }, 2), { nome: "Adaga", bonus: 2, dano: "1d4", alcance: "corpo" });
  assert.equal(R.ataqueDaArma(C.armaDoCatalogo("Clava"), { for: 6 }, 2).dano, "1d4-2");
});

const inventario = (...nomes) => nomes.map((nome) => ({ nome, qtd: 1, tipo: "equipamento" }));

test("trocarArma: só armas do inventário; troca no mesmo lugar, recusa sem proficiência, repetida e a terceira arma", () => {
  const f = R.normalizarFicha({ classe: "Mago", atributos: { for: 8, des: 14, int: 16 }, inventario: inventario("Espada longa", "Bordão", "Besta leve", "Adaga", "Dardo") }, "m");
  assert.deepEqual(R.armasEquipadas(f).map((e) => e.arma.nome), ["Bordão"], "o cajado padrão é um bordão; Centelha Arcana não é arma");
  assert.match(R.trocarArma(f, "Cajado", "Espada longa").erro, /falta a proficiência/);
  assert.equal(R.trocarArma(f, "Cajado", "Funda").erro, "Você não tem Funda no inventário.");
  assert.equal(R.trocarArma(f, "Cajado", "Bordão").erro, "Você já está com Bordão.");
  assert.equal(R.trocarArma(f, "Centelha Arcana", "Adaga").erro, "Esse ataque não é uma arma que dá para trocar.");
  assert.deepEqual(R.trocarArma(f, "Cajado", "Besta leve"), { ok: true, antes: "Cajado", depois: "Besta leve", guardadas: ["Cajado"] });
  assert.deepEqual(f.ataques.map((a) => a.nome), ["Besta leve", "Centelha Arcana"]);
  assert.ok(R.itemDaFicha(f, "Cajado"), "o cajado que saiu das mãos fica no inventário");
  assert.deepEqual(f.ataques[0], { nome: "Besta leve", bonus: 4, dano: "1d8+2", alcance: "distancia" });
  assert.deepEqual(R.trocarArma(f, "", "Adaga"), { ok: true, antes: null, depois: "Adaga", guardadas: [] });
  assert.deepEqual(f.ataques.map((a) => a.nome), ["Besta leve", "Adaga", "Centelha Arcana"]);
  // leva 29: a besta leve (duas mãos) ocupa as mãos à distância; a adaga, a mão principal do corpo a corpo
  assert.equal(R.trocarArma(f, "", "Dardo").erro, "Suas armas à distância já ocupam as duas mãos (Besta leve): escolha qual sai.");
  const o = R.opcoesDeArmas(R.normalizarFicha(f, "m"));
  assert.equal(o.podeEquiparNova, true, "a outra mão do corpo a corpo está livre");
  assert.deepEqual(o.maos, { corpo: { principal: "Adaga", outra: null, duasMaos: false }, distancia: { principal: "Besta leve", outra: null, duasMaos: true } });
  assert.deepEqual(o.equipadas, [{ nome: "Besta leve", arma: "Besta leve" }, { nome: "Adaga", arma: "Adaga" }]);
  assert.deepEqual(o.opcoes.filter((a) => a.equipada).map((a) => a.nome), ["Besta leve", "Adaga"]);
  assert.deepEqual(o.opcoes.map((a) => a.nome), ["Bordão", "Besta leve", "Adaga", "Dardo", "Cajado"], "só o que está no inventário");
  assert.deepEqual(o.semProficiencia.map((a) => a.nome), ["Espada longa"]);
});

// ── API: troca de arma ──

test("troca de arma fora de combate: lista do inventário, troca à vontade e registra no diário", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { inventario: inventario("Lança", "Arco longo", "Machado grande") } });
  let r = await get(`/api/mesa/${codigo}/armas`, mario);
  assert.equal(r.st, 200);
  assert.equal(r.d.classe, "Guerreiro");
  assert.deepEqual(r.d.equipadas, [{ nome: "Machado de batalha", arma: "Machado de batalha" }]);
  assert.equal(r.d.podeEquiparNova, true);
  const md = R.mod(lerFicha(codigo, mario).atributos.des);          // arco: Destreza (a ficha salva ajusta os atributos)
  assert.deepEqual(r.d.opcoes.find((a) => a.nome === "Arco longo"), { nome: "Arco longo", bonus: 2 + md, dano: `1d8${R.sinal(md)}`, alcance: "distancia", categoria: "marcial",
    props: ["pesada", "duasMaos"], equipada: false, base: "Arco longo", raridade: "comum", especial: "", qtd: 1, proficiente: true, noInventario: true,
    conjunto: "distancia", maos: 2 });
  assert.deepEqual(r.d.opcoes.map((a) => [a.nome, a.equipada]), [["Lança", false], ["Arco longo", false], ["Machado grande", false], ["Machado de batalha", true]]);

  r = await post("/api/trocar-arma", { codigo, de: "Machado de batalha", para: "Lança" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual([r.d.antes, r.d.depois], ["Machado de batalha", "Lança"]);
  const mf = R.mod(lerFicha(codigo, mario).atributos.for);
  assert.deepEqual(lerFicha(codigo, mario).ataques.map((a) => [a.nome, a.bonus, a.dano, a.alcance]),
    [["Lança", 2 + mf, `1d6${R.sinal(mf)}`, "corpo"], ["Golpe de escudo", 2, "1d6+1", "corpo"]]);
  r = await post("/api/trocar-arma", { codigo, para: "Arco longo" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(lerFicha(codigo, mario).ataques.map((a) => a.nome), ["Lança", "Arco longo", "Golpe de escudo"]);
  r = await post("/api/trocar-arma", { codigo, para: "Machado grande" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Suas armas corpo a corpo já ocupam as duas mãos (Lança): escolha qual sai."]);
  r = await post("/api/trocar-arma", { codigo, de: "Lança", para: "Machado grande" }, mario);
  assert.equal(r.st, 200);
  const d = await diario(codigo, mario);
  assert.ok(d.some((e) => e.tipo === "sys" && e.texto === "Mário troca Machado de batalha por Lança."));
  assert.ok(d.some((e) => e.tipo === "sys" && e.texto === "Mário empunha Arco longo."));
  assert.equal((await post("/api/trocar-arma", { codigo, para: "Espada mágica" }, mario)).d.error, "Essa arma não está no seu inventário.");
  assert.equal((await post("/api/trocar-arma", { codigo, de: "Arco longo", para: "Glaive" }, mario)).d.error, "Você não tem Glaive no inventário.");
});

test("Mago não pega arma marcial; Clérigo pega maça mas não espada longa", async () => {
  const codigo = await mesaEmJogo([mario, lucia], {
    "Mário": { classe: "Mago", ataques: [{ nome: "Cajado", bonus: 1, dano: "1d4" }], inventario: inventario("Espada longa", "Adaga") },
    "Lúcia": { classe: "Clérigo", ataques: [{ nome: "Martelo", bonus: 2, dano: "1d6+1" }], inventario: inventario("Espada longa", "Maça") } });
  let r = await post("/api/trocar-arma", { codigo, de: "Cajado", para: "Espada longa" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Espada longa não serve para a sua classe: falta a proficiência com essa arma."]);
  assert.equal((await post("/api/trocar-arma", { codigo, de: "Cajado", para: "Adaga" }, mario)).st, 200);
  assert.equal((await post("/api/trocar-arma", { codigo, de: "Martelo", para: "Espada longa" }, lucia)).st, 409);
  assert.equal((await post("/api/trocar-arma", { codigo, de: "Martelo", para: "Maça" }, lucia)).st, 200);
  assert.equal(lerFicha(codigo, lucia).ataques[0].nome, "Maça");
});

test("troca de arma em combate: só na sua vez, uma vez por turno, sem gastar a ação", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: inventario("Arco longo") }, "Lúcia": { inventario: inventario("Arco longo") } });
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 2] } }));
  let r = await post("/api/trocar-arma", { codigo, de: "Machado de batalha", para: "Arco longo" }, lucia);
  assert.deepEqual([r.st, /vez/i.test(r.d.error)], [409, true], JSON.stringify(r.d));
  r = await post("/api/trocar-arma", { codigo, de: "Machado de batalha", para: "Arco longo" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const t = (await estado(codigo, mario)).combate.turno;
  assert.deepEqual([t.armaTrocada, t.acaoUsada], [true, false]);
  r = await post("/api/trocar-arma", { codigo, de: "Arco longo", para: "Machado de batalha" }, mario);
  assert.deepEqual([r.st, r.d.error], [409, "Você já trocou de arma neste turno."]);
  // a arma nova já ataca, à distância, neste mesmo turno
  r = await acao(codigo, mario, "ataque", "Arco longo", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const md = R.mod(lerFicha(codigo, mario).atributos.des);
  assert.deepEqual([r.d.rolagem.bonus, r.d.rolagem.dano, lerFicha(codigo, mario).ataques[0].alcance], [2 + md, `1d8${R.sinal(md)}`, "distancia"]);
});

// ── Teleporte ──

const maga = (magias, extra = {}) => ({ classe: "Mago", raca: "Elfo", atributos: { for: 8, des: 14, con: 12, int: 16, sab: 12, car: 10 },
  ataques: [{ nome: "Cajado", bonus: 1, dano: "1d4" }], magias: magias.map((nome) => ({ nome })), ...extra });

test("Passo Nebuloso: ação bônus que abre o teleporte de até 6 casas à vista; depois ainda move e ataca", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": maga(["Passo Nebuloso", "Raio de Gelo", "Mísseis Mágicos"]) });
  // muro de pedra em x=6 (de y=0 a y=13)
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 9] },
    terreno: [{ tipo: "obstaculo", x: 6, y: 0, l: 1, a: 14, nome: "Muro" }] }));
  assert.deepEqual(lerFicha(codigo, mario).magias[0].teleporte, { casas: 6, visao: true, bonus: true });
  assert.equal((await mover(codigo, mario, 4, 8, true)).d.error, "Você não tem um teleporte para usar agora.");

  let r = await acao(codigo, mario, "magia", "Passo Nebuloso");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.teleporte, { casas: 6, visao: true });
  assert.equal(lerFicha(codigo, mario).mana, 7 - 3);
  let t = (await estado(codigo, mario)).combate.turno;
  assert.deepEqual([t.acaoUsada, t.bonusUsada, t.teleporte], [false, true, { casas: 6, visao: true }]);

  assert.equal((await mover(codigo, mario, 4, 5, true)).d.error, "Longe demais: o teleporte alcança até 6 casas.");
  assert.equal((await mover(codigo, mario, 4, 9, true)).d.error, "Essa casa está ocupada.");
  assert.equal((await mover(codigo, mario, 6, 10, true)).d.error, "Não dá para reaparecer ali.");
  assert.equal((await mover(codigo, mario, 8, 12, true)).d.error, "Você precisa enxergar a casa de destino.");
  assert.equal((await acao(codigo, mario, "magia", "Passo Nebuloso")).d.error, "Você já usou sua ação bônus neste turno.");
  r = await mover(codigo, mario, 2, 7, true);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual([r.d.posicao, r.d.restante, r.d.teleporte], [{ x: 2, y: 7 }, 6, true], "as 6 casas de deslocamento ficam intactas");
  let c = lerCombate(codigo);
  assert.deepEqual(c.posicoes[mario.id], { x: 2, y: 7 });
  assert.equal(c.turno.teleporte, undefined);
  assert.equal((await mover(codigo, mario, 2, 6, true)).d.error, "Você não tem um teleporte para usar agora.");
  assert.ok((await diario(codigo, mario)).some((e) => e.tipo === "sys" && e.texto === "Mário reaparece em C8."));
  // leva 21: a conjuração e a chegada levam o desenho do teleporte para o app
  const dia = await diario(codigo, mario);
  assert.deepEqual(dia.find((e) => e.tipo === "acao" && /Passo Nebuloso/.test(e.texto))?.dados?.efeito,
    { tipo: "teleporte", de: "Mário", para: "Mário", nome: "Passo Nebuloso" });
  assert.deepEqual(dia.find((e) => e.tipo === "sys" && /reaparece/.test(e.texto))?.dados?.efeito, { tipo: "teleporte", de: "Mário", para: "Mário", chegada: true });
  // ainda tem o deslocamento normal e a ação, mas só um truque (regra da magia de ação bônus)
  assert.equal((await mover(codigo, mario, 3, 8)).st, 200);
  assert.equal((await acao(codigo, mario, "magia", "Mísseis Mágicos", "ini_0")).d.error, "Depois de uma magia de ação bônus, só um truque como ação neste turno.");
  r = await acao(codigo, mario, "magia", "Raio de Gelo", "ini_0");
  assert.equal(r.st, 200, JSON.stringify(r.d));
});

test("Porta Dimensional: gasta a ação, o turno espera o teleporte (qualquer casa livre, sem visão); dá para andar; parado, o turno passa", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": maga(["Porta Dimensional"], { inventario: [] }) });
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 2] },
    terreno: [{ tipo: "obstaculo", x: 0, y: 6, l: 10, a: 1, nome: "Muralha" }] }));
  let r = await acao(codigo, mario, "magia", "Porta Dimensional");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  let c = lerCombate(codigo);
  assert.equal(c.rodada, 1, "sem item rápido, mas com teleporte pendente: o turno não acaba");
  assert.deepEqual([c.turno.acaoUsada, c.turno.teleporte], [true, { casas: 99, visao: false }]);
  assert.equal((await mover(codigo, mario, 4, 11)).st, 200, "leva 28: depois da ação ainda dá para andar");
  r = await mover(codigo, mario, 8, 1, true);                       // do outro lado da muralha
  assert.equal(r.st, 200, JSON.stringify(r.d));
  c = lerCombate(codigo);
  assert.equal(c.rodada, 1, "teleporte feito, mas ainda sobra andar: o turno espera o Encerrar");
  assert.deepEqual(c.posicoes[mario.id], { x: 8, y: 1 });
  assert.equal(await require("../server").encerrarTurnosParados(Date.now() + 10 * 60_000), 1);
  assert.equal(lerCombate(codigo).rodada, 2, "parado depois da ação: o turno passa sozinho");
});

test("teleporte sem mapa: só a narração (nada fica pendente)", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": maga(["Passo Nebuloso"]) });
  const c = combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: {} });
  delete c.mapa; delete c.posicoes;
  injetar(codigo, c);
  const r = await acao(codigo, mario, "magia", "Passo Nebuloso");
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.teleporte, undefined);
  assert.equal(lerCombate(codigo).turno.teleporte, undefined);
});

test("planejarTeleporte valida a casa sem olhar o caminho", () => {
  const mapa = { colunas: 6, linhas: 6, terreno: [{ tipo: "obstaculo", x: 2, y: 0, l: 1, a: 6 }, { tipo: "abismo", x: 4, y: 4, l: 1, a: 1 }] };
  const ocup = [{ id: "a", x: 0, y: 0, lado: "pj" }, { id: "ini_0", x: 1, y: 1, lado: "ini" }];
  const tp = (destino, t) => MP.planejarTeleporte(mapa, ocup, "a", { x: 0, y: 0 }, destino, t);
  assert.deepEqual(tp({ x: 3, y: 3 }, { casas: 6, visao: false }), { ok: true }, "atravessa a parede sem precisar de caminho");
  assert.equal(tp({ x: 3, y: 3 }, { casas: 6, visao: true }).motivo, "sem-visao");
  assert.equal(tp({ x: 4, y: 4 }, { casas: 6 }).motivo, "bloqueada");
  assert.equal(tp({ x: 1, y: 1 }, { casas: 6 }).motivo, "ocupada");
  assert.equal(tp({ x: 0, y: 0 }, { casas: 6 }).motivo, "mesma");
  assert.equal(tp({ x: 5, y: 5 }, { casas: 4 }).motivo, "longe");
  assert.equal(tp({ x: 9, y: 0 }, { casas: 99 }).motivo, "fora");
});
