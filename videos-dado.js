/**
 * Vídeo da rolagem do d20 real (0.2.27): a prova de que o dado foi jogado, e não só posto no número.
 *
 * O app grava alguns segundos com a câmera (sem som), manda aqui e recebe um id. Este módulo:
 *   1. reduz o vídeo com o ffmpeg (até 640 px, sem som, no máximo 8 s, pronto para tocar na rede);
 *   2. confere que algo se mexe na imagem (um vídeo parado de um dado já posto no número é recusado);
 *   3. tira o último quadro (o dado parado): o app lê o número nele e o diário e a TV mostram essa imagem.
 * A rota /api/rolar só aceita o valor do dado real com um id destes, do mesmo jogador e da mesma mesa,
 * usado uma vez. Os vídeos e os quadros ficam em public/images/dados e saem depois de 7 dias (junto com
 * as fotos antigas da leva 27). O dano continua sendo sorteado pelo servidor.
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const MAX_VIDEO_DADO = 25 * 1024 * 1024;   // o app grava em 480p: uns 2 MB; a margem é para câmeras que comprimem pouco
const MIN_VIDEO_DADO = 2 * 1024;
const VIDA_MS = 7 * 86400_000;              // como as fotos do dado
const VALIDADE_MS = 15 * 60_000;            // o vídeo vale para a rolagem por 15 min
const ABANDONO_MS = 3600_000;               // vídeo que não virou rolagem sai em 1 h
const LIMPEZA_MS = 3600_000;
const DURACAO_MAX = 8;                      // segundos guardados
const QUADROS_POR_S = 6, LADO = 64;         // a análise de movimento: 6 quadros por segundo, em 64 × 64 cinza
const LIMIAR_PIXEL = 30;                    // um ponto "mudou" se clareou ou escureceu mais que isso (0 a 255)
const MOVIMENTO_MIN = Number(process.env.DADO_VIDEO_MOVIMENTO) || 0.004;   // fração da imagem que precisa mudar
const SIMULTANEOS = 3;                      // vídeos sendo convertidos ao mesmo tempo

const MSG = {
  semVideo: "Para usar o dado real, grave a rolagem do dado em vídeo: ele vai para o diário da mesa como prova. Sem o vídeo, use o dado digital.",
  venceu: "O vídeo do dado venceu ou não é desta rolagem. Grave de novo.",
  grande: "O vídeo do dado ficou grande demais. Grave de novo, mais curto.",
  invalido: "Isso não parece um vídeo. Grave a rolagem pelo app.",
  curto: "O vídeo ficou curto demais. Grave a rolagem inteira, do lançamento até o dado parar.",
  parado: "Não deu para ver o dado rolando no vídeo. Jogue o dado na frente da câmera e grave de novo.",
  abrir: "Não consegui abrir o vídeo do dado. Grave de novo.",
  muitos: "Muitos vídeos do dado em pouco tempo.",
  ocupado: "O servidor está convertendo outros vídeos. Tente de novo em alguns segundos.",
  semFfmpeg: "O servidor não consegue receber vídeos agora. Use o dado digital.",
};

/** É um vídeo que a câmera grava? (MP4, 3GP e MOV têm "ftyp" no começo; WEBM começa com 1A 45 DF A3) */
function ehVideo(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return false;
  return buf.toString("latin1", 4, 8) === "ftyp" || (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3);
}

/**
 * Quanto a imagem muda entre quadros seguidos. `quadros`: imagens cinza de mesmo tamanho (Buffer).
 * `pico`: a maior fração de pontos que mudou de um quadro para o outro (0 a 1).
 */
function analisarMovimento(quadros) {
  let pico = 0;
  for (let i = 1; i < quadros.length; i++) {
    const a = quadros[i - 1], b = quadros[i];
    const n = Math.min(a.length, b.length);
    if (!n) continue;
    let mudou = 0;
    for (let p = 0; p < n; p++) if (Math.abs(a[p] - b[p]) > LIMIAR_PIXEL) mudou++;
    pico = Math.max(pico, mudou / n);
  }
  return { quadros: quadros.length, segundos: quadros.length / QUADROS_POR_S, pico };
}

/** O vídeo serve de prova? Devolve a mensagem de recusa ou null. */
function avaliar(an, minimo = MOVIMENTO_MIN) {
  if (an.quadros < QUADROS_POR_S) return MSG.curto;   // menos de 1 s
  if (an.pico < minimo) return MSG.parado;
  return null;
}

/** Roda o ffmpeg e devolve a saída padrão (Buffer). */
function rodar(bin, args, { tempo = 60_000 } = {}) {
  return new Promise((ok, falha) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args]);
    const saida = [];
    let erro = "";
    const relogio = setTimeout(() => { p.kill("SIGKILL"); falha(new Error("ffmpeg demorou demais")); }, tempo);
    p.stdout.on("data", (b) => saida.push(b));
    p.stderr.on("data", (b) => { erro += b; });
    p.on("error", (e) => { clearTimeout(relogio); falha(e); });
    p.on("close", (c) => { clearTimeout(relogio); c === 0 ? ok(Buffer.concat(saida)) : falha(new Error(`ffmpeg saiu com ${c}: ${erro.trim().slice(-300)}`)); });
  });
}

/** O caminho real: converte, tira os quadros da análise e o último quadro. */
function processadorFfmpeg(bin) {
  return async function processar(entrada, { mp4, jpg }) {
    await rodar(bin, ["-i", entrada, "-t", String(DURACAO_MAX), "-an",
      "-vf", "scale=w='min(640,iw)':h='min(640,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=24",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
    const cru = await rodar(bin, ["-i", mp4, "-vf", `fps=${QUADROS_POR_S},scale=${LADO}:${LADO},format=gray`, "-f", "rawvideo", "pipe:1"]);
    const tam = LADO * LADO, quadros = [];
    for (let i = 0; i + tam <= cru.length; i += tam) quadros.push(cru.subarray(i, i + tam));
    // o último quadro: o dado parado (com -update 1 a imagem é reescrita a cada quadro e fica a última)
    try { await rodar(bin, ["-sseof", "-1", "-i", mp4, "-update", "1", "-q:v", "3", jpg]); } catch (e) { /* vídeo curto: tenta do começo */ }
    if (!fs.existsSync(jpg)) await rodar(bin, ["-i", mp4, "-update", "1", "-q:v", "3", jpg]);
    return { quadros };
  };
}

function criar({ pasta = path.join(__dirname, "public", "images", "dados"), base = "", agora = Date.now, bin = null, processar = null } = {}) {
  let proc = processar || (bin ? processadorFfmpeg(bin) : null);
  let ultimaLimpeza = 0, convertendo = 0;
  const porUid = new Map();
  const pendentes = new Map();   // id -> { uid, codigo, video, quadro, arquivos, t }

  const url = (nome) => {
    const rel = `/images/dados/${nome}`;
    const b = typeof base === "function" ? base() : base;
    return b ? `${b}${rel}` : rel;
  };
  const apagar = (arqs) => { for (const a of arqs || []) try { fs.unlinkSync(a); } catch (e) {} };

  /** Tira os vídeos e quadros com mais de 7 dias (e as fotos antigas da leva 27) e os vídeos abandonados. */
  function limpar(forcar = false) {
    const t = agora();
    if (!forcar && t - ultimaLimpeza < LIMPEZA_MS) return 0;
    ultimaLimpeza = t;
    let n = 0;
    for (const [id, p] of pendentes) if (t - p.t > ABANDONO_MS) { apagar(p.arquivos); pendentes.delete(id); n++; }
    try {
      for (const nome of fs.readdirSync(pasta)) {
        if (!/^d20_[a-z0-9_]+\.(jpg|mp4)$/i.test(nome)) continue;
        const arq = path.join(pasta, nome);
        try { if (t - fs.statSync(arq).mtimeMs > VIDA_MS) { fs.unlinkSync(arq); n++; } } catch (e) {}
      }
    } catch (e) {}
    return n;
  }

  /**
   * Recebe o vídeo de `uid` para a mesa `codigo`. Devolve { id, video, quadro, segundos } ou { erro, status }.
   */
  async function receber(buf, uid, codigo) {
    if (!proc) return { erro: MSG.semFfmpeg, status: 503 };
    if (!Buffer.isBuffer(buf) || buf.length < MIN_VIDEO_DADO || !ehVideo(buf)) return { erro: MSG.invalido, status: 400 };
    if (buf.length > MAX_VIDEO_DADO) return { erro: MSG.grande, status: 413 };
    const t = agora();
    const envios = (porUid.get(uid) || []).filter((x) => t - x < 3600_000);
    if (envios.length >= 60) return { erro: MSG.muitos, status: 429 };
    if (convertendo >= SIMULTANEOS) return { erro: MSG.ocupado, status: 503 };
    porUid.set(uid, [...envios, t]);
    if (porUid.size > 5000) porUid.delete(porUid.keys().next().value);
    convertendo++;
    fs.mkdirSync(pasta, { recursive: true });
    const sufixo = `${t}_${Math.random().toString(36).slice(2, 10)}`;
    const entrada = path.join(os.tmpdir(), `mesa-viva-dado-${sufixo}.bin`);
    const mp4 = path.join(pasta, `d20_${sufixo}.mp4`), jpg = path.join(pasta, `d20_${sufixo}.jpg`);
    try {
      fs.writeFileSync(entrada, buf);
      let an;
      try {
        const r = await proc(entrada, { mp4, jpg });
        an = analisarMovimento(r.quadros || []);
      } catch (e) {
        console.error("[dado-video]", e.message);
        apagar([mp4, jpg]);
        return { erro: MSG.abrir, status: 400 };
      }
      const recusa = avaliar(an);
      if (recusa || !fs.existsSync(mp4) || !fs.existsSync(jpg)) { apagar([mp4, jpg]); return { erro: recusa || MSG.abrir, status: 400 }; }
      const id = `${sufixo}_${Math.random().toString(36).slice(2, 10)}`;
      pendentes.set(id, { uid, codigo, video: url(path.basename(mp4)), quadro: url(path.basename(jpg)), arquivos: [mp4, jpg], t });
      if (pendentes.size > 3000) { const [velho, p] = pendentes.entries().next().value; apagar(p.arquivos); pendentes.delete(velho); }
      limpar();
      return { id, video: url(path.basename(mp4)), quadro: url(path.basename(jpg)), segundos: Math.round(an.segundos * 10) / 10 };
    } finally {
      convertendo--;
      try { fs.unlinkSync(entrada); } catch (e) {}
    }
  }

  /** O vídeo `id` vale para esta rolagem? Devolve { video, quadro } ou { erro }. Não gasta o vídeo. */
  function conferir(id, uid, codigo) {
    if (typeof id !== "string" || !id) return { erro: MSG.semVideo };
    const p = pendentes.get(id);
    if (!p || p.uid !== uid || p.codigo !== codigo || agora() - p.t > VALIDADE_MS) return { erro: MSG.venceu };
    return { video: p.video, quadro: p.quadro };
  }

  /** O vídeo virou rolagem: sai da lista (os arquivos ficam 7 dias, no diário). */
  function consumir(id) { pendentes.delete(id); }

  return {
    receber, conferir, consumir, limpar,
    disponivel: () => !!proc,
    /** Testes: troca a conversão (sem ffmpeg). */
    usarProcessador(fn) { proc = fn; },
  };
}

module.exports = { criar, ehVideo, analisarMovimento, avaliar, processadorFfmpeg, MSG, MAX_VIDEO_DADO, VIDA_MS, VALIDADE_MS, LADO, QUADROS_POR_S };
