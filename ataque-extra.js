"use strict";
/**
 * Mais golpes no turno (leva 28):
 *  - Ataque Extra: Guerreiro e Monge do nível 5 em diante, ao atacar com uma arma (a ação de atacar, não magia,
 *    técnica nem a segunda arma), atacam de novo logo depois: uma segunda rolagem, contra o mesmo alvo se ele
 *    ainda está de pé (senão, o inimigo mais perto que dá para alcançar). O Mestre narra os dois golpes juntos.
 *  - Segunda arma (ação bônus): quem empunha duas armas de corpo a corpo e atacou com uma delas pode golpear
 *    com a outra; o dano não leva o modificador (só os dados).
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
 * A arma da segunda mão: `f` empunha duas armas de corpo a corpo e `usada` (o nome do ataque da ação) é uma delas.
 * `alcanceDe(ataque)`: "corpo" | "distancia" (mapa.js). Devolve o ataque da outra arma (dano sem o modificador) ou null.
 */
function segundaArma(f, usada, alcanceDe) {
  if (!f || !usada) return null;
  const corpo = R.armasEquipadas(f).filter((a) => alcanceDe(a.ataque) === "corpo");
  const i = corpo.findIndex((a) => R.chave(a.ataque.nome) === R.chave(usada));
  if (corpo.length < 2 || i < 0) return null;
  const outra = corpo.find((_a, k) => k !== i);                    // duas armas iguais também valem
  return outra ? { ...outra.ataque, dano: semModificador(outra.ataque.dano) } : null;
}

module.exports = { CLASSES_ATAQUE_EXTRA, NIVEL_ATAQUE_EXTRA, temAtaqueExtra, querSegundoGolpe, semModificador, segundaArma };
