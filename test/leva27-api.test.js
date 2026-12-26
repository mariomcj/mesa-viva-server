/**
 * Leva 27 (0.2.24+35) com o servidor de verdade (banco temporário): inimigos um por vez, votação do descanso,
 * 4ª opção de saque do Herói da Batalha, itens (usar, vender, jogar fora) e o mercado dos jogadores.
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-leva27-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.ENCONTROS_DE_ESTRADA = "0";
process.env.PAUSA_INIMIGOS_MS = "250";          // os inimigos agem um por vez, com pausa curta
require("./mestre-falso");

const prompts = [];
const falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) prompts.push(JSON.parse(opts.body).messages.map((x) => x.content).join("\n"));
  return falso(url, opts);
};
const { server, db } = require("../server");

let base;
const gente = {};
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, build = 35 } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2", "x-app-build": String(build) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, o = {}) => api("POST", rota, { ...o, corpo });
const get = (rota, o = {}) => api("GET", rota, o);
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const fichaBase = (nome) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
const combateDb = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");
const fichaDb = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);
const gravarFicha = (codigo, uid, f) => db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, uid);
const linhasDoLog = async (codigo, quem) => {
  const log = (await get(`/api/mesa/${codigo}/log`, { token: quem.token })).d;
  return (Array.isArray(log) ? log : log.log || log.entradas || []).map((e) => e.texto);
};

async function pessoa(nome) {
  const r = await post("/api/auth/registrar", { nome, email: `${nome.toLowerCase()}@leva27.br`, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const n of ["Ana", "Bia", "Caio", "Duda"]) gente[n] = await pessoa(n);
});

/** Mesa com os jogadores dados (o primeiro é o dono), personagens criados e a aventura começada. */
async function mesaCom(nomes) {
  const dono = gente[nomes[0]];
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, { token: dono.token });
  for (const n of nomes.slice(1)) {
    const r = await post(`/api/mesa/entrar/${d.codigo}`, { nome: n }, { token: gente[n].token });
    assert.equal(r.st, 200, JSON.stringify(r.d));
  }
  for (const n of nomes) await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(n) }, { token: gente[n].token });
  const r = await post("/api/comecar-aventura", { codigo: d.codigo }, { token: dono.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return d.codigo;
}

// ── Inimigos um por vez ──
test("inimigos: um por vez, com pausa; quem tenta agir no meio espera; o Mestre narra uma vez só, no fim", async () => {
  const codigo = await mesaCom(["Ana"]);
  const ana = gente.Ana;
  const r0 = await post("/api/agir", { codigo, texto: "Procuro o goblin na trilha" }, { token: ana.token });
  assert.equal(r0.st, 200, JSON.stringify(r0.d));
  // espera a vez da Ana (os goblins podem ter ganhado a iniciativa)
  for (let i = 0; i < 40 && (combateDb(codigo)?.inimigosAgindo || R_vez(codigo) !== ana.id); i++) await esperar(100);
  const c = combateDb(codigo);
  assert.ok(c, "o combate começou");
  for (const i of c.inimigos) { i.pv = 500; i.pvMax = 500; }                    // ninguém cai no teste
  // mais dois inimigos logo depois da Ana na ordem
  const modelo = c.inimigos[0];
  const novos = [{ ...modelo, id: "ini_x1", nome: "Lobo Cinzento" }, { ...modelo, id: "ini_x2", nome: "Lobo Pardo" }];
  if (modelo.pos) { novos[0].pos = { x: (modelo.pos.x + 1) % 8, y: modelo.pos.y }; novos[1].pos = { x: modelo.pos.x, y: (modelo.pos.y + 1) % 8 }; }
  c.inimigos.push(...novos);
  const iAna = c.ordem.findIndex((o) => o.id === ana.id);
  c.ordem.splice(iAna + 1, 0, ...novos.map((n) => ({ id: n.id, tipo: "ini", nome: n.nome })));
  c.vez = iAna;
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify(c), codigo);
  assert.ok(c.inimigos.length >= 3);
  const narrAntes = prompts.filter((p) => p.includes("Turno dos inimigos")).length;

  const r = await post("/api/encerrar-turno", { codigo }, { token: ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const meio = combateDb(codigo);
  assert.ok(meio.inimigosAgindo, "a fase dos inimigos ficou no meio, esperando a pausa");
  assert.equal(meio.ordem[meio.vez % meio.ordem.length].tipo !== "pj", true, "a vez é de um inimigo");
  const tentou = await post("/api/agir", { codigo, texto: "Ataco o goblin" }, { token: ana.token });
  assert.ok([400, 409].includes(tentou.st), JSON.stringify(tentou.d));
  assert.match(String(tentou.d.error), /inimigos estão agindo/);

  for (let i = 0; i < 60 && combateDb(codigo).inimigosAgindo; i++) await esperar(100);
  const fim = combateDb(codigo);
  assert.ok(!fim.inimigosAgindo && !fim.linhasInimigos, "a fase acabou e as linhas guardadas sumiram");
  assert.equal(R_vez(codigo), ana.id, "voltou para a Ana");
  const narr = prompts.filter((p) => p.includes("Turno dos inimigos")).slice(narrAntes);
  assert.equal(narr.length, 1, "uma narração só, no fim da fase");
  for (const ini of c.inimigos) assert.ok(narr[0].includes(ini.nome), `a narração conta o que o ${ini.nome} fez`);
});

// ── Descansar até amanhã: encerrar só com mais da metade; cancelar a qualquer momento ──
async function mesaParaDescansar() {
  const codigo = await mesaCom(["Ana", "Bia", "Caio", "Duda"]);
  const r = await post("/api/agir", { codigo, texto: "Olho ao redor da praça da vila" }, { token: gente.Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return codigo;
}
const votacaoDaMesa = async (codigo, quem) => (await get(`/api/mesa/${codigo}`, { token: quem.token })).d.votacao;

test("descanso: com 4 na mesa, encerrar só com 3 votos (vale para quem abriu e para o dono); o app recebe a contagem", async () => {
  const codigo = await mesaParaDescansar();
  const { Ana, Bia, Caio, Duda } = gente;
  const ab = await post(`/api/mesa/${codigo}/descansar`, {}, { token: Bia.token });
  assert.equal(ab.st, 200, JSON.stringify(ab.d));
  assert.equal(ab.d.votacao.minimoParaEncerrar, 3);
  assert.equal(ab.d.votacao.votaram, 1, "quem pediu já votou Sim");
  assert.equal(ab.d.votacao.cancelavel, true);
  let e = await post(`/api/mesa/${codigo}/votacao/encerrar`, {}, { token: Bia.token });
  assert.equal(e.st, 409);
  assert.match(e.d.error, /^Faltam 2 votos para encerrar/);
  e = await post(`/api/mesa/${codigo}/votacao/encerrar`, {}, { token: Ana.token });
  assert.equal(e.st, 409, "o dono da mesa segue a mesma regra");
  await post(`/api/mesa/${codigo}/votar`, { opcao: 0 }, { token: Caio.token });
  e = await post(`/api/mesa/${codigo}/votacao/encerrar`, {}, { token: Bia.token });
  assert.match(e.d.error, /^Falta 1 voto para encerrar/);
  const v = await votacaoDaMesa(codigo, Duda);
  assert.equal(v.votaram, 2);
  assert.equal(v.jogadores, 4);
  await post(`/api/mesa/${codigo}/votar`, { opcao: 1 }, { token: Duda.token });
  e = await post(`/api/mesa/${codigo}/votacao/encerrar`, {}, { token: Ana.token });
  assert.equal(e.st, 200, JSON.stringify(e.d));
  assert.equal(e.d.vencedora, 0, "2 Sim contra 1 Ainda não: descansam");
  assert.ok((await linhasDoLog(codigo, Ana)).includes("O grupo descansa até o amanhecer."));
});

test("descanso: quem abriu ou o dono cancelam a qualquer momento; os outros não; outras votações não têm cancelar", async () => {
  const codigo = await mesaParaDescansar();
  const { Ana, Bia, Caio } = gente;
  await post(`/api/mesa/${codigo}/descansar`, {}, { token: Bia.token });
  let c = await post(`/api/mesa/${codigo}/votacao/cancelar`, {}, { token: Caio.token });
  assert.equal(c.st, 403);
  c = await post(`/api/mesa/${codigo}/votacao/cancelar`, {}, { token: Ana.token });
  assert.equal(c.st, 200, JSON.stringify(c.d));
  assert.equal(await votacaoDaMesa(codigo, Ana), undefined, "a votação sumiu");
  const log = await linhasDoLog(codigo, Ana);
  assert.ok(log.includes('Votação cancelada por Ana: "Descansar até amanhã?". O grupo segue sem descansar.'), JSON.stringify(log.slice(-4)));
  assert.ok(!log.includes("O grupo descansa até o amanhecer."));
  // quem abriu também cancela
  await post(`/api/mesa/${codigo}/descansar`, {}, { token: Bia.token });
  c = await post(`/api/mesa/${codigo}/votacao/cancelar`, {}, { token: Bia.token });
  assert.equal(c.st, 200);
  // votação comum: segue sem a regra da metade e sem cancelar
  await post(`/api/mesa/${codigo}/votacao`, { pergunta: "Descer ao porão?", opcoes: ["Sim", "Não"] }, { token: Bia.token });
  c = await post(`/api/mesa/${codigo}/votacao/cancelar`, {}, { token: Bia.token });
  assert.equal(c.st, 409);
  const v = await votacaoDaMesa(codigo, Bia);
  assert.equal(v.minimoParaEncerrar, undefined);
  const e = await post(`/api/mesa/${codigo}/votacao/encerrar`, {}, { token: Bia.token });
  assert.equal(e.st, 200, "encerra a qualquer momento, como antes");
});

// ── Herói da Batalha: 4ª opção de saque ──
test("vitória: o Herói da Batalha escolhe entre 4 opções (a 4ª incomum ou melhor); os outros, entre 3", async () => {
  const codigo = await mesaCom(["Ana", "Bia"]);
  const { Ana, Bia } = gente;
  const gob = (i) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 1, pvMax: 1, ca: 5, ataque: 0, dano: "1", des: 0, alcance: "corpo" });
  const inimigos = [gob(0), gob(1)];
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify({
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "luta_heroi",
    ordem: [{ id: Ana.id, tipo: "pj", nome: "Ana", ini: 20 }, { id: Bia.id, tipo: "pj", nome: "Bia", ini: 19 }, ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos }), codigo);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, { token: Ana.token })).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, { token: Ana.token }), { token: Ana.token })).st, 200);
  if (combateDb(codigo)?.vez === 0) await post("/api/encerrar-turno", { codigo }, { token: Ana.token });
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_1" }, { token: Bia.token })).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 15 }, { token: Bia.token }), { token: Bia.token })).st, 200);
  for (let i = 0; i < 20 && combateDb(codigo); i++) await esperar(50);
  assert.equal(combateDb(codigo), null, "o combate acabou");
  const saque = JSON.parse(db.prepare("SELECT saque FROM mesas WHERE codigo = ?").get(codigo).saque);
  assert.equal(saque[Bia.id].length, 4, "a Bia deu o golpe final: é a Heroína");
  assert.equal(saque[Bia.id][3].heroi, true);
  assert.notEqual(saque[Bia.id][3].raridade, "comum");
  assert.equal(saque[Ana.id].length, 3);
  assert.ok(!saque[Ana.id].some((o) => o.heroi));
  // o app recebe as 4 e a Bia pode escolher a 4ª
  const mesa = (await get(`/api/mesa/${codigo}`, { token: Bia.token })).d;
  assert.equal(mesa.saque.length, 4);
  assert.equal(mesa.saque[3].heroi, true);
  const r = await post("/api/saque", { codigo, indice: 3 }, { token: Bia.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
});

// ── Itens: tudo vende (menos o da história) e tudo pode ser jogado fora ──
test("itens: a loja compra corda e tocha, recusa a chave da história; jogar fora tira parte ou a pilha toda", async () => {
  const codigo = await mesaCom(["Ana"]);
  const { Ana } = gente;
  const f = fichaDb(codigo, Ana.id);
  f.inventario.push({ nome: "Corda de cânhamo", qtd: 1, tipo: "equipamento" }, { nome: "Tochas", qtd: 5, tipo: "outro" },
    { nome: "Chave da cripta", qtd: 1, tipo: "outro", origem: "historia" });
  gravarFicha(codigo, Ana.id, f);
  const loja = (await get(`/api/mesa/${codigo}/loja`, { token: Ana.token })).d;
  const vende = Object.fromEntries(loja.vender.map((v) => [v.item, v.valor]));
  assert.equal(vende["Corda de cânhamo"], 2);
  assert.equal(vende.Tochas, 1);
  assert.equal(vende["Chave da cripta"], undefined, "o item da história não aparece para vender");
  const ouro = fichaDb(codigo, Ana.id).ouro || 0;
  assert.equal((await post("/api/loja/vender", { codigo, item: "Corda de cânhamo" }, { token: Ana.token })).st, 200);
  assert.equal(fichaDb(codigo, Ana.id).ouro, ouro + 2);
  const r = await post("/api/loja/vender", { codigo, item: "Chave da cripta" }, { token: Ana.token });
  assert.equal(r.st, 409);
  assert.equal(r.d.error, "Chave da cripta é um item da história: não dá para vender.");
  // jogar fora
  let d = await post("/api/item/descartar", { codigo, item: "Tochas", qtd: 2 }, { token: Ana.token });
  assert.equal(d.st, 200, JSON.stringify(d.d));
  assert.equal(fichaDb(codigo, Ana.id).inventario.find((i) => i.nome === "Tochas").qtd, 3);
  d = await post("/api/item/descartar", { codigo, item: "Tochas" }, { token: Ana.token });
  assert.equal(d.d.qtd, 3);
  assert.ok(!fichaDb(codigo, Ana.id).inventario.some((i) => i.nome === "Tochas"));
  d = await post("/api/item/descartar", { codigo, item: "Chave da cripta" }, { token: Ana.token });
  assert.equal(d.st, 200, "o item da história também pode ser jogado fora");
  const log = await linhasDoLog(codigo, Ana);
  assert.ok(log.includes("Ana jogou fora 2× Tochas.") && log.includes("Ana jogou fora Chave da cripta."), JSON.stringify(log.slice(-5)));
  // a arma na mão não vai fora
  const arma = fichaDb(codigo, Ana.id).ataques[0].nome;
  if (fichaDb(codigo, Ana.id).inventario.some((i) => i.nome === arma && i.qtd === 1)) {
    d = await post("/api/item/descartar", { codigo, item: arma }, { token: Ana.token });
    assert.equal(d.st, 409);
  }
});

test("loja: vender todas as relíquias de uma vez", async () => {
  const codigo = await mesaCom(["Ana"]);
  const { Ana } = gente;
  const f = fichaDb(codigo, Ana.id);
  f.inventario.push({ nome: "Bugiganga curiosa", qtd: 2, tipo: "outro" }, { nome: "Estatueta de jade", qtd: 1, tipo: "outro" }, { nome: "Tochas", qtd: 2, tipo: "outro" });
  gravarFicha(codigo, Ana.id, f);
  const ouro = fichaDb(codigo, Ana.id).ouro || 0;
  const r = await post("/api/loja/vender-reliquias", { codigo }, { token: Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.total, 12 * 2 + 70);
  assert.equal(r.d.qtd, 3);
  const depois = fichaDb(codigo, Ana.id);
  assert.equal(depois.ouro, ouro + 94);
  assert.ok(depois.inventario.some((i) => i.nome === "Tochas"), "o resto fica");
  assert.ok(!depois.inventario.some((i) => i.nome === "Bugiganga curiosa" || i.nome === "Estatueta de jade"));
  assert.equal((await post("/api/loja/vender-reliquias", { codigo }, { token: Ana.token })).st, 409);
});

test("d20 real com o vídeo: o quadro final e o vídeo vão para o diário; a foto sozinha não vale mais", async () => {
  const fs = require("fs"), path = require("path");
  const codigo = await mesaCom(["Ana"]);
  const { Ana } = gente;
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString("base64");
  let r = await post("/api/agir", { codigo, texto: "Escalo o muro com cuidado" }, { token: Ana.token });
  assert.ok(r.d.rolagem, JSON.stringify(r.d));
  const recusa = await post("/api/rolar", { codigo, valor: 17, foto: jpeg }, { token: Ana.token });
  assert.equal(recusa.st, 400, "a foto da 0.2.26 não vale mais");
  assert.match(recusa.d.error, /grave a rolagem do dado em vídeo/);
  r = await post("/api/rolar", await comVideo(server, { codigo, valor: 17 }, { token: Ana.token }), { token: Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.natural, 17);
  const linha = db.prepare("SELECT texto, dados FROM log WHERE codigo = ? AND tipo = 'roll' ORDER BY id DESC LIMIT 1").get(codigo);
  const dados = JSON.parse(linha.dados);
  assert.match(dados.foto, /\/images\/dados\/d20_\d+_[a-z0-9]+\.jpg$/, "o quadro final, no lugar da foto (a TV mostra)");
  assert.match(dados.video, /\/images\/dados\/d20_\d+_[a-z0-9]+\.mp4$/);
  assert.equal(dados.video.replace(/\.mp4$/, ""), dados.foto.replace(/\.jpg$/, ""), "vídeo e quadro são da mesma rolagem");
  assert.equal(dados.d20, 17);
  assert.match(linha.texto, /\(dado real\)/);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "public", "images", "dados", dados.video.split("/").pop())));
});

test("dado real só com o vídeo: sem ele, vencido, de outro jogador ou já usado, a rolagem continua esperando", async () => {
  const codigo = await mesaCom(["Ana", "Bia"]);
  const { Ana, Bia } = gente;
  // sem rolagem pendente, o vídeo nem é recebido
  const sem = await fetch(`${base}/api/dado-video/${codigo}`, { method: "POST", body: Buffer.alloc(5000),
    headers: { "Content-Type": "video/mp4", Authorization: `Bearer ${Ana.token}` } });
  assert.equal(sem.status, 400);
  let r = await post("/api/agir", { codigo, texto: "Escalo o muro com cuidado" }, { token: Ana.token });
  assert.ok(r.d.rolagem, JSON.stringify(r.d));
  for (const corpo of [{ codigo, valor: 18 }, { codigo, valor: 18, video: "" }, { codigo, valor: 18, video: "inventado" }]) {
    const recusa = await post("/api/rolar", corpo, { token: Ana.token });
    assert.equal(recusa.st, 400, JSON.stringify(corpo));
    assert.match(recusa.d.error, /vídeo/);
  }
  // o vídeo é de quem tem a rolagem: a Bia não manda vídeo para a rolagem da Ana
  const daBia = await fetch(`${base}/api/dado-video/${codigo}`, { method: "POST", body: Buffer.alloc(5000),
    headers: { "Content-Type": "video/mp4", Authorization: `Bearer ${Bia.token}` } });
  assert.equal(daBia.status, 400);
  // um arquivo que não é vídeo
  const lixo = await fetch(`${base}/api/dado-video/${codigo}`, { method: "POST", body: Buffer.alloc(5000, 7),
    headers: { "Content-Type": "video/mp4", Authorization: `Bearer ${Ana.token}` } });
  assert.equal(lixo.status, 400);
  assert.match((await lixo.json()).error, /não parece um vídeo/);
  assert.ok(db.prepare("SELECT rolagem FROM mesas WHERE codigo = ?").get(codigo).rolagem, "a rolagem continua pendente");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM log WHERE codigo = ? AND tipo = 'roll'").get(codigo).n, 0, "nada no diário");
  // em inglês
  const en = await fetch(base + "/api/rolar", { method: "POST", body: JSON.stringify({ codigo, valor: 18 }),
    headers: { "Content-Type": "application/json", "x-idioma": "en", Authorization: `Bearer ${Ana.token}` } });
  assert.equal(en.status, 400);
  assert.match((await en.json()).error, /record a video of the roll/);
  // com o vídeo vale; o mesmo vídeo não serve duas vezes
  const corpo = await comVideo(server, { codigo, valor: 18 }, { token: Ana.token });
  assert.ok(corpo.video);
  r = await post("/api/rolar", corpo, { token: Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  r = await post("/api/agir", { codigo, texto: "Escalo o muro com cuidado" }, { token: Ana.token });
  if (r.d.rolagem) {
    assert.equal((await post("/api/rolar", corpo, { token: Ana.token })).st, 400, "o vídeo já usado não vale de novo");
    assert.equal((await post("/api/rolar", { codigo }, { token: Ana.token })).st, 200, "o dado digital continua sem vídeo");
  }
});

test("dado real: com a mesa só no automático, o vídeo nem é recebido", async () => {
  const codigo = await mesaCom(["Ana"]);
  const { Ana } = gente;
  db.prepare("UPDATE mesas SET dadosReais = 0 WHERE codigo = ?").run(codigo);
  const r = await fetch(`${base}/api/dado-video/${codigo}`, { method: "POST", body: Buffer.alloc(5000),
    headers: { "Content-Type": "video/mp4", Authorization: `Bearer ${Ana.token}` } });
  assert.equal(r.status, 409);
});

test("fotos do dado: apaga as de mais de 7 dias", () => {
  const fs = require("fs"), path = require("path"), os = require("os");
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "dados-"));
  let t = 1_000_000_000_000;
  const FD = require("../fotos-dado").criar({ pasta, agora: () => t });
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString("base64");
  const velha = FD.guardar(jpeg, "u1").url.split("/").pop();
  fs.utimesSync(path.join(pasta, velha), (t - 8 * 86400_000) / 1000, (t - 8 * 86400_000) / 1000);
  t += 2 * 3600_000;
  const nova = FD.guardar(jpeg, "u1").url.split("/").pop();
  assert.ok(!fs.existsSync(path.join(pasta, velha)), "a velha saiu");
  assert.ok(fs.existsSync(path.join(pasta, nova)));
  assert.equal(FD.guardar(undefined, "u1"), undefined);
  assert.ok(FD.guardar("x".repeat(300 * 1024), "u1").erro);
  fs.rmSync(pasta, { recursive: true, force: true });
});

test("dar item: qualquer item vai para o colega (até o da história); a arma na mão fica", async () => {
  const codigo = await mesaCom(["Ana", "Bia"]);
  const { Ana, Bia } = gente;
  const fa = fichaDb(codigo, Ana.id);
  fa.inventario.push({ nome: "Tochas", qtd: 4, tipo: "outro" }, { nome: "Carta do barão", qtd: 1, tipo: "outro", origem: "historia" });
  gravarFicha(codigo, Ana.id, fa);
  let r = await post("/api/dar-item", { codigo, para: Bia.id, item: "Tochas", qtd: 3 }, { token: Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(fichaDb(codigo, Ana.id).inventario.find((i) => i.nome === "Tochas").qtd, 1);
  assert.equal(fichaDb(codigo, Bia.id).inventario.find((i) => i.nome === "Tochas").qtd, 3);
  r = await post("/api/dar-item", { codigo, para: Bia.id, item: "Carta do barão" }, { token: Ana.token });
  assert.equal(r.st, 200);
  assert.equal(fichaDb(codigo, Bia.id).inventario.find((i) => i.nome === "Carta do barão").origem, "historia", "a marca vai junto");
  assert.ok((await linhasDoLog(codigo, Ana)).includes("Ana entrega 3× Tochas a Bia."));
  const arma = fichaDb(codigo, Ana.id).ataques[0].nome;
  if (fichaDb(codigo, Ana.id).inventario.some((i) => i.nome === arma && i.qtd === 1)) {
    assert.equal((await post("/api/dar-item", { codigo, para: Bia.id, item: arma }, { token: Ana.token })).st, 409);
  }
});

// ── Mercado dos jogadores ──
test("mercado: sugere o que a loja paga e mostra o que ela cobra; anunciar reserva o item; comprar troca ouro e item de uma vez", async () => {
  const codigo = await mesaCom(["Ana", "Bia"]);
  const { Ana, Bia } = gente;
  const fa = fichaDb(codigo, Ana.id);
  fa.inventario.push({ nome: "Rubi lapidado", qtd: 2, tipo: "outro", joia: "rubi:lapidada" }, { nome: "Carta do barão", qtd: 1, tipo: "outro", origem: "historia" });
  gravarFicha(codigo, Ana.id, fa);
  const fb = fichaDb(codigo, Bia.id); fb.ouro = 100; gravarFicha(codigo, Bia.id, fb);

  const m = (await get(`/api/mesa/${codigo}/mercado`, { token: Ana.token })).d;
  const rubi = m.posso.find((x) => x.item === "Rubi lapidado");
  assert.equal(rubi.sugerido, 40, "o que a loja paga");
  assert.equal(rubi.naLoja, 120, "o que a loja cobra, como referência");
  assert.match(m.posso.find((x) => x.item === "Carta do barão").motivo, /item da história/);
  assert.equal(m.maxAnuncios, 5);

  let r = await post("/api/mercado/anunciar", { codigo, item: "Carta do barão", preco: 10 }, { token: Ana.token });
  assert.equal(r.st, 409, "item da história não entra");
  r = await post("/api/mercado/anunciar", { codigo, item: "Rubi lapidado", qtd: 1, preco: 70 }, { token: Ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(fichaDb(codigo, Ana.id).inventario.find((i) => i.nome === "Rubi lapidado").qtd, 1, "um rubi ficou reservado");
  const id = r.d.anuncio.id;
  const vistoBia = (await get(`/api/mesa/${codigo}/mercado`, { token: Bia.token })).d.anuncios;
  assert.equal(vistoBia.length, 1);
  assert.equal(vistoBia[0].meu, false);
  assert.equal(vistoBia[0].nomeVendedor, "Ana");
  assert.equal(vistoBia[0].preco, 70);

  r = await post("/api/mercado/comprar", { codigo, id }, { token: Ana.token });
  assert.equal(r.st, 409, "não compra o próprio anúncio");
  const ouroAna = fichaDb(codigo, Ana.id).ouro || 0;
  r = await post("/api/mercado/comprar", { codigo, id }, { token: Bia.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(fichaDb(codigo, Bia.id).ouro, 30);
  assert.equal(fichaDb(codigo, Ana.id).ouro, ouroAna + 70);
  const rubiBia = fichaDb(codigo, Bia.id).inventario.find((i) => i.nome === "Rubi lapidado");
  assert.equal(rubiBia?.joia, "rubi:lapidada", "o item chega inteiro");
  assert.equal((await get(`/api/mesa/${codigo}/mercado`, { token: Bia.token })).d.anuncios.length, 0);
  r = await post("/api/mercado/comprar", { codigo, id }, { token: Bia.token });
  assert.equal(r.st, 409, "não dá para comprar duas vezes");
  assert.ok((await linhasDoLog(codigo, Ana)).includes("Bia comprou Rubi lapidado de Ana por 70 de ouro."));

  // sem ouro, não compra; cancelar devolve o item
  r = await post("/api/mercado/anunciar", { codigo, item: "Rubi lapidado", preco: 500 }, { token: Ana.token });
  assert.equal(r.st, 200);
  const caro = await post("/api/mercado/comprar", { codigo, id: r.d.anuncio.id }, { token: Bia.token });
  assert.equal(caro.st, 409);
  assert.match(caro.d.error, /^Falta ouro/);
  assert.ok(!fichaDb(codigo, Ana.id).inventario.some((i) => i.nome === "Rubi lapidado"));
  assert.equal((await post("/api/mercado/cancelar", { codigo, id: r.d.anuncio.id }, { token: Bia.token })).st, 403);
  assert.equal((await post("/api/mercado/cancelar", { codigo, id: r.d.anuncio.id }, { token: Ana.token })).st, 200);
  assert.equal(fichaDb(codigo, Ana.id).inventario.find((i) => i.nome === "Rubi lapidado").qtd, 1, "voltou");
  // preço inválido e limite de anúncios
  assert.equal((await post("/api/mercado/anunciar", { codigo, item: "Rubi lapidado", preco: 0 }, { token: Ana.token })).st, 400);
});

test("mercado: no máximo 5 anúncios por jogador e nada de mercado em combate", async () => {
  const codigo = await mesaCom(["Ana", "Bia"]);
  const { Ana } = gente;
  const fa = fichaDb(codigo, Ana.id);
  fa.inventario.push({ nome: "Tochas", qtd: 9, tipo: "outro" });
  gravarFicha(codigo, Ana.id, fa);
  for (let i = 0; i < 5; i++) assert.equal((await post("/api/mercado/anunciar", { codigo, item: "Tochas", preco: 2 }, { token: Ana.token })).st, 200);
  const r = await post("/api/mercado/anunciar", { codigo, item: "Tochas", preco: 2 }, { token: Ana.token });
  assert.equal(r.st, 409);
  assert.match(r.d.error, /5 anúncios/);
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify({ rodada: 1, vez: 0, ordem: [{ id: Ana.id, tipo: "pj", nome: "Ana" }], inimigos: [{ id: "g", nome: "G", pv: 5, pvMax: 5 }] }), codigo);
  const emCombate = await post("/api/mercado/cancelar", { codigo, id: "x" }, { token: Ana.token });
  assert.equal(emCombate.st, 409);
  assert.match(emCombate.d.error, /combate/);
  assert.equal((await get(`/api/mesa/${codigo}/mercado`, { token: Ana.token })).d.aberto, false);
  db.prepare("UPDATE mesas SET combate = NULL WHERE codigo = ?").run(codigo);
});

function R_vez(codigo) {
  const c = combateDb(codigo);
  return c ? c.ordem[(Number(c.vez) || 0) % c.ordem.length].id : null;
}

module.exports = { mesaCom, gente, post, get, combateDb, fichaDb, gravarFicha, linhasDoLog, esperar };
