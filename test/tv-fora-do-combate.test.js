// A TV deitada fora do combate: o palco (masmorra em 3D ou mapa) em destaque, a narração embaixo e o grupo ao lado.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "projecao.html"), "utf8").replace(/\r\n/g, "\n");
const bloco = html.slice(html.indexOf("  @media (min-aspect-ratio: 1/1) {", html.indexOf("Fora do combate, tela deitada: palco")), html.indexOf("/* Piso de leitura"));

test("o arranjo novo só vale fora do combate e com a tela deitada", () => {
  assert.ok(bloco.length > 2000);
  assert.match(bloco, /@media \(min-aspect-ratio: 1\/1\) \{/);
  const regras = bloco.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes[\s\S]*$/, "").match(/[^{}]+(?=\{)/g).map((r) => r.trim()).filter((r) => r && !r.startsWith("@media"));
  for (const r of regras) for (const s of r.split(/,\s*(?=#)/)) assert.ok(s.includes(":not(.batalha)"), s);
});

test("o palco fica com a altura que sobra da narração, com ou sem mapa do mundo", () => {
  assert.match(bloco, /#masmorra \{[^}]*bottom: calc\(var\(--alturaBaixo, 30vh\) \+ var\(--u\) \* 3\.2\);/);
  const f = html.slice(html.indexOf("function arrumarMundo(e, primeira) {"), html.indexOf("function mostrarMundo()"));
  assert.ok(f.indexOf("observe($('#baixo'))") > 0 && f.indexOf("observe($('#baixo'))") < f.indexOf("if (v) {"), "mede o rodapé mesmo sem mapa do mundo");
  assert.match(bloco, /#eventos \{ position: absolute;/); assert.match(bloco, /#situacao \{ position: absolute;/);
});

test("a narração comprida diminui a letra e vira a página: nada fica cortado", () => {
  const f = html.slice(html.indexOf("function caberNarracao()"), html.indexOf("// ── Narração, eventos e situação ──"));
  assert.ok(f.includes("classList.add('longa')") && f.includes("t.scrollTop + t.clientHeight >= t.scrollHeight"));
  assert.match(bloco, /#narracao \{[^}]*max-height: none;/);
  assert.equal(html.match(/caberNarracao\(\);/g).length, 2, "depois do grupo e a cada narração nova");
});

test("até 6 personagens numa coluna só; mais que isso, duas", () => {
  const f = html.slice(html.indexOf("function caberSemCombate(caixa)"), html.indexOf("function caberNarracao()"));
  assert.ok(f.includes("n <= 6 && tenta(") && f.includes("caixa.classList.add('semClasse')") && f.includes("palco.classList.add('grupoDuplo')"));
});
