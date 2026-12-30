/**
 * Balanceamento dos inimigos pelo poder real do grupo (leva 25).
 *
 * O Mestre (IA) manda os números dos inimigos e regras.escalarEncontro escala pelo nível médio. Com as classes,
 * magias, joias e a potência da forja da leva 25, só o nível já não diz quanto o grupo bate nem quanto aguenta.
 * Aqui o encontro é ajustado ao grupo de verdade, com limites (nada muda mais do que o necessário):
 *   - CA dos inimigos: o personagem médio acerta perto de 60% (CA = bônus médio + 9, de −2 a +0 de folga; o líder, +1);
 *   - ataque dos inimigos: acertam perto de 50% (ataque = CA média do grupo − 11, no máximo; até −2);
 *   - PV somados: o grupo leva de 3 a 5 rodadas para vencer (pelo dano médio por rodada do grupo; a conta mira
 *     2 a 3 rodadas de dano cheio porque nem todo turno sai o melhor golpe: no simulador, isso dá de 3,5 a 5);
 *   - dano: o grupo perde perto de um terço da vida na luta, e nenhum golpe médio passa de 40% da vida
 *     do personagem mais frágil.
 * O líder (o inimigo com mais PV) mantém a diferença: fica com mais PV e um pouco mais de CA que os outros.
 * O simulador (tool/simular-balanceamento.js) confere as metas com milhares de lutas.
 */
"use strict";

const R = require("./regras");
const C = require("./catalogo");
const PG = require("./progressao");

/** Média de uma expressão de dados ("2d6+3" → 10). */
function media(expr) {
  const s = String(expr || "").replace(/\s+/g, "").toLowerCase();
  let total = 0;
  for (const [, sinal, q, lados, fixo] of s.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const v = lados ? Number(q || 1) * (Number(lados) + 1) / 2 : Number(fixo);
    total += sinal === "-" ? -v : v;
  }
  return total;
}

/** Dano extra médio das joias da arma (item do inventário com o mesmo nome do ataque). */
function extraDasJoias(f, nomeAtaque) {
  const FJ = require("./forja");
  const it = R.itemDaFicha(f, nomeAtaque);
  return (it?.arma?.joias || []).reduce((s, c) => s + media(FJ.joiaDoCodigo(c)?.dado || ""), 0);
}

/** Rodadas de referência de uma luta (para o conjurador repartir a mana). */
const RODADAS = 4;

/**
 * O poder de um personagem: bônus de ataque, dano médio por rodada (se acertar), CA e PV.
 * Conjurador: reparte a mana em RODADAS rodadas, usando a melhor magia de dano que a mana paga e o truque no resto.
 */
function poderDaFicha(f) {
  const e = PG.efeitos(f);
  let bonus = 0, dano = 0;
  for (const a of f.ataques || []) {
    if (!a?.dano || a.utilidade) continue;
    const m = media(a.dano) + extraDasJoias(f, a.nome) + (Number(e.dano) || 0);
    if (m > dano) { dano = m; bonus = Number(a.bonus) || 0; }
  }
  const atr = R.CONJURADORES[f.classe];
  if (atr) {
    const bonusMagia = (Number(f.proficiencia) || 2) + R.mod(f.atributos?.[atr]);
    const magias = (f.magias || []).filter((m) => m.tipo === "dano").map((m) => {
      const cat = C.magiaDoCatalogo(m.nome);
      const efeito = cat ? C.efeitoNoNivel(cat, f.nivel || 1) : m.efeito;
      const alvos = cat?.area ? 2 : 1;
      return { custo: Number(m.custo) || 0, media: media(efeito) * alvos + (Number(e.danoMagia) || 0) };
    });
    const truque = Math.max(0, ...magias.filter((m) => m.custo === 0).map((m) => m.media));
    const forte = magias.filter((m) => m.custo > 0 && m.custo <= (f.manaMax || 0)).sort((a, b) => b.media - a.media)[0];
    const vezes = forte ? Math.min(RODADAS, Math.floor((f.manaMax || 0) / forte.custo)) : 0;
    const porRodada = ((forte ? forte.media * vezes : 0) + Math.max(truque, dano) * (RODADAS - vezes)) / RODADAS;
    if (porRodada > dano) { dano = porRodada; bonus = Math.max(bonus, bonusMagia); }
  }
  if (!dano) { dano = 2.5 + R.mod(f.atributos?.for); bonus = (Number(f.proficiencia) || 2) + R.mod(f.atributos?.for); }
  return { bonus, dano, ca: (Number(f.ca) || 10) + (Number(e.ca) || 0), pv: Number(f.pvMax) || 1 };
}

/** O poder do grupo (personagens de pé). */
function poderDoGrupo(fichas) {
  const lista = (fichas || []).filter((f) => f && f.pv > 0).map(poderDaFicha);
  if (!lista.length) return null;
  const soma = (k) => lista.reduce((s, x) => s + x[k], 0);
  return { n: lista.length, bonus: soma("bonus") / lista.length, ca: soma("ca") / lista.length, dano: soma("dano"), pv: soma("pv"),
    pvMenor: Math.min(...lista.map((x) => x.pv)) };
}

const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
/** Chance de acertar com `bonus` contra `ca` num d20 (1 sempre erra, 20 sempre acerta). */
const chance = (bonus, ca) => limitar((21 - (ca - bonus)) / 20, 0.05, 0.95);

/** Muda o bônus fixo de "NdM+K" para a média chegar perto de `alvo` (mantém os dados; mínimo +0). */
function danoComMedia(expr, alvo) {
  const m = String(expr || "").match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?$/i);
  if (!m) return expr;
  const n = Math.max(1, parseInt(m[1] || "1", 10)), faces = Number(m[2]);
  let dados = n;
  // se nem o bônus fixo dá conta (alvo muito acima), põe mais dados
  while (dados * (faces + 1) / 2 + 2 * dados < alvo * 0.6 && dados < 10) dados++;
  const k = Math.max(0, Math.round(alvo - dados * (faces + 1) / 2));
  return `${dados}d${faces}${k ? `+${k}` : ""}`;
}

/**
 * Ajusta a lista de inimigos (já escalada pelo nível) ao grupo. `grupo`: as fichas de pé.
 * Devolve a lista nova (não muda a de entrada).
 */
function ajustarAoGrupo(lista, grupo) {
  const g = poderDoGrupo(grupo);
  if (!g || !lista?.length) return lista;
  const inimigos = lista.map((i) => ({ ...i, pv: Number(i.pv) || 7, ca: Number(i.ca) || 13, ataque: Number(i.ataque) || 4, dano: i.dano || "1d6+2" }));
  const lider = inimigos.find((i) => i.chefe) || inimigos.reduce((a, b) => (b.pv > a.pv ? b : a));
  const temLider = inimigos.length > 1 && (!!lider.chefe || lider.pv >= 1.5 * (inimigos.reduce((s, i) => s + i.pv, 0) - lider.pv) / (inimigos.length - 1));

  // CA: o personagem médio acerta perto de 60%
  const caAlvo = Math.round(g.bonus + 9);
  for (const i of inimigos) i.ca = limitar(i.ca, caAlvo - 2, caAlvo + (i === lider && temLider ? 1 : 0));
  // ataque: os inimigos acertam perto de 50%
  const atkAlvo = Math.round(g.ca - 11);
  for (const i of inimigos) i.ataque = limitar(i.ataque, atkAlvo - 2, atkAlvo);
  // PV: de 3 a 5 rodadas para o grupo vencer (dano por rodada × chance de acertar, com o desperdício do golpe que sobra)
  const caMedia = inimigos.reduce((s, i) => s + i.ca, 0) / inimigos.length;
  const porRodada = g.dano * chance(g.bonus, caMedia) * 1.05;          // 1,05: críticos
  const pvAgora = inimigos.reduce((s, i) => s + i.pv, 0);
  const pvMin = porRodada * 2, pvMax = porRodada * 3;
  const pvAlvo = limitar(pvAgora, pvMin, pvMax) * 0.9;                 // 0,9: o golpe que sobra no inimigo que cai
  const fator = pvAlvo / pvAgora;
  for (const i of inimigos) i.pv = Math.max(1, Math.round(i.pv * fator));
  // dano: perto de um terço da vida do grupo na luta; nenhum golpe médio passa de 40% da vida do mais frágil
  const danoRodada = g.pv * 0.14;                                      // com todos de pé; cai conforme eles morrem
  const atkMedio = inimigos.reduce((s, i) => s + i.ataque, 0) / inimigos.length;
  const porInimigo = danoRodada / (inimigos.length * chance(atkMedio, g.ca));
  for (const i of inimigos) {
    const atual = media(i.dano);
    const peso = i === lider && temLider ? 1.5 : 1;
    const alvo = limitar(porInimigo * peso, atual * 0.6, Math.max(atual * 1.6, 3));
    i.dano = danoComMedia(i.dano, Math.min(alvo, g.pvMenor * 0.4));
  }
  return inimigos;
}

module.exports = { media, poderDaFicha, poderDoGrupo, ajustarAoGrupo, chance, danoComMedia, RODADAS };
