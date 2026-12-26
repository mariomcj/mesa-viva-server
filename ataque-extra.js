"use strict";
/**
 * Mais golpes no turno (leva 28):
 *  - Ataque Extra: Guerreiro e Monge do nível 5 em diante, ao atacar com uma arma (a ação de atacar, não magia,
 *    técnica nem a segunda arma), atacam de novo logo depois: uma segunda rolagem, contra o mesmo alvo se ele
 *    ainda está de pé (senão, o inimigo mais perto que dá para alcançar). O Mestre narra os dois golpes juntos.
 *  - Segunda arma (ação bônus): quem tem uma arma de uma mão em cada mão do mesmo conjunto (corpo a corpo ou à
 *    distância, leva 29) e atacou com uma delas pode golpear com a outra; o dano não leva o modificador (só os dados).
 */

const C = require("./catalogo");
const R = require("./regras");

const CLASSES_ATAQUE_EXTRA = ["Guerreiro", "Monge"];
const NIVEL_ATAQUE_EXTRA = 5;

const temAtaqueExtra = (f) => CLASSES_ATAQUE_EXTRA.includes(f?.classe) && (Number(f?.nivel) || 1) >= NIVEL_ATAQUE_EXTRA;

/** A rolagem `rol` (já resolvida) dá direito ao segundo golpe do Ataque Extra? */
function querSegundoGolpe(f, rol) {
  if (!temAtaqueExtra(f) || !rol || rol.tipo !== "ataque") return false;
  if (rol.magia || rol.extra || rol.segundaArma || rol.area) return false;
  return !C.tecnicaDoCatalogo(rol.motivo);
}

/** Tira o bônus fixo do dano ("1d6+3" → "1d6"); o resto fica como está. */
const semModificador = (dano) => String(dano || "1d4").replace(/\s*\+\s*\d+\s*$/, "") || "1d4";

/**
 * A arma da outra mão: `usada` (o nome do ataque da ação) é uma arma de uma mão e, no mesmo conjunto (corpo a corpo
 * ou à distância), a outra mão tem outra arma de uma mão. Qualquer arma de uma mão vale (não precisa ser leve).
 * Devolve o ataque da outra arma (dano sem o modificador) ou null. `_alcanceDe` ficou só pela assinatura antiga.
 */
function segundaArma(f, usada, _alcanceDe) {
  if (!f || !usada) return null;
  const por = R.armasPorConjunto(f);
  for (const k of R.CONJUNTOS) {
    const lista = por[k].filter((e) => R.maosDaArma(e.arma) === 1).slice(0, 2);
    const i = lista.findIndex((e) => R.chave(e.ataque.nome) === R.chave(usada));
    if (i < 0) continue;
    const outra = lista[1 - i];
    return outra ? { ...outra.ataque, dano: semModificador(outra.ataque.dano) } : null;
  }
  return null;
}

module.exports = { CLASSES_ATAQUE_EXTRA, NIVEL_ATAQUE_EXTRA, temAtaqueExtra, querSegundoGolpe, semModificador, segundaArma };
