/**
 * Mesa Viva — Servidor (Express + SQLite + OpenRouter)
 *
 * Identidade: toda rota do jogo exige o token de login (Authorization: Bearer).
 * O jogador é o id da CONTA. O cabeçalho X-User-Id (id antigo do aparelho) só serve
 * para migrar, uma única vez, as mesas e fichas criadas antes do login para a conta.
 */
"use strict";

const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const http = require("http");
const { WebSocketServer } = require("ws");

const R = require("./regras");
const C = require("./catalogo");
const IU = require("./itens-uteis");      // leva 27: todo item com uso ou venda
const AR = require("./area");
const TT = require("./tatica");   // combate tático (0.2.22): flanco, ajuda, esquivar, disparada, desengajar
const M = require("./mestre");
const AV = require("./aventuras");
const T = require("./temas");
const MP = require("./mapa");
const AMB = require("./ambiente-musica");   // a música do combate pelo lugar da luta
const AU = require("./ausente");   // a IA joga pelo ausente no combate
const RE = require("./reacoes");   // ataque de oportunidade (leva 26)
const MO = require("./morte");     // leva 28: testes contra a morte
const SU = require("./superficies");   // leva 28: chão em chamas e congelado
const RM = require("./reacoes-magicas");   // leva 28: Escudo Arcano e Contramágica como reação
const AX = require("./ataque-extra");   // leva 28: Ataque Extra e golpe com a segunda arma
const AN = require("./animacoes");
const PG = require("./progressao");
const EF = require("./efeitos");    // leva 25: magias e técnicas de efeito, raças
const FJ = require("./forja");      // leva 25: forja de armas com joias
const MG = require("./minigames");
const CR = require("./creditos");
const AVV = require("./aviso-versao");
const EN = require("./ingles");

// ── Config ──
// .env primeiro, para as variáveis valerem abaixo
try { const fs = require("fs"); if (fs.existsSync(".env")) { const e = fs.readFileSync(".env", "utf8"); for (const l of e.split("\n")) { const m = l.match(/^([^=#]+)=(.*)$/); if (m && !process.env[m[1].trim()]) process.env[m[1].trim()] = m[2].trim(); } } } catch (_) {}
const PORT = Number(process.env.PORT) || 3062;
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || process.env.ANTHROPIC_API_KEY;
const DB_PATH = process.env.DB_PATH || "./mesa-viva.db";
const BASE_URL_FIXA = process.env.PUBLIC_BASE_URL || "";
let SERVER_BASE_URL = BASE_URL_FIXA || "https://download.proflow.online";
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TOKEN_VALIDADE_MS = 90 * 24 * 3600_000;      // login vale 90 dias
const TRAVA_MS = 150_000;                          // tempo máximo de uma narração em andamento
const ONLINE_WINDOW_MS = 90_000;                   // 90 s sem atividade = offline
const TYPING_TTL_MS = 6_000;                       // 6 s sem batida = parou de digitar
const TEMPO_VEZ_MS = AU.TEMPO_VEZ_MS;              // 10 min sem jogar: a vez pode ser passada por outro jogador (ausente.js)
const LIMITE_IA = { max: Number(process.env.LIMITE_IA_MAX) || 40, janelaMs: 10 * 60_000 }; // por conta: 40 pedidos à IA a cada 10 min

// ── Admin: sem ADMIN_PASS definido, o painel fica desligado (nunca uma senha padrão) ──
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "";
const _adminTokens = new Map(); // token -> expira
function adminMw(req, res, next) {
  const tok = req.headers["x-admin-token"];
  const exp = tok && _adminTokens.get(tok);
  if (!exp || exp < Date.now()) { if (tok) _adminTokens.delete(tok); return erro(res, 401, "Não autenticado."); }
  next();
}

// ── Database ──
const db = new Database(DB_PATH);
const IC = require("./icones");
const ENC = require("./encontros");
const MUN = require("./mapa-mundo");
const HORA = require("./hora");
const MAS = require("./masmorra");
const C3 = require("./cena3d");
/** Ícones de inimigos por tipo e tema, gerados uma vez e reaproveitados por todas as mesas (icones.js). */
const ICONES = IC.criarIcones({
  db,
  gerarImagem: OPENROUTER_KEY ? (prompt) => M.gerarImagem(OPENROUTER_KEY, prompt, SERVER_BASE_URL, 1, "icone", { aspect_ratio: "1:1" }) : null,
  base: () => SERVER_BASE_URL,
  limiteDia: Number(process.env.ICONES_POR_DIA ?? 40),
  podeGerar: (codigo) => !CRA?.modoGratis(codigo),
  ligado: process.env.ICONES_INIMIGOS !== "0",
  aoFicarPronto: (codigo) => {
    const c = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
    if (!c?.inimigos) return;
    salvarMesa(codigo, { combate: c });          // salvarMesa põe o ícone que acabou de ficar pronto
    broadcast(codigo, "atualizar", {});
  },
});
// Fora do combate, o Mestre recebe os tipos sorteados para a próxima luta (sem as espécies das últimas) e o que não repetir
M.acrescentarAoContexto((mesa, fichas, recentes) => {
  const c = mesa?.combate;
  if (c && c !== "null") return "";
  if (process.env.MESTRE_VARIEDADE === "0") return require("./icones-biblioteca").dicaDeTipos(mesa?.tema);
  const npcs = Object.keys(json(mesa?.mundo)?.npcs || {}), grupo = (fichas || []).filter(Boolean);
  const narr = (recentes || []).filter((r) => r.tipo === "narr");
  return ENC.blocoDeInimigos({ tema: T.temaPorId(mesa?.tema).id, nivel: nivelDoGrupo(grupo), cena: mesa?.cena, regiao: ENC.regiaoDaCena(mesa?.cena) || MUN.regiaoDaMesa(mesa), lutas: lutasDaMesa(mesa), semente: mesa?.codigo })
    + (narr.length ? ENC.blocoAntiRepeticao({ recentes: narr, nomes: [...grupo.map((f) => f.nome), ...npcs, mesa?.cena || ""], semente: mesa?.codigo, total: Number(mesa?._narracoesNoAto) || 0 }) : "");
});
// Fora do combate: onde o grupo está no mapa do mundo e para onde dá para ir (mapa-mundo.js)
M.acrescentarAoContexto((mesa, fichas) => (mesa?.combate && mesa.combate !== "null" ? "" : MUN.bloco(mesa, nivelDoGrupo((fichas || []).filter(Boolean)))));
// Dentro de uma masmorra: a sala atual, as saídas e o que há nelas (masmorra.js)
M.acrescentarAoContexto((mesa) => { if (mesa?.combate && mesa.combate !== "null") return ""; try { return MAS.bloco(mesa); } catch (e) { console.error("[masmorra]", e.message); return ""; } });
// Onde o grupo está, em toda resposta: é o que faz o 3D da TV e do app seguir a narração (cena3d.js)
M.acrescentarAoContexto((mesa) => { if (mesa?.combate && mesa.combate !== "null") return ""; try { return C3.bloco(mesa, { temSalas: !!MAS.lugarDe(mesa), sala: MAS.salaAtual(mesa) }); } catch (e) { console.error("[cena 3d]", e.message); return ""; } });
const nivelDoGrupo = (fichas) => Math.max(1, Math.round(fichas.reduce((s, f) => s + (Number(f?.nivel) || 1), 0) / Math.max(1, fichas.length)));
/** Lutas da mesa ([{ n, tipos }], da mais antiga para a mais nova). Mesa de antes desta memória: as criaturas do bestiário dela. */
function lutasDaMesa(mesa) {
  const l = json(mesa?.lutas);
  if (Array.isArray(l)) return l;
  const vistas = Object.values(json(mesa?.bestiario) || {}).filter((e) => e?.nome).slice(-6).map((e) => String(e.nome));
  return vistas.length ? [{ n: 0, tipos: vistas }] : [];
}
/** Guarda as espécies da luta (as últimas 12). Reforços entram na mesma luta. */
function anotarLuta(codigo, inimigos, { reforco = false } = {}) {
  const m = db.prepare("SELECT lutas, bestiario FROM mesas WHERE codigo = ?").get(codigo);
  if (!m) return;
  const l = lutasDaMesa(m), tipos = [...new Set((inimigos || []).map((i) => texto(IC.tipoDoInimigo(i), 40).toLowerCase()).filter(Boolean))];
  if (reforco && l.length) l[l.length - 1].tipos = [...new Set([...l[l.length - 1].tipos, ...tipos])].slice(0, 12);
  else l.push({ n: (Number(l[l.length - 1]?.n) || 0) + 1, tipos: tipos.slice(0, 12) });
  salvarMesa(codigo, { lutas: l.slice(-12) });
  if (!reforco) VG.anotarLuta(codigo, tipos);
}
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS mesas (
    codigo TEXT PRIMARY KEY,
    dono TEXT NOT NULL,
    fase TEXT DEFAULT 'lobby',
    tom TEXT DEFAULT 'epico',
    vetos TEXT DEFAULT '',
    qualidade TEXT DEFAULT 'rapido',
    cdVisivel INTEGER DEFAULT 1,
    cena TEXT DEFAULT '',
    resumo TEXT DEFAULT '',
    combate TEXT,
    rolagem TEXT,
    processando TEXT,
    inicio INTEGER,
    criadaEm INTEGER DEFAULT (strftime('%s','now')*1000)
  );
  CREATE TABLE IF NOT EXISTS membros (
    codigo TEXT NOT NULL,
    uid TEXT NOT NULL,
    nome TEXT NOT NULL,
    PRIMARY KEY (codigo, uid)
  );
  CREATE TABLE IF NOT EXISTS fichas (
    codigo TEXT NOT NULL,
    uid TEXT NOT NULL,
    dados TEXT NOT NULL,
    PRIMARY KEY (codigo, uid)
  );
  CREATE TABLE IF NOT EXISTS log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL,
    t INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    texto TEXT NOT NULL,
    autor TEXT,
    nome TEXT,
    res TEXT,
    ok INTEGER
  );
`);

// ── Migrations (idempotentes) ──
try { db.exec("ALTER TABLE membros ADD COLUMN ultimaAtividade INTEGER DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN ultimaNarrativa INTEGER DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN fundo TEXT DEFAULT ''"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN lutas TEXT"); } catch (e) {}   // espécies das últimas lutas (encontros.js)
const VG = MUN.instalar({ db, salvarMesa });                                                // o grupo no mapa do mundo (coluna viagem)
const MSM = MAS.instalar({ db, salvarMesa });                                               // salas e corredores do lugar fechado (coluna masmorra)
const CEN = C3.instalar({ db, salvarMesa });                                                // em que tipo de lugar o grupo está (coluna cena3d)
try { db.exec("CREATE TABLE IF NOT EXISTS reacoes (codigo TEXT NOT NULL, logId INTEGER NOT NULL, uid TEXT NOT NULL, tipo TEXT NOT NULL, PRIMARY KEY (codigo, logId, uid))"); } catch (e) {}
try { db.exec("CREATE TABLE IF NOT EXISTS sessoes (codigo TEXT NOT NULL, uid TEXT NOT NULL, resumo TEXT DEFAULT '', criadaEm INTEGER DEFAULT (strftime('%s','now')*1000), PRIMARY KEY (codigo, uid))"); } catch (e) {}
try { db.exec("CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, senha TEXT NOT NULL, criadoEm INTEGER NOT NULL)"); } catch (e) {}
try { db.exec("CREATE TABLE IF NOT EXISTS tokens (token TEXT PRIMARY KEY, userId TEXT NOT NULL, criadoEm INTEGER NOT NULL)"); } catch (e) {}
try { db.exec("ALTER TABLE tokens ADD COLUMN expiraEm INTEGER DEFAULT 0"); } catch (e) {}
try { db.exec("CREATE TABLE IF NOT EXISTS aparelhos (deviceUid TEXT PRIMARY KEY, userId TEXT NOT NULL, vinculadoEm INTEGER NOT NULL)"); } catch (e) {}
try { db.exec("CREATE INDEX IF NOT EXISTS idx_log_codigo ON log (codigo, id)"); } catch (e) {}
// Temas e arco da história. Mesas antigas ficam com tema clássico e duração curta.
try { db.exec("ALTER TABLE mesas ADD COLUMN tema TEXT DEFAULT 'classico'"); } catch (e) {}
// valores de cada dado de uma rolagem (JSON), para o app animar o d20 e os dados de dano
try { db.exec("ALTER TABLE log ADD COLUMN dados TEXT"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN duracao TEXT DEFAULT 'curta'"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN desejos TEXT DEFAULT ''"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN arco TEXT"); } catch (e) {}                          // arco inteiro (privado), JSON
try { db.exec("ALTER TABLE mesas ADD COLUMN arcoAjustes TEXT DEFAULT '[]'"); } catch (e) {}       // últimos 6 ajustes do Mestre, JSON
try { db.exec("ALTER TABLE mesas ADD COLUMN ato INTEGER DEFAULT 1"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN arcoConcluido INTEGER DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN atoInicio INTEGER DEFAULT 0"); } catch (e) {}          // id do diário em que o ato atual começou
// Dia na história e elementos visíveis da cena. Mesas antigas começam no dia 1.
try { db.exec("ALTER TABLE mesas ADD COLUMN dia INTEGER DEFAULT 1"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN diaNarr INTEGER DEFAULT 0"); } catch (e) {}            // narração em que o último dia começou
try { db.exec("ALTER TABLE mesas ADD COLUMN saque TEXT"); } catch (e) {}                         // opções de saque por jogador, JSON
try { db.exec("ALTER TABLE mesas ADD COLUMN bestiario TEXT"); } catch (e) {}                     // criaturas encontradas, JSON
// A IA joga pelo ausente no combate (Ajustes; só o dono muda): ligada, 30 min. Mesas antigas ficam com o padrão.
try { db.exec("ALTER TABLE mesas ADD COLUMN iaAusente INTEGER DEFAULT 1"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN iaAusenteMin INTEGER DEFAULT 30"); } catch (e) {}
try { db.exec("ALTER TABLE mesas ADD COLUMN dadosReais INTEGER DEFAULT 1"); } catch (e) {}   // leva 25: o dono permite rolar dados reais
try { db.exec("ALTER TABLE mesas ADD COLUMN testesMorte INTEGER DEFAULT 1"); } catch (e) {}   // leva 28: testes contra a morte do caído
try { db.exec("ALTER TABLE mesas ADD COLUMN fogoAmigo INTEGER DEFAULT 1"); } catch (e) {}    // combate tático: a magia de área pega aliados
try { db.exec("ALTER TABLE mesas ADD COLUMN excluidaEm INTEGER"); } catch (e) {}              // o dono excluiu a mesa (os dados ficam guardados)
try { db.exec("ALTER TABLE mesas ADD COLUMN epilogo TEXT"); } catch (e) {}                       // epílogo depois do fim, JSON
try { db.exec("ALTER TABLE mesas ADD COLUMN trocas TEXT"); } catch (e) {}                        // propostas de troca de arma entre jogadores, JSON
try { db.exec("ALTER TABLE mesas ADD COLUMN aventura TEXT DEFAULT ''"); } catch (e) {}             // id da aventura escolhida ("" = o Mestre sorteia)
try { db.exec("ALTER TABLE mesas ADD COLUMN idioma TEXT DEFAULT 'pt'"); } catch (e) {}              // idioma em que o Mestre narra: pt | en
try { db.exec("ALTER TABLE mesas ADD COLUMN elementos TEXT DEFAULT '[]'"); } catch (e) {}          // JSON, privado
// Última ficha criada pelo Mestre para cada conta: o inventário e as magias iniciais só podem vir daqui
try { db.exec("CREATE TABLE IF NOT EXISTS criacoes (uid TEXT PRIMARY KEY, dados TEXT NOT NULL, criadoEm INTEGER NOT NULL)"); } catch (e) {}

// ── Helpers ──
function uid() { return crypto.randomUUID().slice(0, 8); }
function json(s) { if (!s) return null; if (typeof s === "object") return s; try { return JSON.parse(s); } catch { return null; } }
function agora() { return Date.now(); }

function texto(v, max) {
  let s = String(v ?? "").trim();
  s = s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f￾￿]/g, "");
  s = s.replace(/(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/g, "");
  if (s.length > max) {
    s = s.substring(0, max);
    const last = s.charCodeAt(max - 1);
    if (last >= 0xD800 && last <= 0xDBFF) s = s.substring(0, max - 1);
  }
  return s;
}

function codigoValido(v) {
  const c = texto(v, 8).toUpperCase();
  return /^[A-Z0-9]{5}$/.test(c) ? c : null;
}

// a mensagem vai em inglês para o aparelho em inglês (o texto do código continua em português)
function erro(res, status, msg) { return res.status(status).json({ error: EN.noIdioma(msg, res.req) }); }

// ── Senhas (scrypt) e tokens ──
function hashSenha(senha) {
  const sal = crypto.randomBytes(16).toString("hex");
  const h = crypto.scryptSync(String(senha), sal, 32).toString("hex");
  return `scrypt$${sal}$${h}`;
}
function conferirSenha(guardada, senha) {
  if (!guardada || !senha) return false;
  if (guardada.startsWith("scrypt$")) {
    const [, sal, h] = guardada.split("$");
    const calc = crypto.scryptSync(String(senha), sal, 32);
    const esp = Buffer.from(h, "hex");
    return esp.length === calc.length && crypto.timingSafeEqual(esp, calc);
  }
  // senha antiga em texto puro: compara em tempo constante; o login regrava como hash
  const a = Buffer.from(String(guardada)), b = Buffer.from(String(senha));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function emitirToken(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO tokens (token, userId, criadoEm, expiraEm) VALUES (?, ?, ?, ?)").run(token, userId, agora(), agora() + TOKEN_VALIDADE_MS);
  return token;
}
function usuarioDoToken(req) {
  const auth = String(req.headers["authorization"] || "");
  if (!auth.startsWith("Bearer ")) return null;
  const row = db.prepare("SELECT userId, criadoEm, expiraEm FROM tokens WHERE token = ?").get(auth.slice(7));
  if (!row) return null;
  const expira = row.expiraEm || row.criadoEm + TOKEN_VALIDADE_MS;
  if (expira < agora()) { db.prepare("DELETE FROM tokens WHERE token = ?").run(auth.slice(7)); return null; }
  return row.userId;
}

/**
 * Migração única: mesas e fichas criadas com o id do aparelho (antes do login) passam para a conta.
 * Só acontece se o aparelho ainda não foi vinculado a nenhuma conta. Depois disso o id do aparelho é ignorado.
 */
const _aparelhosVistos = new Set();
function vincularAparelho(userId, deviceUid) {
  const d = texto(deviceUid, 36);
  if (!d || d === userId || _aparelhosVistos.has(d)) return;
  _aparelhosVistos.add(d);
  if (db.prepare("SELECT 1 FROM aparelhos WHERE deviceUid = ?").get(d)) return;
  if (db.prepare("SELECT 1 FROM usuarios WHERE id = ?").get(d)) return; // é id de outra conta, não de aparelho
  db.transaction(() => {
    db.prepare("INSERT INTO aparelhos (deviceUid, userId, vinculadoEm) VALUES (?, ?, ?)").run(d, userId, agora());
    for (const m of db.prepare("SELECT codigo, nome, ultimaAtividade FROM membros WHERE uid = ?").all(d)) {
      db.prepare("INSERT OR IGNORE INTO membros (codigo, uid, nome, ultimaAtividade) VALUES (?, ?, ?, ?)").run(m.codigo, userId, m.nome, m.ultimaAtividade || 0);
    }
    db.prepare("DELETE FROM membros WHERE uid = ?").run(d);
    for (const f of db.prepare("SELECT codigo, dados FROM fichas WHERE uid = ?").all(d)) {
      const dados = json(f.dados) || {};
      dados.uid = userId;
      db.prepare("INSERT OR IGNORE INTO fichas (codigo, uid, dados) VALUES (?, ?, ?)").run(f.codigo, userId, JSON.stringify(dados));
    }
    db.prepare("DELETE FROM fichas WHERE uid = ?").run(d);
    db.prepare("UPDATE mesas SET dono = ? WHERE dono = ?").run(userId, d);
    db.prepare("UPDATE log SET autor = ? WHERE autor = ?").run(userId, d);
    db.prepare("UPDATE OR IGNORE reacoes SET uid = ? WHERE uid = ?").run(userId, d);
    for (const m of db.prepare("SELECT codigo, combate, rolagem, processando FROM mesas WHERE combate LIKE ? OR rolagem LIKE ? OR processando LIKE ?").all(`%${d}%`, `%${d}%`, `%${d}%`)) {
      const troca = (s) => (s ? s.split(`"${d}"`).join(`"${userId}"`) : s);
      db.prepare("UPDATE mesas SET combate = ?, rolagem = ?, processando = ? WHERE codigo = ?").run(troca(m.combate), troca(m.rolagem), troca(m.processando), m.codigo);
    }
  })();
  console.log(`[migração] aparelho ${d} vinculado à conta ${userId}`);
}

/** Toda rota do jogo: exige login. req.uid = id da conta. */
function authMw(req, res, next) {
  const userId = usuarioDoToken(req);
  if (!userId) return erro(res, 401, "Faça login novamente.");
  req.uid = userId;
  const aparelho = req.headers["x-user-id"];
  if (aparelho) vincularAparelho(userId, aparelho);
  const cod = codigoValido(req.body?.codigo || req.params?.codigo);
  if (cod) db.prepare("UPDATE membros SET ultimaAtividade = ? WHERE codigo = ? AND uid = ?").run(agora(), cod, userId);
  next();
}

/** A mesa existe e não foi excluída pelo dono. */
function mesaAtiva(codigo) {
  const m = db.prepare("SELECT excluidaEm FROM mesas WHERE codigo = ?").get(codigo);
  return !!m && !m.excluidaEm;
}
function ehMembro(codigo, uid) {
  return !!db.prepare("SELECT 1 FROM membros WHERE codigo = ? AND uid = ?").get(codigo, uid);
}
/** Lê o código da mesa (corpo ou URL) e confere se quem chama é membro. Devolve o código ou null (resposta já enviada). */
function mesaDoMembro(req, res) {
  const codigo = codigoValido(req.params?.codigo || req.body?.codigo);
  if (!codigo) { erro(res, 400, "Código inválido."); return null; }
  if (!mesaAtiva(codigo)) { erro(res, 404, "Mesa não encontrada."); return null; }
  if (!ehMembro(codigo, req.uid)) { erro(res, 403, "Você não é membro desta mesa."); return null; }
  return codigo;
}

// Limite de pedidos à IA por conta (protege os créditos)
const _usoIA = new Map(); // uid -> [instantes]
function limiteIA(req, res, next) {
  // Créditos: com a cobrança ligada, uma mesa cujo líder ficou sem créditos para aqui (402), antes de travar a mesa
  const semCreditos = CR.bloqueioDoPedido(req, req.path === "/api/gerar-imagem" ? "imagem" : "texto");
  if (semCreditos) return res.status(402).json({ error: semCreditos, semCreditos: true });
  const t = agora();
  const lista = (_usoIA.get(req.uid) || []).filter((x) => t - x < LIMITE_IA.janelaMs);
  if (lista.length >= LIMITE_IA.max) return erro(res, 429, "Muitos pedidos ao Mestre. Espere alguns minutos.");
  lista.push(t);
  _usoIA.set(req.uid, lista);
  next();
}
setInterval(() => { const t = agora(); for (const [k, v] of _usoIA) if (!v.some((x) => t - x < LIMITE_IA.janelaMs)) _usoIA.delete(k); }, 60_000).unref();

// Quem está digitando: Map<codigo, Map<uid, {nome, ate}>>
const digitando = new Map();
function atualizarDigitando(codigo, uid, nome, ativo) {
  if (!digitando.has(codigo)) digitando.set(codigo, new Map());
  const m = digitando.get(codigo);
  if (ativo) m.set(uid, { nome, ate: agora() + TYPING_TTL_MS });
  else { m.delete(uid); if (!m.size) digitando.delete(codigo); }
}
function limparDigitando(codigo) {
  if (!digitando.has(codigo)) return;
  const m = digitando.get(codigo);
  const t = agora();
  for (const [u, v] of m) if (v.ate < t) m.delete(u);
  if (!m.size) digitando.delete(codigo);
}

// Carrega mesa + fichas + log recente (null se a mesa não existe ou se uid não é membro)
function carregar(codigo, uid, { sistema = false } = {}) {
  const m = db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
  if (!m || (!sistema && !ehMembro(codigo, uid))) return null;   // sistema: o servidor age sozinho (os inimigos, leva 27)
  m.combate = json(m.combate);
  // combate começado antes da música por ambiente: o lugar sai do mapa (só na memória)
  if (m.combate && typeof m.combate === "object" && !m.combate.ambiente) m.combate.ambiente = AMB.ambienteDoCombate(m.combate.mapa);
  m.rolagem = json(m.rolagem);
  m.processando = json(m.processando);
  m.arco = json(m.arco);
  m.arcoAjustes = json(m.arcoAjustes) || [];
  m.elementos = json(m.elementos) || [];
  m.dia = Math.max(1, Number(m.dia) || 1);
  m.tema = T.temaPorId(m.tema).id;
  m.duracao = T.duracaoValida(m.duracao);
  m._narracoesNoAto = db.prepare("SELECT COUNT(*) c FROM log WHERE codigo = ? AND tipo = 'narr' AND id > ?").get(codigo, m.atoInicio || 0).c;
  m.membros = Object.fromEntries(db.prepare("SELECT uid, nome FROM membros WHERE codigo = ?").all(codigo).map((r) => [r.uid, r.nome]));
  const fichas = {};
  for (const f of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) fichas[f.uid] = R.normalizarFicha(json(f.dados), f.uid);
  // os avisos de créditos são para os jogadores: o Mestre não os lê
  const semAviso = `codigo = ? AND (dados IS NULL OR dados NOT LIKE '%"avisoCreditos"%')`;
  const recentes = process.env.MESTRE_VARIEDADE === "0"
    ? db.prepare(`SELECT * FROM log WHERE ${semAviso} ORDER BY id DESC LIMIT 14`).all(codigo).reverse()
    // as narrações e ações têm lugar garantido: antes, as rolagens de uma luta tiravam da vista o que o próprio Mestre disse
    : ENC.historico([...db.prepare(`SELECT * FROM log WHERE ${semAviso} AND tipo IN ('narr', 'acao') ORDER BY id DESC LIMIT 40`).all(codigo),
      ...db.prepare(`SELECT * FROM log WHERE ${semAviso} AND tipo NOT IN ('narr', 'acao') ORDER BY id DESC LIMIT 10`).all(codigo)].sort((a, b) => a.id - b.id));
  return { codigo, uid, mesa: m, fichas, recentes };
}

const COLUNAS_MESA = new Set(["fase", "tom", "vetos", "qualidade", "cdVisivel", "cena", "resumo", "combate", "rolagem", "processando", "inicio", "ultimaNarrativa", "fundo",
  "tema", "duracao", "desejos", "arco", "arcoAjustes", "ato", "arcoConcluido", "atoInicio", "dia", "diaNarr", "elementos", "idioma", "aventura", "saque", "bestiario", "epilogo", "mundo", "votacaoGrupo", "trocas", "iaAusente", "iaAusenteMin", "dadosReais", "veterano", "fogoAmigo", "mercado", "testesMorte", "lutas", "viagem", "masmorra", "cena3d"]);
function salvarMesa(codigo, campos) {
  const c = campos.combate;
  const gravaCombate = "combate" in campos;
  const antes = gravaCombate ? json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate) : null;
  // A imagem do mapa chega em segundo plano: quem grava um combate lido antes dela não pode apagá-la
  if (c && typeof c === "object" && c.id && c.mapa && !c.mapa.imagem) {
    if (antes?.id === c.id && antes.mapa?.imagem) c.mapa.imagem = antes.mapa.imagem;
  }
  // ícone de cada inimigo: o que já existe entra agora; o que falta é pedido em segundo plano
  if (c && typeof c === "object" && Array.isArray(c.inimigos)) {
    const temaId = campos.tema || db.prepare("SELECT tema FROM mesas WHERE codigo = ?").get(codigo)?.tema;
    try { ICONES.completar(c, T.temaPorId(temaId), codigo); } catch (e) { console.error(`[icones] ${e.message}`); }
  }
  const pares = Object.entries(campos).filter(([k]) => COLUNAS_MESA.has(k));
  if (!pares.length) return;
  const sets = pares.map(([k]) => `${k} = ?`).join(", ");
  const vals = pares.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
  db.prepare(`UPDATE mesas SET ${sets} WHERE codigo = ?`).run(...vals, codigo);
  // a vez passou para um jogador: aviso "Sua vez" por push (não espera a resposta do Google)
  if (gravaCombate && PUSH) { try { PUSH.aoGravarCombate(codigo, antes, json(c)); } catch (e) { console.log(`[push] ${e.message}`); } }
  // um quadro do combate para o vídeo do fim da luta (só com mapa)
  if (gravaCombate && VC && c) { try { VC.aoGravarCombate(codigo, json(c)); } catch (e) { console.error(`[video] ${e.message}`); } }
  // o placar dos prêmios: o que mudou nos inimigos vai para quem estava na vez
  if (gravaCombate && PR && c) PR.aoGravarCombate(codigo, antes, json(c));
}
function salvarFicha(codigo, f) {
  const pvAntes = PR ? PR.pvAntes(codigo, f.uid) : undefined;      // em combate: a vida de antes, para o placar dos prêmios
  db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify(f), codigo, f.uid);
  if (PR) PR.aoSalvarFicha(codigo, pvAntes, f);
  try { CQ?.aoSalvarFicha(codigo, f); } catch (e) { console.error("[conquistas]", e.message); }    // nível e ouro
}

/** Grava entradas no diário e devolve os ids criados. */
function registrar(codigo, ...entradas) {
  const stmt = db.prepare("INSERT INTO log (codigo, t, tipo, texto, autor, nome, res, ok, dados) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  const t = agora();
  const ids = [];
  let narrou = false;
  for (const [i, e] of entradas.entries()) {
    const dados = e.dados && typeof e.dados === "object" ? JSON.stringify(e.dados) : null;
    const info = stmt.run(codigo, t + i, e.tipo, e.texto, e.autor || null, e.nome || null, e.res || null, e.ok != null ? (e.ok ? 1 : 0) : null, dados);
    ids.push(Number(info.lastInsertRowid));
    if (e.tipo === "narr") narrou = true;
  }
  if (narrou) salvarMesa(codigo, { ultimaNarrativa: ids[ids.length - 1] });
  broadcast(codigo, narrou ? "narrativa" : "nova", {});
  return ids;
}

function broadcast(codigo, evento, dados) {
  const msg = JSON.stringify({ evento, dados });
  for (const ws of wss.clients) {
    if (ws.mesa === codigo && ws.readyState === 1) { try { ws.send(msg); } catch {} }
  }
}

/** Trava "o Mestre está narrando": só um pedido à IA por mesa de cada vez. Devolve mensagem de erro ou null. */
function travar(codigo, uid, nome) {
  const m = db.prepare("SELECT processando FROM mesas WHERE codigo = ?").get(codigo);
  const p = json(m?.processando);
  if (p && agora() - p.desde < TRAVA_MS) return p.por === uid ? "Sua ação já está sendo processada." : p.nome ? `O Mestre está narrando a ação de ${p.nome}. Espere um pouco.` : "O Mestre está narrando. Espere um pouco.";
  salvarMesa(codigo, { processando: { por: uid, nome, desde: agora() } });
  broadcast(codigo, "atualizar", {});
  return null;
}
function destravar(codigo) { salvarMesa(codigo, { processando: null }); NV?.fecharPonto(codigo); broadcast(codigo, "atualizar", {}); }

/** Ganchos das novidades (saque, bestiário, pontos de salvamento); preenchido depois das rotas. */
let NV = null;
/** Conquistas da conta (leva 26); preenchido depois das rotas. */
let CQ = null;
/** Mercado dos jogadores (leva 27); preenchido depois das rotas. */
let MK = null;
let NT = null;   // presente de Natal (natal.js): 24 e 25/12, um por conta por dia
// Melhorias só de servidor (memória, clima, elementos, condições, fundos, uso): ligadas mais abaixo
let MH = null;
// Votação do grupo e projeção da mesa (TV): ligadas mais abaixo
let VT = null, PJ = null, PUSH = null;
// Créditos da mesa (só o líder gasta): ligados mais abaixo
let CRA = null;
let VC = null;   // vídeo do combate (video-combate.js)
let PR = null;   // prêmios da batalha: títulos e o cartão do fim da luta (premios.js)
let VET = null;  // Mestre veterano: sucesso com custo, relógios, reação e moral, verbetes, segredos (veterano.js)
// Ritmo da mesa (empurrão quando a história empaca e evento de mesa parada): ligado mais abaixo
let RT = null;
/** XP por ação narrada. Padrão 5; XP_POR_ACAO no .env deixa a subida de nível mais lenta (recomendado: 2). */
function xpPorAcao() {
  const v = process.env.XP_POR_ACAO;
  const n = Math.round(Number(v));
  return v === undefined || v === "" || !Number.isFinite(n) ? 5 : Math.max(0, Math.min(50, n));
}

const msgErro = (e) => (e instanceof M.ErroMestre ? e.message : "O Mestre não respondeu. Tente de novo.");

// ── Express ──
const app = express();
app.set("trust proxy", 1);
if (!BASE_URL_FIXA) {
  // Sem PUBLIC_BASE_URL, usa o host pelo qual o servidor foi acessado (exceto localhost)
  app.use((req, res, next) => {
    const host = String(req.headers["x-forwarded-host"] || req.headers["host"] || "");
    if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) && !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(host)) SERVER_BASE_URL = `https://${host}`;
    next();
  });
}
app.use(cors());
app.use(express.json({ limit: "1mb" }));
// aparelho em inglês: os textos fixos de algumas telas (loja, crônica, créditos, lista de mesas) vão em inglês
app.use((req, res, next) => {
  if (EN.idiomaDoPedido(req) !== "en") return next();
  const enviar = res.json.bind(res);
  res.json = (corpo) => enviar(EN.respostaEmIngles(req.path, corpo));
  next();
});
// Contexto de cada pedido: diz a quem cobrar as chamadas à IA feitas por ele (créditos da mesa)
app.use(CR.contextoMw);

app.get(["/admin", "/admin/"], (req, res) => res.redirect(301, "/admin.html"));
app.use(express.static("public", {
  setHeaders(res, path) {
    // o APK do site e a versão dele (mesa-viva-latest.json, lido pelo aviso de versão nova do app): nunca em cache
    if (path.endsWith(".apk") || path.endsWith("mesa-viva-latest.json")) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
  },
}));
if (process.env.LOG_REQUESTS !== "0") app.use((req, res, next) => { console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`); next(); });

// ── Limite geral de requisições (por login ou IP, por rota) ──
const RATE_LIMIT = new Map();
const RATE_WIN = 60_000;
app.use((req, res, next) => {
  const quem = String(req.headers["authorization"] || "").slice(-16) || req.ip;
  const key = `${quem}:${req.method}:${req.path}`;
  const max = (req.method === "GET" ? 150 : 60) * (Number(process.env.RATE_MULTIPLICADOR) || 1); // o app consulta a mesa a cada 2 s
  const t = agora();
  const r = RATE_LIMIT.get(key);
  if (!r || t - r.win > RATE_WIN) RATE_LIMIT.set(key, { win: t, count: 1 });
  else if (r.count >= max) return erro(res, 429, "Muitas requisições. Aguarde um minuto.");
  else r.count++;
  next();
});
setInterval(() => { const t = agora(); for (const [k, v] of RATE_LIMIT) if (t - v.win > RATE_WIN) RATE_LIMIT.delete(k); }, 60_000).unref();

// ── Health ──
app.get("/api/ping", (_, res) => res.json({ status: "pong", server: "mesa-viva" }));

// ── API: Auth ──
function respostaLogin(req, res, user) {
  const aparelho = req.headers["x-user-id"];
  if (aparelho) vincularAparelho(user.id, aparelho);
  res.json({ token: emitirToken(user.id), usuario: { id: user.id, nome: user.nome, email: user.email } });
}

app.post("/api/auth/registrar", (req, res) => {
  const nome = texto(req.body?.nome, 30) || "Jogador";
  const email = texto(req.body?.email, 100).toLowerCase();
  const senha = String(req.body?.senha ?? "");
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return erro(res, 400, "Email inválido.");
  if (senha.length < 6) return erro(res, 400, "A senha precisa ter pelo menos 6 caracteres.");
  const id = uid();
  try {
    db.prepare("INSERT INTO usuarios (id, nome, email, senha, criadoEm) VALUES (?, ?, ?, ?, ?)").run(id, nome, email, hashSenha(senha), agora());
  } catch (e) {
    if (e.message?.includes("UNIQUE")) return erro(res, 409, "Email já cadastrado.");
    return erro(res, 500, "Erro ao registrar.");
  }
  respostaLogin(req, res, { id, nome, email });
});

app.post("/api/auth/login", (req, res) => {
  const email = texto(req.body?.email, 100).toLowerCase();
  const senha = String(req.body?.senha ?? "");
  if (!email || !senha) return erro(res, 400, "Email e senha obrigatórios.");
  const user = db.prepare("SELECT id, nome, email, senha FROM usuarios WHERE lower(email) = ?").get(email);
  if (!user || !conferirSenha(user.senha, senha)) return erro(res, 401, "Email ou senha incorretos.");
  if (!user.senha.startsWith("scrypt$")) db.prepare("UPDATE usuarios SET senha = ? WHERE id = ?").run(hashSenha(senha), user.id);
  respostaLogin(req, res, user);
});

app.post("/api/auth/sair", (req, res) => {
  const auth = String(req.headers["authorization"] || "");
  if (auth.startsWith("Bearer ")) db.prepare("DELETE FROM tokens WHERE token = ?").run(auth.slice(7));
  res.json({ ok: true });
});

app.get("/api/user/dados", authMw, (req, res) => {
  const user = db.prepare("SELECT id, nome, email, criadoEm FROM usuarios WHERE id = ?").get(req.uid);
  if (!user) return erro(res, 404, "Usuário não encontrado.");
  res.json(user);
});

app.get("/api/user/mesas", authMw, (req, res) => {
  const linhas = db.prepare(`
    SELECT me.codigo, me.fase, me.criadaEm, CASE WHEN me.dono = ? THEN 'dono' ELSE 'membro' END as papel, me.tema, me.arco
    FROM membros m JOIN mesas me ON m.codigo = me.codigo
    WHERE m.uid = ? AND me.excluidaEm IS NULL ORDER BY me.criadaEm DESC
  `).all(req.uid, req.uid);
  const mesas = linhas.map(({ arco, tema, ...m }) => {
    const t = T.temaPorId(tema);
    return { ...m, tema: t.id, temaNome: t.nome, temaIcone: t.icone, titulo: M.arcoPublico({ fase: m.fase, tema: t.id, arco })?.titulo || "" };
  });
  res.json({ mesas });
});

// ── API: Temas da história ──
app.get("/api/temas", authMw, (req, res) => {
  const lista = T.listaPublica();
  if (EN.idiomaDoPedido(req) === "en") { lista.temas = lista.temas.map(EN.temaEmIngles); lista.duracoes = lista.duracoes.map(EN.duracaoEmIngles); }
  res.json(lista);
});
// Biblioteca de aventuras: 4 por tema, no idioma do aparelho. { aventuras: { <tema>: [{ id, nome, resumo }] } }
app.get("/api/aventuras", authMw, (req, res) => res.json({ aventuras: AV.listaPublica(M.idiomaValido(req.get("x-idioma"))) }));

// ── API: Mesa (criar / entrar / sair) ──
function criarMesa(req, res) {
  const nome = texto(req.body?.nome, 30) || "Jogador";
  const tema = T.resolverTema(req.body?.tema);          // "surpresa" sorteia; inválido = clássico
  const aventura = AV.aventuraDoTema(req.body?.aventura, tema) || "";
  // a aventura de treino é sempre curta (Uma noite)
  const duracao = AV.ehTreino(aventura) ? "curta" : T.duracaoValida(req.body?.duracao);   // inválida = curta
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const codigo = Array.from({ length: 5 }, () => ALFABETO[crypto.randomInt(ALFABETO.length)]).join("");
    if (db.prepare("SELECT 1 FROM mesas WHERE codigo = ?").get(codigo)) continue;
    // A mesa nasce narrando no idioma do aparelho de quem a criou (cabeçalho X-Idioma); dá para trocar em Ajustes.
    // Aventura: só vale se for do tema da mesa (com tema "surpresa" o tema é sorteado, então quase nunca vale).
    db.prepare("INSERT INTO mesas (codigo, dono, criadaEm, tema, duracao, cena, idioma, aventura) VALUES (?, ?, ?, ?, ?, '', ?, ?)")
      .run(codigo, req.uid, agora(), tema, duracao, M.idiomaValido(req.get("x-idioma")), aventura);
    db.prepare("INSERT INTO membros (codigo, uid, nome, ultimaAtividade) VALUES (?, ?, ?, ?)").run(codigo, req.uid, nome, agora());
    return res.json({ codigo, uid: req.uid });
  }
  erro(res, 503, "Não consegui criar a mesa.");
}
/** Lugares numa mesa (o app só mostra a recusa que vem daqui). */
const MAX_JOGADORES = 10;
function entrarMesa(codigoBruto, req, res) {
  const codigo = codigoValido(codigoBruto);
  if (!codigo) return erro(res, 400, "Código inválido.");
  const nome = texto(req.body?.nome, 30) || "Jogador";
  if (!mesaAtiva(codigo)) return erro(res, 404, "Mesa não encontrada.");
  if (!ehMembro(codigo, req.uid)) {
    const total = db.prepare("SELECT COUNT(*) as c FROM membros WHERE codigo = ?").get(codigo).c;
    if (total >= MAX_JOGADORES) return erro(res, 409, `Mesa cheia (${MAX_JOGADORES} jogadores).`);
    db.prepare("INSERT INTO membros (codigo, uid, nome, ultimaAtividade) VALUES (?, ?, ?, ?)").run(codigo, req.uid, nome, agora());
  } else {
    db.prepare("UPDATE membros SET nome = ? WHERE codigo = ? AND uid = ?").run(nome, codigo, req.uid);
  }
  broadcast(codigo, "membro", { uid: req.uid, nome });
  res.json({ codigo, uid: req.uid });
}

app.post("/api/mesa/criar", authMw, criarMesa);
app.post("/api/criar-mesa", authMw, criarMesa);                                 // rota antiga
app.post("/api/mesa/entrar/:codigo", authMw, (req, res) => entrarMesa(req.params.codigo, req, res));
app.post("/api/entrar-mesa", authMw, (req, res) => entrarMesa(req.body?.codigo, req, res)); // rota antiga

app.post("/api/mesa/:codigo/sair", authMw, (req, res) => {
  const codigo = codigoValido(req.params.codigo);
  if (!codigo) return erro(res, 400, "Código inválido.");
  db.prepare("DELETE FROM membros WHERE codigo = ? AND uid = ?").run(codigo, req.uid);
  broadcast(codigo, "saiu", { uid: req.uid });
  res.json({ ok: true });
});

/**
 * Excluir a mesa (só o dono): some da lista de todos, ninguém mais entra e a IA para de agir nela.
 * Exclusão suave: a linha da mesa, as fichas e o diário ficam no banco (dá para recuperar à mão);
 * saem os membros, as telas de projeção pareadas e o que estava em andamento (combate, rolagem, trava).
 */
app.post("/api/mesa/:codigo/excluir", authMw, (req, res) => {
  const codigo = codigoValido(req.params.codigo);
  if (!codigo) return erro(res, 400, "Código inválido.");
  const mesa = db.prepare("SELECT dono, excluidaEm FROM mesas WHERE codigo = ?").get(codigo);
  if (!mesa || mesa.excluidaEm) return erro(res, 404, "Mesa não encontrada.");
  if (mesa.dono !== req.uid) return erro(res, 403, "Só o dono da mesa pode excluí-la.");
  db.transaction(() => {
    db.prepare("UPDATE mesas SET excluidaEm = ?, fase = 'excluida', combate = NULL, rolagem = NULL, processando = NULL WHERE codigo = ?").run(agora(), codigo);
    db.prepare("DELETE FROM membros WHERE codigo = ?").run(codigo);
    try { db.prepare("DELETE FROM projecoes WHERE codigo = ?").run(codigo); } catch (e) {}   // tabela da projeção (pode não existir nos testes)
  })();
  broadcast(codigo, "excluida", {});
  console.log(`[mesa] ${codigo} excluída pelo dono`);
  res.json({ ok: true });
});

// ── API: Google OAuth (PKCE com Web Application) ──
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "SUA_GOOGLE_CLIENT_ID";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "SUA_GOOGLE_CLIENT_SECRET";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || "https://download.proflow.online/auth/google/callback";
const _pkceStates = {}; // state -> { codeVerifier, criadoEm } | { token, usuario, criadoEm }
setInterval(() => { const t = agora(); for (const k in _pkceStates) if (t - _pkceStates[k].criadoEm > 15 * 60_000) delete _pkceStates[k]; }, 60_000).unref();
const escaparHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

app.post("/api/auth/google/iniciar", async (req, res) => {
  try {
    const state = crypto.randomBytes(12).toString("base64url");
    const codeVerifier = crypto.randomBytes(32).toString("base64url");
    const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
    _pkceStates[state] = { codeVerifier, criadoEm: agora() };
    const params = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, response_type: "code", redirect_uri: GOOGLE_REDIRECT_URI,
      scope: "openid email profile", state, code_challenge: codeChallenge, code_challenge_method: "S256", access_type: "offline",
    });
    res.json({ auth_url: "https://accounts.google.com/o/oauth2/v2/auth?" + params, state });
  } catch (e) {
    erro(res, 502, "Erro ao iniciar o login com Google.");
  }
});

app.get("/auth/google/callback", async (req, res) => {
  const { code, state } = req.query;
  if (!code || !state) return res.type("html").send("<h2>Faltam parâmetros (code, state).</h2>");
  const dados = _pkceStates[state];
  if (!dados || !dados.codeVerifier) return res.type("html").send("<h2>Login expirado. Volte ao app e tente de novo.</h2>");
  delete _pkceStates[state];
  try {
    const tr = await (await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, code, code_verifier: dados.codeVerifier, redirect_uri: GOOGLE_REDIRECT_URI, grant_type: "authorization_code" }),
    })).json();
    if (tr.error) return res.type("html").send("<h2>Erro do Google: " + escaparHtml(tr.error_description || tr.error) + "</h2>");
    const userR = await (await fetch("https://www.googleapis.com/oauth2/v2/userinfo", { headers: { Authorization: "Bearer " + tr.access_token } })).json();
    if (userR.error || !userR.email) return res.type("html").send("<h2>Erro ao obter os dados da conta Google.</h2>");
    const email = String(userR.email).toLowerCase();
    const nome = texto(userR.name || userR.given_name || "Jogador", 30);
    let user = db.prepare("SELECT id, nome, email FROM usuarios WHERE lower(email) = ?").get(email);
    if (!user) {
      const id = uid();
      db.prepare("INSERT INTO usuarios (id, nome, email, senha, criadoEm) VALUES (?, ?, ?, '', ?)").run(id, nome, email, agora());
      user = { id, nome, email };
    }
    _pkceStates[state] = { token: emitirToken(user.id), usuario: user, criadoEm: agora() };
    res.type("html").send(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Login OK</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#0a0a1a;color:#e0e0e0;text-align:center}.card{background:#1a1a3a;border-radius:16px;padding:40px 32px;max-width:400px}.ok{font-size:48px}</style></head><body><div class="card"><div class="ok">✓</div><h2>Login com Google concluído</h2><p>Pode voltar para o app: ele entra sozinho em alguns segundos.</p></div></body></html>`);
  } catch (e) {
    console.error("[google]", e);
    res.type("html").send("<h2>Erro interno no login com Google. Tente de novo.</h2>");
  }
});

app.post("/api/auth/google/verificar", (req, res) => {
  const state = texto(req.body?.state, 40);
  if (!state) return erro(res, 400, "state obrigatório.");
  const dados = _pkceStates[state];
  if (!dados || !dados.token) return res.json({ status: "pending" });
  delete _pkceStates[state];
  const aparelho = req.headers["x-user-id"];
  if (aparelho) vincularAparelho(dados.usuario.id, aparelho);
  res.json({ status: "done", token: dados.token, usuario: dados.usuario });
});

// ── API: configuração da mesa ──
app.post("/api/configurar-mesa", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const d = req.body || {};
  const campos = {};
  if (["epico", "humor", "sombrio"].includes(d.tom)) campos.tom = d.tom;
  if (typeof d.vetos === "string") campos.vetos = texto(d.vetos, 300);
  if (["rapido", "caprichado"].includes(d.qualidade)) campos.qualidade = d.qualidade;
  if (typeof d.cdVisivel === "boolean") campos.cdVisivel = d.cdVisivel ? 1 : 0;
  if (typeof d.desejos === "string") campos.desejos = texto(d.desejos, 300);   // "Rumo da história": vale em qualquer fase
  if (M.IDIOMAS.includes(d.idioma)) campos.idioma = d.idioma;                   // idioma da narração: vale em qualquer fase
  // A IA joga pelo ausente: só o dono liga, desliga e muda o tempo. Mandar o valor que já está não é troca.
  if (typeof d.iaAusente === "boolean" || d.iaAusenteMin !== undefined) {
    const linha = db.prepare("SELECT dono, iaAusente, iaAusenteMin FROM mesas WHERE codigo = ?").get(codigo);
    const ia = AU.configDaMesa(linha);
    const min = d.iaAusenteMin === undefined ? ia.minutos : AU.minutosValidos(d.iaAusenteMin);
    if (!min) return erro(res, 400, "Tempo inválido.");
    const ativo = typeof d.iaAusente === "boolean" ? d.iaAusente : ia.ativo;
    if (ativo !== ia.ativo || min !== ia.minutos) {
      if (linha.dono !== req.uid) return erro(res, 403, "Só o dono da mesa muda a jogada da IA.");
      campos.iaAusente = ativo ? 1 : 0;
      campos.iaAusenteMin = min;
    }
  }
  // Dados reais (leva 25): só o dono liga e desliga. Mandar o valor que já está não é troca.
  if (typeof d.dadosReais === "boolean") {
    const linha = db.prepare("SELECT dono, dadosReais FROM mesas WHERE codigo = ?").get(codigo);
    if (d.dadosReais !== (linha.dadosReais !== 0)) {
      if (linha.dono !== req.uid) return erro(res, 403, "Só o dono da mesa muda os dados reais.");
      campos.dadosReais = d.dadosReais ? 1 : 0;
    }
  }
  // Fogo amigo (combate tático): só o dono liga e desliga. Mandar o valor que já está não é troca.
  if (typeof d.fogoAmigo === "boolean") {
    const linha = db.prepare("SELECT dono, fogoAmigo FROM mesas WHERE codigo = ?").get(codigo);
    if (d.fogoAmigo !== (linha.fogoAmigo !== 0)) {
      if (linha.dono !== req.uid) return erro(res, 403, "Só o dono da mesa muda o fogo amigo.");
      campos.fogoAmigo = d.fogoAmigo ? 1 : 0;
    }
  }
  // Testes contra a morte (leva 28): só o dono liga e desliga.
  if (typeof d.testesMorte === "boolean") {
    const linha = db.prepare("SELECT dono, testesMorte FROM mesas WHERE codigo = ?").get(codigo);
    if (d.testesMorte !== (linha.testesMorte !== 0)) {
      if (linha.dono !== req.uid) return erro(res, 403, "Só o dono da mesa muda os testes contra a morte.");
      campos.testesMorte = d.testesMorte ? 1 : 0;
    }
  }
  // Tema e duração só antes de começar. Mandar o mesmo valor de novo não é troca (o app pode reenviar tudo).
  const atual = db.prepare("SELECT fase, tema, duracao, aventura FROM mesas WHERE codigo = ?").get(codigo);
  const temaAtual = T.temaPorId(atual.tema).id, duracaoAtual = T.duracaoValida(atual.duracao);
  const trocaTema = T.ehTemaValido(d.tema) && d.tema !== temaAtual;
  const trocaDuracao = T.ehDuracaoValida(d.duracao) && d.duracao !== duracaoAtual;
  if (trocaTema || trocaDuracao) {
    if (atual.fase !== "lobby") return erro(res, 409, "A aventura já começou: o tema não muda mais.");
    if (trocaTema) campos.tema = T.resolverTema(d.tema);
    if (trocaDuracao) campos.duracao = d.duracao;
  }
  // Aventura: como o tema, só antes de começar. Trocar o tema sem mandar uma aventura dele volta para "o Mestre sorteia".
  const temaFinal = campos.tema || temaAtual;
  if (typeof d.aventura === "string") {
    const av = AV.aventuraDoTema(d.aventura, temaFinal);
    if (av === null) return erro(res, 400, "Essa aventura não é deste tema.");
    if (av !== (atual.aventura || "")) {
      if (atual.fase !== "lobby") return erro(res, 409, "A aventura já começou: não dá para trocar.");
      campos.aventura = av;
    }
    if (AV.ehTreino(av) && (campos.duracao || duracaoAtual) !== "curta") campos.duracao = "curta";    // treino: sempre Uma noite
  } else if (campos.tema && atual.aventura) campos.aventura = "";
  if (Object.keys(campos).length) { salvarMesa(codigo, campos); broadcast(codigo, "atualizar", {}); }
  res.json({ ok: true });
});

app.post("/api/reiniciar-mesa", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const mesa = db.prepare("SELECT dono FROM mesas WHERE codigo = ?").get(codigo);
  if (mesa.dono !== req.uid) return erro(res, 403, "Só o dono pode reiniciar.");
  db.transaction(() => {
    db.prepare("DELETE FROM log WHERE codigo = ?").run(codigo);
    for (const f of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) {
      const ficha = R.normalizarFicha(json(f.dados), f.uid);
      ficha.pv = ficha.pvMax;
      ficha.mana = ficha.manaMax;
      salvarFicha(codigo, ficha);
    }
    // tema, duração e rumo da história ficam; o arco é apagado e será criado de novo no próximo começo
    salvarMesa(codigo, { fase: "lobby", combate: null, rolagem: null, processando: null, resumo: "", inicio: null, cena: "", fundo: "",
      arco: null, arcoAjustes: [], ato: 1, arcoConcluido: 0, atoInicio: 0, dia: 1, diaNarr: 0, elementos: [], masmorra: null, cena3d: null });
  })();
  NV.aoReiniciar(codigo);
  MH.aoReiniciar(codigo);
  try { VET.aoReiniciar(codigo); } catch (e) { console.error("[veterano]", e.message); }
  PR?.aoReiniciar(codigo);
  VT.aoReiniciar(codigo);
  MK?.aoReiniciar(codigo);                                          // leva 27: os itens anunciados voltam aos donos
  try { RT.aoReiniciar(codigo); } catch (e) { console.error("[ritmo]", e.message); }
  broadcast(codigo, "reinicio", {});
  res.json({ ok: true });
});

// ── API: Personagem ──
/**
 * Tema para pedidos fora do jogo (criar personagem, gerar imagem): o da mesa, se vier o código
 * de uma mesa da qual a pessoa é membro; senão o `tema` do corpo; senão o clássico.
 */
function temaDoPedido(req) {
  const cod = codigoValido(req.body?.codigo);
  if (cod && ehMembro(cod, req.uid)) return T.temaPorId(db.prepare("SELECT tema FROM mesas WHERE codigo = ?").get(cod)?.tema);
  return T.temaPorId(req.body?.tema);
}

app.post("/api/criar-personagem", authMw, limiteIA, async (req, res) => {
  const conceito = texto(req.body?.conceito, 300);
  if (!conceito) return erro(res, 400, "Descreva seu personagem.");
  if (!OPENROUTER_KEY) return erro(res, 503, "API key não configurada.");
  const tema = temaDoPedido(req);
  try {
    const r = await M.perguntar(OPENROUTER_KEY, M.promptCriacao(tema, conceito, M.idiomaValido(req.get("x-idioma"))), "rapido", 4000);
    const v = r && typeof r === "object" && !Array.isArray(r) ? r : {};
    const classe = R.CLASSES.includes(v.classe) ? v.classe : "Guerreiro";
    const ficha = R.normalizarFicha({ ...v, pv: undefined, mana: undefined, xp: 0, nivel: 1, pendencias: null,
      magias: magiasIniciais(classe, v.magias), inventario: inventarioInicial(v.inventario, v.equipamento, req.uid) }, req.uid, conceito);
    // guarda o que o Mestre criou: o salvar-ficha só aceita inventário e magias que vieram daqui (ou que já estavam na ficha)
    db.prepare("INSERT OR REPLACE INTO criacoes (uid, dados, criadoEm) VALUES (?, ?, ?)").run(req.uid, JSON.stringify({ inventario: ficha.inventario, magias: ficha.magias }), agora());
    res.json({ ficha });
  } catch (e) { erro(res, 502, msgErro(e)); }
});

/** Magias da criação: só do catálogo de nível 1 da classe (Mago 3, com 1 ou 2 truques; Clérigo 2; demais nenhuma). */
function magiasIniciais(classe, lista) {
  const n = R.MAGIAS_INICIAIS[classe] || 0;
  if (!n) return [];
  const permitidas = C.magiasDaClasse(classe, 1);
  const escolhidas = [];
  for (const m of Array.isArray(lista) ? lista : []) {
    const cat = permitidas.find((p) => R.chave(p.nome) === R.chave(typeof m === "object" ? m?.nome : m));
    if (cat && !escolhidas.some((e) => e.cat === cat)) escolhidas.push({ cat, descricao: typeof m === "object" ? texto(m?.descricao, 300) : "" });
  }
  const maxTruques = classe === "Mago" ? 2 : n;
  const truques = (l) => l.filter((e) => e.cat.circulo === 0).length;
  let sel = [...escolhidas.filter((e) => e.cat.circulo === 0).slice(0, maxTruques), ...escolhidas.filter((e) => e.cat.circulo > 0)].slice(0, n);
  if (classe === "Mago" && !truques(sel)) sel = [{ cat: permitidas.find((p) => p.circulo === 0) }, ...sel].slice(0, n);
  for (const p of permitidas) {
    if (sel.length >= n) break;
    if (sel.some((e) => e.cat === p) || (p.circulo === 0 && truques(sel) >= maxTruques)) continue;
    sel.push({ cat: p });
  }
  return sel.map((e) => ({ nome: e.cat.nome, descricao: e.descricao || "" }));
}

/** Inventário da criação: o do Mestre (ou o equipamento antigo), sempre com pelo menos 2 Poções de cura. */
function inventarioInicial(lista, equipamento, uid = "") {
  const base = Array.isArray(lista) ? lista : (Array.isArray(equipamento) ? equipamento : []).map((nome) => ({ nome, qtd: 1, tipo: "equipamento" }));
  return garantirPocoes(R.juntarItens(base, uid));     // uid: o sorteio das peças antigas é de cada jogador
}
function garantirPocoes(inv) {
  const pocoes = inv.filter((i) => i.tipo === "pocao" && /^cura /.test(i.efeito));
  const total = pocoes.reduce((s, i) => s + i.qtd, 0);
  if (total >= 2) return inv;
  if (pocoes.length) { pocoes[0].qtd += 2 - total; return inv; }
  return [...inv, { ...R.POCAO_DE_CURA }].slice(-R.MAX_ITENS);
}

function ultimaCriacao(uidConta) {
  return json(db.prepare("SELECT dados FROM criacoes WHERE uid = ?").get(uidConta)?.dados);
}

/** Inventário no saguão: só itens que o Mestre criou ou que já estavam na ficha, até a quantidade de lá. */
function inventarioPermitido(recebida, antiga, criacao) {
  if (!Array.isArray(recebida.inventario)) return antiga?.inventario ?? criacao?.inventario ?? undefined; // undefined: converte o equipamento do app antigo
  const fontes = new Map();
  for (const it of [...(antiga?.inventario || []), ...(criacao?.inventario || [])]) {
    const k = R.chave(it.nome);
    if (!fontes.has(k) || fontes.get(k).qtd < it.qtd) fontes.set(k, it);
  }
  const saida = [];
  for (const it of recebida.inventario) {
    const ref = fontes.get(R.chave(it?.nome));
    if (!ref) continue;
    fontes.delete(R.chave(it.nome));
    saida.push({ ...ref, qtd: Math.max(1, Math.min(ref.qtd, Math.floor(Number(it.qtd)) || ref.qtd)) });
  }
  return antiga ? saida : garantirPocoes(saida);
}

/** Magias no saguão: as que já estavam na ficha ou na criação do Mestre, ou do catálogo de nível 1 da classe. */
function magiasPermitidas(recebida, antiga, criacao) {
  if (!Array.isArray(recebida.magias)) return antiga?.magias ?? criacao?.magias ?? [];
  const classe = R.CLASSES.includes(recebida.classe) ? recebida.classe : "Guerreiro";
  const conhecidas = new Set([...(antiga?.magias || []), ...(criacao?.magias || []), ...C.magiasDaClasse(classe, 1)].map((m) => R.chave(m.nome)));
  const limite = Math.max(R.MAGIAS_INICIAIS[classe] || 0, antiga?.magias?.length || 0);
  const vistas = new Set();
  return recebida.magias.filter((m) => {
    const k = R.chave(m?.nome);
    if (!conhecidas.has(k) || vistas.has(k)) return false;
    vistas.add(k);
    return true;
  }).slice(0, limite);
}

/** Anotações: o app novo manda "anotacoes", o antigo "notas"; vale a que mudou. */
function anotacoesRecebidas(recebida, antiga) {
  const atual = antiga?.anotacoes ?? "";
  for (const k of ["anotacoes", "notas"]) if (typeof recebida[k] === "string" && recebida[k] !== atual) return recebida[k];
  return atual;
}

// Depois de a aventura começar, o jogador só muda aparência e história; o resto muda pela história e por /api/evoluir
const CAMPOS_LIVRES = ["nome", "sexo", "imagem", "antecedente", "aparencia"];

app.post("/api/salvar-ficha", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const recebida = req.body?.ficha && typeof req.body.ficha === "object" && !Array.isArray(req.body.ficha) ? req.body.ficha : {};
  const antigaRow = db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, req.uid);
  const antiga = antigaRow ? R.normalizarFicha(json(antigaRow.dados), req.uid) : null;
  const mesa = db.prepare("SELECT fase FROM mesas WHERE codigo = ?").get(codigo);
  let nova;
  if (antiga && mesa.fase !== "lobby") {
    // ficha travada: atributos, PV, mana, ataques, magias, inventário, raça e classe ficam como estão
    const livres = {};
    for (const k of CAMPOS_LIVRES) if (recebida[k] !== undefined) livres[k] = recebida[k];
    const tracos = recebida.tracos && typeof recebida.tracos === "object" ? recebida.tracos : {};
    nova = R.normalizarFicha({ ...antiga, ...livres, tracos: { ...antiga.tracos, ...tracos }, anotacoes: anotacoesRecebidas(recebida, antiga) }, req.uid);
  } else {
    // saguão: livre dentro das regras de criação; XP, nível e pendências são do servidor; vida e mana cheias
    const criacao = ultimaCriacao(req.uid);
    nova = R.normalizarFicha({ ...recebida, aparencia: recebida.aparencia ?? antiga?.aparencia, xp: antiga?.xp ?? 0, nivel: antiga?.nivel ?? 1, pendencias: antiga?.pendencias ?? null,
      ouro: antiga?.ouro, descanso: antiga?.descanso ?? 0, descansoDia: antiga?.descansoDia ?? 0, status: undefined,
      talentos: antiga?.talentos, subclasse: antiga?.subclasse, redistribuicoes: antiga?.redistribuicoes, equipados: antiga?.equipados,
      pv: undefined, mana: undefined, anotacoes: anotacoesRecebidas(recebida, antiga),
      magias: magiasPermitidas(recebida, antiga, criacao), inventario: inventarioPermitido(recebida, antiga, criacao) }, req.uid);
  }
  db.prepare("INSERT OR REPLACE INTO fichas (codigo, uid, dados) VALUES (?, ?, ?)").run(codigo, req.uid, JSON.stringify(nova));
  broadcast(codigo, "ficha", { uid: req.uid });
  res.json({ ficha: nova });
});

// Prévia da aparência (0.2.32): o corpo 3D que a ficha em edição teria. Não grava nada e não usa a IA.
// O id é o da pessoa: o que está no automático é sorteado por ele, igual ao mapa de combate.
app.post("/api/figura", authMw, (req, res) => {
  const f = req.body?.ficha;
  if (!f || typeof f !== "object" || Array.isArray(f)) return erro(res, 400, "Ficha inválida.");
  res.json({ id: req.uid, figura: require("./projecao").figuraDaFicha(R.normalizarFicha(f, req.uid)) });
});

app.post("/api/gerar-imagem", authMw, limiteIA, async (req, res) => {
  if (!OPENROUTER_KEY) return erro(res, 503, "API key não configurada.");
  const prompt = texto(req.body?.prompt, 500);
  if (!prompt) return erro(res, 400, "Descreva a imagem.");
  try {
    const url = await M.gerarImagem(OPENROUTER_KEY, `Ilustração para RPG de mesa, ${temaDoPedido(req).estiloImagem}: ${prompt}`, SERVER_BASE_URL);
    if (!url) return erro(res, 502, "Não foi possível gerar a imagem agora.");
    res.json({ url });
  } catch (e) { erro(res, 502, "Não foi possível gerar a imagem agora."); }
});

// ── Foto do personagem enviada pelo jogador (alternativa ao retrato gerado pela IA) ──
// O app recorta (4:5) e reduz a foto antes de mandar; aqui só conferimos que é um JPEG pequeno e guardamos.
const MAX_FOTO_BYTES = 400 * 1024;
// 0.2.27: o d20 real só vale com o vídeo da rolagem (prova no diário); as fotos da leva 27 saem na mesma limpeza
const VIDEOS_DADO = require("./videos-dado").criar({ base: () => SERVER_BASE_URL, bin: require("./video-combate").procurarFfmpeg() });
const fotosRecentes = new Map();   // uid → envios na última hora
app.post("/api/foto-personagem", authMw, (req, res) => {
  const b64 = typeof req.body?.imagem === "string" ? req.body.imagem.replace(/^data:image\/jpeg;base64,/, "") : "";
  if (!b64 || b64.length > Math.ceil(MAX_FOTO_BYTES * 4 / 3) + 4) return erro(res, 400, "Foto grande demais: escolha outra.");
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 200 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return erro(res, 400, "Essa foto não é um JPEG válido.");
  const agoraMs = Date.now();
  const envios = (fotosRecentes.get(req.uid) || []).filter((t) => agoraMs - t < 3600_000);
  if (envios.length >= 20) return erro(res, 429, "Muitas fotos em pouco tempo. Tente daqui a pouco.");
  fotosRecentes.set(req.uid, [...envios, agoraMs]);
  const fs = require("fs"), path = require("path");
  const pasta = path.join(__dirname, "public", "images");
  if (!fs.existsSync(pasta)) fs.mkdirSync(pasta, { recursive: true });
  const nome = `foto_${agoraMs}_${Math.random().toString(36).slice(2, 10)}.jpg`;
  fs.writeFileSync(path.join(pasta, nome), buf);
  const rel = `/images/${nome}`;
  res.json({ url: SERVER_BASE_URL ? `${SERVER_BASE_URL}${rel}` : rel });
});

// BI — estatísticas gerais
app.get("/api/admin/estatisticas", adminMw, (req, res) => {
  const totalUsuarios = db.prepare("SELECT COUNT(*) as total FROM usuarios").get();
  const totalMesas = db.prepare("SELECT COUNT(*) as total FROM mesas").get();
  const totalFichas = db.prepare("SELECT COUNT(*) as total FROM fichas").get();
  const totalLogs = db.prepare("SELECT COUNT(*) as total FROM log").get();
  const mesasEmJogo = db.prepare("SELECT COUNT(*) as total FROM mesas WHERE fase = 'jogo'").get();
  const usuariosHoje = db.prepare("SELECT COUNT(*) as total FROM usuarios WHERE criadoEm > ?").get(agora() - 86400_000);
  const usuariosSemana = db.prepare("SELECT COUNT(*) as total FROM usuarios WHERE criadoEm > ?").get(agora() - 7*86400_000);
  // Mesas por dia (últimos 30 dias)
  const mesasPorDia = db.prepare(`
    SELECT DATE(criadaEm / 1000, 'unixepoch') as dia, COUNT(*) as total
    FROM mesas WHERE criadaEm > ? GROUP BY dia ORDER BY dia
  `).all(agora() - 30*86400_000);
  // Usuários por dia (últimos 30 dias)
  const usuariosPorDia = db.prepare(`
    SELECT DATE(criadoEm / 1000, 'unixepoch') as dia, COUNT(*) as total
    FROM usuarios WHERE criadoEm > ? GROUP BY dia ORDER BY dia
  `).all(agora() - 30*86400_000);
  res.json({
    totalUsuarios: totalUsuarios.total,
    totalMesas: totalMesas.total,
    totalFichas: totalFichas.total,
    totalLogs: totalLogs.total,
    mesasEmJogo: mesasEmJogo.total,
    usuariosHoje: usuariosHoje.total,
    usuariosSemana: usuariosSemana.total,
    mesasPorDia,
    usuariosPorDia
  });
});

// Listar usuários registrados (admin)
app.get("/api/admin/usuarios", adminMw, (req, res) => {
  const usuarios = db.prepare(`
    SELECT u.id, u.nome, u.email, u.criadoEm,
      (SELECT COUNT(*) FROM mesas WHERE dono = u.id) as qtd_mesas_criadas,
      (SELECT COUNT(*) FROM membros WHERE uid = u.id) as qtd_mesas_membro
    FROM usuarios u
    ORDER BY u.criadoEm DESC
  `).all();
  res.json({ usuarios });
});

// ── API: Admin (desligado se ADMIN_PASS não estiver definido) ──
app.post("/api/admin/login", (req, res) => {
  if (!ADMIN_PASS) return erro(res, 503, "Painel desativado. Defina ADMIN_PASS no .env do servidor.");
  const { user, pass } = req.body || {};
  const ok = typeof user === "string" && typeof pass === "string" && user === ADMIN_USER &&
    pass.length === ADMIN_PASS.length && crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(ADMIN_PASS));
  if (!ok) return erro(res, 401, "Usuário ou senha inválidos.");
  const token = crypto.randomBytes(24).toString("hex");
  _adminTokens.set(token, agora() + 24 * 3600_000);
  res.json({ token, user: ADMIN_USER });
});
// Sair do painel: o token deixa de valer no servidor na hora (antes só expirava em 24 h)
app.post("/api/admin/sair", (req, res) => {
  const tok = req.headers["x-admin-token"];
  if (typeof tok === "string") _adminTokens.delete(tok);
  res.json({ ok: true });
});

app.get("/api/admin/mesas", adminMw, (req, res) => {
  const mesas = db.prepare(`
    SELECT m.codigo, m.fase, m.cena, m.tom, m.dono, m.criadaEm, m.ultimaNarrativa,
      u.nome as dono_nome,
      (SELECT COUNT(*) FROM membros WHERE codigo = m.codigo) as qtd_membros,
      (SELECT COUNT(*) FROM fichas WHERE codigo = m.codigo) as qtd_fichas
    FROM mesas m
    LEFT JOIN usuarios u ON m.dono = u.id
    ORDER BY m.criadaEm DESC
  `).all();
  res.json({ mesas });
});

app.get("/api/admin/mesas/:codigo", adminMw, (req, res) => {
  const cod = req.params.codigo;
  const mesa = db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(cod);
  if (!mesa) return erro(res, 404, "Mesa não encontrada.");
  const fichas = db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(cod).map((r) => {
    try { return { uid: r.uid, ...JSON.parse(r.dados) }; } catch { return { uid: r.uid }; }
  });
  const membros = db.prepare("SELECT uid, nome, ultimaAtividade FROM membros WHERE codigo = ?").all(cod);
  res.json({ mesa, fichas, membros });
});

app.post("/api/admin/mesas", adminMw, (req, res) => {
  const { codigo, cena, tom } = req.body || {};
  const cod = String(codigo || Math.random().toString(36).slice(2, 7)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  if (cod.length < 3) return erro(res, 400, "Código inválido.");
  if (db.prepare("SELECT codigo FROM mesas WHERE codigo = ?").get(cod)) return erro(res, 409, "Código já existe.");
  db.prepare("INSERT INTO mesas (codigo, dono, cena, tom) VALUES (?, 'admin', ?, ?)").run(cod, cena || "", tom || "epico");
  res.json({ ok: true, codigo: cod });
});

app.put("/api/admin/mesas/:codigo", adminMw, (req, res) => {
  const campos = [], params = [];
  for (const k of ["cena", "fase", "tom", "resumo", "fundo"]) {
    if (req.body[k] !== undefined) { campos.push(`${k} = ?`); params.push(req.body[k]); }
  }
  if (!campos.length) return erro(res, 400, "Nada a alterar.");
  params.push(req.params.codigo);
  db.prepare(`UPDATE mesas SET ${campos.join(", ")} WHERE codigo = ?`).run(...params);
  res.json({ ok: true });
});

app.delete("/api/admin/mesas/:codigo", adminMw, (req, res) => {
  const cod = req.params.codigo;
  if (cod === (process.env.MESA_PROTEGIDA || "J6T5N")) return erro(res, 403, "Mesa principal protegida.");
  db.transaction(() => {
    for (const t of ["log", "fichas", "membros", "reacoes", "sessoes", "mesas"]) db.prepare(`DELETE FROM ${t} WHERE codigo = ?`).run(cod);
  })();
  try { PJ?.aoApagarMesa(cod); } catch (e) {}
  res.json({ ok: true });
});

app.post("/api/admin/fichas/:codigo", adminMw, (req, res) => {
  const f = req.body || {};
  if (!f.nome) return erro(res, 400, "Nome obrigatório.");
  const fuid = f.uid || `admin_${Math.random().toString(36).slice(2, 8)}`;
  const ficha = R.normalizarFicha({ nome: f.nome, raca: f.raca, classe: f.classe, pv: f.pv, nivel: f.nivel, xp: f.xp }, fuid);
  db.prepare("INSERT OR REPLACE INTO fichas (codigo, uid, dados) VALUES (?, ?, ?)").run(req.params.codigo, fuid, JSON.stringify(ficha));
  res.json({ ok: true, uid: fuid });
});

app.put("/api/admin/fichas/:codigo/:uid", adminMw, (req, res) => {
  const cod = req.params.codigo, fuid = req.params.uid;
  const existente = db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(cod, fuid);
  const f = existente ? json(existente.dados) || {} : {};
  for (const k of ["nome", "raca", "classe"]) if (req.body[k] !== undefined) f[k] = req.body[k];
  for (const k of ["pv", "nivel", "xp"]) if (req.body[k] !== undefined) f[k] = Math.max(0, Number(req.body[k]) || 0);
  db.prepare("INSERT OR REPLACE INTO fichas (codigo, uid, dados) VALUES (?, ?, ?)").run(cod, fuid, JSON.stringify(R.normalizarFicha(f, fuid)));
  res.json({ ok: true });
});

app.delete("/api/admin/fichas/:codigo/:uid", adminMw, (req, res) => {
  db.prepare("DELETE FROM fichas WHERE codigo = ? AND uid = ?").run(req.params.codigo, req.params.uid);
  res.json({ ok: true });
});

// ── API: Jogo ──

app.post("/api/comecar-aventura", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  if (!OPENROUTER_KEY) return erro(res, 503, "API key não configurada.");
  const ctx = carregar(codigo, req.uid);
  if (ctx.mesa.fase === "jogo") return erro(res, 409, "A aventura já começou.");
  if (!Object.keys(ctx.fichas).length) return erro(res, 400, "Crie pelo menos um personagem.");
  const msgTrava = travar(codigo, req.uid, ctx.mesa.membros[req.uid] || "alguém");
  if (msgTrava) return erro(res, 409, msgTrava);
  try {
    const fichas = Object.values(ctx.fichas);
    const tema = T.temaPorId(ctx.mesa.tema);
    // 1) o arco da história (começo, meio e fim), privado
    ctx.mesa.viagem = VG.garantir(codigo);                                  // a mesa nova ganha o ponto de partida no mapa
    const arco = await gerarArco(ctx.mesa, fichas);
    if (arco.reserva && arco.titulo === M.arcoPedraFunda().titulo) { VG.comecarEm(codigo, "carvalho-cinza"); ctx.mesa.viagem = VG.garantir(codigo); }
    salvarMesa(codigo, { processando: { por: req.uid, nome: ctx.mesa.membros[req.uid] || "alguém", desde: agora() } }); // renova a trava
    // 2) a abertura, narrada a partir do ato 1
    const a1 = arco.atos[0];
    const mesaAbertura = { ...ctx.mesa, resumo: "", combate: null, cena: "", arco, ato: 1, arcoConcluido: 0, arcoAjustes: [], _narracoesNoAto: 0 };
    const prompt = `${M.contexto(mesaAbertura, fichas, [])}\n\nEVENTO: Abertura da sessão. Comece a história pelo ato 1, "${a1.nome}" (objetivo: ${a1.objetivo})${a1.cenas?.[0] ? `, a partir desta cena sugerida: ${a1.cenas[0]}` : ""}.\nAbertura em até 4 frases curtas: o lugar em um detalhe concreto, cada personagem do grupo pelo nome em poucas palavras, já do jeito do tema, e o gancho da história acontecendo diante deles. Não pergunte o que fazem — apenas narre a cena. Dê um nome curto à cena em "cena" e liste em "elementos" o que está visível e pode ser usado.\nNão peça testes nem inicie combate. Deixe "ato", "ajuste_arco", "itens", "novo_dia" e "fim" vazios.`;
    const r = await M.perguntar(OPENROUTER_KEY, prompt, ctx.mesa.qualidade || "rapido", 3000, 0.7);
    const cena = texto(r?.cena, 60) || tema.nome;
    salvarMesa(codigo, { fase: "jogo", inicio: agora(), cena, fundo: "", resumo: texto(r?.resumo, 900), combate: null, rolagem: null,
      arco, arcoAjustes: [], ato: 1, arcoConcluido: 0, dia: 1, diaNarr: 0, elementos: elementosValidos(r?.elementos) || [] });
    registrar(codigo, { tipo: "sys", texto: "A sessão começou." });
    try { CQ?.aoComecar(codigo); } catch (e) { console.error("[conquistas]", e.message); }
    const [idAto] = registrar(codigo, { tipo: "sys", texto: `Ato 1 — ${a1.nome}` });
    salvarMesa(codigo, { atoInicio: idAto });
    if (r?.narracao) registrar(codigo, { tipo: "narr", texto: texto(r.narracao, 2000) });
    try { acertarHora(ctx, r); ctx.mesa.mundo = MH.guardarAmbiente(codigo, r || {}); } catch (e) { console.error("[hora]", e.message); }      // a história já começa na hora narrada
    try { VG.aoNarrar(ctx, { narracao: r?.narracao }); } catch (e) { console.error("[mapa do mundo]", e.message); }
    try { CEN.aoNarrar(ctx, { ...r, cena }, {}); } catch (e) { console.error("[cena 3d]", e.message); }
    gerarFundo(codigo, tema, cena);
    NV.pedirPonto(codigo, `Ato 1 — ${a1.nome}`);
    res.json({ ok: true });
  } catch (e) { erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

app.post("/api/agir", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const acao = texto(req.body?.texto, 500);
  if (!acao) return erro(res, 400, "Diga o que faz.");
  if (!OPENROUTER_KEY) return erro(res, 503, "API key não configurada.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 400, "A aventura ainda não começou.");
  if (ctx.mesa.rolagem) return erro(res, 400, "Há uma rolagem pendente.");
  const combate = ctx.mesa.combate;
  if (combate && !(await conferirVez(ctx, req.uid, res, 400))) return;
  if (f.pv <= 0) return erro(res, 400, `${f.nome} está caído.`);
  // no combate, "outra ação" (texto livre) é a ação do turno: uma só
  if (combate && turnoDe(combate, req.uid)?.acaoUsada) return erro(res, 409, "Você já fez sua ação neste turno.");
  const msgTrava = travar(codigo, req.uid, ctx.mesa.membros[req.uid] || f.nome);
  if (msgTrava) return erro(res, 409, msgTrava);
  const [idAcao] = registrar(codigo, { tipo: "acao", autor: req.uid, nome: f.nome, texto: acao });
  try { RT.antesDaAcao(codigo, acao, ctx.mesa); } catch (e) { console.error("[ritmo]", e.message); }
  try {
    const extra = combate ? `É a ação de ${f.nome} neste turno do combate (uma ação por turno). Se for um ataque, peça um teste do tipo "ataque" usando o nome exato de um ataque da ficha de ${f.nome} e o id do inimigo; se nenhum ataque da ficha servir, narre que não dá.${combate.mapa ? " O código confere o mapa: corpo a corpo só contra quem está ao lado (se der, o personagem avança sozinho até o alvo); à distância precisa de linha de visão. Narre a tentativa sem decidir se acerta." : ""} Se a ação puder ferir um inimigo sem ser um ataque da ficha (derrubar o lustre, empurrar no fosso, explodir o barril), mande em "efeitos" {"alvo":"id do inimigo","dano":"2d6"} (de 1d6 a 3d6) e narre a tentativa e o impacto SEM dizer se ele morre ou cai: o código rola o dano e avisa quem caiu.` : "";
    const r = await M.perguntar(OPENROUTER_KEY, `${M.contexto(ctx.mesa, Object.values(ctx.fichas), ctx.recentes)}\n\nEVENTO: ${f.nome} (id ${req.uid}) declara a ação: "${acao.replace(/"/g, "'")}"\n${extra}`, ctx.mesa.qualidade || "rapido", 3000, 0.7);
    const { rolagem, combateNovo, ataqueCancelado } = await aplicar(ctx, r, true, req.uid);
    if (combateNovo) await avancarCombate(ctx, null);          // inimigos que ganharam a iniciativa agem já
    else if (combate && !ataqueCancelado) {
      // ação feita; ataque fora de alcance ou fora da ficha não gasta a ação (a vez continua)
      marcarTurno(codigo, req.uid, "acaoUsada");
      if (!rolagem) await talvezEncerrarTurno(ctx, req.uid);
    }
    res.json({ rolagem });
  } catch (e) {
    // a IA falhou: tira a ação do diário para o jogador poder tentar de novo
    db.prepare("DELETE FROM log WHERE id = ?").run(idAcao);
    broadcast(codigo, "nova", {});
    erro(res, 502, msgErro(e));
  } finally { destravar(codigo); }
});

// 0.2.27: o vídeo da rolagem do d20 real. Chega cru (video/mp4), antes do valor: o servidor converte, confere que o dado
// rolou e devolve o id que vai no /api/rolar, mais o último quadro (o app lê o número nele). Só com a rolagem pendente.
function antesDoVideoDado(req, res, next) {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const linha = db.prepare("SELECT dadosReais FROM mesas WHERE codigo = ?").get(codigo);
  if (linha?.dadosReais === 0) return erro(res, 409, "O dono da mesa deixou só a rolagem automática.");
  const ctx = carregar(codigo, req.uid);
  if (!ctx.mesa.rolagem || ctx.mesa.rolagem.jogador !== req.uid) return erro(res, 400, "Não há rolagem pendente para você.");
  if (!VIDEOS_DADO.disponivel()) return erro(res, 503, "O servidor não consegue receber vídeos agora. Use o dado digital.");
  req.codigoMesa = codigo;
  next();
}
const corpoDoVideo = express.raw({ type: () => true, limit: "26mb" });
app.post("/api/dado-video/:codigo", authMw, antesDoVideoDado, (req, res, next) => corpoDoVideo(req, res, (e) => {
  if (e) return erro(res, e.status === 413 ? 413 : 400, e.status === 413 ? "O vídeo do dado ficou grande demais. Grave de novo, mais curto." : "Não consegui receber o vídeo do dado. Tente de novo.");
  next();
}), async (req, res) => {
  try {
    const r = await VIDEOS_DADO.receber(req.body, req.uid, req.codigoMesa);
    if (r.erro) return erro(res, r.status || 400, r.erro);
    res.json({ video: r.id, quadro: r.quadro, segundos: r.segundos });
  } catch (e) { console.error("[dado-video]", e); erro(res, 500, "Não consegui abrir o vídeo do dado. Grave de novo."); }
});

app.post("/api/rolar", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const valor = req.body?.valor === undefined || req.body?.valor === null ? null : Number(req.body.valor);
  if (valor !== null && !(Number.isInteger(valor) && valor >= 1 && valor <= 20)) return erro(res, 400, "O d20 vai de 1 a 20.");
  const ctx = carregar(codigo, req.uid);
  if (valor !== null && ctx.mesa.dadosReais === 0) return erro(res, 409, "O dono da mesa deixou só a rolagem automática.");
  const rol = ctx.mesa.rolagem;
  if (!rol || rol.jogador !== req.uid) return erro(res, 400, "Não há rolagem pendente para você.");
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Personagem não encontrado.");
  // 0.2.27: o d20 real só com o vídeo da rolagem (enviado antes por /api/dado-video); a foto sozinha não vale mais.
  // O último quadro do vídeo (o dado parado) fica como "foto" no diário e na TV; o dano continua sendo sorteado aqui.
  const prova = valor !== null ? VIDEOS_DADO.conferir(req.body?.video, req.uid, codigo) : null;
  if (prova?.erro) return erro(res, 400, prova.erro);
  const msgTrava = travar(codigo, req.uid, ctx.mesa.membros[req.uid] || f.nome);
  if (msgTrava) return erro(res, 409, msgTrava);
  if (prova) VIDEOS_DADO.consumir(req.body.video);
  try {
    const r2 = await resolverRolagemPendente(ctx, f, valor, { foto: prova?.quadro, video: prova?.video });
    res.json({ natural: r2.natural, total: r2.total, sucesso: r2.sucesso, dano: r2.dano ?? null });
  } catch (e) { console.error("[rolar]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/**
 * Resolve a rolagem pendente de `f` (o d20 do app, `valor`, ou sorteado): diário, Mestre narra e o turno anda.
 * Usada pela rota /api/rolar e pela IA que joga pelo ausente. Quem chama trava e destrava a mesa.
 */
async function resolverRolagemPendente(ctx, f, valor, { foto, video } = {}) {
  const codigo = ctx.codigo, rol = ctx.mesa.rolagem;
  {
    let natural = valor ?? R.d(20);
    const combate = ctx.mesa.combate;
    const sorte = EF.sorteHalfling(combate, f, natural);          // halfling: rola de novo um 1, uma vez por combate
    if (sorte.linha) { natural = sorte.natural; registrar(codigo, { tipo: "sys", texto: sorte.linha }); }
    // elementos (melhorias) + talentos e subclasse (dano extra, caçador de gigantes, sede de sangue) + joias e condições (leva 25)
    const gravar = (ficha) => salvarFicha(codigo, ficha);
    VET.antesDaRolagem(rol);                                       // sucesso com custo: a faixa vai na rolagem (só testes)
    const r2 = R.resolverRolagem(rol, natural, combate, f.nome, { ...EF.opcoesDeRolagem(ctx, f, PG.opcoesDeRolagem(f, MH.opcoesDeRolagem(ctx), gravar), gravar),
      aliadoDaArea: (uid) => ctx.fichas[uid] || null });            // fogo amigo (combate tático)
    registrar(codigo, {
      tipo: "roll", texto: `${f.nome} · ${rol.rotulo}: ${r2.natural}${R.sinal(rol.bonus)} = ${r2.total} vs ${rol.tipo === "ataque" && !rol.area?.todos ? "CA" : "CD"} ${rol.cd}${valor !== null ? " (dado real)" : ""}`,
      res: r2.selo || (rol.area?.todos ? `${r2.dano ?? 0} de dano` : r2.dano !== undefined ? `acertou, ${r2.dano} de dano` : r2.sucesso ? "sucesso" : "falha"),
      ok: r2.sucesso,
      dados: foto ? { ...(r2.dados || {}), foto, ...(video ? { video } : {}) } : r2.dados,   // o d20 real: o quadro final e o vídeo (diário e TV)
    });
    for (const aviso of r2.avisos || []) registrar(codigo, { tipo: "sys", texto: aviso });
    // o preço do sucesso por pouco ou a complicação da falha, sorteados aqui; o Mestre só narra
    const veterano = VET.depoisDaRolagem(ctx, f, rol, r2);
    for (const l of veterano.linhas) registrar(codigo, { tipo: "sys", texto: l });
    try { CQ?.aoRolar(codigo, f, rol, r2); } catch (e) { console.error("[conquistas]", e.message); }   // 20 natural, área com 3+
    PR?.aoRolar(codigo, f, rol, r2, combate);                       // 20 e 1 naturais e acertos, para os prêmios da batalha
    if (r2.principal?.metade) registrar(codigo, { tipo: "sys", texto: `${r2.principal.nome} se esquiva em parte da área: ${r2.principal.dano} de dano${r2.principal.caiu ? ", e cai." : "."}` });
    for (const a of r2.aliados || []) {                            // fogo amigo: o PV do aliado já mudou na ficha
      salvarFicha(codigo, ctx.fichas[a.id]);
      registrar(codigo, { tipo: "sys", texto: a.caiu ? `O fogo amigo derruba ${a.nome}: ${a.dano} de dano${a.metade ? " (salvaguarda: metade)" : ""}.`
        : a.metade ? `${a.nome} se protege em parte do fogo amigo: ${a.dano} de dano.` : `O fogo amigo atinge ${a.nome}: ${a.dano} de dano.` });
    }
    for (const a of r2.area || []) {
      const fim = a.caiu ? ", e cai." : ".";
      registrar(codigo, { tipo: "sys", texto: a.metade ? `${a.nome} se esquiva em parte da área: ${a.dano} de dano${fim}` : `${a.nome} também é atingido pela área: ${a.dano} de dano${fim}` });
    }
    // leva 28: a magia de área de fogo ou gelo deixa o chão em chamas ou congelado (superficies.js)
    const chao = combate?.mapa && rol.magia && rol.area?.todos ? SU.tipoDaMagia(rol.motivo) : null;
    if (chao) {
      const casas = AR.casasDaArea(rol.area, rol.area.de, rol.area.ponto, { distancia: MP.distancia, visao: (a, b) => MP.linhaDeVisao(combate.mapa, a, b) }, combate.mapa.colunas, combate.mapa.linhas);
      const n = SU.criar(combate, chao, casas, (x, y) => MP.passavel(combate.mapa, x, y));
      if (n) registrar(codigo, { tipo: "sys", texto: chao === "fogo" ? `O chão pega fogo em ${MP.casas(n)} até o fim da próxima rodada.` : `O chão congela em ${MP.casas(n)} até o fim da próxima rodada.` });
    }
    // leva 28: Ataque Extra (Guerreiro e Monge do nível 5): o segundo golpe fica pendente e o Mestre narra os dois juntos
    const fimAgora = combate && R.combateAcabou(combate, ctx.fichas);
    const extra = combate && !fimAgora && AX.querSegundoGolpe(f, rol) ? montarSegundoGolpe(ctx, f, rol, r2) : null;
    if (extra) {
      salvarMesa(codigo, { rolagem: extra, combate });
      ctx.mesa.rolagem = extra;
      ctx.mesa.combate = combate;
      const alvoExtra = (ctx.mesa.combate.inimigos || []).find((i) => i.id === extra.alvo);
      registrar(codigo, { tipo: "sys", texto: `Ataque Extra: ${f.nome} ataca ${alvoExtra?.nome || "de novo"} com ${noTema(ctx.mesa.tema, extra.motivo)}. Role o dado.` });
      marcarTurno(codigo, f.uid, "acaoUsada");
      broadcast(codigo, "atualizar", {});
      return r2;
    }
    salvarMesa(codigo, combate ? { rolagem: null, combate } : { rolagem: null });
    ctx.mesa.combate = combate;
    const fim = combate && R.combateAcabou(combate, ctx.fichas);
    const estadoAlvos = R.estadoDosAlvos(rol, combate, r2);         // quem ficou de pé e quem caiu: o Mestre não inventa mortes
    if (OPENROUTER_KEY) {
      try {
        const golpes = rol.anterior ? `Primeiro golpe: ${rol.anterior}\nSegundo golpe (Ataque Extra): ` : "";
        const prompt = `${M.contexto(ctx.mesa, Object.values(ctx.fichas), ctx.recentes)}\n\nEVENTO: Resultado de ${rol.anterior ? "dois golpes seguidos (narre os dois numa cena só)" : "um teste"}. Narre a consequência.\n${golpes}${r2.descricao}${estadoAlvos ? `\n${estadoAlvos}` : ""}${veterano.texto ? `\n${veterano.texto}` : ""}${fim ? "\nTodos os inimigos foram derrotados: narre o fim do combate." : ""}\nNão peça outro teste agora (deixe "teste" nulo).`;
        const r = await M.perguntar(OPENROUTER_KEY, prompt, ctx.mesa.qualidade || "rapido", 3000, 0.5);
        await aplicar(ctx, { ...r, combate: null, efeitos: [] }, false, f.uid);
      } catch (e) {
        registrar(codigo, { tipo: "sys", texto: "O Mestre não conseguiu narrar este resultado, mas ele vale." });
      }
    }
    if (combate) {
      marcarTurno(codigo, f.uid, "acaoUsada");   // rolagens de combate vêm sempre da ação do turno
      await talvezEncerrarTurno(ctx, f.uid);
    }
    return r2;
  }
}

/**
 * A rolagem do segundo golpe do Ataque Extra, com a mesma arma: no mesmo alvo se ele está de pé, senão no inimigo
 * de pé mais perto que a arma alcança. null se nenhum dá (aí o turno segue como sempre).
 */
function montarSegundoGolpe(ctx, f, rol, r2) {
  const c = ctx.mesa.combate, tema = ctx.mesa.tema;
  const arma = ataquePorNome(f, rol.motivo, tema, true);
  if (!arma) return null;
  const vivos = (c.inimigos || []).filter((i) => i.pv > 0);
  const pf = c.mapa ? c.posicoes?.[f.uid] : null;
  const ordem = [...vivos].sort((a, b) => (a.id === rol.alvo ? -1 : b.id === rol.alvo ? 1 : 0)
    || (pf && c.posicoes?.[a.id] && c.posicoes?.[b.id] ? MP.distancia(pf, c.posicoes[a.id]) - MP.distancia(pf, c.posicoes[b.id]) : 0));
  for (const alvo of ordem) {
    const p = prepararAtaque(c, f, arma, alvo.id, true, tema);
    if (p.erro) continue;
    if (p.aviso) registrar(ctx.codigo, { tipo: "sys", texto: p.aviso });
    const extra = { ...p.rolagem, id: `${p.rolagem.id}x`, extra: true, anterior: texto(r2.descricao, 600), rotulo: `${p.rolagem.rotulo} (Ataque Extra)` };
    montarAtaque(ctx, f, extra, false);
    return extra;
  }
  return null;
}

/** Resolve a rolagem pendente de `f` pela IA e, se veio o segundo golpe do Ataque Extra, resolve esse também. */
async function resolverComExtra(ctx, f) {
  let r = await resolverRolagemPendente(ctx, f, null);
  for (let i = 0; i < 2 && ctx.mesa.rolagem?.jogador === f.uid && ctx.mesa.rolagem.extra; i++) r = await resolverRolagemPendente(ctx, f, null);
  return r;
}

app.post("/api/ideias", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  if (!OPENROUTER_KEY) return erro(res, 503, "API key não configurada.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  try {
    const tema = T.temaPorId(ctx.mesa.tema);
    const arco = M.arcoEfetivo(ctx.mesa);
    const rumo = arco && !Number(ctx.mesa.arcoConcluido) ? ` Pelo menos uma delas deve aproximar o grupo do objetivo do ato atual ("${arco.atos[M.numAto(ctx.mesa.ato) - 1]?.objetivo || ""}"), sem revelar segredos.` : "";
    // semFormato: o bloco FORMATO do sistema exige "um objeto JSON" e briga com o pedido de array
    // abaixo — alguns modelos (ex.: qwen) obedeciam o FORMATO e devolviam o objeto de narração,
    // resultando em {ideias: []} (tela vazia). Sem ele, o modelo segue só o pedido de array.
    const prompt = `${M.contexto(ctx.mesa, Object.values(ctx.fichas), ctx.recentes, { semFormato: true })}\n\nO jogador de ${f.nome} pediu ajuda: sugira 3 ações úteis e diferentes para ${f.nome} agora, usando as habilidades e o jeito do personagem, no clima do tema ${tema.nome}.${rumo} Cada uma em primeira pessoa, até 15 palavras, pronta para ser dita.\nResponda SOMENTE com um array JSON de 3 strings.`;
    const r = await M.perguntar(OPENROUTER_KEY, prompt, "rapido", 2000);
    // Tolerância a formato: aceita array direto, chaves conhecidas e, por fim, qualquer array de strings do objeto.
    const bruto = Array.isArray(r) ? r
      : Array.isArray(r?.ideias) ? r.ideias
      : Array.isArray(r?.acoes) ? r.acoes
      : Array.isArray(r?.opcoes) ? r.opcoes
      : (r && typeof r === "object" ? Object.values(r).find((v) => Array.isArray(v)) || [] : []);
    const lista = bruto.filter((s) => typeof s === "string");
    res.json({ ideias: lista.slice(0, 3).map((s) => texto(s, 160)).filter(Boolean) });
  } catch (e) { erro(res, 502, msgErro(e)); }
});

// ── API: Mapa de batalha ──

/**
 * Move a ficha de quem chama no mapa do combate (só na própria vez, até o deslocamento restante).
 * Com `teleporte: true`, usa o teleporte pendente do turno (Passo Nebuloso, Porta Dimensional): vai direto à casa,
 * sem gastar deslocamento, mesmo depois da ação.
 */
app.post("/api/mover", authMw, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const x = req.body?.x, y = req.body?.y, teleporte = req.body?.teleporte === true;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return erro(res, 400, "Casa inválida.");
  const ctx = carregar(codigo, req.uid);
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (!c.mapa) return erro(res, 409, "Este combate não tem mapa.");
  if (c.pausado) return erro(res, 409, "O combate está pausado.");
  if (!R.naVez(c, req.uid)) return erro(res, 409, "Não é a sua vez.");
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente: role o dado antes de se mover.");
  const turno = turnoDe(c, req.uid);
  if (teleporte && !turno?.teleporte) return erro(res, 409, "Você não tem um teleporte para usar agora.");
  // leva 28: dá para andar antes e depois da ação, até acabar o deslocamento
  const p = ctx.mesa.processando;
  if (p && agora() - p.desde < TRAVA_MS) return erro(res, 409, "O Mestre está narrando. Espere um pouco.");
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 409, "Crie seu personagem.");
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído e não pode se mover.`);
  MP.completarPosicoes(c);
  const origem = c.posicoes[req.uid];
  if (!origem) return erro(res, 409, "Seu personagem não está no mapa.");
  if (teleporte) return teleportar(ctx, f, turno, origem, { x, y }, res);
  const d = deslocamentoDe(c, f);
  const restante = Math.max(0, d.total - d.usado);
  const plano = MP.planejarMovimento(c.mapa, MP.ocupantes(c), req.uid, origem, { x, y }, restante);
  if (!plano.ok) {
    const msg = {
      fora: "Essa casa fica fora do mapa.",
      bloqueada: "Não dá para passar por ali.",
      "sem-caminho": "Não dá para passar por ali.",
      ocupada: "Essa casa está ocupada.",
      longe: `Longe demais: você ainda tem ${MP.casas(restante)} de deslocamento.`,
    }[plano.motivo] || "Não dá para ir até lá.";
    return erro(res, 409, msg);
  }
  let chegada = { x, y }, caiu = false;
  if (plano.custo > 0) {
    // ataque de oportunidade: os inimigos de corpo a corpo que ficam para trás golpeiam (reacoes.js)
    const opc = MH.opcoesDeTurno(ctx);
    const reacao = turno?.desengajou ? { entradas: [], parada: null }          // desengajou: ninguém golpeia quem sai
      : RE.aoMoverHeroi(c, f, plano.caminho, { caDe: (h) => h.ca + (Number(opc.bonusCA(h)) || 0) + (Number(PG.efeitos(h).ca) || 0) });
    if (reacao.parada) { chegada = reacao.parada; caiu = true; }
    c.posicoes[req.uid] = { ...chegada };
    d.usado += plano.custo;
    if (reacao.entradas.length) { salvarFicha(codigo, f); registrar(codigo, ...reacao.entradas); }
    // leva 28: o chão em chamas no caminho queima uma vez
    const ate = plano.caminho.findIndex((k) => k.x === chegada.x && k.y === chegada.y);
    const fogo = SU.aoAtravessar(c, f, plano.caminho.slice(1, ate < 0 ? undefined : ate + 1), (e) => R.rolar(e).total);
    if (fogo.length) { salvarFicha(codigo, f); registrar(codigo, ...fogo.map((t) => ({ tipo: "sys", texto: t, ok: false }))); if (f.pv <= 0) caiu = true; }
    salvarMesa(codigo, { combate: c });
    broadcast(codigo, "atualizar", {});
    if (caiu) broadcast(codigo, "ficha", { uid: f.uid });
  }
  res.json({ ok: true, posicao: chegada, restante: Math.max(0, d.total - d.usado), ...(caiu ? { caiu: true } : {}) });
  // caiu no meio do caminho, ou andou depois da ação: a vez passa se não sobrou nada (a narração do turno dos inimigos vem em seguida)
  const depoisDaAcao = turno?.acaoUsada && plano.custo > 0;
  if ((caiu || depoisDaAcao) && !travar(codigo, f.uid, ctx.mesa.membros[f.uid] || f.nome)) {
    try { await talvezEncerrarTurno(ctx, f.uid); } catch (e) { console.error("[oportunidade]", e.message); } finally { destravar(codigo); }
  }
});

/** Resolve o teleporte pendente do turno: valida a casa, move, registra e, se a ação já foi feita, encerra o turno. */
async function teleportar(ctx, f, turno, origem, destino, res) {
  const codigo = ctx.codigo, c = ctx.mesa.combate, tp = turno.teleporte;
  const plano = MP.planejarTeleporte(c.mapa, MP.ocupantes(c), f.uid, origem, destino, tp);
  if (!plano.ok) {
    const msg = {
      fora: "Essa casa fica fora do mapa.",
      mesma: "Escolha outra casa para reaparecer.",
      bloqueada: "Não dá para reaparecer ali.",
      ocupada: "Essa casa está ocupada.",
      longe: `Longe demais: o teleporte alcança até ${MP.casas(tp.casas)}.`,
      "sem-visao": "Você precisa enxergar a casa de destino.",
    }[plano.motivo] || "Não dá para reaparecer ali.";
    return erro(res, 409, msg);
  }
  const encerrar = turno.acaoUsada;
  if (encerrar && !travarOuRecusar(ctx, f, res)) return;
  try {
    c.posicoes[f.uid] = { x: destino.x, y: destino.y };
    delete turno.teleporte;
    salvarMesa(codigo, { combate: c });
    registrar(codigo, { tipo: "sys", texto: `${f.nome} reaparece em ${MP.rotulo(destino)}.`,
      dados: { efeito: { tipo: "teleporte", de: f.nome, para: f.nome, chegada: true } } });
    broadcast(codigo, "atualizar", {});
    if (encerrar) await talvezEncerrarTurno(ctx, f.uid);
    const d = deslocamentoDe(c, f);
    res.json({ ok: true, posicao: { x: destino.x, y: destino.y }, restante: Math.max(0, d.total - d.usado), teleporte: true });
  } catch (e) { console.error("[teleporte]", e); erro(res, 502, msgErro(e)); }
  finally { if (encerrar) destravar(codigo); }
}

// ── API: Troca de arma ──

/**
 * As armas do inventário (as que a classe usa em `opcoes`, as outras em `semProficiencia`), com bônus e dano do
 * personagem; as armas de cada um do grupo (para enviar ou trocar) e as propostas de troca que envolvem o jogador.
 */
app.get("/api/mesa/:codigo/armas", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const ctx = carregar(codigo, req.uid);
  const f = ctx?.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  const idioma = M.idiomaValido(req.get("x-idioma"));
  const grupo = Object.values(ctx.fichas).filter((o) => o.uid !== req.uid).map((o) => {
    const emMaos = R.armasEquipadas(o).map((e) => R.chave(e.ataque.nome));
    return {
      uid: o.uid, nome: o.nome, classe: o.classe,
      armas: R.armasDoInventario(o).map((x) => ({ item: x.item.nome, base: x.arma.nome, raridade: x.item.raridade || "comum",
        especial: R.textoDaArmaEspecial(x.especial, idioma), qtd: x.item.qtd, emMaos: emMaos.includes(R.chave(x.item.nome)),
        serveParaMim: C.proficienteEmArma(f.classe, x.arma) })),
    };
  });
  res.json({ ...R.opcoesDeArmas(f, idioma), grupo, trocas: trocasPublicas(ctx.mesa, req.uid, ctx.fichas), entregar: motivoSemEntrega(ctx.mesa) });
});

// ── API: Entregar e trocar armas entre jogadores (fora de combate) ──

/** Propostas de troca valem por 1 hora; cada jogador tem no máximo uma em aberto. */
const TROCA_VALIDADE_MS = 60 * 60 * 1000;
function trocasDaMesa(mesa) {
  const lista = Array.isArray(mesa?.trocas) ? mesa.trocas : json(mesa?.trocas);
  return (Array.isArray(lista) ? lista : []).filter((t) => t && agora() - (Number(t.em) || 0) < TROCA_VALIDADE_MS);
}
/** As propostas que envolvem `uid`, com os nomes dos personagens. */
function trocasPublicas(mesa, uid, fichas) {
  const nome = (u) => fichas?.[u]?.nome || "";
  return trocasDaMesa(mesa).filter((t) => t.de === uid || t.para === uid)
    .map((t) => ({ id: t.id, de: t.de, deNome: nome(t.de), para: t.para, paraNome: nome(t.para), oferece: t.oferece, pede: t.pede, minha: t.de === uid }));
}
/** Por que não dá para entregar ou trocar armas agora ("" = dá). */
function motivoSemEntrega(mesa) {
  if (mesa.fase !== "jogo") return "A aventura ainda não começou.";
  if (mesa.combate) return "Em combate não dá: entregue ou troque armas depois da luta.";
  if (mesa.rolagem) return "Há uma rolagem pendente.";
  const p = mesa.processando;
  if (p && agora() - p.desde < TRAVA_MS) return "Espere o Mestre terminar de narrar.";
  return "";
}
/** Mesa carregada, ficha do jogador e a do outro personagem; responde o erro e devolve null se algo não vale. */
function prepararEntrega(req, res, outroUid) {
  const codigo = mesaDoMembro(req, res); if (!codigo) return null;
  const ctx = carregar(codigo, req.uid);
  const f = ctx?.fichas[req.uid];
  if (!f) { erro(res, 400, "Crie seu personagem."); return null; }
  const motivo = motivoSemEntrega(ctx.mesa);
  if (motivo) { erro(res, 409, motivo); return null; }
  if (outroUid === undefined) return { codigo, ctx, f };
  const outro = ctx.fichas[texto(outroUid, 80)];
  if (!outro || outro.uid === f.uid) { erro(res, 400, "Escolha alguém do grupo."); return null; }
  return { codigo, ctx, f, outro };
}

/** Envia uma arma do inventário para outro personagem do grupo ({ para: uid, item }). */
app.post("/api/enviar-arma", authMw, (req, res) => {
  const p = prepararEntrega(req, res, req.body?.para); if (!p) return;
  const { codigo, f, outro } = p;
  const r = R.entregarArma(f, outro, texto(req.body?.item, 40));
  if (r.erro) return erro(res, 409, r.erro);
  salvarFicha(codigo, R.normalizarFicha(f, f.uid));
  salvarFicha(codigo, R.normalizarFicha(outro, outro.uid));
  registrar(codigo, { tipo: "sys", texto: `${f.nome} entrega ${r.item} a ${outro.nome}.`, ok: true });
  CQ?.dar(f.uid, "generoso", codigo, f.nome);
  broadcast(codigo, "ficha", { uid: f.uid });
  broadcast(codigo, "ficha", { uid: outro.uid });
  broadcast(codigo, "atualizar", {});
  res.json({ ok: true, item: r.item, desarmou: r.desarmou });
});

// ── Peças de equipamento (capacete, botas, companheiro...): vestir e tirar fora de combate; dar a alguém do grupo ──
const EQ = require("./equipamentos");

/** Ficha pronta para trocar de roupa: fora de combate, sem rolagem e sem o Mestre narrando. */
function prepararVestir(req, res) {
  const codigo = mesaDoMembro(req, res); if (!codigo) return null;
  const ctx = carregar(codigo, req.uid);
  const f = ctx?.fichas[req.uid];
  if (!f) { erro(res, 400, "Crie seu personagem."); return null; }
  if (ctx.mesa.combate) { erro(res, 409, "Troque de equipamento fora do combate."); return null; }
  if (ctx.mesa.rolagem) { erro(res, 409, "Há uma rolagem pendente."); return null; }
  const p = ctx.mesa.processando;
  if (p && agora() - p.desde < TRAVA_MS) { erro(res, 409, "O Mestre está narrando. Espere um pouco."); return null; }
  return { codigo, ctx, f };
}

/** Veste uma peça do inventário ({ item }); a que estava no mesmo espaço volta para o inventário. */
app.post("/api/equipar", authMw, (req, res) => {
  const p = prepararVestir(req, res); if (!p) return;
  const { codigo, f } = p;
  const r = EQ.equipar(f, texto(req.body?.item, 40));
  if (r.erro) return erro(res, 409, r.erro);
  const nova = R.normalizarFicha(f, f.uid);
  salvarFicha(codigo, nova);
  registrar(codigo, { tipo: "sys", texto: r.antes ? `${f.nome} troca ${r.antes} por ${r.depois}.` : `${f.nome} veste ${r.depois}.` });
  broadcast(codigo, "ficha", { uid: f.uid });
  res.json({ ok: true, antes: r.antes, depois: r.depois, equipados: nova.equipados || {}, bonusEquipamento: nova.bonusEquipamento || null });
});

/** Tira a peça de um espaço ({ espaco }); ela fica no inventário. */
app.post("/api/desequipar", authMw, (req, res) => {
  const p = prepararVestir(req, res); if (!p) return;
  const { codigo, f } = p;
  const r = EQ.desequipar(f, texto(req.body?.espaco, 20));
  if (r.erro) return erro(res, 409, r.erro);
  const nova = R.normalizarFicha(f, f.uid);
  salvarFicha(codigo, nova);
  registrar(codigo, { tipo: "sys", texto: `${f.nome} tira ${r.antes}.` });
  broadcast(codigo, "ficha", { uid: f.uid });
  res.json({ ok: true, antes: r.antes, equipados: nova.equipados || {}, bonusEquipamento: nova.bonusEquipamento || null });
});

/** Envia uma peça do inventário para outro personagem ({ para: uid, item }); se era a única vestida, sai do corpo. */
app.post("/api/enviar-peca", authMw, (req, res) => {
  const p = prepararEntrega(req, res, req.body?.para); if (!p) return;
  const { codigo, f, outro } = p;
  const item = R.itemDaFicha(f, texto(req.body?.item, 40));
  if (!item || !EQ.pecaDoItem(item)) return erro(res, 409, "Você não tem essa peça no inventário.");
  outro.inventario = Array.isArray(outro.inventario) ? outro.inventario : [];
  const igual = R.itemDaFicha(outro, item.nome);
  if (igual ? igual.qtd >= R.MAX_QTD : outro.inventario.length >= R.MAX_ITENS) return erro(res, 409, `O inventário de ${outro.nome} está cheio.`);
  const copia = { ...item, qtd: 1, peca: { ...item.peca } };
  item.qtd -= 1;
  if (item.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== item);     // a peça vestida sai junto (normalizar limpa)
  if (igual) igual.qtd += 1;
  else outro.inventario.push(copia);
  salvarFicha(codigo, R.normalizarFicha(f, f.uid));
  salvarFicha(codigo, R.normalizarFicha(outro, outro.uid));
  registrar(codigo, { tipo: "sys", texto: `${f.nome} entrega ${copia.nome} a ${outro.nome}.`, ok: true });
  CQ?.dar(f.uid, "generoso", codigo, f.nome);
  broadcast(codigo, "ficha", { uid: f.uid });
  broadcast(codigo, "ficha", { uid: outro.uid });
  res.json({ ok: true, item: copia.nome });
});

/**
 * Dá qualquer item do inventário a outro personagem ({ para: uid, item, qtd }) — leva 27, o menu "⋮" do inventário.
 * A arma na mão e a peça vestida (a última unidade) ficam: troque ou tire antes. O item da história também pode ir.
 */
app.post("/api/dar-item", authMw, (req, res) => {
  const p = prepararEntrega(req, res, req.body?.para); if (!p) return;
  const { codigo, f, outro } = p;
  const item = R.itemDaFicha(f, texto(req.body?.item, 40));
  if (!item) return erro(res, 409, "Você não tem esse item.");
  const pedido = Number(req.body?.qtd);
  const qtd = Number.isInteger(pedido) && pedido >= 1 ? Math.min(pedido, item.qtd) : 1;
  if (qtd >= item.qtd && R.armasEquipadas(f).some((e) => R.chave(e.ataque.nome) === R.chave(item.nome))) return erro(res, 409, `${item.nome} está em suas mãos: troque de arma antes.`);
  if (qtd >= item.qtd && Object.values(f.equipados || {}).some((n) => R.chave(n) === R.chave(item.nome))) return erro(res, 409, `Você está vestindo ${item.nome}: tire antes.`);
  outro.inventario = Array.isArray(outro.inventario) ? outro.inventario : [];
  const igual = R.itemDaFicha(outro, item.nome);
  if (igual ? igual.qtd + qtd > R.MAX_QTD : outro.inventario.length >= R.MAX_ITENS) return erro(res, 409, `O inventário de ${outro.nome} está cheio.`);
  const copia = JSON.parse(JSON.stringify({ ...item, qtd }));
  item.qtd -= qtd;
  if (item.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== item);
  if (igual) igual.qtd += qtd;
  else outro.inventario.push(copia);
  f.equipamento = R.equipamentoDerivado(f.inventario);
  outro.equipamento = R.equipamentoDerivado(outro.inventario);
  salvarFicha(codigo, R.normalizarFicha(f, f.uid));
  salvarFicha(codigo, R.normalizarFicha(outro, outro.uid));
  registrar(codigo, { tipo: "sys", texto: `${f.nome} entrega ${qtd > 1 ? `${qtd}× ` : ""}${copia.nome} a ${outro.nome}.`, ok: true });
  CQ?.dar(f.uid, "generoso", codigo, f.nome);
  broadcast(codigo, "ficha", { uid: f.uid });
  broadcast(codigo, "ficha", { uid: outro.uid });
  res.json({ ok: true, item: copia.nome, qtd });
});

/** Propõe trocar uma arma sua por uma do outro ({ para: uid, oferece, pede }); o outro aceita ou recusa. */
app.post("/api/propor-troca", authMw, (req, res) => {
  const p = prepararEntrega(req, res, req.body?.para); if (!p) return;
  const { codigo, ctx, f, outro } = p;
  const meu = R.armasDoInventario(f).find((x) => R.chave(x.item.nome) === R.chave(req.body?.oferece));
  if (!meu) return erro(res, 409, "Você não tem essa arma no inventário.");
  const dele = R.armasDoInventario(outro).find((x) => R.chave(x.item.nome) === R.chave(req.body?.pede));
  if (!dele) return erro(res, 409, `${outro.nome} não tem essa arma.`);
  const t = { id: `t${agora().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, de: f.uid, para: outro.uid, oferece: meu.item.nome, pede: dele.item.nome, em: agora() };
  const lista = trocasDaMesa(ctx.mesa).filter((x) => x.de !== f.uid);        // a nova substitui a anterior do mesmo jogador
  salvarMesa(codigo, { trocas: [...lista, t].slice(-20) });
  registrar(codigo, { tipo: "sys", texto: `${f.nome} propõe a ${outro.nome}: ${t.oferece} por ${t.pede}.` });
  broadcast(codigo, "atualizar", {});
  res.json({ ok: true, troca: trocasPublicas({ trocas: [t] }, f.uid, ctx.fichas)[0] });
});

/** Responde a uma proposta ({ id, aceitar }). Quem propôs pode desistir mandando aceitar: false. */
app.post("/api/responder-troca", authMw, (req, res) => {
  const p = prepararEntrega(req, res); if (!p) return;
  const { codigo, ctx, f } = p;
  const lista = trocasDaMesa(ctx.mesa);
  const t = lista.find((x) => x.id === texto(req.body?.id, 40) && (x.para === f.uid || x.de === f.uid));
  if (!t) return erro(res, 409, "Essa proposta não vale mais.");
  const restantes = lista.filter((x) => x !== t);
  const a = ctx.fichas[t.de], b = ctx.fichas[t.para];
  if (req.body?.aceitar !== true || t.de === f.uid || !a || !b) {
    salvarMesa(codigo, { trocas: restantes });
    if (a && b) registrar(codigo, { tipo: "sys", texto: t.de === f.uid ? `${a.nome} desiste da troca com ${b.nome}.` : `${b.nome} recusa a troca com ${a.nome}.` });
    broadcast(codigo, "atualizar", {});
    return res.json({ ok: true, trocou: false });
  }
  const r = R.trocarArmasEntre(a, t.oferece, b, t.pede);
  if (r.erro) {
    salvarMesa(codigo, { trocas: restantes });
    broadcast(codigo, "atualizar", {});
    return erro(res, 409, r.erro);
  }
  salvarFicha(codigo, R.normalizarFicha(a, a.uid));
  salvarFicha(codigo, R.normalizarFicha(b, b.uid));
  salvarMesa(codigo, { trocas: restantes });
  registrar(codigo, { tipo: "sys", texto: `${a.nome} e ${b.nome} trocam: ${t.oferece} por ${t.pede}.`, ok: true });
  broadcast(codigo, "ficha", { uid: a.uid });
  broadcast(codigo, "ficha", { uid: b.uid });
  broadcast(codigo, "atualizar", {});
  res.json({ ok: true, trocou: true });
});

/** Mexer nas armas agora? Em combate, só na sua vez e uma vez por turno. Devolve { f, turno } ou null (já respondeu). */
async function podeMexerNasArmas(ctx, req, res) {
  const f = ctx.fichas[req.uid];
  if (!f) { erro(res, 400, "Crie seu personagem."); return null; }
  const c = ctx.mesa.combate;
  let turno = null;
  if (c) {
    if (ctx.mesa.rolagem) { erro(res, 409, "Há uma rolagem pendente."); return null; }
    if (!(await conferirVez(ctx, req.uid, res))) return null;
    turno = turnoDe(c, req.uid);
    if (turno?.armaTrocada) { erro(res, 409, "Você já trocou de arma neste turno."); return null; }
    if (f.pv <= 0) { erro(res, 409, `${f.nome} está caído.`); return null; }
  }
  const p = ctx.mesa.processando;
  if (p && agora() - p.desde < TRAVA_MS) { erro(res, 409, "O Mestre está narrando. Espere um pouco."); return null; }
  return { f, turno };
}

const juntarNomes = (lista) => (lista.length > 1 ? `${lista.slice(0, -1).join(", ")} e ${lista[lista.length - 1]}` : lista[0] || "");

/**
 * Põe uma arma do inventário nas mãos, respeitando a proficiência da classe. Leva 29: { para, mao: "principal" | "outra" }
 * — a arma vai para o seu conjunto (corpo a corpo ou à distância) e o que estava naquela mão volta ao inventário.
 * App antigo: { de, para } troca uma pela outra; sem `de`, empunha mais uma se couber.
 * Fora de combate, à vontade; em combate, só na sua vez e uma vez por turno (não gasta a ação).
 */
app.post("/api/trocar-arma", authMw, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const de = texto(req.body?.de, 40), para = texto(req.body?.para, 40);
  const mao = req.body?.mao == null ? null : texto(req.body.mao, 12);
  if (!para) return erro(res, 400, "Escolha a arma.");
  const ctx = carregar(codigo, req.uid);
  const ok = await podeMexerNasArmas(ctx, req, res); if (!ok) return;
  const { f, turno } = ok;
  const r = R.trocarArma(f, de, para, mao);
  if (r.erro) return erro(res, 409, r.erro);
  salvarFicha(codigo, R.normalizarFicha(f, f.uid));     // a arma que saiu das mãos fica no inventário
  if (turno) marcarTurno(codigo, f.uid, "armaTrocada");
  const g = r.guardadas || [];
  registrar(codigo, { tipo: "sys", texto: g.length > 1 ? `${f.nome} guarda ${juntarNomes(g)} e empunha ${r.depois}.`
    : r.antes ? `${f.nome} troca ${r.antes} por ${r.depois}.` : `${f.nome} empunha ${r.depois}.` });
  broadcast(codigo, "ficha", { uid: f.uid });
  broadcast(codigo, "atualizar", {});
  const nova = ctx.fichas[req.uid] ? R.normalizarFicha(f, f.uid) : f;
  res.json({ ok: true, antes: r.antes, depois: r.depois, guardadas: g, ataques: f.ataques, maos: nova.maos || null });
});

/** Leva 29: tira uma arma das mãos ({ nome }); ela volta para o inventário. Mesmas regras da troca (uma por turno). */
app.post("/api/guardar-arma", authMw, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const nome = texto(req.body?.nome, 40);
  if (!nome) return erro(res, 400, "Escolha a arma.");
  const ctx = carregar(codigo, req.uid);
  const ok = await podeMexerNasArmas(ctx, req, res); if (!ok) return;
  const { f, turno } = ok;
  const r = R.guardarArma(f, nome);
  if (r.erro) return erro(res, 409, r.erro);
  const nova = R.normalizarFicha(f, f.uid);
  salvarFicha(codigo, nova);
  if (turno) marcarTurno(codigo, f.uid, "armaTrocada");
  registrar(codigo, { tipo: "sys", texto: `${f.nome} guarda ${r.guardada}.` });
  broadcast(codigo, "ficha", { uid: f.uid });
  broadcast(codigo, "atualizar", {});
  res.json({ ok: true, guardada: r.guardada, ataques: nova.ataques, maos: nova.maos || null });
});

// ── API: Turno em etapas, magias, itens e evolução ──

/** Trava o Mestre para a rota; devolve true se travou (senão a resposta 409 já foi enviada). */
function travarOuRecusar(ctx, f, res) {
  const msg = travar(ctx.codigo, f.uid, ctx.mesa.membros[f.uid] || f.nome);
  if (msg) { erro(res, 409, msg); return false; }
  return true;
}

/** A casa ({x, y}) que o app mandou, ou null se veio estranha. */
const casaDoPedido = (k) => (k && Number.isInteger(k.x) && Number.isInteger(k.y) ? { x: k.x, y: k.y } : null);

/**
 * Etapa 2 do turno: atacar com um ataque da ficha ou conjurar uma magia da ficha (lista fechada).
 * Ataque e magia de dano criam a rolagem pendente (a narração vem depois do dado); cura e utilidade
 * se resolvem aqui e o Mestre narra numa frase. Fora de alcance ou sem mana: 409 sem gastar a ação.
 */
app.post("/api/acao-combate", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const tipo = req.body?.tipo, nome = texto(req.body?.nome, 40), alvoPedido = texto(req.body?.alvo, 40);
  const centro = casaDoPedido(req.body?.centro);   // magia de área: a casa escolhida no mapa
  if (tipo !== "ataque" && tipo !== "magia") return erro(res, 400, "Tipo de ação inválido: use \"ataque\" ou \"magia\".");
  if (!nome) return erro(res, 400, "Escolha o ataque ou a magia.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente.");
  if (!(await conferirVez(ctx, req.uid, res))) return;
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const turno = turnoDe(c, req.uid);

  const tema = ctx.mesa.tema;
  let arma = null, magia = null;
  if (tipo === "ataque") {
    arma = ataquePorNome(f, nome, tema, true);
    if (!arma) return erro(res, 409, "Esse ataque não está na sua ficha.");
    const tec = C.tecnicaDoCatalogo(arma.nome);
    if (tec?.util) return usarTecnicaDeEfeito(ctx, f, tec, alvoPedido, res);     // Passo do Vento, Defesa Paciente...
  } else {
    magia = magiaPorNome(f, nome, tema);
    if (!magia) return erro(res, 409, "Essa magia não está na sua ficha.");
  }
  // Magia de ação bônus (Passo Nebuloso) não gasta a ação; como no D&D, no mesmo turno só um truque como ação.
  const tp = magia && C.magiaDoCatalogo(magia.nome)?.teleporte;
  const bonus = !!tp?.bonus;
  if (bonus) {
    if (turno.bonusUsada) return erro(res, 409, "Você já usou sua ação bônus neste turno.");
    if (turno.magiaNivelada && magia.circulo > 0) return erro(res, 409, "Depois de conjurar uma magia com a ação, só um truque como ação bônus.");
  } else {
    if (turno.acaoUsada) return erro(res, 409, "Você já fez sua ação neste turno.");
    if (magia && turno.bonusMagia && magia.circulo > 0) return erro(res, 409, "Depois de uma magia de ação bônus, só um truque como ação neste turno.");
  }
  if (magia) {
    if (magia.custo > f.mana) return erro(res, 409, msgSemMana(magia, f, tema));
    if (magia.tipo === "dano") arma = armaDaMagia(f, magia);
  }
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    if (arma) {
      // fogo amigo só com a casa escolhida no app novo, que mostrou o aviso antes de lançar
      const p = prepararAtaque(c, f, arma, alvoPedido, true, tema, centro, centro && ctx.mesa.fogoAmigo !== 0 ? ctx.fichas : null);
      if (p.erro) return erro(res, 409, p.erro);
      turno.acaoUsada = true;
      if (magia && magia.circulo > 0) turno.magiaNivelada = true;
      if (!magia) turno.ataqueArma = arma.nome;                            // leva 28: a segunda arma golpeia depois desta
      const alvo = c.inimigos.find((i) => i.id === p.rolagem.alvo);
      const zona = p.rolagem.area?.todos ? p.rolagem.area : null;
      registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: zona && zona.forma === "aura" ? `Conjura ${noTema(tema, magia.nome)} em volta de si.`
        : zona && centro ? `Conjura ${noTema(tema, magia.nome)} na casa ${MP.rotulo(zona.ponto)}.`
        : magia ? `Conjura ${noTema(tema, magia.nome)} em ${alvo.nome}.` : `Ataca ${alvo.nome} com ${noTema(tema, arma.nome)}.` });
      if (p.aviso) registrar(codigo, { tipo: "sys", texto: p.aviso });
      if (p.avisoArea) registrar(codigo, { tipo: "sys", texto: p.avisoArea });
      if (p.avisoAliados) registrar(codigo, { tipo: "sys", texto: p.avisoAliados });
      if (magia) f.mana -= magia.custo;
      montarAtaque(ctx, f, p.rolagem, !!magia);
      salvarMesa(codigo, { combate: c, rolagem: p.rolagem });
      ganharXp(ctx, f, xpPorAcao());
      broadcast(codigo, "atualizar", {});
      return res.json({ ok: true, rolagem: p.rolagem });
    }
    // cura ou utilidade: sem rolagem
    // Teleporte só vale com mapa; sem mapa, fica a narração do Mestre.
    const comMapa = tp && c.mapa && c.posicoes?.[f.uid];
    const r = await conjurarSemRolagem(ctx, f, magia, alvoPedido, comMapa ? tp : null, centro);
    if (r.erro) return erro(res, 409, r.erro);
    marcarTurno(codigo, f.uid, {
      ...(bonus ? { bonusUsada: true, bonusMagia: magia.circulo > 0 } : { acaoUsada: true, ...(magia.circulo > 0 ? { magiaNivelada: true } : {}) }),
      ...(comMapa ? { teleporte: { casas: tp.casas, visao: !!tp.visao } } : {}),
    });
    await talvezEncerrarTurno(ctx, f.uid);
    res.json({ ok: true, ...(r.cura != null ? { cura: r.cura } : {}), ...(comMapa ? { teleporte: { casas: tp.casas, visao: !!tp.visao } } : {}) });
  } catch (e) { console.error("[acao-combate]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/**
 * Técnica de efeito (leva 25: Passo do Vento, Defesa Paciente, Integridade Corporal): sem rolagem, gasta a ação
 * ou a ação bônus (campo `util.bonus` do catálogo) e o Mestre narra numa frase.
 */
async function usarTecnicaDeEfeito(ctx, f, tec, alvoPedido, res) {
  const codigo = ctx.codigo, c = ctx.mesa.combate, turno = turnoDe(c, f.uid);
  const bonus = !!tec.util.bonus;
  if (bonus ? turno.bonusUsada : turno.acaoUsada) return erro(res, 409, bonus ? "Você já usou sua ação bônus neste turno." : "Você já fez sua ação neste turno.");
  const plano = EF.planejarUtilidade(ctx, f, tec, alvoPedido, { alvoDeCura, deslocamentoDe });
  if (plano.erro) return erro(res, 409, plano.erro);
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    const nomeT = noTema(ctx.mesa.tema, tec.nome);
    registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: `Usa ${nomeT}.`,
      dados: { efeito: { tipo: AN.efeitoDaMagia({ nome: tec.nome, tipo: "utilidade" }), de: f.nome, para: f.nome, nome: nomeT } } });
    const r = plano.aplicar();
    for (const l of r.linhas) registrar(codigo, { tipo: "sys", texto: l, ok: true });
    salvarFicha(codigo, f);
    for (const x of r.mudadas) if (x !== f && x.uid) salvarFicha(codigo, x);
    salvarMesa(codigo, { combate: c });
    marcarTurno(codigo, f.uid, bonus ? { bonusUsada: true } : { acaoUsada: true });
    ganharXp(ctx, f, xpPorAcao());
    await narrarCurto(ctx, f.uid, `${f.nome} (id ${f.uid}) usa ${nomeT}. O código já aplicou: ${r.linhas.join(" ")} Narre em uma frase, sem dano nem cura a mais.`);
    if (!bonus) await talvezEncerrarTurno(ctx, f.uid);
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true, efeito: r.linhas, ...(r.cura != null ? { cura: r.cura } : {}) });
  } catch (e) { console.error("[tecnica]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
}

/**
 * Ação de raça no combate (leva 25): Orc "agressivo" (ação bônus: +3 casas), Draconato "sopro" (ação, uma vez por
 * combate: cone de 3 casas) e Gnomo "ilusao" (ação bônus, uma vez por combate: −2 no acerto de um inimigo).
 */
app.post("/api/acao-racial", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const tipo = texto(req.body?.tipo, 20), alvoPedido = texto(req.body?.alvo, 40), centro = casaDoPedido(req.body?.centro);
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente.");
  if (!(await conferirVez(ctx, req.uid, res))) return;
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const def = EF.ACOES_RACIAIS[f.raca];
  if (!def || def.id !== tipo) return erro(res, 409, "Sua raça não tem essa ação.");
  const turno = turnoDe(c, req.uid);
  if (def.bonus ? turno.bonusUsada : turno.acaoUsada) return erro(res, 409, def.bonus ? "Você já usou sua ação bônus neste turno." : "Você já fez sua ação neste turno.");
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    const r = EF.acaoRacial(ctx, f, tipo, alvoPedido, { deslocamentoDe, centro });
    if (r.erro) return erro(res, 409, r.erro);
    const nomeA = idiomaDe(req) === "en" ? def.nomeEn : def.nome;
    registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: `Usa ${def.nome}.` });
    for (const l of r.linhas) registrar(codigo, { tipo: "sys", texto: l, ok: true });
    if (r.rolagem) registrar(codigo, { tipo: "roll", texto: r.rolagem.texto, ok: true, dados: r.rolagem.dados });
    salvarFicha(codigo, f);
    for (const x of r.mudadas) if (x !== f && x.uid) salvarFicha(codigo, x);
    salvarMesa(codigo, { combate: c });
    marcarTurno(codigo, f.uid, def.bonus ? { bonusUsada: true } : { acaoUsada: true });
    ganharXp(ctx, f, xpPorAcao());
    await narrarCurto(ctx, f.uid, `${f.nome} (id ${f.uid}) usa ${def.nome}. O código já resolveu: ${[...r.linhas, r.rolagem?.texto].filter(Boolean).join(" ")} Narre em uma frase, sem mudar os números.`);
    if (!def.bonus) await talvezEncerrarTurno(ctx, f.uid);
    else if (R.combateAcabou(json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate), ctx.fichas)) await avancarCombate(ctx, f.uid);
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true, acao: nomeA });
  } catch (e) { console.error("[acao-racial]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/**
 * Ação tática da vez (combate tático, tatica.js): esquivar, disparada, desengajar ou ajudar ({ tipo, alvo? }).
 * Gasta a ação do turno, sem dado e sem IA (o diário diz o que mudou). Disparada e desengajar deixam andar depois.
 */
app.post("/api/acao-tatica", authMw, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const tipo = texto(req.body?.tipo, 20), alvoPedido = texto(req.body?.alvo, 40);
  if (!TT.ACOES.includes(tipo)) return erro(res, 400, "Ação tática desconhecida.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente.");
  if (!(await conferirVez(ctx, req.uid, res))) return;
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const turno = turnoDe(c, req.uid);
  if (c.mapa) MP.completarPosicoes(c);
  const plano = TT.planejar(tipo, f, { c, turno, alvoPedido, fichas: ctx.fichas }, { distancia: MP.distancia, deslocamentoDe, deslocamentoBase: MP.deslocamentoBase,
    aplicarStatus: require("./melhorias").aplicarStatus, casas: MP.casas,
    livre: (casa) => casaLivre(c, casa), rotulo: MP.rotulo, d20: () => R.d(20), fora: MO.foraDeCombate,
    aoEntrar: (inimigo, casa) => SU.aoAtravessar(c, inimigo, [casa], (e) => R.rolar(e).total) });   // empurrado para o fogo
  if (plano.erro) return erro(res, 409, plano.erro);
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    const linhas = plano.aplicar();
    registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: TEXTO_TATICA[tipo] });
    for (const l of linhas) registrar(codigo, { tipo: "sys", texto: l, ok: true });
    salvarFicha(codigo, f);
    if (plano.aliado) salvarFicha(codigo, plano.aliado);                 // levantar: o aliado volta com 1 PV
    salvarMesa(codigo, { combate: c });
    ganharXp(ctx, f, xpPorAcao());
    if (TT.ACOES_BONUS.includes(tipo)) {                                // empurrar é ação bônus: a ação segue livre
      if (R.combateAcabou(c, ctx.fichas)) await avancarCombate(ctx, f.uid);
      else await talvezEncerrarTurno(ctx, f.uid);
    } else await talvezEncerrarTurno(ctx, f.uid);
    broadcast(codigo, "atualizar", {});
    broadcast(codigo, "ficha", { uid: f.uid });
    if (plano.aliado) broadcast(codigo, "ficha", { uid: plano.aliado.uid });
    const d = c.mapa ? deslocamentoDe(c, f) : null;
    res.json({ ok: true, tipo, ...(d ? { restante: Math.max(0, d.total - d.usado) } : {}) });
  } catch (e) { console.error("[acao-tatica]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});
const TEXTO_TATICA = { esquivar: "Esquiva.", disparada: "Dispara.", desengajar: "Desengaja.", ajudar: "Ajuda um aliado.",
  levantar: "Levanta um aliado.", empurrar: "Empurra um inimigo." };

/**
 * Golpe com a segunda arma (leva 28, ação bônus): depois de atacar com uma arma de corpo a corpo, golpeia com a
 * outra que empunha ({ alvo }). O dano não leva o modificador. Cria a rolagem pendente, como o ataque da ação.
 */
app.post("/api/ataque-bonus", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const alvoPedido = texto(req.body?.alvo, 40);
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente.");
  if (!(await conferirVez(ctx, req.uid, res))) return;
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const turno = turnoDe(c, req.uid);
  if (turno.bonusUsada) return erro(res, 409, "Você já usou sua ação bônus neste turno.");
  if (!turno.acaoUsada || !turno.ataqueArma) return erro(res, 409, "Primeiro ataque com uma arma; depois a outra mão golpeia.");
  const arma = AX.segundaArma(f, turno.ataqueArma, MP.alcanceDoAtaque);
  if (!arma) return erro(res, 409, "Para golpear com a outra mão, leve uma arma de uma mão em cada mão, do mesmo jeito que atacou (corpo a corpo ou à distância).");
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    const tema = ctx.mesa.tema;
    const p = prepararAtaque(c, f, arma, alvoPedido, true, tema);
    if (p.erro) return erro(res, 409, p.erro);
    turno.bonusUsada = true;
    const rolagem = { ...p.rolagem, segundaArma: true, rotulo: `${p.rolagem.rotulo} (segunda arma)` };
    const alvo = c.inimigos.find((i) => i.id === rolagem.alvo);
    registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: `Golpeia ${alvo?.nome || "o alvo"} com ${noTema(tema, arma.nome)} na outra mão.` });
    if (p.aviso) registrar(codigo, { tipo: "sys", texto: p.aviso });
    montarAtaque(ctx, f, rolagem, false);
    salvarMesa(codigo, { combate: c, rolagem });
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true, rolagem });
  } catch (e) { console.error("[ataque-bonus]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/** As reações automáticas da ficha (leva 28): { escudo, contramagica }, cada uma "sempre" ou "nunca". */
app.post("/api/reacoes", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  const atual = { ...(f.reacoes || {}) };
  for (const k of R.REACOES) {
    const v = req.body?.[k];
    if (v === undefined) continue;
    if (v !== "sempre" && v !== "nunca") return erro(res, 400, "Use \"sempre\" ou \"nunca\".");
    atual[k] = v;
  }
  const r = R.reacoesValidas(atual);
  if (r) f.reacoes = r; else delete f.reacoes;
  salvarFicha(codigo, f);
  broadcast(codigo, "ficha", { uid: f.uid });
  res.json({ ok: true, reacoes: { escudo: RM.regra(f, "escudo"), contramagica: RM.regra(f, "contramagica") } });
});

/** Conjurar fora de combate: só cura e utilidade (mesmo corpo da ação de combate, sem as regras de turno). */
app.post("/api/usar-magia", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const nome = texto(req.body?.nome, 40), alvoPedido = texto(req.body?.alvo, 40);
  if (!nome) return erro(res, 400, "Escolha a magia.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  if (ctx.mesa.combate) return erro(res, 409, "Em combate, conjure na sua vez, como a ação do turno.");
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const magia = magiaPorNome(f, nome, ctx.mesa.tema);
  if (!magia) return erro(res, 409, "Essa magia não está na sua ficha.");
  if (magia.tipo === "dano") return erro(res, 409, "Magia de dano só no combate.");
  if (magia.custo > f.mana) return erro(res, 409, msgSemMana(magia, f, ctx.mesa.tema));
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    const r = await conjurarSemRolagem(ctx, f, magia, alvoPedido);
    if (r.erro) return erro(res, 409, r.erro);
    broadcast(codigo, "ficha", { uid: f.uid });
    res.json({ ok: true, ...(r.cura != null ? { cura: r.cura } : {}) });
  } catch (e) { console.error("[usar-magia]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/**
 * Etapa 3 do turno (ou a qualquer hora fora de combate): usar uma poção ou item rápido do inventário.
 * "cura NdM+K" o servidor aplica; os outros itens rápidos são gastos e o Mestre narra o efeito numa frase.
 */
app.post("/api/usar-item", authMw, limiteIA, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const nome = texto(req.body?.item, 40), alvoPedido = texto(req.body?.alvo, 40);
  if (!nome) return erro(res, 400, "Escolha o item.");
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  if (ctx.mesa.fase !== "jogo") return erro(res, 409, "A aventura ainda não começou.");
  const item = R.itemDaFicha(f, nome);
  if (!item) return erro(res, 409, "Você não tem esse item.");
  if (!R.TIPOS_RAPIDOS.includes(item.tipo)) return erro(res, 409, `${item.nome} não é poção nem item rápido.`);
  const c = ctx.mesa.combate;
  let turno = null;
  if (c) {
    if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente.");
    if (!(await conferirVez(ctx, req.uid, res))) return;
    turno = turnoDe(c, req.uid);
    if (turno.itemUsado) return erro(res, 409, "Você já usou um item neste turno.");
  }
  if (f.pv <= 0) return erro(res, 409, `${f.nome} está caído.`);
  const a = alvoDeCura(ctx, f, alvoPedido, "corpo");       // poção em aliado: só ao lado (no mapa)
  if (a.erro) return erro(res, 409, a.erro.replace("Esse aliado", "Esse alvo"));
  const alvo = a.alvo;
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    gastarItem(f, item, 1);
    let cura = null;
    const em = alvo.uid !== f.uid ? ` em ${alvo.nome}` : "";
    if (/^cura /.test(item.efeito)) {
      const rc = R.rolar(item.efeito.slice(5));
      cura = rc.total;
      alvo.pv = Math.min(alvo.pvMax, alvo.pv + cura);
      registrar(codigo, { tipo: "roll", texto: `${f.nome} usa ${item.nome}${em}: ${alvo.nome} recupera ${cura} PV`, ok: true,
        dados: { cura: true, dano: R.resumoDano(rc, cura), efeito: { tipo: "cura", de: f.nome, para: alvo.nome, item: true } } });
    } else if (/^mana /.test(item.efeito)) {
      cura = Math.min(alvo.manaMax - alvo.mana, Number(item.efeito.slice(5)) || 0);
      alvo.mana += cura;
      registrar(codigo, { tipo: "roll", texto: `${f.nome} usa ${item.nome}${em}: ${alvo.nome} recupera ${cura} de ${T.atributoMagiaDoTema(ctx.mesa.tema).toLowerCase()}`, ok: true });
    } else {
      registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: `Usa ${item.nome}${em}.` });
    }
    salvarFicha(codigo, f);
    if (alvo !== f) salvarFicha(codigo, alvo);
    if (turno) marcarTurno(codigo, f.uid, "itemUsado");
    if (cura === null) await narrarCurto(ctx, f.uid, `${f.nome} (id ${f.uid}) usa ${item.nome}${item.descricao ? ` (${item.descricao})` : ""}${em}. O item já foi gasto pelo código. Diga o efeito na cena, sem dano nem cura.`);
    broadcast(codigo, "ficha", { uid: f.uid });
    if (c) await talvezEncerrarTurno(ctx, f.uid);
    res.json({ ok: true, ...(cura !== null ? { cura } : {}) });
  } catch (e) { console.error("[usar-item]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/** Encerra o próprio turno (sem esperar o fim automático). */
app.post("/api/encerrar-turno", authMw, async (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const ctx = carregar(codigo, req.uid);
  const f = ctx.fichas[req.uid];
  if (!f) return erro(res, 400, "Crie seu personagem.");
  const c = ctx.mesa.combate;
  if (!c) return erro(res, 409, "Não há combate agora.");
  if (c.pausado) return erro(res, 409, "O combate está pausado.");
  if (!R.naVez(c, req.uid)) return erro(res, 409, "Não é a sua vez.");       // leva 28: qualquer herói do bloco encerra o seu
  if (ctx.mesa.rolagem) return erro(res, 409, "Há uma rolagem pendente: role o dado antes.");
  if (!travarOuRecusar(ctx, f, res)) return;
  try {
    registrar(codigo, { tipo: "sys", texto: `${f.nome} encerra o turno.` });
    await avancarCombate(ctx, req.uid);
    res.json({ ok: true });
  } catch (e) { console.error("[encerrar-turno]", e); erro(res, 502, msgErro(e)); }
  finally { destravar(codigo); }
});

/**
 * Evolução de nível: distribui pontos de atributo e escolhe magias e técnicas entre as opções das pendências.
 * Pode ser parcial; valida tudo antes de mudar algo. Dentro ou fora de combate (não gasta ação).
 */
app.post("/api/evoluir", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const row = db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, req.uid);
  if (!row) return erro(res, 400, "Crie seu personagem.");
  const f = R.normalizarFicha(json(row.dados), req.uid);
  const tema = db.prepare("SELECT tema FROM mesas WHERE codigo = ?").get(codigo)?.tema;
  const p = f.pendencias;
  if (!p) return erro(res, 409, "Não há nada para evoluir agora.");
  const b = req.body || {};
  const atr = b.atributos === undefined || b.atributos === null ? {} : b.atributos;
  if (typeof atr !== "object" || Array.isArray(atr)) return erro(res, 400, "Atributos inválidos.");
  const listaDe = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : null);
  const nomesMagias = listaDe(b.magias), nomesAtaques = listaDe(b.ataques);
  if (!nomesMagias || !nomesAtaques) return erro(res, 400, "Magias e ataques vão em listas de nomes.");

  // pontos de atributo
  const soma = {};
  let total = 0;
  for (const [k, v] of Object.entries(atr)) {
    if (!R.ATRIBUTOS.includes(k)) return erro(res, 400, `Atributo inválido: ${texto(k, 10)}.`);
    if (!Number.isInteger(v) || v < 0) return erro(res, 400, "Os pontos são números inteiros positivos.");
    if (!v) continue;
    if (f.atributos[k] + v > 20) return erro(res, 409, `${R.NOME_ATRIBUTO[k]} passaria de 20.`);
    soma[k] = v;
    total += v;
  }
  if (total > (p.pontos || 0)) return erro(res, 409, p.pontos ? `Você tem ${p.pontos} ${p.pontos === 1 ? "ponto" : "pontos"} para distribuir.` : "Você não tem pontos de atributo para distribuir agora.");
  // escolhas entre as opções
  const escolher = (nomes, pend, rotulo) => {
    const quantas = pend?.quantas || 0;
    if (nomes.length > quantas) return { erro: quantas ? `Você pode escolher ${quantas} ${rotulo} agora.` : `Você não tem ${rotulo} para escolher agora.` };
    const saida = [];
    for (const n of nomes) {
      // o nome mecânico (contrato) ou, por tolerância, o nome do tema
      const op = (pend?.opcoes || []).find((o) => R.chave(o.nome) === R.chave(n)) || (pend?.opcoes || []).find((o) => R.chave(o.nome) === R.chave(T.nomeMecanico(tema, n)));
      if (!op) return { erro: `${texto(noTema(tema, n), 40) || "Essa escolha"} não está entre as opções.` };
      if (saida.includes(op)) return { erro: `${noTema(tema, op.nome)} foi escolhido duas vezes.` };
      saida.push(op);
    }
    return { saida };
  };
  const mg = escolher(nomesMagias, p.magias, "magias"); if (mg.erro) return erro(res, 409, mg.erro);
  const at = escolher(nomesAtaques, p.ataques, "técnicas"); if (at.erro) return erro(res, 409, at.erro);
  if (!total && !mg.saida.length && !at.saida.length) return erro(res, 400, "Escolha o que evoluir.");

  const atributos = { ...f.atributos };
  for (const [k, v] of Object.entries(soma)) atributos[k] += v;
  const pendencias = { pontos: (p.pontos || 0) - total, magias: (p.magias?.quantas || 0) - mg.saida.length, ataques: (p.ataques?.quantas || 0) - at.saida.length };
  const nova = R.normalizarFicha({ ...f, atributos, pendencias,
    magias: [...f.magias, ...mg.saida.map(({ nome, descricao }) => ({ nome, descricao }))],
    ataques: [...f.ataques, ...at.saida.map(({ nome, bonus, dano, alcance }) => ({ nome, bonus, dano, alcance }))] }, req.uid);
  nova.pv = Math.max(0, Math.min(nova.pvMax, f.pv + (nova.pvMax - f.pvMax)));
  nova.mana = Math.max(0, Math.min(nova.manaMax, f.mana + (nova.manaMax - f.manaMax)));
  salvarFicha(codigo, nova);
  const partes = [...Object.entries(soma).map(([k, v]) => `+${v} ${k.toUpperCase()}`)];
  const aprendeu = [...mg.saida, ...at.saida].map((o) => noTema(tema, o.nome));
  if (aprendeu.length) partes.push(`aprendeu ${aprendeu.join(", ")}`);
  registrar(codigo, { tipo: "sys", texto: `${f.nome} evoluiu: ${partes.join(", ")}.`, ok: true });
  broadcast(codigo, "ficha", { uid: req.uid });
  res.json({ ok: true, ficha: R.normalizarFicha(nova, req.uid) });
});

// ── API: Leitura (polling do app) ──

app.get("/api/mesa/:codigo", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const mesa = db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
  mesa.combate = json(mesa.combate);
  mesa.rolagem = json(mesa.rolagem);
  mesa.processando = json(mesa.processando);
  if (mesa.processando && agora() - mesa.processando.desde >= TRAVA_MS) mesa.processando = null;
  mesa.cdVisivel = mesa.cdVisivel !== 0;
  // leva 27: o mercado vai pela rota própria (GET /api/mesa/:codigo/mercado); aqui só quantos anúncios há
  mesa.mercadoAnuncios = (() => { try { const l = json(mesa.mercado); return Array.isArray(l) ? l.length : 0; } catch { return 0; } })();
  delete mesa.mercado;
  mesa.dadosReais = mesa.dadosReais !== 0;                                 // leva 25: o app esconde "Vou rolar um dado real"
  mesa.fogoAmigo = mesa.fogoAmigo !== 0;                                   // combate tático: a magia de área pega aliados
  mesa.testesMorte = mesa.testesMorte !== 0;                               // leva 28: o caído rola os testes contra a morte
  mesa.acoesRaciais = EF.ACOES_RACIAIS;                                      // leva 25: botões de raça (o uso no combate fica em combate.racial)
  mesa.areas = C.AREAS;                                                      // combate tático: a forma da área de cada magia e técnica (o app desenha a prévia)
  mesa.areasUteis = C.AREAS_UTEIS;                                           // 0.2.30: a área do Sono (o app antigo ignora e mira um inimigo)
  mesa.taticas = { acoes: TT.ACOES, bonus: TT.ACOES_BONUS, flanco: TT.BONUS_FLANCO, ajuda: TT.BONUS_AJUDA, esquiva: TT.CA_ESQUIVA,
    altura: MP.BONUS_ALTURA, fimTurnoS: FIM_TURNO_MS / 1000 };                 // leva 28: ação bônus, terreno alto e o fim do turno parado
  { const ia = AU.configDaMesa(mesa); mesa.iaAusente = ia.ativo; mesa.iaAusenteMin = ia.minutos; }   // a IA joga pelo ausente
  const membros = db.prepare("SELECT uid, nome, ultimaAtividade FROM membros WHERE codigo = ?").all(codigo);
  const t = agora();
  mesa.membros = Object.fromEntries(membros.map((mb) => [mb.uid, mb.nome]));
  mesa.online = membros.filter((mb) => mb.ultimaAtividade && t - mb.ultimaAtividade < ONLINE_WINDOW_MS).map((mb) => mb.uid);
  limparDigitando(codigo);
  mesa.digitando = {};
  if (digitando.has(codigo)) for (const [u, v] of digitando.get(codigo)) mesa.digitando[u] = v.nome;
  mesa.agora = t; // relógio do servidor, para o app não depender do relógio do celular
  // Tema e arco PÚBLICO: os segredos, cenas, desfechos e ajustes do arco nunca saem do servidor
  const tema = T.temaPorId(mesa.tema);
  const arco = M.arcoPublico(mesa);
  const elementosDaCena = mesa.elementos;                               // privado: do servidor sai só o cenário já montado
  for (const k of ["arco", "arcoAjustes", "ato", "arcoConcluido", "atoInicio", "diaNarr", "elementos"]) delete mesa[k];
  mesa.dia = Math.max(1, Number(mesa.dia) || 1);
  if (mesa.combate) {
    // combates antigos ganham o turno na leitura; leva 28: um turno por herói do bloco e quem pode agir agora
    for (const id of R.membrosDaVez(mesa.combate)) turnoDe(mesa.combate, id);
    // quem está no bloco vê o próprio turno (o app antigo também); os outros, o turno de quem está na vez
    mesa.combate.turno = (R.naVez(mesa.combate, req.uid) ? turnoDe(mesa.combate, req.uid) : null) || turnoDe(mesa.combate);
    mesa.combate.membrosVez = R.membrosDaVez(mesa.combate);
  }
  Object.assign(mesa, { tema: tema.id, temaNome: tema.nome, temaInspiracao: tema.inspiracao, temaIcone: tema.icone,
    duracao: T.duracaoValida(mesa.duracao), desejos: mesa.desejos || "", arco, nomes: tema.nomes });
  const av = AV.aventuraDoTema(mesa.aventura, tema.id) ? AV.aventuraPorId(mesa.aventura) : null;
  NV.mesaPublica(mesa, req.uid, M.idiomaValido(req.get("x-idioma")));
  // propostas de troca de arma: só as do jogador, com os nomes dos personagens
  mesa.trocas = trocasPublicas(mesa, req.uid, Object.fromEntries(db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo).map((r) => [r.uid, { nome: json(r.dados)?.nome || "" }])));
  MH.mesaPublica(mesa);
  VET.mesaPublica(mesa);                                                     // relógios, segredos e boatos ficam no servidor
  try { VT.mesaPublica(mesa, codigo, { uid: req.uid, versao: req.get("x-app-versao") }); } catch (e) { delete mesa.votacaoGrupo; }
  try { PJ.mesaPublica(mesa, codigo); } catch (e) {}
  try { CRA?.mesaPublica(mesa, codigo, req.uid, M.idiomaValido(req.get("x-idioma"))); } catch (e) { delete mesa.creditos; }
  try { Object.assign(mesa, VC ? VC.paraMesa(codigo, req.uid, mesa.dono) : { videos: [], ofertaVideo: null }); } catch (e) { mesa.videos = []; mesa.ofertaVideo = null; }
  try { mesa.cartoes = PR ? PR.paraMesa(codigo) : []; } catch (e) { mesa.cartoes = []; }          // cartões dos prêmios (Ajustes → Vídeos)
  delete mesa.lutas;
  // a planta inteira (com o que falta explorar) fica no servidor; o app 0.2.36 recebe só as salas já vistas
  let salasVistas = null;
  // (fora de uma masmorra vai o cenário do lugar onde o grupo está, no mesmo campo: cena3d.js)
  if (mesa.fase === "jogo" && AVV.buildDoApp(req.get("x-app-build")) >= 47) try {
    const doGrupo = db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo).map((l) => R.normalizarFicha(json(l.dados), l.uid));
    salasVistas = require("./projecao").masmorraDoApp({ ...mesa, elementos: elementosDaCena }, doGrupo, M.idiomaValido(req.get("x-idioma")));
  } catch (e) { console.error("[masmorra]", e.message); }
  if (salasVistas) mesa.masmorra = salasVistas; else delete mesa.masmorra;
  delete mesa.cena3d;
  try { if (mesa.fase === "jogo") mesa.viagem = VG.garantir(codigo); mesa.viagem = MUN.publica(mesa, M.idiomaValido(req.get("x-idioma"))); } catch (e) { console.error("[mapa do mundo]", e.message); mesa.viagem = null; }
  mesa.aventura = av ? av.id : "";
  mesa.aventuraNome = av ? (M.idiomaValido(req.get("x-idioma")) === "en" ? av.nomeEn : av.nome) : "";
  if (EN.idiomaDoPedido(req) === "en") mesaEmIngles(mesa, tema, codigo);
  try { require("./projecao").mapa3dDoApp(mesa); } catch (e) { console.error("[mapa3d]", e.message); }   // 0.2.31: a vista 3D do combate (corpos e cenário)
  res.json(mesa);
});

/**
 * Aparelho em inglês: tema e nomes do tema em inglês, e `termos` com o inglês dos nomes guardados em português
 * (itens, ataques, magias, rótulo da rolagem, terreno...). O app mostra o inglês e continua mandando o nome guardado.
 */
function mesaEmIngles(mesa, tema, codigo) {
  const en = EN.temaEmIngles({ id: tema.id, nome: mesa.temaNome, inspiracao: mesa.temaInspiracao });
  mesa.temaNome = en.nome; mesa.temaInspiracao = en.inspiracao;
  mesa.nomes = EN.nomesDoTemaEmIngles(tema.id, tema.nomes);
  const extras = [];
  const juntar = (v, fundo = 0) => {
    if (fundo > 6 || v == null) return;
    if (typeof v === "string") { if (v.length <= 160) extras.push(v); return; }
    if (Array.isArray(v)) { for (const x of v) juntar(x, fundo + 1); return; }
    if (typeof v === "object") for (const x of Object.values(v)) juntar(x, fundo + 1);
  };
  juntar([mesa.rolagem, mesa.combate, mesa.trocas, mesa.saque]);
  const fichas = db.prepare("SELECT dados FROM fichas WHERE codigo = ?").all(codigo).map((r) => json(r.dados)).filter(Boolean);
  mesa.termos = EN.termosDaMesa(fichas, extras);
}

app.get("/api/mesa/:codigo/fichas", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const fichas = {};
  for (const r of db.prepare("SELECT * FROM fichas WHERE codigo = ?").all(codigo)) fichas[r.uid] = { ...R.normalizarFicha(json(r.dados), r.uid) };
  for (const f of Object.values(fichas)) f.figura = require("./projecao").figuraDaFicha(f);   // 0.2.31: o corpo no mapa 3D
  res.json(fichas);
});

app.get("/api/mesa/:codigo/log", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const log = db.prepare("SELECT id, t, tipo, texto, autor, nome, res, ok, dados FROM log WHERE codigo = ? ORDER BY id DESC LIMIT 60").all(codigo).reverse();
  for (const e of log) {
    e.ok = e.ok == null ? null : e.ok === 1;
    if (e.dados) { try { e.dados = JSON.parse(e.dados); } catch { delete e.dados; } } else delete e.dados;
  }
  // aparelho em inglês: as linhas que o servidor escreve ganham textoEn/resEn (texto e res continuam em português)
  if (EN.idiomaDoPedido(req) === "en") for (const e of log) EN.entradaEmIngles(e);
  // app desatualizado: uma linha "sys" avisa da versão nova (não vai para o banco)
  res.json(AVV.comAviso(log, { codigo, uid: req.uid, build: AVV.buildDoApp(req.get("x-app-build")), idioma: M.idiomaValido(req.get("x-idioma")) }));
});

// ── API: Online / Digitando / Reações / Pausa ──

app.post("/api/mesa/:codigo/typing", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const ativo = req.body?.digitando === true;
  const nome = texto(req.body?.nome, 30);
  limparDigitando(codigo);
  atualizarDigitando(codigo, req.uid, nome, ativo);
  broadcast(codigo, "typing", { uid: req.uid, nome, ativo });
  res.json({ ok: true });
});

app.post("/api/mesa/:codigo/reacao", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const logId = Number(req.body?.logId);
  const tipo = String(req.body?.tipo || "");
  if (!logId || !["gostei", "nao_gostei", "desisti"].includes(tipo)) return erro(res, 400, "Tipo inválido.");
  if (!db.prepare("SELECT 1 FROM log WHERE id = ? AND codigo = ?").get(logId, codigo)) return erro(res, 404, "Entrada não encontrada.");
  db.prepare("INSERT OR REPLACE INTO reacoes (codigo, logId, uid, tipo) VALUES (?, ?, ?, ?)").run(codigo, logId, req.uid, tipo);
  res.json({ ok: true });
});

app.post("/api/mesa/:codigo/combate/pausar", authMw, (req, res) => {
  const codigo = mesaDoMembro(req, res); if (!codigo) return;
  const combate = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
  if (!combate) return erro(res, 400, "Não há combate ativo.");
  if (combate.pausado) {
    const t = agora();
    combate.inicioVez = (combate.inicioVez || t) + (t - (combate.pausadoEm || t));
    delete combate.pausado;
    delete combate.pausadoEm;
    salvarMesa(codigo, { combate });
    registrar(codigo, { tipo: "sys", texto: "Combate retomado." });
  } else {
    combate.pausado = true;
    combate.pausadoEm = agora();
    salvarMesa(codigo, { combate });
    registrar(codigo, { tipo: "sys", texto: "Combate pausado." });
  }
  broadcast(codigo, "atualizar", {});
  res.json({ ok: true, pausado: !!combate.pausado });
});

// ── Helpers de jogo ──

/** A hora do dia da mesa segue o que foi narrado, mesmo quando o Mestre esquece "periodo" ou repete o antigo (hora.js). */
function acertarHora(ctx, r) {
  const mesa = db.prepare("SELECT codigo, tema, cena, viagem, cena3d, mundo FROM mesas WHERE codigo = ?").get(ctx.codigo), guardada = json(mesa?.mundo)?.periodo || "", atual = C3.horaDaMesa(mesa, guardada);
  HORA.acertar(r, { atual, foraDeCasa: C3.foraDeCasa(mesa, r) });
  if (r && !r.periodo && atual !== guardada && !(r.novo_dia === true || r.novo_dia === "true")) r.periodo = atual;                         // mesa antiga: a hora que a tela já mostrava
}

/** Aplica a resposta do Mestre. Devolve { rolagem, combateNovo, ataqueCancelado }. */
async function aplicar(ctx, r, permitirTeste, uidAtor) {
  const codigo = ctx.codigo;
  const campos = {};
  try { acertarHora(ctx, r); } catch (e) { console.error("[hora]", e.message); }
  const narrAntes = Number(db.prepare("SELECT ultimaNarrativa FROM mesas WHERE codigo = ?").get(codigo)?.ultimaNarrativa) || 0;
  if (r?.cena) campos.cena = texto(r.cena, 60);
  // Imagem de fundo só quando a cena muda (cada imagem custa créditos)
  if (r?.cena && (!ctx.mesa?.fundo || campos.cena !== ctx.mesa.cena)) gerarFundo(codigo, T.temaPorId(ctx.mesa.tema), campos.cena);
  const elementos = elementosValidos(r?.elementos);
  if (elementos) campos.elementos = elementos;
  else if (campos.cena && campos.cena !== ctx.mesa.cena) campos.elementos = [];          // cena nova sem lista: só vale o que for narrado
  if (r?.resumo) campos.resumo = texto(r.resumo, 900);
  if (r?.narracao) registrar(codigo, { tipo: "narr", texto: texto(r.narracao, 2000) });
  aplicarArco(codigo, r, ctx.fichas);
  VET.aoNarrar(ctx, r, { combate: ctx.mesa.combate });             // relógios, segredos, boato, prisioneiros e o resumo do ato que terminou

  // XP: +5 para quem agiu, a cada ação narrada
  const ator = ctx.fichas[uidAtor];
  if (ator && r?.narracao && permitirTeste) ganharXp(ctx, ator, xpPorAcao());

  let combate = ctx.mesa.combate;
  for (const ef of Array.isArray(r?.efeitos) ? r.efeitos.slice(0, 6) : []) {
    const alvoId = ef?.alvo;
    const f = fichaPorAlvo(ctx, alvoId);
    if (f) {
      if (ef.cura) { const rc = R.rolar(String(ef.cura)), v = rc.total; f.pv = Math.min(f.pvMax, f.pv + v); registrar(codigo, { tipo: "roll", texto: `${f.nome} recupera ${v} PV`, ok: true, dados: { cura: true, dano: R.resumoDano(rc, v), efeito: { tipo: "cura", de: f.nome, para: f.nome } } }); }
      if (ef.dano) { const rd = R.rolar(String(ef.dano)), v = rd.total; f.pv = Math.max(0, f.pv - v); registrar(codigo, { tipo: "roll", texto: `${f.nome} sofre ${v} de dano${f.pv <= 0 ? " e cai" : ""}`, ok: false, dados: { dano: R.resumoDano(rd, v) } }); }
      salvarFicha(codigo, f);
      continue;
    }
    const ini = combate?.inimigos?.find((i) => i.id === alvoId || R.chave(i.nome) === R.chave(alvoId));
    if (ini && ef.dano) {
      // dano do ambiente num inimigo (lustre, barril): no máximo o de 3d6, para a história não derrubar um chefe de uma vez
      const rd = R.rolar(String(ef.dano)), v = Math.min(DANO_AMBIENTE_MAX, rd.total);
      ini.pv = Math.max(0, ini.pv - v);
      registrar(codigo, { tipo: "roll", texto: `${ini.nome} sofre ${v} de dano${ini.pv <= 0 ? " e cai" : ""}`, ok: true, dados: { dano: R.resumoDano(rd, v) } });
      campos.combate = combate;
    }
  }
  MH.aoNarrar(ctx, r, { combate, campos, permitirTeste });          // memória, clima, condições, XP por marco, encontros
  aplicarItens(ctx, r?.itens);

  let combateNovo = false;
  const inimigosIA = Array.isArray(r?.combate?.inimigos) ? r.combate.inimigos.filter((i) => i && typeof i === "object" && !Array.isArray(i)) : [];
  if (inimigosIA.length && !combate) {
    const jogadores = Object.values(ctx.fichas).filter((f) => f.pv > 0);
    if (jogadores.length) {
      const nivelMedio = Math.round(jogadores.reduce((s, f) => s + (Number(f.nivel) || 1), 0) / Math.max(1, jogadores.length));
      const lista = R.escalarEncontro(inimigosIA.map((i) => ({ ...i, nome: texto(i.nome, 40) || "Inimigo" })), jogadores.length, nivelMedio,
        process.env.BALANCO_GRUPO === "0" ? null : jogadores);          // leva 25: ajuste ao poder do grupo (balanco.js)
      combate = R.iniciarCombate(jogadores, lista);
      combate.id = uid();                                   // a imagem do mapa só vale para este combate
      MP.prepararCombate(combate, r.combate, { cena: campos.cena || ctx.mesa.cena, inimigosIA: lista });
      try { if (combate.ambiente === "geral" && MAS.lutaDentro(ctx.mesa, r)) combate.ambiente = "masmorra"; } catch (e) { console.error("[masmorra]", e.message); }   // luta numa sala: chão de pedra e música de masmorra
      zerarDeslocamento(combate, ctx.fichas);
      combate.turno = null;
      delete combate.turnos;
      turnoDe(combate);
      campos.combate = combate;
      try { anotarLuta(codigo, combate.inimigos); } catch (e) { console.error("[lutas]", e.message); }
      NV.aoEncontrar(codigo, combate.inimigos);
      combateNovo = true;
      registrar(codigo, { tipo: "sys", texto: "Combate! Iniciativa: " + combate.ordem.map((o) => `${o.nome} ${o.ini}`).join(" · ") });
    }
  } else if (inimigosIA.length && combate) {
    const novos = acrescentarReforcos(combate, inimigosIA);
    if (novos.length) {
      campos.combate = combate;
      try { anotarLuta(codigo, novos, { reforco: true }); } catch (e) { console.error("[lutas]", e.message); }
      registrar(codigo, { tipo: "sys", texto: `Reforços: ${novos.map((i) => i.nome).join(", ")} ${novos.length > 1 ? "entram" : "entra"} no combate.` });
    }
  }
  aplicarNovoDia(ctx, r, combate, narrAntes);
  try { VG.aoNarrar(ctx, r, { combate: ctx.mesa.combate, cenaAntes: ctx.mesa.cena }); } catch (e) { console.error("[mapa do mundo]", e.message); }   // o grupo anda no mapa
  try { MSM.aoNarrar(ctx, r, { combate: ctx.mesa.combate, cenaAntes: ctx.mesa.cena }); } catch (e) { console.error("[masmorra]", e.message); }
  try { CEN.aoNarrar(ctx, r, { combate: ctx.mesa.combate, cenaAntes: ctx.mesa.cena, dentro: MSM.dentro(codigo) }); } catch (e) { console.error("[cena 3d]", e.message); }   // e o 3D vai junto

  let rolagem = null, ataqueCancelado = false;
  const minha = ctx.fichas[uidAtor];
  // Um teste de ataque só faz sentido com o combate já em andamento e na vez de quem agiu
  if (permitirTeste && r?.teste && typeof r.teste === "object" && minha && !(combateNovo && r.teste.tipo === "ataque")) {
    if (r.teste.tipo === "ataque") {
      const at = ataqueDoMestre(combate, minha, r.teste, ctx.mesa.tema);
      if (at.cancelar) { registrar(codigo, { tipo: "sys", texto: at.cancelar }); ataqueCancelado = true; }
      else {
        rolagem = at.rolagem;
        if (at.aviso) registrar(codigo, { tipo: "sys", texto: at.aviso });
        if (at.avisoArea) registrar(codigo, { tipo: "sys", texto: at.avisoArea });
        if (combate) campos.combate = combate;
        if (at.custo) { minha.mana -= at.custo; salvarFicha(codigo, minha); }
      }
    } else rolagem = R.montarRolagem(minha, r.teste, combate, String(agora()));
    if (rolagem) {
      PG.aoMontarRolagem(minha, rolagem, { magia: rolagem.tipo === "ataque" && !!R.magiaDaFicha(minha, T.nomeMecanico(ctx.mesa.tema, r.teste.ataque)) });   // talentos e subclasse
      R.aoMontarRolagemDaArma(minha, rolagem);                               // arma lendária: crítico com 19
      MG.aoMontarRolagem(rolagem);                                           // minigame opcional antes do dado
      campos.rolagem = MH.aoMontarRolagem(ctx, rolagem);                     // clima, elemento e chance de sucesso
      try { EF.aoMontarRolagem(ctx, minha, campos.rolagem, { magia: rolagem.tipo === "ataque" && !!R.magiaDaFicha(minha, T.nomeMecanico(ctx.mesa.tema, r.teste.ataque)) }); } catch (e) { console.error("[efeitos] teste:", e.message); }
      if (campos.rolagem.gastouOrientacao) { delete campos.rolagem.gastouOrientacao; salvarFicha(codigo, minha); }
    }
  }
  try { VT.aoNarrar(ctx, r, { combate, rolagem }); } catch (e) { console.error("[votacao]", e.message); }
  try { RT.aoNarrar(ctx, r, { combate, porAcao: !!permitirTeste && !!uidAtor, combateNovo }); } catch (e) { console.error("[ritmo]", e.message); }
  if (Object.keys(campos).length) salvarMesa(codigo, campos);
  ctx.mesa.combate = combate;
  if (campos.cena) ctx.mesa.cena = campos.cena;
  if (campos.elementos) ctx.mesa.elementos = campos.elementos;
  if (combateNovo) gerarImagemMapa(codigo, T.temaPorId(ctx.mesa.tema), combate);
  return { rolagem, combateNovo, ataqueCancelado };
}

/** A ficha de um personagem da mesa pelo id ou pelo nome. */
function fichaPorAlvo(ctx, alvo) {
  if (alvo === undefined || alvo === null || alvo === "") return null;
  return ctx.fichas[alvo] || Object.values(ctx.fichas).find((x) => R.chave(x.nome) === R.chave(alvo)) || null;
}

/** "elementos" da resposta do Mestre: até 8 textos curtos; null se não veio uma lista. */
function elementosValidos(v) {
  if (!Array.isArray(v)) return null;
  return v.filter((x) => typeof x === "string").map((x) => texto(x, 40)).filter(Boolean).slice(0, 8);
}

/** Item que o Mestre dá: nome, qtd 1–10, tipo da lista e efeito só "cura NdM+K" (e só em poção/item rápido). null = recusado. */
function itemGanhoValido(g) {
  if (!g || typeof g !== "object" || Array.isArray(g)) return null;
  const nome = texto(g.nome, 40);
  if (!nome) return null;
  const qtd = g.qtd === undefined || g.qtd === null ? 1 : Number(g.qtd);
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > 10) return null;
  const tipo = g.tipo === undefined || g.tipo === null || g.tipo === "" ? "outro" : g.tipo;
  if (!R.TIPOS_ITEM.includes(tipo)) return null;
  const efeito = R.efeitoDeItem(g.efeito);
  if (efeito === null || (efeito && !R.TIPOS_RAPIDOS.includes(tipo))) return null;
  return { nome, qtd, tipo, efeito, descricao: texto(g.descricao, 200) };
}

/**
 * Cura com item pedida na história ("passo as ataduras no Thorin caído"): o código gasta o item de quem usa e rola
 * a cura do próprio item. Vale o "usa" do Mestre e também o jeito antigo, em que ele passava a poção para o
 * inventário de um aliado caído (quem está caído não bebe nada: virava só uma troca de inventário).
 * Devolve as entradas de "itens" já resolvidas aqui.
 */
function curasComItem(ctx, lista, entradas) {
  const feitos = new Set();
  const obj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const curativo = (it) => !!it && /^(cura|mana) /.test(String(it.efeito || ""));
  for (const mud of lista) {
    if (!obj(mud) || !obj(mud.usa)) continue;
    feitos.add(mud);                                              // "usa" nunca vira ganhar ou perder
    const quem = fichaPorAlvo(ctx, mud.alvo);
    const it = quem ? R.itemDaFicha(quem, texto(mud.usa.nome, 40)) : null;
    const alvo = mud.usa.em ? fichaPorAlvo(ctx, mud.usa.em) : quem;
    if (curativo(it) && alvo) usarCurativo(ctx, quem, it, alvo, entradas);
  }
  for (const g of lista) {                                        // o jeito antigo: A perde a poção e o caído B "ganha"
    if (!obj(g) || feitos.has(g) || !obj(g.ganha)) continue;
    const alvo = fichaPorAlvo(ctx, g.alvo);
    if (!alvo || alvo.pv > 0) continue;
    const p = lista.find((x) => obj(x) && !feitos.has(x) && obj(x.perde) && R.chave(x.perde.nome) === R.chave(g.ganha.nome)
      && fichaPorAlvo(ctx, x.alvo) && fichaPorAlvo(ctx, x.alvo) !== alvo);
    const quem = p ? fichaPorAlvo(ctx, p.alvo) : null;
    const it = quem ? R.itemDaFicha(quem, p.perde.nome) : null;
    if (!curativo(it) || quem.pv <= 0) continue;
    feitos.add(g); feitos.add(p);
    usarCurativo(ctx, quem, it, alvo, entradas);
  }
  return feitos;
}
/** `f` usa o item de cura (ou de mana) `it` em `alvo`, como o "Usar" do app; no combate com mapa, só ao lado. */
function usarCurativo(ctx, f, it, alvo, entradas) {
  if (f.pv <= 0) return;                                          // quem está caído não usa nada
  if (alvo.uid !== f.uid) {
    const a = alvoDeCura(ctx, f, alvo.uid, "corpo");
    if (a.erro) { entradas.push({ tipo: "sys", ok: false, texto: a.erro }); return; }
  }
  gastarItem(f, it, 1);
  const em = alvo.uid !== f.uid ? ` em ${alvo.nome}` : "";
  if (/^cura /.test(it.efeito)) {
    const rc = R.rolar(it.efeito.slice(5)), v = rc.total;
    alvo.pv = Math.min(alvo.pvMax, Math.max(0, alvo.pv) + v);
    entradas.push({ tipo: "roll", ok: true, texto: `${f.nome} usa ${it.nome}${em}: ${alvo.nome} recupera ${v} PV`,
      dados: { cura: true, dano: R.resumoDano(rc, v), efeito: { tipo: "cura", de: f.nome, para: alvo.nome, item: true } } });
  } else {
    const v = Math.max(0, Math.min(alvo.manaMax - alvo.mana, Number(it.efeito.slice(5)) || 0));
    alvo.mana += v;
    entradas.push({ tipo: "roll", ok: true, texto: `${f.nome} usa ${it.nome}${em}: ${alvo.nome} recupera ${v} de ${T.atributoMagiaDoTema(ctx.mesa.tema).toLowerCase()}` });
  }
  salvarFicha(ctx.codigo, f);
  if (alvo !== f) salvarFicha(ctx.codigo, alvo);
}

/** "itens" da resposta do Mestre: ganhar e perder itens na história (saque, compra, troca, item gasto ou quebrado). */
function aplicarItens(ctx, lista) {
  const entradas = [];
  const todos = Array.isArray(lista) ? lista.slice(0, 8) : [];
  const resolvidos = curasComItem(ctx, todos, entradas);         // cura com item em alguém (inclusive aliado caído)
  for (const mud of todos) {
    if (!mud || typeof mud !== "object" || resolvidos.has(mud)) continue;
    const f = fichaPorAlvo(ctx, mud.alvo);
    if (!f) continue;
    if (mud.ganha) {
      const g = itemGanhoValido(mud.ganha);
      if (!g) { console.log(`[itens] recusado: ${JSON.stringify(mud.ganha).slice(0, 200)}`); continue; }
      const existente = R.itemDaFicha(f, g.nome);
      if (existente) existente.qtd = Math.min(R.MAX_QTD, existente.qtd + g.qtd);
      else if (f.inventario.length < R.MAX_ITENS) {
        // leva 27: o que o Mestre marcou como da história, ou o jogo não reconhece, não vende (mas dá para usar e jogar fora)
        const origem = IU.origemAoGanhar(R.normalizarItem(g, f.uid), mud.ganha.historia === true || mud.ganha.historia === "true",
          { ehArma: (n) => !!C.armaDoAtaque(n), ehReliquia: (n) => Object.values(require("./novidades").RELIQUIAS).some((x) => R.chave(x.nome) === R.chave(n)) });
        f.inventario.push(origem ? { ...g, origem } : g);
      } else continue;
      entradas.push({ tipo: "sys", texto: `${f.nome} ganhou ${g.qtd}× ${existente ? existente.nome : g.nome}.` });
    } else if (mud.perde && typeof mud.perde === "object") {
      const qtd = mud.perde.qtd === undefined || mud.perde.qtd === null ? 1 : Number(mud.perde.qtd);
      if (!Number.isInteger(qtd) || qtd < 1 || qtd > 10) continue;
      const it = R.itemDaFicha(f, mud.perde.nome);
      if (!it) continue;
      const tirar = Math.min(qtd, it.qtd);
      gastarItem(f, it, tirar);
      entradas.push({ tipo: "sys", texto: `${f.nome} perdeu ${tirar}× ${it.nome}.` });
    } else continue;
    salvarFicha(ctx.codigo, f);
  }
  if (entradas.length) registrar(ctx.codigo, ...entradas);
}

/** Tira `qtd` do item (some do inventário quando acaba) e atualiza o equipamento dos apps antigos. */
function gastarItem(f, it, qtd = 1) {
  it.qtd -= qtd;
  if (it.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== it);
  f.equipamento = R.equipamentoDerivado(f.inventario);
}

/**
 * "novo_dia" da resposta do Mestre: só fora de combate e nunca duas vezes seguidas sem a história andar
 * (recusado se a última narração antes desta já foi a de um novo dia). Todos recuperam vida e mana.
 */
function aplicarNovoDia(ctx, r, combate, narrAntes) {
  if (!(r?.novo_dia === true || r?.novo_dia === "true")) return;
  const codigo = ctx.codigo;
  const m = db.prepare("SELECT fase, dia, diaNarr, ultimaNarrativa FROM mesas WHERE codigo = ?").get(codigo);
  if (!m || m.fase !== "jogo") return;
  if (combate) { console.log("[novo_dia] recusado: em combate"); return; }
  if (narrAntes && narrAntes === Number(m.diaNarr)) { console.log("[novo_dia] recusado: o dia acabou de começar"); return; }
  ctx.mesa.dia = virarDia(codigo, ctx.fichas);
}

/**
 * O dia do jogo vira: vida e mana cheias e o descanso curto de volta (descanso = 0 religa o botão no app).
 * `fichas`: as da jogada em andamento (serão gravadas depois); sem elas, as do banco. Devolve o dia novo.
 */
function virarDia(codigo, fichas) {
  const m = db.prepare("SELECT dia, ultimaNarrativa, tema FROM mesas WHERE codigo = ?").get(codigo);
  const dia = Math.max(1, Number(m.dia) || 1) + 1;
  const lista = fichas ? Object.values(fichas)
    : db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo).map((r) => R.normalizarFicha(json(r.dados), r.uid));
  for (const f of lista) { f.pv = f.pvMax; f.mana = f.manaMax; f.descanso = 0; salvarFicha(codigo, f); }
  salvarMesa(codigo, { dia, diaNarr: Number(m.ultimaNarrativa) || 0 });
  registrar(codigo, { tipo: "sys", texto: `Dia ${dia} começa: vida e ${T.atributoMagiaDoTema(m.tema).toLowerCase()} recuperadas.`, ok: true });
  VET?.aoVirarDia(codigo);                                          // as ameaças andam e uma facção age longe do grupo
  return dia;
}

/** Por que o grupo não pode votar para descansar até amanhã agora ("" = pode). */
function motivoSemDescanso(codigo) {
  const m = db.prepare("SELECT fase, combate, rolagem, diaNarr, ultimaNarrativa FROM mesas WHERE codigo = ?").get(codigo);
  if (!m || m.fase !== "jogo") return "O descanso é para durante a aventura.";
  if (json(m.combate)) return "Em combate não dá para descansar.";
  if (json(m.rolagem)) return "Há uma rolagem pendente: role o dado antes.";
  if ((Number(m.ultimaNarrativa) || 0) === (Number(m.diaNarr) || 0)) return "Vocês acabaram de acordar: o dia mal começou.";
  return "";
}

// ── Turno do jogador no combate: mover, uma ação, um item rápido ──

/**
 * O turno de `uid` ({id, acaoUsada, itemUsado, ...}; sem `uid`, o de quem está na vez), se ele pode agir agora
 * (na vez ou no bloco da vez, leva 28). Cria um novo na primeira vez. null na vez de um inimigo ou de outro.
 * Cada herói do bloco tem o seu em c.turnos; c.turno é o de quem está em c.vez (o app antigo lê só esse).
 */
function turnoDe(c, uid) {
  const v = R.vezAtual(c);
  if (!v || v.tipo !== "pj") { if (c) { c.turno = null; delete c.turnos; } return null; }
  const id = uid || v.id;
  if (!R.naVez(c, id)) return null;
  if (!c.turnos || typeof c.turnos !== "object" || Array.isArray(c.turnos)) c.turnos = c.turno?.id ? { [c.turno.id]: c.turno } : {};
  if (!c.turnos[id] || c.turnos[id].id !== id) { c.turnos[id] = { id, acaoUsada: false, itemUsado: false }; TT.aoComecarVez(c, id); }
  c.turno = c.turnos[v.id] || null;
  return c.turnos[id];
}
/** Nomes de quem pode agir agora ("Lia" ou "Lia e Bran"), para as mensagens. */
function nomesDaVez(c) {
  const nomes = R.membrosDaVez(c).map((id) => (c.ordem || []).find((o) => o.id === id)?.nome).filter(Boolean);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : nomes[0] || R.vezAtual(c)?.nome || "";
}

/** Marca a etapa ("acaoUsada" | "itemUsado" | ... ou um objeto de campos) no turno de `uidJogador`, se ainda for a vez dele. */
function marcarTurno(codigo, uidJogador, etapa) {
  const c = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
  if (!c) return;
  const t = turnoDe(c, uidJogador);
  if (!t) return;
  if (typeof etapa === "object") Object.assign(t, etapa); else t[etapa] = true;
  salvarMesa(codigo, { combate: c });
}

/**
 * O que ainda sobra no turno de `f` depois da ação (leva 28): "mover" (deslocamento no mapa), "bonus" (a segunda
 * arma, magia ou técnica de ação bônus; o Empurrar não segura o turno) e "item" (poção ou item rápido). Vazia: nada a fazer.
 */
function sobraNoTurno(c, f, t) {
  const sobra = [];
  if (c.mapa && c.posicoes?.[f.uid]) {
    const d = c.deslocamento?.[f.uid];
    if (!d || d.total - d.usado > 0) sobra.push("mover");
  }
  if (!t.bonusUsada && bonusPossivel(c, f, t)) sobra.push("bonus");
  if (!t.itemUsado && R.temItemRapido(f)) sobra.push("item");
  return sobra;
}

/** Há uma ação bônus que vale esperar depois da ação? (sem conferir a vez) */
function bonusPossivel(c, f, t) {
  const vivos = (c.inimigos || []).filter((i) => i.pv > 0);
  if (!vivos.length) return false;
  const pa = c.mapa ? c.posicoes?.[f.uid] : null;
  const colados = pa ? vivos.filter((i) => c.posicoes?.[i.id] && MP.distancia(pa, c.posicoes[i.id]) <= 1) : [];
  // golpe com a outra mão: de corpo a corpo, precisa de um inimigo colado; à distância, basta um de pé (o alcance
  // e a linha de visão são conferidos no golpe)
  const outraMao = AX.segundaArma(f, t.ataqueArma, MP.alcanceDoAtaque);
  if (outraMao && (!c.mapa || outraMao.alcance === "distancia" || colados.length)) return true;
  // magia de ação bônus com mana (Passo Nebuloso) ou técnica de ação bônus (Passo do Vento)
  if ((f.magias || []).some((m) => C.magiaDoCatalogo(m.nome)?.teleporte?.bonus && (Number(m.custo) || 0) <= (Number(f.mana) || 0) && !(t.magiaNivelada && m.circulo > 0))) return true;
  if ((f.ataques || []).some((a) => C.tecnicaDoCatalogo(a.nome)?.util?.bonus)) return true;
  return false;
}

/** A casa está livre para alguém entrar (dentro do mapa, sem obstáculo nem abismo, sem ninguém). */
function casaLivre(c, p) {
  if (!c?.mapa || !MP.passavel(c.mapa, p.x, p.y)) return false;
  return !MP.ocupantes(c).some((o) => o.x === p.x && o.y === p.y);
}

/**
 * Fim automático do turno: o personagem caiu, o combate acabou, ou a ação foi feita e não sobrou nada (nem andar,
 * nem ação bônus, nem item; leva 28: dá para andar depois da ação). Se sobrou, o turno espera o "Encerrar turno"
 * ou o fim por tempo (encerrarTurnosParados).
 */
async function talvezEncerrarTurno(ctx, uidJogador) {
  const codigo = ctx.codigo;
  const c = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
  if (!c) return;
  const fichas = {};
  for (const row of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) fichas[row.uid] = R.normalizarFicha(json(row.dados), row.uid);
  if (R.combateAcabou(c, fichas)) return avancarCombate(ctx, uidJogador);
  if (!R.naVez(c, uidJogador)) return;
  const t = turnoDe(c, uidJogador), f = fichas[uidJogador];
  if (!f || f.pv <= 0) return avancarCombate(ctx, uidJogador);
  if (!t.acaoUsada || t.teleporte) return;
  if (!sobraNoTurno(c, f, t).length) return avancarCombate(ctx, uidJogador);
  t.esperaDesde = agora();                    // o tempo para o fim automático conta a partir do último passo
  salvarMesa(codigo, { combate: c });
}

/** Turno que ficou parado depois da ação: passa sozinho depois deste tempo (FIM_TURNO_S; 0 desliga). */
const FIM_TURNO_MS = Math.max(0, Number(process.env.FIM_TURNO_S ?? 90) || 0) * 1000;

/**
 * Encerra os turnos parados há FIM_TURNO_MS depois da ação (o jogador atacou e não fez mais nada). Um por mesa por
 * chamada. Roda no contexto de créditos do jogador, como a IA pelo ausente (a narração dos inimigos vem em seguida).
 */
async function encerrarTurnosParados(t = agora()) {
  if (!FIM_TURNO_MS) return 0;
  let n = 0;
  for (const m of db.prepare("SELECT codigo, combate, rolagem FROM mesas WHERE fase = 'jogo' AND combate IS NOT NULL").all()) {
    const c = json(m.combate);
    if (!c || c.pausado || json(m.rolagem)) continue;
    const uid = R.membrosDaVez(c).find((id) => {
      const tt = c.turnos?.[id] || (c.turno?.id === id ? c.turno : null);
      return tt?.acaoUsada && !tt.teleporte && tt.esperaDesde && t - tt.esperaDesde >= FIM_TURNO_MS;
    });
    if (uid && await encerrarPorTempo(m.codigo, uid)) n++;
  }
  return n;
}
function encerrarPorTempo(codigo, uid) {
  const req = { uid, body: { codigo }, params: {}, path: "", get: () => "" };
  const executar = async () => {
    const ctx = carregar(codigo, uid);
    if (!ctx?.mesa?.combate || ctx.mesa.rolagem || !R.naVez(ctx.mesa.combate, uid)) return false;
    if (travar(codigo, uid, ctx.mesa.membros[uid] || "")) return false;
    try {
      registrar(codigo, { tipo: "sys", texto: `${ctx.fichas[uid]?.nome || ctx.mesa.membros[uid] || "?"} encerra o turno.` });
      await avancarCombate(ctx, uid);
      return true;
    } catch (e) { console.error("[fim-turno]", e.message); return false; }
    finally { destravar(codigo); }
  };
  return new Promise((ok) => CR.contextoMw(req, null, () => ok(executar())));
}
if (process.env.FIM_TURNO !== "0" && FIM_TURNO_MS) setInterval(() => { encerrarTurnosParados(); }, 15_000).unref();

/**
 * Confere a vez num combate em andamento. Vez travada (inimigo, jogador caído ou que saiu, ou 10 min sem jogar)
 * é resolvida aqui e responde 409 para tentar de novo. Devolve true se é a vez de quem chama (nada respondido).
 * Com "a IA joga pelo ausente" ligado, os 10 min não valem: quem sumiu não perde a vez, a IA joga por ele no tempo da mesa.
 */
async function conferirVez(ctx, uidJogador, res, status = 409) {
  const combate = ctx.mesa.combate;
  const vez = R.vezAtual(combate);
  if (!vez) return true;
  if (combate.pausado) { erro(res, status, "Combate pausado. Retome para agir."); return false; }
  if (vez.tipo !== "pj" && inimigosAgindo(combate)) { erro(res, status, "Os inimigos estão agindo. Espere a sua vez."); return false; }
  const atu = ctx.fichas[vez.id];
  const expirou = !AU.configDaMesa(ctx.mesa).ativo && combate.inicioVez && agora() - combate.inicioVez > TEMPO_VEZ_MS;
  if (vez.tipo !== "pj" || !atu || atu.pv <= 0 || (expirou && !R.naVez(combate, uidJogador))) {
    registrar(ctx.codigo, { tipo: "sys", texto: vez.tipo === "pj" ? `${vez.nome} não pode agir agora — o combate segue.` : "O combate segue." });
    await avancarCombate(ctx, vez.tipo === "pj" ? vez.id : null);
    erro(res, 409, "A vez mudou. Confira de quem é a vez e tente de novo.");
    return false;
  }
  if (!R.naVez(combate, uidJogador)) { erro(res, status, `Vez de ${nomesDaVez(combate)}.`); return false; }
  return true;
}

/** Magia de dano como arma: bônus = proficiência + mod do atributo da classe; dano = o efeito, sem atributo. */
/**
 * Os ganchos de uma rolagem de ataque do jogador, na ordem: talentos e subclasse, arma lendária (crítico com 19),
 * clima e elemento, e os efeitos da leva 25 (condições, raça, joias, o que o golpe deixa). Grava a ficha se a
 * orientação foi gasta.
 */
function montarAtaque(ctx, f, rol, magia) {
  PG.aoMontarRolagem(f, rol, { magia });
  if (!magia) R.aoMontarRolagemDaArma(f, rol);
  MH.aoMontarRolagem(ctx, rol);
  try { EF.aoMontarRolagem(ctx, f, rol, { magia }); } catch (e) { console.error("[efeitos] montar:", e.message); }
  try { for (const l of TT.aoMontarAtaque(ctx.mesa.combate, f, rol, ctx.fichas, MP.distancia)) registrar(ctx.codigo, { tipo: "sys", texto: l, ok: true }); }
  catch (e) { console.error("[tatica] montar:", e.message); }   // flanco e ajuda (combate tático)
  if (rol.gastouOrientacao) { delete rol.gastouOrientacao; salvarFicha(ctx.codigo, f); }
  return rol;
}

function armaDaMagia(f, m) {
  return { nome: m.nome, bonus: R.bonusMagia(f), dano: m.efeito || "1d4", alcance: m.alcance === "distancia" ? "distancia" : "corpo", magia: true };
}

/**
 * Monta a rolagem de um ataque (arma da ficha ou magia de dano) contra um inimigo e confere o mapa.
 * `estrito`: alvo pedido que não existe é erro (rota do app); senão (Mestre), vale o primeiro inimigo de pé.
 * Devolve { erro } ou { rolagem, aviso, avisoArea }. Pode mover o personagem em `c` (corpo a corpo que avança sozinho).
 * Magia ou técnica de área (catálogo, area.js) com mapa: a rolagem leva quem mais a área pega e a CD da salvaguarda.
 */
/** `fichas` (combate tático): com o fogo amigo ligado, a magia de área pega também os aliados dentro dela. */
function prepararAtaque(c, f, arma, alvoPedido, estrito, tema, centro = null, fichas = null) {
  const vivos = (c?.inimigos || []).filter((i) => i.pv > 0);
  // combate tático: MAGIA de área com mapa mira uma casa (ou o inimigo tocado) e todos dentro salvam (area.js)
  const areaMagia = arma.magia && c?.mapa ? C.magiaDoCatalogo(arma.nome)?.area || null : null;
  if (areaMagia) return prepararMagiaDeArea(c, f, arma, areaMagia, vivos, alvoPedido, estrito, tema, centro, fichas);
  let alvo = alvoPedido ? vivos.find((i) => i.id === alvoPedido || R.chave(i.nome) === R.chave(alvoPedido)) : null;
  if (!alvo && alvoPedido && estrito) return { erro: "Esse alvo não está de pé no combate." };
  alvo ||= vivos[0];
  if (!alvo) return { erro: "Não há inimigos de pé." };
  // rótulo com o nome do tema (só exibição); "motivo" guarda o nome mecânico
  const exibido = noTema(tema, arma.nome);
  const rolagem = { id: String(agora()), jogador: f.uid, tipo: "ataque", rotulo: `${exibido} vs ${alvo.nome}`, bonus: arma.bonus, cd: alvo.ca ?? 13, motivo: arma.nome, dano: arma.dano, alvo: alvo.id,
    alcance: MP.alcanceDoAtaque(arma), ...(arma.magia ? { magia: true } : {}) };   // alcance e magia: a animação do golpe no app
  let aviso = null;
  if (c.mapa) {
    const conf = conferirAtaqueNoMapa(c, f, arma, rolagem, exibido);
    if (conf.cancelar) return { erro: conf.cancelar };
    aviso = conf.aviso || null;
  }
  let avisoArea = null;
  const area = (arma.magia ? C.magiaDoCatalogo(arma.nome) : C.tecnicaDoCatalogo(arma.nome))?.area || null;
  if (area && c.mapa) {
    const inimigos = vivos.map((i) => ({ id: i.id, pos: c.posicoes?.[i.id] }));
    const ids = AR.atingidos(area, c.posicoes?.[f.uid], c.posicoes?.[alvo.id], alvo.id, inimigos,
      { distancia: MP.distancia, visao: (a, b) => MP.linhaDeVisao(c.mapa, a, b) });
    rolagem.area = { forma: area.forma, tamanho: area.tamanho, cd: AR.cdDaArea(arma.bonus), alvos: ids };
    const nomes = ids.map((id) => vivos.find((i) => i.id === id)?.nome).filter(Boolean);
    if (nomes.length) avisoArea = `${exibido} pega também ${nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : nomes[0]}, se acertar.`;
  }
  return { rolagem, aviso, avisoArea };
}

/**
 * Magia de área num combate com mapa: confere a casa (ou o inimigo tocado, app antigo) e monta a rolagem sem ataque:
 * o d20 vira a força da magia e cada inimigo na área salva (regras.js). O primeiro atingido (o mais perto do centro)
 * fica em `rolagem.alvo`, para os ganchos de sempre (elemento, condição, prêmios). Devolve { erro } ou { rolagem, aviso, avisoArea }.
 */
function prepararMagiaDeArea(c, f, arma, area, vivos, alvoPedido, estrito, tema, centro, fichas = null) {
  MP.completarPosicoes(c);
  const de = c.posicoes?.[f.uid];
  if (!de) return { erro: "Seu personagem não está no mapa." };
  let tocado = alvoPedido ? vivos.find((i) => i.id === alvoPedido || R.chave(i.nome) === R.chave(alvoPedido)) : null;
  if (alvoPedido && !tocado && estrito && !centro) return { erro: "Esse alvo não está de pé no combate." };
  if (!tocado && !centro && !estrito) tocado = vivos[0] || null;          // o Mestre pediu sem alvo: o primeiro de pé
  if (!vivos.length) return { erro: "Não há inimigos de pé." };
  const fns = { dentro: (x, y) => MP.dentro(c.mapa, x, y), distancia: MP.distancia, visao: (a, b) => MP.linhaDeVisao(c.mapa, a, b), alcanceMax: MP.ALCANCE_DISTANCIA };
  const plano = AR.planejarArea(area, MP.alcanceDoAtaque(arma), de, centro, tocado ? c.posicoes?.[tocado.id] : null,
    vivos.map((i) => ({ id: i.id, pos: c.posicoes?.[i.id] })), fns);
  if (plano.erro) return { erro: plano.erro };
  const nomes = plano.ids.map((id) => vivos.find((i) => i.id === id)?.nome).filter(Boolean);
  const exibido = noTema(tema, arma.nome);
  const cd = AR.cdDaArea(arma.bonus);
  const rolagem = { id: String(agora()), jogador: f.uid, tipo: "ataque", rotulo: `${exibido} vs ${nomes.length > 3 ? `${nomes.slice(0, 3).join(", ")}…` : nomes.join(", ")}`,
    bonus: arma.bonus, cd, motivo: arma.nome, dano: arma.dano, alvo: plano.ids[0], alcance: MP.alcanceDoAtaque(arma), magia: true,
    area: { forma: area.forma, tamanho: area.tamanho, salva: AR.atributoDaSalva(area), cd, alvos: plano.ids.slice(1), todos: true, ponto: plano.ponto, de: { x: de.x, y: de.y },
      casas: AR.casasDaArea(area, de, plano.ponto, fns, c.mapa.colunas, c.mapa.linhas) } };
  const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l.at(-1)}` : l[0]);
  // fogo amigo: aliados de pé dentro da área (a aura sai de quem conjura e poupa o grupo; quem conjura nunca é pego)
  let avisoAliados = null;
  if (fichas && area.forma !== "aura") {
    const casas = new Set(rolagem.area.casas.map((k) => `${k.x},${k.y}`));
    const aliados = Object.values(fichas).filter((x) => x && x.uid !== f.uid && x.pv > 0 && c.posicoes?.[x.uid] && casas.has(`${c.posicoes[x.uid].x},${c.posicoes[x.uid].y}`));
    if (aliados.length) {
      rolagem.area.aliados = aliados.map((x) => ({ id: x.uid, nome: x.nome }));
      avisoAliados = `Fogo amigo: ${exibido} pega também ${juntar(aliados.map((x) => x.nome))}, do grupo.`;
    }
  }
  return { rolagem, aviso: null, avisoArea: `${exibido} pega ${juntar(nomes)}: cada um faz a salvaguarda de ${AR.NOME_SALVA[AR.atributoDaSalva(area)]}.`, avisoAliados };
}

/**
 * Teste de "ataque" pedido pelo Mestre: só vale um ataque da ficha (ou magia de dano da ficha, com mana).
 * Devolve { cancelar: texto } | { rolagem, aviso, custo }.
 */
function ataqueDoMestre(combate, f, teste, tema) {
  let arma = ataquePorNome(f, teste.ataque, tema, false), custo = 0;
  if (arma?.utilidade) return { cancelar: `${noTema(tema, arma.nome)} não é um ataque: ${f.nome} usa na vez, pelo botão.` };
  if (!arma) {
    const m = magiaPorNome(f, teste.ataque, tema);
    if (!m || m.tipo !== "dano") return { cancelar: `${f.nome} não tem “${texto(noTema(tema, teste.ataque), 40) || "esse ataque"}” na ficha: não dá para usar.` };
    if (m.custo > f.mana) return { cancelar: msgSemMana(m, f, tema) };
    arma = armaDaMagia(f, m);
    custo = m.custo;
  }
  if (!combate) {
    const rolagem = { id: String(agora()), jogador: f.uid, tipo: "ataque", rotulo: `${noTema(tema, arma.nome)} vs alvo`, bonus: arma.bonus, cd: 13, motivo: arma.nome, dano: arma.dano,
      alcance: MP.alcanceDoAtaque(arma), ...(arma.magia ? { magia: true } : {}) };
    return { rolagem, custo };
  }
  const p = prepararAtaque(combate, f, arma, teste.alvo, false, tema);
  return p.erro ? { cancelar: p.erro } : { rolagem: p.rolagem, aviso: p.aviso, avisoArea: p.avisoArea, custo };
}

const msgSemMana = (m, f, tema) => `${T.atributoMagiaDoTema(tema)} insuficiente: ${noTema(tema, m.nome)} custa ${m.custo} e você tem ${f.mana}.`;

// ── Nomes do tema: só a exibição muda; a ficha e as rotas usam os nomes mecânicos ──

/** Nome mecânico (raça, classe, magia, técnica) → nome no tema da mesa; outro texto (arma, item) volta igual. */
const noTema = (tema, nome) => T.nomeNoTema(tema, nome);

/**
 * Ataque da ficha pelo nome. Vale primeiro o nome exato da ficha (uma arma pode ter o mesmo nome que uma
 * técnica tem no tema), depois o nome do tema convertido para o mecânico e, se `exato` for falso, um nome parecido.
 */
function ataquePorNome(f, nome, tema, exato) {
  const igual = (n) => { const k = R.chave(n); return k ? (f.ataques || []).find((a) => R.chave(a.nome) === k) || null : null; };
  return igual(nome) || igual(T.nomeMecanico(tema, nome)) || (exato ? null : R.ataqueDaFicha(f, nome));
}
/** Magia da ficha pelo nome mecânico ou pelo nome do tema. */
function magiaPorNome(f, nome, tema) {
  return R.magiaDaFicha(f, nome) || R.magiaDaFicha(f, T.nomeMecanico(tema, nome));
}

/**
 * Alvo de cura (magia ou item): o próprio personagem por padrão; um aliado ao lado (corpo) ou até 12 casas com linha de visão (distância).
 * Sem mapa (ou fora de combate), qualquer aliado da mesa. Devolve { alvo } ou { erro }.
 */
function alvoDeCura(ctx, f, alvoPedido, alcance) {
  const alvo = alvoPedido ? fichaPorAlvo(ctx, alvoPedido) : f;
  if (!alvo) return { erro: "Esse aliado não está na mesa." };
  if (ctx.mesa.combate && MO.foraDeCombate(alvo)) return { erro: `${alvo.nome} está fora de combate até o fim da luta.` };   // leva 28: 3 falhas
  if (alvo.uid === f.uid) return { alvo };
  if (alcance === "pessoal") return { erro: "Essa magia só funciona em você mesmo." };
  const c = ctx.mesa.combate;
  if (!c?.mapa) return { alvo };
  MP.completarPosicoes(c);
  const pa = c.posicoes?.[f.uid], pb = c.posicoes?.[alvo.uid];
  if (!pa || !pb) return { alvo };
  const dist = MP.distancia(pa, pb);
  if (alcance === "distancia") {
    if (dist > MP.ALCANCE_DISTANCIA) return { erro: `Fora de alcance: ${alvo.nome} está a ${MP.casas(dist)} (alcance de ${MP.ALCANCE_DISTANCIA} casas).` };
    if (!MP.linhaDeVisao(c.mapa, pa, pb)) return { erro: `Sem linha de visão até ${alvo.nome}.` };
    return { alvo };
  }
  if (dist > 1) return { erro: `Fora de alcance: chegue ao lado de ${alvo.nome} (está a ${MP.casas(dist)}).` };
  return { alvo };
}

const DANO_AMBIENTE_MAX = 18;   // efeitos da narração em inimigos (3d6)

/** O Mestre narra em uma frase algo que o código já resolveu (cura, magia de utilidade, item rápido). */
async function narrarCurto(ctx, uidJogador, evento) {
  if (!OPENROUTER_KEY) return;
  try {
    const prompt = `${M.contexto(ctx.mesa, Object.values(ctx.fichas), ctx.recentes)}\n\nEVENTO: ${evento}\nNarre em UMA frase curta o que acontece, no sabor do tema. Não peça teste e não inicie combate. Deixe "teste", "combate", "efeitos" e "novo_dia" vazios.`;
    const r = await M.perguntar(OPENROUTER_KEY, prompt, ctx.mesa.qualidade || "rapido", 1500, 0.6);
    await aplicar(ctx, { ...r, teste: null, combate: null, efeitos: [], novo_dia: false }, false, uidJogador);
  } catch (e) {
    registrar(ctx.codigo, { tipo: "sys", texto: "O Mestre não conseguiu narrar isto, mas vale." });
  }
}

/**
 * Conjura uma magia de cura ou de utilidade (no combate como ação, ou fora dele). Gasta a mana, aplica a cura
 * e pede ao Mestre uma frase. Devolve { erro } ou { ok, cura? }.
 */
async function conjurarSemRolagem(ctx, f, m, alvoPedido, teleporte = null, centro = null) {
  const codigo = ctx.codigo;
  let alvo = f, cura = null, plano = null;
  const cat = C.magiaDoCatalogo(m.nome);
  if (m.tipo === "cura") {
    const a = alvoDeCura(ctx, f, alvoPedido, m.alcance);
    if (a.erro) return { erro: a.erro };
    alvo = a.alvo;
  } else if (alvoPedido) {
    alvo = fichaPorAlvo(ctx, alvoPedido) || ctx.mesa.combate?.inimigos?.find((i) => i.pv > 0 && (i.id === alvoPedido || R.chave(i.nome) === R.chave(alvoPedido))) || null;
  }
  // leva 25: a magia de utilidade tem efeito no jogo (escudo, sono, bênção...); confere o alvo antes de gastar a mana
  if (m.tipo === "utilidade" && !teleporte && cat?.util) {
    plano = EF.planejarUtilidade(ctx, f, cat, alvoPedido, { alvoDeCura, deslocamentoDe, centro });
    if (plano.erro) return { erro: plano.erro };
    if (plano.alvo) alvo = plano.alvo;
  }
  f.mana -= m.custo;
  const sobre = plano?.ponto ? ` na casa ${MP.rotulo(plano.ponto)}` : alvo && alvo.uid !== f.uid ? ` em ${alvo.nome}` : "";
  const nomeM = noTema(ctx.mesa.tema, m.nome);
  // magia sem dado (utilidade): a ação leva o desenho do efeito; a cura leva o dela na rolagem logo abaixo
  const efeito = AN.efeitoDaMagia(m, C.magiaDoCatalogo(m.nome));
  registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: `Conjura ${nomeM}${sobre}.`,
    ...(m.tipo === "cura" ? {} : { dados: { efeito: { tipo: efeito, de: f.nome, para: alvo?.nome || f.nome, nome: nomeM } } }) });
  let feito = [];
  if (plano) {
    const r = plano.aplicar();
    feito = r.linhas;
    for (const l of r.linhas) registrar(codigo, { tipo: "sys", texto: l, ok: true });
    for (const x of r.mudadas) if (x !== f && x.uid) salvarFicha(codigo, x);
    if (r.combate && ctx.mesa.combate) salvarMesa(codigo, { combate: ctx.mesa.combate });
    if (r.cura != null) cura = r.cura;
  }
  if (m.tipo === "cura") {
    const rc = R.rolar(m.efeito || "1d4");
    // subclasse Curandeiro, Alquimista, Caminho Sereno: +2; Reparo Arcano soma a Inteligência
    cura = rc.total + PG.efeitos(f).cura + (cat?.curaAtributo ? R.mod(f.atributos?.[R.CONJURADORES[f.classe] || "int"]) : 0);
    alvo.pv = Math.min(alvo.pvMax, alvo.pv + cura);
    registrar(codigo, { tipo: "roll", texto: `${f.nome} conjura ${nomeM}: ${alvo.nome} recupera ${cura} PV`, ok: true,
      dados: { cura: true, dano: R.resumoDano(rc, cura), efeito: { tipo: "cura", de: f.nome, para: alvo.nome, nome: nomeM } } });
  }
  salvarFicha(codigo, f);
  if (alvo && alvo !== f && alvo.uid) salvarFicha(codigo, alvo);
  ganharXp(ctx, f, xpPorAcao());
  await narrarCurto(ctx, f.uid, m.tipo === "cura"
    ? `${f.nome} (id ${f.uid}) conjura ${nomeM} (${m.descricao || "magia de cura"}) e ${alvo.uid === f.uid ? "recupera" : `${alvo.nome} recupera`} ${cura} PV (já aplicado pelo código).`
    : teleporte
      ? `${f.nome} (id ${f.uid}) conjura ${nomeM}: ${m.descricao || "teleporte"}. Quem joga vai escolher no mapa a casa onde reaparece (até ${MP.casas(teleporte.casas)}). Narre só o sumiço, sem dizer para onde vai, sem dano nem cura.`
      : feito.length
        ? `${f.nome} (id ${f.uid}) conjura ${nomeM}${sobre}. O código já aplicou o efeito: ${feito.join(" ")} Narre isso na cena, sem dano nem cura a mais.`
        : `${f.nome} (id ${f.uid}) conjura ${nomeM}${sobre}: ${m.descricao || "magia de utilidade"}. Diga o efeito na cena, sem dano nem cura.`);
  return { ok: true, cura, ...(feito.length ? { efeito: feito } : {}) };
}

// ── Mapa de batalha (a lógica de grade fica em mapa.js) ──

/** Deslocamento do personagem neste turno ({total, usado}); cria se faltar. */
function deslocamentoDe(c, ficha) {
  c.deslocamento ||= {};
  if (!c.deslocamento[ficha.uid]) c.deslocamento[ficha.uid] = { total: MP.deslocamentoBase(ficha), usado: 0 };
  return c.deslocamento[ficha.uid];
}
/** Zera o deslocamento: só quem está na vez (os heróis do bloco, leva 28) tem um, inteiro. */
function zerarDeslocamento(c, fichas) {
  if (!c.mapa) return;
  c.deslocamento = {};
  for (const id of R.membrosDaVez(c)) if (fichas[id]) deslocamentoDe(c, fichas[id]);
}

/**
 * Inimigos que a IA mandou durante um combate: entram só os de nome novo (a IA costuma repetir os que já lutam),
 * com iniciativa própria, sem mexer na vez atual nem nas posições de quem já está no mapa. Devolve os novos.
 */
function acrescentarReforcos(c, lista) {
  const nomes = new Set((c.inimigos || []).map((i) => R.chave(i.nome)));
  let prox = Math.max(-1, ...(c.inimigos || []).map((i) => Number(String(i.id).replace(/^ini_/, "")) || 0)) + 1;
  const novos = [];
  for (const dados of lista) {
    if ((c.inimigos || []).length >= 12) break;
    const nome = texto(dados.nome, 40);
    if (!nome || nomes.has(R.chave(nome))) continue;
    nomes.add(R.chave(nome));
    const ini = R.criarInimigo(`ini_${prox++}`, { ...dados, nome });
    c.inimigos.push(ini);
    const ordem = c.ordem || (c.ordem = []);
    const atual = ordem.length ? (Number(c.vez) || 0) % ordem.length : 0;
    const item = { id: ini.id, tipo: "ini", nome: ini.nome, ini: R.d(20) + ini.des };
    let pos = ordem.findIndex((o) => o.ini < item.ini);
    if (pos < 0) pos = ordem.length;
    ordem.splice(pos, 0, item);
    c.vez = ordem.length > 1 && pos <= atual ? atual + 1 : atual;   // quem está na vez continua na vez
    novos.push({ ini, pedida: { x: dados.x, y: dados.y } });
  }
  if (c.mapa && novos.length) MP.posicionarNovos(c.mapa, c.posicoes || (c.posicoes = {}), novos.map((n) => ({ id: n.ini.id, lado: "ini", pedida: n.pedida })));
  return novos.map((n) => n.ini);
}

/**
 * Confere um ataque de jogador (`ataque`: {nome, alcance}) no mapa (`nomeExibido`: o nome do tema, só para as mensagens). Corpo a corpo longe do alvo: avança sozinho se der (gasta deslocamento),
 * senão cancela. À distância: até 12 casas e com linha de visão; alvo com cobertura dá CA +2 nesta rolagem.
 * Devolve { cancelar: texto } | { aviso: texto } | {}. Altera `c` e `rol`.
 */
function conferirAtaqueNoMapa(c, ficha, ataque, rol, nomeExibido = ataque.nome) {
  MP.completarPosicoes(c);
  const alvo = (c.inimigos || []).find((i) => i.id === rol.alvo);
  const pa = c.posicoes?.[ficha.uid], pb = alvo && c.posicoes?.[alvo.id];
  if (!alvo || !pa || !pb) return {};
  const dist = MP.distancia(pa, pb);
  if (MP.alcanceDoAtaque(ataque) === "corpo") {
    if (dist <= 1) return {};
    const d = deslocamentoDe(c, ficha);
    const ap = MP.aproximar(c.mapa, MP.ocupantes(c), ficha.uid, pa, pb, Math.max(0, d.total - d.usado));
    if (!ap) return { cancelar: `${alvo.nome} está a ${MP.casas(dist)}: longe demais para um ataque corpo a corpo. Aproxime-se no mapa.` };
    c.posicoes[ficha.uid] = { ...ap.destino };
    d.usado += ap.custo;
    return { aviso: `${ficha.nome} avança até ${alvo.nome}.` };
  }
  if (dist > MP.ALCANCE_DISTANCIA) return { cancelar: `${alvo.nome} está a ${MP.casas(dist)}: longe demais para ${nomeExibido} (alcance de ${MP.ALCANCE_DISTANCIA} casas).` };
  if (!MP.linhaDeVisao(c.mapa, pa, pb)) return { cancelar: `Sem linha de visão até ${alvo.nome}.` };
  if (MP.temCobertura(c.mapa, pa, pb)) { rol.cd += 2; rol.cobertura = 2; rol.rotulo += " (cobertura +2)"; }
  // leva 28: de cima para baixo o acerto fica mais fácil (+2), de baixo para cima mais difícil (−2); entra na CA da rolagem
  const alt = MP.ajusteDeAltura(c.mapa, pa, pb);
  if (alt) { rol.cd -= alt; rol.altura = alt; rol.rotulo += alt > 0 ? ` (do alto +${alt})` : ` (alvo no alto −${-alt})`; }
  return {};
}

/** Imagem do mapa visto de cima (em segundo plano, como o fundo da cena). Só grava se ainda for o mesmo combate. */
function gerarImagemMapa(codigo, tema, c) {
  if (!c?.mapa || !c.id || !OPENROUTER_KEY || process.env.IMAGENS_DE_MAPA === "0") return;
  if (CRA?.modoGratis(codigo)) return;                       // modo grátis: fica o tabuleiro desenhado
  const id = c.id;
  M.gerarImagem(OPENROUTER_KEY, M.promptImagemMapa(tema, c.mapa), SERVER_BASE_URL, 1, "mapa", { aspect_ratio: MP.proporcaoDaImagem(c.mapa) })
    .then((url) => {
      // a ilustração reserva (SVG em data:) não serve de mapa: o app fica com o tabuleiro desenhado
      if (!url || url.startsWith("data:")) { console.error(`[mapa] ${codigo}: o combate ficou sem imagem (o app mostra o tabuleiro desenhado)`); return; }
      const atual = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
      if (!atual || atual.id !== id || !atual.mapa) return;     // o combate acabou ou é outro: a imagem não serve mais
      atual.mapa.imagem = url;
      salvarMesa(codigo, { combate: atual });
      broadcast(codigo, "atualizar", {});
      console.log(`[mapa] ${codigo}: imagem do mapa pronta`);
    })
    .catch((e) => console.error(`[mapa] ${codigo}: ${e?.message || e}`));
}

/** Imagem de fundo da cena, no estilo do tema (em segundo plano; cada imagem custa créditos). */
function gerarFundo(codigo, tema, cena) {
  if (!cena) return;
  // Fundo que já existe (biblioteca de prontos ou um já gerado para a mesma cena ou tipo de lugar): não gasta imagem
  const pronto = MH?.fundoPronto(tema, cena);
  if (pronto) { salvarMesa(codigo, { fundo: pronto }); broadcast(codigo, "atualizar", {}); return; }
  if (CRA?.modoGratis(codigo)) {                             // modo grátis: sem fundo pronto, a cena fica sem imagem (não a da cena anterior)
    if (db.prepare("SELECT fundo FROM mesas WHERE codigo = ?").get(codigo)?.fundo) { salvarMesa(codigo, { fundo: "" }); broadcast(codigo, "atualizar", {}); }
    return;
  }
  if (!OPENROUTER_KEY || process.env.IMAGENS_DE_FUNDO === "0") return;
  M.gerarImagem(OPENROUTER_KEY, M.promptImagem(tema, cena), SERVER_BASE_URL)
    .then((url) => { if (url) { MH?.guardarFundo(tema, cena, url); salvarMesa(codigo, { fundo: url }); broadcast(codigo, "atualizar", {}); } })
    .catch((e) => console.error(`[fundo] ${codigo}: ${e?.message || e}`));
}

const QUALIDADE_ARCO = process.env.QUALIDADE_ARCO === "rapido" ? "rapido" : "caprichado";

/**
 * Gera o arco da história com a IA (temperatura alta + semente e tempero sorteados, para variar).
 * Duas tentativas; se ambas falharem (ou a primeira estourar o tempo), usa o arco de reserva:
 * "A Mina de Pedra-Funda" no tema clássico, um arco mínimo de improviso nos outros.
 */
async function gerarArco(mesa, fichas) {
  const tema = T.temaPorId(mesa.tema);
  // as últimas aventuras do mesmo tema, de qualquer mesa: a nova tem de ser outra. Só título e tipo de vilão, nada dos jogadores
  const recentes = db.prepare("SELECT arco FROM mesas WHERE tema = ? AND codigo <> ? AND arco IS NOT NULL ORDER BY inicio DESC LIMIT 8").all(tema.id, mesa.codigo || "").map((l) => json(l.arco)).filter((a) => a?.titulo);
  const evitar = recentes.slice(0, 5).map((a) => texto(a.titulo, 60));
  // Aventura escolhida pelo grupo: o gancho dela entra no lugar da semente sorteada
  const aventura = AV.aventuraDoTema(mesa.aventura, tema.id) ? AV.aventuraPorId(mesa.aventura) : null;
  const semente = aventura ? AV.sementeDaAventura(aventura) : T.sortearSemente(tema, recentes.map((a) => a.semente)), tempero = T.sortearTempero();
  const criaturas = ENC.candidatos({ tema: tema.id, nivel: 1, lutas: lutasDaMesa(mesa), semente: `${mesa.codigo}|${Date.now()}` }).map((c) => c.tipo);
  const prompt = M.promptArco({ tema, duracao: mesa.duracao, fichas, tom: mesa.tom, vetos: mesa.vetos, desejos: mesa.desejos, semente, tempero, idioma: mesa.idioma, criaturas, evitar, mapa: MUN.blocoDoArco(mesa) });
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      const arco = M.normalizarArco(await M.perguntar(OPENROUTER_KEY, prompt, QUALIDADE_ARCO, 3000, 1.0));
      if (arco) return { ...arco, semente, tempero };
      console.log(`[arco] tentativa ${tentativa}: arco incompleto`);
    } catch (e) {
      console.log(`[arco] tentativa ${tentativa} falhou: ${e.message}`);
      if (/demorou demais/.test(e.message)) break; // não há tempo para outra tentativa antes de o app desistir
    }
  }
  const pedraFunda = tema.id === "classico" && (!aventura || aventura.id === "classico:1");
  const reserva = pedraFunda ? M.arcoPedraFunda() : M.arcoMinimo(tema, semente);
  return { ...reserva, semente, tempero, reserva: true };
}

/**
 * Campos do arco na resposta do Mestre: "ato" (avança só +1), "ajuste_arco" (guarda os 6 últimos)
 * e "fim" (só no ato 3). Chamado em toda resposta narrada do Mestre durante o jogo.
 */
function aplicarArco(codigo, r, fichas) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return;
  const m = db.prepare("SELECT fase, tema, arco, arcoAjustes, ato, arcoConcluido, dia FROM mesas WHERE codigo = ?").get(codigo);
  if (!m || m.fase !== "jogo") return;
  const campos = {};
  let arco = json(m.arco);
  if (!arco) { arco = M.arcoEfetivo(m); campos.arco = arco; }   // mesa antiga, sem arco gravado: fixa o de reserva
  const ato = M.numAto(m.ato);
  const concluido = !!Number(m.arcoConcluido);
  const entradas = [];

  const ajuste = typeof r.ajuste_arco === "string" ? texto(r.ajuste_arco, 240) : "";
  if (ajuste) campos.arcoAjustes = [...(json(m.arcoAjustes) || []), ajuste].slice(-6);

  let novoAto = null, concluiu = false;
  if (!concluido) {
    const pedido = Number(r.ato);
    if (Number.isFinite(pedido) && pedido > ato && ato < 3) {
      novoAto = ato + 1;                                          // nunca pula atos
      campos.ato = novoAto;
      entradas.push({ tipo: "sys", texto: `Ato ${novoAto} — ${arco.atos[novoAto - 1]?.nome || ["O Começo", "O Meio", "O Fim"][novoAto - 1]}` });
    } else if ((r.fim === true || r.fim === "true") && ato === 3) {
      campos.arcoConcluido = 1;
      concluiu = true;
      entradas.push({ tipo: "sys", texto: `Fim da aventura: ${arco.titulo}` });
    }
  }
  if (Object.keys(campos).length) salvarMesa(codigo, campos);
  if (entradas.length) {
    const ids = registrar(codigo, ...entradas);
    if (novoAto) { salvarMesa(codigo, { atoInicio: ids[0] }); NV.pedirPonto(codigo, entradas[0].texto); descansoSegueNoAto(codigo, novoAto, m.dia, fichas); }
  }
  if (concluiu) try { CQ?.aoConcluir(codigo); } catch (e) { console.error("[conquistas]", e.message); }
}

/** Ato novo no mesmo dia: quem já descansou hoje continua com o botão desligado no app (que compara o descanso com o ato). */
// `fichas`: as da jogada em andamento (ctx.fichas), que serão gravadas depois; sem elas, as do banco.
function descansoSegueNoAto(codigo, ato, diaMesa, fichas) {
  const dia = Math.max(1, Number(diaMesa) || 1);
  const lista = fichas ? Object.values(fichas)
    : db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo).map((r) => R.normalizarFicha(json(r.dados), r.uid));
  for (const f of lista) if (f.descansoDia === dia && f.descanso !== ato) { f.descanso = ato; salvarFicha(codigo, f); }
}

/** XP e subida de nível (100 × nível, até o 20): PV e mana máximos sobem sozinhos; pontos, magias e técnicas viram pendências. */
function ganharXp(ctx, f, quanto) {
  f.xp = (f.xp || 0) + Math.round(quanto * PG.efeitos(f).xpMult);          // talento Aprendizado Rápido: +25%
  while ((f.nivel || 1) < R.NIVEL_MAXIMO && f.xp >= (f.nivel || 1) * 100) {
    f.xp -= (f.nivel || 1) * 100;
    f.nivel = (f.nivel || 1) + 1;
    const pendencias = R.somarPendencias(f.pendencias, R.ganhosDoNivel(f.classe, f.nivel));
    const nova = R.normalizarFicha({ ...f, pendencias }, f.uid);  // recalcula PV, mana, proficiência e opções do novo nível
    Object.assign(f, nova, { pv: Math.min(nova.pvMax, f.pv + (nova.pvMax - f.pvMax)), mana: Math.min(nova.manaMax, f.mana + (nova.manaMax - f.manaMax)) });
    registrar(ctx.codigo, { tipo: "sys", texto: `${f.nome} subiu para o nível ${f.nivel}!`, ok: true });
  }
  salvarFicha(ctx.codigo, f);
}

// ── Inimigos um por vez (leva 27): antes, todos agiam no mesmo instante e as telas recebiam tudo junto ──
const { pausaDosInimigos } = require("./inimigos-pausa");
/** A fase dos inimigos ficou no meio por mais que isto (servidor reiniciou?): quem tentar agir destrava o combate. */
const INIMIGOS_PARADOS_MS = 30_000;
const inimigosAgindo = (c) => !!c?.inimigosAgindo && agora() - c.inimigosAgindo < INIMIGOS_PARADOS_MS;
function agendarInimigos(codigo, ms, tentativa = 0) {
  const t = setTimeout(() => { continuarInimigos(codigo, tentativa).catch((e) => console.error("[inimigos]", e)); }, ms);
  t.unref?.();
}
/** O próximo inimigo age: trava a mesa como uma ação (se alguém está no meio de algo, tenta de novo logo). */
async function continuarInimigos(codigo, tentativa) {
  const c = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
  if (!c?.inimigosAgindo) return;
  if (travar(codigo, "_inimigos", "")) { if (tentativa < 60) agendarInimigos(codigo, 500, tentativa + 1); return; }
  try {
    const ctx = carregar(codigo, null, { sistema: true });
    if (ctx) await avancarCombate(ctx, null);
  } finally { destravar(codigo); }
}

/** Passa a vez depois de `quemAgiu` (null = ninguém), resolve os turnos dos inimigos e narra. */
async function avancarCombate(ctx, quemAgiu) {
  const codigo = ctx.codigo;
  const m = db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
  const combate = json(m.combate);
  if (!combate) return;
  // fichas atualizadas (o turno pode ter mudado a vida de alguém)
  for (const f of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) ctx.fichas[f.uid] = R.normalizarFicha(json(f.dados), f.uid);

  // leva 28: quem se levantou (cura, Levantar, 20 no teste) não carrega os testes contra a morte
  for (const f of Object.values(ctx.fichas)) if (f.pv > 0 && MO.limpar(f)) salvarFicha(codigo, f);

  if (!R.combateAcabou(combate, ctx.fichas)) {
    const antes = Object.fromEntries(Object.values(ctx.fichas).map((f) => [f.uid, f.pv]));
    const chaveVez = () => R.chaveDaVez(combate);                // leva 28: o bloco da vez (os heróis seguidos agem juntos)
    const vezAntes = chaveVez();
    if (combate.mapa) MP.completarPosicoes(combate);
    const turno = VET.comMoral(MH.opcoesDeTurno(ctx));          // condições com duração, fuga e rendição pela moral (veterano.js) e CA de quem está protegido
    const pausa = pausaDosInimigos(combate);                     // leva 27: um inimigo por vez, com pausa (0 = todos de uma vez)
    const mudadas = new Set();                                   // leva 28: mana das reações e testes contra a morte
    const rolarDano = (expr) => R.rolar(expr).total;
    const base = EF.opcoesDeTurno({ ...(combate.mapa ? { tatica: RE.taticaComReacoes(combate, MP.criarTatica(combate)) } : {}), ...turno,
      ...PG.opcoesDeTurno(rolarDano), umInimigo: pausa > 0 });          // CA de talentos, Último Suspiro, Pele de Espinhos; condições e raças (leva 25)
    const ocorrido = R.passarVez(combate, ctx.fichas, quemAgiu, SU.opcoesDeTurno(combate, {
      ...base,
      ...RM.opcoesDeTurno(combate, ctx.fichas, mudadas, { aplicarStatus: require("./melhorias").aplicarStatus }),   // Escudo Arcano e Contramágica
      testeDeMorte: ctx.mesa.testesMorte === 0 ? null : (f) => { const r = MO.testeDeMorte(f); if (r.mudou) mudadas.add(f); return r; },
    }, rolarDano));                                              // chão em chamas no começo da vez e no caminho dos inimigos
    SU.limpar(combate);
    for (const l of EF.depoisDoTurno(combate)) ocorrido.push({ linha: l, log: { texto: l, ok: null, tipo: "sys" } });   // a muralha cai
    PR?.turnoDosInimigos(codigo, combate, ocorrido.map((o) => o.log.texto), ctx.fichas);   // prêmios: o turno dos inimigos não tem dono (só os ataques de oportunidade)
    try { CQ?.aoOcorrer(codigo, ocorrido, ctx.fichas); } catch (e) { console.error("[conquistas]", e.message); }   // acertou um ataque de oportunidade
    if (chaveVez() !== vezAntes || (combate.mapa && !combate.deslocamento)) zerarDeslocamento(combate, ctx.fichas); // a vez mudou: deslocamento novo
    if (chaveVez() !== vezAntes) { combate.turno = null; delete combate.turnos; }                                     // e turno novo
    for (const id of R.membrosDaVez(combate)) turnoDe(combate, id);
    // leva 27: as linhas de cada inimigo se juntam até o fim da fase dos inimigos, e o Mestre narra tudo de uma vez
    const linhasDaFase = [...(Array.isArray(combate.linhasInimigos) ? combate.linhasInimigos : []), ...ocorrido.map((o) => o.linha)].slice(-60);
    if (ocorrido.maisInimigos) { combate.inimigosAgindo = agora(); combate.linhasInimigos = linhasDaFase; }
    else { delete combate.inimigosAgindo; delete combate.linhasInimigos; }
    for (const f of Object.values(ctx.fichas)) if (f.pv !== antes[f.uid] || turno.mudadas.has(f) || mudadas.has(f)) salvarFicha(codigo, f);
    salvarMesa(codigo, { combate });
    ctx.mesa.combate = combate;
    // ok = bom para o grupo; movimentos (ok null) são neutros
    for (const o of ocorrido) registrar(codigo, { tipo: o.log.tipo || "roll", texto: o.log.texto, ok: o.log.ok == null ? null : !o.log.ok, ...(o.log.dados ? { dados: o.log.dados } : {}) });
    if (ocorrido.maisInimigos) {                                  // o próximo inimigo age depois da pausa; a narração fica para o fim
      broadcast(codigo, "atualizar", {});
      agendarInimigos(codigo, pausa);
      return;
    }
    if (linhasDaFase.length && OPENROUTER_KEY) {
      const prox = R.vezAtual(combate);
      try {
        const r = await M.perguntar(OPENROUTER_KEY, `${M.contexto({ ...m, combate }, Object.values(ctx.fichas), ctx.recentes.filter((l) => l.tipo === "narr").slice(-4))}\n\nTurno dos inimigos. As falas do Mestre acima já foram ouvidas: não repita as imagens, os verbos nem o começo delas. Narre o que aconteceu, com base exatamente nestes resultados (movimentos no mapa e ataques) já resolvidos pelo código:\n${linhasDaFase.join("\n")}${prox && prox.tipo === "pj" ? `\nDepois disso é a vez de ${nomesDaVez(combate)}.` : ""}\nNão peça testes. Deixe "teste", "combate" e "efeitos" vazios.`, m.qualidade || "rapido", 3000, 0.4);
        if (r?.narracao) registrar(codigo, { tipo: "narr", texto: texto(r.narracao, 2000) });
        aplicarArco(codigo, r, ctx.fichas);
      } catch (e) {
        console.log(`[avancarCombate] narração falhou: ${e.message}`);
      }
    }
  }

  if (R.combateAcabou(combate, ctx.fichas)) {
    const vivos = Object.values(ctx.fichas).filter((f) => f.pv > 0);
    for (const f of Object.values(ctx.fichas)) if (MO.limpar(f)) salvarFicha(codigo, f);   // a luta acabou: os testes contra a morte zeram
    salvarMesa(codigo, { combate: null });
    ctx.mesa.combate = null;
    MH.aoFimDoCombate(ctx);
    VET.aoFimDoCombate(ctx, combate);                                // quem se rendeu vira prisioneiro
    try { VC?.aoFimDoCombate(ctx, combate, vivos.length > 0); } catch (e) { console.error(`[video] ${e.message}`); }   // guarda a luta para o vídeo
    const premiados = PR?.aoFimDoCombate(ctx, combate, vivos.length > 0);   // prêmios da batalha: os títulos no diário e o cartão (sem IA)
    if (vivos.length) {
      registrar(codigo, { tipo: "sys", texto: "Combate encerrado. Vitória do grupo!" });
      for (const f of vivos) ganharXp(ctx, f, 25);
      // leva 27: o Herói da Batalha ganha uma 4ª opção de saque (incomum ou melhor)
      NV.aoVencer(ctx, vivos, combate.inimigos, { heroi: (Array.isArray(premiados) && premiados.find((x) => x.id === "heroi")?.uid) || "" });
      try { CQ?.aoVencer(codigo, vivos, combate.inimigos); } catch (e) { console.error("[conquistas]", e.message); }
      try { NT?.aoVencer(codigo, vivos); } catch (e) { console.error("[natal]", e.message); }   // presente de Natal: ouro e uma joia rara
    } else {
      // ninguém fica preso numa mesa sem jogadores de pé
      for (const f of Object.values(ctx.fichas)) { f.pv = 1; salvarFicha(codigo, f); }
      registrar(codigo, { tipo: "sys", texto: "O grupo caiu. Vocês despertam mais tarde, feridos, com 1 PV cada." });
    }
    broadcast(codigo, "combate-fim", {});
  }
  broadcast(codigo, "atualizar", {});
}

// ── Novidades: saque, loja, descanso curto, crônica, bestiário, pontos de salvamento e epílogo ──
NV = require("./novidades").instalar({ app, db, authMw, limiteIA, mesaDoMembro, carregar, salvarMesa, salvarFicha, registrar, broadcast, erro, json, texto, agora,
  travar, destravar, M, T, TRAVA_MS, msgErro, chaveIA: () => OPENROUTER_KEY });
// ── Novidades por e-mail, só para quem aceitar em Ajustes → Conta (leva 26) ──
require("./avisos-email").instalar({ app, db, authMw, adminMw, erro, baseUrl: () => SERVER_BASE_URL });
// ── Conquistas da conta (leva 26): marcos que valem em todas as mesas; lista em GET /api/conquistas ──
CQ = require("./conquistas").instalar({ app, db, authMw, registrar, broadcast,
  nomeNaMesa: (codigo, uid) => json(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid)?.dados)?.nome || "" });
// ── Presente de Natal (2026-12-24): quem vencer um combate em 24 ou 25/12 ganha ouro e uma joia rara, um por dia ──
NT = require("./natal").instalar({ db, registrar, salvarFicha, agora });
// ── Forja de armas com joias (leva 25): só fora de combate, como a loja ──
FJ.instalar({ app, authMw, mesaDoMembro, carregar, salvarFicha, registrar, broadcast, erro, texto, idiomaDe: (req) => M.idiomaValido(req.get("x-idioma")),
  aoForjar: (codigo, f) => CQ?.dar(f.uid, "forjador", codigo, f.nome),
  ocupada: (mesa) => !!(mesa.processando && agora() - (json(mesa.processando)?.desde || 0) < TRAVA_MS) });

// ── Melhorias só de servidor: memória da campanha, clima, elementos, condições, fuga, fundos reaproveitados e uso da IA ──
MH = require("./melhorias").instalar({ app, db, adminMw, salvarMesa, salvarFicha, registrar, broadcast, erro, json, texto, M, T, ganharXp,
  baseUrl: () => SERVER_BASE_URL, pastaPublica: require("path").join(__dirname, "public") });
// ── Mestre veterano: o servidor decide custos, ameaças, reações e moral; o Mestre só conta ──
VET = require("./veterano").instalar({ db, salvarMesa, salvarFicha, registrar, json, M, T });

// ── Painel de administração: métricas para os gráficos (só leitura) ──
require("./painel").instalar({ app, db, adminMw, erro, json, T });

// ── Progressão (talentos, subclasses, redistribuir), votação do grupo, minigames e projeção da mesa ──
const idiomaDe = (req) => M.idiomaValido(req.get("x-idioma"));
PG.instalar({ app, db, authMw, mesaDoMembro, salvarFicha, registrar, broadcast, erro, json, R, idiomaDe });
PUSH = require("./push").instalar({ app, db, authMw, erro, json, R });
// Mercado dos jogadores (leva 27): anunciar, cancelar e comprar itens de quem está na mesma mesa
MK = require("./mercado").instalar({ app, db, authMw, mesaDoMembro, carregar, salvarMesa, salvarFicha, registrar, broadcast, erro, json, texto, agora,
  ocupada: (mesa) => !!(mesa.processando && agora() - (json(mesa.processando)?.desde || mesa.processando?.desde || 0) < TRAVA_MS),
  NV: require("./novidades"), R, IU, push: () => PUSH, idiomaDe });
// Aventura de treino (leva 26): o Mestre ensina fazendo
M.acrescentarAoContexto(AV.contextoDoTreino);
VT = require("./votacao").instalar({ app, db, authMw, mesaDoMembro, salvarMesa, registrar, broadcast, erro, json, texto, agora, M, janelaOnlineMs: ONLINE_WINDOW_MS,
  // descansar até amanhã pela votação (leva 26)
  descanso: {
    motivo: motivoSemDescanso,
    aplicar: (codigo) => {
      registrar(codigo, { tipo: "sys", texto: "O grupo descansa até o amanhecer." });
      virarDia(codigo);
      MH.guardarAmbiente(codigo, { periodo: "manha" });               // acordaram: a tela não fica na noite de ontem
      try { CQ?.aoDescansarEmGrupo(codigo); } catch (e) { console.error("[conquistas]", e.message); }
    },
  } });
MG.instalar({ app, db, authMw, mesaDoMembro, salvarMesa, registrar, broadcast, erro, json,
  // a chance mostrada no rótulo (CHANCE_VISIVEL=1) acompanha o bônus do minigame
  aoAjustar: (rol) => { rol.rotulo = String(rol.rotulo || "").replace(/\(chance \d+%\)/, `(chance ${require("./melhorias").chanceDeSucesso(rol.bonus, rol.cd)}%)`); } });
PJ = require("./projecao").instalar({ app, db, authMw, mesaDoMembro, erro, json, texto, agora, broadcast, R, T, clientes: () => wss.clients,
  votacao: (codigo) => VT.ler(codigo), relogios: (mesa) => VET.relogiosDaMesa(mesa), premios: (mesa) => (PR ? PR.paraTv(mesa.codigo) : null), arco: (mesa) => M.arcoPublico(mesa), mundo: (mesa) => { const m = { mundo: mesa.mundo }; MH.mesaPublica(m); return m; },
  janelaOnlineMs: ONLINE_WINDOW_MS, travaMs: TRAVA_MS });
// ── Créditos: o líder da mesa paga as chamadas à IA; pedidos de compra e créditos manuais pelo painel ──
CRA = CR.instalar({ app, db, authMw, adminMw, erro, codigoValido, ehMembro, M, registrar });
// ── Vídeo do combate, sem IA: o dono gera em Ajustes → Vídeos (o celular grava a animação 3D e o servidor junta o som) ──
VC = require("./video-combate").instalar({ app, db, authMw, mesaDoMembro, erro, json, agora, broadcast, registrar, T,
  baseUrl: () => SERVER_BASE_URL, pastaPublica: require("path").join(__dirname, "public"),
  pastaVideos: process.env.VIDEO_PASTA || require("path").join(__dirname, "videos"), traduzir: EN.traduzir, corpoDoFilme: corpoDoVideo,
  figuraDaFicha: (f) => require("./projecao").figuraDaFicha(f), mundo: (mesa) => { const m = { mundo: mesa.mundo }; MH.mesaPublica(m); return m; } });
// ── Prêmios da batalha: um título para cada jogador no fim da luta e o cartão com os retratos (ffmpeg, sem IA) ──
PR = require("./premios").instalar({ app, db, json, agora, registrar, broadcast, baseUrl: () => SERVER_BASE_URL,
  pastaCartoes: process.env.CARTOES_PASTA || require("path").join(__dirname, "cartoes"),
  imagemLocal: (...a) => VC.imagemLocal(...a), procurarFfmpeg: require("./video-combate").procurarFfmpeg, procurarFonte: require("./video-combate").procurarFonte });

// ── Ritmo: o Mestre empurra a história quando ela empaca e narra algo quando a mesa fica parada ──
/**
 * Evento de mesa parada: o Mestre narra algo que acontece na cena. Roda no contexto de um pedido de quem está
 * online, para os créditos valerem como nas outras chamadas (o líder paga; sem créditos, não acontece).
 */
function narrarMesaParada(codigo, uid) {
  if (!OPENROUTER_KEY) return Promise.resolve(false);
  if (CRA?.modoGratis(codigo)) return Promise.resolve(false);   // não gasta as narrações grátis do dia sem ninguém agir
  const req = { uid, body: { codigo }, params: {}, path: "", get: () => "" };
  const executar = async () => {
    const ctx = carregar(codigo, uid);
    if (!ctx || ctx.mesa.fase !== "jogo" || ctx.mesa.combate || ctx.mesa.rolagem) return false;
    if (travar(codigo, "mestre", "")) return false;
    try {
      const r = RTM.limparEvento(await M.perguntar(OPENROUTER_KEY, `${M.contexto(ctx.mesa, Object.values(ctx.fichas), ctx.recentes)}\n\n${RTM.promptEvento()}`, ctx.mesa.qualidade || "rapido", 2000, 0.8));
      if (!r) return false;
      await aplicar(ctx, r, false, null);
      return true;
    } catch (e) { console.error("[ritmo] evento:", e.message); return false; }
    finally { destravar(codigo); }
  };
  return new Promise((ok) => CR.contextoMw(req, null, () => ok(executar())));
}
// ── A IA joga pelo ausente: a vez de um jogador passou do tempo da mesa (regras em ausente.js) ──

/**
 * Mago da IA: antes de atacar, vai para a casa alcançável mais segura que ainda tenha um inimigo à vista e ao alcance
 * (longe de quem está colado nele). Fica onde está se a casa atual já é a melhor.
 */
function reposicionarADistancia(ctx, c, f) {
  MP.completarPosicoes(c);
  const pa = c.posicoes?.[f.uid];
  const inimigos = (c.inimigos || []).filter((i) => i.pv > 0 && c.posicoes?.[i.id]).map((i) => c.posicoes[i.id]);
  if (!pa || !inimigos.length) return;
  const d = deslocamentoDe(c, f), resta = Math.max(0, d.total - d.usado);
  const casas = MP.alcancaveis(c.mapa, MP.ocupantes(c), f.uid, pa, resta);
  const k = AU.casaADistancia(casas, inimigos, { distancia: MP.distancia, alcance: MP.ALCANCE_DISTANCIA, visao: (a, b) => MP.linhaDeVisao(c.mapa, a, b) });
  if (!k || (k.x === pa.x && k.y === pa.y)) return;
  c.posicoes[f.uid] = { x: k.x, y: k.y };
  d.usado += k.custo;
  registrar(ctx.codigo, { tipo: "sys", texto: `${f.nome} se reposiciona em ${MP.rotulo(k)}, longe dos inimigos.` });
}

/**
 * A jogada da IA por `f`, na vez dele: poção de cura se estiver mal, depois o melhor ataque que alcança o inimigo
 * mais perto (com o dado rolado e a narração); sem alvo ao alcance, anda na direção dele. O mago mantém distância:
 * se reposiciona, só ataca de longe e nunca avança. Quem chama trava a mesa.
 */
async function jogadaDaIA(ctx, f) {
  const codigo = ctx.codigo, c = ctx.mesa.combate, tema = ctx.mesa.tema;
  const turno = turnoDe(c, f.uid);
  if (!turno) return;
  const pocao = !turno.itemUsado && AU.pocaoDeCura(f, R.TIPOS_RAPIDOS);
  if (pocao) {
    gastarItem(f, pocao, 1);
    const rc = R.rolar(pocao.efeito.slice(5));
    const cura = rc.total;
    f.pv = Math.min(f.pvMax, f.pv + cura);
    registrar(codigo, { tipo: "roll", texto: `${f.nome} usa ${pocao.nome}: ${f.nome} recupera ${cura} PV`, ok: true,
      dados: { cura: true, dano: R.resumoDano(rc, cura), efeito: { tipo: "cura", de: f.nome, para: f.nome, item: true } } });
    salvarFicha(codigo, f);
    turno.itemUsado = true;
  }
  if (turno.acaoUsada) { salvarMesa(codigo, { combate: c }); return; }
  // leva 25: curar um aliado muito ferido ou abençoar o grupo vale mais que atacar
  const apoio = AU.magiaDeApoio(f, c, Object.values(ctx.fichas));
  if (apoio) {
    const r = await conjurarSemRolagem(ctx, f, apoio.magia, apoio.alvo);
    if (!r.erro) { turno.acaoUsada = true; salvarMesa(codigo, { combate: c }); return; }
  }
  const longe = AU.mantemDistancia(f) && !!c.mapa;
  if (longe) reposicionarADistancia(ctx, c, f);
  const opcoes = AU.opcoesDeAtaque(f, MP.alcanceDoAtaque).filter((op) => !longe || op.alcance === "distancia");
  for (const alvo of AU.alvosEmOrdem(c, f.uid, MP.distancia)) {
    for (const op of opcoes) {
      const arma = op.magia ? armaDaMagia(f, op.magia) : op.ataque;
      const p = prepararAtaque(c, f, arma, alvo.id, true, tema);
      if (p.erro) continue;
      turno.acaoUsada = true;
      registrar(codigo, { tipo: "acao", autor: f.uid, nome: f.nome, texto: op.magia ? `Conjura ${noTema(tema, op.magia.nome)} em ${alvo.nome}.` : `Ataca ${alvo.nome} com ${noTema(tema, arma.nome)}.` });
      if (p.aviso) registrar(codigo, { tipo: "sys", texto: p.aviso });
      if (p.avisoArea) registrar(codigo, { tipo: "sys", texto: p.avisoArea });
      montarAtaque(ctx, f, p.rolagem, !!op.magia);
      salvarMesa(codigo, { combate: c, rolagem: p.rolagem });
      ctx.mesa.rolagem = p.rolagem;
      broadcast(codigo, "atualizar", {});
      await resolverComExtra(ctx, f);
      return;
    }
  }
  // Nenhum ataque alcança: o mago fica onde está; os outros andam o que puderem na direção do inimigo mais perto
  if (longe) {
    registrar(codigo, { tipo: "sys", texto: `${f.nome} mantém distância, sem alvo à vista.` });
    salvarMesa(codigo, { combate: c });
    return;
  }
  const perto = AU.alvosEmOrdem(c, f.uid, MP.distancia)[0];
  const pa = c.mapa && c.posicoes?.[f.uid], pb = perto && c.posicoes?.[perto.id];
  if (pa && pb) {
    const d = deslocamentoDe(c, f), resta = Math.max(0, d.total - d.usado);
    const casas = MP.alcancaveis(c.mapa, MP.ocupantes(c), f.uid, pa, resta);
    const melhor = casas.reduce((m, k) => (!m || MP.distancia(k, pb) < MP.distancia(m, pb) || (MP.distancia(k, pb) === MP.distancia(m, pb) && k.custo < m.custo) ? k : m), null);
    if (melhor && MP.distancia(melhor, pb) < MP.distancia(pa, pb)) {
      c.posicoes[f.uid] = { x: melhor.x, y: melhor.y };
      d.usado += melhor.custo;
      registrar(codigo, { tipo: "sys", texto: `${f.nome} avança na direção de ${perto.nome}.` });
      salvarMesa(codigo, { combate: c });
      return;
    }
  }
  registrar(codigo, { tipo: "sys", texto: `${f.nome} espera, sem alvo ao alcance.` });
  salvarMesa(codigo, { combate: c });
}

/**
 * Joga a vez vencida de `uid` (confere de novo: alguém pode ter jogado). Roda no contexto de créditos de um pedido
 * dele, como o evento de mesa parada: a narração é paga pelo líder; sem créditos, a jogada vale sem narração.
 * Devolve true se jogou.
 */
function jogarPeloAusente(codigo, uid) {
  const req = { uid, body: { codigo }, params: {}, path: "", get: () => "" };
  const executar = async () => {
    const ctx = carregar(codigo, uid);
    if (!ctx || ctx.mesa.fase !== "jogo") return false;
    const c = ctx.mesa.combate;
    if (AU.vezVencida(c, ctx.mesa, agora(), R.vezAtual) !== uid) return false;
    const rol = ctx.mesa.rolagem;
    if (rol && rol.jogador !== uid) return false;
    const f = ctx.fichas[uid];
    const nome = f?.nome || ctx.mesa.membros[uid] || "?";
    if (travar(codigo, uid, ctx.mesa.membros[uid] || nome)) return false;     // alguém está agindo: confere de novo depois
    try {
      const chaveVez = (x) => R.chaveDaVez(x);
      const antes = chaveVez(c);
      registrar(codigo, { tipo: "sys", texto: `${nome} não jogou em ${AU.configDaMesa(ctx.mesa).minutos} min: a IA joga a vez.` });
      if (f && f.pv > 0) {
        if (rol) await resolverComExtra(ctx, f);                     // a jogada que ficou esperando o dado
        else await jogadaDaIA(ctx, f);
      }
      // a vez passa, se a jogada já não a passou (no bloco, só a deste herói)
      const atual = json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);
      if (atual && chaveVez(atual) === antes && R.naVez(atual, uid)) await avancarCombate(ctx, uid);
      else broadcast(codigo, "atualizar", {});
      return true;
    } catch (e) { console.error("[ia-ausente]", e); return false; }
    finally { destravar(codigo); }
  };
  return new Promise((ok) => CR.contextoMw(req, null, () => ok(executar())));
}

/** Confere os combates em andamento e joga as vezes vencidas. Devolve quantas jogou. */
let conferindoAusentes = false;
async function jogarPelosAusentes() {
  if (conferindoAusentes) return 0;
  conferindoAusentes = true;
  let n = 0;
  try {
    const t = agora();
    const mesas = db.prepare("SELECT codigo, combate, iaAusente, iaAusenteMin FROM mesas WHERE fase = 'jogo' AND combate IS NOT NULL AND COALESCE(iaAusente, 1) != 0").all();
    for (const m of mesas) {
      const uid = AU.vezVencida(json(m.combate), m, t, R.vezAtual);
      if (uid && await jogarPeloAusente(m.codigo, uid)) n++;
    }
  } catch (e) { console.error("[ia-ausente]", e.message); }
  finally { conferindoAusentes = false; }
  return n;
}
if (process.env.IA_AUSENTE !== "0") setInterval(() => { jogarPelosAusentes(); }, AU.INTERVALO_MS).unref();

// ── Sugestões dos jogadores (Ajustes → Sobre → Enviar sugestão) e a aba Sugestões do painel ──
require("./sugestoes").instalar({ app, db, authMw, adminMw, erro, agora });
const RTM = require("./ritmo");
RT = RTM.instalar({ app, db, adminMw, erro, json, agora, M, travaMs: TRAVA_MS, narrarParado: narrarMesaParada, aoEmpurrar: (ctx) => VET.aoEmpurrar(ctx),
  temporizador: process.env.RITMO_EVENTOS !== "0",
  digitando: (codigo) => { limparDigitando(codigo); return !!digitando.get(codigo)?.size; },
  online: (codigo) => db.prepare("SELECT uid FROM membros WHERE codigo = ? AND ultimaAtividade > ? ORDER BY ultimaAtividade DESC").all(codigo, agora() - ONLINE_WINDOW_MS).map((m) => m.uid) });

// ── WebSocket: avisos em tempo real (o app consulta o estado ao receber qualquer aviso) ──
const server = http.createServer(app);
server.timeout = 120_000; // 2 min — Cloudflare tunnel proxyReadTimeout
const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  ws.vivo = true;
  ws.on("pong", () => { ws.vivo = true; });
  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data);
      if (PJ.aoConectar(ws, msg)) return;                 // tela de projeção: só leitura, com a chave dela
      const codigo = codigoValido(msg.mesa);
      const userId = codigo && usuarioDoToken({ headers: { authorization: `Bearer ${String(msg.token || "")}` } });
      if (codigo && userId && ehMembro(codigo, userId)) { ws.mesa = codigo; ws.uid = userId; ws.send(JSON.stringify({ evento: "pronto", dados: {} })); }
      else ws.send(JSON.stringify({ evento: "recusado", dados: {} }));
    } catch {}
  });
});
// Mantém a conexão viva atrás do túnel (que derruba conexões ociosas)
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) { ws.terminate(); continue; }
    ws.vivo = false;
    try { ws.ping(); } catch {}
  }
}, 25_000).unref();

// ── Start ──
if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🎲 Mesa Viva — Servidor rodando em http://0.0.0.0:${PORT}`);
    console.log(`   API key: ${OPENROUTER_KEY ? "✅ configurada" : "❌ OPENROUTER_API_KEY não encontrada"}`);
    console.log(`   Painel admin: ${ADMIN_PASS ? "✅ ativo" : "⛔ desativado (defina ADMIN_PASS)"}`);
    console.log(`   DB: ${DB_PATH}\n`);
    setInterval(() => { try { db.exec("PRAGMA wal_checkpoint(TRUNCATE)"); } catch (e) {} }, 600_000).unref();
    // leva 27: a fase dos inimigos que ficou no meio quando o servidor parou continua sozinha
    try { for (const r of db.prepare("SELECT codigo FROM mesas WHERE combate LIKE '%\"inimigosAgindo\"%'").all()) agendarInimigos(r.codigo, 2000); } catch (e) { console.error("[inimigos]", e.message); }
  });
}

module.exports = { app, server, db, ritmo: () => RT, jogarPelosAusentes, encerrarTurnosParados, video: VC, premios: PR, continuarInimigos, natal: NT, videosDado: VIDEOS_DADO };
