"use strict";
/**
 * Aparência que o jogador escolhe na ficha (0.2.32) para o corpo no mapa 3D. Só desenho: não muda regra nenhuma,
 * por isso dá para mudar também depois de a aventura começar. O que falta fica no automático (figura3d.js).
 */
const CABELOS = ["careca", "raspado", "curto", "longo", "coques", "raca"];
const BARBAS = ["nenhuma", "curta", "longa"];
const cor = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);

/** Só o que é válido: { cabelo, corCabelo, barba, pele (0 a 4), roupa, adorno: false }. Sempre um objeto. */
function aparenciaValida(v) {
  const r = {}; if (!v || typeof v !== "object" || Array.isArray(v)) return r;
  if (CABELOS.includes(v.cabelo)) r.cabelo = v.cabelo;
  if (cor(v.corCabelo)) r.corCabelo = cor(v.corCabelo);
  if (BARBAS.includes(v.barba)) r.barba = v.barba;
  if (Number.isInteger(v.pele) && v.pele >= 0 && v.pele <= 4) r.pele = v.pele;
  if (cor(v.roupa)) r.roupa = cor(v.roupa);
  if (v.adorno === false) r.adorno = false;   // sem elmo, capuz ou chapéu à mostra
  return r;
}
module.exports = { aparenciaValida, CABELOS, BARBAS };
