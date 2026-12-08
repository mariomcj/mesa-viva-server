/**
 * Mesa com até 10 jogadores e encontros de até 13 inimigos (~1,3 por jogador). Servidor de verdade, banco temporário.
 */
"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-mesa10-"));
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
const MP = require("../mapa");

let base;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function post(rota, corpo, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: "POST", headers, body: JSON.stringify(corpo) });
  return { st: r.status, d: await r.json() };
}

test("a mesa aceita até 10 jogadores; o 11º recebe \"Mesa cheia\"", async () => {
  const contas = [];
  for (let i = 0; i < 11; i++) {
    const r = await post("/api/auth/registrar", { nome: `Jogador ${i + 1}`, email: `j${i}@mesa10.br`, senha: "senha123" });
    assert.equal(r.st, 200, JSON.stringify(r.d));
    contas.push(r.d.token);
  }
  const { d } = await post("/api/mesa/criar", { nome: "Jogador 1" }, contas[0]);
  for (let i = 1; i < 10; i++) {
    const r = await post(`/api/mesa/entrar/${d.codigo}`, { nome: `Jogador ${i + 1}` }, contas[i]);
    assert.equal(r.st, 200, `jogador ${i + 1}: ${JSON.stringify(r.d)}`);
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM membros WHERE codigo = ?").get(d.codigo).c, 10);
  const r = await post(`/api/mesa/entrar/${d.codigo}`, { nome: "Jogador 11" }, contas[10]);
  assert.deepEqual([r.st, r.d.error], [409, "Mesa cheia (10 jogadores)."]);
  // quem já é membro continua entrando com a mesa cheia
  assert.equal((await post(`/api/mesa/entrar/${d.codigo}`, { nome: "Jogador 5" }, contas[4])).st, 200);
});

test("encontro: ~1,3 inimigo por jogador, até 13; 10 jogadores e 13 inimigos cabem no mapa", () => {
  const lobo = [{ nome: "Lobo", pv: 7, ca: 12 }];
  assert.deepEqual([1, 4, 6, 8, 10].map((n) => R.escalarEncontro(lobo, n, 1).length), [1, 5, 8, 10, 13]);
  assert.equal(R.MAX_INIMIGOS, 13);
  const muitos = Array.from({ length: 20 }, (_, i) => ({ nome: `Orc ${i}`, pv: 10 + i, ca: 13 }));
  assert.equal(R.escalarEncontro(muitos, 10, 1).length, 13, "a IA mandou 20: ficam os 13 mais fortes");
  const nomes = R.escalarEncontro(lobo, 10, 1).map((i) => i.nome);
  assert.equal(new Set(nomes).size, 13);
  assert.equal(nomes.at(-1), "Lobo XIII");

  const jogadores = Array.from({ length: 10 }, (_, i) => R.normalizarFicha({ nome: `J${i}`, classe: "Guerreiro" }, `u${i}`));
  const inimigos = R.escalarEncontro(lobo, 10, 1);
  const c = R.iniciarCombate(jogadores, inimigos);
  MP.prepararCombate(c, {}, { cena: "floresta", inimigosIA: inimigos });
  const casas = Object.values(c.posicoes).map((p) => `${p.x},${p.y}`);
  assert.equal(c.ordem.length, 23);
  assert.equal(casas.length, 23);
  assert.equal(new Set(casas).size, 23, "cada um na sua casa");
});
