/**
 * Leva 26 com o servidor de verdade (banco temporário) e o Mestre falso:
 * ataque de oportunidade, conquistas, descansar até amanhã pela votação, aventura de treino,
 * novidades por e-mail só para quem aceitar e o "Anteriormente…" da TV.
 * Rodar: npm test
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-leva26-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.ADMIN_PASS = "senha-do-admin-de-teste";
const { registro } = require("./mestre-falso");

// Goblin colado no herói (ele em E12, o goblin em E11). `des` baixa: o herói começa.
const combateColado = (uid, inimigo = {}) => ({ narracao: "Um goblin salta à sua frente!", combate: {
  inimigos: [{ nome: "Goblin", pv: 30, ca: 10, ataque: 30, dano: "1d1+2", des: -20, alcance: "corpo", x: 4, y: 11, ...inimigo }],
  mapa: { descricao: "Clareira", colunas: 10, linhas: 14, terreno: [] }, posicoes: { [uid]: { x: 4, y: 12 } } } });
const RESPOSTAS = {
  "encaro o goblin forte": (uid) => combateColado(uid, { dano: "1d1+500" }),
  "encaro o goblin": (uid) => combateColado(uid),
};
const falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    const prompt = JSON.parse(opts.body).messages.map((x) => x.content).join("\n");
    registro.ultimoPrompt = prompt;
    const m = prompt.slice(prompt.lastIndexOf("EVENTO:")).match(/^EVENTO: .+? \(id (\w+)\) declara a ação: "([\s\S]*?)"\n/);
    const chave = m && Object.keys(RESPOSTAS).find((k) => m[2].toLowerCase().includes(k));
    if (chave) {
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(RESPOSTAS[chave](m[1], m[2])) } }], usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.0001 } }),
        { status: 200, headers: { "Content-Type": "application/json" } });
    }
  }
  return falso(url, opts);
};
const { server, db } = require("../server");
const RE = require("../reacoes");
const MP = require("../mapa");
const R = require("../regras");
const AV = require("../aventuras");
const CQ = require("../conquistas");
const EN = require("../ingles");

let base, ana, beto, caio;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, cabecalhos } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-versao": "2", ...(cabecalhos || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, o = {}) => api("POST", rota, { ...o, corpo });
const get = (rota, o = {}) => api("GET", rota, o);
async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome, extra = {}) => ({ nome, raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }], ...extra });
const lerFicha = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);
const mudarFicha = (codigo, uid, campos) => db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify({ ...lerFicha(codigo, uid), ...campos }), codigo, uid);
const mesaDb = (codigo) => db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
const mesaDe = async (codigo, j) => (await get(`/api/mesa/${codigo}`, { token: j.token })).d;
const textos = async (codigo, j) => (await get(`/api/mesa/${codigo}/log`, { token: j.token })).d.map((e) => e.texto);
const agir = async (codigo, j, texto) => { const r = await post("/api/agir", { codigo, texto }, { token: j.token }); assert.equal(r.st, 200, JSON.stringify(r.d)); return r.d; };
async function mesaEmJogo(jogadores, { fichaDe = (j) => fichaBase(j.nome), criar = {} } = {}) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome, ...criar }, { token: dono.token });
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, { token: j.token });
  for (const j of jogadores) await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaDe(j) }, { token: j.token });
  const r = await post("/api/comecar-aventura", { codigo: d.codigo }, { token: dono.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return d.codigo;
}
/** Roda `fn` com o d20 fixo em `valor` (Math.random devolvendo o mesmo número). */
async function comDado(valor, fn) {
  const original = Math.random;
  Math.random = () => (valor - 1) / 20 + 0.001;
  try { return await fn(); } finally { Math.random = original; }
}

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  ana = await conta("Ana", "ana-26@teste.com");
  beto = await conta("Beto", "beto-26@teste.com");
  caio = await conta("Caio", "caio-26@teste.com");
});

// ── Ataque de oportunidade (reacoes.js) ──

test("reações: quem sai do lado de um adversário provoca, uma vez por adversário; Ladino, Monge e veloz não provocam", () => {
  const caminho = [{ x: 4, y: 12 }, { x: 4, y: 13 }, { x: 5, y: 13 }];
  const adv = [{ id: "g1", x: 4, y: 11 }, { id: "g2", x: 6, y: 14 }];
  assert.deepEqual(RE.saidas(caminho, adv).map((s) => [s.adv.id, s.i]), [["g1", 0]]);          // g2 fica ao lado no fim: não provoca
  assert.deepEqual(RE.saidas([{ x: 4, y: 12 }, { x: 4, y: 11 }], [{ id: "g", x: 4, y: 10 }]), []);   // aproximar não provoca
  assert.ok(RE.escapaSemProvocar({ classe: "Ladino" }) && RE.escapaSemProvocar({ classe: "Monge" }));
  assert.ok(RE.escapaSemProvocar({ classe: "Guerreiro", status: [{ tipo: "veloz", turnos: 2 }] }));
  assert.ok(!RE.escapaSemProvocar({ classe: "Guerreiro" }));
  const c = { rodada: 2, reacoes: {} };
  assert.ok(RE.podeReagir(c, { id: "g1", pv: 5 }));
  RE.gastarReacao(c, "g1");
  assert.ok(!RE.podeReagir(c, { id: "g1", pv: 5 }));                                            // uma por rodada
  assert.ok(RE.podeReagir({ ...c, rodada: 3 }, { id: "g1", pv: 5 }));
  assert.ok(!RE.podeReagir(c, { id: "g2", pv: 5, status: [{ tipo: "adormecido", turnos: 1 }] }));
  assert.ok(!RE.podeReagir(c, { id: "g3", pv: 0 }));
  assert.equal(RE.melhorCorpo({ ataques: [{ nome: "Arco", bonus: 9, dano: "1d8", alcance: "distancia" }] }), null);
  assert.equal(RE.melhorCorpo({ ataques: [{ nome: "Adaga", bonus: 3, dano: "1d4", alcance: "corpo" }, { nome: "Espada", bonus: 5, dano: "1d8", alcance: "corpo" }] }).nome, "Espada");
});

test("reações: o inimigo que se afasta leva o golpe do herói; se cai, para onde estava e não ataca", () => {
  const mapa = { colunas: 10, linhas: 14, descricao: "Teste", terreno: [], imagem: "" };
  const heroi = R.normalizarFicha({ nome: "Brakk", classe: "Guerreiro", raca: "Humano", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 10, car: 10 },
    ca: 15, pv: 30, ataques: [{ nome: "Espada", bonus: 6, dano: "1d1+1", alcance: "corpo" }] }, "h1");
  const fazer = (pvInimigo) => {
    const c = { rodada: 1, mapa, inimigos: [{ id: "ini_1", nome: "Arqueiro", pv: pvInimigo, pvMax: 10, ca: 10, ataque: 3, dano: "1d4", alcance: "distancia" }],
      posicoes: { h1: { x: 4, y: 12 }, ini_1: { x: 4, y: 11 } } };
    // a tática de mentira só recua o arqueiro duas casas (como a de verdade faz com quem atira de longe)
    const tatica = (ini) => { c.posicoes[ini.id] = { x: 4, y: 9 }; return { alvo: heroi, linhas: ["Arqueiro se reposiciona em E10."], bonusCA: 0 }; };
    return { c, plano: RE.taticaComReacoes(c, tatica, { rng: () => 0.5 })(c.inimigos[0], [heroi]) };
  };
  let { c, plano } = fazer(10);
  assert.equal(plano.ocorridos.length, 1);
  assert.match(plano.ocorridos[0].linha, /^Ataque de oportunidade! Brakk golpeia Arqueiro, que se afasta \(Espada\): 11\+6 = 17 vs CA 10 → acertou, 2 de dano$/);
  assert.equal(plano.ocorridos[0].log.dados.por, "h1");
  assert.equal(c.inimigos[0].pv, 8);
  assert.equal(plano.alvo, heroi);
  assert.equal(c.reacoes.h1, 1);
  ({ c, plano } = fazer(2));
  assert.equal(c.inimigos[0].pv, 0);
  assert.equal(plano.alvo, null);
  assert.deepEqual(c.posicoes.ini_1, { x: 4, y: 11 });                                           // caiu antes de sair
});

test("ataque de oportunidade no mapa: o goblin golpeia quem se afasta, uma vez por rodada; Ladino escapa", async () => {
  const codigo = await mesaEmJogo([ana]);
  await agir(codigo, ana, "encaro o goblin");
  const pvAntes = lerFicha(codigo, ana.id).pv;
  let r = await comDado(11, () => post("/api/mover", { codigo, x: 4, y: 13 }, { token: ana.token }));
  assert.equal(r.st, 200, JSON.stringify(r.d));
  let linhas = await textos(codigo, ana);
  assert.ok(linhas.some((l) => /^Ataque de oportunidade! Goblin golpeia Ana, que se afasta: 11\+30 = 41 vs CA \d+ → acertou, 3 de dano$/.test(l)), linhas.slice(-4).join(" | "));
  assert.equal(lerFicha(codigo, ana.id).pv, pvAntes - 3);
  // volta para o lado do goblin e se afasta de novo: a reação dele já foi gasta nesta rodada
  await post("/api/mover", { codigo, x: 4, y: 12 }, { token: ana.token });
  r = await post("/api/mover", { codigo, x: 5, y: 13 }, { token: ana.token });
  linhas = await textos(codigo, ana);
  assert.equal(linhas.filter((l) => l.startsWith("Ataque de oportunidade!")).length, 1);
  assert.equal(EN.traduzir(linhas.find((l) => l.startsWith("Ataque de oportunidade!"))).startsWith("Opportunity attack! Goblin strikes Ana, who moves away: 11+30 = 41 vs AC"), true);

  const outra = await mesaEmJogo([beto], { fichaDe: (j) => fichaBase(j.nome, { classe: "Ladino", ataques: [{ nome: "Adaga", bonus: 5, dano: "1d4+3" }] }) });
  await agir(outra, beto, "encaro o goblin");
  assert.equal((await post("/api/mover", { codigo: outra, x: 4, y: 13 }, { token: beto.token })).st, 200);
  assert.ok(!(await textos(outra, beto)).some((l) => l.startsWith("Ataque de oportunidade!")));
});

test("ataque de oportunidade que derruba: o herói fica na casa de onde saía e a vez passa", async () => {
  const codigo = await mesaEmJogo([caio, ana]);
  await agir(codigo, caio, "encaro o goblin forte");
  let c = JSON.parse(mesaDb(codigo).combate);
  const j = [caio, ana].find((x) => x.id === R.vezAtual(c)?.id);                                 // quem está na vez
  // quem está na vez vai para E12, ao lado do goblin (E11), e depois sai para uma casa livre longe dele
  c.posicoes[j.id] = { x: 4, y: 12 };
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify(c), codigo);
  const ocupadas = new Set(Object.values(c.posicoes).map((p) => `${p.x},${p.y}`));
  const destino = [{ x: 4, y: 13 }, { x: 3, y: 13 }, { x: 5, y: 13 }].find((p) => !ocupadas.has(`${p.x},${p.y}`));
  const r = await comDado(11, () => post("/api/mover", { codigo, ...destino }, { token: j.token }));
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual([r.d.caiu, r.d.posicao], [true, { x: 4, y: 12 }]);
  assert.equal(lerFicha(codigo, j.id).pv, 0);
  c = JSON.parse(mesaDb(codigo).combate);
  assert.deepEqual(c.posicoes[j.id], { x: 4, y: 12 });
  assert.notEqual(R.vezAtual(c)?.id, j.id);                                                       // caído não segura a vez
});

// ── Conquistas ──

test("conquistas: começar a aventura, ouro e nível; a lista sai no idioma do aparelho e cada uma vem uma vez só", async () => {
  const dave = await conta("Dave", "dave-26@teste.com");
  assert.equal((await get("/api/conquistas")).st, 401);
  let l = (await get("/api/conquistas", { token: dave.token })).d;
  assert.deepEqual([l.feitas, l.total], [0, CQ.LISTA.length]);
  assert.equal(l.lista.find((c) => c.id === "veterano").progresso, 0);
  const codigo = await mesaEmJogo([dave]);
  assert.ok((await textos(codigo, dave)).includes("Conquista de Dave: Primeiro passo."));
  // leva 27: a linha leva o grau e o feito para o cartão de compartilhar
  const linha = (await get(`/api/mesa/${codigo}/log`, { token: dave.token })).d.find((e) => e.texto === "Conquista de Dave: Primeiro passo.");
  assert.deepEqual(linha.dados?.conquista, { id: "primeiro_passo", icone: "flag", nome: "Primeiro passo", nomeEn: "First step", grau: "comum",
    feito: "Começou a primeira aventura.", feitoEn: "Set out on a first adventure." });
  mudarFicha(codigo, dave.id, { ouro: 1500, nivel: 5, pv: 1 });
  assert.equal((await post("/api/descanso-curto", { codigo }, { token: dave.token })).st, 200);      // salva a ficha
  l = (await get("/api/conquistas", { token: dave.token })).d;
  const feitas = l.lista.filter((c) => c.quando).map((c) => c.id).sort();
  assert.deepEqual(feitas, ["nivel_5", "primeiro_passo", "rico"]);
  assert.equal(l.feitas, 3);
  const en = (await get("/api/conquistas", { token: dave.token, cabecalhos: { "x-idioma": "en" } })).d;
  assert.equal(en.lista.find((c) => c.id === "rico").nome, "Heavy purse");
  // de novo numa mesa nova: não repete
  const outra = await mesaEmJogo([dave]);
  assert.ok(!(await textos(outra, dave)).some((t) => t.startsWith("Conquista de Dave")));
  assert.equal(EN.traduzir("Conquista de Dave: Bolsa pesada."), "Dave unlocked an achievement: Heavy purse.");
});

test("conquistas: toda conquista tem grau e feito nos dois idiomas para o cartão (leva 27)", () => {
  for (const c of CQ.LISTA) {
    const d = CQ.dadosDoCartao(c);
    assert.ok(["comum", "rara", "lendaria"].includes(d.grau), c.id);
    assert.ok(d.feito.endsWith(".") && d.feitoEn.endsWith("."), c.id);
  }
  assert.equal(CQ.dadosDoCartao(CQ.POR_ID.get("nivel_20")).grau, "lendaria");
});

test("conquistas: chefe é quem tem 40 PV ou mais (ou foi marcado pelo Mestre); todas têm nome e descrição nos dois idiomas", () => {
  assert.ok(CQ.ehChefe({ pvMax: 40 }) && CQ.ehChefe({ pvMax: 8, chefe: true }) && !CQ.ehChefe({ pvMax: 39 }));
  assert.equal(new Set(CQ.LISTA.map((c) => c.id)).size, CQ.LISTA.length);
  for (const c of CQ.LISTA) for (const k of ["nome", "nomeEn", "desc", "descEn", "icone"]) assert.ok(c[k], `${c.id}.${k}`);
});

// ── Descansar até amanhã pela votação ──

test("descansar até amanhã: sozinho na mesa vira o dia na hora, com vida cheia, descanso de volta e conquista", async () => {
  const eva = await conta("Eva", "eva-26@teste.com");
  const codigo = await mesaEmJogo([eva]);
  assert.equal((await mesaDe(codigo, eva)).descansarEmGrupo, true);
  mudarFicha(codigo, eva.id, { pv: 1, descanso: 1, descansoDia: 1 });
  const r = await post(`/api/mesa/${codigo}/descansar`, {}, { token: eva.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.encerrada, true);
  assert.equal(mesaDb(codigo).dia, 2);
  const f = lerFicha(codigo, eva.id);
  assert.deepEqual([f.pv, f.descanso], [f.pvMax, 0]);
  const linhas = await textos(codigo, eva);
  assert.ok(linhas.includes("O grupo descansa até o amanhecer."));
  assert.ok(linhas.some((l) => l.startsWith("Dia 2 começa")));
  assert.ok(linhas.includes("Conquista de Eva: Acampamento."));
  const de = await post(`/api/mesa/${codigo}/descansar`, {}, { token: eva.token });                 // acabou de acordar
  assert.deepEqual([de.st, de.d.error], [409, "Vocês acabaram de acordar: o dia mal começou."]);
});

test("descansar até amanhã: com o grupo, quem pede já vota Sim; empate não descansa", async () => {
  const codigo = await mesaEmJogo([ana, beto]);
  for (const j of [ana, beto]) await mesaDe(codigo, j);                                           // os dois online, com o app novo
  let r = await post(`/api/mesa/${codigo}/descansar`, {}, { token: ana.token });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.deepEqual([r.d.encerrada, r.d.votacao.tipo, r.d.votacao.pergunta, r.d.votacao.votos], [false, "descanso", "Descansar até amanhã?", { [ana.id]: 0 }]);
  assert.equal((await post(`/api/mesa/${codigo}/descansar`, {}, { token: beto.token })).st, 409);  // já tem votação
  r = await post(`/api/mesa/${codigo}/votar`, { opcao: 1 }, { token: beto.token });               // 1 a 1
  assert.equal(r.d.encerrada, true);
  assert.equal(mesaDb(codigo).dia, 1);
  assert.ok((await textos(codigo, ana)).includes("O grupo decide seguir sem descansar."));
});

test("descansar até amanhã: não vale em combate", async () => {
  const codigo = await mesaEmJogo([caio]);
  await agir(codigo, caio, "encaro o goblin");
  const r = await post(`/api/mesa/${codigo}/descansar`, {}, { token: caio.token });
  assert.deepEqual([r.st, r.d.error], [409, "Em combate não dá para descansar."]);
});

// ── Aventura de treino ──

test("aventura de treino: sempre curta, e o Mestre recebe as instruções de ensinar fazendo", async () => {
  const fred = await conta("Fred", "fred-26@teste.com");
  const codigo = await mesaEmJogo([fred], { criar: { tema: "classico", duracao: "campanha", aventura: "classico:treino" } });
  const m = mesaDb(codigo);
  assert.deepEqual([m.aventura, m.duracao], ["classico:treino", "curta"]);
  await agir(codigo, fred, "olho em volta");
  assert.match(registro.ultimoPrompt, /AVENTURA DE TREINO/);
  assert.equal(AV.contextoDoTreino({ fase: "jogo", aventura: "classico:1" }), "");
  assert.match(AV.sementeDaAventura(AV.aventuraPorId("classico:treino")), /aventura de treino/);
});

// ── Novidades por e-mail ──

test("novidades por e-mail: desligadas por padrão, ligam no app, o painel lista e o link de cada e-mail desliga", async () => {
  const o = { token: ana.token };
  assert.equal((await get("/api/conta/novidades", o)).d.aceita, false);
  assert.equal((await post("/api/conta/novidades", { aceita: "sim" }, o)).st, 400);
  assert.equal((await post("/api/conta/novidades", { aceita: true }, o)).d.aceita, true);
  assert.equal((await get("/api/conta/novidades", o)).d.aceita, true);
  assert.equal((await get("/api/admin/novidades")).st, 401);
  const adm = (await post("/api/admin/login", { user: "admin", pass: "senha-do-admin-de-teste" })).d.token;
  const lista = (await get("/api/admin/novidades", { cabecalhos: { "x-admin-token": adm } })).d;
  assert.equal(lista.total, 1);
  assert.equal(lista.lista[0].email, "ana-26@teste.com");
  const t = lista.lista[0].sair.split("t=")[1];
  const sair = await fetch(`${base}/sair-das-novidades?t=${t}`);
  assert.equal(sair.status, 200);
  assert.match(await sair.text(), /não vai mais receber/);
  assert.equal((await get("/api/conta/novidades", o)).d.aceita, false);
  assert.equal((await fetch(`${base}/sair-das-novidades?t=nada`)).status, 404);
  const priv = fs.readFileSync(path.join(__dirname, "..", "public", "privacidade.html"), "utf8");
  assert.ok(!priv.includes("Não enviamos e-mails promocionais."));
  assert.match(priv, /Novidades por e-mail \(opcional\)/);
});

// ── TV: "Anteriormente…" ──

test("TV: o resumo da história vai na projeção e aparece como \"Anteriormente…\" ao abrir, fora do combate", () => {
  const js = fs.readFileSync(path.join(__dirname, "..", "projecao.js"), "utf8");
  assert.match(js, /resumo: mesa\.fase === "jogo" \? String\(mesa\.resumo \|\| ""\)\.slice\(0, 900\) : ""/);
  const html = fs.readFileSync(path.join(__dirname, "..", "public", "projecao.html"), "utf8");
  assert.ok(html.includes('<div id="anterior" hidden aria-live="polite"></div>'));
  assert.ok(html.includes("function desenharAnterior(e, primeira)"));
  assert.ok(html.includes("desenharAnterior(e, primeira);"));
  assert.ok(html.includes("anteriorTimer = setTimeout(esconderAnterior, 40000);"));
});
