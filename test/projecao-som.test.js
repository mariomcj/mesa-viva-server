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

function carregar({ guardado = null, comVoz = true, vozes = null, voz = null } = {}) {
  const tocados = [], falas = [], ouvintes = {};
  class Audio {
    constructor(src) { this.src = src; this.volume = 1; this.paused = true; this.loop = false; }
    cloneNode() { const a = new Audio(this.src); return a; }
    play() { this.paused = false; tocados.push(`${path.basename(this.src)}@${this.volume.toFixed(2)}`); return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const loja = { "mesaviva.projecao.som": guardado, "mesaviva.projecao.voz": voz };
  const janela = {
    Audio,
    localStorage: { getItem: (k) => loja[k] ?? null, setItem: (k, v) => { loja[k] = v; } },
    setInterval, clearInterval,
  };
  if (comVoz) {
    janela.SpeechSynthesisUtterance = function (t) { this.text = t; };
    janela.speechSynthesis = { speaking: false, getVoices: () => vozes || [{ name: "Voz Feminina", lang: "pt-BR" }, { name: "Microsoft Antonio Online (Natural)", lang: "pt-BR" }, { name: "Guy", lang: "en-US" }],
      speak: (u) => falas.push({ t: u.text, lang: u.lang, voz: u.voice?.name }), cancel: () => falas.push("cancelou") };
  }
  const documento = { addEventListener: (t, f) => { ouvintes[t] = f; } };
  vm.runInNewContext(fs.readFileSync(path.join(PUBLIC, "projecao-som.js"), "utf8"), { window: janela, document: documento, ...janela });
  return { S: janela.ProjecaoSom, tocados, falas, loja, clicar: () => ouvintes.pointerdown() };
}

test("projeção com som: cada efeito tem o arquivo em public/sons, com a mesma escolha de som do app", () => {
  const { S } = carregar();
  for (const arq of [...Object.values(S.ARQUIVOS), ...Object.values(S.FAIXAS)]) assert.ok(fs.existsSync(path.join(PUBLIC, "sons", arq)), arq);
  for (const nome of Object.keys(S.GOLPES)) for (let v = 1; v <= S.VERSOES; v++) assert.ok(fs.existsSync(path.join(PUBLIC, "sons", "golpes", `${nome}_${v}.mp3`)), `${nome}_${v}`);
  // toda forma que o servidor manda tem um som de saída e um de chegada que existem
  const AN = require("../animacoes");
  for (const [tipo, formas] of Object.entries(AN.FORMAS)) for (const forma of [...formas, ""]) for (const elemento of [undefined, "fogo", "gelo", "raio", "veneno", "luz", "sombra"]) {
    const g = { tipo, forma, elemento };
    for (const n of [S.saida(g, forma), ...S.chegada(g, forma, true, true), ...S.chegada(g, forma, false, false)]) assert.ok(n in S.GOLPES, `${tipo} ${forma} ${elemento}: ${n}`);
  }
  // (as listas nascem no navegador de mentira: comparar como texto)
  const chega = (g, acertou = true, critico = false) => S.chegada(g, g.forma, acertou, critico).join("+");
  assert.equal(S.saida({ tipo: "corpo" }, "lamina"), "golpe_lamina");
  assert.equal(S.saida({ tipo: "distancia" }, "tiro"), "golpe_tiro");
  assert.equal(S.saida({ tipo: "magia" }, "bola"), "magia_fogo");
  assert.equal(S.saida({ tipo: "magia", elemento: "gelo" }, "raio"), "magia_gelo");
  assert.equal(S.saida({ tipo: "corpo" }, "toque"), "magia_arcana");
  assert.equal(chega({ tipo: "magia", forma: "bola" }, false), "errou");
  assert.equal(chega({ tipo: "corpo", forma: "lamina" }), "acerto_corte");
  assert.equal(chega({ tipo: "corpo", forma: "lamina", material: "metal" }, true, true), "acerto_metal+critico");
  assert.equal(chega({ tipo: "distancia", forma: "flecha", material: "osso" }), "acerto_osso");
  assert.equal(chega({ tipo: "corpo", forma: "lamina", material: "metal", elemento: "fogo" }), "acerto_fogo", "a lâmina em chamas queima");
  assert.equal(chega({ tipo: "corpo", forma: "pesada", material: "metal" }), "acerto_pesado");
  assert.equal(chega({ tipo: "magia", forma: "relampago" }), "acerto_raio");
  assert.equal(chega({ tipo: "magia", forma: "misseis" }), "acerto_arcano");
  // o ataque começa antes, para terminar junto com o acerto; no mapa 3D a corda do arco soa quando a flecha sai
  assert.equal(S.atraso("golpe_lamina", "lamina", 525, false), 305);
  assert.equal(S.atraso("golpe_lamina", "lamina", 100, true), 0);
  assert.equal(S.atraso("golpe_flecha", "flecha", 400, true), 400);
  assert.equal(S.atraso("golpe_flecha", "flecha", 525, false), 265);
  assert.equal(S.doEfeito("cura"), "cura");
  assert.equal(S.doEfeito("sono"), "magia_arcana");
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
  for (let i = 0; i < 6; i++) S.golpe("acerto_corte");
  S.golpe("nome-que-nao-existe");
  const cortes = tocados.splice(3);
  assert.equal(cortes.length, 6);
  for (const [i, c] of cortes.entries()) { assert.match(c, /^acerto_corte_[123]\.mp3@0\.80$/); assert.notEqual(c, cortes[i - 1], "não repete a versão"); }
  S.narrar("O *lobo* uiva. Os goblins correm!", "pt");
  assert.deepEqual(falas, ["cancelou", { t: "O lobo uiva. Os goblins correm!", lang: "pt-BR", voz: "Microsoft Antonio Online (Natural)" }]);
  assert.equal(S.alternar("efeitos"), false);
  S.efeito("golpe"); S.golpe("critico");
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

test("voz da narração: a de homem vem antes, com sotaque daqui, e a troca pelo menu fica guardada", () => {
  const pt = (...n) => n.map((name) => ({ name, lang: /Portugal/.test(name) ? "pt-PT" : "pt-BR" }));
  const primeira = (vozes, idioma = "pt") => carregar({ vozes }).S.vozes(idioma)[0]?.name;
  assert.equal(primeira(pt("Google português do Brasil", "Microsoft Maria - Portuguese (Brazil)", "Microsoft Daniel - Portuguese (Brazil)")), "Microsoft Daniel - Portuguese (Brazil)", "Chrome no Windows");
  assert.equal(primeira(pt("Microsoft Francisca Online (Natural) - Portuguese (Brazil)", "Microsoft Daniel - Portuguese (Brazil)", "Microsoft Antonio Online (Natural) - Portuguese (Brazil)")), "Microsoft Antonio Online (Natural) - Portuguese (Brazil)", "Edge");
  assert.equal(primeira(pt("Microsoft Duarte Online (Natural) - Portuguese (Portugal)", "Google português do Brasil")), "Google português do Brasil", "o sotaque daqui pesa mais");
  assert.equal(primeira([{ name: "Portuguese female", lang: "pt-BR" }, { name: "Portuguese male", lang: "pt_BR" }]), "Portuguese male");
  assert.equal(primeira([{ name: "Google US English", lang: "en-US" }, { name: "Microsoft David - English (United States)", lang: "en-US" }], "en"), "Microsoft David - English (United States)");
  assert.equal(primeira([{ name: "Guy", lang: "en-US" }]), undefined);
  const vozes = pt("Microsoft Maria - Portuguese (Brazil)", "Microsoft Daniel - Portuguese (Brazil)"), { S, falas, loja, clicar } = carregar({ vozes }); clicar();
  assert.equal(S.nomeDaVoz("pt"), "Daniel"); S.trocarVoz("pt"); assert.equal(S.nomeDaVoz("pt"), "Maria"); assert.equal(falas.at(-1).voz, vozes[0].name, "diz uma frase com a voz nova");
  assert.equal(carregar({ vozes, voz: loja["mesaviva.projecao.voz"] }).S.nomeDaVoz("pt"), "Maria"); assert.equal(carregar({ vozes: vozes.slice(1), voz: loja["mesaviva.projecao.voz"] }).S.nomeDaVoz("pt"), "Daniel", "a voz guardada sumiu: volta à melhor");
  S.trocarVoz("pt"); assert.equal(S.nomeDaVoz("pt"), "Daniel");
});

test("o endereço do projecao-som.js leva a versão do conteúdo (o Cloudflare guarda por horas)", () => {
  const js = fs.readFileSync(path.join(PUBLIC, "projecao-som.js"), "utf8").replace(/\r\n/g, "\n");
  const versao = require("node:crypto").createHash("sha256").update(js).digest("hex").slice(0, 8);
  assert.ok(fs.readFileSync(path.join(PUBLIC, "projecao.html"), "utf8").includes(`/projecao-som.js?v=${versao}"`), `use ?v=${versao}`);
});
