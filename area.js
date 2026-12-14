"use strict";
/**
 * Magias e técnicas de área (Bola de Fogo, Cone de Frio, Golpe giratório...): quem mais o golpe pega no mapa, além do alvo.
 *
 * Formas (em casas, com a distância do mapa):
 * - explosao: em volta do alvo, até `tamanho` casas dele;
 * - aura: em volta de quem conjura, até `tamanho` casas;
 * - cone: à frente de quem conjura, na direção do alvo, abrindo uns 45° para cada lado, até `tamanho` casas
 *   (ou até o alvo, se ele estiver mais longe);
 * - linha: de quem conjura, passando pelo alvo, uma casa de largura, até `tamanho` casas.
 *
 * Só inimigos são atingidos (a magia escolhe quem fere). A área não atravessa obstáculos: precisa de linha de visão
 * a partir do centro (o alvo na explosão, quem conjura nas outras).
 * O alvo escolhido é resolvido pela rolagem de ataque, como sempre. Se ela acertar, cada um dos outros faz uma
 * salvaguarda de Destreza (d20 + Destreza do inimigo contra a CD da magia, 8 + o bônus de magia): quem passa leva
 * metade do dano. Sem mapa, a magia pega só o alvo.
 */

const FORMAS = ["explosao", "aura", "cone", "linha"];

/** A casa `k` está na área? `de`: quem conjura; `alvo`: a casa do alvo. */
function naArea(area, de, alvo, k, distancia) {
  const n = Number(area.tamanho) || 1;
  if (area.forma === "explosao") return distancia(alvo, k) <= n;
  if (area.forma === "aura") return distancia(de, k) <= n;
  const dx = alvo.x - de.x, dy = alvo.y - de.y, len = Math.hypot(dx, dy);
  const vx = k.x - de.x, vy = k.y - de.y, lv = Math.hypot(vx, vy);
  if (!len || !lv) return false;
  if (area.forma === "cone") return distancia(de, k) <= Math.max(n, distancia(de, alvo)) && (dx * vx + dy * vy) / (len * lv) >= 0.7;
  if (area.forma === "linha") return (dx * vx + dy * vy) > 0 && distancia(de, k) <= n && Math.abs(dx * vy - dy * vx) / len <= 0.5;
  return false;
}

/**
 * Ids dos outros inimigos que a área pega (sem o alvo). `inimigos`: [{ id, pos }] de pé;
 * `fns`: { distancia(a, b), visao(a, b) }.
 */
function atingidos(area, de, alvo, alvoId, inimigos, { distancia, visao }) {
  if (!area || !FORMAS.includes(area.forma) || !de || !alvo) return [];
  const centro = area.forma === "explosao" ? alvo : de;
  return (inimigos || [])
    .filter((i) => i.id !== alvoId && i.pos && naArea(area, de, alvo, i.pos, distancia) && visao(centro, i.pos))
    .map((i) => i.id);
}

/** CD da salvaguarda contra a área: 8 + o bônus de magia de quem conjura. */
const cdDaArea = (bonusMagia) => 8 + (Number(bonusMagia) || 0);

/** Texto curto da forma, para os avisos: "explosão de 2 casas", "cone de 6 casas"... */
function textoDaArea(area) {
  const n = Number(area?.tamanho) || 1, casas = `${n} ${n === 1 ? "casa" : "casas"}`;
  return { explosao: `explosão de ${casas}`, aura: `aura de ${casas}`, cone: `cone de ${casas}`, linha: `linha de ${casas}` }[area?.forma] || "";
}

module.exports = { FORMAS, naArea, atingidos, cdDaArea, textoDaArea };
