/**
 * A IA joga pelo ausente (Ajustes → Combate; só o dono da mesa muda).
 *
 * No combate, quando a vez de um jogador passa do tempo da mesa (padrão 30 min), a IA faz a jogada:
 * - bebe uma poção de cura se estiver com 1/3 da vida ou menos;
 * - ataca o inimigo mais perto com o melhor ataque da ficha (ou um truque de dano, que não gasta mana).
 *   Corpo a corpo avança sozinho até o alvo, como na jogada do app.
 * - Se nenhum ataque alcança, anda na direção do inimigo mais perto.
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

/**
 * Ataques que a IA pode usar, do melhor para o pior: as armas e técnicas da ficha e os truques de dano.
 * Cada item é { ataque } (da ficha) ou { magia } (da ficha); o servidor monta a arma da magia.
 */
function opcoesDeAtaque(f) {
  const lista = [];
  for (const a of f?.ataques || []) if (a?.nome) lista.push({ ataque: a, media: mediaDano(a.dano) + (Number(a.bonus) || 0) / 2 });
  for (const m of f?.magias || []) if (m?.nome && m.tipo === "dano" && !(Number(m.custo) > 0)) lista.push({ magia: m, media: mediaDano(m.efeito) + 0.1 });
  return lista.sort((a, b) => b.media - a.media);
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

module.exports = { PADRAO, MINUTOS, INTERVALO_MS, minutosValidos, configDaMesa, vezVencida, mediaDano, opcoesDeAtaque, alvosEmOrdem, pocaoDeCura };
