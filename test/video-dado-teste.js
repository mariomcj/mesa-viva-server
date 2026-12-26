/**
 * O d20 real nos testes: desde a 0.2.27 o servidor só aceita o valor do dado real com o vídeo da rolagem
 * (/api/dado-video antes do /api/rolar). Aqui o vídeo é falso e a conversão também (sem ffmpeg): os
 * arquivos vão para a pasta de dados e o "movimento" é inventado. A conversão de verdade (com o ffmpeg)
 * fica em dado-video.test.js.
 */
"use strict";
const fs = require("fs");
const { LADO } = require("../videos-dado");

/** Cabeçalho de um MP4 ("ftyp") e enchimento. */
const VIDEO_DADO = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypmp42", "latin1"), Buffer.alloc(4096, 1)]);
/** Um JPEG mínimo, o "último quadro". */
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]);

/** Os arquivos que a conversão falsa gravou saem quando o teste acaba (a pasta é a de verdade, public/images/dados). */
const criados = [];
process.on("exit", () => { for (const a of criados) try { fs.unlinkSync(a); } catch (e) {} });

/** Conversão falsa: grava os arquivos e devolve 2 s de quadros com um ponto claro que anda. */
async function processadorFalso(entrada, { mp4, jpg }) {
  fs.writeFileSync(mp4, fs.readFileSync(entrada));
  fs.writeFileSync(jpg, JPEG);
  criados.push(mp4, jpg);
  const quadros = [];
  for (let i = 0; i < 12; i++) {
    const q = Buffer.alloc(LADO * LADO, 40);
    for (let p = 0; p < 200; p++) q[(i * 200 + p) % q.length] = 230;
    quadros.push(q);
  }
  return { quadros };
}

let falsoLigado = false;
/** Manda o vídeo falso da rolagem e devolve o corpo do /api/rolar com o id. Se a mesa recusar o vídeo, vai sem. */
async function comVideo(server, corpo, quem) {
  if (!falsoLigado) { require("../server").videosDado.usarProcessador(processadorFalso); falsoLigado = true; }
  const base = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch(`${base}/api/dado-video/${corpo.codigo}`, { method: "POST", body: VIDEO_DADO,
    headers: { "Content-Type": "video/mp4", ...(quem?.token ? { Authorization: `Bearer ${quem.token}` } : {}) } });
  const d = await r.json().catch(() => ({}));
  return r.ok ? { ...corpo, video: d.video } : corpo;
}

module.exports = { VIDEO_DADO, JPEG, processadorFalso, comVideo };
