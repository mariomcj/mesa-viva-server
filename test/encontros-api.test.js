/**
 * Variedade do Mestre com o servidor de verdade (banco temporário): o contexto traz os tipos sorteados, a luta fica
 * guardada, as espécies dela não voltam na sugestão seguinte e as narrações continuam à vista depois de muitas rolagens.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-encontros-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
require("./mestre-falso");

const prompts = [];
const falso = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://openrouter.ai/api/v1/chat")) prompts.push(JSON.parse(opts.body).messages.map((x) => x.content).join("\n"));
  return falso(url, opts);
};
const { server, db } = require("../server");
const E = require("../encontros");

let base, token;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });
async function post(rota, corpo) {
  const r = await fetch(base + rota, { method: "POST", headers: { "Content-Type": "application/json", "x-app-versao": "2", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(corpo) });
  const d = await r.json();
  assert.equal(r.status, 200, JSON.stringify(d));
  return d;
}
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  token = (await post("/api/auth/registrar", { nome: "Ana", email: "ana@encontros.br", senha: "senha123" })).token;
});
async function novaMesa() {
  const { codigo } = await post("/api/mesa/criar", { nome: "Ana" });
  await post("/api/salvar-ficha", { codigo, ficha: { nome: "Ana", raca: "Humano", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 }, ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado", bonus: 5, dano: "1d8+3" }] } });
  await post("/api/comecar-aventura", { codigo });
  return codigo;
}
const lutas = (codigo) => JSON.parse(db.prepare("SELECT lutas FROM mesas WHERE codigo = ?").get(codigo).lutas || "null");
const sugeridos = (p) => p.match(/Escolha 1 ou 2 destes tipos, os que melhor servirem à história: (.+?)\. Se a cena/)[1].split(", ").map((x) => x.replace(/ \(.*/, "").replace(/, em bando\)$/, "")).filter((x) => x !== "em bando)");
const agir = async (codigo, texto) => { await post("/api/agir", { codigo, texto }); return prompts.at(-1); };

test("o contexto traz os tipos sorteados e o que não repetir; a luta fica guardada e a espécie não volta", async () => {
  const codigo = await novaMesa();
  assert.ok(prompts.some((p) => /CRIAR O ARCO/.test(p) && /use de 2 a 4 destas/.test(p)), "o arco recebe criaturas sorteadas");
  let p = await agir(codigo, "Olho em volta da praça.");
  assert.equal(sugeridos(p).length, 6, p.match(/INIMIGOS DA PRÓXIMA LUTA.*/)?.[0]);
  assert.match(p, /PARA NÃO SE REPETIR/);
  assert.doesNotMatch(p, /undefined|NaN/);
  assert.equal(lutas(codigo), null);

  p = await agir(codigo, "Sigo os rastros do goblin.");
  assert.deepEqual(lutas(codigo), [{ n: 1, tipos: ["goblin"] }]);

  db.prepare("UPDATE mesas SET combate = NULL, rolagem = NULL, processando = NULL WHERE codigo = ?").run(codigo);
  for (let i = 0; i < 30; i++) db.prepare("INSERT INTO log (codigo, tipo, texto, t) VALUES (?, 'roll', ?, ?)").run(codigo, `Rolagem ${i}`, Date.now());
  p = await agir(codigo, "Olho em volta outra vez.");
  assert.match(p, /JÁ ENFRENTADOS nas últimas lutas .*: goblin\./);
  assert.ok(!sugeridos(p).some((t) => E.especie(t) === "goblin"));
  assert.match(p, /MESTRE: Dois goblins saltam das sombras!/, "a narração da luta continua à vista");
  assert.equal((p.match(/\(roll\)/g) || p.match(/Rolagem \d+/g)).length <= 8, true);
});

test("mesa antiga, sem a memória de lutas: vale o bestiário que ela já tem", async () => {
  const codigo = await novaMesa();
  db.prepare("UPDATE mesas SET lutas = NULL, bestiario = ? WHERE codigo = ?").run(JSON.stringify({ lobo: { nome: "Lobo", vistos: 4 }, bandido: { nome: "Bandido", vistos: 2 } }), codigo);
  const p = await agir(codigo, "Olho em volta.");
  assert.match(p, /JÁ ENFRENTADOS.*: Lobo, Bandido\./);
  assert.ok(!sugeridos(p).some((t) => ["lobo", "bandido"].includes(E.especie(t))));
});

test("MESTRE_VARIEDADE=0 volta ao contexto de antes", async () => {
  const codigo = await novaMesa();
  process.env.MESTRE_VARIEDADE = "0";
  try { assert.doesNotMatch(await agir(codigo, "Olho em volta."), /INIMIGOS DA PRÓXIMA LUTA|PARA NÃO SE REPETIR/); } finally { delete process.env.MESTRE_VARIEDADE; }
});
