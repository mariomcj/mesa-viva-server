"use strict";
/**
 * Reações de magia (leva 28), automáticas pela regra da ficha (Ficha → Reações: "sempre", o padrão, ou "nunca"):
 *  - Escudo Arcano: quando um golpe de inimigo ia acertar o mago, ele conjura na hora: +5 na CA contra esse golpe e
 *    até a próxima vez dele (a condição "escudo"). Só conjura se os +5 fazem o golpe errar (não gasta à toa).
 *  - Contramágica: quando um inimigo ataca com magia (golpe à distância com um elemento: fogo, gelo, raio...), um
 *    herói de pé que conhece a Contramágica, a até 12 casas e vendo o inimigo, tenta desfazer:
 *    d20 + bônus de magia contra 10 + o ataque do inimigo. Dando certo, o golpe não sai.
 * As duas gastam a mana da magia e a reação da rodada (a mesma do ataque de oportunidade, reacoes.js).
 * Não há pergunta na hora: o jogo não para esperando ninguém.
 */

const R = require("./regras");
const RE = require("./reacoes");
const MP = require("./mapa");

const CA_ESCUDO = 5;
const ESCUDO = "Escudo Arcano";
const CONTRAMAGICA = "Contramágica";

const regra = (f, k) => (f?.reacoes?.[k] === "nunca" ? "nunca" : "sempre");
const d20 = () => 1 + Math.floor(Math.random() * 20);

/** A magia `nome` da ficha, se ela tem mana para conjurar agora. */
function magiaPronta(f, nome) {
  const m = R.magiaDaFicha(f, nome);
  return m && (Number(m.custo) || 0) <= (Number(f.mana) || 0) ? m : null;
}

/** O inimigo ataca com magia: golpe à distância com um elemento. */
const ataqueMagico = (inimigo) => !!inimigo && inimigo.alcance === "distancia" && !!inimigo.elemento;

/**
 * Ganchos para regras.passarVez. `fichas`: { uid: ficha } da mesa; `mudadas`: Set onde entram as fichas que mudaram
 * (mana, condição) para quem chama gravar. `fns`: { aplicarStatus(alvo, tipo, turnos), rolar() d20 }.
 */
function opcoesDeTurno(c, fichas, mudadas, fns = {}) {
  const rolar = fns.rolar || d20;
  return {
    /** Escudo Arcano de quem ia ser atingido. Devolve { ca, texto, linhas } ou null. */
    aoSerAtingido(inimigo, alvo, { total, ca }) {
      if (!alvo || !(alvo.pv > 0) || regra(alvo, "escudo") === "nunca") return null;
      if (total >= ca + CA_ESCUDO) return null;                          // nem com o escudo o golpe erraria
      const m = magiaPronta(alvo, ESCUDO);
      if (!m || !RE.podeReagir(c, { id: alvo.uid, pv: alvo.pv, status: alvo.status })) return null;
      RE.gastarReacao(c, alvo.uid);
      alvo.mana -= Number(m.custo) || 0;
      if (fns.aplicarStatus) fns.aplicarStatus(alvo, "escudo", 1);
      mudadas.add(alvo);
      return { ca: CA_ESCUDO, texto: `Escudo Arcano +${CA_ESCUDO}`, linhas: [`${alvo.nome} reage com ${ESCUDO}: CA +${CA_ESCUDO} contra o golpe de ${inimigo.nome}.`] };
    },
    /** Contramágica de um herói contra a magia do inimigo. Devolve { cancelado, linhas } ou null. */
    antesDoGolpe(inimigo) {
      if (!ataqueMagico(inimigo)) return null;
      const pi = c.mapa ? c.posicoes?.[inimigo.id] : null;
      for (const f of Object.values(fichas || {})) {
        if (!f || !(f.pv > 0) || regra(f, "contramagica") === "nunca") continue;
        const m = magiaPronta(f, CONTRAMAGICA);
        if (!m || !RE.podeReagir(c, { id: f.uid, pv: f.pv, status: f.status })) continue;
        if (c.mapa) {
          const pf = c.posicoes?.[f.uid];
          if (!pf || !pi || MP.distancia(pf, pi) > MP.ALCANCE_DISTANCIA || !MP.linhaDeVisao(c.mapa, pf, pi)) continue;
        }
        RE.gastarReacao(c, f.uid);
        f.mana -= Number(m.custo) || 0;
        mudadas.add(f);
        const n = rolar(), bonus = R.bonusMagia(f), cd = 10 + (Number(inimigo.ataque) || 0);
        const deu = n + bonus >= cd;
        return {
          cancelado: deu,
          linhas: [`${f.nome} reage com ${CONTRAMAGICA} contra a magia de ${inimigo.nome}: ${n}${R.sinal(bonus)} = ${n + bonus} vs CD ${cd}, ${deu ? "a magia se desfaz no ar" : "não consegue desfazer"}.`],
        };
      }
      return null;
    },
  };
}

module.exports = { CA_ESCUDO, ESCUDO, CONTRAMAGICA, regra, magiaPronta, ataqueMagico, opcoesDeTurno };
