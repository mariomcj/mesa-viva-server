/**
 * Inimigos mais comuns de cada tema: a biblioteca de ícones feita de uma vez (tool/gerar-icones.js --inimigos)
 * e a lista que o Mestre recebe para usar em "tipo" (assim o ícone pronto é reaproveitado).
 * 5 por tema × 20 temas = 100 ícones. Nomes genéricos e originais.
 */
const INIMIGOS_COMUNS = {
  "classico": ["goblin", "esqueleto", "lobo", "bandido", "orc"],
  "escola-magia": ["aranha gigante", "armadura encantada", "fantasma", "bruxo sombrio", "gárgula"],
  "grande-jornada": ["orc", "lobo", "troll", "espectro", "aranha gigante"],
  "tronos": ["soldado", "mercenário", "assassino", "cavaleiro", "lobo"],
  "horror-cosmico": ["cultista", "abominação", "profundo", "possuído", "horror alado"],
  "piratas": ["pirata", "marujo amaldiçoado", "tubarão", "caranguejo gigante", "soldado da marinha"],
  "faroeste": ["pistoleiro", "bandido", "xerife corrupto", "coiote", "cascavel"],
  "cyberpunk": ["segurança corporativo", "drone", "gangue de rua", "ciborgue", "hacker"],
  "opera-espacial": ["soldado imperial", "robô de combate", "caçador de recompensas", "alienígena", "pirata espacial"],
  "terra-devastada": ["saqueador", "mutante", "cão selvagem", "barata gigante", "guerreiro da estrada"],
  "londres-vapor": ["autômato", "capanga", "batedor de carteira", "cientista louco", "lobisomem"],
  "olimpo": ["sátiro", "harpia", "ciclope", "hidra", "guerreiro de bronze"],
  "saga-viking": ["guerreiro viking", "draugr", "lobo", "troll", "berserker"],
  "samurais": ["ronin", "ninja", "oni", "bandido", "espírito vingativo"],
  "lendas-brasil": ["caipora", "mula sem cabeça", "boitatá", "cuca", "capanga"],
  "misterio-mansao": ["mordomo suspeito", "fantasma", "cão de guarda", "boneco amaldiçoado", "assassino mascarado"],
  "ultimos-de-pe": ["zumbi", "zumbi corredor", "saqueador", "cão infectado", "militar"],
  "herois-mascarados": ["capanga", "robô", "vilão mascarado", "mercenário", "mutante"],
  "contos-sombrios": ["lobo", "bruxa", "ogro", "árvore viva", "duende"],
  "tavola-redonda": ["cavaleiro negro", "saxão", "dragão", "fada maligna", "gigante"],
};

/** Linha extra no contexto do Mestre, fora do combate: os tipos que já têm ícone neste tema. */
function dicaDeTipos(temaId) {
  const lista = INIMIGOS_COMUNS[temaId] || INIMIGOS_COMUNS.classico;
  return `\nINIMIGOS: ao criar um combate, mande em "tipo" a espécie da criatura (minúsculas, sem número). Quando servir, use um destes, que já têm ícone: ${lista.join(", ")}.`;
}

module.exports = { INIMIGOS_COMUNS, dicaDeTipos };
