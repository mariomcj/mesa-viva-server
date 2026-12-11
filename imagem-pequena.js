/**
 * Reduz um PNG (a IA de imagem devolve 1024 × 1024, ~1,5 MB) para um ícone pequeno, sem dependência nova: só o zlib do Node.
 * Lê PNG de 8 bits, RGB ou RGBA, sem entrelaçamento (o formato que a IA devolve); recorta no centro em quadrado,
 * reduz pela média dos pixels e grava PNG RGB. Qualquer outro formato devolve null (quem chama guarda o original).
 */
const zlib = require("zlib");

const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function lerPng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 33 || !buf.subarray(0, 8).equals(ASSINATURA)) return null;
  let pos = 8, largura = 0, altura = 0, profundidade = 0, cor = 0, entrelacado = 0;
  const dados = [];
  while (pos + 8 <= buf.length) {
    const tam = buf.readUInt32BE(pos);
    const tipo = buf.toString("latin1", pos + 4, pos + 8);
    const corpo = buf.subarray(pos + 8, pos + 8 + tam);
    if (tipo === "IHDR") {
      largura = corpo.readUInt32BE(0); altura = corpo.readUInt32BE(4);
      profundidade = corpo[8]; cor = corpo[9]; entrelacado = corpo[12];
    } else if (tipo === "IDAT") dados.push(corpo);
    else if (tipo === "IEND") break;
    pos += 12 + tam;
  }
  if (profundidade !== 8 || (cor !== 2 && cor !== 6) || entrelacado !== 0 || !largura || !altura || largura > 4096 || altura > 4096) return null;
  const canais = cor === 6 ? 4 : 3;
  let cru;
  try { cru = zlib.inflateSync(Buffer.concat(dados)); } catch { return null; }
  const linha = largura * canais;
  if (cru.length < (linha + 1) * altura) return null;
  const px = Buffer.alloc(linha * altura);
  for (let y = 0; y < altura; y++) {
    const filtro = cru[y * (linha + 1)];
    const ini = y * (linha + 1) + 1;
    for (let x = 0; x < linha; x++) {
      const v = cru[ini + x];
      const a = x >= canais ? px[y * linha + x - canais] : 0;
      const b = y > 0 ? px[(y - 1) * linha + x] : 0;
      const c = x >= canais && y > 0 ? px[(y - 1) * linha + x - canais] : 0;
      let r;
      switch (filtro) {
        case 0: r = v; break;
        case 1: r = v + a; break;
        case 2: r = v + b; break;
        case 3: r = v + ((a + b) >> 1); break;
        case 4: { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); break; }
        default: return null;
      }
      px[y * linha + x] = r & 0xff;
    }
  }
  return { largura, altura, canais, px };
}

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = TABELA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloco(tipo, corpo) {
  const tam = Buffer.alloc(4); tam.writeUInt32BE(corpo.length);
  const tb = Buffer.from(tipo, "latin1");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tb, corpo])));
  return Buffer.concat([tam, tb, corpo, crc]);
}

/** PNG RGB de `lado` × `lado` a partir de pixels RGB. */
function gravarPng(lado, rgb) {
  const cru = Buffer.alloc((lado * 3 + 1) * lado);
  for (let y = 0; y < lado; y++) rgb.copy(cru, y * (lado * 3 + 1) + 1, y * lado * 3, (y + 1) * lado * 3);   // filtro 0
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([ASSINATURA, bloco("IHDR", ihdr), bloco("IDAT", zlib.deflateSync(cru, { level: 9 })), bloco("IEND", Buffer.alloc(0))]);
}

/**
 * PNG quadrado de `lado` px (recorte central + média dos pixels). Transparência vira o fundo escuro do app.
 * null se o arquivo não for um PNG que este leitor entende.
 */
function reduzirPng(buf, lado = 192) {
  const img = lerPng(buf);
  if (!img) return null;
  const { largura, altura, canais, px } = img;
  const q = Math.min(largura, altura);
  const x0 = (largura - q) >> 1, y0 = (altura - q) >> 1;
  const saida = Buffer.alloc(lado * lado * 3);
  const fundo = [0x1c, 0x18, 0x15];
  for (let y = 0; y < lado; y++) {
    const ya = y0 + Math.floor((y * q) / lado), yb = Math.max(ya + 1, y0 + Math.floor(((y + 1) * q) / lado));
    for (let x = 0; x < lado; x++) {
      const xa = x0 + Math.floor((x * q) / lado), xb = Math.max(xa + 1, x0 + Math.floor(((x + 1) * q) / lado));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = ya; yy < yb; yy++) {
        for (let xx = xa; xx < xb; xx++) {
          const i = (yy * largura + xx) * canais;
          const al = canais === 4 ? px[i + 3] / 255 : 1;
          r += px[i] * al + fundo[0] * (1 - al); g += px[i + 1] * al + fundo[1] * (1 - al); b += px[i + 2] * al + fundo[2] * (1 - al);
          n++;
        }
      }
      const o = (y * lado + x) * 3;
      saida[o] = Math.round(r / n); saida[o + 1] = Math.round(g / n); saida[o + 2] = Math.round(b / n);
    }
  }
  return gravarPng(lado, saida);
}

module.exports = { lerPng, reduzirPng, gravarPng };
