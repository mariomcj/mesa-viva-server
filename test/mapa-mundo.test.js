/** Mapa do mundo: dados do mapa, ponto de partida, andar pela estrada, o que sai do servidor e o contexto do Mestre. */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-mundo-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
require("./mestre-falso");
const prompts = [], respostas = [];
const falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) {
    prompts.push(JSON.parse(opts.body).messages.map((x) => x.content).join("\n"));
    if (respostas.length && /declara a ação/.test(prompts.at(-1))) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(respostas.shift()) } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return falso(url, opts);
};
const { server, db } = require("../server");
const V = require("../mapa-mundo");
const T = require("../temas");
const mundo = V.mundoDe("classico");

let base, token;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
async function api(metodo, rota, corpo, cab = {}) {
  const r = await fetch(base + rota, { method: metodo, headers: { "Content-Type": "application/json", "x-app-versao": "2", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...cab }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json();
  assert.equal(r.status, 200, JSON.stringify(d));
  return d;
}
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  token = (await api("POST", "/api/auth/registrar", { nome: "Ana", email: "ana@mundo.br", senha: "senha123" })).token;
});
async function novaMesa() {
  const { codigo } = await api("POST", "/api/mesa/criar", { nome: "Ana" });
  await api("POST", "/api/salvar-ficha", { codigo, ficha: { nome: "Ana", raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 }, ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado", bonus: 5, dano: "1d8+3" }] } });
  await api("POST", "/api/comecar-aventura", { codigo });
  return codigo;
}

test("mapas: imagem e dados juntos, lugares dentro do desenho, todos ligados, nomes nos dois idiomas", () => {
  assert.deepEqual([...V.MUNDOS.keys()].sort(), T.TEMAS.map((t) => t.id).sort(), "todo tema tem mapa");
  for (const m of V.MUNDOS.values()) {
    assert.ok(T.TEMAS.some((t) => t.id === m.id)); assert.ok(fs.existsSync(path.join(__dirname, "../public/mundos", `${m.id}.webp`)));
    assert.equal(m.porId.size, m.lugares.length); assert.ok(m.inicios.length >= 5);
    for (const l of m.lugares) {
      assert.ok(l.nome && l.en && l.ha && V.REGIAO[l.tipo] && l.nivel >= 1, l.id);
      assert.ok(l.x > 60 && l.y > 60 && l.x < m.largura - 60 && l.y < m.altura - 60, l.id);
      assert.ok(V.rota(m, m.lugares[0].id, l.id), `${l.id} sem caminho`);
    }
    for (const c of m.caminhos) { const a = m.porId.get(c.de), b = m.porId.get(c.para); assert.deepEqual([c.curva[0], c.curva.at(-1)], [[a.x, a.y], [b.x, b.y]]); }
  }
  assert.equal(V.mundoDe("nao-tem"), null); assert.equal(V.bloco({ tema: "nao-tem" }), ""); assert.equal(V.publica({ tema: "nao-tem", fase: "jogo" }), null);
});

test("começo: mesas novas em vilas diferentes; mesa antiga no lugar parecido com a cena, com o nome da história", () => {
  const de = new Set(Array.from({ length: 60 }, (_, i) => V.comecar(mundo, { codigo: `M${i}` }).lugar));
  assert.ok(de.size >= 6);
  assert.deepEqual(V.comecar(mundo, { codigo: "A" }), V.comecar(mundo, { codigo: "A" }));
  const antiga = (cena) => { const v = V.comecar(mundo, { codigo: "A", fase: "jogo", cena, dia: 4 }); return [mundo.porId.get(v.lugar).tipo, v.nomes[v.lugar]]; };
  assert.deepEqual(antiga("Galerias da Mina"), ["mina", undefined]);
  assert.deepEqual(antiga("Vila de Pedravale"), ["vila", "Vila de Pedravale"]);
  assert.deepEqual(antiga("Taverna Javali Cego"), ["vila", undefined]);
  assert.equal(V.comecar(mundo, { codigo: "A", fase: "jogo", cena: "Ruas de Porto Real" }).lugar, "porto-real");
});

test("cada tema fala do próprio jeito: salto de nave, bairros e cômodos; cena antiga acha o lugar pela primeira palavra", () => {
  const no = (tema, lugar) => V.bloco({ codigo: "A", tema, fase: "jogo", viagem: { lugar, trilha: [lugar], visitas: {}, nomes: {} } });
  assert.match(no("opera-espacial", "porto-lumen"), /pela rota de salto/); assert.match(no("saga-viking", "porto-dos-drakkars"), /de drakkar/); assert.match(no("tronos", "porto-coroa"), /pela estrada/);
  assert.match(no("misterio-mansao", "saguao"), /sala-de-jantar = Sala de Jantar.*Salas, ruas e prédios que não estão na lista/s); assert.match(no("tronos", "porto-coroa"), /Taverna, casa, rua/);
  const de = (tema, cena) => V.comecar(V.mundoDe(tema), { codigo: "A", fase: "jogo", cena }).lugar;
  assert.equal(de("ultimos-de-pe", "Hospital Abandonado"), "hospital-regional"); assert.equal(de("misterio-mansao", "Biblioteca Trancada"), "biblioteca"); assert.equal(de("opera-espacial", "Cavernas de Cristal"), "cavernas-de-cristal");
  const m = V.mundoDe("ultimos-de-pe"), v = { lugar: "delegacia", trilha: ["delegacia"], visitas: {}, nomes: {} }, d = (cena) => V.destino(m, v, { cena }, "")?.id || null;
  assert.equal(d("Igreja Tomada"), "igreja-da-matriz"); assert.equal(d("Sala de Interrogatório"), null); assert.equal(d("Delegacia às Escuras"), null);
});

test("andar: pela estrada, passando pelos lugares do caminho; lugar que não existe ou longe demais não move", () => {
  const v = { lugar: "carvalho-cinza", trilha: ["carvalho-cinza"], visitas: { "carvalho-cinza": { dia: 1, notas: [] } }, nomes: {} };
  assert.equal(V.mover(mundo, v, "pedra-funda", 2), true);
  assert.deepEqual(v.trilha, ["carvalho-cinza", "pedreira", "pedra-funda"]);
  assert.deepEqual(Object.keys(v.visitas), ["carvalho-cinza", "pedreira", "pedra-funda"]);
  assert.equal(V.mover(mundo, v, "pedra-funda", 2), false); assert.equal(V.mover(mundo, v, "lua", 2), false); assert.equal(V.mover(mundo, v, "ilha-das-brumas", 2), false);
  const d = (r, antes = "") => V.destino(mundo, v, r, antes)?.id || null;
  assert.equal(d({ lugar: "pedreira" }), "pedreira"); assert.equal(d({ lugar: "Raven Pass" }), "passo-do-corvo"); assert.equal(d({ lugar: "Vila Inventada" }), null); assert.equal(d({ lugar: 7 }), null);
  assert.equal(d({ cena: "Portão de Carvalho-Cinza" }), "carvalho-cinza"); assert.equal(d({ cena: "Pico gelado" }), "pico-do-dragao"); assert.equal(d({ cena: "Pico gelado" }, "Pico gelado"), null);
  const cidade = { ...v, lugar: "porto-real" };
  assert.equal(V.destino(mundo, cidade, { cena: "Templo da Aurora" }, ""), null, "um templo dentro da cidade não é viagem");
  assert.equal(V.primeiraFrase("A porta range. Um vulto corre."), "A porta range.");
});

test("jogo: a mesa nova tem o mapa; a resposta do Mestre move o grupo; os lugares desconhecidos não saem do servidor", async () => {
  const codigo = await novaMesa();
  assert.ok(prompts.some((p) => /CRIAR O ARCO/.test(p) && /A história se passa num mapa que os jogadores veem/.test(p)));
  let m = await api("GET", `/api/mesa/${codigo}`), v = m.viagem;
  assert.equal(m.lutas, undefined);
  assert.equal(v.trilha.length, 0); assert.equal(v.lugares.filter((l) => l.estado === "aqui").length, 1);
  assert.equal(v.lugares.length, 1 + mundo.vizinhos.get(v.aqui).length, "só o lugar e os vizinhos");
  assert.ok(v.lugares.find((l) => l.id === v.aqui).notas.length, "a abertura fica anotada no lugar");
  assert.equal((await fetch(base + v.mapa)).status, 200);

  const vai = mundo.vizinhos.get(v.aqui)[0].id;
  respostas.push({ narracao: "Vocês seguem viagem até o fim da tarde. O sol cai.", cena: "Chegada", lugar: vai });
  await api("POST", "/api/agir", { codigo, texto: "Partimos." });
  assert.match(prompts.at(-1), /MAPA DO MUNDO \(Reino de Alvorada/); assert.match(prompts.at(-1), new RegExp(`Dali dá para ir a:.*${vai} = `));
  const antes = v.aqui;
  m = await api("GET", `/api/mesa/${codigo}`); v = m.viagem;
  assert.equal(v.aqui, vai); assert.equal(v.trilha.length, 1);
  const a = mundo.porId.get(antes), b = mundo.porId.get(vai);
  assert.deepEqual([v.trilha[0].pontos[0], v.trilha[0].pontos.at(-1)], [[a.x, a.y], [b.x, b.y]], "a trilha vai no sentido em que o grupo andou");
  assert.deepEqual(v.lugares.find((l) => l.id === vai).notas, ["Vocês seguem viagem até o fim da tarde."]);
  const en = (await api("GET", `/api/mesa/${codigo}`, null, { "x-idioma": "en" })).viagem;
  assert.equal(en.lugares.find((l) => l.id === vai).nome, b.en);

  await api("POST", "/api/agir", { codigo, texto: "Sigo os rastros do goblin." });
  v = (await api("GET", `/api/mesa/${codigo}`)).viagem;
  assert.equal(v.aqui, vai); assert.ok(v.lugares.find((l) => l.id === vai).notas.includes("⚔ goblin"));
});

test("mesa de antes do mapa: ganha o lugar parecido na primeira vez que alguém abre, sem IA, e ele não muda depois", async () => {
  const codigo = await novaMesa();
  db.prepare("UPDATE mesas SET viagem = NULL, cena = 'Galerias da Mina', dia = 5 WHERE codigo = ?").run(codigo);
  const antes = prompts.length, v = (await api("GET", `/api/mesa/${codigo}`)).viagem;
  assert.equal(mundo.porId.get(v.aqui).tipo, "mina"); assert.equal(prompts.length, antes);
  db.prepare("UPDATE mesas SET cena = 'Taverna do Javali' WHERE codigo = ?").run(codigo);
  assert.equal((await api("GET", `/api/mesa/${codigo}`)).viagem.aqui, v.aqui);
});

test("MAPA_DO_MUNDO=0: nada muda para a mesa", async () => {
  const codigo = await novaMesa();
  process.env.MAPA_DO_MUNDO = "0";
  try {
    assert.equal((await api("GET", `/api/mesa/${codigo}`)).viagem, null);
    await api("POST", "/api/agir", { codigo, texto: "Olho em volta." });
    assert.doesNotMatch(prompts.at(-1), /MAPA DO MUNDO/);
  } finally { delete process.env.MAPA_DO_MUNDO; }
});

test("a TV mostra o mapa só fora do combate, com botão no menu, e o endereço do arquivo leva a versão do conteúdo", () => {
  const PUB = require("path").join(__dirname, "..", "public"), ler = (f) => require("fs").readFileSync(require("path").join(PUB, f), "utf8").replace(/\r\n/g, "\n");
  const js = ler("projecao-mundo.js"), html = ler("projecao.html");
  const versao = require("node:crypto").createHash("sha256").update(js).digest("hex").slice(0, 8);
  assert.ok(html.includes(`/projecao-mundo.js?v=${versao}"`), `use ?v=${versao}`);
  assert.ok(html.includes('id="mundo"') && html.includes('id="mundoBt"'));
  assert.match(html, /e\.mesa\.fase === 'jogo' && !e\.combate && window\.MundoTV/);
  assert.doesNotThrow(() => new Function(js));
});
