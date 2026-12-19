/**
 * Novidades do jogo por e-mail, só para quem aceitar (leva 26).
 *
 * A opção fica em Ajustes → Conta, desligada por padrão (LGPD: consentimento livre, específico e revogável).
 *  - GET  /api/conta/novidades           → { aceita }
 *  - POST /api/conta/novidades {aceita}  → liga ou desliga (grava quando)
 *  - GET  /sair-das-novidades?t=...      → link que vai em cada e-mail: desliga sem precisar entrar no app
 *  - GET  /api/admin/novidades           → (admin) quem aceitou, com o link de sair de cada um
 *
 * O servidor não manda e-mail nenhum: o dono do jogo envia pela ferramenta dele, só para a lista do painel,
 * com o link de sair de cada pessoa. A política de privacidade (public/privacidade.html) explica a regra.
 */
"use strict";

const crypto = require("crypto");

function instalar(d) {
  const { app, db, authMw, adminMw, erro, baseUrl } = d;
  for (const sql of ["ALTER TABLE usuarios ADD COLUMN novidades INTEGER DEFAULT 0",
    "ALTER TABLE usuarios ADD COLUMN novidadesEm INTEGER DEFAULT 0",
    "ALTER TABLE usuarios ADD COLUMN novidadesSair TEXT DEFAULT ''"]) { try { db.exec(sql); } catch (e) {} }

  const ler = (uid) => db.prepare("SELECT novidades, novidadesSair FROM usuarios WHERE id = ?").get(uid);
  const base = () => (typeof baseUrl === "function" ? baseUrl() : baseUrl) || "";

  app.get("/api/conta/novidades", authMw, (req, res) => {
    const u = ler(req.uid);
    if (!u) return erro(res, 404, "Conta não encontrada.");
    res.json({ aceita: u.novidades === 1 });
  });

  app.post("/api/conta/novidades", authMw, (req, res) => {
    if (typeof req.body?.aceita !== "boolean") return erro(res, 400, "Diga se aceita ou não.");
    const u = ler(req.uid);
    if (!u) return erro(res, 404, "Conta não encontrada.");
    const aceita = req.body.aceita;
    // um código por conta para o link de sair (fica o mesmo se a pessoa liga e desliga)
    const sair = u.novidadesSair || crypto.randomBytes(18).toString("base64url");
    db.prepare("UPDATE usuarios SET novidades = ?, novidadesEm = ?, novidadesSair = ? WHERE id = ?").run(aceita ? 1 : 0, Date.now(), sair, req.uid);
    res.json({ ok: true, aceita });
  });

  // o link de cada e-mail: desliga e mostra uma página curta (sem login)
  app.get("/sair-das-novidades", (req, res) => {
    const t = String(req.query?.t || "").slice(0, 60);
    const en = /^en\b/i.test(String(req.get("accept-language") || ""));
    const u = t && /^[A-Za-z0-9_-]+$/.test(t) ? db.prepare("SELECT id FROM usuarios WHERE novidadesSair = ?").get(t) : null;
    if (u) db.prepare("UPDATE usuarios SET novidades = 0, novidadesEm = ? WHERE id = ?").run(Date.now(), u.id);
    const titulo = u ? (en ? "Done" : "Pronto") : (en ? "Link not found" : "Link não encontrado");
    const msg = u
      ? (en ? "You will no longer receive Mesa Viva news by e-mail. You can turn it back on in the app, under Settings → Account."
        : "Você não vai mais receber as novidades do Mesa Viva por e-mail. Dá para ligar de novo no app, em Ajustes → Conta.")
      : (en ? "This link is not valid. You can turn the news off in the app, under Settings → Account."
        : "Este link não vale. Você pode desligar as novidades no app, em Ajustes → Conta.");
    res.status(u ? 200 : 404).type("html").send(`<!DOCTYPE html><html lang="${en ? "en" : "pt-BR"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Mesa Viva — ${titulo}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111518;color:#e8e2d6;font:17px/1.5 system-ui,sans-serif}main{max-width:30em;padding:2em;text-align:center}h1{color:#e0894a;font-size:1.5em}</style></head>
<body><main><h1>${titulo}</h1><p>${msg}</p></main></body></html>`);
  });

  app.get("/api/admin/novidades", adminMw, (req, res) => {
    const linhas = db.prepare("SELECT nome, email, novidadesEm, novidadesSair FROM usuarios WHERE novidades = 1 ORDER BY novidadesEm").all();
    res.json({ total: linhas.length,
      lista: linhas.map((u) => ({ nome: u.nome, email: u.email, desde: u.novidadesEm || null, sair: `${base()}/sair-das-novidades?t=${u.novidadesSair}` })) });
  });
}

module.exports = { instalar };
