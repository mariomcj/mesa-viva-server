"use strict";
/**
 * Superfícies no mapa (leva 28): as magias de área de fogo deixam o chão em chamas e as de gelo deixam o chão
 * congelado nas casas da área, até o fim da rodada seguinte. Ficam em c.mapa.superficies = [{ tipo, casas: [[x, y]...], ate }]:
 *  - fogo: quem começa a vez numa casa em chamas, ou entra nela andando (ou empurrado), leva 1d6 de dano de fogo
 *    (uma vez por movimento);
 *  - gelo: o chão escorrega e custa 2 casas para entrar, como terreno difícil (mapa.js lê as superfícies).
 * Fogo sobre gelo derrete o gelo; gelo sobre fogo apaga o fogo. O app antigo ignora o campo.
 */

const TIPOS = ["fogo", "gelo"];
const DANO_FOGO = "1d6";
const MAX_SUPERFICIES = 12;
/** Que superfície cada magia de área deixa (nome mecânico do catálogo). */
const POR_MAGIA = {
  "Mãos Flamejantes": "fogo", "Bola de Fogo": "fogo", "Coluna de Chamas": "fogo", "Granada Alquímica": "fogo",
  "Tempestade de Gelo": "gelo", "Cone de Frio": "gelo",
};
const NOME = { fogo: "fogo", gelo: "gelo" };

const chave = (x, y) => `${x},${y}`;
const tipoDaMagia = (nome) => POR_MAGIA[nome] || null;

/** Lista válida (descarta o que veio estranho). */
function lista(c) {
  const l = c?.mapa?.superficies;
  return Array.isArray(l) ? l.filter((s) => s && TIPOS.includes(s.tipo) && Array.isArray(s.casas)) : [];
}

/** A superfície na casa `p` ("fogo" | "gelo" | null). */
function em(c, p) {
  if (!p) return null;
  const k = chave(p.x, p.y);
  for (const s of lista(c)) if (s.casas.some(([x, y]) => chave(x, y) === k)) return s.tipo;
  return null;
}

/**
 * Cria a superfície `tipo` nas `casas` ([{x, y}]) do combate `c` (com mapa), até o fim da próxima rodada.
 * `passavel(x, y)`: só cobre chão (não obstáculo nem abismo). Devolve quantas casas ficaram cobertas.
 */
function criar(c, tipo, casas, passavel = () => true) {
  if (!c?.mapa || !TIPOS.includes(tipo)) return 0;
  const novas = new Map();
  for (const p of casas || []) if (p && Number.isInteger(p.x) && Number.isInteger(p.y) && passavel(p.x, p.y)) novas.set(chave(p.x, p.y), [p.x, p.y]);
  if (!novas.size) return 0;
  const outras = lista(c);
  // fogo derrete o gelo e o gelo apaga o fogo; a mesma superfície não se repete na casa
  for (const s of outras) s.casas = s.casas.filter(([x, y]) => !novas.has(chave(x, y)));
  outras.push({ tipo, casas: [...novas.values()], ate: (Number(c.rodada) || 1) + 1 });
  c.mapa.superficies = outras.filter((s) => s.casas.length).slice(-MAX_SUPERFICIES);
  return novas.size;
}

/** Apaga as superfícies que já passaram da rodada. */
function limpar(c) {
  if (!c?.mapa || !Array.isArray(c.mapa.superficies)) return;
  const r = Number(c.rodada) || 1;
  const fica = lista(c).filter((s) => s.casas.length && (Number(s.ate) || 0) >= r);
  if (fica.length) c.mapa.superficies = fica; else delete c.mapa.superficies;
}

/** Dano de fogo em `quem` (ficha ou inimigo). Devolve a linha do diário. */
function queimar(quem, rolarDano, como) {
  const dano = Math.max(1, Number(rolarDano(DANO_FOGO)) || 1);
  quem.pv = Math.max(0, (Number(quem.pv) || 0) - dano);
  return `${quem.nome} ${como}: ${dano} de dano de fogo${quem.pv <= 0 ? ` — ${quem.nome} cai` : ""}.`;
}

/** Quem andou pelas `casas` (sem a de saída) e pisou no fogo leva o dano uma vez. Devolve as linhas. */
function aoAtravessar(c, quem, casas, rolarDano) {
  if (!quem || !(quem.pv > 0)) return [];
  if (!(casas || []).some((p) => em(c, p) === "fogo")) return [];
  return [queimar(quem, rolarDano, "atravessa o chão em chamas")];
}

/**
 * Junta às opções de passarVez: quem começa a vez no fogo leva o dano antes das condições;
 * e o inimigo que termina o movimento no fogo também (embrulho da tática do mapa).
 */
function opcoesDeTurno(c, opcoes, rolarDano) {
  if (!c?.mapa) return opcoes;
  const inicio = opcoes.inicioDoTurno, tatica = opcoes.tatica;
  return {
    ...opcoes,
    inicioDoTurno(quem, lado, cc) {
      const id = lado === "pj" ? quem.uid : quem.id;
      const linhas = quem.pv > 0 && em(c, c.posicoes?.[id]) === "fogo" ? [queimar(quem, rolarDano, "começa a vez no chão em chamas")] : [];
      if (quem.pv <= 0) return { linhas, pula: true };
      const t = inicio ? inicio(quem, lado, cc) || {} : {};
      return { ...t, linhas: [...linhas, ...(t.linhas || [])] };
    },
    ...(tatica ? {
      tatica(inimigo, alvos) {
        const antes = c.posicoes?.[inimigo.id] ? { ...c.posicoes[inimigo.id] } : null;
        const plano = tatica(inimigo, alvos) || {};
        const depois = c.posicoes?.[inimigo.id];
        const andou = antes && depois && (antes.x !== depois.x || antes.y !== depois.y);
        if (andou && inimigo.pv > 0 && em(c, depois) === "fogo") {
          const linha = queimar(inimigo, rolarDano, "pisa no chão em chamas");
          plano.linhas = [...(plano.linhas || []), linha];
          if (inimigo.pv <= 0) plano.alvo = null;
        }
        return plano;
      },
    } : {}),
  };
}

module.exports = { TIPOS, POR_MAGIA, NOME, DANO_FOGO, tipoDaMagia, lista, em, criar, limpar, aoAtravessar, opcoesDeTurno };
