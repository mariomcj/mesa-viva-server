"use strict";
/**
 * Testes contra a morte (leva 28). O herói caído (0 PV), no começo da vez dele, rola um d20 sozinho:
 * 10 ou mais é sucesso, menos é falha, 1 conta duas falhas e 20 levanta com 1 PV (e ele age nessa vez).
 * 3 sucessos: fica estável (para de rolar, segue caído). 3 falhas: fora de combate até o fim da luta (não se levanta
 * nem com cura nem com a ação Levantar); quando o combate acaba ele volta como os outros caídos. Sem morte permanente.
 * A mesa pode desligar (testesMorte = 0): aí o caído só perde a vez, como antes.
 */

const SUCESSOS = 3;
const FALHAS = 3;

const d20 = () => 1 + Math.floor(Math.random() * 20);

/** Testes de `f` agora ({ sucessos, falhas, estavel?, fora? }), criando zerado se faltar. */
function estado(f) {
  if (!f.morte || typeof f.morte !== "object") f.morte = { sucessos: 0, falhas: 0 };
  return f.morte;
}

/** Fora de combate (3 falhas): ninguém o levanta até a luta acabar. */
const foraDeCombate = (f) => !!f && f.pv <= 0 && !!f.morte?.fora;

/**
 * Um teste contra a morte de `f` (caído). Altera a ficha (f.morte; f.pv = 1 no 20). Devolve { linhas, mudou }.
 * Quem está estável ou fora não rola mais.
 */
function testeDeMorte(f, _c, rolar = d20) {
  if (!f || f.pv > 0) return { linhas: [], mudou: false };
  const m = estado(f);
  if (m.estavel || m.fora) return { linhas: [], mudou: false };
  const n = Math.max(1, Math.min(20, Math.floor(Number(rolar())) || 1));
  if (n === 20) {
    f.pv = 1;
    delete f.morte;
    return { linhas: [`${f.nome} tira 20 no teste contra a morte e se levanta com 1 PV!`], mudou: true };
  }
  if (n >= 10) m.sucessos = Math.min(SUCESSOS, (m.sucessos || 0) + 1);
  else m.falhas = Math.min(FALHAS, (m.falhas || 0) + (n === 1 ? 2 : 1));
  const placar = `${m.sucessos}/${SUCESSOS} sucessos, ${m.falhas}/${FALHAS} falhas`;
  const linhas = [`${f.nome} luta pela vida: ${n} no teste contra a morte, ${n >= 10 ? "sucesso" : n === 1 ? "duas falhas" : "falha"} (${placar}).`];
  if (m.falhas >= FALHAS) {
    m.fora = true;
    linhas.push(`${f.nome} sofre a terceira falha e fica fora de combate até o fim da luta.`);
  } else if (m.sucessos >= SUCESSOS) {
    m.estavel = true;
    linhas.push(`${f.nome} fica estável: não corre mais perigo, mas segue caído até alguém levantá-lo.`);
  }
  return { linhas, mudou: true };
}

/** Apaga os testes (o herói se levantou ou o combate acabou). true se havia algo. */
function limpar(f) {
  if (!f || !f.morte) return false;
  delete f.morte;
  return true;
}

module.exports = { SUCESSOS, FALHAS, testeDeMorte, foraDeCombate, limpar, estado };
