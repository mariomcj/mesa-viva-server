/** Mapa vivo: os personagens andam dentro da cena 3D e a história não fica parada no mesmo ponto do mapa do mundo. */
"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path");
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-vivo-")), "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa"; process.env.LOG_REQUESTS = "0"; process.env.IMAGENS_DE_FUNDO = "0"; process.env.IMAGENS_DE_MAPA = "0"; process.env.LIMITE_IA_MAX = "100000";
require("./mestre-falso");
const respostas = [], prompts = [], falso = globalThis.fetch;
globalThis.fetch = async (url, opcoes) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    prompts.push(JSON.parse(opcoes.body).messages.map((m) => m.content).join("\n"));
    if (respostas.length && /declara a ação/.test(prompts.at(-1))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(respostas.shift()) } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return falso(url, opcoes);
};
const P = require("../passeio"), C3 = require("../cena3d"), MAS = require("../masmorra"), MUN = require("../mapa-mundo"), { server, db } = require("../server");
const mundo = MUN.mundoDe("classico"), em = (lugar, mais = {}) => ({ lugar, trilha: [lugar], visitas: { [lugar]: { dia: 1, notas: [] } }, nomes: {}, ...mais });
const cena = (onde, o = {}) => { const d = C3.montar(onde, { semente: "t", cena: "Lugar", ...o }); return { aberta: true, id: onde, sala: onde, onde, colunas: d.colunas, linhas: d.linhas, cenario: d, salas: [] }; };
const U = ["a", "b", "c", "d"], N = { a: "Ana Brava", b: "Bia", c: "Caio", d: "Davi" };
let base;
test.before(async () => { await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.closeAllConnections?.(); server.close(); });
const api = async (metodo, rota, corpo, token, mais = {}) => {
  const r = await fetch(base + rota, { method: metodo, headers: { "Content-Type": "application/json", "x-app-versao": "2", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...mais }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json(); assert.equal(r.status, 200, `${rota}: ${JSON.stringify(d)}`); return d;
};

test("na cena: quem cita uma coisa vai até ela; quem segue em frente leva o grupo; quem fala dá um passo", () => {
  const d = cena("rua", { cena: "Vila", elementos: ["poço"] }), ch = P.chaoDe(d), poco = d.cenario.terreno.find((t) => t.nome === "Poço"), de = P.posicoes(ch, null, U);
  const perto = (p) => p[0] >= poco.x - 1 && p[0] <= poco.x + poco.l && p[1] >= poco.y - 1 && p[1] <= poco.y + poco.a;
  const reto = (p) => Math.hypot(p[0] - poco.x, p[1] - poco.y);
  const e = P.andar(d, null, { uids: U, nomes: N, ator: "a", acao: "Vou até o poço e olho lá dentro" }); assert.ok(perto(e.pos.a), JSON.stringify(e.pos.a)); assert.equal(e.junto.a, "poço"); assert.deepEqual(e.pos.b, de.b, "os outros ficam");
  const f = P.andar(d, null, { uids: U, nomes: N, ator: "a", acao: "Seguimos em frente" }); assert.ok(U.filter((u) => String(f.pos[u]) !== String(de[u])).length >= 3, "o grupo anda junto");
  const g = P.andar(d, null, { uids: U, nomes: N, ator: "b", acao: "Pergunto ao guarda o que houve" }); assert.notDeepEqual(g.pos.b, de.b); assert.deepEqual(g.pos.a, de.a);
  // o Mestre manda: pelo id, pelo nome ou todos; o que não existe não quebra nada
  assert.ok(perto(P.andar(d, null, { uids: U, nomes: N, ator: "b", acao: "x", movimentos: [{ quem: "Ana", ate: "o poço" }] }).pos.a)); assert.ok(U.some((u) => reto(P.andar(d, null, { uids: U, nomes: N, movimentos: [{ quem: "todos", ate: "poço" }] }).pos[u]) <= 3));
  for (const m of [null, "x", [null, 3, {}], [{ quem: "zé", ate: "lua" }], [{ quem: { a: 1 }, ate: 5 }]]) assert.deepEqual(P.andar(d, null, { uids: U, nomes: N, movimentos: m }).pos, de);
  assert.deepEqual(P.andar(d, null, { uids: U, nomes: N, caidos: ["a"], ator: "a", acao: "vou ao poço" }).pos, de, "quem caiu não anda");
});
test("na cena: ninguém sai do chão, divide casa ou se perde do grupo, em todos os lugares e salas", () => {
  const acoes = ["Vou até o poço", "Pergunto ao velho", "Sigo em frente", "Procuro pistas", "Olho em volta", "Avanço com cuidado", "Vasculho os caixotes"]; let andou = 0, total = 0;
  const conferir = (d) => { let e = null; const ch = P.chaoDe(d); for (let i = 0; i < 14; i++) { const antes = P.posicoes(ch, e, U); e = P.andar(d, e, { uids: U, nomes: N, ator: U[i % 4], acao: acoes[i % 7], movimentos: i % 5 === 4 ? [{ quem: "todos", ate: "adiante" }] : null });
    const p = P.posicoes(ch, e, U), xs = U.map((u) => p[u][0]); assert.equal(new Set(U.map((u) => String(p[u]))).size, 4); for (const u of U) assert.ok(ch.chega(...p[u])); assert.ok(Math.max(...xs) - Math.min(...xs) <= 12); total++; if (U.some((u) => String(p[u]) !== String(antes[u]))) andou++; } };
  for (const onde of Object.keys(C3.LOCAIS)) for (let s = 0; s < 6; s++) conferir(cena(onde, { semente: "q" + s, elementos: ["poço", "caixotes"] }));
  for (const t of MAS.TIPOS) for (let s = 0; s < 4; s++) { const m = MAS.gerar("m" + s, t, 5); for (const x of m.salas) conferir({ id: "m", sala: x.id, salas: [{ ...x, pecas: x.p }], colunas: MAS.COLUNAS, linhas: MAS.LINHAS }); }
  assert.ok(andou / total > .9, `${andou} de ${total}`);
});
test("no mapa: a cena e o \"onde\" movem o marcador quando o Mestre esquece \"lugar\"", () => {
  const vila = "carvalho-cinza", d = (v, r, antes = "Praça") => MUN.destino(mundo, v, r, antes), t = (v, r, antes) => { const l = d(v, r, antes); return l && l.tipo; };
  assert.equal(t(em(vila), { cena: "Bosque das Sombras", onde: "floresta" }), "floresta"); assert.equal(t(em(vila), { onde: "floresta" }), "floresta", "a cena já tinha mudado antes");
  assert.equal(t(em(vila), { cena: "Pântano Fundo", onde: "pantano" }), "pantano");
  // cantos da própria vila não são viagem
  for (const r of [{ cena: "Taverna Javali", onde: "interior" }, { cena: "Mercado", onde: "rua" }, { cena: "Capela", onde: "salao" }, { cena: "Porão da Taverna", onde: "subterraneo" }, { cena: "Esgotos", onde: "subterraneo" }, { cena: "Fazenda do Tomé", onde: "campo" }, { cena: "Margem do Rio", onde: "costa" }, {}, { onde: "nada" }, { onde: 4 }]) assert.equal(d(em(vila), r), null, JSON.stringify(r));
  // o que o Mestre diz em "lugar" continua valendo mais; se ele inventa um nome, a cena decide
  assert.equal(d(em(vila), { lugar: vila, cena: "Bosque", onde: "floresta" }), null); assert.equal(t(em(vila), { lugar: "Lugar Inventado", cena: "Bosque", onde: "floresta" }), "floresta");
  // a narração que diz o nome do lugar também leva; querer ir, não
  assert.equal(d(em(vila), { narracao: "Vocês chegam a Pedra-Funda ao cair da tarde." }).id, "pedra-funda"); assert.equal(d(em(vila), { narracao: "Vocês ouvem falar de Pedra-Funda." }), null); assert.equal(d(em(vila), { narracao: "Vocês seguem rumo a Pedra-Funda." }), null);
  // e volta para a vila de onde saiu
  const mata = d(em(vila), { onde: "floresta" }), v = em(vila); MUN.mover(mundo, v, mata.id, 1); const volta = d(v, { cena: "Rua principal", onde: "rua" }, "Bosque"); assert.ok(!volta || ["vila", "cidade"].includes(volta.tipo));
  // todos os temas: nenhuma história que muda de lugar fica presa no começo
  const cenas = [["Bosque das Sombras", "floresta"], ["Serra Partida", "montanha"], ["Ruínas do Mosteiro", "ruina"], ["Caverna do Eco", "subterraneo"], ["Pântano Fundo", "pantano"]];
  for (const m of MUN.MUNDOS.values()) for (let i = 0; i < 8; i++) { const w = MUN.comecar(m, { codigo: "T" + i }); let n = 0, antes = "Praça"; for (const [c, onde] of cenas) { const l = MUN.destino(m, w, { cena: c, onde }, antes); if (l && MUN.mover(m, w, l.id, 1)) n++; antes = c; } assert.ok(n >= 1, `${m.id} ${w.trilha[0]}`); }
});
test("no mapa: a próxima parada sai do arco, e a ordem de partir aperta com o tempo", () => {
  const arco = { atos: [{ cenas: ["Taverna: briga"] }, { cenas: ["Pedra-Funda: os mineiros presos"] }, { cenas: [] }] }, mesa = (n, mais = {}) => ({ codigo: "A", tema: "classico", fase: "jogo", duracao: "curta", ato: 2, arco, viagem: em("carvalho-cinza", { n }), ...mais });
  assert.match(MUN.bloco(mesa(0)), /Próxima parada da história \(só você sabe\): pedra-funda = /); assert.doesNotMatch(MUN.bloco(mesa(3)), /MAPA PARADO/);
  assert.match(MUN.bloco(mesa(4)), /MAPA PARADO.*há 4 narrações.*motivo forte e urgente/); assert.match(MUN.bloco(mesa(7)), /MAPA PARADO.*narre a partida e a CHEGADA/); assert.doesNotMatch(MUN.bloco(mesa(4, { duracao: "campanha" })), /MAPA PARADO/);
  assert.doesNotMatch(MUN.bloco(mesa(9), 1, { explorando: true }), /MAPA PARADO/, "na masmorra quem empurra é a sala"); assert.doesNotMatch(MUN.bloco(mesa(9, { arcoConcluido: 1 })), /MAPA PARADO|Próxima parada/);
  assert.match(MUN.bloco(mesa(undefined, { _narracoesNoAto: 12 })), /há 12 narrações/, "mesa que já estava parada antes desta versão");
  assert.ok(MUN.proximaParada(mundo, em("carvalho-cinza"), { arco: null }, 1)); assert.ok(MUN.proximaParada(mundo, em("carvalho-cinza"), { arco: { atos: "x" } }, 1));
});
const T = {};
const narrar = async (texto, resposta) => { respostas.push({ resumo: "x", ...resposta }); await api("POST", "/api/agir", { codigo: T.codigo, texto }, T.tk); };
const naTv = async () => (await api("GET", `/api/projecao/${T.tela.id}/estado`, null, null, { "x-projecao-chave": T.tela.chave })).mesa, noApp = async () => { const d = await api("GET", `/api/mesa/${T.codigo}`, null, T.tk, { "x-app-build": "47" }); return d.mesa || d; };
test("a mesa: o personagem anda na TV e no app, a cena nova junta o grupo, e o mapa acompanha a história", async () => {
  T.tk = (await api("POST", "/api/auth/registrar", { nome: "Ana", email: "vivo@teste.com", senha: "senha123" })).token; T.codigo = (await api("POST", "/api/mesa/criar", { nome: "Ana" }, T.tk)).codigo;
  await api("POST", "/api/salvar-ficha", { codigo: T.codigo, ficha: { nome: "Brom", raca: "Anão", classe: "Guerreiro", atributos: { for: 14, des: 14, con: 14, int: 8, sab: 10, car: 10 } } }, T.tk); await api("POST", "/api/comecar-aventura", { codigo: T.codigo }, T.tk);
  T.tela = await api("POST", "/api/projecao/nova", {}); await api("POST", "/api/projecao/parear", { codigo: T.codigo, id: T.tela.id }, T.tk);
  db.prepare("UPDATE mesas SET viagem = ? WHERE codigo = ?").run(JSON.stringify(em("carvalho-cinza")), T.codigo);
  await narrar("Chego à praça", { narracao: "A praça está vazia.", cena: "Praça", onde: "rua", elementos: ["poço"] });
  await narrar("Vou até o poço", { narracao: "O balde range.", onde: "rua" }); assert.match(prompts.at(-1), /Os personagens ANDAM nessa tela\. Ela mostra agora: .*"movimentos"/s);
  let tv = await naTv(), uid = Object.keys(tv.cena3d.posicoes)[0], p = tv.cena3d.posicoes[uid]; const poco = tv.cena3d.cenario.terreno.find((t) => t.nome === "Poço");
  assert.ok(Math.abs(p.x - poco.x) <= 2 && Math.abs(p.y - poco.y) <= 2, JSON.stringify([p, poco])); assert.ok(p.olha);
  let app = await noApp(); assert.deepEqual(app.masmorra.posicoes, tv.cena3d.posicoes, "TV e app mostram o mesmo"); assert.equal(app.passeio, undefined); assert.equal(app.viagem.n, undefined);
  await narrar("Pergunto pelo ferreiro", { narracao: "Ninguém responde.", onde: "rua" }); assert.match(prompts.at(-1), /Quem está junto do quê: Brom: /); assert.notDeepEqual((await naTv()).cena3d.posicoes[uid], p);
  await narrar("Espero", { narracao: "Brom vai até o poço.", onde: "rua", movimentos: [{ quem: uid, ate: "poço" }] }); p = (await naTv()).cena3d.posicoes[uid]; assert.ok(Math.abs(p.x - poco.x) <= 1 && Math.abs(p.y - poco.y) <= 1, "o que o Mestre manda em movimentos vale");
  // três cenas seguidas sem "lugar": o marcador vai junto, e a floresta ganha o nome da história
  await narrar("Entro na mata", { narracao: "As árvores se fecham.", cena: "Bosque das Sombras", onde: "floresta", elementos: ["tronco caído"] });
  app = await noApp(); const aqui = app.viagem.lugares.find((l) => l.id === app.viagem.aqui); assert.equal(aqui.tipo, "floresta"); assert.equal(aqui.nome, "Bosque das Sombras"); assert.ok(app.viagem.trilha.length >= 1);
  // parado: a conta sobe, a ordem chega ao Mestre, e viajar zera
  for (let i = 0; i < 6; i++) await narrar("Espero", { narracao: `Nada acontece ${i}.`, onde: "floresta" });
  const n = JSON.parse(db.prepare("SELECT viagem FROM mesas WHERE codigo = ?").get(T.codigo).viagem).n; assert.equal(n, 6); assert.match(prompts.at(-1), /MAPA PARADO/);
  await narrar("Parto", { narracao: "Vocês chegam a Pedra-Funda.", cena: "Pedra-Funda", onde: "montanha", elementos: [] }); assert.equal((await noApp()).viagem.aqui, "pedra-funda"); assert.equal(JSON.parse(db.prepare("SELECT viagem FROM mesas WHERE codigo = ?").get(T.codigo).viagem).n, 0);
});
test("a mesa: na masmorra anda dentro da sala, a sala parada empurra o grupo, e PASSEIO_3D=0 desliga", async () => {
  db.prepare("UPDATE mesas SET viagem = ? WHERE codigo = ?").run(JSON.stringify(em("cripta-dos-reis")), T.codigo);
  await narrar("Entramos", { narracao: "O ar é frio.", cena: "Cripta dos Reis", onde: "masmorra", sala: "s1", elementos: [] }); assert.ok((await naTv()).masmorra);
  for (let i = 0; i < 4; i++) await narrar("Olho em volta", { narracao: `Pó e silêncio ${i}.`, onde: "masmorra" });
  assert.match(prompts.at(-1), /SALA PARADA \(só você sabe\): há 3 narrações.*mande "sala"/s); assert.doesNotMatch(prompts.at(-1), /MAPA PARADO/);
  const m = (await naTv()).masmorra, s = m.salas[0]; for (const p of Object.values(m.posicoes)) assert.ok(p.x >= s.x && p.x < s.x + s.l && p.y >= s.y && p.y < s.y + s.a);
  process.env.PASSEIO_3D = "0"; try { assert.equal((await naTv()).masmorra.posicoes, undefined); await narrar("Sigo", { narracao: "Passos.", onde: "masmorra" }); assert.doesNotMatch(prompts.at(-1), /personagens ANDAM/); } finally { delete process.env.PASSEIO_3D; }
});
test("a tela: usa as posições do servidor e guarda a formação antiga para quem não as manda", () => {
  for (const f of ["lugares.js", "masmorra.js"]) assert.match(fs.readFileSync(path.join(__dirname, "../mapa3d/fontes", f), "utf8"), /lugarDe\(m, f\.uid\) \|\| casas/);
  assert.ok(fs.readFileSync(path.join(__dirname, "../public/mapa3d/mapa3d.js"), "utf8").includes(".posicoes"), "rode node mapa3d/empacotar.mjs");
});
