/**
 * Aviso de versão nova no diário da mesa, para quem está com o app desatualizado.
 *
 * O app só ganhou o aviso próprio (a janela ao abrir) na 0.2.6. Quem está numa versão anterior só fica
 * sabendo pela mesa: o servidor acrescenta uma linha "sys" ao diário que devolve, sem gravar no banco
 * (o Mestre não lê, ninguém mais vê). A linha fica presa à última entrada do diário no momento em que o
 * jogador a viu, então aparece uma vez no fim e depois sobe com a história. Volta depois de 12 horas.
 *
 * Quem está desatualizado: o app manda o próprio número de versão (versionCode) no cabeçalho
 * `x-app-build` desde a 0.2.7. Até a 0.2.6 não manda nada, e o servidor não distingue a 0.2.6 das
 * anteriores: esses recebem um texto que serve para os dois casos.
 *
 * A versão mais nova vem de public/mesa-viva-latest.json ({versionCode, versionName}), o mesmo arquivo
 * que o app consulta. Sem o arquivo, não há aviso. Desligar: AVISO_VERSAO=0 no .env.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ARQUIVO = process.env.ARQ_VERSAO_APP || path.join(__dirname, "public", "mesa-viva-latest.json");
const RELER_MS = 60_000;
const REAVISO_MS = 12 * 60 * 60_000;
const MAX_ANCORAS = 5000;

let lida = { em: -Infinity, arquivo: "", versao: null };
const ancoras = new Map();       // "codigo|uid" → { id da entrada do diário, quando }

/** {versionCode, versionName} do arquivo, relido no máximo a cada minuto; null se faltar ou estiver errado. */
function versaoMaisNova(arquivo = ARQUIVO, t = Date.now()) {
  if (lida.arquivo === arquivo && t - lida.em < RELER_MS) return lida.versao;
  let versao = null;
  try {
    const j = JSON.parse(fs.readFileSync(arquivo, "utf8"));
    const code = Number(j?.versionCode);
    const nome = String(j?.versionName ?? "").trim();
    if (Number.isInteger(code) && code > 0 && /^[0-9][0-9A-Za-z.+-]{0,19}$/.test(nome)) versao = { versionCode: code, versionName: nome };
  } catch { /* sem arquivo ou arquivo quebrado: sem aviso */ }
  lida = { em: t, arquivo, versao };
  return versao;
}

/** O versionCode que o app informou (0 quando não informou: app até a 0.2.6). */
function buildDoApp(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n < 1e7 ? n : 0;
}

function textoDoAviso(versao, build, idioma) {
  const nome = versao.versionName;
  if (idioma === "en") {
    return build
      ? `Mesa Viva ${nome} is out on Google Play. Update the app to get what's new.`
      : `Mesa Viva ${nome} is out on Google Play. If your app is an older version, update it to get what's new.`;
  }
  return build
    ? `O Mesa Viva ${nome} já está na Google Play. Atualize o app para ter as novidades.`
    : `O Mesa Viva ${nome} já está na Google Play. Se o seu app é de uma versão anterior, atualize para ter as novidades.`;
}

/**
 * O diário com a linha do aviso, quando o app de quem pediu está desatualizado (ou não diz a versão).
 * `log` em ordem do mais antigo ao mais novo, com `id` numérico. Não altera o array recebido.
 */
function comAviso(log, { codigo, uid, build = 0, idioma = "pt", versao = versaoMaisNova(), t = Date.now() } = {}) {
  if (process.env.AVISO_VERSAO === "0" || !versao || !uid || !Array.isArray(log) || !log.length) return log;
  if (build && build >= versao.versionCode) return log;
  const chave = `${codigo}|${uid}`;
  let a = ancoras.get(chave);
  if (!a || t - a.quando >= REAVISO_MS || !log.some((e) => e.id === a.id) && a.id > log[log.length - 1].id) {
    a = { id: log[log.length - 1].id, quando: t };
    ancoras.delete(chave);
    ancoras.set(chave, a);
    if (ancoras.size > MAX_ANCORAS) ancoras.delete(ancoras.keys().next().value);
  }
  const i = log.findIndex((e) => e.id === a.id);
  if (i < 0) return log;            // a história já passou da linha: ela saiu da janela do diário
  const aviso = { id: `versao-${a.id}`, t: log[i].t, tipo: "sys", texto: textoDoAviso(versao, build, idioma),
    autor: null, nome: null, res: null, ok: null };
  return [...log.slice(0, i + 1), aviso, ...log.slice(i + 1)];
}

/** Para os testes. */
function _limpar() { ancoras.clear(); lida = { em: -Infinity, arquivo: "", versao: null }; }

module.exports = { versaoMaisNova, buildDoApp, textoDoAviso, comAviso, _limpar, REAVISO_MS };
