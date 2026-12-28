/**
 * Conferência do vídeo do combate NA MÁQUINA (não roda no `npm test`), com o ffmpeg instalado, sem IA nem internet:
 * o replay visto de cima e a finalização de um vídeo gravado pelo celular (imagens de teste, música e sons do jogo).
 * Uso: node test/video-render-real.js   → mostra a duração e o tamanho dos MP4 e apaga tudo no fim
 *      (GUARDAR=<arquivo.mp4> guarda uma cópia do 3D).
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
const base = {
  bin, fonte, en: false, titulo: "Conferência do vídeo", subtitulo: "Mesa Viva",
  mapa: { colunas: 10, linhas: 14 }, mapaImg: imagem("mapa", "0x3a4a2a", "600x840"),
  pecas: [{ id: "u1", nome: "Ana", pj: true, img: imagem("retrato", "0x8866aa", "256x256") }, { id: "u2", nome: "Bruno", pj: true, img: null },
    { id: "g1", nome: "Goblin 1", img: null }, { id: "g2", nome: "Goblin 2", img: null }],
  roteiro: plano, musica: path.join(__dirname, "..", "public", "sons", "combate_geral.ogg"), fim: "VITÓRIA!",
};
const montar = async (rotulo) => {
  const trab = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-trab-"));
  const arq = path.join(pasta, `${rotulo}.mp4`);
  const t0 = Date.now();
  try {
    const duracao = await V.renderizar({ ...base, pasta: trab, saida: arq });
    const mb = (fs.statSync(arq).size / 1024 / 1024).toFixed(1);
    const info = String(spawnSync(bin, ["-hide_banner", "-i", arq]).stderr || "");
    return { duracao, mb, s: ((Date.now() - t0) / 1000).toFixed(1), som: /Audio:/.test(info), arq };
  } finally { fs.rmSync(trab, { recursive: true, force: true }); }
};
(async () => {
  const s = await montar("mapa");
  if (!s.som) throw new Error("o vídeo visto de cima saiu sem som");
  console.log(`ok: visto de cima, ${s.duracao} s, ${s.mb} MB, montado em ${s.s} s (ffmpeg: ${bin}, fonte: ${fonte})`);
  // o que o celular manda: H.264 sem som, com a lista de sons
  const V3 = require("../video-3d"), bruto = path.join(pasta, "bruto.h264"), arq = path.join(pasta, "3d.mp4"), t0 = Date.now();
  const r = spawnSync(bin, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=720x1280:r=30:d=6", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-bsf:v", "h264_mp4toannexb", "-f", "h264", bruto]);
  if (r.status !== 0) throw new Error(`imagens de teste: ${r.stderr}`);
  const texto = Buffer.from(JSON.stringify({ v: 1, formato: "h264", quadros: 180, sons: [[0, "combate_entrada", 0.8], [2, "golpe_lamina_1", 1], [2.2, "acerto_corte_2", 1.2], [2.5, "queda", 0.9], [4, "vitoria", 1]] })), n = Buffer.alloc(4);
  n.writeUInt32LE(texto.length);
  const filme = V3.lerFilme(Buffer.concat([Buffer.from("MV3D"), n, texto, fs.readFileSync(bruto)]));
  if (filme.erro || filme.sons.length !== 5) throw new Error(filme.erro || "sons perdidos");
  const sons = path.join(__dirname, "..", "public", "sons");
  const duracao = await V3.finalizarFilme({ bin, pasta: trabalho, filme, musica: path.join(sons, "combate_geral.ogg"), pastaSons: sons, saida: arq });
  const info = String(spawnSync(bin, ["-hide_banner", "-i", arq]).stderr || "");
  if (duracao !== 6 || !/Video: h264.*720x1280/.test(info) || !/Audio: aac/.test(info)) throw new Error(`o 3D saiu errado: ${duracao} s ${info.slice(-400)}`);
  if (process.env.GUARDAR) { fs.copyFileSync(arq, process.env.GUARDAR); console.log(`(cópia em ${process.env.GUARDAR})`); }
  console.log(`ok 3D: ${duracao} s, ${(fs.statSync(arq).size / 1024 / 1024).toFixed(1)} MB, com música e sons, em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch((e) => { console.log(`FALHOU: ${e.message}`); process.exitCode = 1; })
  .finally(() => { fs.rmSync(pasta, { recursive: true, force: true }); fs.rmSync(trabalho, { recursive: true, force: true }); });
