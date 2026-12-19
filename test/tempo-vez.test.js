/**
 * A barra do herói da vez na TV (mapa ampliado): o servidor manda o relógio da vez e a tela esvazia a barra.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const AU = require("../ausente");
const R = require("../regras");

const combate = (extra) => ({ rodada: 2, vez: 1, inicioVez: 1_000_000, ordem: [{ tipo: "inimigo", id: "g1" }, { tipo: "pj", id: "u1" }], inimigos: [], ...extra });

test("vez de um jogador com a IA ligada: o tempo da mesa", () => {
  assert.deepEqual(AU.tempoDaVez(combate(), { iaAusente: 1, iaAusenteMin: 15 }, R.vezAtual), { uid: "u1", inicio: 1_000_000, total: 15 * 60_000, ia: true });
  assert.equal(AU.tempoDaVez(combate(), {}, R.vezAtual).total, 30 * 60_000, "mesa antiga: o padrão, 30 min");
});

test("IA desligada: os 10 min depois dos quais a vez pode passar", () => {
  assert.deepEqual(AU.tempoDaVez(combate(), { iaAusente: 0 }, R.vezAtual), { uid: "u1", inicio: 1_000_000, total: AU.TEMPO_VEZ_MS, ia: false });
  assert.equal(AU.TEMPO_VEZ_MS, 600_000);
});

test("pausado: a barra para onde estava", () => {
  const tv = AU.tempoDaVez(combate({ pausado: true, pausadoEm: 1_000_000 + 90_000 }), {}, R.vezAtual);
  assert.equal(tv.parado, 90_000);
});

test("vez do inimigo, sem combate ou sem o começo da vez: nada", () => {
  assert.equal(AU.tempoDaVez(combate({ vez: 0 }), {}, R.vezAtual), null);
  assert.equal(AU.tempoDaVez(null, {}, R.vezAtual), null);
  assert.equal(AU.tempoDaVez(combate({ inicioVez: 0 }), {}, R.vezAtual), null);
});

test("a TV tem a barra, só no mapa ampliado", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "public", "projecao.html"), "utf8");
  assert.ok(html.includes('id="barraVez"'));
  assert.match(html, /#palco\.mapaGrande #barraVez\.ativa \{ display: flex;/);
  assert.ok(html.includes("function desenharBarraVez(e)"));
});
