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

test("retrato do herói da vez: transparente no canto, beiradas apagadas pela máscara radial, troca devagar", () => {
  assert.ok(html.includes('<div id="retratoVez" aria-hidden="true"></div>'));
  assert.match(html, /#palco\.mapaGrande #retratoVez \{ display: block;/);
  assert.match(html, /mask-image: radial-gradient\(ellipse 50% 50% at 42% 40%,[^;]*transparent 100%\)/);
  assert.match(html, /#retratoVez \.rvCamada \{[^}]*transition: opacity 1\.2s/);
  assert.ok(html.includes("function desenharRetratoVez(e)"));
  assert.match(html, /\.chatLado\.esq\.ativo \{ top: calc\(var\(--rv\) \* \.8\); \}/, "o chat da esquerda começa logo abaixo do retrato");
});

test("a placa da rodada vai para o meio do topo (o canto é do retrato) e os botões ficam num menu com ícone", () => {
  assert.match(html, /#palco\.mapaGrande #placaVez \{ display: block; position: absolute; left: 50%; transform: translateX\(-50%\);/);
  assert.ok(html.includes('<button id="menuBt" type="button" aria-expanded="false" aria-controls="botoes">'));
  assert.match(html, /#botoes \{[^}]*flex-direction: column;[^}]*visibility: hidden;/, "menu em coluna, fechado não recebe clique");
  assert.match(html, /#botoes\.aberto, #botoes\.mostra \{ opacity: 1; visibility: visible; \}/);
  assert.equal(html.includes("body:hover #botoes"), false, "o mouse parado na TV não mostra mais os botões");
  assert.ok(html.includes("k === 'b'") && html.includes("function alternarMenu("));
});

test("fora do combate, os cartões do grupo encolhem até caberem todos (e passam a duas colunas se precisar)", () => {
  assert.match(html, /#palco:not\(\.batalha\) #grupo \{ --eg: 1; bottom: calc\(var\(--u\) \* 2\); overflow: hidden;/);
  assert.match(html, /#palco:not\(\.batalha\) #grupo\.duasCol \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(html, /#palco:not\(\.batalha\) #grupo \.retrato \{ width: calc\(var\(--u\) \* 4\.6 \* var\(--eg\)\);/);
  assert.ok(html.includes("function caberSemCombate(caixa)"));
  assert.ok(html.includes("if (!palco.classList.contains('batalha')) { caberSemCombate(caixa); return; }"));
});

test("o chat dos lados se refaz quando um combate novo começa (não fica vazio)", () => {
  assert.ok(html.includes("c.textContent = ''; c._vistos = null; delete c.dataset.ids;"));
});
