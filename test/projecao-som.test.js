/**
 * Som da projeção na TV (public/projecao-som.js): os arquivos existem, o som de cada golpe é o mesmo do app,
 * a narração é dividida em frases curtas e nada toca antes do primeiro clique. Roda o script num navegador de mentira.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const PUBLIC = path.join(__dirname, "..", "public");

function carregar({ guardado = null, comVoz = true } = {}) {
  const tocados = [], falas = [], ouvintes = {};
  class Audio {
    constructor(src) { this.src = src; this.volume = 1; this.paused = true; this.loop = false; }
    cloneNode() { const a = new Audio(this.src); return a; }
    play() { this.paused = false; tocados.push(`${path.basename(this.src)}@${this.volume.toFixed(2)}`); return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const loja = { "mesaviva.projecao.som": guardado };
  const janela = {
    Audio,
    localStorage: { getItem: (k) => loja[k] ?? null, setItem: (k, v) => { loja[k] = v; } },
    setInterval, clearInterval,
  };
  if (comVoz) {
    janela.SpeechSynthesisUtterance = function (t) { this.text = t; };
    janela.speechSynthesis = { speaking: false, getVoices: () => [{ name: "Voz Feminina", lang: "pt-BR" }, { name: "Microsoft Antonio Online (Natural)", lang: "pt-BR" }, { name: "Guy", lang: "en-US" }],
      speak: (u) => falas.push({ t: u.text, lang: u.lang, voz: u.voice?.name }), cancel: () => falas.push("cancelou") };
  }
  const documento = { addEventListener: (t, f) => { ouvintes[t] = f; } };
  vm.runInNewContext(fs.readFileSync(path.join(PUBLIC, "projecao-som.js"), "utf8"), { window: janela, document: documento, ...janela });
  return { S: janela.ProjecaoSom, tocados, falas, loja, clicar: () => ouvintes.pointerdown() };
}

test("projeção com som: cada efeito tem o arquivo em public/sons, com a mesma escolha de som do app", () => {
  const { S } = carregar();
  for (const arq of [...Object.values(S.ARQUIVOS), ...Object.values(S.FAIXAS)]) assert.ok(fs.existsSync(path.join(PUBLIC, "sons", arq)), arq);
  assert.equal(S.somDoAtaque("corpo", "lamina"), "ataqueCorpo");
  assert.equal(S.somDoAtaque("distancia", "tiro"), "ataqueTiro");
  assert.equal(S.somDoAtaque("magia", "bola"), "ataqueMagia");
  assert.equal(S.somDoImpacto(false, "fogo", "bola"), "esquiva");
  assert.equal(S.somDoImpacto(true, "gelo", ""), "impactoGelo");
  assert.equal(S.somDoImpacto(true, "", "relampago"), "impactoRaio");
  assert.equal(S.somDoImpacto(true, "", "mordida"), "impactoPesado");
  assert.equal(S.somDoImpacto(true, "", "lamina"), "impacto");
  assert.equal(S.somDoEfeito("cura"), "cura");
  assert.equal(S.somDoEfeito("sono"), "ataqueMagia");
  const longa = Array.from({ length: 12 }, (_, i) => `Frase número ${i + 1} da narração, com algumas palavras a mais.`).join(" ");
  const partes = S.pedacos(longa);
  assert.ok(partes.length > 1 && partes.every((p) => p.length <= 230), JSON.stringify(partes.map((p) => p.length)));
  assert.equal(partes.join(" "), longa);
});

test("projeção com som: nada toca antes do clique; depois, música, efeitos e narração, e cada um desliga sozinho", () => {
  const { S, tocados, falas, loja, clicar } = carregar();
  S.musica(true); S.efeito("golpe"); S.narrar("O lobo uiva.", "pt");
  assert.deepEqual([tocados, falas], [[], []], "antes do primeiro clique, silêncio");
  clicar();
  assert.deepEqual(tocados, ["combate_geral.ogg@0.22"], "o clique libera a música que já devia tocar");
  S.efeito("golpe"); S.efeito("rolagem");
  assert.deepEqual(tocados.slice(1), ["golpe.wav@0.80", "rolagem.wav@0.85"]);
  S.narrar("O *lobo* uiva. Os goblins correm!", "pt");
  assert.deepEqual(falas, ["cancelou", { t: "O lobo uiva. Os goblins correm!", lang: "pt-BR", voz: "Microsoft Antonio Online (Natural)" }]);
  assert.equal(S.alternar("efeitos"), false);
  S.efeito("golpe");
  assert.equal(tocados.length, 3, "efeitos desligados");
  S.alternar("narracao");
  S.narrar("De novo.", "pt");
  assert.ok(!falas.some((f) => f.t === "De novo."), "narração desligada");
  assert.deepEqual(JSON.parse(loja["mesaviva.projecao.som"]), { efeitos: false, musica: true, narracao: false });
});

test("projeção com som: a escolha guardada vale ao abrir; sem voz no navegador, a narração fica indisponível", () => {
  const a = carregar({ guardado: JSON.stringify({ efeitos: true, musica: false, narracao: true }) });
  a.clicar(); a.S.musica(true);
  assert.deepEqual(a.tocados, [], "música desligada nesta TV");
  const b = carregar({ comVoz: false });
  assert.equal(b.S.disponivel("narracao"), false);
  assert.equal(b.S.ligado("narracao"), false);
  assert.equal(b.S.alternar("narracao"), false);
  assert.equal(b.S.disponivel("efeitos"), true);
});

test("projeção com som: a música do combate é a do lugar da luta, e troca quando o lugar muda", () => {
  const { S, tocados, clicar } = carregar();
  clicar();
  S.musica(true, "floresta");
  S.musica(true, "floresta");
  S.musica(true, "masmorra");
  S.musica(false, "masmorra");
  S.musica(true, "lugar-estranho");
  assert.deepEqual(tocados, ["combate_floresta.ogg@0.22", "combate_masmorra.ogg@0.22", "combate_geral.ogg@0.22"]);
});
