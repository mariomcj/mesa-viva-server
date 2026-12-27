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
 * No vídeo animado (mais caro), cada ilustração vira um clipe de 6 s com som pela API de vídeo do OpenRouter
 * (Grok Imagine 1.5 Lite): o som do clipe toca por cima da música, que abaixa durante ele. Clipe que falhar volta a
 * ser a ilustração parada.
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
const AMB = require("./ambiente-musica");   // a faixa do lugar da luta
const { spawn, spawnSync } = require("child_process");

const L = 720, A = 1280, FPS = 24;
const N_CENAS = 4;
const MIN_PASSOS = 3;                 // combate curto demais não vira vídeo
const MAX_REPLAY_S = 45;              // o replay do mapa inteiro cabe em ~45 s
// tempos de um passo (s), antes da escala: andar, cada golpe, o que sobra depois do último golpe, passo só de andar
const T_ANDAR = 0.45, T_GOLPE = 0.9, T_CAUDA = 0.85, T_CAUDA_QUEDA = 1.05, T_SO_ANDAR = 0.55;
const ESCALA_MIN = 0.55, ESCALA_PISO = 0.4;
const DUR_CENA = 4, DUR_ABERTURA = 3.4, DUR_FIM = 4.5;
const MAX_VIDEOS_POR_MESA = 10;
const CUSTO_TEXTO_USD = 0.002;        // a chamada de texto que escreve as cenas (modo Rápido)
const DUR_CLIPE = 6;                  // cada clipe animado (s)
const CUSTO_CLIPE_USD = 0.19;         // 6 s em 720p no Grok Imagine 1.5 Lite (US$ 0,03/s) + US$ 0,01 da imagem
const VOLUME_MUSICA = 0.9, VOLUME_MUSICA_SOB_CLIPE = 0.3;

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
    let legenda = legendaDoPasso(linhas, golpes, nomeDe, en, traduzir);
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

/** Custo estimado em créditos: as ilustrações e a chamada de texto (e, no animado, os clipes), pelo valor de 1 crédito. */
function custoEmCreditos(custoImagemUsd, creditoUsd, animado = false) {
  const usd = N_CENAS * (Number(custoImagemUsd) || 0.04) + CUSTO_TEXTO_USD + (animado ? N_CENAS * CUSTO_CLIPE_USD : 0);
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
/** O arquivo de vídeo tem som? (o ffmpeg -i lista as faixas na saída de erro) */
function temAudio(bin, arquivo) {
  try { const r = spawnSync(bin, ["-hide_banner", "-i", arquivo], { timeout: 15000 }); return /Stream #.*Audio:/.test(String(r.stderr || "")); } catch { return false; }
}
/** Tipo da imagem pelo começo do arquivo (para mandar como data URL), ou "" se não for imagem. */
function tipoDaImagem(arquivo) {
  try {
    const b = Buffer.alloc(12), fd = fs.openSync(arquivo, "r"); fs.readSync(fd, b, 0, 12, 0); fs.closeSync(fd);
    if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
    if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  } catch {}
  return "";
}
/** A ilustração como data URL para a IA de vídeo: um JPEG de 720 px de largura (pedido leve), ou o arquivo como está. */
function imagemParaClipe(bin, arquivo) {
  try {
    const jpg = `${arquivo}-clipe.jpg`;
    const r = spawnSync(bin, ["-hide_banner", "-loglevel", "error", "-y", "-i", arquivo, "-vf", `scale='min(${L},iw)':-2`, "-q:v", "3", "-frames:v", "1", jpg], { timeout: 20000 });
    if (r.status === 0 && tipoDaImagem(jpg) === "image/jpeg") return `data:image/jpeg;base64,${fs.readFileSync(jpg).toString("base64")}`;
  } catch {}
  const tipo = tipoDaImagem(arquivo);
  return tipo ? `data:${tipo};base64,${fs.readFileSync(arquivo).toString("base64")}` : "";
}
/** Folha de referência para a IA de imagem: os retratos inteiros em quadrados de 256 px, os heróis numa linha e os
 *  inimigos na outra, num JPEG leve. `linhas`: listas de arquivos (as vazias ficam de fora). Devolve o arquivo ou null. */
function folhaDeReferencia(bin, linhas, saida) {
  const grupos = linhas.filter((l) => l.length);
  if (!grupos.length) return null;
  const Q = 256, B = 8, larg = Math.max(...grupos.map((l) => l.length)) * (Q + 2 * B);
  const args = ["-hide_banner", "-loglevel", "error", "-y"];
  const partes = [];
  let k = 0;
  grupos.forEach((l, r) => {
    const ids = l.map((arq) => {
      args.push("-i", arq);
      const j = k++;
      partes.push(`[${j}:v]scale=${Q}:${Q}:force_original_aspect_ratio=decrease,setsar=1,format=rgb24,pad=${Q + 2 * B}:${Q + 2 * B}:(ow-iw)/2:(oh-ih)/2:color=white[q${j}]`);
      return `[q${j}]`;
    });
    partes.push(`${ids.join("")}${ids.length > 1 ? `hstack=inputs=${ids.length},` : ""}pad=${larg}:${Q + 2 * B}:0:0:color=white[l${r}]`);
  });
  partes.push(grupos.length > 1 ? `${grupos.map((_, r) => `[l${r}]`).join("")}vstack=inputs=${grupos.length}[folha]` : "[l0]null[folha]");
  args.push("-filter_complex", partes.join(";"), "-map", "[folha]", "-frames:v", "1", "-q:v", "4", saida);
  try {
    const r = spawnSync(bin, args, { timeout: 30000 });
    return r.status === 0 && tipoDaImagem(saida) === "image/jpeg" ? saida : null;
  } catch { return null; }
}
/** As referências das ilustrações: a aparência dos heróis (retrato da ficha) e de cada tipo de inimigo (ícone).
 *  `herois`/`inimigos`: [{ arq, rotulo }]. Uma folha só com todos; sem ffmpeg, até 3 imagens soltas. */
function referenciasDoVideo(bin, pasta, herois, inimigos) {
  herois = herois.filter((x) => x.arq).slice(0, 6);
  inimigos = inimigos.filter((x) => x.arq).slice(0, 6);
  if (!herois.length && !inimigos.length) return null;
  const regra = "Draw the characters who appear in the scene with these same looks (face, hair, skin, clothes, colors, weapons); " +
    "use the reference only for their appearance, not for the art style, the pose or the framing, and do not draw the reference sheet itself.";
  const folha = bin && folhaDeReferencia(bin, [herois.map((x) => x.arq), inimigos.map((x) => x.arq)], path.join(pasta, "referencia.jpg"));
  if (folha) {
    const linhas = [herois, inimigos].filter((l) => l.length);
    const nomes = linhas.map((l, r) => `${linhas.length > 1 ? (r === 0 ? "top row" : "bottom row") : "one row"}, left to right: ${l.map((x) => x.rotulo).join("; ")}`);
    return { imagens: [`data:image/jpeg;base64,${fs.readFileSync(folha).toString("base64")}`], texto: `Reference image of the characters (${nomes.join(". ")}). ${regra}` };
  }
  const soltas = [...herois, ...inimigos].slice(0, 3).map((x) => ({ ...x, url: imagemParaClipe(bin || "ffmpeg", x.arq) })).filter((x) => x.url);
  if (!soltas.length) return null;
  return { imagens: soltas.map((x) => x.url), texto: `Reference images of the characters, in order: ${soltas.map((x) => x.rotulo).join("; ")}. ${regra}` };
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
 * pecas: [{ id, nome, pj, img|null }], roteiro (de planejar), cenas: [{ img, legenda, clip? }] (só as que têm imagem;
 * `clip` é o MP4 animado da cena, que entra no lugar da ilustração parada, com o som por cima da música),
 * musica|null, fim: texto da faixa final }. Devolve a duração em segundos.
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
  const sons = [];                    // o som dos clipes animados: { arq, inicio, dur }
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
  const cena = async (c, i, dur, faixa) => {
    const leg = quebrar(c.legenda, 30);
    const sobre = `drawbox=x=0:y=${A - 300}:w=${L}:h=300:color=black@0.55:t=fill,${centrado(leg, 40, A - 250, "fontcolor=white")}` +
      (faixa ? `,${texto(faixa, `fontsize=86:fontcolor=${OURO}:x=(w-tw)/2:y=${A * 0.36}:borderw=4:bordercolor=black`)}` : "") +
      `,fade=t=in:d=0.35`;
    if (c.clip) {
      // o clipe animado: em pé, 24 quadros/s, completado com o último quadro se vier mais curto; o som entra na mistura do fim
      const d2 = DUR_CLIPE, quadros = Math.round(d2 * FPS);
      fs.copyFileSync(c.clip, path.join(pasta, `anim${i}.mp4`));
      if (temAudio(bin, path.join(pasta, `anim${i}.mp4`))) sons.push({ arq: `anim${i}.mp4`, inicio: duracao, dur: d2 });
      await clipe(["-i", `anim${i}.mp4`, "-filter_complex",
        `[0:v]scale=${L}:${A}:force_original_aspect_ratio=increase,crop=${L}:${A},fps=${FPS},tpad=stop_mode=clone:stop_duration=${d2},trim=duration=${d2},setpts=PTS-STARTPTS,${sobre}`,
        "-frames:v", String(quadros)], d2);
      return;
    }
    fs.copyFileSync(c.img, path.join(pasta, `cena${i}`));
    const quadros = Math.round(dur * FPS);
    await clipe(["-i", `cena${i}`, "-filter_complex",
      `[0]scale=${L * 2}:${A * 2}:force_original_aspect_ratio=increase,crop=${L * 2}:${A * 2},zoompan=z='min(zoom+0.0009,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${quadros}:s=${L}x${A}:fps=${FPS},` +
      `${sobre}`, "-frames:v", String(quadros)], dur);
  };

  // a ordem: abertura, cena 1, metade do replay, cena 2, outra metade, cena 3, cena final (ou o mapa parado com a faixa)
  await abertura();
  const cs = p.cenas || [];
  const metade = Math.ceil(ps.length / 2);
  if (cs[0]) await cena(cs[0], 0, DUR_CENA);
  for (let k = 0; k < metade; k++) await passo(ps[k]);
  if (cs[1]) await cena(cs[1], 1, DUR_CENA);
  for (let k = metade; k < ps.length; k++) await passo(ps[k]);
  if (cs[2] && cs.length > 3) await cena(cs[2], 2, DUR_CENA);
  const ultima = cs.length > 3 ? cs[3] : cs.length > 2 ? cs[2] : null;
  if (ultima) await cena(ultima, 3, DUR_FIM, p.fim);
  else if (ps.length) await passo(ps[ps.length - 1], { faixa: p.fim });

  fs.writeFileSync(path.join(pasta, "lista.txt"), clipes.map((c) => `file '${c}'`).join("\n"));
  const musica = p.musica && fs.existsSync(p.musica) ? (fs.copyFileSync(p.musica, path.join(pasta, "musica.ogg")), "musica.ogg") : null;
  const total = Math.round(duracao * 100) / 100;
  const { entradas, filtro } = mixagem(musica, sons, total);
  await rodar(bin, ["-f", "concat", "-safe", "0", "-i", "lista.txt", ...entradas,
    "-map", "0:v", ...(filtro ? ["-filter_complex", filtro, "-map", "[som]", "-c:a", "aac", "-b:a", "128k"] : []),
    "-c:v", "copy", "-t", String(total), "-movflags", "+faststart", "saida.mp4"], pasta);
  fs.renameSync(path.join(pasta, "saida.mp4"), p.saida);
  return total;
}

/**
 * O som do vídeo: a música de combate (em laço) e, por cima, o som de cada clipe animado na hora em que ele passa.
 * Durante os clipes a música abaixa. Devolve as entradas do ffmpeg (depois do vídeo, que é a entrada 0) e o filtro
 * que termina em [som], ou filtro null quando não há som nenhum.
 */
function mixagem(musica, sons, total) {
  const entradas = [], partes = [], rotulos = [];
  const r2 = (x) => Math.round(x * 100) / 100;
  const fmt = "aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo";
  let n = 1;
  if (musica) {
    entradas.push("-stream_loop", "-1", "-i", musica);
    const janelas = sons.map((s) => `between(t,${r2(s.inicio)},${r2(s.inicio + s.dur)})`).join("+");
    const vol = janelas ? `volume=${ex(`if(${janelas},${VOLUME_MUSICA_SOB_CLIPE},${VOLUME_MUSICA})`)}:eval=frame` : `volume=${VOLUME_MUSICA}`;
    partes.push(`[${n}:a]${fmt},${vol},afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, total - 2).toFixed(2)}:d=2[mus]`);
    rotulos.push("[mus]"); n++;
  }
  for (const [k, s] of sons.entries()) {
    entradas.push("-i", s.arq);
    const ms = Math.round(s.inicio * 1000);
    partes.push(`[${n}:a]${fmt},atrim=0:${s.dur},asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st=${Math.max(0, s.dur - 0.4).toFixed(2)}:d=0.4,adelay=${ms}|${ms}[s${k}]`);
    rotulos.push(`[s${k}]`); n++;
  }
  if (!rotulos.length) return { entradas, filtro: null };
  const filtro = rotulos.length === 1
    ? `${partes[0].replace(/\[(mus|s0)\]$/, "")},apad[som]`
    : `${partes.join(";")};${rotulos.join("")}amix=inputs=${rotulos.length}:normalize=0:duration=longest,apad[som]`;
  return { entradas, filtro };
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
  // simples (ilustrações paradas) ou animado (clipes com som); as linhas antigas são simples
  if (!db.prepare("PRAGMA table_info(videos_combate)").all().some((c) => c.name === "tipo")) db.exec("ALTER TABLE videos_combate ADD COLUMN tipo TEXT");
  // o servidor reiniciou no meio de uma geração: o dono pode tentar de novo em Ajustes
  db.prepare("UPDATE videos_combate SET estado = 'erro', falha = 'o servidor reiniciou durante a geração' WHERE estado = 'gerando'").run();
  const desligado = process.env.VIDEO_COMBATE === "0";
  let bin = desligado ? null : procurarFfmpeg();
  let fonte = procurarFonte();
  let render = renderizar;
  if (!desligado && !bin) console.log("[video] ffmpeg não encontrado: o vídeo do combate fica desligado (instale o ffmpeg para ligar).");
  else if (!desligado && !fonte) console.log("[video] nenhuma fonte encontrada (instale fonts-dejavu-core): o vídeo do combate fica desligado.");
  const ligado = () => !desligado && !!bin && !!fonte;
  const animadoLigado = () => ligado() && process.env.VIDEO_ANIMADO !== "0" && typeof M.gerarClipe === "function";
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

  const custoAtual = (animado = false) => custoEmCreditos(CR.estimativa("imagem"), CR.config()?.creditoUsd, animado);

  /**
   * O combate acabou: guarda o que o vídeo precisa (depois do último quadro e das linhas finais).
   * Leva 25: não oferece mais no fim da luta. O combate fica "à espera" (estado 'recusado', que o app antigo já
   * mostra sem cartão) e o dono gera quando quiser em Ajustes → Vídeos; as esperas antigas não expiram.
   */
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
          ambiente: c.ambiente ? AMB.ambienteValido(c.ambiente) : AMB.ambienteDoCombate(c.mapa, mesa.cena || ""),   // a música do vídeo é a da luta
        };
        if (plano(codigo, c.id, dados).passos.length < MIN_PASSOS) return;      // luta curta demais: não guarda
        db.prepare("INSERT INTO videos_combate (id, codigo, combate, estado, criadoEm, atualizadoEm, dados, chave, creditos) VALUES (?, ?, ?, 'recusado', ?, ?, ?, ?, ?)")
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
  /**
   * O que o app vê na leitura da mesa. Leva 25: o dono vê todos (para gerar em Ajustes → Vídeos), os outros só os
   * prontos e os que estão sendo gerados; não há mais oferta no fim do combate (ofertaVideo sempre null).
   * Uma oferta que ficou de antes aparece como "à espera" (recusado).
   */
  function paraMesa(codigo, uid, dono) {
    if (!ligado()) return { videos: [], ofertaVideo: null };
    const lista = db.prepare("SELECT * FROM videos_combate WHERE codigo = ? AND estado IN ('oferta', 'recusado', 'gerando', 'pronto', 'erro') ORDER BY criadoEm DESC LIMIT ?").all(codigo, MAX_VIDEOS_POR_MESA);
    const cobranca = !!CR.config?.().cobrancaAtiva;
    const animado = animadoLigado() ? custoAtual(true) : 0;
    const videos = lista.filter((v) => uid === dono || v.estado === "pronto" || v.estado === "gerando").map((v) => ({ id: v.id, estado: v.estado === "oferta" ? "recusado" : v.estado, criadoEm: v.criadoEm, titulo: v.titulo || "", creditos: v.creditos || custoAtual(), cobranca,
      creditosAnimado: animado, tipo: v.tipo === "animado" ? "animado" : "simples",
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
    if (!d.chaveIA()) return erro(res, 503, "API key não configurada.");
    if (req.body?.tipo === "animado" && !animadoLigado()) return erro(res, 503, "O vídeo animado não está disponível neste servidor.");
    const tipo = req.body?.tipo === "animado" ? "animado" : "simples";
    const sem = CR.bloqueio ? CR.bloqueio(codigo, req.uid, d.idiomaDe(req), "video") : null;
    if (sem) return erro(res, 402, sem);
    db.prepare("UPDATE videos_combate SET estado = 'gerando', tipo = ?, falha = NULL, atualizadoEm = ? WHERE id = ?").run(tipo, agora(), v.id);
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true });
    // em segundo plano, no contexto do dono (o custo da IA entra na conta dele). A IA (roteiro, ilustrações e
    // clipes) roda já; a montagem com o ffmpeg é uma por vez, na fila
    const pedido = { uid: req.uid, body: { codigo }, params: {}, path: "", get: () => "" };
    const tarefa = new Promise((ok) => d.contextoMw(pedido, null, () => ok(gerar(v.id)))).catch((e) => console.error(`[video] ${e.message}`));
    ativos.add(tarefa);
    tarefa.finally(() => ativos.delete(tarefa));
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

  /** Título e cenas pela IA; se falhar, um roteiro simples a partir dos destaques. */
  async function escreverCenas(dados, plano, animado = false) {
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
- "imagem": descrição visual em inglês para gerar a ilustração: quem aparece (raça, classe, roupa, arma), a ação, o lugar e a luz. Sem texto escrito na imagem.${animado ? `
- "movimento": em inglês, o que acontece nos 6 segundos em que a ilustração ganha vida: o golpe ou a magia em ação, como os outros reagem, o movimento da câmera e os sons da cena (impactos, magia, gritos, sem música nem falas). Ação sem sangue.` : ""}`;
    // duas tentativas; o modelo Rápido às vezes gasta a resposta pensando: espaço de sobra
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try {
        const r = await M.perguntar(d.chaveIA(), prompt, "rapido", 4000, 0.8);
        const cenas = Array.isArray(r?.cenas) ? r.cenas.filter((c) => c && typeof c.imagem === "string" && c.imagem.trim()).slice(0, N_CENAS) : [];
        if (cenas.length >= 2) return { titulo: limpo(r.titulo).slice(0, 60) || (en ? "The battle" : "A batalha"), cenas: cenas.map((c) => ({ legenda: limpo(c.legenda).slice(0, 120), imagem: limpo(c.imagem).slice(0, 600), movimento: limpo(c.movimento).slice(0, 600) })) };
        console.log(`[video] roteiro da IA sem cenas (tentativa ${tentativa}): ${JSON.stringify(r).slice(0, 200)}`);
      } catch (e) { console.log(`[video] roteiro da IA falhou (tentativa ${tentativa}): ${e.message}`); }
    }
    const nomes = dados.pjs.map((p) => p.nome).join(", ");
    return {
      reserva: true,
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
    const logs = db.prepare("SELECT id, tipo, texto, res, ok FROM log WHERE codigo = ? AND id > ? AND id <= ? AND (dados IS NULL OR dados NOT LIKE '%\"avisoCreditos\"%') ORDER BY id").all(codigo, dados.logDe, dados.logAte)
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
      const animado = v.tipo === "animado" && animadoLigado();
      const roteiro = await escreverCenas(dados, roteiroMapa, animado);
      const tema = T.temaPorId(dados.tema);
      // os retratos: as peças do mapa e a referência de aparência para as ilustrações
      const pecas = [];
      for (const [i, p] of [...dados.pjs.map((x) => ({ ...x, pj: true })), ...dados.inimigos].entries()) {
        pecas.push({ id: p.id, nome: p.nome, pj: !!p.pj, img: await imagemLocal(p.pj ? p.imagem : p.icone, pasta, `retrato${i}`) });
      }
      const herois = dados.pjs.map((p) => {
        const peca = pecas.find((x) => x.id === p.id);
        return { arq: peca?.img, rotulo: [p.nome, [p.raca, p.classe].filter(Boolean).join(" ")].filter(Boolean).join(", ") };
      });
      const tipos = new Map();   // um retrato por tipo de inimigo ("Goblin 1" e "Goblin 2" são "Goblin")
      for (const p of pecas.filter((x) => !x.pj && x.img)) {
        const tipo = p.nome.replace(/\s+\d+$/, "");
        if (!tipos.has(tipo)) tipos.set(tipo, { arq: p.img, rotulo: tipo });
      }
      const referencias = referenciasDoVideo(bin, pasta, herois, [...tipos.values()]);
      if (referencias) console.log(`[video] ${v.codigo}: ilustrações com referência de ${herois.filter((x) => x.arq).length} herói(s) e ${tipos.size} tipo(s) de inimigo`);
      // as ilustrações, todas ao mesmo tempo; a que não vier fica de fora (e o motivo vai para o log)
      const feitas = await Promise.all(roteiro.cenas.map(async (c, i) => {
        try {
          const url = await M.gerarImagem(d.chaveIA(), `${tema.estiloImagem}. ${c.imagem}. Cena de ação de um combate, enquadramento vertical, sem texto nem letras.`, d.baseUrl(), 1, "video",
            referencias ? { aspect_ratio: "9:16", referencias } : { aspect_ratio: "9:16" });
          const arq = await imagemLocal(url, pasta, `ilustracao${i}`);
          if (!arq) console.log(`[video] ${v.codigo}: ilustração ${i + 1} sem imagem (${!url ? "vazia" : String(url).startsWith("data:image/svg") ? "ficou a reserva: veja as linhas [imagem] video" : `não abriu: ${String(url).slice(0, 80)}`})`);
          if (!arq) return null;
          const cena = { img: arq, legenda: c.legenda };
          // no animado, a ilustração vira o primeiro quadro de um clipe com som; se falhar, fica a ilustração parada
          if (animado) {
            const imagem = imagemParaClipe(bin, arq);
            const clipe = imagem && await M.gerarClipe(d.chaveIA(), {
              prompt: `The painted illustration comes to life. ${c.movimento || c.imagem}. Keep the painted art style, the same characters and the same place. ` +
                "No text, no blood. Sound: only the sounds of the scene (impacts, magic, battle cries); no music, no speech.",
              imagem, duracao: DUR_CLIPE, som: true,
            }, `${v.codigo} cena ${i + 1}`);
            if (clipe) { cena.clip = path.join(pasta, `clipe${i}.mp4`); fs.writeFileSync(cena.clip, clipe); }
            else console.log(`[video] ${v.codigo}: cena ${i + 1} sem animação; fica a ilustração parada`);
          }
          return cena;
        } catch (e) { console.log(`[video] ${v.codigo}: ilustração ${i + 1} falhou: ${e.message}`); return null; }
      }));
      const cenas = feitas.filter(Boolean);
      const en = dados.idioma === "en";
      fs.mkdirSync(pastaVideos, { recursive: true });
      const arquivo = `${id}.mp4`;
      const mapaImg = await imagemLocal(dados.mapa.imagem, pasta, "mapa");
      const duracao = await naFila(() => render({
        bin, fonte, pasta, saida: path.join(pastaVideos, arquivo), en,
        titulo: roteiro.titulo, subtitulo: tema.nome, mapa: dados.mapa, mapaImg,
        pecas, roteiro: roteiroMapa, cenas, musica: path.join(d.pastaPublica, "sons", `combate_${AMB.ambienteValido(dados.ambiente || AMB.ambienteDoCombate(dados.mapa, dados.cena))}.ogg`),
        fim: dados.vitoria ? (en ? "VICTORY!" : "VITÓRIA!") : (en ? "DEFEAT" : "DERROTA"),
      }));
      db.prepare("UPDATE videos_combate SET estado = 'pronto', titulo = ?, arquivo = ?, duracao = ?, atualizadoEm = ? WHERE id = ?").run(roteiro.titulo, arquivo, duracao, agora(), id);
      console.log(`[video] ${v.codigo}: pronto, ${duracao} s, ${cenas.length} de ${roteiro.cenas.length} ilustrações${animado ? `, ${cenas.filter((c) => c.clip).length} animadas` : ""}${roteiro.reserva ? ", roteiro de reserva" : ""}`);
      registrar(v.codigo, { tipo: "sys", texto: `O vídeo do combate "${roteiro.titulo}" está pronto: baixe em Ajustes → Vídeos.` });
      broadcast(v.codigo, "atualizar", {});
    } catch (e) {
      falhar(e.message || String(e));
    } finally {
      try { fs.rmSync(pasta, { recursive: true, force: true }); } catch {}
    }
  }

  return {
    aoGravarCombate, aoFimDoCombate, paraMesa, ligado, imagemLocal,
    /** Testes: troca o montador do vídeo (sem ffmpeg) e liga o recurso. */
    usarRenderizador(fn) { render = fn; bin = bin || "ffmpeg"; fonte = fonte || __filename; },
    esperar: async () => { while (ativos.size) await Promise.all([...ativos]); await fila; },
  };
}

module.exports = { instalar, planejar, golpesDaLinha, quebrar, geometria, caixaDaLuta, custoEmCreditos, renderizar, mixagem, imagemParaClipe, folhaDeReferencia, referenciasDoVideo, procurarFfmpeg, procurarFonte, ehImagem, N_CENAS, MIN_PASSOS, DUR_CLIPE };
