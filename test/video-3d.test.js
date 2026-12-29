/**
 * video-3d.js sem servidor: o roteiro do vídeo 3D (golpes, quedas, destaques, ritmo e legendas), a vida de cada um no
 * quadro do golpe certo, a conferência do envio do celular e a mixagem.
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const V = require("../video-3d");

const dados = (extra = {}) => ({ pjs: [{ id: "u1", nome: "Lia" }, { id: "u2", nome: "Beto" }], inimigos: [{ id: "g1", nome: "Goblin 1" }, { id: "g2", nome: "Goblin 10" }], idioma: "pt", vitoria: true,
  mapa: { colunas: 10, linhas: 14, descricao: "Cripta antiga, com pilares caídos" }, ...extra });
const POS = { u1: [1, 9], u2: [3, 9], g1: [1, 8], g2: [4, 3] };
const q = (pv, logAte, pos = POS, cena) => ({ pos, pv, logAte, ...(cena ? { cena } : {}) });
const golpe = (id, de, alvo, d20, dano, d) => ({ id, tipo: "roll", texto: `${de} · Espada vs ${alvo}: ${d20}+5 = ${d20 + 5} vs CA 13`, res: dano ? `acertou, ${dano} de dano` : "errou", ok: !!dano, dados: JSON.stringify({ golpe: { forma: "corte" }, ...d }) });
const eventos = (r) => r.passos.flatMap((p) => p.eventos);

test("título e subtítulo: o nome curto do lugar e quem lutou", () => {
  assert.equal(V.tituloDoLugar("Cripta antiga, com pilares caídos"), "Cripta antiga");
  assert.equal(V.tituloDoLugar("rua estreita da vila — à noite"), "Rua estreita da vila");
  assert.ok(V.tituloDoLugar("Um salão enorme de pedra negra com colunas sem fim e teto alto").length <= 34);
  assert.equal(V.tituloDoLugar(""), "A batalha"); assert.equal(V.tituloDoLugar(null, true), "The battle");
  assert.equal(V.roteiro3d(dados(), [q({}, 1)], []).subtitulo, "Lia e Beto");
});

test("a vida entra no quadro do golpe, tenha sido gravada depois ou antes da linha do diário", () => {
  const cheia = { u1: 10, u2: 10, g1: 7, g2: 9 };
  // depois: o quadro 2 tem a linha e a vida antiga; a vida só muda no 4
  let qs = [q(cheia, 1), q(cheia, 2), q(cheia, 3), q({ ...cheia, g1: 0 }, 4)];
  let r = V.roteiro3d(dados(), qs, [golpe(2, "Lia", "Goblin 1", 15, 7)]);
  assert.deepEqual(eventos(r).map((e) => [e.para, e.pv.g1, e.derruba]), [["g1", 0, ["g1"]]]);
  assert.equal(r.passos.length, 1, "o quadro em que só a vida mudou some");
  // antes: a vida já caiu no quadro 2 e a linha chega no 3
  qs = [q(cheia, 1), q({ ...cheia, g1: 0 }, 1), q({ ...cheia, g1: 0 }, 2)];
  r = V.roteiro3d(dados(), qs, [golpe(2, "Lia", "Goblin 1", 15, 7)]);
  assert.deepEqual(eventos(r).map((e) => [e.para, e.derruba]), [["g1", ["g1"]]]);
  // dois golpes seguidos no mesmo alvo: cada um fica com a sua parte
  qs = [q(cheia, 1), q(cheia, 2), q({ ...cheia, g1: 4 }, 2), q({ ...cheia, g1: 4 }, 3), q({ ...cheia, g1: 0 }, 3)];
  r = V.roteiro3d(dados(), qs, [golpe(2, "Lia", "Goblin 1", 15, 3), golpe(3, "Beto", "Goblin 1", 12, 4)]);
  assert.deepEqual(eventos(r).map((e) => [e.de, e.pv.g1, e.derruba.length]), [["u1", 4, 0], ["u2", 0, 1]]);
  assert.equal(cheia.g1, 7, "os quadros de quem chamou não mudam");
});

test("destaques: crítico, queda, área e o golpe final, que é de quem perdeu; no máximo seis", () => {
  const pv = { u1: 10, u2: 10, g1: 7, g2: 30 };
  const qs = [q(pv, 1), q({ ...pv, g1: 0 }, 2), q({ ...pv, g1: 0, u2: 0 }, 3), q({ ...pv, g1: 0, u2: 0, g2: 0 }, 4), q({ ...pv, g1: 0, u2: 0, g2: 0 }, 5)];
  const logs = [golpe(2, "Lia", "Goblin 1", 20, 7), { id: 3, tipo: "roll", texto: "Goblin 10 ataca Beto: 15+4 = 19 vs CA 14 → acertou, 10 de dano — Beto cai", ok: false }, golpe(4, "Lia", "Goblin 10", 14, 30), golpe(5, "Lia", "Goblin 10", 3, 0)];
  let r = V.roteiro3d(dados(), qs, logs);
  assert.deepEqual(eventos(r).map((e) => [e.de, e.para, e.destaque]), [["u1", "g1", "critico"], ["g2", "u2", "forte"], ["u1", "g2", "final"], ["u1", "g2", undefined]], "o nome mais longo ganha: Goblin 10 não é o Goblin 1");
  assert.deepEqual(eventos(r).map((e) => e.legenda), ["Lia derruba Goblin 1!", "Goblin 10 derruba Beto!", "Lia derruba Goblin 10!", "Lia erra Goblin 10"]);
  assert.equal(r.resumo, "2 inimigos derrotados");
  r = V.roteiro3d(dados({ vitoria: false, idioma: "en" }), qs, logs);
  assert.equal(eventos(r).find((e) => e.destaque === "final").para, "u2", "numa derrota, a última queda dos heróis");
  assert.deepEqual([r.fim, eventos(r)[0].legenda], ["DEFEAT", "Lia takes down Goblin 1!"]);
  // área: todos os atingidos num golpe só
  const zona = { forma: "explosao", casas: [{ x: 1, y: 8 }, { x: 4, y: 3 }] };
  r = V.roteiro3d(dados(), [q(pv, 1), q({ ...pv, g1: 0, g2: 24 }, 3)], [golpe(2, "Lia", "Goblin 1", 12, 7, { zona }), { id: 3, tipo: "sys", texto: "Goblin 10 se esquiva em parte da área: 6 de dano." }]);
  assert.deepEqual(eventos(r)[0].danos, { g1: 7, g2: 6 }); assert.equal(eventos(r)[0].zona.casas.length, 2);
  const muitos = Array.from({ length: 21 }, (_, i) => q(pv, i + 1));
  r = V.roteiro3d(dados(), muitos, Array.from({ length: 20 }, (_, i) => golpe(i + 2, "Lia", "Goblin 10", 20, 5)));
  assert.equal(eventos(r).filter((e) => e.destaque).length, V.MAX_DESTAQUES);
});

test("quem foge ou se rende sai do mapa sem cair e não conta como derrotado", () => {
  const pv = { u1: 10, u2: 10, g1: 7, g2: 9 };
  const r = V.roteiro3d(dados(), [q(pv, 1), q({ ...pv, g1: 0 }, 2), q({ ...pv, g1: 0 }, 3), q({ ...pv, g1: 0, g2: 0 }, 4)],
    [golpe(2, "Lia", "Goblin 1", 12, 7), golpe(3, "Beto", "Goblin 10", 3, 0), { id: 4, tipo: "sys", texto: "Goblin 10 perde a coragem e foge do combate." }]);
  assert.deepEqual(eventos(r).at(-1), { tipo: "saida", de: "g2", rende: false, legenda: "Goblin 10 foge!" });
  assert.equal(r.resumo, "1 inimigo derrotado");
  assert.equal(eventos(r).find((e) => e.destaque === "final").para, "g1");
});

test("luta longa cabe em cerca de um minuto: acelera e pula os erros, nunca um destaque", () => {
  const pv = { u1: 10, u2: 10, g1: 7, g2: 400 };
  const qs = Array.from({ length: 121 }, (_, i) => q({ ...pv, g2: i === 120 ? 0 : 400 - i }, i + 1, { ...POS, u1: [i % 10, 9] }, { r: 1 + Math.floor(i / 12) }));
  const logs = Array.from({ length: 120 }, (_, i) => golpe(i + 2, "Lia", "Goblin 10", i === 119 ? 20 : i % 2 ? 3 : 12, i % 2 && i !== 119 ? 0 : 1));
  const r = V.roteiro3d(dados(), qs, logs);
  assert.ok(r.segundos <= V.ALVO_S + 2, `${r.segundos} s`); assert.ok(r.pulados > 0); assert.equal(r.velocidade, 3);
  assert.equal(eventos(r).at(-1).destaque, "final"); assert.equal(r.resumo, "11 rodadas · 1 inimigo derrotado");
  assert.ok(eventos(r).length >= 22, `sobram golpes, e não só andadas: ${eventos(r).length}`); assert.ok(r.passos.filter((p) => !p.eventos.length).length <= 1);
  const curta = V.roteiro3d(dados(), qs.slice(0, 6), logs);
  assert.equal(curta.pulados, 0); assert.equal(curta.velocidade, 1.5);
});

test("o cenário guardado vale; sem ele, sai do nome do lugar e da ficha", () => {
  const cena3d = { terreno: [{ x: 1, y: 1, tipo: "obstaculo" }], lugar: "masmorra", clima: "escuro", figuras: { u1: { raca: "elfo" } }, pvMax: { u1: 22 } };
  let r = V.roteiro3d(dados({ cena3d }), [q({ u1: 10 }, 1, POS, { r: 1, s: [{ tipo: "fogo" }] })], []);
  assert.deepEqual([r.aproximado, r.mapa.lugar, r.clima, r.mapa.terreno.length, r.inicio.sup.length], [false, "masmorra", "escuro", 1, 1]);
  assert.deepEqual([r.gente[0].figura, r.gente[0].pvMax], [{ raca: "elfo" }, 22]);
  r = V.roteiro3d(dados(), [q({ u1: 10 }, 1), q({ u1: 14 }, 2)], [], { figuraDoHeroi: (id) => ({ raca: "anao", id }), figuraDoInimigo: (i) => ({ raca: i.nome }), cenario: () => ({ lugar: "cidade", clima: "dia" }) });
  assert.deepEqual([r.aproximado, r.mapa.lugar, r.gente[0].figura.id, r.gente[2].figura.raca, r.gente[0].pvMax], [true, "cidade", "u1", "Goblin 1", 14]);
  assert.doesNotThrow(() => V.roteiro3d({}, [], []));
});

test("o envio do celular: confere o tamanho, o formato e a lista de sons", () => {
  const h264 = Buffer.concat([Buffer.from([0, 0, 0, 1, 0x67]), Buffer.alloc(3000, 5)]);
  const envio = (c, video = h264, n) => { const t = Buffer.from(typeof c === "string" ? c : JSON.stringify({ v: 1, formato: "h264", quadros: 300, sons: [], ...c })), b = Buffer.alloc(4); b.writeUInt32LE(n ?? t.length); return Buffer.concat([Buffer.from("MV3D"), b, t, video]); };
  const bom = V.lerFilme(envio({ sons: [[1, "queda", 0.9], [2, "acerto_corte_1", 9], [3, "../../server", 1], [4, "acerto_corte_9", 1], [999, "queda", 1], ["x", "queda", 1], null, [5, "golpe_magia_2", -1]] }));
  assert.deepEqual(bom.sons, [{ t: 1, nome: "queda", vol: 0.9 }, { t: 2, nome: "acerto_corte_1", vol: 1.5 }, { t: 5, nome: "golpe_magia_2", vol: 0 }], "só nomes da lista, com o volume no limite");
  assert.equal(bom.video.length, h264.length);
  assert.equal(V.lerFilme(envio({ formato: "ivf" }, Buffer.concat([Buffer.from("DKIF"), Buffer.alloc(3000)]))).formato, "ivf");
  for (const [nome, b] of Object.entries({ vazio: Buffer.alloc(0), texto: "x", curto: envio({}, Buffer.from([0, 0, 0, 1])), "outro começo": Buffer.alloc(4000, 1), "json ruim": envio("{"), "tamanho mentiroso": envio({}, h264, 0xffffffff),
    "formato e imagens diferentes": envio({ formato: "ivf" }), "formato desconhecido": envio({ formato: "concat" }), "quadros demais": envio({ quadros: V.MAX_QUADROS + 1 }), "quadros de menos": envio({ quadros: 5 }), "versão nova": envio({ v: 2 }) })) assert.ok(V.lerFilme(b).erro, nome);
});

test("mixagem: a música por baixo e cada som na sua hora", () => {
  const m = V.mixagemDoFilme("m.ogg", [{ arq: "a.mp3", t: 1.25, vol: 1 }, { arq: "b.wav", t: 3, vol: 0.5 }], 20);
  assert.deepEqual(m.entradas, ["-stream_loop", "-1", "-i", "m.ogg", "-i", "a.mp3", "-i", "b.wav"]);
  assert.match(m.filtro, /\[2:a\][^;]*adelay=1250:all=1\[s0\]/); assert.match(m.filtro, /amix=inputs=3/); assert.match(m.filtro, /\[som\]$/);
  assert.equal(V.mixagemDoFilme(null, [], 5).filtro, null);
});
