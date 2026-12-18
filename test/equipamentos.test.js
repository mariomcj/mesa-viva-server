/**
 * Equipamentos vestidos (0.2.9): capacete, peitoral, luvas, calças, botas, amuleto e companheiro, com raridade e bônus
 * (com teto por tipo); saque sempre com consumível, arma e peça; loja com armas e peças incomuns.
 * Servidor de verdade, banco temporário, Mestre falso.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-equip-"));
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
  mario = await conta("Mário", "mario@equip.br");
  lucia = await conta("Lúcia", "lucia@equip.br");
  beto = await conta("Beto", "beto@equip.br");
});

const EQ = require("../equipamentos");
const PG = require("../progressao");
const MS = require("../mestre");

const peca = (base, raridade) => EQ.itemDaPeca(EQ.pecaBase(base), raridade);
const BOTAS = peca("Botas de couro", "incomum");          // +1 iniciativa
const COTA = peca("Cota de malha", "lendario");           // +2 CA, +2 salvaguardas
const GREVAS = peca("Grevas de aço", "epico");            // +2 CA, +1 salvaguardas
const LUVAS = peca("Luvas de couro", "raro");             // +1 acerto, +1 iniciativa
const CHAPEU = peca("Chapéu pontudo", "incomum");         // só Mago

// ── Regras ──

test("peça: nome e bônus pela raridade; campo validado e só o servidor cria", () => {
  assert.equal(BOTAS.nome, "Botas de couro +1");
  assert.equal(peca("Botas de couro", "comum").nome, "Botas de couro");
  assert.equal(LUVAS.nome, "Luvas de couro da Vigília +1");
  assert.equal(COTA.nome, "Cota de malha dos Reis +2");
  assert.deepEqual(COTA.peca, { base: "Cota de malha", espaco: "peito", principal: "ca", bonus: 2, secundario: "resistencia", bonus2: 2 });
  assert.equal(EQ.textoDaPeca(LUVAS.peca), "+1 no acerto e +1 na iniciativa");
  assert.equal(EQ.textoDaPeca(LUVAS.peca, "en"), "+1 to hit and +1 to initiative");
  // nomes cabem no item (40)
  for (const p of EQ.PECAS) for (const r of EQ.RARIDADES) assert.ok(EQ.nomeDaPeca(p, r).length <= 40, EQ.nomeDaPeca(p, r));
  // normalizar guarda a peça; peça inventada, fora do catálogo ou em outro tipo some
  assert.deepEqual(R.normalizarItem(COTA).peca, COTA.peca);
  assert.equal(R.normalizarItem({ ...COTA, tipo: "outro" }).peca, undefined);
  assert.equal(R.normalizarItem({ ...COTA, peca: { base: "Armadura de dragão", bonus: 3 } }).peca, undefined);
  assert.deepEqual(EQ.pecaValida({ base: "botas de couro", bonus: 9, bonus2: 7, espaco: "cabeca", principal: "ataque" }),
    { base: "Botas de couro", espaco: "pes", principal: "iniciativa", bonus: 3, secundario: "ca", bonus2: 2 });
  // item que não é peça não é vestível
  assert.equal(EQ.pecaDoItem({ nome: "Corda", qtd: 1, tipo: "equipamento" }), null);
});

test("vestir e tirar: espaço certo, classe certa; bônus com teto de +3 por tipo", () => {
  const f = R.normalizarFicha({ nome: "Ana", classe: "Guerreiro", inventario: [BOTAS, COTA, GREVAS, LUVAS, CHAPEU] }, "a");
  assert.equal(EQ.equipar(f, CHAPEU.nome).erro, "Chapéu pontudo +1 não serve para a sua classe: venda ou dê a alguém do grupo.");
  assert.equal(EQ.equipar(f, "Corda").erro, "Essa peça não está no seu inventário.");
  assert.deepEqual(EQ.equipar(f, BOTAS.nome), { ok: true, espaco: "pes", antes: null, depois: BOTAS.nome });
  assert.equal(EQ.equipar(f, BOTAS.nome).erro, `Você já está com ${BOTAS.nome}.`);
  for (const p of [COTA, GREVAS, LUVAS]) assert.ok(EQ.equipar(f, p.nome).ok);
  const g = R.normalizarFicha(f, "a");
  assert.deepEqual(g.equipados, { peito: COTA.nome, maos: LUVAS.nome, pernas: GREVAS.nome, pes: BOTAS.nome });
  // CA: 2 + 2 = 4, mas o teto é 3; salvaguardas 2 + 1 = 3; iniciativa 1 + 1; acerto 1
  const b = EQ.bonusDoEquipamento(g);
  assert.deepEqual([b.ca, b.resistencia, b.iniciativa, b.ataque, b.magia, b.pericia], [3, 3, 2, 1, 0, 0]);
  assert.deepEqual(g.bonusEquipamento.ca, 3);
  assert.equal(PG.efeitos(g).ca, 3, "a CA entra pela mesma porta dos talentos");
  assert.equal(PG.efeitos(g).iniciativa, 2);
  // tirar
  assert.deepEqual(EQ.desequipar(g, "pes"), { ok: true, espaco: "pes", antes: BOTAS.nome });
  assert.equal(EQ.desequipar(g, "pes").erro, "Não há nada vestido aí.");
  assert.equal(EQ.desequipar(g, "asa").erro, "Espaço de equipamento inválido.");
  // a peça que sai do inventário sai do corpo; ficha sem nada vestido não ganha os campos
  g.inventario = g.inventario.filter((i) => i.nome !== COTA.nome);
  assert.equal(R.normalizarFicha(g, "a").equipados.peito, undefined);
  const nua = R.normalizarFicha({ nome: "Beto", classe: "Mago" }, "b");
  assert.equal(nua.equipados, undefined);
  assert.equal(nua.bonusEquipamento, undefined);
});

test("rolagens: o bônus certo em cada tipo e a conta explicada no resultado", () => {
  const f = R.normalizarFicha({ nome: "Ana", classe: "Guerreiro", inventario: [COTA, LUVAS, peca("Corvo treinado", "epico")],
    equipados: { peito: COTA.nome, maos: LUVAS.nome, companheiro: "Corvo treinado do Bastião +2" } }, "a");
  const ataque = PG.aoMontarRolagem(f, { tipo: "ataque", rotulo: "Machado vs Goblin", bonus: 5, cd: 13 });
  assert.equal(ataque.bonus, 6);
  assert.deepEqual(ataque.fontes, [{ nome: LUVAS.nome, valor: 1 }]);
  const magia = PG.aoMontarRolagem(f, { tipo: "ataque", rotulo: "Raio vs Goblin", bonus: 5, cd: 13 }, { magia: true });
  assert.equal(magia.bonus, 5, "luvas de couro não ajudam magia");
  const salva = PG.aoMontarRolagem(f, { tipo: "teste", rotulo: "Salvaguarda de Destreza", bonus: 2, cd: 13 });
  assert.equal(salva.bonus, 4);
  const pericia = PG.aoMontarRolagem(f, { tipo: "teste", rotulo: "Percepção", bonus: 1, cd: 13 });
  assert.equal(pericia.bonus, 3);
  // o resultado mostra de onde veio o bônus
  const r = R.resolverRolagem(ataque, 10, null, "Ana");
  assert.equal(r.descricao, `Machado vs Goblin: 10+6 (+1 de ${LUVAS.nome}) = 16 vs CA 13 — ${r.dano} de dano.`);
  assert.deepEqual(r.dados.fontes, [{ nome: LUVAS.nome, valor: 1 }]);
  // sem peça, a conta é a de sempre
  assert.equal(R.resolverRolagem({ tipo: "teste", rotulo: "Percepção", bonus: 1, cd: 13 }, 10, null, "Ana").descricao, "Percepção: 10+1 = 11 vs CD 13 — falha.");
  // o Mestre sabe o que cada um veste
  assert.match(MS.resumoFicha(f), /Vestindo: Cota de malha dos Reis \+2 \(\+2 na defesa \(CA\) e \+2 nas salvaguardas\); Luvas de couro da Vigília \+1/);
});

test("saque: consumível, arma e peça; a peça quase sempre é da classe", () => {
  let daClasse = 0;
  for (let i = 0; i < 2000; i++) {
    const s = NV.gerarSaque({ nivel: 3, classe: "Mago" });
    assert.equal(s.length, 3);
    assert.ok(s[0].tipo === "ouro" || ["pocao", "rapido"].includes(s[0].item.tipo) || !!s[0].item.joia)   // leva 25: joia da forja;
    assert.ok(s[1].item.arma);
    const p = R.normalizarItem(s[2].item).peca;
    assert.ok(p);
    if (EQ.veste("Mago", EQ.pecaBase(p.base))) daClasse++;
    else assert.match(s[2].item.descricao, /Sua classe não veste/);
  }
  assert.ok(daClasse > 2000 * 0.88, `da classe: ${daClasse}`);
  assert.equal(NV.valorDeVenda(COTA), 400);
  assert.equal(NV.valorDeVenda(BOTAS), 40);
});

// ── API ──

test("vestir pela API: fora de combate; o bônus volta na resposta e a ficha guarda", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { inventario: [BOTAS, COTA, CHAPEU] } });
  let r = await post("/api/equipar", { codigo, item: COTA.nome }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.equipados, { peito: COTA.nome });
  assert.equal(r.d.bonusEquipamento.ca, 2);
  assert.equal((await post("/api/equipar", { codigo, item: CHAPEU.nome }, mario)).st, 409);
  assert.ok((await diario(codigo, mario)).some((e) => e.texto === `Mário veste ${COTA.nome}.`));
  assert.equal(lerFicha(codigo, mario).equipados.peito, COTA.nome);
  // em combate não troca
  injetar(codigo, combateFixo({ pjs: [mario], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], ini_0: [4, 6] } }));
  assert.equal((await post("/api/equipar", { codigo, item: BOTAS.nome }, mario)).d.error, "Troque de equipamento fora do combate.");
  assert.equal((await post("/api/desequipar", { codigo, espaco: "peito" }, mario)).st, 409);
  db.prepare("UPDATE mesas SET combate = NULL WHERE codigo = ?").run(codigo);
  r = await post("/api/desequipar", { codigo, espaco: "peito" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual(r.d.equipados, {});
  assert.equal(lerFicha(codigo, mario).equipados, undefined);
});

test("em combate: as luvas somam no ataque e a cota protege do inimigo", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: [LUVAS, COTA] } });
  assert.equal((await post("/api/equipar", { codigo, item: LUVAS.nome }, mario)).st, 200);
  assert.equal((await post("/api/equipar", { codigo, item: COTA.nome }, mario)).st, 200);
  injetar(codigo, combateFixo({ pjs: [mario, lucia], inimigos: [gob(0)], posicoes: { [mario.id]: [4, 12], [lucia.id]: [5, 12], ini_0: [4, 11] } }));
  const r = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const semLuvas = R.normalizarFicha({ ...fichaBase("x") }, "x").ataques[0].bonus;
  assert.equal(r.d.rolagem.bonus, semLuvas + 1);
  assert.deepEqual(r.d.rolagem.fontes, [{ nome: LUVAS.nome, valor: 1 }]);
  // ataque do inimigo: a CA conta a cota (+2)
  const opc = PG.opcoesDeTurno(() => 1);
  assert.equal(opc.bonusFixoCA(lerFicha(codigo, mario)), 2);
});

test("enviar peça a outro jogador; vender a peça vestida pede para tirar antes", async () => {
  const codigo = await mesaEmJogo([mario, lucia], { "Mário": { inventario: [COTA, BOTAS], ouro: 0 } });
  assert.equal((await post("/api/equipar", { codigo, item: COTA.nome }, mario)).st, 200);
  assert.equal((await post("/api/loja/vender", { codigo, item: COTA.nome }, mario)).d.error, `Você está vestindo ${COTA.nome}: tire antes de vender.`);
  assert.equal((await post("/api/loja/vender", { codigo, item: BOTAS.nome }, mario)).d.ouro, 40);
  let r = await post("/api/enviar-peca", { codigo, para: lucia.id, item: COTA.nome }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(lerFicha(codigo, mario).equipados, undefined, "a única cota saiu do corpo");
  assert.deepEqual(R.itemDaFicha(lerFicha(codigo, lucia), COTA.nome).peca, COTA.peca);
  r = await post("/api/enviar-peca", { codigo, para: lucia.id, item: "Corda" }, mario);
  assert.equal(r.st, 409);
});

test("loja: vende armas e peças incomuns da classe; comprar e vestir", async () => {
  const codigo = await mesaEmJogo([mario], { "Mário": { ouro: 500 } });
  const loja = (await get(`/api/mesa/${codigo}/loja`, mario)).d;
  const ids = loja.itens.map((i) => i.id);
  assert.ok(ids.includes("pocao"));
  assert.ok(ids.includes("arma:Espada longa"));
  assert.ok(ids.includes("peca:Cota de malha"));
  assert.ok(!ids.includes("peca:Chapéu pontudo"), "Guerreiro não veste chapéu de mago");
  const cota = loja.itens.find((i) => i.id === "peca:Cota de malha");
  assert.deepEqual([cota.preco, cota.raridade, cota.categoria, cota.espaco, cota.nome], [NV.PRECO_PECA_LOJA, "incomum", "peca", "peito", "Cota de malha +1"]);
  assert.equal(loja.itens.find((i) => i.id === "arma:Espada longa").nome, "Espada longa +1");
  let r = await post("/api/loja/comprar", { codigo, id: "peca:Cota de malha" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.ouro, 500 - NV.PRECO_PECA_LOJA);
  r = await post("/api/loja/comprar", { codigo, id: "arma:Espada longa" }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.ok(R.armaDoItem(R.itemDaFicha(lerFicha(codigo, mario), "Espada longa +1")));
  assert.equal((await post("/api/loja/comprar", { codigo, id: "peca:Chapéu pontudo" }, mario)).st, 400);
  assert.equal((await post("/api/equipar", { codigo, item: "Cota de malha +1" }, mario)).st, 200);
});

test("saguão: salvar a ficha não tira o que está vestido", async () => {
  const { d } = await post("/api/mesa/criar", { nome: "Beto" }, beto);
  db.prepare("DELETE FROM criacoes WHERE uid = ?").run(beto.id);
  assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase("Beto") }, beto)).st, 200);
  editarFicha(d.codigo, beto, (f) => { f.inventario = [...f.inventario, BOTAS]; f.equipados = { pes: BOTAS.nome }; });
  const ficha = lerFicha(d.codigo, beto);
  delete ficha.equipados;                                   // app antigo não manda o campo
  assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha }, beto)).st, 200);
  assert.deepEqual(lerFicha(d.codigo, beto).equipados, { pes: BOTAS.nome });
});

test("foto do personagem: só JPEG pequeno; devolve o endereço e a ficha guarda", async () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(600, 7)]).toString("base64");
  let r = await post("/api/foto-personagem", { imagem: jpeg }, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.match(r.d.url, /\/images\/foto_\d+_[a-z0-9]+\.jpg$/);
  const arquivo = path.join(__dirname, "..", "public", "images", r.d.url.split("/").pop());
  assert.ok(fs.existsSync(arquivo));
  fs.rmSync(arquivo);
  assert.equal((await post("/api/foto-personagem", { imagem: Buffer.from("<svg></svg>".repeat(30)).toString("base64") }, mario)).st, 400);
  assert.equal((await post("/api/foto-personagem", { imagem: "A".repeat(600000) }, mario)).st, 400);
  assert.equal((await post("/api/foto-personagem", { imagem: jpeg })).st, 401);
});
