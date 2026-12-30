/** Masmorra em 3D fora do combate: a planta sorteada, por onde dá para andar, o que o Mestre recebe e o que sai do servidor. */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os"), path = require("path"), fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-masmorra-"));
Object.assign(process.env, { DB_PATH: path.join(pasta, "teste.db"), OPENROUTER_API_KEY: "chave-falsa", LOG_REQUESTS: "0", IMAGENS_DE_FUNDO: "0", IMAGENS_DE_MAPA: "0", LIMITE_IA_MAX: "100000", RATE_MULTIPLICADOR: "1000" });
require("./mestre-falso");
const prompts = [], respostas = [], falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    prompts.push(JSON.parse(opts.body).messages.map((x) => x.content).join("\n"));
    if (respostas.length && /declara a ação/.test(prompts.at(-1))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(respostas.shift()) } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return falso(url, opts);
};
const { server, db } = require("../server");
const M = require("../masmorra"), T = require("../temas"), MUN = require("../mapa-mundo");
const raiz = path.join(__dirname, "..");
let base, token;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
async function api(metodo, rota, corpo, cab = {}) {
  const r = await fetch(base + rota, { method: metodo, headers: { "Content-Type": "application/json", "x-app-versao": "2", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...cab }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json(); assert.equal(r.status, 200, JSON.stringify(d)); return d;
}
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${server.address().port}`;
  token = (await api("POST", "/api/auth/registrar", { nome: "Ana", email: "ana@masmorra.br", senha: "senha123" })).token;
});
async function mesaEm(lugar) {
  const { codigo } = await api("POST", "/api/mesa/criar", { nome: "Ana" });
  await api("POST", "/api/salvar-ficha", { codigo, ficha: { nome: "Ana", raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 }, ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado", bonus: 5, dano: "1d8+3" }] } });
  await api("POST", "/api/comecar-aventura", { codigo });
  db.prepare("UPDATE mesas SET viagem = ? WHERE codigo = ?").run(JSON.stringify({ lugar, trilha: [lugar], visitas: { [lugar]: { dia: 1, notas: [] } }, nomes: {} }), codigo);
  return codigo;
}
const linha = (codigo) => db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
async function narrar(codigo, r) { respostas.push({ narracao: "Vocês avançam com cuidado.", ...r }); await api("POST", "/api/agir", { codigo, texto: "Seguimos." }); return M.publica(linha(codigo), "pt"); }

test("planta: todas as salas ligadas, sem se encostar, saídas livres e peças dentro da sala", () => {
  for (let i = 0; i < 400; i++) {
    const m = M.gerar(`t${i}`, [...M.TIPOS][i % M.TIPOS.size], i % 14), dono = new Map(), k = (x, y) => `${x},${y}`;
    assert.equal(M.distancias(m, "s1").size, m.salas.length); assert.ok(m.salas.length >= 6 && m.salas.length <= 9);
    assert.equal(m.salas[0].t, "entrada"); assert.equal(m.salas.filter((s) => s.t === "fim").length, 1);
    for (const s of m.salas) {
      for (let y = s.y - 1; y <= s.y + s.a; y++) for (let x = s.x - 1; x <= s.x + s.l; x++) { assert.ok(x >= 0 && y >= 0 && x < M.COLUNAS && y < M.LINHAS); assert.ok(!dono.has(k(x, y))); }
      for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) dono.set(k(x, y), s.id);
      const cheia = new Set(); for (const p of s.p) for (let y = p.y; y < p.y + p.a; y++) for (let x = p.x; x < p.x + p.l; x++) { assert.equal(dono.get(k(x, y)), s.id); assert.ok(!cheia.has(k(x, y))); if (p.tipo !== "dificil") cheia.add(k(x, y)); }
      for (const [x, y] of M.soleiras(s, m.ligacoes)) assert.ok(!cheia.has(k(x, y)), `t${i} ${s.id}: saída tapada`);
    }
    for (const g of m.ligacoes) for (const [x, y, l, a] of g.caixas) for (let j = y; j < y + a; j++) for (let q = x; q < x + l; q++) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const d = dono.get(k(q + dx, j + dy)); assert.ok(!d || d === g.de || d === g.para, `t${i}: corredor encosta em outra sala`); }
  }
  assert.deepEqual(M.gerar("igual", "templo", 5), M.gerar("igual", "templo", 5)); assert.notDeepEqual(M.gerar("a", "templo", 5), M.gerar("b", "templo", 5));
});

test("andar: só para sala ligada; por salas já vistas dá para voltar direto; sem \"sala\", a cena pode dizer", () => {
  const m = M.gerar("andar", "castelo", 9); m.vistas = ["s1"]; m.dentro = true;
  const perto = M.vizinhasDe(m, "s1").map((v) => v.id), longe = m.salas.map((s) => s.id).filter((id) => id !== "s1" && !perto.includes(id));
  assert.ok(M.chega(m, perto[0])); assert.ok(longe.length); for (const id of longe) { assert.ok(!M.chega(m, id)); assert.equal(M.destino(m, { sala: id }, ""), ""); }
  assert.equal(M.destino(m, { sala: perto[0] }, ""), perto[0]); assert.equal(M.destino(m, { sala: "s1" }, ""), ""); assert.equal(M.destino(m, { sala: "fora" }, ""), "fora"); assert.equal(M.destino(m, { sala: "s99" }, ""), "");
  const nome = M.SALAS[m.salas.find((s) => s.id === perto[0]).t].pt; assert.equal(M.destino(m, { cena: nome }, "Entrada"), perto[0]);
  assert.equal(M.destino(m, { cena: "Trilha da Mata" }, "Entrada"), "fora"); assert.equal(M.destino(m, { cena: "Corredor escuro" }, "Entrada"), "");
  const f = { ...m, dentro: false }; assert.equal(M.destino(f, { sala: longe[0] }, ""), "s1"); assert.equal(M.destino(f, { cena: "Porão da Torre" }, "Pátio"), "s1"); assert.equal(M.destino(f, { cena: "Pátio do Castelo" }, "Portão"), ""); assert.equal(M.destino(f, { sala: "fora" }, ""), "");
  for (const r of [null, {}, { sala: 3 }, { sala: {} }, { cena: [] }]) assert.equal(M.destino(m, r, ""), "");
});

test("mesa que já estava lá dentro: entra no mapa na próxima narração, sem a cena mudar", async () => {
  const m = M.gerar("antiga", "cemiterio", 5);
  for (const c of ["Cripta", "Porão da Torre", "Ancient Crypt"]) { assert.equal(M.destino(m, {}, c), "s1", c); assert.equal(M.destino(m, { cena: c }, c), "s1", c); }
  for (const c of ["", "Pátio do Castelo", "Diante da cripta", "Outside the crypt"]) { assert.equal(M.destino(m, {}, c), "", c); assert.equal(M.destino(m, { cena: c }, "Vila"), "", c); }
  assert.equal(M.destino(m, { lugar: "torre-x" }, "Cripta"), "", "acabou de viajar: a cena antiga não conta"); assert.equal(M.destino(m, { sala: "fora" }, "Cripta"), "");
  m.vistas = ["s1"]; assert.equal(M.destino(m, {}, "Cripta"), "", "já entrou e saiu: só com aviso do Mestre");
  // a mesa de verdade, com a cena de antes e o Mestre sem dizer nada sobre salas
  const codigo = await mesaEm("cripta-dos-reis"); db.prepare("UPDATE mesas SET cena = ? WHERE codigo = ?").run("Cripta", codigo);
  assert.equal(M.publica(linha(codigo)), null); const v = await narrar(codigo, {}); assert.match(prompts.at(-1), /Se a história JÁ se passa lá dentro/); assert.deepEqual([v.sala, v.salas.length], ["s1", 1]);
  assert.equal(await narrar(codigo, { sala: "fora" }), null); assert.equal(await narrar(codigo, {}), null); assert.ok(!/JÁ se passa lá dentro/.test(prompts.at(-1)));
});

test("cena e mapa desencontrados: o mapa do mundo vai para o lugar que a cena nomeia, e a masmorra abre", async () => {
  const w = MUN.mundoDe("classico"), em = (lugar, visitas = {}) => ({ lugar, trilha: [lugar], visitas: { [lugar]: { dia: 1, notas: [] }, ...visitas }, nomes: {} }), d = (v, r, antes) => MUN.destino(w, v, r, antes)?.id || null;
  for (const r of [{}, { cena: "Cripta dos Reis" }]) assert.equal(d(em("carvalho-cinza"), r, "Cripta dos Reis"), "cripta-dos-reis");
  assert.equal(d(em("cripta-dos-reis"), {}, "Cripta dos Reis"), null); assert.equal(d(em("carvalho-cinza"), {}, "Rumo à Cripta dos Reis"), null); assert.equal(d(em("carvalho-cinza"), {}, "Praça"), null);
  assert.equal(d(em("carvalho-cinza", { "cripta-dos-reis": { dia: 1, notas: [] } }), {}, "Cripta dos Reis"), null, "já esteve lá e saiu: a cena velha não puxa de volta");
  const codigo = await mesaEm("carvalho-cinza"); db.prepare("UPDATE mesas SET cena = ? WHERE codigo = ?").run("Cripta dos Reis", codigo);
  const v = await narrar(codigo, {}); assert.equal(JSON.parse(linha(codigo).viagem).lugar, "cripta-dos-reis"); assert.equal(v.sala, "s1");
});

test("app 0.2.36: a mesa leva as salas vistas e o grupo, e o cenário do lugar fora dela; versões anteriores não recebem nada", async () => {
  const codigo = await mesaEm("cripta-dos-reis"), pedir = (build, id = "pt") => api("GET", `/api/mesa/${codigo}`, null, { "x-app-build": String(build), "x-idioma": id });
  const fora = (await pedir(47)).masmorra; assert.ok(fora.aberta && fora.cenario.terreno.length, "ainda não entrou: o lado de fora");
  await narrar(codigo, { sala: "s1" }); const m = JSON.parse(linha(codigo).masmorra)["cripta-dos-reis"], r = await pedir(47);
  assert.deepEqual([r.masmorra.sala, r.masmorra.nome, r.masmorra.salas.length], ["s1", "Entrada", 1]); const [f] = r.masmorra.fichas;
  assert.equal(f.nome, "Ana"); assert.ok(f.pv > 0 && f.pvMax >= f.pv); assert.equal(f.figura.classe, "guerreiro"); assert.ok(!("imagem" in f));
  const cru = JSON.stringify(r.masmorra); for (const s of m.salas.slice(1)) assert.ok(!cru.includes(`"${s.id}"`), s.id); assert.ok(cru.length < 6000, `${cru.length}`);
  assert.equal((await pedir(47, "en")).masmorra.nome, "Entrance"); for (const b of [0, 40, 46]) assert.equal((await pedir(b)).masmorra, undefined);
  await narrar(codigo, { combate: { inimigos: [{ nome: "Esqueleto", tipo: "esqueleto", pv: 9, ca: 12, ataque: { nome: "Garra", bonus: 3, dano: "1d4" } }] } }); assert.equal((await pedir(47)).masmorra, undefined, "na luta vale o mapa de combate");
});

test("página do app: a mesma ponte das outras", () => {
  const html = fs.readFileSync(path.join(raiz, "public/mapa3d/masmorra.html"), "utf8");
  for (const s of ["comecar:", "estado:", "camera:", "efeitos:", "visivel:", "t: 'pagina'", "t: 'pronto'", "passeio: true", "leve: true"]) assert.ok(html.includes(s), s);
});

test("onde existe: lugares fechados dos temas de fantasia antiga, e dá para desligar", () => {
  assert.ok([...M.TEMAS].every((t) => T.TEMAS.some((x) => x.id === t)));
  const em = (tema, lugar) => M.lugarDe({ codigo: "A", tema, fase: "jogo", viagem: { lugar, trilha: [lugar], visitas: {}, nomes: {} } });
  assert.ok(em("classico", "cripta-dos-reis")); assert.equal(em("classico", "carvalho-cinza"), null); assert.equal(em("classico", "pedra-funda"), null, "mina fica para depois");
  assert.equal(em("cyberpunk", MUN.MUNDOS.get("cyberpunk").lugares.find((l) => M.TIPOS.has(l.tipo)).id), null);
  process.env.MASMORRA_3D = "0"; try { assert.equal(em("classico", "cripta-dos-reis"), null); } finally { delete process.env.MASMORRA_3D; }
  assert.equal(M.bloco({ tema: "nao-tem", fase: "jogo" }), ""); assert.equal(M.publica(null), null);
});

test("na mesa: entra, anda, volta igual; o que falta explorar não sai do servidor", async () => {
  const codigo = await mesaEm("cripta-dos-reis");
  assert.equal(M.publica(linha(codigo)), null);
  let v = await narrar(codigo, { sala: "s1" });
  assert.match(prompts.at(-1), /MASMORRA: este lugar tem salas.*"sala": "s1"/s);
  assert.deepEqual([v.sala, v.salas.length, v.corredores.length, v.nome], ["s1", 1, 0, "Entrada"]); assert.ok(v.saidas.length >= 1);
  const m = JSON.parse(linha(codigo).masmorra)["cripta-dos-reis"], viz = M.vizinhasDe(m, "s1")[0].id, longe = m.salas.find((s) => s.id !== "s1" && !M.vizinhasDe(m, "s1").some((x) => x.id === s.id));
  // a tela só recebe o que já foi visto: nem o id, nem o nome, nem o tamanho das outras
  const cru = JSON.stringify(v); for (const s of m.salas.slice(1)) assert.ok(!cru.includes(`"${s.id}"`), s.id); assert.ok(v.saidas.every((s) => s.caixa[2] * s.caixa[3] <= 6));
  const app = await api("GET", `/api/mesa/${codigo}`); assert.equal(app.masmorra, undefined);
  v = await narrar(codigo, { sala: longe.id }); assert.equal(v.sala, "s1", "sala longe não vale");
  assert.match(prompts.at(-1), /O grupo está em: s1 = .*Saídas: .*NÃO explorada/s);
  v = await narrar(codigo, { sala: viz }); assert.deepEqual([v.sala, v.salas.length, v.corredores.length], [viz, 2, 1]);
  v = await narrar(codigo, {}); assert.equal(v.sala, viz);
  assert.equal(await narrar(codigo, { sala: "fora" }), null);
  v = await narrar(codigo, { sala: "s1" }); assert.deepEqual([v.sala, v.salas.map((s) => s.id)], ["s1", ["s1", viz]]);
  assert.deepEqual(JSON.parse(linha(codigo).masmorra)["cripta-dos-reis"].salas, m.salas, "a mesma planta");
  assert.equal(M.publica(linha(codigo), "en").nome, "Entrance"); assert.equal(M.lutaDentro(linha(codigo), { sala: "fora" }), false); assert.equal(M.lutaDentro(linha(codigo), {}), true);
  // viajou para outro lugar do mundo: saiu da masmorra
  const outro = MUN.mundoDe("classico").vizinhos.get("cripta-dos-reis")[0].id;
  assert.equal(await narrar(codigo, { lugar: outro }), null); assert.equal(JSON.parse(linha(codigo).masmorra)["cripta-dos-reis"].dentro, false);
});

test("luta: a que começa na chegada não impede o passo; durante ela ninguém muda de sala; reiniciar apaga a masmorra", async () => {
  const codigo = await mesaEm("cripta-dos-reis");
  let v = await narrar(codigo, { sala: "s1", cena: "Capela", combate: { inimigos: [{ nome: "Esqueleto", tipo: "esqueleto", pv: 9, ca: 12, ataque: { nome: "Garra", bonus: 3, dano: "1d4" } }] } });
  assert.equal(v.sala, "s1"); assert.equal(JSON.parse(linha(codigo).combate).ambiente, "masmorra");
  const viz = M.vizinhasDe(JSON.parse(linha(codigo).masmorra)["cripta-dos-reis"], "s1")[0].id, antes = linha(codigo).masmorra;
  assert.equal(M.instalar({ db, salvarMesa: () => assert.fail("não devia gravar") }).aoNarrar({ codigo, mesa: {} }, { sala: viz }, { combate: { id: "x" } }), false);
  assert.equal(linha(codigo).masmorra, antes);
  await api("POST", "/api/reiniciar-mesa", { codigo }); assert.equal(linha(codigo).masmorra, null);
});

test("TV: a página tem o quadro da masmorra, o botão e um só endereço do mapa 3D", () => {
  const html = fs.readFileSync(path.join(raiz, "public/projecao.html"), "utf8"), js = fs.readFileSync(path.join(raiz, "public/mapa3d/mapa3d.js"), "utf8");
  for (const s of ['id="masmorra"', 'id="masmorraBt"', "Mapa3D.masmorra(", "arrumarMasmorra(e)"]) assert.ok(html.includes(s), s);
  assert.equal(html.match(/mapa3d\.js\?v=/g).length, 1); assert.ok(js.includes("corredores"), "rode node mapa3d/empacotar.mjs");
  assert.match(fs.readFileSync(path.join(raiz, "projecao.js"), "utf8"), /masmorra = PAS\.vestir\(masmorraDe\(mesa\), mesa, uids\)/);
});
