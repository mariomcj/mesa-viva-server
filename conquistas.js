/**
 * Conquistas (leva 26): marcos do jogador que valem em todas as mesas (ficam na conta, não no personagem).
 *
 * O servidor dá a conquista no momento em que ela acontece (vitória, 20 natural, forja...) e escreve uma linha no
 * diário da mesa ("Conquista de Ana: Primeiro sangue."). O app mostra a lista em Ajustes → Conquistas
 * (GET /api/conquistas), com as que faltam apagadas.
 *
 * Tabelas: `conquistas` (uid, id, t, codigo) e `conquistas_contagem` (uid, chave, n) para as que contam (vitórias).
 */
"use strict";

const LISTA = [
  { id: "primeiro_passo", icone: "flag", nome: "Primeiro passo", nomeEn: "First step",
    desc: "Comece a sua primeira aventura.", descEn: "Start your first adventure." },
  { id: "primeiro_sangue", icone: "swords", nome: "Primeiro sangue", nomeEn: "First blood",
    desc: "Vença o seu primeiro combate.", descEn: "Win your first combat." },
  { id: "veterano", icone: "shield", nome: "Veterano", nomeEn: "Veteran",
    desc: "Vença 10 combates.", descEn: "Win 10 combats." },
  { id: "critico", icone: "d20", nome: "20 natural", nomeEn: "Natural 20",
    desc: "Tire um 20 no dado num ataque.", descEn: "Roll a 20 on an attack." },
  { id: "explosao", icone: "explosao", nome: "Explosão", nomeEn: "Blast",
    desc: "Acerte 3 ou mais inimigos com um único golpe de área.", descEn: "Hit 3 or more enemies with a single area attack." },
  { id: "cacador", icone: "coroa", nome: "Caçador de chefes", nomeEn: "Boss hunter",
    desc: "Derrote um chefe (um inimigo com 40 PV ou mais).", descEn: "Defeat a boss (an enemy with 40 HP or more)." },
  { id: "alerta", icone: "olho", nome: "Sempre alerta", nomeEn: "Always alert",
    desc: "Acerte um ataque de oportunidade.", descEn: "Land an opportunity attack." },
  { id: "forjador", icone: "bigorna", nome: "Mãos de ferreiro", nomeEn: "Smith's hands",
    desc: "Encaixe uma joia numa arma, na forja.", descEn: "Set a gem into a weapon at the forge." },
  { id: "generoso", icone: "presente", nome: "Generoso", nomeEn: "Generous",
    desc: "Entregue uma arma ou uma peça a alguém do grupo.", descEn: "Give a weapon or a piece of gear to someone in the party." },
  { id: "rico", icone: "moedas", nome: "Bolsa pesada", nomeEn: "Heavy purse",
    desc: "Junte 1.000 de ouro.", descEn: "Gather 1,000 gold." },
  { id: "acampamento", icone: "fogueira", nome: "Acampamento", nomeEn: "Campfire",
    desc: "Descanse até o amanhecer pela votação do grupo.", descEn: "Rest until dawn through a party vote." },
  { id: "nivel_5", icone: "estrela", nome: "Aventureiro", nomeEn: "Adventurer",
    desc: "Chegue ao nível 5.", descEn: "Reach level 5." },
  { id: "nivel_10", icone: "estrela", nome: "Herói", nomeEn: "Hero",
    desc: "Chegue ao nível 10.", descEn: "Reach level 10." },
  { id: "nivel_20", icone: "estrela", nome: "Lenda", nomeEn: "Legend",
    desc: "Chegue ao nível 20.", descEn: "Reach level 20." },
  { id: "fim_jornada", icone: "livro", nome: "Fim de jornada", nomeEn: "Journey's end",
    desc: "Conclua uma aventura inteira.", descEn: "Finish a whole adventure." },
];
const POR_ID = new Map(LISTA.map((c) => [c.id, c]));
/**
 * Leva 27: o cartão de compartilhar a conquista (app 0.2.24) mostra o grau (1, 2 ou 3 estrelas) e o feito no passado.
 * Vai em `dados.conquista` na linha do diário; app antigo ignora (só lê `dados` em rolagens, efeitos e prêmios).
 */
const CARTAO = {
  primeiro_passo: ["comum", "Começou a primeira aventura.", "Set out on a first adventure."],
  primeiro_sangue: ["comum", "Venceu o primeiro combate.", "Won a first combat."],
  veterano: ["lendaria", "Venceu 10 combates.", "Won 10 combats."],
  critico: ["comum", "Tirou um 20 no dado num ataque.", "Rolled a 20 on an attack."],
  explosao: ["rara", "Acertou 3 inimigos com um único golpe de área.", "Hit 3 enemies with a single area attack."],
  cacador: ["rara", "Derrotou um chefe.", "Defeated a boss."],
  alerta: ["comum", "Acertou um ataque de oportunidade.", "Landed an opportunity attack."],
  forjador: ["comum", "Encaixou uma joia numa arma, na forja.", "Set a gem into a weapon at the forge."],
  generoso: ["comum", "Deu uma arma ou peça a alguém do grupo.", "Gave a weapon or gear to a party member."],
  rico: ["rara", "Juntou 1.000 de ouro.", "Gathered 1,000 gold."],
  acampamento: ["comum", "Descansou com o grupo até o amanhecer.", "Rested with the party until dawn."],
  nivel_5: ["rara", "Chegou ao nível 5.", "Reached level 5."],
  nivel_10: ["lendaria", "Chegou ao nível 10.", "Reached level 10."],
  nivel_20: ["lendaria", "Chegou ao nível 20.", "Reached level 20."],
  fim_jornada: ["rara", "Concluiu uma aventura inteira.", "Finished a whole adventure."],
};
/** O que o cartão da conquista precisa (id, ícone, nomes, grau e o feito em pt/en). */
function dadosDoCartao(c) {
  const [grau, feito, feitoEn] = CARTAO[c.id] || ["comum", "", ""];
  return { id: c.id, icone: c.icone, nome: c.nome, nomeEn: c.nomeEn, grau, feito, feitoEn };
}
const VITORIAS_VETERANO = 10;
const OURO_RICO = 1000;
const PV_CHEFE = 40;

/** Inimigo que conta como chefe: marcado pelo Mestre ou com 40 PV ou mais. */
const ehChefe = (i) => !!i && (i.chefe === true || (Number(i.pvMax) || 0) >= PV_CHEFE);

/**
 * Liga as tabelas e a rota; devolve os ganchos.
 * `d`: { app, db, authMw, registrar, broadcast, nomeNaMesa(codigo, uid) }.
 */
function instalar(d) {
  const { app, db, authMw, registrar, broadcast } = d;
  db.exec("CREATE TABLE IF NOT EXISTS conquistas (uid TEXT NOT NULL, id TEXT NOT NULL, t INTEGER NOT NULL, codigo TEXT DEFAULT '', PRIMARY KEY (uid, id))");
  db.exec("CREATE TABLE IF NOT EXISTS conquistas_contagem (uid TEXT NOT NULL, chave TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (uid, chave))");
  const ja = new Set();                       // "uid:id" já dadas (evita ir ao banco a cada ficha salva)
  const tem = (uid, id) => {
    if (ja.has(`${uid}:${id}`)) return true;
    const r = db.prepare("SELECT 1 FROM conquistas WHERE uid = ? AND id = ?").get(uid, id);
    if (r) ja.add(`${uid}:${id}`);
    return !!r;
  };

  /** Dá a conquista (uma vez por conta) e anota no diário da mesa. Devolve true se era nova. */
  function dar(uid, id, codigo, nome) {
    const c = POR_ID.get(id);
    if (!uid || !c || tem(uid, id)) return false;
    const r = db.prepare("INSERT OR IGNORE INTO conquistas (uid, id, t, codigo) VALUES (?, ?, ?, ?)").run(uid, id, Date.now(), codigo || "");
    ja.add(`${uid}:${id}`);
    if (!r.changes) return false;
    const quem = nome || (codigo && d.nomeNaMesa ? d.nomeNaMesa(codigo, uid) : "") || "";
    if (codigo && quem) {
      registrar(codigo, { tipo: "sys", ok: true, texto: `Conquista de ${quem}: ${c.nome}.`, dados: { conquista: dadosDoCartao(c) } });
      broadcast(codigo, "conquista", { uid, id });
    }
    return true;
  }
  /** Soma 1 no contador e devolve o total. */
  function contar(uid, chave) {
    db.prepare("INSERT INTO conquistas_contagem (uid, chave, n) VALUES (?, ?, 1) ON CONFLICT(uid, chave) DO UPDATE SET n = n + 1").run(uid, chave);
    return db.prepare("SELECT n FROM conquistas_contagem WHERE uid = ? AND chave = ?").get(uid, chave)?.n || 0;
  }

  // ── Ganchos ──
  /** Toda ficha salva: nível e ouro. */
  function aoSalvarFicha(codigo, f) {
    if (!f?.uid) return;
    const nivel = Number(f.nivel) || 1;
    if (nivel >= 5) dar(f.uid, "nivel_5", codigo, f.nome);
    if (nivel >= 10) dar(f.uid, "nivel_10", codigo, f.nome);
    if (nivel >= 20) dar(f.uid, "nivel_20", codigo, f.nome);
    if ((Number(f.ouro) || 0) >= OURO_RICO) dar(f.uid, "rico", codigo, f.nome);
  }
  /** Vitória do grupo: contador de vitórias e chefes derrotados. */
  function aoVencer(codigo, vivos, inimigos) {
    const chefe = (inimigos || []).some((i) => ehChefe(i) && i.pv <= 0 && !i.fugiu);
    for (const f of vivos || []) {
      const n = contar(f.uid, "vitorias");
      dar(f.uid, "primeiro_sangue", codigo, f.nome);
      if (n >= VITORIAS_VETERANO) dar(f.uid, "veterano", codigo, f.nome);
      if (chefe) dar(f.uid, "cacador", codigo, f.nome);
    }
  }
  /** O dado do jogador: 20 natural num ataque; golpe de área que pegou 3 ou mais. */
  function aoRolar(codigo, f, rol, r2) {
    if (!f || !rol || !r2) return;
    if (rol.tipo === "ataque" && r2.natural === 20) dar(f.uid, "critico", codigo, f.nome);
    if ((r2.area || []).length + 1 >= 3) dar(f.uid, "explosao", codigo, f.nome);
  }
  /** Linhas do turno dos inimigos: herói que acertou um ataque de oportunidade. */
  function aoOcorrer(codigo, ocorrido, fichas) {
    for (const o of ocorrido || []) {
      const dd = o?.log?.dados;
      if (dd?.oportunidade && dd.por && dd.dano) dar(dd.por, "alerta", codigo, fichas?.[dd.por]?.nome);
    }
  }
  const paraTodos = (codigo, id) => {
    for (const r of db.prepare("SELECT uid, dados FROM fichas WHERE codigo = ?").all(codigo)) {
      let nome = "";
      try { nome = JSON.parse(r.dados)?.nome || ""; } catch (e) {}
      dar(r.uid, id, codigo, nome);
    }
  };

  app.get("/api/conquistas", authMw, (req, res) => {
    const en = String(req.get("x-idioma") || "").toLowerCase().startsWith("en");
    const feitas = new Map(db.prepare("SELECT id, t FROM conquistas WHERE uid = ?").all(req.uid).map((r) => [r.id, r.t]));
    const vitorias = db.prepare("SELECT n FROM conquistas_contagem WHERE uid = ? AND chave = 'vitorias'").get(req.uid)?.n || 0;
    const lista = LISTA.map((c) => ({ id: c.id, icone: c.icone, nome: en ? c.nomeEn : c.nome, descricao: en ? c.descEn : c.desc, quando: feitas.get(c.id) || null,
      ...(c.id === "veterano" && !feitas.has(c.id) ? { progresso: Math.min(vitorias, VITORIAS_VETERANO), meta: VITORIAS_VETERANO } : {}) }));
    res.json({ lista, feitas: feitas.size, total: LISTA.length });
  });

  return { dar, contar, aoSalvarFicha, aoVencer, aoRolar, aoOcorrer, paraTodos, aoComecar: (codigo) => paraTodos(codigo, "primeiro_passo"),
    aoConcluir: (codigo) => paraTodos(codigo, "fim_jornada"), aoDescansarEmGrupo: (codigo) => paraTodos(codigo, "acampamento") };
}

module.exports = { instalar, LISTA, POR_ID, CARTAO, dadosDoCartao, ehChefe, VITORIAS_VETERANO, OURO_RICO };
