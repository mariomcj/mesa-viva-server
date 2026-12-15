/**
 * Vídeo do combate (leva 24).
 *
 * Durante um combate com mapa, o servidor guarda um quadro a cada mudança (posições e vida) junto com o ponto do
 * diário até onde ele vale. Quando o combate termina, o dono da mesa recebe a pergunta "Gerar o vídeo do combate?",
 * com o custo em créditos. Se aceitar, o servidor:
 *   1. pede à IA de texto (modo Rápido) um título e 4 cenas da luta, no tema da mesa;
 *   2. pede ao modelo de imagem as 4 ilustrações (as mesmas imagens baratas dos fundos e do mapa);
 *   3. monta o vídeo com o ffmpeg: abertura, as ilustrações intercaladas com o replay da luta no mapa
 *      (peças andando, golpes, dano e quedas) e a música de combate. MP4 em pé (720×1280), para celular.
 * O vídeo fica em Ajustes → Vídeos para todos da mesa baixarem. Se o dono recusar, o jogo segue; ele ainda pode
 * gerar depois, por Ajustes. Sem o ffmpeg no servidor (ou VIDEO_COMBATE=0), nada disso aparece.
 *
 * O custo entra na conta do dono como as outras chamadas à IA (os créditos medem o custo real).
 */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn, spawnSync } = require("child_process");

const L = 720, A = 1280, FPS = 24;
const N_CENAS = 4;
const MIN_PASSOS = 3;                 // combate curto demais não vira vídeo
const MAX_REPLAY_S = 40;              // o replay do mapa inteiro cabe em ~40 s
const PASSO_MAX = 0.9, PASSO_MIN = 0.45;
const DUR_CENA = 4, DUR_ABERTURA = 2.6, DUR_FIM = 4.5;
const MAX_VIDEOS_POR_MESA = 10;
const CUSTO_TEXTO_USD = 0.002;        // a chamada de texto que escreve as cenas (modo Rápido)

// ── Planejamento (puro: sem banco nem ffmpeg) ──

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const limpo = (s) => String(s ?? "").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();

/** Golpes de uma linha do diário: [{ de, alvo, acertou, dano, critico }] (nomes, ainda não ids). */
function golpesDaLinha(l) {
  const t = String(l?.texto || ""), res = String(l?.res || "");
  if (l?.tipo === "roll") {
    let m = t.match(/^(.+?) ataca (.+?): .*?→ (.*)$/);           // inimigo ataca (passarVez)
    if (m) {
      const dano = Number((m[3].match(/(\d+) de dano/) || [])[1]) || 0;
      return [{ de: m[1], alvo: m[2], acertou: /acertou/.test(m[3]), dano, critico: /crítico/i.test(m[3]) }];
    }
    m = t.match(/^(.+?) · (.+?) vs (.+?)(?: \(.*?\))?: (\d+)[+-]\d+ = \d+ vs CA \d+/); // personagem ataca
    if (m) {
      const dano = Number((res.match(/(\d+) de dano/) || [])[1]) || 0;
      return [{ de: m[1], alvo: m[3], acertou: l.ok === true || dano > 0, dano, critico: Number(m[4]) === 20 }];
    }
    return [];
  }
  if (l?.tipo === "sys") {
    const m = t.match(/^(.+?) (?:também é atingido pela área|se esquiva em parte da área): (\d+) de dano/);
    if (m) return [{ de: "", alvo: m[1], acertou: true, dano: Number(m[2]) || 0, critico: false, area: true }];
  }
  return [];
}

/** Legenda curta de um passo do replay, a partir das linhas do diário dele. `traduzir`: frase do diário em inglês. */
function legendaDoPasso(linhas, golpes, nomeDe, en, traduzir) {
  const g = golpes.find((x) => !x.area);
  if (g) {
    const de = nomeDe(g.de) || g.de, alvo = nomeDe(g.alvo) || g.alvo;
    if (!g.acertou) return en ? `${de} misses ${alvo}` : `${de} erra ${alvo}`;
    const extra = golpes.filter((x) => x.area).length;
    const base = (en ? `${de} hits ${alvo}: ${g.dano} damage` : `${de} acerta ${alvo}: ${g.dano} de dano`) + (extra ? ` (+${extra})` : "");
    return g.critico ? (en ? `Critical! ${base}` : `Crítico! ${base}`) : base;
  }
  const mov = linhas.find((l) => l.tipo === "sys" && /(avança|se reposiciona|se afasta|recua|anda|moves|advances)/i.test(l.texto || ""));
  if (!mov) return "";
  const t = limpo(mov.texto);
  return ((en && traduzir ? traduzir(t) : null) || t).replace(/[.!]$/, "");
}

/**
 * O roteiro do replay. `dados`: { pjs, inimigos, idioma }; `quadros`: [{ pos: {id: [x, y]}, pv: {id: n}, logAte }],
 * em ordem; `logs`: linhas do diário do combate, em ordem de id.
 * Devolve { passos: [{ de, para, dur, legenda, golpes: [{ id, dano, acertou, critico }], caem: [id] }], destaques }.
 */
function planejar(dados, quadros, logs, traduzir) {
  const en = dados?.idioma === "en";
  const pessoas = [...(dados?.pjs || []).map((p) => ({ ...p, pj: true })), ...(dados?.inimigos || [])];
  const porNome = new Map(pessoas.map((p) => [chave(p.nome), p]));
  const idDe = (nome) => porNome.get(chave(nome))?.id || null;
  const nomeDe = (nome) => porNome.get(chave(nome))?.nome || null;
  let passos = [];
  for (let i = 1; i < (quadros || []).length; i++) {
    const a = quadros[i - 1], b = quadros[i];
    const linhas = (logs || []).filter((l) => l.id > (a.logAte || 0) && l.id <= (b.logAte || 0));
    const golpes = linhas.flatMap(golpesDaLinha);
    const caem = Object.keys(b.pv || {}).filter((id) => (a.pv?.[id] ?? 1) > 0 && b.pv[id] <= 0);
    const moveu = Object.keys(b.pos || {}).some((id) => a.pos?.[id] && (a.pos[id][0] !== b.pos[id][0] || a.pos[id][1] !== b.pos[id][1]));
    if (!moveu && !golpes.length && !caem.length) continue;
    passos.push({
      de: a.pos || {}, para: b.pos || {}, pvAntes: a.pv || {}, legenda: legendaDoPasso(linhas, golpes, nomeDe, en, traduzir),
      golpes: golpes.map((g) => ({ id: idDe(g.alvo), dano: g.dano, acertou: g.acertou, critico: g.critico })).filter((g) => g.id),
      caem,
    });
  }
  // longo demais: junta passos vizinhos (a posição do começo do primeiro e a do fim do último)
  while (passos.length * PASSO_MIN > MAX_REPLAY_S && passos.length > 1) {
    const juntos = [];
    for (let i = 0; i < passos.length; i += 2) {
      const p = passos[i], q = passos[i + 1];
      juntos.push(q ? { de: p.de, para: q.para, pvAntes: p.pvAntes, legenda: q.legenda || p.legenda, golpes: [...p.golpes, ...q.golpes], caem: [...p.caem, ...q.caem] } : p);
    }
    passos = juntos;
  }
  const dur = Math.max(PASSO_MIN, Math.min(PASSO_MAX, MAX_REPLAY_S / Math.max(1, passos.length)));
  for (const p of passos) p.dur = Math.round(dur * 100) / 100;
  // destaques para a IA escrever as cenas: golpes que acertaram (os maiores primeiro), quedas e o fim
  const todos = (logs || []).flatMap((l) => golpesDaLinha(l).map((g) => ({ ...g, l })));
  const fortes = todos.filter((g) => g.acertou && !g.area).sort((x, y) => (y.critico - x.critico) || (y.dano - x.dano)).slice(0, 6);
  const destaques = [
    ...fortes.map((g) => `${g.de} ${g.critico ? "acerta em cheio (crítico)" : "acerta"} ${g.alvo} com ${g.dano} de dano`),
    ...passos.flatMap((p) => p.caem).map((id) => `${pessoas.find((x) => x.id === id)?.nome || id} cai`),
  ];
  return { passos, destaques: [...new Set(destaques)].slice(0, 12) };
}

/** Quebra o texto em linhas de até `max` letras (o drawtext do ffmpeg não quebra sozinho). */
function quebrar(texto, max) {
  const linhas = [];
  let atual = "";
  for (const p of limpo(texto).split(" ")) {
    if ((atual + " " + p).trim().length > max && atual) { linhas.push(atual); atual = p; } else atual = (atual + " " + p).trim();
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 4).join("\n");
}

/** Geometria do mapa no vídeo: casa de `lado` px, canto em (ox, oy). */
function geometria(mapa) {
  const col = Math.max(1, Number(mapa?.colunas) || 10), lin = Math.max(1, Number(mapa?.linhas) || 14);
  const lado = Math.floor(Math.min((L - 40) / col, (A - 330) / lin));
  return { col, lin, lado, w: lado * col, h: lado * lin, ox: Math.round((L - lado * col) / 2), oy: 150 };
}

/** Custo estimado em créditos: as ilustrações e a chamada de texto, pelo valor de 1 crédito. */
function custoEmCreditos(custoImagemUsd, creditoUsd) {
  const usd = N_CENAS * (Number(custoImagemUsd) || 0.04) + CUSTO_TEXTO_USD;
  return Math.max(0.1, Math.ceil((usd / (Number(creditoUsd) || 0.15)) * 10) / 10);
}

// ── ffmpeg ──

function procurarFfmpeg() {
  const bin = process.env.VIDEO_FFMPEG || "ffmpeg";
  try { const r = spawnSync(bin, ["-hide_banner", "-version"], { timeout: 8000 }); return r.status === 0 ? bin : null; } catch { return null; }
}
function procurarFonte() {
  const lista = [process.env.VIDEO_FONTE, "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf"];
  return lista.find((f) => f && fs.existsSync(f)) || null;
}
function rodar(bin, args, cwd) {
  return new Promise((ok, falha) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd });
    let erro = "";
    p.stderr.on("data", (d) => { erro = (erro + d).slice(-2000); });
    p.on("error", falha);
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com ${c}: ${erro.trim().slice(-400)}`))));
  });
}
/** É uma imagem que o ffmpeg lê? (PNG, JPEG ou WEBP; o reserva em SVG fica de fora) */
function ehImagem(arquivo) {
  try {
    const b = Buffer.alloc(12), fd = fs.openSync(arquivo, "r"); fs.readSync(fd, b, 0, 12, 0); fs.closeSync(fd);
    return (b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0xff && b[1] === 0xd8) || (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP");
  } catch { return false; }
}

const COR_PJ = "0x6fd08c", COR_INI = "0xe05a4a";
const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-r", String(FPS)];

/**
 * Monta o MP4. `p`: { bin, fonte, pasta (de trabalho, vazia), saida, titulo, subtitulo, mapaImg|null, mapa, pecas: [{ id, nome, pj, img|null }],
 * roteiro (de planejar), cenas: [{ img, legenda }] (só as que têm imagem), musica|null, fim: texto da faixa final }.
 * Devolve a duração em segundos.
 */
async function renderizar(p) {
  const { bin, pasta } = p;
  const g = geometria(p.mapa);
  const S = Math.max(20, Math.round(g.lado * 0.82));
  fs.copyFileSync(p.fonte, path.join(pasta, "fonte.ttf"));
  const txt = (nome, t) => { fs.writeFileSync(path.join(pasta, nome), t, "utf8"); return nome; };
  const texto = (arquivo, extra) => `drawtext=fontfile=fonte.ttf:textfile=${arquivo}:${extra}`;
  // várias linhas, cada uma centrada (o drawtext deixa as linhas de um mesmo texto alinhadas à esquerda)
  const centrado = (nome, quebrado, tam, y, estilo) => quebrado.split("\n").map((linha, i) =>
    texto(txt(`${nome}_${i}.txt`, linha), `fontsize=${tam}:x=(w-tw)/2:y=${y + i * Math.round(tam * 1.32)}:${estilo}`)).join(",");
  const clipes = [];
  let duracao = 0;
  const clipe = async (args, dur) => { const n = `c${String(clipes.length).padStart(3, "0")}.mp4`; await rodar(bin, [...args, ...enc, "-an", n], pasta); clipes.push(n); duracao += dur; };

  // fundo do replay: mapa (imagem ou tabuleiro) e o título no alto
  const tit = quebrar(p.titulo, 26);
  const mapaFiltro = p.mapaImg ? `[1]scale=${g.w}:${g.h}[m]` : `color=c=0x2b3a2a:s=${g.w}x${g.h},drawgrid=w=${g.lado}:h=${g.lado}:t=1:c=white@0.18[m]`;
  if (p.mapaImg) fs.copyFileSync(p.mapaImg, path.join(pasta, "mapa_orig"));
  await rodar(bin, ["-f", "lavfi", "-i", `color=c=0x111518:s=${L}x${A}`, ...(p.mapaImg ? ["-i", "mapa_orig"] : []), "-frames:v", "1", "-filter_complex",
    `${mapaFiltro};[0][m]overlay=${g.ox}:${g.oy},${centrado("titulo", tit, 42, 40, "fontcolor=0xf2c14e:borderw=2:bordercolor=black")}`, "fundo.png"], pasta);

  // peças: círculo com a borda da cor do lado e o retrato (ou as iniciais)
  for (const [i, pc] of p.pecas.entries()) {
    const cor = pc.pj ? COR_PJ : COR_INI, nome = `p${i}.png`;
    const circulo = (lado) => `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-${lado / 2},Y-${lado / 2}),${lado / 2}),255,0)'`;
    if (pc.img) {
      fs.copyFileSync(pc.img, path.join(pasta, `r${i}`));
      await rodar(bin, ["-f", "lavfi", "-i", `color=c=${cor}:s=${S}x${S}`, "-i", `r${i}`, "-frames:v", "1", "-filter_complex",
        `[0]${circulo(S)}[b];[1]scale=${S - 6}:${S - 6}:force_original_aspect_ratio=increase,crop=${S - 6}:${S - 6},${circulo(S - 6)}[r];[b][r]overlay=3:3`, nome], pasta);
    } else {
      const ini = txt(`i${i}.txt`, limpo(pc.nome).split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "?");
      await rodar(bin, ["-f", "lavfi", "-i", `color=c=0x1f2a30:s=${S}x${S}`, "-frames:v", "1", "-filter_complex",
        `drawbox=x=0:y=0:w=${S}:h=${S}:color=${cor}:t=4,${texto(ini, `fontsize=${Math.round(S * 0.42)}:fontcolor=white:x=(w-tw)/2:y=(h-th)/2`)},${circulo(S)}`, nome], pasta);
    }
    pc.arquivo = nome;
  }
  const px = (pos) => g.ox + pos[0] * g.lado + Math.round((g.lado - S) / 2);
  const py = (pos) => g.oy + pos[1] * g.lado + Math.round((g.lado - S) / 2);

  const abertura = async () => {
    const grande = quebrar(p.titulo, 18);      // letra grande: 18 letras por linha cabem em 720 px
    const yTitulo = A / 2 - 30 - Math.round(grande.split("\n").length * 58 * 1.32 / 2);
    await clipe(["-loop", "1", "-t", String(DUR_ABERTURA), "-i", "fundo.png", "-vf",
      `drawbox=x=0:y=${A / 2 - 170}:w=${L}:h=300:color=black@0.6:t=fill,${centrado("abertura", grande, 58, yTitulo, "fontcolor=0xf2c14e:borderw=3:bordercolor=black")},${centrado("sub", quebrar(p.subtitulo, 34), 32, A / 2 + 75, "fontcolor=white")},fade=t=in:d=0.5`], DUR_ABERTURA);
  };
  const cena = async (c, i, dur, faixa) => {
    fs.copyFileSync(c.img, path.join(pasta, `cena${i}`));
    const leg = quebrar(c.legenda, 30);
    const quadros = Math.round(dur * FPS);
    const faixaTxt = faixa ? txt(`faixa${i}.txt`, faixa) : null;
    await rodar(bin, ["-i", `cena${i}`, "-filter_complex",
      `[0]scale=${L * 2}:${A * 2}:force_original_aspect_ratio=increase,crop=${L * 2}:${A * 2},zoompan=z='min(zoom+0.0009,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${quadros}:s=${L}x${A}:fps=${FPS},` +
      `drawbox=x=0:y=${A - 300}:w=${L}:h=300:color=black@0.55:t=fill,${centrado(`leg${i}`, leg, 40, A - 250, "fontcolor=white")}` +
      (faixaTxt ? `,${texto(faixaTxt, `fontsize=86:fontcolor=0xf2c14e:x=(w-tw)/2:y=${A * 0.36}:borderw=4:bordercolor=black`)}` : "") +
      `,fade=t=in:d=0.35`, "-frames:v", String(quadros), ...enc, "-an", `c${String(clipes.length).padStart(3, "0")}.mp4`], pasta);
    clipes.push(`c${String(clipes.length).padStart(3, "0")}.mp4`);
    duracao += dur;
  };
  const passo = async (ps, k) => {
    const meio = Math.round(ps.dur * 0.5 * 100) / 100, dur = ps.dur;
    const vivos = p.pecas.filter((pc) => ps.de[pc.id] && ps.para[pc.id] && ((ps.pvAntes?.[pc.id] ?? 1) > 0 || pc.pj));
    const ins = vivos.flatMap((pc) => ["-i", pc.arquivo]);
    let f = "", ant = "0";
    vivos.forEach((pc, j) => {
      const a = ps.de[pc.id], b = ps.para[pc.id];
      const x = `${px(a)}+(${px(b) - px(a)})*min(1\\,t/${meio})`, y = `${py(a)}+(${py(b) - py(a)})*min(1\\,t/${meio})`;
      const some = !pc.pj && ps.caem.includes(pc.id) ? `:enable='lt(t\\,${(dur * 0.85).toFixed(2)})'` : "";
      f += `[${ant}][${j + 1}]overlay=x='${x}':y='${y}'${some}[v${j}];`;
      ant = `v${j}`;
    });
    const extras = [];
    ps.golpes.forEach((gl, j) => {
      const b = ps.para[gl.id]; if (!b) return;
      const cx = g.ox + b[0] * g.lado, cy = g.oy + b[1] * g.lado;
      if (gl.acertou) extras.push(`drawbox=x=${cx}:y=${cy}:w=${g.lado}:h=${g.lado}:color=${gl.critico ? "0xf2c14e" : "red"}@0.5:t=fill:enable='between(t\\,${meio}\\,${(meio + 0.22).toFixed(2)})'`);
      const n = txt(`d${k}_${j}.txt`, gl.acertou ? `-${gl.dano}` : (p.en ? "miss" : "errou"));
      extras.push(texto(n, `fontsize=${gl.acertou ? 40 : 28}:fontcolor=${gl.critico ? "0xf2c14e" : gl.acertou ? "white" : "0xb8c2c8"}:borderw=3:bordercolor=black:x=${cx + g.lado / 2}-tw/2:y=${cy - 8}-th-12*(t-${meio}):enable='gte(t\\,${meio})'`));
    });
    if (ps.legenda) {
      extras.push(`drawbox=x=0:y=${A - 170}:w=${L}:h=130:color=black@0.5:t=fill`, centrado(`l${k}`, quebrar(ps.legenda, 32), 34, A - 150, "fontcolor=white"));
    }
    const fim = extras.length ? `[${ant}]${extras.join(",")}[saida]` : `[${ant}]null[saida]`;
    await clipe(["-loop", "1", "-t", String(dur), "-i", "fundo.png", ...ins, "-filter_complex", `${f}${fim}`, "-map", "[saida]", "-t", String(dur)], dur);
  };

  // a ordem: abertura, cena 1, metade do replay, cena 2, outra metade, cena 3, cena final
  await abertura();
  const cs = p.cenas || [], ps = p.roteiro.passos || [];
  const metade = Math.ceil(ps.length / 2);
  if (cs[0]) await cena(cs[0], 0, DUR_CENA);
  for (let k = 0; k < metade; k++) await passo(ps[k], k);
  if (cs[1]) await cena(cs[1], 1, DUR_CENA);
  for (let k = metade; k < ps.length; k++) await passo(ps[k], k);
  if (cs[2] && cs.length > 3) await cena(cs[2], 2, DUR_CENA);
  const ultima = cs.length > 3 ? cs[3] : cs.length > 2 ? cs[2] : null;
  if (ultima) await cena(ultima, 3, DUR_FIM, p.fim);

  fs.writeFileSync(path.join(pasta, "lista.txt"), clipes.map((c) => `file '${c}'`).join("\n"));
  const musica = p.musica && fs.existsSync(p.musica) ? (fs.copyFileSync(p.musica, path.join(pasta, "musica.ogg")), "musica.ogg") : null;
  const total = Math.round(duracao * 100) / 100;
  await rodar(bin, ["-f", "concat", "-safe", "0", "-i", "lista.txt", ...(musica ? ["-stream_loop", "-1", "-i", musica] : []),
    "-map", "0:v", ...(musica ? ["-map", "1:a", "-c:a", "aac", "-b:a", "128k", "-af", `volume=0.9,afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, total - 2).toFixed(2)}:d=2`] : []),
    "-c:v", "copy", "-t", String(total), "-movflags", "+faststart", "saida.mp4"], pasta);
  fs.renameSync(path.join(pasta, "saida.mp4"), p.saida);
  return total;
}

// ── Servidor ──

/**
 * `d`: { app, db, authMw, mesaDoMembro, erro, json, agora, broadcast, registrar, M, T, chaveIA() → key|null,
 *        CR: { config(), bloqueio(codigo, uid, idioma), estimativa(tipo) }, contextoMw (créditos: quem paga),
 *        baseUrl() → endereço público, pastaPublica, pastaVideos, idiomaDe(req) }.
 */
function instalar(d) {
  const { app, db, authMw, mesaDoMembro, erro, json, agora, broadcast, registrar, M, T, CR } = d;
  db.exec(`
    CREATE TABLE IF NOT EXISTS video_quadros (codigo TEXT NOT NULL, combate TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL,
      pos TEXT NOT NULL, pv TEXT NOT NULL, logAte INTEGER NOT NULL, PRIMARY KEY (codigo, combate, n));
    CREATE TABLE IF NOT EXISTS videos_combate (id TEXT PRIMARY KEY, codigo TEXT NOT NULL, combate TEXT NOT NULL, estado TEXT NOT NULL,
      criadoEm INTEGER NOT NULL, atualizadoEm INTEGER NOT NULL, dados TEXT NOT NULL, chave TEXT NOT NULL, titulo TEXT, arquivo TEXT,
      duracao REAL, creditos REAL, falha TEXT);
    CREATE INDEX IF NOT EXISTS videos_combate_mesa ON videos_combate (codigo, criadoEm);`);
  // o servidor reiniciou no meio de uma geração: o dono pode tentar de novo em Ajustes
  db.prepare("UPDATE videos_combate SET estado = 'erro', falha = 'o servidor reiniciou durante a geração' WHERE estado = 'gerando'").run();
  const desligado = process.env.VIDEO_COMBATE === "0";
  let bin = desligado ? null : procurarFfmpeg();
  let fonte = procurarFonte();
  let render = renderizar;
  if (!desligado && !bin) console.log("[video] ffmpeg não encontrado: o vídeo do combate fica desligado (instale o ffmpeg para ligar).");
  else if (!desligado && !fonte) console.log("[video] nenhuma fonte encontrada (instale fonts-dejavu-core): o vídeo do combate fica desligado.");
  const ligado = () => !desligado && !!bin && !!fonte;
  const pastaVideos = d.pastaVideos;
  const ultimoQuadro = new Map();      // `${codigo}:${combate}` → { n, assinatura }

  /**
   * Grava um quadro do combate com mapa (chamado a cada salvarMesa com combate). As posições e a vida dos inimigos
   * valem agora; a vida dos personagens e o ponto do diário são lidos logo depois (setImmediate), porque o servidor
   * grava o combate antes de escrever no diário o golpe que o mudou.
   */
  function aoGravarCombate(codigo, c) {
    if (!ligado() || !c || typeof c !== "object" || !c.id || !c.mapa || !c.posicoes) return;
    const pos = {}, pvIni = {};
    for (const [id, p] of Object.entries(c.posicoes)) if (p && Number.isInteger(p.x) && Number.isInteger(p.y)) pos[id] = [p.x, p.y];
    for (const i of c.inimigos || []) pvIni[i.id] = Number(i.pv) || 0;
    const id = c.id;
    setImmediate(() => {
      try {
        const pv = { ...pvIni };
        for (const l of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) { const f = json(l.dados); if (f && pos[l.uid]) pv[l.uid] = Number(f.pv) || 0; }
        const assinatura = JSON.stringify([pos, pv]);
        const k = `${codigo}:${id}`;
        let u = ultimoQuadro.get(k);
        if (!u) {
          const r = db.prepare("SELECT n, pos, pv, logAte FROM video_quadros WHERE codigo = ? AND combate = ? ORDER BY n DESC LIMIT 1").get(codigo, id);
          u = r ? { n: r.n, assinatura: JSON.stringify([json(r.pos), json(r.pv)]), logAte: r.logAte } : { n: -1, assinatura: "", logAte: 0 };
        }
        const logAte = db.prepare("SELECT MAX(id) AS m FROM log WHERE codigo = ?").get(codigo)?.m || 0;
        // nada mudou no mapa nem no diário: não grava (um golpe que errou muda só o diário e vira um passo)
        if (u.assinatura === assinatura && logAte === u.logAte) return;
        db.prepare("INSERT INTO video_quadros (codigo, combate, n, t, pos, pv, logAte) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(codigo, id, u.n + 1, agora(), JSON.stringify(pos), JSON.stringify(pv), logAte);
        ultimoQuadro.set(k, { n: u.n + 1, assinatura, logAte });
      } catch (e) { console.error(`[video] quadro: ${e.message}`); }
    });
  }

  const custoAtual = () => custoEmCreditos(CR.estimativa("imagem"), CR.config()?.creditoUsd);

  /** O combate acabou: guarda o que o vídeo precisa e oferece ao dono (depois do último quadro e das linhas finais). */
  function aoFimDoCombate(ctx, c, vitoria) {
    if (!ligado() || !c?.id || !c.mapa || !d.chaveIA()) return;
    const codigo = ctx.codigo;
    aoGravarCombate(codigo, c);
    const mesa = { ...(ctx.mesa || {}) };
    const pjs = Object.values(ctx.fichas || {}).map((f) => ({ id: f.uid, nome: f.nome, classe: f.classe, raca: f.raca, imagem: f.imagem || "", aparencia: String(f.aparencia || "").slice(0, 200) }));
    setImmediate(() => {
      try {
        ultimoQuadro.delete(`${codigo}:${c.id}`);
        const primeiro = db.prepare("SELECT logAte FROM video_quadros WHERE codigo = ? AND combate = ? ORDER BY n LIMIT 1").get(codigo, c.id);
        if (!primeiro) return;
        const inicio = db.prepare("SELECT MAX(id) AS m FROM log WHERE codigo = ? AND id <= ? AND texto LIKE 'Combate!%'").get(codigo, primeiro.logAte)?.m || primeiro.logAte;
        const fim = db.prepare("SELECT MAX(id) AS m FROM log WHERE codigo = ?").get(codigo)?.m || 0;
        const dados = {
          mapa: { colunas: c.mapa.colunas, linhas: c.mapa.linhas, imagem: c.mapa.imagem || "", descricao: c.mapa.descricao || "" },
          inimigos: (c.inimigos || []).map((i) => ({ id: i.id, nome: i.nome, icone: i.icone || "" })),
          pjs, vitoria: !!vitoria, logDe: inicio - 1, logAte: fim, tema: mesa.tema || "", idioma: mesa.idioma === "en" ? "en" : "pt", cena: mesa.cena || "",
        };
        if (plano(codigo, c.id, dados).passos.length < MIN_PASSOS) return;      // luta curta demais: não oferece
        db.prepare("UPDATE videos_combate SET estado = 'expirado', atualizadoEm = ? WHERE codigo = ? AND estado = 'oferta'").run(agora(), codigo);
        db.prepare("INSERT INTO videos_combate (id, codigo, combate, estado, criadoEm, atualizadoEm, dados, chave, creditos) VALUES (?, ?, ?, 'oferta', ?, ?, ?, ?, ?)")
          .run(crypto.randomUUID(), codigo, c.id, agora(), agora(), JSON.stringify(dados), crypto.randomBytes(12).toString("hex"), custoAtual());
        limparAntigos(codigo);
        broadcast(codigo, "atualizar", {});
      } catch (e) { console.error(`[video] oferta: ${e.message}`); }
    });
  }

  function limparAntigos(codigo) {
    const velhos = db.prepare("SELECT id, arquivo, combate FROM videos_combate WHERE codigo = ? AND estado NOT IN ('gerando') ORDER BY criadoEm DESC LIMIT -1 OFFSET ?").all(codigo, MAX_VIDEOS_POR_MESA);
    for (const v of velhos) {
      if (v.arquivo) { try { fs.unlinkSync(path.join(pastaVideos, v.arquivo)); } catch {} }
      db.prepare("DELETE FROM videos_combate WHERE id = ?").run(v.id);
      db.prepare("DELETE FROM video_quadros WHERE codigo = ? AND combate = ?").run(codigo, v.combate);
    }
  }

  const urlDe = (v, baixar) => `${d.baseUrl()}/videos/${v.id}-${v.chave}.mp4${baixar ? "?baixar=1" : ""}`;
  /** O que o app vê na leitura da mesa: os vídeos (todos) e a oferta pendente (só o dono). */
  function paraMesa(codigo, uid, dono) {
    if (!ligado()) return { videos: [], ofertaVideo: null };
    const lista = db.prepare("SELECT * FROM videos_combate WHERE codigo = ? AND estado IN ('oferta', 'recusado', 'gerando', 'pronto', 'erro') ORDER BY criadoEm DESC LIMIT ?").all(codigo, MAX_VIDEOS_POR_MESA);
    const cobranca = !!CR.config?.().cobrancaAtiva;
    const videos = lista.map((v) => ({ id: v.id, estado: v.estado, criadoEm: v.criadoEm, titulo: v.titulo || "", creditos: v.creditos || custoAtual(), cobranca,
      vitoria: !!json(v.dados)?.vitoria, ...(v.estado === "pronto" ? { url: urlDe(v, false), baixar: urlDe(v, true), duracao: v.duracao || 0 } : {}) }));
    const oferta = uid === dono ? videos.find((v) => v.estado === "oferta") || null : null;
    return { videos, ofertaVideo: oferta };
  }

  const donoDe = (codigo) => db.prepare("SELECT dono FROM mesas WHERE codigo = ?").get(codigo)?.dono;
  function linhaDoPedido(req, res) {
    const codigo = mesaDoMembro(req, res); if (!codigo) return null;
    if (!ligado()) { erro(res, 503, "O vídeo do combate não está disponível neste servidor."); return null; }
    const v = db.prepare("SELECT * FROM videos_combate WHERE id = ? AND codigo = ?").get(String(req.params.id || ""), codigo);
    if (!v) { erro(res, 404, "Vídeo não encontrado."); return null; }
    if (donoDe(codigo) !== req.uid) { erro(res, 403, "Só o dono da mesa decide sobre o vídeo do combate."); return null; }
    return { codigo, v };
  }

  app.post("/api/mesa/:codigo/video-combate/:id/gerar", authMw, (req, res) => {
    const p = linhaDoPedido(req, res); if (!p) return;
    const { codigo, v } = p;
    if (v.estado === "gerando") return erro(res, 409, "O vídeo já está sendo gerado.");
    if (v.estado === "pronto") return erro(res, 409, "O vídeo já está pronto.");
    if (v.estado === "expirado") return erro(res, 409, "Esse combate não tem mais vídeo para gerar.");
    if (!d.chaveIA()) return erro(res, 503, "API key não configurada.");
    const sem = CR.bloqueio ? CR.bloqueio(codigo, req.uid, d.idiomaDe(req)) : null;
    if (sem) return erro(res, 402, sem);
    db.prepare("UPDATE videos_combate SET estado = 'gerando', falha = NULL, atualizadoEm = ? WHERE id = ?").run(agora(), v.id);
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true });
    // em segundo plano, um vídeo por vez, no contexto do dono: o custo da IA entra na conta dele
    const pedido = { uid: req.uid, body: { codigo }, params: {}, path: "", get: () => "" };
    fila = fila.then(() => new Promise((ok) => d.contextoMw(pedido, null, () => ok(gerar(v.id))))).catch((e) => console.error(`[video] ${e.message}`));
  });

  app.post("/api/mesa/:codigo/video-combate/:id/recusar", authMw, (req, res) => {
    const p = linhaDoPedido(req, res); if (!p) return;
    if (p.v.estado === "oferta") db.prepare("UPDATE videos_combate SET estado = 'recusado', atualizadoEm = ? WHERE id = ?").run(agora(), p.v.id);
    broadcast(p.codigo, "atualizar", {});
    res.json({ ok: true });
  });

  // o arquivo: o endereço leva uma chave sorteada (dá para abrir no navegador do celular, sem login)
  app.get("/videos/:nome", (req, res) => {
    const m = String(req.params.nome || "").match(/^([0-9a-f-]{36})-([0-9a-f]{24})\.mp4$/);
    const v = m && db.prepare("SELECT * FROM videos_combate WHERE id = ? AND chave = ? AND estado = 'pronto'").get(m[1], m[2]);
    const arq = v && path.join(pastaVideos, v.arquivo || "");
    if (!v || !fs.existsSync(arq)) return res.status(404).send("Vídeo não encontrado.");
    if (req.query.baixar) res.attachment(`mesa-viva-combate-${new Date(v.criadoEm).toISOString().slice(0, 10)}.mp4`);
    res.sendFile(arq, { headers: { "Content-Type": "video/mp4", "Cache-Control": "private, max-age=86400" } });
  });

  let fila = Promise.resolve();

  /** Caminho local de uma imagem do jogo (/images/..., /icones/... ou o endereço do próprio servidor), ou baixa para `pasta`. */
  async function imagemLocal(url, pasta, nome) {
    if (!url || typeof url !== "string" || url.startsWith("data:")) return null;
    const base = d.baseUrl();
    let rel = url.startsWith(base) ? url.slice(base.length) : url.startsWith("/") ? url : null;
    if (rel) {
      rel = decodeURIComponent(rel.split("?")[0]);
      const arq = path.join(d.pastaPublica, path.normalize(rel).replace(/^([/\\])+/, ""));
      if (!arq.startsWith(d.pastaPublica)) return null;
      return fs.existsSync(arq) && ehImagem(arq) ? arq : null;
    }
    if (!/^https:\/\//.test(url)) return null;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 15 * 1024 * 1024) return null;
      const arq = path.join(pasta, nome);
      fs.writeFileSync(arq, buf);
      return ehImagem(arq) ? arq : null;
    } catch { return null; }
  }

  /** Título e cenas pela IA; se falhar, um roteiro simples a partir dos destaques. */
  async function escreverCenas(dados, plano) {
    const tema = T.temaPorId(dados.tema), en = dados.idioma === "en";
    const pjs = dados.pjs.map((p) => `${p.nome} (${[p.raca, p.classe].filter(Boolean).join(" ")}${p.aparencia ? `; ${p.aparencia}` : ""})`).join("; ");
    const inimigos = [...new Set(dados.inimigos.map((i) => i.nome.replace(/\s+\d+$/, "")))].join(", ");
    const prompt = `Você escreve o roteiro de um vídeo curto que resume um combate de RPG de mesa, no tema "${tema.nome}".
Lugar: ${dados.mapa.descricao || dados.cena || "o campo de batalha"}.
Personagens: ${pjs}.
Inimigos: ${inimigos}.
Momentos da luta: ${plano.destaques.join("; ") || "uma luta dura"}.
Fim: ${dados.vitoria ? "o grupo vence" : "o grupo cai"}.

Responda SOMENTE com um objeto JSON: {"titulo": "...", "cenas": [{"legenda": "...", "imagem": "..."}]} com exatamente ${N_CENAS} cenas, em ordem:
1) o grupo encara os inimigos; 2) o momento mais forte da luta; 3) a virada; 4) ${dados.vitoria ? "a vitória" : "a queda do grupo"}.
- "titulo": até 6 palavras, ${en ? "em inglês" : "em português"}, como o nome de um episódio.
- "legenda": uma frase de até 14 palavras ${en ? "em inglês" : "em português"}, no passado, com os nomes.
- "imagem": descrição visual em inglês para gerar a ilustração: quem aparece (raça, classe, roupa, arma), a ação, o lugar e a luz. Sem texto escrito na imagem.`;
    try {
      const r = await M.perguntar(d.chaveIA(), prompt, "rapido", 1500, 0.8);
      const cenas = Array.isArray(r?.cenas) ? r.cenas.filter((c) => c && typeof c.imagem === "string" && c.imagem.trim()).slice(0, N_CENAS) : [];
      if (cenas.length >= 2) return { titulo: limpo(r.titulo).slice(0, 60) || (en ? "The battle" : "A batalha"), cenas: cenas.map((c) => ({ legenda: limpo(c.legenda).slice(0, 120), imagem: limpo(c.imagem).slice(0, 600) })) };
    } catch (e) { console.log(`[video] roteiro da IA falhou: ${e.message}`); }
    const nomes = dados.pjs.map((p) => p.nome).join(", ");
    return {
      titulo: en ? "The battle" : "A batalha",
      cenas: [
        { legenda: en ? `${nomes} face the enemies.` : `${nomes} encaram os inimigos.`, imagem: `heroes facing ${inimigos} in ${dados.mapa.descricao || "a battlefield"}` },
        { legenda: plano.destaques[0] || (en ? "Steel and magic clash." : "Aço e magia se chocam."), imagem: `epic clash between heroes and ${inimigos}` },
        { legenda: en ? "The fight turns." : "A luta vira.", imagem: `dramatic turning point of a battle against ${inimigos}` },
        { legenda: dados.vitoria ? (en ? "Victory!" : "Vitória!") : (en ? "The party falls." : "O grupo cai."), imagem: dados.vitoria ? "victorious heroes standing after the battle" : "fallen heroes after a lost battle" },
      ],
    };
  }

  /** O replay do mapa de um combate gravado. */
  function plano(codigo, combate, dados) {
    const quadros = db.prepare("SELECT pos, pv, logAte FROM video_quadros WHERE codigo = ? AND combate = ? ORDER BY n").all(codigo, combate)
      .map((q) => ({ pos: json(q.pos), pv: json(q.pv), logAte: q.logAte }));
    const logs = db.prepare("SELECT id, tipo, texto, res, ok FROM log WHERE codigo = ? AND id > ? AND id <= ? ORDER BY id").all(codigo, dados.logDe, dados.logAte)
      .map((l) => ({ ...l, ok: l.ok == null ? null : !!l.ok }));
    return planejar(dados, quadros, logs, d.traduzir);
  }

  async function gerar(id) {
    const v = db.prepare("SELECT * FROM videos_combate WHERE id = ?").get(id);
    if (!v) return;
    const dados = json(v.dados);
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-"));
    const falhar = (msg) => {
      console.error(`[video] ${v.codigo}: ${msg}`);
      db.prepare("UPDATE videos_combate SET estado = 'erro', falha = ?, atualizadoEm = ? WHERE id = ?").run(String(msg).slice(0, 300), agora(), id);
      broadcast(v.codigo, "atualizar", {});
    };
    try {
      const roteiroMapa = plano(v.codigo, v.combate, dados);
      if (roteiroMapa.passos.length < MIN_PASSOS) return falhar("combate curto demais para um vídeo");
      const roteiro = await escreverCenas(dados, roteiroMapa);
      const tema = T.temaPorId(dados.tema);
      const cenas = [];
      for (const [i, c] of roteiro.cenas.entries()) {
        const url = await M.gerarImagem(d.chaveIA(), `${tema.estiloImagem}. ${c.imagem}. Cena de ação de um combate, enquadramento vertical, sem texto nem letras.`, d.baseUrl(), 1, "video", { aspect_ratio: "9:16" });
        const arq = await imagemLocal(url, pasta, `ilustracao${i}`);
        if (arq) cenas.push({ img: arq, legenda: c.legenda });
      }
      const pecas = [];
      for (const [i, p] of [...dados.pjs.map((x) => ({ ...x, pj: true })), ...dados.inimigos].entries()) {
        pecas.push({ id: p.id, nome: p.nome, pj: !!p.pj, img: await imagemLocal(p.pj ? p.imagem : p.icone, pasta, `retrato${i}`) });
      }
      const en = dados.idioma === "en";
      fs.mkdirSync(pastaVideos, { recursive: true });
      const arquivo = `${id}.mp4`;
      const duracao = await render({
        bin, fonte, pasta, saida: path.join(pastaVideos, arquivo), en,
        titulo: roteiro.titulo, subtitulo: tema.nome, mapa: dados.mapa, mapaImg: await imagemLocal(dados.mapa.imagem, pasta, "mapa"),
        pecas, roteiro: roteiroMapa, cenas, musica: path.join(d.pastaPublica, "sons", "musica_combate.ogg"),
        fim: dados.vitoria ? (en ? "VICTORY!" : "VITÓRIA!") : (en ? "DEFEAT" : "DERROTA"),
      });
      db.prepare("UPDATE videos_combate SET estado = 'pronto', titulo = ?, arquivo = ?, duracao = ?, atualizadoEm = ? WHERE id = ?").run(roteiro.titulo, arquivo, duracao, agora(), id);
      registrar(v.codigo, { tipo: "sys", texto: `O vídeo do combate "${roteiro.titulo}" está pronto: baixe em Ajustes → Vídeos.` });
      broadcast(v.codigo, "atualizar", {});
    } catch (e) {
      falhar(e.message || String(e));
    } finally {
      try { fs.rmSync(pasta, { recursive: true, force: true }); } catch {}
    }
  }

  return {
    aoGravarCombate, aoFimDoCombate, paraMesa, ligado,
    /** Testes: troca o montador do vídeo (sem ffmpeg) e liga o recurso. */
    usarRenderizador(fn) { render = fn; bin = bin || "ffmpeg"; fonte = fonte || __filename; },
    esperar: () => fila,
  };
}

module.exports = { instalar, planejar, golpesDaLinha, quebrar, geometria, custoEmCreditos, renderizar, procurarFfmpeg, procurarFonte, ehImagem, N_CENAS, MIN_PASSOS };
