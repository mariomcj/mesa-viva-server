/**
 * Vídeo do combate, sem IA: não gasta créditos.
 *
 * Durante um combate com mapa, o servidor guarda um quadro a cada mudança (posições, vida e chão em chamas ou gelado)
 * junto com o ponto do diário até onde ele vale; no fim, guarda também o terreno, o lugar e o corpo e as armas de cada um.
 * A luta fica em Ajustes → Vídeos e o dono da mesa gera o vídeo quando quiser:
 *   1. o celular dele grava a animação 3D da luta (public/mapa3d/filme.html, com o roteiro de video-3d.js): golpes comuns
 *      acelerados e câmera de perto, em câmera lenta, nos momentos importantes;
 *   2. manda as imagens para cá e o ffmpeg junta a música da luta e os sons dos golpes.
 * App antigo, ou celular que não consegue gravar: o servidor monta com o ffmpeg o replay visto de cima (peças andando,
 * golpes, dano e quedas) com a música. MP4 em pé (720×1280) nos dois casos.
 * Pronto, o vídeo aparece para todos da mesa. Sem o ffmpeg no servidor (ou VIDEO_COMBATE=0), nada disso aparece.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const AMB = require("./ambiente-musica");   // a faixa do lugar da luta
const V3 = require("./video-3d");
const F3 = require("./figura3d");
const { spawn, spawnSync } = require("child_process");

const L = 720, A = 1280, FPS = 24;
const MIN_PASSOS = 3;                 // combate curto demais não vira vídeo
const MAX_REPLAY_S = 45;              // o replay do mapa inteiro cabe em ~45 s
// tempos de um passo (s), antes da escala: andar, cada golpe, o que sobra depois do último golpe, passo só de andar
const T_ANDAR = 0.45, T_GOLPE = 0.9, T_CAUDA = 0.85, T_CAUDA_QUEDA = 1.05, T_SO_ANDAR = 0.55;
const ESCALA_MIN = 0.55, ESCALA_PISO = 0.4;
const DUR_ABERTURA = 3.4, DUR_FIM = 4.5;
const MAX_VIDEOS_POR_MESA = 10;
const VOLUME_MUSICA = 0.9;
const VALE_O_ENVIO_MS = 60 * 60_000;   // do pedido de gravação até o vídeo chegar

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
function legendaDoPasso(linhas, golpes, nomeDe, en, traduzir, caidos = []) {
  // vários golpes no mesmo passo: a legenda conta o que derrubou alguém
  const g = golpes.find((x) => !x.area && x.acertou && caidos.includes(nomeDe(x.alvo))) || golpes.find((x) => !x.area);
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

const r2 = (n) => Math.round(n * 100) / 100;
/**
 * Tempos de um passo, na escala `f`: `mov` (fim da andada), `t` de cada golpe (o instante do impacto; os golpes da
 * mesma área batem juntos) e `dur`.
 */
function cronometrar(p, f) {
  p.mov = p.moveu ? r2(T_ANDAR * f) : 0;
  let n = 0, t = 0;
  for (const g of p.golpes) {
    if (!g.area || n === 0) { t = p.mov + (0.3 + n * T_GOLPE) * f; n++; }
    g.t = r2(t);
  }
  const cauda = p.caem.length ? T_CAUDA_QUEDA : T_CAUDA;
  p.dur = r2(n ? p.mov + (0.3 + (n - 1) * T_GOLPE + cauda) * f : p.caem.length ? p.mov + 1.1 * f : Math.max(p.mov, T_SO_ANDAR * f) + 0.1 * f);
}
const totalDe = (passos) => passos.reduce((s, p) => s + p.dur, 0);

/**
 * O roteiro do replay. `dados`: { pjs, inimigos, idioma }; `quadros`: [{ pos: {id: [x, y]}, pv: {id: n}, logAte }],
 * em ordem; `logs`: linhas do diário do combate, em ordem de id.
 * Devolve { passos: [{ de, para, pvAntes, pvDepois, moveu, mov, dur, legenda, golpes: [{ id, de, dano, acertou, critico, area, t }],
 * caem: [id] }], destaques }.
 */
function planejar(dados, quadros, logs, traduzir) {
  const en = dados?.idioma === "en";
  const pessoas = [...(dados?.pjs || []).map((p) => ({ ...p, pj: true })), ...(dados?.inimigos || [])];
  const porNome = new Map(pessoas.map((p) => [chave(p.nome), p]));
  const idDe = (nome) => porNome.get(chave(nome))?.id || null;
  const nomeDe = (nome) => porNome.get(chave(nome))?.nome || null;
  const nomePorId = (id) => pessoas.find((x) => x.id === id)?.nome || id;
  let passos = [];
  for (let i = 1; i < (quadros || []).length; i++) {
    const a = quadros[i - 1], b = quadros[i];
    const linhas = (logs || []).filter((l) => l.id > (a.logAte || 0) && l.id <= (b.logAte || 0));
    const golpes = linhas.flatMap(golpesDaLinha);
    const caem = Object.keys(b.pv || {}).filter((id) => (a.pv?.[id] ?? 1) > 0 && b.pv[id] <= 0);
    const moveu = Object.keys(b.pos || {}).some((id) => a.pos?.[id] && b.pos[id] && (a.pos[id][0] !== b.pos[id][0] || a.pos[id][1] !== b.pos[id][1]));
    if (!moveu && !golpes.length && !caem.length) continue;
    // a área não diz quem lançou: é quem fez o golpe anterior da mesma linha do replay
    let atacante = null;
    const lista = [];
    for (const g of golpes) {
      if (!g.area) atacante = idDe(g.de);
      const id = idDe(g.alvo);
      if (id) lista.push({ id, de: g.area ? atacante : idDe(g.de), dano: g.dano, acertou: g.acertou, critico: g.critico, area: !!g.area });
    }
    let legenda = legendaDoPasso(linhas, golpes, nomeDe, en, traduzir, caem.map(nomePorId));
    if (caem.length) {
      const nomes = caem.map(nomePorId);
      const queda = en ? `${nomes.join(", ")} ${nomes.length > 1 ? "fall" : "falls"}!` : `${nomes.join(", ")} ${nomes.length > 1 ? "caem" : "cai"}!`;
      legenda = legenda ? `${legenda} — ${queda}` : queda;
    }
    passos.push({ de: a.pos || {}, para: b.pos || {}, pvAntes: a.pv || {}, pvDepois: b.pv || {}, moveu, legenda, golpes: lista, caem });
  }
  // o replay cabe em ~MAX_REPLAY_S: primeiro tudo mais rápido; depois os passos só de andar se juntam ao seguinte
  let f = 1;
  const medir = () => { for (const p of passos) cronometrar(p, f); return totalDe(passos); };
  let total = medir();
  if (total > MAX_REPLAY_S) { f = Math.max(ESCALA_MIN, MAX_REPLAY_S / total); total = medir(); }
  for (let i = 0; total > MAX_REPLAY_S && i < passos.length - 1;) {
    const p = passos[i], q = passos[i + 1];
    if (p.golpes.length || p.caem.length) { i++; continue; }
    passos.splice(i, 2, { ...q, de: p.de, pvAntes: p.pvAntes, moveu: true, legenda: q.legenda || p.legenda });
    cronometrar(passos[i], f);
    total = totalDe(passos);
  }
  if (total > MAX_REPLAY_S) { f = Math.max(ESCALA_PISO, f * MAX_REPLAY_S / total); medir(); }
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

/** Casas onde a luta aconteceu ([c0, l0, c1, l1]), com uma casa de folga e um tamanho mínimo, dentro do mapa. */
function caixaDaLuta(mapa, passos) {
  const col = Math.max(1, Number(mapa?.colunas) || 10), lin = Math.max(1, Number(mapa?.linhas) || 14);
  const xs = [], ys = [];
  for (const p of passos || []) for (const pos of [...Object.values(p.de || {}), ...Object.values(p.para || {})]) if (Array.isArray(pos)) { xs.push(pos[0]); ys.push(pos[1]); }
  if (!xs.length) return [0, 0, col - 1, lin - 1];
  const faixa = (a, b, min, max) => {
    a -= 1; b += 1;
    while (b - a + 1 < min) { if (a > 0) a--; if (b - a + 1 < min && b < max - 1) b++; if (a <= 0 && b >= max - 1) break; }
    return [Math.max(0, a), Math.min(max - 1, b)];
  };
  const [c0, c1] = faixa(Math.min(...xs), Math.max(...xs), Math.min(col, 7), col);
  const [l0, l1] = faixa(Math.min(...ys), Math.max(...ys), Math.min(lin, 9), lin);
  return [c0, l0, c1, l1];
}

/** Geometria do mapa no vídeo: só a parte da luta (`caixa`), com casas de `lado` px e o canto em (ox, oy). */
function geometria(mapa, caixa) {
  const col = Math.max(1, Number(mapa?.colunas) || 10), lin = Math.max(1, Number(mapa?.linhas) || 14);
  const [c0, l0, c1, l1] = caixa || [0, 0, col - 1, lin - 1];
  const vc = c1 - c0 + 1, vl = l1 - l0 + 1;
  const lado = Math.min(96, Math.floor(Math.min((L - 40) / vc, (A - 330) / vl)));
  const w = lado * vc, h = lado * vl;
  return { col, lin, c0, l0, vc, vl, lado, w, h, ox: Math.round((L - w) / 2), oy: 150 + Math.max(0, Math.floor((A - 330 - h) / 2)) };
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

const COR_PJ = "0x6fd08c", COR_INI = "0xe05a4a", OURO = "0xf2c14e";
const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-r", String(FPS)];
/** Expressão do ffmpeg entre aspas, com as vírgulas escapadas (para caber dentro do filter_complex). */
const ex = (e) => `'${String(e).replace(/,/g, "\\,")}'`;
/** Nome que cabe em `max` letras; o número do fim ("Capanga Cultista VIII") fica, porque é ele que diz qual é. */
const nomeCurto = (s, max = 18) => {
  const t = limpo(s);
  if (t.length <= max) return t;
  const fim = (t.match(/\s(?:[IVXLC]+|\d+)$/) || [""])[0];
  return `${t.slice(0, Math.max(3, max - 1 - fim.length)).trim()}…${fim}`;
};
/** "Capanga Cultista VIII" → "Capanga Cultista" (para juntar os inimigos iguais na abertura). */
const nomeDoGrupo = (s) => limpo(s).replace(/\s+(?:[IVXLC]+|\d+)$/, "");

/**
 * Monta o MP4. `p`: { bin, fonte, pasta (de trabalho, vazia), saida, en, titulo, subtitulo, mapaImg|null, mapa,
 * pecas: [{ id, nome, pj, img|null }], roteiro (de planejar), musica|null, fim: texto da faixa final }.
 * Devolve a duração em segundos.
 */
async function renderizar(p) {
  const { bin, pasta } = p;
  const ps = p.roteiro.passos || [];
  const g = geometria(p.mapa, caixaDaLuta(p.mapa, ps));
  const S = Math.max(20, Math.round(g.lado * 0.84));
  fs.copyFileSync(p.fonte, path.join(pasta, "fonte.ttf"));
  let nTxt = 0;
  const txt = (t) => { const nome = `t${nTxt++}.txt`; fs.writeFileSync(path.join(pasta, nome), t, "utf8"); return nome; };
  const texto = (t, extra) => `drawtext=fontfile=fonte.ttf:textfile=${txt(t)}:${extra}`;
  // várias linhas, cada uma centrada (o drawtext deixa as linhas de um mesmo texto alinhadas à esquerda)
  const centrado = (quebrado, tam, y, estilo) => quebrado.split("\n").map((linha, i) =>
    texto(linha, `fontsize=${tam}:x=(w-tw)/2:y=${y + i * Math.round(tam * 1.32)}:${estilo}`)).join(",");
  const clipes = [];
  let duracao = 0;
  const clipe = async (args, dur) => { const n = `c${String(clipes.length).padStart(3, "0")}.mp4`; await rodar(bin, [...args, ...enc, "-an", n], pasta); clipes.push(n); duracao += dur; };
  const png = (args, nome) => rodar(bin, [...args, "-frames:v", "1", nome], pasta);
  const circulo = (lado, alfa = 255) => `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-${lado / 2},Y-${lado / 2}),${lado / 2}),${alfa},0)'`;

  // fundo do replay: a parte do mapa onde a luta aconteceu (imagem ou tabuleiro) e o título no alto
  const tit = quebrar(p.titulo, 26);
  const mapaFiltro = p.mapaImg
    ? `[1]scale=${g.lado * g.col}:${g.lado * g.lin},crop=${g.w}:${g.h}:${g.c0 * g.lado}:${g.l0 * g.lado}[m]`
    : `color=c=0x2b3a2a:s=${g.w}x${g.h},drawgrid=w=${g.lado}:h=${g.lado}:t=1:c=white@0.18[m]`;
  if (p.mapaImg) fs.copyFileSync(p.mapaImg, path.join(pasta, "mapa_orig"));
  await png(["-f", "lavfi", "-i", `color=c=0x111518:s=${L}x${A}`, ...(p.mapaImg ? ["-i", "mapa_orig"] : []), "-filter_complex",
    `${mapaFiltro};[0][m]overlay=${g.ox}:${g.oy}`], "mapa_limpo.png");
  await png(["-i", "mapa_limpo.png", "-vf", centrado(tit, 42, 40, `fontcolor=${OURO}:borderw=2:bordercolor=black`)], "fundo.png");

  // peças: círculo com a borda da cor do lado e o retrato (ou as iniciais); a versão "caída" é cinza com um X vermelho
  const peca = async (pc, lado, nome, chaveImg) => {
    const cor = pc.pj ? COR_PJ : COR_INI, b = Math.max(3, Math.round(lado / 16));
    if (pc.img) {
      if (!fs.existsSync(path.join(pasta, chaveImg))) fs.copyFileSync(pc.img, path.join(pasta, chaveImg));
      await png(["-f", "lavfi", "-i", `color=c=${cor}:s=${lado}x${lado}`, "-i", chaveImg, "-filter_complex",
        `[0]${circulo(lado)}[b];[1]scale=${lado - 2 * b}:${lado - 2 * b}:force_original_aspect_ratio=increase,crop=${lado - 2 * b}:${lado - 2 * b},${circulo(lado - 2 * b)}[r];[b][r]overlay=${b}:${b}`], nome);
    } else {
      const ini = limpo(pc.nome).split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "?";
      await png(["-f", "lavfi", "-i", `color=c=0x1f2a30:s=${lado}x${lado}`, "-filter_complex",
        `drawbox=x=0:y=0:w=${lado}:h=${lado}:color=${cor}:t=${b + 1},${texto(ini, `fontsize=${Math.round(lado * 0.42)}:fontcolor=white:x=(w-tw)/2:y=(h-th)/2`)},${circulo(lado)}`], nome);
    }
  };
  const xa = Math.round(S * 0.2), xb = Math.round(S * 0.8), xt = Math.max(2, Math.round(S / 11));
  for (const [i, pc] of p.pecas.entries()) {
    pc.arquivo = `p${i}.png`; pc.caido = `k${i}.png`;
    await peca(pc, S, pc.arquivo, `r${i}`);
    await png(["-i", pc.arquivo, "-f", "lavfi", "-i", `color=c=black@0:s=${S}x${S}`, "-filter_complex",
      `[0]format=rgba,colorchannelmixer=.2:.3:.07:0:.2:.3:.07:0:.2:.3:.07:0[cz];` +
      `[1]format=rgba,geq=r='225':g='38':b='32':a='if(between(X,${xa},${xb})*between(Y,${xa},${xb})*(lt(abs(X-Y),${xt})+lt(abs(X+Y-${S}),${xt})),255,0)'[x];[cz][x]overlay`], pc.caido);
  }
  // efeitos: anel de quem ataca, estouro do impacto (normal e crítico) e o clarão vermelho no alvo
  const R = S + 14, B = Math.round(S * 2.1), BC = Math.round(S * 2.6);
  await png(["-f", "lavfi", "-i", `color=c=black@0:s=${R}x${R}`, "-vf",
    `format=rgba,geq=r='255':g='213':b='74':a='if(between(hypot(X-${R / 2},Y-${R / 2}),${R / 2 - 6},${R / 2}),255,0)'`], "anel.png");
  const estouro = (lado, cor) => ["-f", "lavfi", "-i", `color=c=black@0:s=${lado}x${lado}`, "-vf",
    `format=rgba,geq=r='255':g='${cor.g}-${cor.gq}*hypot(X-${lado / 2},Y-${lado / 2})/${lado / 2}':b='${cor.b}*(1-hypot(X-${lado / 2},Y-${lado / 2})/${lado / 2})':` +
    `a='if(lt(hypot(X-${lado / 2},Y-${lado / 2})/${lado / 2},0.42+0.58*pow(abs(cos(5*atan2(Y-${lado / 2},X-${lado / 2}))),4)),235,0)'`];
  await png(estouro(B, { g: 190, gq: 150, b: 60 }), "estouro.png");
  await png(estouro(BC, { g: 240, gq: 60, b: 150 }), "estouroC.png");
  await png(["-f", "lavfi", "-i", `color=c=0xff2a1a:s=${S}x${S}`, "-vf", circulo(S, 150)], "clarao.png");

  const X = (pos) => g.ox + (pos[0] - g.c0) * g.lado + Math.round((g.lado - S) / 2);
  const Y = (pos) => g.oy + (pos[1] - g.l0) * g.lado + Math.round((g.lado - S) / 2);
  const caiu = p.en ? "DOWN" : "CAIU", errou = p.en ? "MISS" : "ERROU", critico = p.en ? "CRITICAL!" : "CRÍTICO!";

  /** Um trecho do replay no mapa. `ps`: o passo; `final`: { faixa } para o quadro parado do fim. */
  const passo = async (ps, final) => {
    const dur = final ? DUR_FIM : ps.dur;
    const posA = (id) => ps.de[id] || ps.para[id], posB = (id) => ps.para[id] || ps.de[id];
    const pecas = p.pecas.filter((pc) => posA(pc.id) && posB(pc.id));
    const golpes = final ? [] : (ps.golpes || []).filter((gl) => posB(gl.id));
    const ins = [];
    const entrada = (arq) => { ins.push("-i", arq); return ins.length / 2; };
    const camadas = [];       // [rótulo da entrada, x, y, enable]
    // onde cada peça está no instante t: a andada, o avanço de quem ataca, o tremor de quem leva e a esquiva de quem escapa
    const movX = {}, movY = {};
    for (const pc of pecas) {
      const a = posA(pc.id), b = posB(pc.id);
      const anda = !final && ps.mov > 0 && (a[0] !== b[0] || a[1] !== b[1]);
      let x = anda ? `${X(a)}+(${X(b) - X(a)})*min(1,t/${ps.mov})` : `${X(b)}`;
      let y = anda ? `${Y(a)}+(${Y(b) - Y(a)})*min(1,t/${ps.mov})` : `${Y(b)}`;
      for (const gl of golpes) {
        const alvo = posB(gl.id);
        if (gl.de === pc.id && !gl.area && gl.id !== pc.id) {
          // avança na direção do alvo: até 40% do caminho, no máximo 0,7 casa (de longe é só um tranco)
          const dx = X(alvo) - X(b), dy = Y(alvo) - Y(b), k = Math.min(0.4, (0.7 * g.lado) / Math.max(1, Math.hypot(dx, dy)));
          const curva = `sin(PI*clip((t-${r2(gl.t - 0.2)})/0.4,0,1))`;
          x += `+${r2(dx * k)}*${curva}`; y += `+${r2(dy * k)}*${curva}`;
        }
        if (gl.id === pc.id && gl.acertou) x += `+${Math.max(3, Math.round(S / 9))}*sin(t*80)*between(t,${gl.t},${r2(gl.t + 0.3)})`;
        if (gl.id === pc.id && !gl.acertou) {
          const atk = gl.de && posB(gl.de);
          const lado = atk && X(atk) > X(b) ? -1 : 1;
          x += `+${Math.round(lado * g.lado * 0.32)}*sin(PI*clip((t-${r2(gl.t - 0.08)})/0.4,0,1))`;
        }
      }
      movX[pc.id] = x; movY[pc.id] = y;
    }
    const pvAntes = final ? ps.pvDepois || {} : ps.pvAntes || {};
    const quedaEm = (id) => {
      const ult = golpes.filter((gl) => gl.id === id && gl.acertou).pop();
      return r2(ult ? ult.t + 0.3 : ps.mov + 0.5);
    };
    // 0) os caídos, por baixo de tudo: quem vivo pisa na mesma casa aparece por cima
    for (const pc of pecas) {
      if ((pvAntes[pc.id] ?? 1) <= 0) camadas.push([entrada(pc.caido), movX[pc.id], movY[pc.id], null]);
      else if (!final && ps.caem.includes(pc.id)) camadas.push([entrada(pc.caido), movX[pc.id], movY[pc.id], `gte(t,${quedaEm(pc.id)})`]);
    }
    // 1) estouros e anéis atrás das peças vivas
    for (const gl of golpes) {
      const alvo = posB(gl.id);
      if (gl.acertou) {
        const lado = gl.critico ? BC : B;
        camadas.push([entrada(gl.critico ? "estouroC.png" : "estouro.png"), `${X(alvo) + Math.round((S - lado) / 2)}`, `${Y(alvo) + Math.round((S - lado) / 2)}`,
          `between(t,${gl.t},${r2(gl.t + 0.34)})`]);
      }
      if (gl.de && !gl.area && movX[gl.de]) camadas.push([entrada("anel.png"), `${movX[gl.de]}-7`, `${movY[gl.de]}-7`, `between(t,${r2(gl.t - 0.5)},${r2(gl.t + 0.4)})`]);
    }
    // 2) as peças vivas (a que cai troca pela versão caída no instante da queda; os caídos já foram desenhados embaixo)
    for (const pc of pecas) {
      if ((pvAntes[pc.id] ?? 1) <= 0) continue;
      const cai = !final && ps.caem.includes(pc.id);
      camadas.push([entrada(pc.arquivo), movX[pc.id], movY[pc.id], cai ? `lt(t,${quedaEm(pc.id)})` : null]);
    }
    // 3) o clarão vermelho por cima de quem levou o golpe
    for (const gl of golpes) if (gl.acertou) camadas.push([entrada("clarao.png"), movX[gl.id], movY[gl.id], `between(t,${gl.t},${r2(gl.t + 0.24)})`]);

    let f = "", ant = "0";
    camadas.forEach(([n, x, y, en], j) => {
      f += `[${ant}][${n}]overlay=x=${ex(x)}:y=${ex(y)}${en ? `:enable=${ex(en)}` : ""}[v${j}];`;
      ant = `v${j}`;
    });

    // 4) textos: nomes de quem ataca (em cima, dourado) e de quem leva (embaixo), dano subindo, erro, crítico e queda
    const extras = [];
    const noTopo = (pos) => Y(pos) - 8, embaixo = (pos) => Y(pos) + S + 6;
    const cx = (pos) => X(pos) + S / 2;
    const xCentro = (pos) => ex(`max(6,min(w-tw-6,${cx(pos)}-tw/2))`);
    const sumir = (t0, t1) => ex(`if(lt(t,${t1}),1,max(0,1-(t-${t1})/0.3))`);
    const tam = Math.max(18, Math.min(24, Math.round(S * 0.5))), alturaNome = tam + 16;
    const nomeAcima = {};      // id → o nome do alvo ficou em cima da peça (o atacante vem de baixo)
    for (const gl of golpes) {
      const alvo = posB(gl.id);
      const quem = gl.de && gl.de !== gl.id ? posB(gl.de) : null;
      const deBaixo = !!quem && Y(quem) > Y(alvo);
      if (!gl.area) {
        const nome = (id) => p.pecas.find((x) => x.id === id)?.nome || "";
        if (quem) extras.push(texto(nomeCurto(nome(gl.de)), `fontsize=${tam}:fontcolor=${OURO}:box=1:boxcolor=black@0.7:boxborderw=5:x=${xCentro(quem)}:y=${deBaixo ? embaixo(quem) : `${noTopo(quem)}-th-6`}:enable=${ex(`between(t,${r2(gl.t - 0.5)},${r2(gl.t + 0.55)})`)}`));
        extras.push(texto(nomeCurto(nome(gl.id)), `fontsize=${tam}:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5:x=${xCentro(alvo)}:y=${deBaixo ? `${noTopo(alvo)}-th-6` : embaixo(alvo)}:enable=${ex(`between(t,${r2(gl.t - 0.5)},${r2(gl.t + 0.75)})`)}`));
      }
      nomeAcima[gl.id] = deBaixo;
      const sobe = (dy) => ex(`${noTopo(alvo) - dy - (deBaixo ? alturaNome : 0)}-th-48*(t-${gl.t})`);
      if (gl.acertou) {
        extras.push(texto(`-${gl.dano}`, `fontsize=${gl.critico ? 66 : 54}:fontcolor=${gl.critico ? "0xffd54a" : "0xff4d3d"}:borderw=4:bordercolor=black:x=${xCentro(alvo)}:y=${sobe(0)}:alpha=${sumir(gl.t, r2(gl.t + 0.6))}:enable=${ex(`gte(t,${gl.t})`)}`));
        if (gl.critico) extras.push(texto(critico, `fontsize=32:fontcolor=0xffd54a:borderw=3:bordercolor=black:x=${xCentro(alvo)}:y=${sobe(70)}:alpha=${sumir(gl.t, r2(gl.t + 0.6))}:enable=${ex(`gte(t,${gl.t})`)}`));
      } else {
        extras.push(texto(errou, `fontsize=34:fontcolor=0xdfe6ea:borderw=3:bordercolor=black:x=${xCentro(alvo)}:y=${sobe(0)}:alpha=${sumir(gl.t, r2(gl.t + 0.5))}:enable=${ex(`gte(t,${gl.t})`)}`));
      }
    }
    if (!final) for (const id of ps.caem) {
      const pos = posB(id); if (!pos) continue;
      extras.push(texto(caiu, `fontsize=30:fontcolor=0xff5a4a:borderw=3:bordercolor=black:x=${xCentro(pos)}:y=${embaixo(pos) + (nomeAcima[id] === false ? alturaNome : 0)}:enable=${ex(`gte(t,${quedaEm(id)})`)}`));
    }
    if (final) {
      extras.push(`drawbox=x=0:y=${Math.round(A * 0.36) - 40}:w=${L}:h=190:color=black@0.6:t=fill`,
        texto(final.faixa, `fontsize=86:fontcolor=${OURO}:x=(w-tw)/2:y=${Math.round(A * 0.36)}:borderw=4:bordercolor=black`), "fade=t=in:d=0.4");
    } else if (ps.legenda) {
      const leg = quebrar(ps.legenda, 34);
      const n = leg.split("\n").length, alto = Math.max(130, 44 + n * 43), topo = A - 40 - alto;
      extras.push(`drawbox=x=0:y=${topo}:w=${L}:h=${alto}:color=black@0.6:t=fill`, centrado(leg, 32, topo + 22, "fontcolor=white"));
    }
    const fim = extras.length ? `[${ant}]${extras.join(",")}[saida]` : `[${ant}]null[saida]`;
    await clipe(["-loop", "1", "-t", String(dur), "-i", "fundo.png", ...ins, "-filter_complex", `${f}${fim}`, "-map", "[saida]", "-t", String(dur)], dur);
  };

  // abertura: o título e quem luta (os retratos dos personagens, "VS" e os inimigos, os iguais juntos)
  const abertura = async () => {
    const pjs = p.pecas.filter((x) => x.pj).slice(0, 8);
    const grupos = [];
    for (const x of p.pecas.filter((x) => !x.pj)) {
      const k = chave(nomeDoGrupo(x.nome)), gr = grupos.find((y) => y.k === k);
      if (gr) gr.n++; else grupos.push({ k, pc: x, nome: nomeDoGrupo(x.nome), n: 1 });
    }
    const inis = grupos.slice(0, 4);
    const G = pjs.length <= 3 ? 172 : 140, GI = inis.length <= 3 ? 150 : 130;
    const ins = [], camadas = [], extras = [];
    const linhaDe = (lista, lado, y0) => {
      const porLinha = 4;
      lista.forEach((item, i) => {
        const linha = Math.floor(i / porLinha), naLinha = Math.min(porLinha, lista.length - linha * porLinha), col = i % porLinha;
        const passoX = Math.min(lado + 36, Math.floor((L - 20) / naLinha));
        const x = Math.round(L / 2 - (naLinha * passoX) / 2 + col * passoX + (passoX - lado) / 2), y = y0 + linha * (lado + 60);
        item.x = x; item.y = y; item.larg = naLinha === 1 ? L - 40 : passoX - 6;
      });
      return y0 + Math.ceil(lista.length / 4) * (lado + 60);
    };
    const titulo = quebrar(p.titulo, 18), nT = titulo.split("\n").length;
    // altura de tudo, para centrar na tela
    const linhasPj = Math.ceil(pjs.length / 4), linhasIni = Math.ceil(inis.length / 4);
    const alto = nT * 77 + 50 + 70 + linhasPj * (G + 60) + (inis.length ? 120 + linhasIni * (GI + 60) : 0);
    const topo = Math.max(60, Math.round((A - alto) / 2));
    extras.push(centrado(titulo, 58, topo, `fontcolor=${OURO}:borderw=3:bordercolor=black`),
      centrado(quebrar(p.subtitulo, 34), 30, topo + nT * 77 + 10, "fontcolor=white@0.85"));
    let y = topo + nT * 77 + 120;
    const itensPj = pjs.map((pc) => ({ pc, nome: pc.nome }));
    y = linhaDe(itensPj, G, y);
    const yVs = y;
    const itensIni = inis.map((gr) => ({ pc: { ...gr.pc, nome: gr.nome }, nome: gr.n > 1 ? `${gr.nome} ×${gr.n}` : gr.nome }));
    linhaDe(itensIni, GI, yVs + 120);
    for (const [i, it] of [...itensPj.map((x) => [x, G]), ...itensIni.map((x) => [x, GI])].entries()) {
      const [item, lado] = it;
      const nome = `abre${i}.png`;
      await peca(item.pc, lado, nome, `ra${i}`);
      ins.push("-i", nome);
      camadas.push([ins.length / 2, item.x, item.y]);
      const tamNome = lado >= 150 ? 26 : 22;
      extras.push(texto(nomeCurto(item.nome, Math.max(6, Math.floor(item.larg / (tamNome * 0.64)))), `fontsize=${tamNome}:fontcolor=white:borderw=2:bordercolor=black:x=${ex(`max(4,min(w-tw-4,${item.x + lado / 2}-tw/2))`)}:y=${item.y + lado + 10}`));
    }
    if (inis.length) extras.push(texto("VS", `fontsize=72:fontcolor=${OURO}:borderw=4:bordercolor=black:x=(w-tw)/2:y=${yVs + 10}`));
    let f = `[0]colorchannelmixer=.35:0:0:0:0:.35:0:0:0:0:.35,boxblur=6[f0];`, ant = "f0";
    camadas.forEach(([n, x, yy], j) => { f += `[${ant}][${n}]overlay=${x}:${yy}[a${j}];`; ant = `a${j}`; });
    await clipe(["-loop", "1", "-t", String(DUR_ABERTURA), "-i", "mapa_limpo.png", ...ins, "-filter_complex",
      `${f}[${ant}]${extras.join(",")},fade=t=in:d=0.5[saida]`, "-map", "[saida]", "-t", String(DUR_ABERTURA)], DUR_ABERTURA);
  };

  // a ordem: abertura, o replay e o mapa parado com a faixa do fim
  await abertura();
  for (const x of ps) await passo(x);
  if (ps.length) await passo(ps[ps.length - 1], { faixa: p.fim });

  fs.writeFileSync(path.join(pasta, "lista.txt"), clipes.map((c) => `file '${c}'`).join("\n"));
  const musica = p.musica && fs.existsSync(p.musica) ? (fs.copyFileSync(p.musica, path.join(pasta, "musica.ogg")), "musica.ogg") : null;
  const total = Math.round(duracao * 100) / 100;
  const { entradas, filtro } = V3.mixagemDoFilme(musica, [], total, VOLUME_MUSICA);
  await rodar(bin, ["-f", "concat", "-safe", "0", "-i", "lista.txt", ...entradas,
    "-map", "0:v", ...(filtro ? ["-filter_complex", filtro, "-map", "[som]", "-c:a", "aac", "-b:a", "128k"] : []),
    "-c:v", "copy", "-t", String(total), "-movflags", "+faststart", "saida.mp4"], pasta);
  fs.renameSync(path.join(pasta, "saida.mp4"), p.saida);
  return total;
}

// ── Servidor ──

/**
 * `d`: { app, db, authMw, mesaDoMembro, erro, json, agora, broadcast, registrar, T, baseUrl() → endereço público, pastaPublica,
 *        pastaVideos, corpoDoFilme (express.raw), figuraDaFicha(ficha), mundo(mesa) → { periodo, clima }, traduzir }.
 */
function instalar(d) {
  const { app, db, authMw, mesaDoMembro, erro, json, agora, broadcast, registrar, T } = d;
  db.exec(`
    CREATE TABLE IF NOT EXISTS video_quadros (codigo TEXT NOT NULL, combate TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL,
      pos TEXT NOT NULL, pv TEXT NOT NULL, logAte INTEGER NOT NULL, PRIMARY KEY (codigo, combate, n));
    CREATE TABLE IF NOT EXISTS videos_combate (id TEXT PRIMARY KEY, codigo TEXT NOT NULL, combate TEXT NOT NULL, estado TEXT NOT NULL,
      criadoEm INTEGER NOT NULL, atualizadoEm INTEGER NOT NULL, dados TEXT NOT NULL, chave TEXT NOT NULL, titulo TEXT, arquivo TEXT,
      duracao REAL, creditos REAL, falha TEXT);
    CREATE INDEX IF NOT EXISTS videos_combate_mesa ON videos_combate (codigo, criadoEm);`);
  // 3d (gravado pelo celular) ou mapa (replay visto de cima); os de antes foram feitos com IA (simples ou animado)
  if (!db.prepare("PRAGMA table_info(videos_combate)").all().some((c) => c.name === "tipo")) db.exec("ALTER TABLE videos_combate ADD COLUMN tipo TEXT");
  // o chão (fogo, gelo) e a rodada de cada quadro; os quadros antigos ficam sem
  if (!db.prepare("PRAGMA table_info(video_quadros)").all().some((c) => c.name === "cena")) db.exec("ALTER TABLE video_quadros ADD COLUMN cena TEXT");
  // o servidor reiniciou no meio de uma geração: o dono pode tentar de novo em Ajustes
  db.prepare("UPDATE videos_combate SET estado = 'erro', falha = 'o servidor reiniciou durante a geração' WHERE estado = 'gerando'").run();
  const desligado = process.env.VIDEO_COMBATE === "0";
  let bin = desligado ? null : procurarFfmpeg();
  let fonte = procurarFonte();
  let render = renderizar, finalizar = V3.finalizarFilme;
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
    const id = c.id, cena = JSON.stringify({ r: Number(c.rodada) || 1, ...(Array.isArray(c.mapa.superficies) && c.mapa.superficies.length ? { s: c.mapa.superficies } : {}) });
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
        db.prepare("INSERT INTO video_quadros (codigo, combate, n, t, pos, pv, logAte, cena) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(codigo, id, u.n + 1, agora(), JSON.stringify(pos), JSON.stringify(pv), logAte, cena);
        ultimoQuadro.set(k, { n: u.n + 1, assinatura, logAte });
      } catch (e) { console.error(`[video] quadro: ${e.message}`); }
    });
  }

  /**
   * O combate acabou: guarda o que o vídeo precisa (depois do último quadro e das linhas finais).
   * Leva 25: não oferece mais no fim da luta. O combate fica "à espera" (estado 'recusado', que o app antigo já
   * mostra sem cartão) e o dono gera quando quiser em Ajustes → Vídeos; as esperas antigas não expiram.
   */
  function aoFimDoCombate(ctx, c, vitoria) {
    if (!ligado() || !c?.id || !c.mapa) return;
    const codigo = ctx.codigo;
    aoGravarCombate(codigo, c);
    const mesa = { ...(ctx.mesa || {}) };
    const pjs = Object.values(ctx.fichas || {}).map((f) => ({ id: f.uid, nome: f.nome, classe: f.classe, raca: f.raca, imagem: f.imagem || "", aparencia: String(f.aparencia || "").slice(0, 200) }));
    const cena3d = cenaDaLuta(c, mesa, Object.values(ctx.fichas || {}));   // agora: a mesa ainda está como na luta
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
          ambiente: c.ambiente ? AMB.ambienteValido(c.ambiente) : AMB.ambienteDoCombate(c.mapa, mesa.cena || ""),   // a música do vídeo é a da luta
          ...(cena3d ? { cena3d } : {}),
        };
        if (plano(codigo, c.id, dados).passos.length < MIN_PASSOS) return;      // luta curta demais: não guarda
        db.prepare("INSERT INTO videos_combate (id, codigo, combate, estado, criadoEm, atualizadoEm, dados, chave, creditos) VALUES (?, ?, ?, 'recusado', ?, ?, ?, ?, 0)")
          .run(crypto.randomUUID(), codigo, c.id, agora(), agora(), JSON.stringify(dados), crypto.randomBytes(12).toString("hex"));
        limparAntigos(codigo);
        broadcast(codigo, "atualizar", {});
      } catch (e) { console.error(`[video] oferta: ${e.message}`); }
    });
  }

  /** O que o vídeo 3D precisa e some quando a luta acaba: terreno, lugar e o corpo e as armas de cada um. Um dado estranho não atrapalha o jogo. */
  function cenaDaLuta(c, mesa, fichas) {
    try {
      const figuras = {}, pvMax = {}, mundo = d.mundo?.(mesa) || {};
      for (const f of fichas) { figuras[f.uid] = d.figuraDaFicha(f); pvMax[f.uid] = Number(f.pvMax) || 1; }
      for (const i of c.inimigos || []) { figuras[i.id] = F3.figuraDoInimigo(i); pvMax[i.id] = Number(i.pvMax) || 1; }
      return { terreno: Array.isArray(c.mapa.terreno) ? c.mapa.terreno : [], ...F3.cenario3d(c.mapa, c.ambiente ? AMB.ambienteValido(c.ambiente) : AMB.ambienteDoCombate(c.mapa, mesa.cena || ""), mundo.periodo, mundo.clima), figuras, pvMax };
    } catch (e) { console.error(`[video] cena: ${e.message}`); return null; }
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
  /**
   * O que o app vê na leitura da mesa. Leva 25: o dono vê todos (para gerar em Ajustes → Vídeos), os outros só os
   * prontos e os que estão sendo gerados; não há mais oferta no fim do combate (ofertaVideo sempre null).
   * Uma oferta que ficou de antes aparece como "à espera" (recusado).
   */
  function paraMesa(codigo, uid, dono) {
    if (!ligado()) return { videos: [], ofertaVideo: null };
    const lista = db.prepare("SELECT * FROM videos_combate WHERE codigo = ? AND estado IN ('oferta', 'recusado', 'gerando', 'pronto', 'erro') ORDER BY criadoEm DESC LIMIT ?").all(codigo, MAX_VIDEOS_POR_MESA);
    const videos = lista.filter((v) => uid === dono || v.estado === "pronto" || v.estado === "gerando").map((v) => ({ id: v.id, estado: v.estado === "oferta" ? "recusado" : v.estado, criadoEm: v.criadoEm, titulo: v.titulo || "", creditos: 0, cobranca: false,
      creditosAnimado: 0, tipo: v.tipo || "", filme: true,   // filme: este servidor recebe o vídeo gravado pelo app
      vitoria: !!json(v.dados)?.vitoria, ...(v.estado === "pronto" ? { url: urlDe(v, false), baixar: urlDe(v, true), duracao: v.duracao || 0 } : {}) }));
    return { videos, ofertaVideo: null };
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
    // visto de cima, montado aqui (app antigo ou celular que não consegue gravar o 3D)
    comecar(v, "mapa");
    res.json({ ok: true });
    emSegundoPlano(naFila(() => gerarMapa(v.id)));
  });

  /** O vídeo passa a "gerando" e a mesa toda vê. */
  function comecar(v, tipo) {
    db.prepare("UPDATE videos_combate SET estado = 'gerando', tipo = ?, falha = NULL, atualizadoEm = ? WHERE id = ?").run(tipo, agora(), v.id);
    broadcast(v.codigo, "atualizar", {});
  }
  function emSegundoPlano(promessa) {
    const tarefa = promessa.catch((e) => console.error(`[video] ${e.message}`));
    ativos.add(tarefa);
    tarefa.finally(() => ativos.delete(tarefa));
  }

  // ── o vídeo 3D: o app pede o roteiro, a página grava e manda com uma chave que só vale para isso ──
  const envios = new Map();            // chave do envio → { id, ate, pasta (as partes que já chegaram) }
  const aceitos = new Set();           // chaves que já viraram vídeo: quem perdeu a resposta e repetiu recebe 409, e não "não vale mais"
  const PASTA_ENVIO = "mesa-viva-envio-";
  // partes de um envio que o servidor não terminou de receber antes de reiniciar
  try { for (const n of fs.readdirSync(os.tmpdir())) { const p = path.join(os.tmpdir(), n); if (n.startsWith(PASTA_ENVIO) && Date.now() - fs.statSync(p).mtimeMs > 24 * 3600_000) fs.rmSync(p, { recursive: true, force: true }); } } catch {}
  function largarEnvio(k) {
    const e = envios.get(k); if (!e) return false;
    envios.delete(k); clearTimeout(e.relogio);
    if (e.pasta) { try { fs.rmSync(e.pasta, { recursive: true, force: true }); } catch {} }
    return true;
  }
  app.post("/api/mesa/:codigo/video-combate/:id/gravar", authMw, (req, res) => {
    const p = linhaDoPedido(req, res); if (!p) return;
    const { codigo, v } = p;
    if (v.estado === "gerando") return erro(res, 409, "O vídeo já está sendo gerado.");
    if (v.estado === "pronto") return erro(res, 409, "O vídeo já está pronto.");
    if (v.estado === "expirado") return erro(res, 409, "Esse combate não tem mais vídeo para gerar.");
    const roteiro = roteiroDoFilme(codigo, v.combate, json(v.dados));
    if (!roteiro.golpes) return erro(res, 409, "Esse combate não tem golpes para mostrar.");
    const t = agora();
    for (const [k, e] of envios) if (e.ate < t || e.id === v.id) largarEnvio(k);       // um pedido novo vale no lugar do anterior
    const envio = crypto.randomBytes(24).toString("hex");
    const relogio = setTimeout(() => largarEnvio(envio), VALE_O_ENVIO_MS + 60_000); relogio.unref();
    envios.set(envio, { id: v.id, ate: t + VALE_O_ENVIO_MS, relogio });
    res.json({ roteiro, envio: `/api/video-combate/filme/${envio}` });
  });

  /** Confere a chave antes de ler o corpo: quem não tem uma não faz o servidor receber nada. */
  function antesDoFilme(req, res, next) {
    if (aceitos.has(req.params.envio)) return erro(res, 409, "O vídeo já está sendo gerado.");
    const e = envios.get(String(req.params.envio || ""));
    const v = e && e.ate >= agora() && db.prepare("SELECT * FROM videos_combate WHERE id = ?").get(e.id);
    if (!v || !ligado()) return erro(res, 404, "Este envio não vale mais. Grave o vídeo de novo.");
    if (v.estado === "gerando" || v.estado === "pronto") return erro(res, 409, "O vídeo já está sendo gerado.");
    req.videoCombate = v;
    next();
  }
  const PARTIDO = "O vídeo não chegou inteiro. Grave de novo.", GRANDE = "O vídeo ficou grande demais.";
  const receberCorpo = (req, res, next) => d.corpoDoFilme(req, res, (e) => {
    if (e) return erro(res, e.status === 413 ? 413 : 400, e.status === 413 ? GRANDE : PARTIDO);
    next();
  });
  /** O arquivo chegou inteiro: confere e põe na fila. */
  function aceitarFilme(req, res, corpo) {
    const filme = V3.lerFilme(corpo);
    if (filme.erro) return erro(res, 400, filme.erro);
    if (!largarEnvio(req.params.envio)) return erro(res, 409, "O vídeo já está sendo gerado.");
    aceitos.add(req.params.envio); if (aceitos.size > 500) aceitos.delete(aceitos.values().next().value);
    comecar(req.videoCombate, "3d");
    res.json({ ok: true });
    emSegundoPlano(naFila(() => gerarFilme(req.videoCombate.id, filme)));
  }
  // num envio só (a página de antes, que ainda pode estar aberta num celular)
  app.post("/api/video-combate/filme/:envio", antesDoFilme, receberCorpo, (req, res) => aceitarFilme(req, res, req.body));
  // em partes: uma que caiu no caminho é mandada de novo e entra no lugar da outra
  app.post("/api/video-combate/filme/:envio/parte/:k", antesDoFilme, receberCorpo, (req, res) => {
    const e = envios.get(req.params.envio), k = /^\d{1,2}$/.test(req.params.k) ? Number(req.params.k) : -1;
    if (!e) return erro(res, 404, "Este envio não vale mais. Grave o vídeo de novo.");
    if (k < 0 || k >= V3.MAX_PARTES || !Buffer.isBuffer(req.body) || !req.body.length) return erro(res, 400, PARTIDO);
    e.tam ||= [];
    if (e.tam.reduce((s, n, i) => s + (i === k ? 0 : n || 0), req.body.length) > V3.MAX_FILME) return erro(res, 413, GRANDE);
    e.pasta ||= fs.mkdtempSync(path.join(os.tmpdir(), PASTA_ENVIO));
    fs.writeFileSync(path.join(e.pasta, String(k)), req.body);
    e.tam[k] = req.body.length;
    res.json({ ok: true });
  });
  app.post("/api/video-combate/filme/:envio/fim", antesDoFilme, (req, res) => {
    const e = envios.get(req.params.envio), n = Number(req.body?.partes), tam = e?.tam || [];
    if (!Number.isInteger(n) || n < 1 || n > V3.MAX_PARTES) return erro(res, 400, PARTIDO);
    for (let k = 0; k < n; k++) if (!tam[k]) return erro(res, 400, PARTIDO);
    if (tam.slice(0, n).reduce((s, x) => s + x, 0) !== Number(req.body.bytes)) return erro(res, 400, PARTIDO);
    aceitarFilme(req, res, Buffer.concat(Array.from({ length: n }, (_, k) => fs.readFileSync(path.join(e.pasta, String(k))))));
  });

  /** A gravação não deu certo no celular: o motivo fica no registro do servidor (o app só mostra uma frase). A chave continua valendo. */
  app.post("/api/video-combate/filme/:envio/falha", (req, res) => {
    const e = envios.get(String(req.params.envio || "")), v = e && e.ate >= agora() && !e.falhou && db.prepare("SELECT codigo FROM videos_combate WHERE id = ?").get(e.id);
    if (!v) return erro(res, 404, "Este envio não vale mais. Grave o vídeo de novo.");
    e.falhou = true;                   // uma linha por gravação
    const b = req.body && typeof req.body === "object" ? req.body : {}, limpo = (x, n) => String(x ?? "").replace(/[^\p{L}\p{N} .,:;()%/_-]/gu, " ").slice(0, n), num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
    console.error(`[video] ${v.codigo}: a gravação parou (${limpo(b.motivo, 20)}) em ${num(b.quanto)}%, ${limpo(b.onde, 20)} de ${num(b.passos)}, ${num(b.quadros)} quadros, ${num(b.mb)} MB, ${limpo(b.formato, 5)}, taxa ${num(b.taxa)}, trocas ${num(b.trocas)}, quedas ${num(b.quedas)}, modo ${limpo(b.modo, 10)}, surdo ${num(b.surdo)}, tropeços ${num(b.tropecos)}: ${limpo(b.detalhe || b.ultimo, 200)} [${limpo(req.get("user-agent"), 160)}]`);
    res.json({ ok: true });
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
  const ativos = new Set();
  /** A montagem com o ffmpeg, uma por vez (a parte pesada para o servidor). */
  const naFila = (fn) => { const r = fila.then(fn); fila = r.catch(() => {}); return r; };

  /** Caminho local de uma imagem do jogo (/images/..., /icones/... ou o endereço do próprio servidor), ou baixa para `pasta`. */
  async function imagemLocal(url, pasta, nome) {
    if (!url || typeof url !== "string") return null;
    // a IA pode devolver a imagem dentro do endereço (data:image/png;base64,...); a reserva em SVG não serve
    const dentro = url.match(/^data:image\/(?:png|jpeg|jpg|webp);base64,(.+)$/);
    if (dentro) {
      const arq = path.join(pasta, nome);
      fs.writeFileSync(arq, Buffer.from(dentro[1], "base64"));
      return ehImagem(arq) ? arq : null;
    }
    if (url.startsWith("data:")) return null;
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

  /** O replay do mapa de um combate gravado. */
  function plano(codigo, combate, dados) {
    const quadros = db.prepare("SELECT pos, pv, logAte FROM video_quadros WHERE codigo = ? AND combate = ? ORDER BY n").all(codigo, combate)
      .map((q) => ({ pos: json(q.pos), pv: json(q.pv), logAte: q.logAte }));
    const logs = db.prepare("SELECT id, tipo, texto, res, ok FROM log WHERE codigo = ? AND id > ? AND id <= ? AND (dados IS NULL OR dados NOT LIKE '%\"avisoCreditos\"%') ORDER BY id").all(codigo, dados.logDe, dados.logAte)
      .map((l) => ({ ...l, ok: l.ok == null ? null : !!l.ok }));
    return planejar(dados, V3.acertarVida(quadros, logs, V3.quemE(dados)), logs, d.traduzir);
  }

  /** O roteiro do vídeo 3D. Luta de antes: as armas de agora, da ficha, e o cenário pelo nome do lugar. */
  function roteiroDoFilme(codigo, combate, dados) {
    const quadros = db.prepare("SELECT pos, pv, logAte, cena FROM video_quadros WHERE codigo = ? AND combate = ? ORDER BY n").all(codigo, combate)
      .map((q) => ({ pos: json(q.pos), pv: json(q.pv), logAte: q.logAte, cena: json(q.cena) }));
    const logs = db.prepare("SELECT id, tipo, texto, res, ok, dados FROM log WHERE codigo = ? AND id > ? AND id <= ? ORDER BY id").all(codigo, dados.logDe, dados.logAte)
      .map((l) => ({ ...l, ok: l.ok == null ? null : !!l.ok, dados: json(l.dados) }));
    const seguro = (f) => { try { return f(); } catch { return null; } };
    return V3.roteiro3d(dados, quadros, logs, {
      figuraDoHeroi: (uid) => seguro(() => { const f = json(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid)?.dados); return f && d.figuraDaFicha(f); }),
      figuraDoInimigo: (i) => seguro(() => F3.figuraDoInimigo(i)),
      cenario: (mapa, ambiente) => seguro(() => F3.cenario3d(mapa, AMB.ambienteValido(ambiente))) || {},
    });
  }

  /** Faz o arquivo com `montar(v, dados, pasta, saida)` → { titulo, duracao } e avisa a mesa. */
  async function produzir(id, montar) {
    const v = db.prepare("SELECT * FROM videos_combate WHERE id = ?").get(id);
    if (!v) return;
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-"));
    try {
      fs.mkdirSync(pastaVideos, { recursive: true });
      const arquivo = `${id}.mp4`;
      const { titulo, duracao } = await montar(v, json(v.dados), pasta, path.join(pastaVideos, arquivo));
      db.prepare("UPDATE videos_combate SET estado = 'pronto', titulo = ?, arquivo = ?, duracao = ?, atualizadoEm = ? WHERE id = ?").run(titulo, arquivo, duracao, agora(), id);
      console.log(`[video] ${v.codigo}: pronto (${v.tipo}), ${duracao} s`);
      registrar(v.codigo, { tipo: "sys", texto: `O vídeo do combate "${titulo}" está pronto: baixe em Ajustes → Vídeos.` });
    } catch (e) {
      console.error(`[video] ${v.codigo}: ${e.message || e}`);
      db.prepare("UPDATE videos_combate SET estado = 'erro', falha = ?, atualizadoEm = ? WHERE id = ?").run(String(e.message || e).slice(0, 300), agora(), id);
    } finally {
      try { fs.rmSync(pasta, { recursive: true, force: true }); } catch {}
      broadcast(v.codigo, "atualizar", {});
    }
  }
  const musicaDa = (dados) => path.join(d.pastaPublica, "sons", `combate_${AMB.ambienteValido(dados.ambiente || AMB.ambienteDoCombate(dados.mapa, dados.cena))}.ogg`);

  /** O que o celular gravou, com a música e os sons. */
  const gerarFilme = (id, filme) => produzir(id, async (v, dados, pasta, saida) => ({
    titulo: V3.tituloDoLugar(dados.mapa.descricao, dados.idioma === "en"),
    duracao: await finalizar({ bin, pasta, filme, musica: musicaDa(dados), pastaSons: path.join(d.pastaPublica, "sons"), saida }),
  }));

  /** O replay visto de cima. */
  const gerarMapa = (id) => produzir(id, async (v, dados, pasta, saida) => {
    const roteiro = plano(v.codigo, v.combate, dados), en = dados.idioma === "en", titulo = V3.tituloDoLugar(dados.mapa.descricao, en);
    if (roteiro.passos.length < MIN_PASSOS) throw new Error("combate curto demais para um vídeo");
    const pecas = [];
    for (const [i, p] of [...dados.pjs.map((x) => ({ ...x, pj: true })), ...dados.inimigos].entries()) {
      pecas.push({ id: p.id, nome: p.nome, pj: !!p.pj, img: await imagemLocal(p.pj ? p.imagem : p.icone, pasta, `retrato${i}`) });
    }
    const duracao = await render({
      bin, fonte, pasta, saida, en, titulo, subtitulo: T.temaPorId(dados.tema).nome, mapa: dados.mapa, mapaImg: await imagemLocal(dados.mapa.imagem, pasta, "mapa"),
      pecas, roteiro, musica: musicaDa(dados), fim: dados.vitoria ? (en ? "VICTORY!" : "VITÓRIA!") : (en ? "DEFEAT" : "DERROTA"),
    });
    return { titulo, duracao };
  });

  return {
    aoGravarCombate, aoFimDoCombate, paraMesa, ligado, imagemLocal,
    /** Testes: troca o montador do vídeo (sem ffmpeg) e liga o recurso. */
    usarFinalizador(fn) { finalizar = fn; },
    usarRenderizador(fn) { render = fn; bin = bin || "ffmpeg"; fonte = fonte || __filename; },
    esperar: async () => { while (ativos.size) await Promise.all([...ativos]); await fila; },
  };
}

module.exports = { instalar, planejar, golpesDaLinha, quebrar, geometria, caixaDaLuta, renderizar, procurarFfmpeg, procurarFonte, ehImagem, MIN_PASSOS };
