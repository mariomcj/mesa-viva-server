/**
 * Melhorias de leitura e de uso da TV: fim da aventura, condições por nome, relógio no combate, rede que cai,
 * muitos heróis no combate, letra mínima e menu pelo controle remoto.
 */
"use strict";
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-tv-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
require("./mestre-falso");
const { server, db } = require("../server");
const R = require("../regras");
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

const html = fs.readFileSync(path.join(__dirname, "..", "public", "projecao.html"), "utf8");
const pronto = new Promise((ok) => (server.listening ? ok() : server.listen(0, "127.0.0.1", ok)));

async function mesaNaTv(codigo, campos) {
  await pronto;
  const chave = crypto.randomBytes(8).toString("hex"), t = Date.now(), id = codigo + "A";
  const c = { codigo, dono: "u1", fase: "jogo", cena: "Cais", tema: "classico", idioma: "pt", criadaEm: t, ...campos };
  const k = Object.keys(c);
  db.prepare(`INSERT INTO mesas (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`).run(...Object.values(c));
  db.prepare("INSERT INTO projecoes (id, chave, codigo, por, criadaEm, vistaEm) VALUES (?, ?, ?, 'u1', ?, ?)").run(id, crypto.createHash("sha256").update(chave).digest("hex"), codigo, t, t);
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api/projecao/${id}/estado`, { headers: { "x-projecao-chave": chave } });
  assert.equal(r.status, 200);
  return (await r.json()).mesa;
}
const ARCO = JSON.stringify({ titulo: "O Sino de São Telmo", premissa: "SEGREDO", vilao: { nome: "SEGREDO", motivacao: "SEGREDO" }, desfechos: ["SEGREDO"],
  atos: [1, 2, 3].map((n) => ({ nome: `Ato ${n}`, objetivo: "x", segredo: "SEGREDO", cenas: ["SEGREDO"] })) });

test("a TV recebe o fim da aventura (título e destinos), sem nenhum segredo do arco", async () => {
  const semDestino = await mesaNaTv("FMAAA", { arco: ARCO, ato: 3, arcoConcluido: 1 });
  assert.deepEqual(semDestino.fim, { titulo: "O Sino de São Telmo", personagens: [] });
  const m = await mesaNaTv("FMBBB", { arco: ARCO, ato: 3, arcoConcluido: 1, epilogo: JSON.stringify({ geral: "g", personagens: [{ nome: "Ana", destino: "Abriu uma escola." }] }) });
  assert.deepEqual(m.fim.personagens, [{ nome: "Ana", destino: "Abriu uma escola." }]);
  assert.equal(JSON.stringify(m).includes("SEGREDO"), false);
});

test("sem fim: história em andamento, no saguão ou com epílogo ilegível não quebra a tela", async () => {
  assert.equal((await mesaNaTv("FMCCC", { arco: ARCO, ato: 2, arcoConcluido: 0 })).fim, null);
  assert.equal((await mesaNaTv("FMDDD", { fase: "lobby", arcoConcluido: 1 })).fim, null);
  assert.deepEqual((await mesaNaTv("FMEEE", { arco: ARCO, arcoConcluido: 1, epilogo: "{quebrado" })).fim.personagens, []);
});

test("toda condição do jogo tem nome em português e em inglês na TV", () => {
  const mapa = html.slice(html.indexOf("var NOME_STATUS"), html.indexOf("var NOME_ELEMENTO"));
  for (const s of R.STATUS || ["envenenado", "abencoado", "orientado", "escudo", "adormecido", "veloz", "lento", "preso", "oculto", "infundido", "marcado", "focado", "iludido", "blindado"]) {
    assert.match(mapa, new RegExp(`\\b${s}: \\['[^']+', '[^']+'\\]`), s);
  }
});

test("rede que cai: o vínculo só é esquecido quando o servidor diz que acabou (404)", () => {
  const f = html.slice(html.indexOf("function voltarParaMesa("), html.indexOf("})();\n</script>"));
  assert.ok(f.includes("r.st === 404 || (r.st === 200 && !r.d.pareada)"));
  assert.ok(f.includes("if (r.st !== 200) { insistir(); return; }") && f.includes(".catch(insistir)"));
  assert.equal(html.includes(".catch(novaSessao)"), false);
  assert.ok(html.includes('id="semRede" role="status"'));
});

test("letra mínima de 1,5u (30 px em 1920), menu com nome, setas do controle e inimigos sempre à vista", () => {
  assert.match(html, /#palco#palco#palco \.sub[\s\S]*?font-size: calc\(var\(--u\) \* 1\.5\); \}/);
  assert.ok(html.includes("/^arrow(up|down|left|right)$/.test(k)") && html.includes("tr('Opções', 'Options')"));
  assert.ok(html.includes("function esconderSobra(caixa, sobra)"));
  assert.match(html, /#palco\.batalha #chips\.comRelogio \{ display: flex;/);
});
