/**
 * Conferência do vídeo do combate NA MÁQUINA (não roda no `npm test`): monta um vídeo de verdade com o ffmpeg
 * instalado, sem IA nem internet. As imagens (mapa, retrato e ilustrações) são cores lisas feitas pelo próprio ffmpeg.
 * Monta dois: o simples e o animado (com clipes de mentira: um com som, um mudo e deitado, um mais curto).
 * Uso: node test/video-render-real.js   → mostra a duração e o tamanho dos MP4 e apaga tudo no fim
 *      (GUARDAR=<arquivo.mp4> guarda uma cópia do animado).
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const V = require("../video-combate");

const bin = V.procurarFfmpeg();
const fonte = V.procurarFonte();
if (!bin) { console.log("FALHOU: ffmpeg não encontrado (instale o ffmpeg)."); process.exit(1); }
if (!fonte) { console.log("FALHOU: nenhuma fonte encontrada (instale fonts-dejavu-core)."); process.exit(1); }
const filtros = spawnSync(bin, ["-hide_banner", "-filters"], { encoding: "utf8" }).stdout || "";
const faltam = ["drawtext", "zoompan", "geq", "overlay", "drawbox", "drawgrid"].filter((f) => !new RegExp(`\\s${f}\\s`).test(filtros));
if (faltam.length) { console.log(`FALHOU: o ffmpeg não tem os filtros ${faltam.join(", ")}.`); process.exit(1); }

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-conf-"));
const imagem = (nome, cor, tam) => {
  const arq = path.join(pasta, `${nome}.png`);
  const r = spawnSync(bin, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `color=c=${cor}:s=${tam}`, "-frames:v", "1", arq]);
  if (r.status !== 0) { console.log(`FALHOU ao criar a imagem de teste: ${r.stderr}`); process.exit(1); }
  return arq;
};
const trabalho = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-trab-"));
const saida = path.join(pasta, "conferencia.mp4");
const dados = { pjs: [{ id: "u1", nome: "Ana" }, { id: "u2", nome: "Bruno" }], inimigos: [{ id: "g1", nome: "Goblin 1" }, { id: "g2", nome: "Goblin 2" }], idioma: "pt" };
const q = (pos, pv, logAte) => ({ pos, pv, logAte });
const plano = V.planejar(dados, [
  q({ u1: [3, 12], u2: [5, 12], g1: [3, 4], g2: [6, 4] }, { u1: 20, u2: 18, g1: 7, g2: 7 }, 1),
  q({ u1: [3, 12], u2: [5, 12], g1: [3, 9], g2: [6, 8] }, { u1: 20, u2: 18, g1: 7, g2: 7 }, 3),
  q({ u1: [3, 10], u2: [5, 12], g1: [3, 9], g2: [6, 8] }, { u1: 20, u2: 18, g1: 0, g2: 7 }, 5),
  q({ u1: [3, 10], u2: [5, 12], g1: [3, 9], g2: [5, 11] }, { u1: 20, u2: 12, g1: 0, g2: 0 }, 7),
], [
  { id: 2, tipo: "sys", texto: "Goblin 1 avança para D10." },
  { id: 4, tipo: "roll", texto: "Ana · Espada vs Goblin 1: 20+5 = 25 vs CA 13", res: "acertou, 9 de dano", ok: true },
  { id: 6, tipo: "roll", texto: "Goblin 2 ataca Bruno: 15+4 = 19 vs CA 14 → acertou, 6 de dano", ok: false },
  { id: 7, tipo: "roll", texto: "Bruno · Bola de Fogo vs Goblin 2: 12+5 = 17 vs CA 13", res: "acertou, 11 de dano", ok: true },
]);
// clipes animados de mentira: imagem que mexe (testsrc2) com um tom de som; um sem som e um mais curto que 6 s
const clipeFalso = (nome, seg, comSom, tam) => {
  const arq = path.join(pasta, `${nome}.mp4`);
  const r = spawnSync(bin, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `testsrc2=s=${tam}:r=24:d=${seg}`,
    ...(comSom ? ["-f", "lavfi", "-i", `sine=frequency=660:duration=${seg}`, "-c:a", "aac"] : []), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-shortest", arq]);
  if (r.status !== 0) { console.log(`FALHOU ao criar o clipe de teste: ${r.stderr}`); process.exit(1); }
  return arq;
};
const base = {
  bin, fonte, en: false, titulo: "Conferência do vídeo", subtitulo: "Mesa Viva",
  mapa: { colunas: 10, linhas: 14 }, mapaImg: imagem("mapa", "0x3a4a2a", "600x840"),
  pecas: [{ id: "u1", nome: "Ana", pj: true, img: imagem("retrato", "0x8866aa", "256x256") }, { id: "u2", nome: "Bruno", pj: true, img: null },
    { id: "g1", nome: "Goblin 1", img: null }, { id: "g2", nome: "Goblin 2", img: null }],
  roteiro: plano, musica: path.join(__dirname, "..", "public", "sons", "musica_combate.ogg"), fim: "VITÓRIA!",
};
const cenas = ["0x553322", "0x223355", "0x335522", "0x552233"].map((cor, i) => ({ img: imagem(`cena${i}`, cor, "576x1024"), legenda: `Cena ${i + 1} da conferência, com acentuação: ção, ã, é.` }));
const clips = [clipeFalso("anim0", 6, true, "720x1280"), clipeFalso("anim1", 6, false, "1280x720"), clipeFalso("anim2", 4, true, "720x1280"), null];
const montar = async (rotulo, lista) => {
  const trab = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-trab-"));
  const arq = path.join(pasta, `${rotulo}.mp4`);
  const t0 = Date.now();
  try {
    const duracao = await V.renderizar({ ...base, pasta: trab, saida: arq, cenas: lista });
    const mb = (fs.statSync(arq).size / 1024 / 1024).toFixed(1);
    const info = String(spawnSync(bin, ["-hide_banner", "-i", arq]).stderr || "");
    return { duracao, mb, s: ((Date.now() - t0) / 1000).toFixed(1), som: /Audio:/.test(info), arq };
  } finally { fs.rmSync(trab, { recursive: true, force: true }); }
};
(async () => {
  const s = await montar("simples", cenas);
  console.log(`ok: vídeo de ${s.duracao} s, ${s.mb} MB, montado em ${s.s} s (ffmpeg: ${bin}, fonte: ${fonte})`);
  // o animado: 3 cenas com clipe (uma muda, uma curta) e uma parada; cada clipe dura 6 s
  const a = await montar("animado", cenas.map((c, i) => (clips[i] ? { ...c, clip: clips[i] } : c)));
  const esperado = Math.round((s.duracao + 3 * (V.DUR_CLIPE - 4)) * 100) / 100;   // as 3 primeiras cenas (4 s) viram clipes de 6 s
  if (Math.abs(a.duracao - esperado) > 0.05) throw new Error(`o animado devia ter ${esperado} s e tem ${a.duracao} s`);
  if (!a.som) throw new Error("o animado saiu sem som");
  if (process.env.GUARDAR) { fs.copyFileSync(a.arq, process.env.GUARDAR); console.log(`(cópia em ${process.env.GUARDAR})`); }
  console.log(`ok animado: vídeo de ${a.duracao} s, ${a.mb} MB, com som, montado em ${a.s} s`);
})().catch((e) => { console.log(`FALHOU: ${e.message}`); process.exitCode = 1; })
  .finally(() => { fs.rmSync(pasta, { recursive: true, force: true }); fs.rmSync(trabalho, { recursive: true, force: true }); });
