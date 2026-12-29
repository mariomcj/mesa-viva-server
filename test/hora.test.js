/** A hora do dia contada pela narração (hora.js): é o que deixa o mapa 3D escuro quando a história diz que é madrugada. */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const H = require("../hora");
const diz = (f, fora = true) => { const r = H.periodoNarrado(f, { foraDeCasa: fora }); return r.periodo + (r.periodo && r.clara ? "!" : ""); };   // "!" = frase clara, vale mais que o campo do Mestre

test("frases claras dizem a hora, em português e inglês", () => {
  for (const [f, q] of [["É madrugada e a cidade está escura.", "madrugada!"], ["A madrugada avança, e as ruas estão desertas.", "madrugada!"], ["As ruas estão mergulhadas na escuridão da madrugada.", "madrugada!"], ["São três da manhã.", "madrugada!"],
    ["É de madrugada, e a escuridão cobre a cidade.", "madrugada!"], ["In the dead of night, the streets are empty.", "madrugada!"], ["Já é noite quando vocês chegam.", "noite!"], ["Ainda é de noite.", "noite!"], ["O vento frio da noite os recebe.", "noite!"],
    ["The night air is cold.", "noite!"], ["A lua cheia ilumina o telhado.", "noite!"], ["O sol a pino castiga a praça.", "tarde!"], ["A noite cai. Horas depois, o sol nasce sobre a serra.", "manha!"], ["Durante a noite, o vento sopra.", "noite"], ["Vocês acordam de manhã.", "manha"]]) assert.equal(diz(f), q, f);
});
test("fala, nome próprio, comparação e outro dia não mudam a hora", () => {
  for (const f of ['O guarda diz: "a noite cai cedo aqui".', "— Boa noite, viajantes — diz o taverneiro.", "Vocês combinam de voltar amanhã à noite.", "Na noite passada, alguém roubou o sino.", "O manto é negro como a noite.", "Vocês entram na Taverna da Noite Eterna.", "Mais tarde, a porta range.",
    "É tarde demais para fugir.", "Todas as noites, o sino toca.", "Vocês precisam chegar antes da noite.", "Good night, he says."]) assert.equal(diz(f), "", f);
});
test("escuro só quer dizer noite para quem está ao ar livre", () => {
  assert.equal(diz("Está escuro lá fora."), "noite!"); assert.equal(diz("Está escuro aqui dentro.", false), "");
});
test("o período do Mestre: a frase clara corrige, a citação solta só completa, e o dia novo começa de manhã", () => {
  const p = (narracao, mandou, atual = "", mais = {}) => { const r = { narracao, ...(mandou == null ? {} : { periodo: mandou }), ...mais }; H.acertar(r, { atual, foraDeCasa: true }); return r.periodo ?? ""; };
  assert.equal(p("É madrugada na praça.", "tarde", "tarde"), "madrugada"); assert.equal(p("É madrugada na praça.", null, "tarde"), "madrugada");
  assert.equal(p("É madrugada na praça.", "noite"), "noite", "as duas são escuras: fica a do Mestre"); assert.equal(p("Durante a noite, o vento sopra.", "manha"), "manha"); assert.equal(p("Durante a noite, o vento sopra.", null, "madrugada"), "madrugada");
  assert.equal(p("Um cão late.", "Meia-noite"), "madrugada"); assert.equal(p("Um cão late.", "sei lá", "noite"), ""); assert.equal(p("Vocês dormem.", "noite", "noite", { novo_dia: true }), "");
  for (const r of [null, undefined, "x", [], {}]) H.acertar(r);
});
