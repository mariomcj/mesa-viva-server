"use strict";
/**
 * Magias e técnicas de área (Bola de Fogo, Cone de Frio, Golpe giratório...): quem mais o golpe pega no mapa, além do alvo.
 *
 * Formas (em casas, com a distância do mapa):
 * - explosao: em volta do alvo, até `tamanho` casas dele;
 * - aura: em volta de quem conjura, até `tamanho` casas;
 * - cone: à frente de quem conjura, na direção da casa escolhida, com a abertura do D&D (53° no total: a largura é
 *   igual à distância), até `tamanho` casas. Tocar mais longe só dá a direção: o cone não estica;
 * - linha: de quem conjura, passando pelo alvo, uma casa de largura, até `tamanho` casas.
 *
 * Só inimigos são atingidos (a magia escolhe quem fere). A área não atravessa obstáculos: precisa de linha de visão
 * a partir do centro (o alvo na explosão, quem conjura nas outras).
 * O alvo escolhido é resolvido pela rolagem de ataque, como sempre. Se ela acertar, cada um dos outros faz uma
 * salvaguarda de Destreza (d20 + Destreza do inimigo contra a CD da magia, 8 + o bônus de magia): quem passa leva
 * metade do dano. Sem mapa, a magia pega só o alvo.
 *
 * Combate tático (0.2.22): a MAGIA de área mira uma casa (com ou sem inimigo nela), e todos dentro fazem a salvaguarda,
 * inclusive o mais perto do centro: não há rolagem de ataque que erre a área inteira. O d20 de quem conjura vira a
 * força da magia (d20 + bônus de magia, nunca menos que a CD); cada inimigo tenta igualar com d20 + Destreza.
 * Salvaguarda (0.2.30): cada área diz o atributo em `salva` (sem ele, Destreza). Como no D&D, o Cone de Frio pede
 * Constituição e os Espíritos Guardiões, Sabedoria.
 * As técnicas de área (Golpe giratório, Chute Giratório) seguem como antes: ataque no alvo e salvaguarda dos outros.
 */

const FORMAS = ["explosao", "aura", "cone", "linha"];
/** Cosseno de meia abertura do cone: atan(1/2) = 26,57° para cada lado (0,894), com folga para a casa da borda. */
const CORTE_CONE = 0.89;
const NOME_SALVA = { des: "Destreza", con: "Constituição", sab: "Sabedoria" };
/** Atributo da salvaguarda contra a área ("des" quando ela não diz). */
const atributoDaSalva = (area) => (NOME_SALVA[area?.salva] ? area.salva : "des");

/** A casa `k` está na área? `de`: quem conjura; `alvo`: a casa do alvo. */
function naArea(area, de, alvo, k, distancia) {
  const n = Number(area.tamanho) || 1;
  if (area.forma === "explosao") return distancia(alvo, k) <= n;
  if (area.forma === "aura") return distancia(de, k) <= n;
  const dx = alvo.x - de.x, dy = alvo.y - de.y, len = Math.hypot(dx, dy);
  const vx = k.x - de.x, vy = k.y - de.y, lv = Math.hypot(vx, vy);
  if (!len || !lv) return false;
  if (area.forma === "cone") return distancia(de, k) <= n && (dx * vx + dy * vy) / (len * lv) >= CORTE_CONE;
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

/**
 * Planeja uma MAGIA de área: confere o ponto escolhido e diz quem ela pega. `centro` ({x, y}): a casa escolhida
 * (explosão: o centro; cone e linha: a direção); sem ela, vale a casa de `alvoPos` (o inimigo tocado, app antigo).
 * Aura não precisa de ponto. `alcance`: "distancia" (até `alcanceMax` casas, com linha de visão) ou "corpo".
 * `fns`: { dentro(x, y), distancia(a, b), visao(a, b), alcanceMax }. `inimigos`: [{ id, pos }] de pé.
 * Devolve { erro } ou { ponto, ids } (`ids`: do mais perto do centro para o mais longe; nunca vazio).
 */
function planejarArea(area, alcance, de, centro, alvoPos, inimigos, fns) {
  if (!area || !FORMAS.includes(area.forma) || !de) return { erro: "Esta magia não tem área." };
  let ponto = area.forma === "aura" ? de : (centro && Number.isInteger(centro.x) && Number.isInteger(centro.y) ? { x: centro.x, y: centro.y } : alvoPos);
  if (!ponto) return { erro: "Escolha no mapa onde a magia cai." };
  if (!fns.dentro(ponto.x, ponto.y)) return { erro: "Essa casa fica fora do mapa." };
  if (area.forma !== "aura") {
    if (ponto.x === de.x && ponto.y === de.y) return { erro: area.forma === "explosao" ? "Escolha outra casa: a explosão não cai em você." : "Escolha uma casa à sua volta para dar a direção." };
    if (area.forma === "explosao") {
      const max = alcance === "distancia" ? fns.alcanceMax : 1;
      if (fns.distancia(de, ponto) > max) return { erro: `Longe demais: a magia alcança até ${max} ${max === 1 ? "casa" : "casas"}.` };
      if (!fns.visao(de, ponto)) return { erro: "Sem linha de visão até essa casa." };
    }
  }
  const centroDaArea = area.forma === "explosao" ? ponto : de;
  const ids = atingidos(area, de, ponto, null, inimigos, fns)
    .map((id) => inimigos.find((i) => i.id === id))
    .sort((a, b) => fns.distancia(centroDaArea, a.pos) - fns.distancia(centroDaArea, b.pos))
    .map((i) => i.id);
  if (!ids.length) return { erro: "A área não pega nenhum inimigo: escolha outro ponto." };
  return { ponto, ids };
}

/** Casas que a área cobre (para o app e a TV desenharem): [{x, y}], sem as que um obstáculo esconde. */
function casasDaArea(area, de, ponto, fns, colunas, linhas) {
  if (!area || !de || !ponto) return [];
  const centro = area.forma === "explosao" ? ponto : de, saida = [];
  for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
    const k = { x, y };
    if (area.forma !== "aura" && area.forma !== "explosao" && x === de.x && y === de.y) continue;
    if (naArea(area, de, ponto, k, fns.distancia) && fns.visao(centro, k)) saida.push(k);
  }
  return saida;
}

module.exports = { FORMAS, CORTE_CONE, NOME_SALVA, atributoDaSalva, naArea, atingidos, cdDaArea, textoDaArea, planejarArea, casasDaArea };
