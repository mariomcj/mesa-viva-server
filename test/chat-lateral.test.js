/**
 * Mapa ampliado da TV: as últimas ações à esquerda e as últimas narrações à direita, cada lado com o seu botão.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "public", "projecao.html"), "utf8");

test("os dois lados do chat existem e só aparecem no mapa ampliado", () => {
  assert.ok(html.includes('id="chatAcoes" class="chatLado esq"'));
  assert.ok(html.includes('id="chatNarr" class="chatLado dir"'));
  assert.match(html, /\.chatLado \{ display: none; \}/);
  assert.match(html, /#palco\.mapaGrande \.chatLado\.ativo \{ display: flex;/);
});

test("um botão para cada lado, com tecla, e a escolha guardada na TV", () => {
  assert.ok(html.includes('id="chatAcoesBt"') && html.includes('id="chatNarrBt"'));
  assert.ok(html.includes("mesaviva.projecao.chatAcoes") && html.includes("mesaviva.projecao.chatNarr"));
  assert.ok(html.includes("k === 'a'") && html.includes("k === 't'"));
});

test("sem espaço ao lado do mapa, o chat passa por cima sem fundo; com o chat ligado o mapa encolhe até 15%", () => {
  assert.match(html, /#palco\.mapaGrande \.chatLado\.sobre \.msg \{ background: transparent;/);
  assert.ok(html.includes("Math.floor(lado * 0.85)"));
  assert.ok(html.includes("function medirChats("));
});

test("as ações vêm do combate atual; as narrações são as últimas do Mestre", () => {
  assert.ok(html.includes("indexOf('Combate!') === 0"));
  assert.ok(html.includes("l.tipo !== 'narr'") && html.includes("l.tipo === 'narr'"));
});
