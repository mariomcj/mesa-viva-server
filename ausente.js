/**
 * A IA joga pelo ausente (Ajustes → Combate; só o dono da mesa muda).
 *
 * No combate, quando a vez de um jogador passa do tempo da mesa (padrão 30 min), a IA faz a jogada:
 * - bebe uma poção de cura se estiver com 1/3 da vida ou menos;
 * - ataca o inimigo mais perto com o melhor ataque da ficha (ou um truque de dano, que não gasta mana).
 *   Corpo a corpo avança sozinho até o alvo, como na jogada do app.
 * - Se nenhum ataque alcança, anda na direção do inimigo mais perto.
 * - O mago mantém distância: nunca se aproxima nem ataca corpo a corpo. Se um inimigo está colado nele ou fora
 *   da vista, ele se reposiciona (longe dos inimigos, com um alvo à vista) e só então ataca à distância.
 * O dado é rolado, o Mestre narra e a vez passa. Cada vez conta o tempo de novo: se o jogador não jogar,
 * a IA joga outra vez, e assim por diante.
 *
 * Com o ajuste ligado, ninguém pula a vez de quem sumiu. Desligado, vale a regra antiga: depois de 10 min,
 * qualquer outro jogador que agir passa a vez.
 *
 * Aqui ficam só as escolhas, sem banco: o servidor executa pelas mesmas funções das rotas.
 */
"use strict";

const PADRAO = { ativo: true, minutos: 30 };
/** Tempos que o app oferece (minutos). */
const MINUTOS = [5, 10, 15, 20, 30, 45, 60, 90, 120];
/** De quanto em quanto tempo o servidor confere os combates. */
const INTERVALO_MS = 30_000;

const minutosValidos = (n) => (MINUTOS.includes(Number(n)) ? Number(n) : null);

/** { ativo, minutos } da mesa. Mesas antigas (sem a coluna) ficam com o padrão: ligado, 30 min. */
function configDaMesa(mesa) {
  const ativo = mesa?.iaAusente == null ? PADRAO.ativo : Number(mesa.iaAusente) !== 0;
  return { ativo, minutos: minutosValidos(mesa?.iaAusenteMin) || PADRAO.minutos };
}

/** Sem "a IA joga pelo ausente": depois de 10 min sem jogar, qualquer outro jogador que agir passa a vez. */
const TEMPO_VEZ_MS = 600_000;

/**
 * O relógio da vez de um jogador, para a projeção na TV: { uid, inicio, total, ia, parado? }.
 * total = o tempo da mesa (IA ligada) ou os 10 min (IA desligada); parado = quanto já tinha passado quando pausou.
 * null se não há combate, a vez não é de um jogador ou o combate não marcou o começo da vez.
 */
function tempoDaVez(combate, mesa, vezAtual) {
  if (!combate || !combate.inicioVez) return null;
  const v = vezAtual(combate);
  if (!v || v.tipo !== "pj") return null;
  const cfg = configDaMesa(mesa);
  const r = { uid: v.id, inicio: combate.inicioVez, total: cfg.ativo ? cfg.minutos * 60_000 : TEMPO_VEZ_MS, ia: cfg.ativo };
  if (combate.pausado) r.parado = Math.max(0, (combate.pausadoEm || combate.inicioVez) - combate.inicioVez);
  return r;
}

/** Uid do jogador cuja vez venceu e por quem a IA deve jogar agora; null se não há. */
function vezVencida(combate, mesa, agora, vezAtual) {
  const cfg = configDaMesa(mesa);
  if (!cfg.ativo || !combate || combate.pausado || !combate.inicioVez) return null;
  const v = vezAtual(combate);
  if (!v || v.tipo !== "pj") return null;
  return agora - combate.inicioVez >= cfg.minutos * 60_000 ? v.id : null;
}

/** Média de dano de uma expressão ("2d6+3", "1d8", "4"); 0 se não entende. */
function mediaDano(expr) {
  const s = String(expr || "").replace(/\s+/g, "").toLowerCase();
  let total = 0;
  for (const [, sinal, q, lados, fixo] of s.matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) {
    const v = lados ? Number(q || 1) * (Number(lados) + 1) / 2 : Number(fixo);
    total += sinal === "-" ? -v : v;
  }
  return Math.max(0, total);
}

/** Quem luta de longe: o mago e o artífice (classe mecânica, em qualquer tema). */
const mantemDistancia = (f) => f?.classe === "Mago" || f?.classe === "Artífice";
/** Distância que o mago tenta manter do inimigo mais perto (em casas). */
const DISTANCIA_SEGURA = 4;

/**
 * Ataques que a IA pode usar, do melhor para o pior: as armas e técnicas da ficha e os truques de dano.
 * Cada item é { ataque } (da ficha) ou { magia } (da ficha), com `alcance` ("corpo" | "distancia");
 * o servidor monta a arma da magia. `alcanceDaArma(ataque)` diz o alcance de uma arma da ficha.
 * Quem mantém distância ([mantemDistancia]) só usa os de distância, se tiver algum.
 */
function opcoesDeAtaque(f, alcanceDaArma = (a) => a?.alcance || "corpo") {
  let lista = [];
  // técnicas de efeito (sem dado, leva 25) ficam de fora: a IA as usa por magiaDeApoio
  for (const a of f?.ataques || []) if (a?.nome && !a.utilidade && a.dano !== "") lista.push({ ataque: a, alcance: alcanceDaArma(a), media: mediaDano(a.dano) + (Number(a.bonus) || 0) / 2 });
  for (const m of f?.magias || []) if (m?.nome && m.tipo === "dano" && !(Number(m.custo) > 0)) lista.push({ magia: m, alcance: m.alcance === "distancia" ? "distancia" : "corpo", media: mediaDano(m.efeito) + 0.1 });
  if (mantemDistancia(f) && lista.some((o) => o.alcance === "distancia")) lista = lista.filter((o) => o.alcance === "distancia");
  return lista.sort((a, b) => b.media - a.media);
}

/**
 * Casa para quem luta de longe, entre as alcançáveis (`casas`: [{x, y, custo}], a casa atual com custo 0).
 * Em ordem: não ficar colado num inimigo; ter um inimigo à vista e ao alcance; ficar até [DISTANCIA_SEGURA] casas
 * longe do mais perto; andar menos. `inimigos`: [{x, y}]. `fns`: { distancia, alcance, visao(a, b) }.
 * Devolve a melhor casa (pode ser a atual) ou null se não há casas.
 */
function casaADistancia(casas, inimigos, { distancia, alcance, visao }) {
  if (!casas?.length || !inimigos?.length) return null;
  const nota = (k) => {
    const perto = Math.min(...inimigos.map((i) => distancia(k, i)));
    const aVista = inimigos.some((i) => distancia(k, i) <= alcance && visao(k, i));
    return [perto >= 2 ? 1 : 0, aVista ? 1 : 0, Math.min(perto, DISTANCIA_SEGURA), -k.custo];
  };
  const maior = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
  let melhor = null, notaMelhor = null;
  for (const k of casas) {
    const n = nota(k);
    if (!melhor || maior(n, notaMelhor)) { melhor = k; notaMelhor = n; }
  }
  return melhor;
}

/** Inimigos de pé, do mais perto para o mais longe (com mapa) ou do mais ferido para o menos (sem mapa). */
function alvosEmOrdem(c, uid, distancia) {
  const vivos = (c?.inimigos || []).filter((i) => i.pv > 0);
  const eu = c?.mapa && c.posicoes?.[uid];
  const dist = (i) => (eu && c.posicoes?.[i.id] ? distancia(eu, c.posicoes[i.id]) : Infinity);
  return vivos.sort((a, b) => dist(a) - dist(b) || a.pv - b.pv);
}

/** A poção de cura que a IA bebe (com 1/3 da vida ou menos); null se não precisa ou não tem. */
function pocaoDeCura(f, tiposRapidos) {
  if (!f || f.pv <= 0 || f.pv > f.pvMax / 3) return null;
  const pocoes = (f.inventario || []).filter((i) => tiposRapidos.includes(i.tipo) && i.qtd > 0 && /^cura /.test(i.efeito || ""));
  return pocoes.sort((a, b) => mediaDano(b.efeito.slice(5)) - mediaDano(a.efeito.slice(5)))[0] || null;
}

/**
 * Magia de apoio que vale mais que atacar agora (leva 25), ou null:
 * - cura num aliado de pé com 1/3 da vida ou menos (a maior cura que a mana paga);
 * - Bênção na primeira rodada, se ninguém do grupo está abençoado.
 * Devolve { magia, alvo } (alvo: uid do aliado, ou "" para quem conjura).
 */
function magiaDeApoio(f, c, fichas) {
  const mana = Number(f?.mana) || 0;
  const pode = (m) => m && (Number(m.custo) || 0) <= mana;
  const ferido = (fichas || []).filter((x) => x.pv > 0 && x.pv <= x.pvMax / 3).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax)[0];
  if (ferido) {
    const cura = (f?.magias || []).filter((m) => m.tipo === "cura" && pode(m)).sort((a, b) => mediaDano(b.efeito) - mediaDano(a.efeito))[0];
    if (cura) return { magia: cura, alvo: ferido.uid === f.uid ? "" : ferido.uid };
  }
  if ((Number(c?.rodada) || 1) <= 1) {
    const b = (f?.magias || []).find((m) => m.nome === "Bênção" && pode(m));
    if (b && !(fichas || []).some((x) => Array.isArray(x.status) && x.status.some((s) => s.tipo === "abencoado"))) return { magia: b, alvo: "" };
  }
  return null;
}

module.exports = { PADRAO, TEMPO_VEZ_MS, tempoDaVez, magiaDeApoio, MINUTOS, INTERVALO_MS, DISTANCIA_SEGURA, minutosValidos, configDaMesa, vezVencida, mediaDano, mantemDistancia, opcoesDeAtaque,
  casaADistancia, alvosEmOrdem, pocaoDeCura };
