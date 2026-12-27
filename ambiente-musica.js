"use strict";
/**
 * Música do combate pelo lugar da luta (app e TV tocam a faixa do ambiente):
 *   floresta  — floresta densa, mata, selva, pântano, brejo, mangue;
 *   taverna   — taverna, estalagem, cidade, vila, mercado, porto;
 *   masmorra  — masmorra, caverna, cripta, catacumba, túnel, esgoto, ruína subterrânea;
 *   geral     — o resto (estrada, campo, montanha, navio, deserto...).
 * Lê primeiro a descrição do mapa, depois os nomes do terreno e por fim a cena: o primeiro texto que
 * nomeia um lugar decide, e dentro dele vale o lugar citado primeiro ("taverna à beira da floresta" = taverna).
 * Vale para mesas em português e em inglês.
 */

const AMBIENTES = ["geral", "floresta", "taverna", "masmorra"];

const PALAVRAS = {
  floresta: ["floresta", "mata", "matagal", "bosque", "selva", "clareira", "arvoredo", "pantano", "brejo", "charco", "mangue", "manguezal",
    "lodacal", "alagado", "atoleiro", "forest", "woods", "woodland", "jungle", "swamp", "marsh", "bog", "grove", "clearing", "thicket", "fen", "mire", "bayou"],
  taverna: ["taverna", "estalagem", "hospedaria", "bar", "saloon", "cantina", "botequim", "cidade", "megacidade", "vila", "vilarejo", "aldeia",
    "mercado", "feira", "praca", "rua", "beco", "cais", "porto", "bairro", "tavern", "inn", "pub", "city", "town", "village", "market", "marketplace",
    "street", "alley", "docks", "harbor", "harbour", "bazaar"],
  masmorra: ["masmorra", "calabouco", "caverna", "gruta", "cripta", "catacumba", "tumba", "tunel", "esgoto", "subterraneo", "subterranea", "covil",
    "porao", "mina", "dungeon", "cave", "cavern", "crypt", "catacomb", "tomb", "tunnel", "sewer", "sewers", "underground", "lair", "cellar", "vault", "mineshaft"],
};

const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// uma expressão por ambiente: palavra inteira, com plural simples (ruas, cavernas, tunnels; túneis vira "tuneis")
const EXPRESSOES = Object.fromEntries(Object.entries(PALAVRAS).map(([amb, lista]) =>
  [amb, new RegExp(`\\b(?:${lista.map((p) => (p === "tunel" ? "tune(?:l|is)" : p)).join("|")})(?:e?s)?\\b`, "g")]));

/** O ambiente citado primeiro no texto, ou null se ele não nomeia nenhum lugar conhecido. */
function ambienteDoTexto(texto) {
  const t = semAcento(texto);
  if (!t.trim()) return null;
  let melhor = null, pos = Infinity;
  for (const [amb, re] of Object.entries(EXPRESSOES)) {
    re.lastIndex = 0;
    const m = re.exec(t);
    if (m && m.index < pos) { melhor = amb; pos = m.index; }
  }
  return melhor;
}

/** Ambiente musical de um combate: pelo mapa (descrição e terreno) e, se nada servir, pela cena. */
function ambienteDoCombate(mapa, cena = "") {
  const textos = [];
  if (mapa && typeof mapa === "object") {
    textos.push(mapa.descricao || "");
    textos.push((Array.isArray(mapa.terreno) ? mapa.terreno : []).map((t) => (t && t.nome) || "").join(", "));
  }
  textos.push(cena || "");
  for (const t of textos) {
    const a = ambienteDoTexto(t);
    if (a) return a;
  }
  return "geral";
}

/** Valor que vem de fora (combate antigo, campo estragado): só os ambientes conhecidos. */
const ambienteValido = (a) => (AMBIENTES.includes(a) ? a : "geral");

module.exports = { AMBIENTES, ambienteDoTexto, ambienteDoCombate, ambienteValido };
