/**
 * Inimigos um por vez (leva 27): antes, todos os inimigos agiam no mesmo instante e o app e a TV recebiam tudo junto.
 * Agora o servidor resolve um inimigo, grava, avisa as telas e espera esta pausa antes do próximo (server.js, avancarCombate).
 * A narração do Mestre sai uma vez só, no fim da fase dos inimigos.
 */
"use strict";

/**
 * Pausa entre um inimigo e o próximo, em ms: 1,5 s, menor com muitos inimigos (a fase toda fica perto de 8 s), nunca abaixo
 * de 40% da base. 0 = todos de uma vez (o padrão nos testes, que rodam com NODE_TEST_CONTEXT). PAUSA_INIMIGOS_MS no .env muda a base.
 */
function pausaDosInimigos(combate, env = process.env) {
  const base = env.PAUSA_INIMIGOS_MS !== undefined && env.PAUSA_INIMIGOS_MS !== "" ? Number(env.PAUSA_INIMIGOS_MS) : env.NODE_TEST_CONTEXT ? 0 : 1500;
  if (!(base > 0)) return 0;
  const vivos = (combate?.inimigos || []).filter((i) => i.pv > 0).length || 1;
  return Math.round(Math.min(base, Math.max(base * 0.4, 8000 / vivos)));
}

module.exports = { pausaDosInimigos };
