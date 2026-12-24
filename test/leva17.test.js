/**
 * Leva 17: a troca de arma usa só as armas do inventário; armas especiais com raridade e bônus no saque da vitória;
 * entregar e trocar armas entre jogadores fora de combate. Servidor de verdade, banco temporário, Mestre falso.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-leva17-"));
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
const NV = require("../novidades");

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
function combateFixo({ pjs, inimigos, posicoes }) {
  return {
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "fixo",
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos,
    mapa: { colunas: 10, linhas: 14, descricao: "Campo de teste", terreno: [], imagem: "" },
    posicoes: Object.fromEntries(Object.entries(posicoes).map(([id, [x, y]]) => [id, { x, y }])), deslocamento: {},
  };
}
const injetar = (codigo, c) => db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(c), codigo);
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;
const diario = async (codigo, j) => (await get(`/api/mesa/${codigo}/log`, j)).d;

const comum = (...nomes) => nomes.map((nome) => ({ nome, qtd: 1, tipo: "equipamento" }));
const FLAMEJANTE = { nome: "Espada longa de fogo +2", qtd: 1, tipo: "equipamento", raridade: "epico", descricao: "Arde.", arma: { base: "Espada longa", bonus: 2, extra: "1d6", elemento: "fogo" } };
const LENDARIA = { nome: "Arco longo de luz +3", qtd: 1, tipo: "equipamento", raridade: "lendario", arma: { base: "Arco longo", bonus: 3, extra: "1d8", elemento: "luz", critMin: 19 } };

let mario, lucia, beto;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@leva17.br");
  lucia = await conta("Lúcia", "lucia@leva17.br");
  beto = await conta("Beto", "beto@leva17.br");
});

// ── Regras ──

test("item de arma especial: só o servidor cria; campo validado e só em equipamento", () => {
  assert.deepEqual(R.normalizarItem(FLAMEJANTE).arma, { base: "Espada longa", bonus: 2, extra: "1d6", elemento: "fogo" });
  assert.deepEqual(R.normalizarItem(LENDARIA).arma.critMin, 19);
  assert.equal(R.normalizarItem({ ...FLAMEJANTE, tipo: "outro" }).arma, undefined);
  assert.equal(R.normalizarItem({ ...FLAMEJANTE, arma: { base: "Espada de luz", bonus: 3 } }).arma, undefined, "arma fora do catálogo");
  assert.deepEqual(R.armaEspecialValida({ base: "adaga", bonus: 9, extra: "4d12", elemento: "plasma", critMin: 2 }), { base: "Adaga", bonus: 3 });
  // armas do inventário: especiais pelo campo, comuns pelo nome (com apelido); poção não é arma
  assert.equal(R.armaDoItem(R.normalizarItem(FLAMEJANTE)).arma.nome, "Espada longa");
  assert.equal(R.armaDoItem({ nome: "Cajado", qtd: 1, tipo: "equipamento" }).arma.nome, "Bordão");
  assert.equal(R.armaDoItem({ nome: "Corda", qtd: 1, tipo: "equipamento" }), null);
  assert.equal(R.armaDoItem({ nome: "Adaga", qtd: 1, tipo: "pocao" }), null);
});

test("ataque da arma especial: bônus no acerto e no dano, dado do elemento; texto do bônus", () => {
  const at = { for: 16, des: 12 };
  assert.deepEqual(R.ataqueDaArma({ nome: "Espada longa", dano: "1d8", alcance: "corpo", props: ["versatil"] }, at, 2, R.normalizarItem(FLAMEJANTE)),
    { nome: "Espada longa de fogo +2", bonus: 7, dano: "1d8+5+1d6", alcance: "corpo" });
  assert.equal(R.textoDaArmaEspecial(LENDARIA.arma), "+3 no acerto e no dano · +1d8 de luz · crítico com 19 ou 20");
  assert.equal(R.textoDaArmaEspecial(LENDARIA.arma, "en"), "+3 to hit and damage · +1d8 radiant damage · critical on 19 or 20");
  assert.equal(R.textoDaArmaEspecial(null), "");
  // o dano rola os dois dados
  assert.equal(R.rolar("1d8+5+1d6", false, () => 0).total, 7);
});

test("saque: armas por raridade, nome com o bônus, e a lendária só em nível alto", () => {
  const tabela = { comum: [0, ""], incomum: [1, ""], raro: [1, "1d4"], epico: [2, "1d6"], lendario: [3, "1d8"] };
  for (const [r, [bonus, extra]] of Object.entries(tabela)) {
    const it = NV.gerarArma({ classe: "Guerreiro" }, r, () => 0);
    assert.equal(R.normalizarItem(it).arma.bonus, bonus, r);
    assert.equal(it.arma.extra || "", extra, r);
    assert.equal(it.raridade, r);
    assert.equal(it.nome, ["comum", "incomum"].includes(r) ? `Adaga${bonus ? ` +${bonus}` : ""}` : `Adaga de fogo +${bonus}`, r);
    assert.equal(!!it.arma.critMin, r === "lendario", r);
    assert.ok(it.nome.length <= 40);
  }
  // a arma de outra classe avisa que serve para trocar
  const mago = NV.gerarArma({ classe: "Mago" }, "raro", (() => { const s = [0.9, 0.99, 0]; return () => s.shift() ?? 0; })());
  assert.match(mago.descricao, /Sua classe não usa/);
  // nomes cabem no ataque da ficha (40), mesmo os maiores
  for (const a of require("../catalogo").ARMAS) assert.ok(`${a.nome} de sombra +3`.length <= 40, a.nome);
  // desde a 0.2.9 toda vitória traz uma arma (a 2ª opção); nível 1 nunca tira lendária; ~90% são da classe
  let daClasse = 0;
  for (let i = 0; i < 3000; i++) {
    const s = NV.gerarSaque({ nivel: 1, classe: "Ladino" });
    assert.equal(s.length, 3);
    assert.notEqual(s[1].raridade, "lendario");
    const a = R.armaDoItem(R.normalizarItem(s[1].item));
    assert.ok(a);
    if (require("../catalogo").proficienteEmArma("Ladino", a.arma)) daClasse++;
  }
  assert.ok(daClasse > 3000 * 0.88, `da classe: ${daClasse}`);
  assert.equal(NV.valorDeVenda(R.normalizarItem(FLAMEJANTE)), 180);
  assert.equal(NV.valorDeVenda({ nome: "Espada longa", qtd: 1, tipo: "equipamento" }), 5, "leva 27: a arma comum da criação vende pelo valor-base");
});

test("entregarArma e trocarArmasEntre: a única arma em mãos fica; numa troca, a recebida entra no lugar", () => {
  const a = R.normalizarFicha({ nome: "A", classe: "Guerreiro", ataques: [{ nome: "Espada longa", bonus: 5, dano: "1d8+3" }], inventario: comum("Espada longa", "Adaga") }, "a");
  const b = R.normalizarFicha({ nome: "B", classe: "Mago", ataques: [{ nome: "Cajado", bonus: 1, dano: "1d4" }, { nome: "Centelha Arcana", bonus: 3, dano: "1d6" }], inventario: [R.normalizarItem(FLAMEJANTE)] }, "b");
  assert.equal(R.entregarArma(a, b, "Espada longa").erro, "Espada longa é a sua única arma em mãos: pegue outra antes de entregar.");
  assert.equal(R.entregarArma(a, b, "Arco").erro, "Você não tem essa arma no inventário.");
  assert.deepEqual(R.entregarArma(a, b, "Adaga"), { ok: true, item: "Adaga", desarmou: false });
  assert.equal(R.itemDaFicha(a, "Adaga"), null);
  assert.equal(R.itemDaFicha(b, "Adaga").qtd, 1);
  // troca: A dá a espada em mãos (única) e recebe a flamejante, que entra no lugar
  assert.deepEqual(R.trocarArmasEntre(a, "Espada longa", b, "Espada longa de fogo +2"), { ok: true });
  assert.deepEqual(a.ataques.map((x) => [x.nome, x.dano]), [["Espada longa de fogo +2", `1d8${R.sinal(R.mod(a.atributos.for) + 2)}+1d6`]]);
  assert.deepEqual(R.itemDaFicha(a, "Espada longa de fogo +2").arma, FLAMEJANTE.arma);
  assert.ok(R.itemDaFicha(b, "Espada longa"));
  // tudo ou nada: se o segundo lado falha, nada muda
  const antes = JSON.stringify([a, b]);
  assert.match(R.trocarArmasEntre(a, "Espada longa de fogo +2", b, "Machado").erro, /B não tem mais Machado/);
  assert.equal(JSON.stringify([a, b]), antes);
});

// ── API: trocar arma do inventário ──

test("troca de arma: arma especial do inventário vira ataque com bônus; a que sai fica guardada", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { inventario: [FLAMEJANTE, ...comum("Lança")] } });
  let r = await get(`/api/mesa/${codigo}/armas`, mario);
  assert.equal(r.st, 200);
  const fl = r.d.opcoes.find((a) => a.nome === FLAMEJANTE.nome);
  assert.deepEqual([fl.base, fl.raridade, fl.especial, fl.elemento, fl.equipada], ["Espada longa", "epico", "+2 no acerto e no dano · +1d6 de fogo", "fogo", false]);
  assert.equal(r.d.entregar, "");
  r = await post("/api/trocar-arma", { codigo, de: "Machado de batalha", para: FLAMEJANTE.nome }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const f = lerFicha(codigo, mario);
  const mf = R.mod(f.atributos.for);
  assert.deepEqual(f.ataques[0], { nome: FLAMEJANTE.nome, bonus: 2 + mf + 2, dano: `1d8${R.sinal(mf + 2)}+1d6`, alcance: "corpo" });
  assert.ok(R.itemDaFicha(f, "Machado de batalha"), "o machado vai para o inventário");
  r = await get(`/api/mesa/${codigo}/armas`, mario);
  assert.deepEqual(r.d.opcoes.map((a) => [a.nome, a.equipada]), [[FLAMEJANTE.nome, true], ["Lança", false], ["Machado de batalha", false]]);
  // vender a arma que está em mãos: recusa
  r = await post("/api/loja/vender", { codigo, item: FLAMEJANTE.nome }, mario);
  assert.deepEqual([r.st, r.d.error], [409, `${FLAMEJANTE.nome} está em suas mãos: troque de arma antes de vender.`]);
});

test("arma lendária: crítico com 19 no ataque em combate; elemento pelo nome", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: [LENDARIA] } });
  assert.equal((await post("/api/trocar-arma", { codigo, para: LENDARIA.nome }, mario)).st, 200);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 6] } }));
  const r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: LENDARIA.nome, alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.rolagem.critMin, 19);
  assert.equal(r.d.rolagem.elemento, "luz");
  assert.match(r.d.rolagem.dano, /\+1d8$/);
});

test("saque com arma: escolher guarda a arma especial no inventário", async () => {
  const codigo = await mesaEmJogo([mario]);
  const arma = NV.gerarArma({ classe: "Guerreiro" }, "raro", () => 0);
  db.prepare("UPDATE mesas SET saque = ? WHERE codigo = ?").run(JSON.stringify({ [mario.id]: [...NV.gerarSaque({ nivel: 1, classe: "Guerreiro" }, () => 0.5), { tipo: "item", raridade: "raro", item: arma }] }), codigo);
  const m = await estado(codigo, mario);
  assert.equal(m.saque.length, 4);
  assert.equal(m.saque[3].item.arma.base, "Adaga");
  const r = await post("/api/saque", { codigo, indice: 3 }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(R.itemDaFicha(lerFicha(codigo, mario), arma.nome).arma, arma.arma);
  assert.ok((await diario(codigo, mario)).some((e) => e.texto === `Mário ficou com ${arma.nome} (Raro).`));
});

// ── API: entregar e trocar entre jogadores ──

test("enviar arma a outro jogador: fora de combate; a última arma em mãos não vai", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: [FLAMEJANTE, ...comum("Machado de batalha")] } });
  let r = await post("/api/enviar-arma", { codigo, para: lucia.id, item: FLAMEJANTE.nome }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(R.itemDaFicha(lerFicha(codigo, mario), FLAMEJANTE.nome), null);
  assert.deepEqual(R.itemDaFicha(lerFicha(codigo, lucia), FLAMEJANTE.nome).arma, FLAMEJANTE.arma);
  assert.ok((await diario(codigo, mario)).some((e) => e.tipo === "sys" && e.texto === `Mário entrega ${FLAMEJANTE.nome} a Lúcia.`));
  // a Lúcia vê as armas do Mário (para trocar) e ele as dela
  r = await get(`/api/mesa/${codigo}/armas`, lucia);
  assert.deepEqual(r.d.grupo.map((g) => [g.nome, g.armas.map((a) => [a.item, a.emMaos])]), [["Mário", [["Machado de batalha", true]]]]);
  // o machado em mãos com o golpe de escudo ainda na ficha: vai, e sai das mãos
  r = await post("/api/enviar-arma", { codigo, para: lucia.id, item: "Machado de batalha" }, mario);
  assert.deepEqual([r.st, r.d.desarmou], [200, true]);
  assert.deepEqual(lerFicha(codigo, mario).ataques.map((a) => a.nome), ["Golpe de escudo"]);
  // para si mesmo, para quem não está na mesa e em combate: recusa
  assert.equal((await post("/api/enviar-arma", { codigo, para: mario.id, item: "Adaga" }, mario)).d.error, "Escolha alguém do grupo.");
  assert.equal((await post("/api/enviar-arma", { codigo, para: beto.id, item: "Adaga" }, mario)).d.error, "Escolha alguém do grupo.");
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 2] } }));
  r = await post("/api/enviar-arma", { codigo, para: mario.id, item: FLAMEJANTE.nome }, lucia);
  assert.deepEqual([r.st, r.d.error], [409, "Em combate não dá: entregue ou troque armas depois da luta."]);
});

test("propor troca: o outro vê, aceita e as armas mudam de dono; recusar e desistir", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: comum("Machado de batalha", "Adaga") }, "Lúcia": { inventario: [FLAMEJANTE, ...comum("Maça", "Machado de batalha")] } });
  let r = await post("/api/propor-troca", { codigo, para: lucia.id, oferece: "Adaga", pede: "Maça" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  let ml = await estado(codigo, lucia);
  assert.deepEqual(ml.trocas.map((t) => [t.deNome, t.oferece, t.pede, t.minha]), [["Mário", "Adaga", "Maça", false]]);
  assert.deepEqual((await estado(codigo, mario)).trocas.map((t) => t.minha), [true]);
  // recusar
  r = await post("/api/responder-troca", { codigo, id: ml.trocas[0].id, aceitar: false }, lucia);
  assert.deepEqual([r.st, r.d.trocou], [200, false]);
  assert.deepEqual((await estado(codigo, lucia)).trocas, []);
  // nova proposta; a seguinte do mesmo jogador substitui a anterior; quem propõe não aceita a própria
  await post("/api/propor-troca", { codigo, para: lucia.id, oferece: "Adaga", pede: "Maça" }, mario);
  r = await post("/api/propor-troca", { codigo, para: lucia.id, oferece: "Adaga", pede: FLAMEJANTE.nome }, mario);
  ml = await estado(codigo, lucia);
  assert.deepEqual(ml.trocas.map((t) => t.pede), [FLAMEJANTE.nome]);
  assert.equal((await post("/api/responder-troca", { codigo, id: ml.trocas[0].id, aceitar: true }, mario)).d.trocou, false, "quem propôs só desiste");
  r = await post("/api/propor-troca", { codigo, para: lucia.id, oferece: "Adaga", pede: FLAMEJANTE.nome }, mario);
  r = await post("/api/responder-troca", { codigo, id: r.d.troca.id, aceitar: true }, lucia);
  assert.deepEqual([r.st, r.d.trocou], [200, true], JSON.stringify(r.d));
  assert.ok(R.itemDaFicha(lerFicha(codigo, mario), FLAMEJANTE.nome));
  assert.ok(R.itemDaFicha(lerFicha(codigo, lucia), "Adaga"));
  assert.equal(R.itemDaFicha(lerFicha(codigo, mario), "Adaga"), null);
  assert.ok((await diario(codigo, mario)).some((e) => e.texto === `Mário e Lúcia trocam: Adaga por ${FLAMEJANTE.nome}.`));
  // a arma pedida sumiu antes do aceite: a proposta cai
  r = await post("/api/propor-troca", { codigo, para: lucia.id, oferece: FLAMEJANTE.nome, pede: "Maça" }, mario);
  await post("/api/enviar-arma", { codigo, para: mario.id, item: "Maça" }, lucia);
  r = await post("/api/responder-troca", { codigo, id: r.d.troca.id, aceitar: true }, lucia);
  assert.deepEqual([r.st, r.d.error], [409, "Lúcia não tem mais Maça."]);
  assert.equal((await post("/api/responder-troca", { codigo, id: "t-que-nao-existe", aceitar: true }, lucia)).d.error, "Essa proposta não vale mais.");
});
