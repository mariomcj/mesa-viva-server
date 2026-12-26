/**
 * Aviso "Sua vez" por push (Firebase Cloud Messaging), que chega mesmo com o app congelado, fechado ou a tela apagada.
 *
 * O app (0.2.7 em diante) registra o token do aparelho em POST /api/push-token e o tira ao sair da conta ou ao
 * desligar o aviso em Ajustes. Quando a vez do combate passa para um jogador, o servidor manda o push para os
 * aparelhos dele. Com o app na tela, o próprio app ignora o push (ele já mostra o cartão "Sua vez"); com o app em
 * segundo plano, o push e a notificação local usam a mesma etiqueta ("vez"), então aparece um aviso só.
 *
 * Fica desligado até configurar no .env (o arquivo da conta de serviço fica FORA do repositório):
 *   FCM_SERVICE_ACCOUNT=/caminho/firebase-conta-de-servico.json   (ou o JSON inteiro numa linha)
 * A conta de serviço vem do projeto do Firebase (Configurações do projeto → Contas de serviço → Gerar chave).
 * Sem ela, os tokens continuam sendo guardados e nada é enviado.
 */
"use strict";

const crypto = require("crypto");
const { lerContaServico } = require("./google-play");

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const MAX_APARELHOS = 5;            // tokens por conta (os mais velhos saem)
const INTERVALO_MIN_MS = 5_000;     // o mesmo jogador, na mesma mesa, não recebe dois pushes em menos de 5 s
const TOKEN_VALIDO = /^[A-Za-z0-9:_\-.]{20,4096}$/;

/** Cliente do FCM HTTP v1. `fetch` permite testar sem a internet. null sem conta de serviço. */
function criarFcm({ contaServico = process.env.FCM_SERVICE_ACCOUNT, fetch: buscar } = {}) {
  const conta = typeof contaServico === "object" && contaServico ? contaServico : lerContaServico(contaServico);
  if (!conta || !conta.project_id) return null;
  const pedir = (...a) => (buscar || globalThis.fetch)(...a);
  let cache = null;

  async function token() {
    if (cache && cache.expira > Date.now() + 60_000) return cache.token;
    const agora = Math.floor(Date.now() / 1000);
    const cab = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const corpo = b64url(JSON.stringify({ iss: conta.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token", iat: agora, exp: agora + 3600 }));
    const assinatura = b64url(crypto.createSign("RSA-SHA256").update(`${cab}.${corpo}`).sign(conta.private_key));
    const res = await pedir("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cab}.${corpo}.${assinatura}` }).toString(),
    });
    const j = await res.json().catch(() => ({}));
    if (!j.access_token) throw new Error(`Google OAuth: ${j.error_description || j.error || res.status}`);
    cache = { token: j.access_token, expira: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
    return cache.token;
  }

  /** Manda um aviso. Devolve "ok", "invalido" (o token não vale mais: apagar) ou "erro". */
  async function enviar(tokenAparelho, { titulo, texto, dados = {} }) {
    const res = await pedir(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(conta.project_id)}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: {
        token: tokenAparelho,
        notification: { title: titulo, body: texto },
        data: Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, String(v)])),
        android: {
          priority: "high",
          ttl: "300s",               // vez que não chegou em 5 minutos já passou
          notification: { channel_id: "vez", tag: "vez", icon: "ic_notificacao", default_sound: true, default_vibrate_timings: true },
        },
      } }),
    });
    if (res.ok) return "ok";
    const txt = await res.text().catch(() => "");
    if (res.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(txt) ||
      (res.status === 400 && /INVALID_ARGUMENT/.test(txt) && /token/i.test(txt))) return "invalido";
    console.log(`[push] FCM ${res.status}: ${txt.slice(0, 200)}`);
    return "erro";
  }

  return { enviar, projeto: conta.project_id };
}

function textoDaVez(nome, idioma) {
  return idioma === "en"
    ? { titulo: `Your turn, ${nome}!`, texto: "The combat is waiting for your move. Tap to go back to the table." }
    : { titulo: `Sua vez, ${nome}!`, texto: "O combate espera a sua jogada. Toque para voltar à mesa." };
}

/** Chave da vez de um jogador num combate (null se a vez é de inimigo ou o combate está pausado). */
function vezDeJogador(c, vezAtual) {
  const v = c ? vezAtual(c) : null;
  if (!v || v.tipo !== "pj" || c.pausado) return null;
  return { uid: v.id, nome: String(v.nome || ""), chave: `${c.id || ""}|${c.rodada}:${c.vez}|${v.id}` };
}

/**
 * Leva 28: todos os heróis que podem agir agora (o bloco da vez), cada um com a chave do bloco — quem encerra
 * não muda a chave dos outros, e ninguém recebe o aviso duas vezes. Sem as funções do bloco, só quem está na vez.
 */
function vezesDeJogadores(c, R) {
  if (!c || c.pausado) return [];
  if (!R.membrosDaVez || !R.chaveDaVez) { const v = vezDeJogador(c, R.vezAtual); return v ? [v] : []; }
  const chave = R.chaveDaVez(c);
  return R.membrosDaVez(c).map((uid) => ({ uid, nome: String((c.ordem || []).find((o) => o.id === uid)?.nome || ""), chave: `${c.id || ""}|${chave}|${uid}` }));
}

function instalar({ app, db, authMw, erro, json, R, fcm = criarFcm(), agora = Date.now }) {
  db.exec("CREATE TABLE IF NOT EXISTS push_tokens (token TEXT PRIMARY KEY, uid TEXT NOT NULL, idioma TEXT NOT NULL DEFAULT 'pt', atualizado INTEGER NOT NULL)");
  db.exec("CREATE INDEX IF NOT EXISTS push_tokens_uid ON push_tokens (uid)");
  if (!fcm) console.log("[push] FCM_SERVICE_ACCOUNT não configurado: o aviso \"Sua vez\" por push está desligado.");
  const ultimos = new Map();          // "codigo|uid" → quando mandou

  app.post("/api/push-token", authMw, (req, res) => {
    const token = String(req.body?.token || "");
    if (!TOKEN_VALIDO.test(token)) return erro(res, 400, "Token inválido.");
    if (req.body?.remover === true) {
      db.prepare("DELETE FROM push_tokens WHERE token = ? AND uid = ?").run(token, req.uid);
      return res.json({ ok: true });
    }
    const idioma = req.body?.idioma === "en" ? "en" : "pt";
    db.prepare("INSERT INTO push_tokens (token, uid, idioma, atualizado) VALUES (?, ?, ?, ?) ON CONFLICT(token) DO UPDATE SET uid = excluded.uid, idioma = excluded.idioma, atualizado = excluded.atualizado")
      .run(token, req.uid, idioma, agora());
    const sobra = db.prepare("SELECT token FROM push_tokens WHERE uid = ? ORDER BY atualizado DESC LIMIT -1 OFFSET ?").all(req.uid, MAX_APARELHOS);
    for (const s of sobra) db.prepare("DELETE FROM push_tokens WHERE token = ?").run(s.token);
    res.json({ ok: true, ativo: !!fcm });
  });

  /** Manda "Sua vez" para os aparelhos do jogador. Não espera (nem falha) quem gravou o combate. */
  function avisarVez(codigo, uid, nome) {
    if (!fcm) return Promise.resolve(0);
    const chave = `${codigo}|${uid}`;
    const t = agora();
    if (t - (ultimos.get(chave) || 0) < INTERVALO_MIN_MS) return Promise.resolve(0);
    if (!db.prepare("SELECT 1 FROM membros WHERE codigo = ? AND uid = ?").get(codigo, uid)) return Promise.resolve(0);
    const aparelhos = db.prepare("SELECT token, idioma FROM push_tokens WHERE uid = ?").all(uid);
    if (!aparelhos.length) return Promise.resolve(0);
    ultimos.delete(chave);
    ultimos.set(chave, t);
    if (ultimos.size > 5000) ultimos.delete(ultimos.keys().next().value);
    return Promise.all(aparelhos.map(async (a) => {
      try {
        const r = await fcm.enviar(a.token, { ...textoDaVez(nome || "aventureiro", a.idioma), dados: { tipo: "vez", codigo } });
        if (r === "invalido") db.prepare("DELETE FROM push_tokens WHERE token = ?").run(a.token);
        return r === "ok" ? 1 : 0;
      } catch (e) {
        console.log(`[push] ${e.message}`);
        return 0;
      }
    })).then((n) => n.reduce((x, y) => x + y, 0));
  }

  /**
   * Aviso avulso para os aparelhos de um jogador (leva 27: "Bia comprou seu Rubi"), sem o intervalo do "Sua vez".
   * `textos`: { pt: { titulo, texto }, en: { titulo, texto } }. Não espera nem falha quem chamou.
   */
  function avisar(codigo, uid, textos, dados = {}) {
    if (!fcm || !textos?.pt) return Promise.resolve(0);
    const aparelhos = db.prepare("SELECT token, idioma FROM push_tokens WHERE uid = ?").all(uid);
    return Promise.all(aparelhos.map(async (a) => {
      try {
        const t = (a.idioma === "en" && textos.en) || textos.pt;
        const r = await fcm.enviar(a.token, { titulo: t.titulo, texto: t.texto, dados: { codigo, ...dados } });
        if (r === "invalido") db.prepare("DELETE FROM push_tokens WHERE token = ?").run(a.token);
        return r === "ok" ? 1 : 0;
      } catch (e) { console.log(`[push] ${e.message}`); return 0; }
    })).then((n) => n.reduce((x, y) => x + y, 0)).catch(() => 0);
  }

  /** Chamado ao gravar o combate: se a vez passou a ser de um jogador (ou o combate voltou da pausa na vez dele), avisa. */
  function aoGravarCombate(codigo, antes, depois) {
    const ja = new Set(vezesDeJogadores(antes, R).map((a) => a.chave));
    const novos = vezesDeJogadores(depois, R).filter((b) => !ja.has(b.chave));
    if (!novos.length) return null;
    const p = Promise.all(novos.map((b) => avisarVez(codigo, b.uid, b.nome))).then((n) => n.reduce((x, y) => x + y, 0));
    p.catch(() => {});
    return p;
  }

  return { aoGravarCombate, avisarVez, avisar, ativo: !!fcm };
}

module.exports = { instalar, criarFcm, textoDaVez, vezDeJogador, vezesDeJogadores };
