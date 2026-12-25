/**
 * Foto do d20 real (leva 27): o app lê o número pela câmera, no próprio aparelho (sem IA), e manda a foto junto com o valor.
 * Desde a branch dado-com-foto a foto é obrigatória: o servidor recusa o valor do dado real sem ela (prova no diário).
 * Aqui só conferimos que é um JPEG pequeno, guardamos em public/images/dados e apagamos as fotos com mais de 7 dias
 * (o diário e a TV mostram a foto enquanto ela existe; depois fica só o número). Só o d20: o dano é sempre do servidor.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const MAX_FOTO_DADO = 300 * 1024;   // a foto é obrigatória com o dado real: margem para câmeras que comprimem pouco
const VIDA_MS = 7 * 86400_000;
const LIMPEZA_MS = 3600_000;

function criar({ pasta = path.join(__dirname, "public", "images", "dados"), base = "", agora = Date.now } = {}) {
  let ultimaLimpeza = 0;
  const porUid = new Map();

  function limpar() {
    const t = agora();
    if (t - ultimaLimpeza < LIMPEZA_MS) return 0;
    ultimaLimpeza = t;
    let n = 0;
    try {
      for (const nome of fs.readdirSync(pasta)) {
        if (!/^d20_[a-z0-9_]+\.jpg$/i.test(nome)) continue;
        const arq = path.join(pasta, nome);
        try { if (t - fs.statSync(arq).mtimeMs > VIDA_MS) { fs.unlinkSync(arq); n++; } } catch (e) {}
      }
    } catch (e) {}
    return n;
  }

  /**
   * Guarda a foto (base64 de um JPEG). Devolve { url } ou { erro } (a rota /api/rolar recusa o
   * dado real sem foto). `undefined` sem foto.
   */
  function guardar(b64bruto, uid) {
    if (b64bruto === undefined || b64bruto === null || b64bruto === "") return undefined;
    const b64 = typeof b64bruto === "string" ? b64bruto.replace(/^data:image\/jpeg;base64,/, "") : "";
    if (!b64 || b64.length > Math.ceil(MAX_FOTO_DADO * 4 / 3) + 4) return { erro: "Foto do dado grande demais." };
    const buf = Buffer.from(b64, "base64");
    if (buf.length < 200 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return { erro: "A foto do dado não é um JPEG válido." };
    const t = agora();
    const envios = (porUid.get(uid) || []).filter((x) => t - x < 3600_000);
    if (envios.length >= 120) return { erro: "Muitas fotos do dado em pouco tempo." };
    porUid.set(uid, [...envios, t]);
    if (porUid.size > 5000) porUid.delete(porUid.keys().next().value);
    fs.mkdirSync(pasta, { recursive: true });
    const nome = `d20_${t}_${Math.random().toString(36).slice(2, 10)}.jpg`;
    fs.writeFileSync(path.join(pasta, nome), buf);
    limpar();
    const rel = `/images/dados/${nome}`;
    const b = typeof base === "function" ? base() : base;
    return { url: b ? `${b}${rel}` : rel };
  }

  return { guardar, limpar };
}

module.exports = { criar, MAX_FOTO_DADO, VIDA_MS };
