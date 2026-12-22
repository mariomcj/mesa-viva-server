/**
 * Prêmios da batalha (premios.js), sem o servidor: o placar (quem fez o quê na luta), os títulos (um por jogador, o
 * Herói primeiro), a linha do diário e o desenho do cartão. Com o ffmpeg instalado, monta um cartão de verdade.
 * Rodar: npm test
 */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const P = require("../premios");
const V = require("../video-combate");

const ini = (id, pv, extra = {}) => ({ id, nome: id, pv, pvMax: 10, ...extra });
const comb = (inimigos, vez = 0) => ({ id: "c1", vez, ordem: [{ id: "ana", tipo: "pj" }, { id: "beto", tipo: "pj" }, { id: "g1", tipo: "ini" }], inimigos });

test("placar: o que os inimigos perdem vai para quem estava na vez; quedas, golpe de área, condições novas e o golpe final", () => {
  const pl = P.novoPlacar();
  assert.equal(P.autorDa(comb([], 0)), "ana");
  assert.equal(P.autorDa(comb([], 2)), null);
  // Ana acerta dois de uma vez (área) e põe "lento" num deles; um cai
  P.contarCombate(pl, comb([ini("g1", 10), ini("g2", 4)]), comb([ini("g1", 3, { status: [{ tipo: "lento", turnos: 2 }] }), ini("g2", 0)]), "ana");
  assert.deepEqual([pl.p.ana.dano, pl.p.ana.maiorGolpe, pl.p.ana.abates, pl.p.ana.area, pl.p.ana.condicoes], [11, 7, 1, 2, 1]);
  assert.equal(pl.ultimaQueda, "ana");
  assert.deepEqual(pl.porInimigo, { g1: { ana: 7 }, g2: { ana: 4 } });
  // no turno dos inimigos (sem autor): ninguém ganha; quem foge não conta como derrubado
  P.contarCombate(pl, comb([ini("g1", 3)]), comb([ini("g1", 0, { fugiu: true })]), null);
  assert.equal(pl.p.ana.abates, 1);
  assert.equal(pl.ultimaQueda, "ana");
  // reforço que acabou de chegar não conta; a mesma condição de antes também não
  P.contarCombate(pl, comb([ini("g1", 3, { status: [{ tipo: "lento" }] })]), comb([ini("g1", 3, { status: [{ tipo: "lento" }] }), ini("g9", 5)]), "beto");
  assert.equal(pl.p.beto, undefined);
});

test("placar: vida dos personagens (dano recebido, queda, quem voltou), a cura dada a outro e a própria, dados e oportunidade", () => {
  const pl = P.novoPlacar();
  P.contarFicha(pl, "beto", 10, 0, null);           // o goblin derruba o Beto
  P.contarFicha(pl, "beto", 0, 6, "ana");           // a Ana cura o Beto na vez dela
  P.contarFicha(pl, "ana", 5, 9, "ana");            // a Ana bebe uma poção
  assert.deepEqual([pl.p.beto.recebido, pl.p.beto.quedas, pl.p.beto.levantou], [10, 1, 1]);
  assert.deepEqual([pl.p.ana.cura, pl.p.ana.curaPropria], [6, 4]);
  P.contarRolagem(pl, "ana", { tipo: "ataque" }, { natural: 20, sucesso: true });
  P.contarRolagem(pl, "ana", { tipo: "ataque" }, { natural: 1, sucesso: false });
  P.contarRolagem(pl, "ana", { tipo: "teste" }, { natural: 12, sucesso: true });
  assert.deepEqual([pl.p.ana.rolagens, pl.p.ana.n20, pl.p.ana.n1, pl.p.ana.ataques, pl.p.ana.acertos], [3, 1, 1, 2, 1]);
  P.contarOcorrido(pl, ["Ataque de oportunidade! Beto golpeia Goblin, que se afasta (Machado): 15+5 = 20 vs CA 12 → acertou, 6 de dano — Goblin cai",
    "Ataque de oportunidade! Goblin golpeia Ana, que se afasta: 3+4 = 7 vs CA 14 → errou"], (n) => ({ Beto: "beto", Ana: "ana" })[n]);
  assert.deepEqual([pl.p.beto.oportunidades, pl.p.beto.dano, pl.p.beto.abates], [1, 6, 1]);
  assert.equal(pl.p.ana.oportunidades, 0);
});

test("títulos: o Herói primeiro, um título por jogador sem repetir, os engraçados e a consolação", () => {
  const pl = P.novoPlacar();
  const p = (uid, x) => { pl.p[uid] = { ...pl.p[uid], ...x }; };
  p("ana", { dano: 30, abates: 3, maiorGolpe: 12, rolagens: 4, ataques: 4, acertos: 4 });
  p("beto", { dano: 12, abates: 1, cura: 15, rolagens: 3 });
  p("caio", { dano: 8, rolagens: 3, n1: 2, recebido: 9 });
  p("duda", { rolagens: 1, recebido: 0 });
  p("eva", { dano: 20, maiorGolpe: 20, rolagens: 1, recebido: 4 });
  const jog = ["ana", "beto", "caio", "duda", "eva", "fabio"].map((uid) => ({ uid, nome: uid.toUpperCase(), pvFinal: uid === "caio" ? 2 : 10, pvMax: 10 }));
  const l = P.premiar(pl, jog, { final: "beto" });
  const de = Object.fromEntries(l.map((x) => [x.uid, x]));
  assert.equal(l[0].uid, "ana");
  assert.equal(l[0].titulo, "Herói da Batalha");
  assert.equal(l[0].linha, "30 de dano · 3 derrubados");
  assert.equal(new Set(l.map((x) => x.id)).size, l.length);         // ninguém repete título
  assert.equal(de.beto.titulo, "Ceifador");                          // o Herói já tem título: o próximo que derrubou
  assert.equal(de.beto.linha, "1 inimigo derrubado");
  assert.equal(de.eva.titulo, "Mão Pesada");
  assert.equal(de.caio.titulo, "Muralha");                           // 9 recebidos sem cair
  assert.equal(de.duda.titulo, "Intocável");
  assert.equal(de.fabio.titulo, "Pacifista");                        // não fez nada: o título engraçado
  assert.equal(de.fabio.tituloEn, "Pacifist");
  assert.deepEqual(l.slice(1).map((x) => x.uid), ["beto", "caio", "duda", "eva", "fabio"]);   // depois do Herói, a ordem da iniciativa
  // a cura vai para o Anjo da Guarda quando o Herói é outro
  const l2 = P.premiar({ p: { ana: { dano: 30, abates: 2 }, beto: { cura: 12, rolagens: 1 } } }, jog.slice(0, 2));
  assert.equal(l2.find((x) => x.uid === "beto").titulo, "Anjo da Guarda");
  assert.equal(l2.find((x) => x.uid === "beto").linhaEn, "12 healing on allies");
  // sem nada para dar: todos ganham a consolação
  const l3 = P.premiar({ p: {} }, [{ uid: "a", nome: "A", pvFinal: 10, pvMax: 10 }, { uid: "b", nome: "B", pvFinal: 10, pvMax: 10 }]);
  assert.deepEqual(l3.map((x) => x.titulo), ["Pacifista", "Escudeiro Fiel"]);
  const linha = P.linhaDoDiario(l2);
  assert.match(linha.pt, /^Prêmios da batalha: ANA, Herói da Batalha \(30 de dano · 2 derrubados\); BETO, Anjo da Guarda \(12 de cura nos aliados\)\.$/);
  assert.match(linha.en, /^Battle awards: ANA, Hero of the Battle \(30 damage · 2 downed\); BETO, Guardian Angel \(12 healing on allies\)\.$/);
});

test("cartão: de 1 a 10 jogadores, tudo cabe dentro do quadro", () => {
  for (let n = 0; n <= 9; n++) {
    const L = P.layout(n);
    assert.equal(L.celulas.length, n);
    for (const c of L.celulas) {
      const x0 = c.lado ? c.x : c.cx - c.retrato / 2, x1 = c.lado ? c.tx + c.largura : c.cx + c.largura / 2;
      assert.ok(x0 >= 40 && x1 <= 1040, `n=${n}: x ${x0}..${x1}`);
      assert.ok(c.y >= L.yLinha + 30 && c.y + c.retrato <= 1260, `n=${n}: y ${c.y}`);
      assert.ok(c.retrato >= 56, `n=${n}: retrato ${c.retrato}`);
    }
  }
});

/** Largura e altura de um JPEG (o quadro SOF). */
function tamanhoJpeg(b) {
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

test("a arte do cartão está no repositório (coroa, louros, moldura, faixa, letreiros e um emblema por título)", () => {
  const arte = path.join(__dirname, "..", "arte-cartao");
  for (const f of ["coroa.png", "louros.png", "canto.png", "divisor.png", "faixa.png", "titulo-vitoria-pt.png", "titulo-vitoria-en.png", "titulo-fim-pt.png", "titulo-fim-en.png"])
    assert.ok(fs.existsSync(path.join(arte, f)), f);
  for (const id of ["heroi", "escudeiro", ...P.PREMIOS.map((p) => p.id)]) assert.ok(fs.existsSync(path.join(arte, "emblemas", `${id}.png`)), id);
});

test("cartão de verdade com o ffmpeg (pula se não houver ffmpeg)", async (t) => {
  const bin = V.procurarFfmpeg(), fonte = V.procurarFonte();
  if (!bin || !fonte) return t.skip("sem ffmpeg ou sem fonte");
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-cartao-teste-"));
  try {
    const foto = path.join(pasta, "foto.png");
    require("child_process").spawnSync(bin, ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x7a3b2e:s=300x400", "-frames:v", "1", foto]);
    const ids = ["heroi", "amaldicoado", "ceifador", "fenix", "id_sem_emblema", "muralha", "anjo", "escudeiro"];
    const lista = Array.from({ length: 8 }, (_, i) => ({ id: ids[i], nome: `Herói Número ${i + 1}`, titulo: i ? "Amaldiçoado pelos Dados" : "Herói da Batalha",
      linha: "esteve na luta do começo ao fim", mvp: !i, img: i % 2 ? null : foto, caido: i === 3 }));
    // com a cena de fundo (uma das imagens do jogo) e sem ela (o couro escuro)
    for (const [k, fundo] of [path.join(__dirname, "..", "public", "fundos", "geral", "castelo.jpg"), null].entries()) {
      const saida = path.join(pasta, `cartao${k}.jpg`);
      const trabalho = fs.mkdtempSync(path.join(pasta, "t-"));
      await P.renderizarCartao({ bin, fonte, pasta: trabalho, saida, en: false, vitoria: true, titulo: "VITÓRIA!", subtitulo: "Prêmios da batalha · Ponte velha · Dia 2",
        fundo: fundo && fs.existsSync(fundo) ? fundo : null, lista });
      const b = fs.readFileSync(saida);
      assert.deepEqual([...b.subarray(0, 2)], [0xff, 0xd8]);                    // JPEG
      assert.deepEqual(tamanhoJpeg(b), [1080, 1350]);                            // largura e altura
      assert.ok(b.length < 700 * 1024, `${b.length} bytes`);                   // leve para mandar no celular
    }
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
