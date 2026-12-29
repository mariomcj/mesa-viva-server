/** Cena 3D fora do combate: o 3D segue cada narração, dentro e fora de lugares fechados (TV e app). */
"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path");
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-cena3d-")), "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa"; process.env.LOG_REQUESTS = "0"; process.env.IMAGENS_DE_FUNDO = "0"; process.env.IMAGENS_DE_MAPA = "0"; process.env.LIMITE_IA_MAX = "100000";
require("./mestre-falso");
const respostas = [], prompts = [], falso = globalThis.fetch;
globalThis.fetch = async (url, opcoes) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    prompts.push(JSON.parse(opcoes.body).messages.map((m) => m.content).join("\n"));
    if (/EVENTO: Abertura da sessão/.test(prompts.at(-1))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ narracao: "É madrugada na estrada, e a névoa esconde a ponte.", cena: "Estrada velha", onde: "campo", resumo: "x" }) } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (respostas.length && /declara a ação/.test(prompts.at(-1))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(respostas.shift()) } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return falso(url, opcoes);
};
const C3 = require("../cena3d"), { server, db } = require("../server");
let base;
test.before(async () => { await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.closeAllConnections?.(); server.close(); });
const api = async (metodo, rota, corpo, token, mais = {}) => {
  const r = await fetch(base + rota, { method: metodo, headers: { "Content-Type": "application/json", "x-app-versao": "2", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...mais }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json(); assert.equal(r.status, 200, `${rota}: ${JSON.stringify(d)}`); return d;
};
const T = {};
const narrar = async (texto, resposta) => { respostas.push({ elementos: [], resumo: "x", ...resposta }); await api("POST", "/api/agir", { codigo: T.codigo, texto }, T.tk); };
const noApp = async (build = "47") => { const d = await api("GET", `/api/mesa/${T.codigo}`, null, T.tk, { "x-app-build": build }); return (d.mesa || d).masmorra; };
const naTv = () => api("GET", `/api/projecao/${T.tela.id}/estado`, null, null, { "x-projecao-chave": T.tela.chave });

test("frases: sair e chegar pela narração, em português e inglês, sem confundir quem só olha a saída", () => {
  for (const f of ["Vocês sobem a escada espiral e chegam à superfície.", "Por fim, o grupo deixa a cripta para trás.", "You climb the spiral stairs and reach the surface."]) assert.ok(C3.saiuPelaNarracao(f), f);
  for (const f of ["A escada para a superfície está bloqueada.", "Vocês ouvem passos no corredor.", "The stairs to the surface have collapsed."]) assert.ok(!C3.saiuPelaNarracao(f), f);
});
test("cenário: os 14 tipos saem sempre iguais, dentro do mapa e com o meio livre para o grupo", () => {
  const casas = [[0, 0], [-2, 2], [2, 2], [-2, -1], [2, -1], [0, 3]];
  for (const onde of Object.keys(C3.LOCAIS)) for (let i = 0; i < 30; i++) {
    const o = { semente: `M${i}|x`, cena: "Lugar " + i, elementos: ["fogueira", "barris", "poço", "carroça", "árvores"], era: ["antiga", "moderna", "futuro"][i % 3] }, d = C3.montar(onde, o); assert.deepEqual(C3.montar(onde, o), d);
    assert.ok(d.terreno.length > 3, onde); assert.ok(C3.AMBIENTE[onde]);
    for (const t of d.terreno) assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.l <= d.colunas && t.y + t.a <= d.linhas, `${onde} ${JSON.stringify(t)}`);
    for (const [a, b] of casas) { const x = (d.colunas >> 1) + a, y = (d.linhas >> 1) + b; assert.ok(!d.terreno.some((t) => t.tipo !== "alto" && t.tipo !== "dificil" && x >= t.x && x < t.x + t.l && y >= t.y && y < t.y + t.a), `${onde} ${i}: casa ${a},${b} ocupada`); }
  }
});
test("a mesa: sair da cripta só pela narração troca o 3D, na TV e no app", async () => {
  T.tk = (await api("POST", "/api/auth/registrar", { nome: "Ana", email: "cena3d@teste.com", senha: "senha123" })).token; T.codigo = (await api("POST", "/api/mesa/criar", { nome: "Ana" }, T.tk)).codigo;
  await api("POST", "/api/salvar-ficha", { codigo: T.codigo, ficha: { nome: "Brom", raca: "Anão", classe: "Guerreiro", atributos: { for: 14, des: 14, con: 14, int: 8, sab: 10, car: 10 } } }, T.tk); await api("POST", "/api/comecar-aventura", { codigo: T.codigo }, T.tk);
  T.tela = await api("POST", "/api/projecao/nova", {}); await api("POST", "/api/projecao/parear", { codigo: T.codigo, id: T.tela.id }, T.tk);
  assert.equal((await naTv()).mesa.cena3d.cenario.clima, "noite", "a hora da abertura também vale");
  db.prepare("UPDATE mesas SET viagem = ? WHERE codigo = ?").run(JSON.stringify({ lugar: "cripta-dos-reis", trilha: ["cripta-dos-reis"], visitas: { "cripta-dos-reis": { dia: 1, notas: [] } }, nomes: {} }), T.codigo);
  await narrar("Descemos", { narracao: "Vocês descem ao fundo da cripta.", cena: "Cripta dos Reis", onde: "masmorra" });
  let e = await naTv(); assert.ok(e.mesa.masmorra); assert.equal(e.mesa.cena3d, null); assert.ok(!(await noApp()).aberta);
  // sem "onde", sem "sala" e com a cena igual: vale o que a narração conta
  await narrar("Subimos", { narracao: "A escada espiral sobe em voltas apertadas. Por fim vocês deixam a cripta para trás e chegam à superfície, onde o vento frio da noite os recebe entre as lápides.", cena: "Cripta dos Reis", elementos: ["lápides"] });
  e = await naTv(); assert.equal(e.mesa.masmorra, null); assert.equal(e.mesa.cena3d.onde, "cemiterio"); assert.equal(e.mesa.cena3d.cenario.clima, "noite");
  const a = await noApp(); assert.ok(a.aberta); assert.equal(a.onde, "cemiterio"); assert.ok(a.salas.length && a.salas[0].pecas, "página antiga não pode falhar"); assert.equal(await noApp("46"), undefined);
});
test("a mesa: cada narração leva o 3D junto (vila, taverna, estrada e de volta à masmorra)", async () => {
  await narrar("Vila", { narracao: "Vocês chegam ao mercado de Carvalho-Cinza.", cena: "Mercado", onde: "rua", lugar: "carvalho-cinza", periodo: "tarde" }); let c = (await naTv()).mesa.cena3d; assert.equal(c.onde, "rua"); assert.equal(c.cenario.clima, "dia");
  await narrar("Taverna", { narracao: "A porta se fecha e o calor da lareira os envolve.", cena: "Taverna do Javali" }); assert.equal((await naTv()).mesa.cena3d.onde, "interior");
  await narrar("Saímos", { narracao: "Vocês saem da taverna e pegam a estrada.", cena: "Estrada do norte" }); assert.equal((await naTv()).mesa.cena3d.onde, "campo");
  await narrar("Conversa", { narracao: "Brom conta uma história velha enquanto caminham." }); const antes = (await naTv()).mesa.cena3d; assert.equal(antes.onde, "campo");
  await narrar("Mais conversa", { narracao: "Todos riem.", onde: "campo" }); assert.equal((await naTv()).mesa.cena3d.id, antes.id, "sem mudar de lugar, a cena é a mesma");
  await narrar("Cripta", { narracao: "Vocês entram de novo na cripta.", cena: "Cripta dos Reis", onde: "masmorra", lugar: "cripta-dos-reis" }); const e = await naTv(); assert.ok(e.mesa.masmorra); assert.equal(e.mesa.cena3d, null);
  assert.match(prompts.at(-1), /CENA 3D:[\s\S]*"onde"/);
});
test("a mesa: a hora do 3D segue a narração, mesmo que o Mestre esqueça ou repita o período", async () => {
  const hora = async () => (await naTv()).mesa.cena3d.cenario.clima, mundo = () => JSON.parse(db.prepare("SELECT mundo FROM mesas WHERE codigo = ?").get(T.codigo).mundo);
  await narrar("Cidade", { narracao: "Vocês chegam à praça ao meio-dia.", cena: "Praça", onde: "rua", periodo: "tarde" }); assert.equal(await hora(), "dia");
  await narrar("Espero", { narracao: "As horas passam. É madrugada e a cidade está escura; ninguém anda nas ruas.", onde: "rua", periodo: "tarde" }); assert.equal(await hora(), "noite", "o Mestre repetiu o período antigo"); assert.equal(mundo().periodo, "madrugada");
  await narrar("Ando", { narracao: "Um cão late ao longe.", onde: "rua" }); assert.equal(await hora(), "noite", "sem citar a hora, ela não muda"); assert.match(prompts.at(-1), /a tela mostra: rua, praça ou mercado, de madrugada, escuro/);
  await narrar("Chove", { narracao: "A chuva desaba sobre os telhados.", onde: "rua", clima: "chuva" }); assert.equal(await hora(), "chuvanoite");
  await narrar("Amanhece", { narracao: "A chuva para e o sol nasce sobre os telhados.", onde: "rua", clima: "limpo" }); assert.equal(await hora(), "dia"); assert.equal(mundo().periodo, "manha");
  // mesa gravada antes: a hora narrada guardada à parte não se perde
  db.prepare("UPDATE mesas SET cena3d = ? WHERE codigo = ?").run(JSON.stringify({ ...JSON.parse(db.prepare("SELECT cena3d FROM mesas WHERE codigo = ?").get(T.codigo).cena3d), hora: "noite", de: "manha" }), T.codigo); assert.equal(await hora(), "noite");
  await narrar("Sigo", { narracao: "Ninguém responde.", onde: "rua" }); assert.equal(await hora(), "noite"); assert.equal(mundo().periodo, "noite");
});
test("CENA_3D=0 desliga o cenário; em combate a TV não recebe a cena", async () => {
  await narrar("Fora", { narracao: "Vocês voltam à superfície.", cena: "Clareira", onde: "floresta" }); assert.ok((await naTv()).mesa.cena3d);
  process.env.CENA_3D = "0"; try { assert.equal((await naTv()).mesa.cena3d, null); } finally { delete process.env.CENA_3D; }
});
test("mapa 3D: toda peça e todo ambiente que o servidor pede existe no desenho", () => {
  const fonte = ["lugares.js", "cenario.js"].map((f) => fs.readFileSync(path.join(__dirname, "..", "mapa3d/fontes", f), "utf8")).join("\n"), regras = [...fonte.matchAll(/\[\/(\^?[^/\n]+)\/, /g)].map((m) => new RegExp(m[1])), simples = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), falta = new Set();
  for (const onde of Object.keys(C3.LOCAIS)) { assert.match(fonte, new RegExp(`\\b${C3.AMBIENTE[onde]}: (\\{|Object)|AMBIENTE\\.${C3.AMBIENTE[onde]} =`)); for (let i = 0; i < 40; i++) for (const t of C3.montar(onde, { semente: "z" + i, cena: ["Mercado", "Acampamento", "Fazenda", "Ponte", "Mina", "Biblioteca", "Capela", "Celeiro"][i % 8], elementos: [] }).terreno) if (!["agua", "abismo", "alto"].includes(t.tipo) && !regras.some((r) => r.test(simples(t.nome)))) falta.add(t.nome); }
  assert.deepEqual([...falta], []);
  const html = fs.readFileSync(path.join(__dirname, "..", "public/projecao.html"), "utf8"); assert.ok(html.includes("e.mesa.masmorra || e.mesa.cena3d"));
});
