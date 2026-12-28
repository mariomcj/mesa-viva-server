/**
 * Reações no combate com mapa (leva 26): o ataque de oportunidade.
 *
 * Quem sai de uma casa ao lado de um adversário (e não fica ao lado dele) leva um golpe corpo a corpo de graça
 * desse adversário. Cada criatura tem UMA reação por rodada. Vale para os dois lados:
 *  - herói que se afasta de um inimigo de corpo a corpo (na rota /api/mover);
 *  - inimigo que se afasta de um herói, no turno dele (embrulho da tática do mapa).
 *
 * Não provoca: teleporte (Passo Nebuloso, Porta Dimensional), quem está veloz, e Ladino e Monge, que se esquivam.
 * Não reage: quem está caído, adormecido ou atordoado, e inimigo que só ataca à distância. Herói sem ataque de
 * corpo a corpo (um mago só com magias à distância) também não reage.
 * Se o golpe derruba quem andava, o movimento para na casa de onde ele saía.
 */
"use strict";

const R = require("./regras");
const MP = require("./mapa");
const AN = require("./animacoes");
const EQ = require("./equipamentos");

const INCAPAZ = ["adormecido", "atordoado"];
const temStatus = (a, tipo) => R.statusValidos(a?.status).some((s) => s.tipo === tipo);

/** Ainda tem a reação desta rodada e está em condições de usar. `quem`: { id, pv, status }. */
function podeReagir(c, quem) {
  if (!quem || !(quem.pv > 0)) return false;
  if (INCAPAZ.some((t) => temStatus(quem, t))) return false;
  return (c.reacoes || {})[quem.id] !== (Number(c.rodada) || 1);
}
function gastarReacao(c, id) { c.reacoes = { ...(c.reacoes || {}), [id]: Number(c.rodada) || 1 }; }

/** Sai sem provocar: Ladino e Monge (esquiva) e quem está veloz. */
function escapaSemProvocar(quem) { return !!quem && (quem.classe === "Ladino" || quem.classe === "Monge" || temStatus(quem, "veloz")); }

/**
 * Em que passo do caminho cada adversário fica para trás: [{ adv, i }] na ordem do caminho, um por adversário.
 * `i` é a casa de onde quem anda sai (ao lado do adversário) para uma que não é ao lado.
 */
function saidas(caminho, adversarios) {
  const lista = [], vistos = new Set();
  for (let i = 0; i + 1 < (caminho || []).length; i++) {
    for (const a of adversarios) {
      if (vistos.has(a.id)) continue;
      if (MP.distancia(caminho[i], a) === 1 && MP.distancia(caminho[i + 1], a) > 1) { vistos.add(a.id); lista.push({ adv: a, i }); }
    }
  }
  return lista;
}

/** O melhor golpe corpo a corpo do herói (maior bônus), ou null. */
function melhorCorpo(f) {
  const corpo = (f.ataques || []).filter((a) => a && !a.utilidade && a.dano && (a.alcance || "corpo") !== "distancia");
  return corpo.sort((a, b) => (Number(b.bonus) || 0) - (Number(a.bonus) || 0))[0] || null;
}

/** Rola o golpe: altera a vida do alvo e devolve { acertou, nat, total, dano, rolado }. */
function rolarGolpe(bonus, dano, ca, alvo, rng) {
  const nat = rng ? 1 + Math.floor(rng() * 20) : R.d(20);
  const total = nat + bonus;
  const acertou = nat === 20 || (nat !== 1 && total >= ca);
  let causado = 0, rolado = null;
  if (acertou) {
    rolado = R.rolar(dano, nat === 20);
    causado = Math.max(0, rolado.total);
    alvo.pv = Math.max(0, alvo.pv - causado);
  }
  return { acertou, nat, total, dano: causado, rolado };
}

function linhaDoGolpe(quem, alvo, nomeAtq, g, bonus, ca) {
  const resultado = g.acertou ? `${g.nat === 20 ? "crítico, " : ""}acertou, ${g.dano} de dano${alvo.pv <= 0 ? ` — ${alvo.nome} cai` : ""}` : "errou";
  return `Ataque de oportunidade! ${quem} golpeia ${alvo.nome}, que se afasta${nomeAtq ? ` (${nomeAtq})` : ""}: ${g.nat}${R.sinal(bonus)} = ${g.total} vs CA ${ca} → ${resultado}`;
}
const dadosDoGolpe = (g, bonus, ca, extra = {}) => ({ d20: g.nat, bonus, alvo: ca, contra: "CA", total: g.total, oportunidade: true,
  ...(g.rolado ? { dano: R.resumoDano(g.rolado, g.dano, g.nat === 20) } : {}), ...extra });

/**
 * Herói `f` anda pelo `caminho` (lista de casas, começando na origem): os inimigos de corpo a corpo que ficam para
 * trás atacam. `caDe(f)`: a CA do herói com condições, talentos e equipamento.
 * Devolve { entradas: [log pronto para registrar], parada: {x, y} | null (o herói caiu nessa casa) }.
 */
function aoMoverHeroi(c, f, caminho, { caDe = (x) => x.ca, rng = null } = {}) {
  const entradas = [];
  if (escapaSemProvocar(f) || !Array.isArray(caminho) || caminho.length < 2) return { entradas, parada: null };
  const inimigos = (c.inimigos || []).filter((i) => i.pv > 0 && !i.fugiu && c.posicoes?.[i.id] && (i.alcance || "corpo") !== "distancia")
    .map((i) => ({ id: i.id, ini: i, ...c.posicoes[i.id] }));
  for (const { adv, i } of saidas(caminho, inimigos)) {
    const ini = adv.ini;
    if (!podeReagir(c, ini)) continue;
    gastarReacao(c, ini.id);
    const ca = caDe(f), bonus = Number(ini.ataque) || 0;
    const g = rolarGolpe(bonus, ini.dano || "1d4", ca, f, rng);
    // ok: bom para o grupo (o inimigo errou)
    entradas.push({ tipo: "roll", ok: !g.acertou, texto: linhaDoGolpe(ini.nome, f, "", g, bonus, ca),
      dados: dadosDoGolpe(g, bonus, ca, { golpe: AN.comMaterial(AN.golpeDoInimigo(ini), EQ.materialDaArmadura(f)), inimigo: true }) });
    if (f.pv <= 0) return { entradas, parada: { x: caminho[i].x, y: caminho[i].y } };
  }
  return { entradas, parada: null };
}

/**
 * Embrulha a tática dos inimigos (MP.criarTatica): depois que o inimigo anda, os heróis que ele deixou para trás
 * golpeiam. O plano ganha `ocorridos` (para regras.passarVez); se o inimigo cai, ele para na casa de onde saía e
 * não ataca (alvo null).
 */
function taticaComReacoes(c, tatica, { rng = null } = {}) {
  return (inimigo, fichasVivas) => {
    MP.completarPosicoes(c);
    const origem = c.posicoes?.[inimigo.id] ? { ...c.posicoes[inimigo.id] } : null;
    const ocupAntes = origem ? MP.ocupantes(c) : [];
    const plano = tatica(inimigo, fichasVivas) || {};
    const destino = c.posicoes?.[inimigo.id];
    if (!origem || !destino || (origem.x === destino.x && origem.y === destino.y) || escapaSemProvocar(inimigo)) return plano;
    const res = MP.explorar(c.mapa, origem, MP.restricoes(ocupAntes, inimigo.id));
    const cam = MP.caminho(res, `${destino.x},${destino.y}`);
    if (!cam) return plano;
    const herois = (fichasVivas || []).filter((f) => f.pv > 0 && c.posicoes?.[f.uid]).map((f) => ({ id: f.uid, f, ...c.posicoes[f.uid] }));
    const ocorridos = [];
    for (const { adv, i } of saidas(cam, herois)) {
      const f = adv.f;
      if (!podeReagir(c, { id: f.uid, pv: f.pv, status: f.status })) continue;
      const atq = melhorCorpo(f);
      if (!atq) continue;
      gastarReacao(c, f.uid);
      const bonus = Number(atq.bonus) || 0, ca = Number(inimigo.ca) || 10;
      const g = rolarGolpe(bonus, atq.dano, ca, inimigo, rng);
      // em passarVez, ok é do ponto de vista do inimigo (o servidor inverte ao registrar)
      ocorridos.push({ linha: linhaDoGolpe(f.nome, inimigo, atq.nome, g, bonus, ca),
        log: { texto: linhaDoGolpe(f.nome, inimigo, atq.nome, g, bonus, ca), ok: !g.acertou, tipo: "roll", dados: dadosDoGolpe(g, bonus, ca, { por: f.uid }) } });
      if (inimigo.pv <= 0) {
        c.posicoes[inimigo.id] = { x: cam[i].x, y: cam[i].y };
        return { alvo: null, linhas: plano.linhas || [], bonusCA: 0, ocorridos };
      }
    }
    return { ...plano, ocorridos };
  };
}

module.exports = { podeReagir, gastarReacao, escapaSemProvocar, saidas, melhorCorpo, aoMoverHeroi, taticaComReacoes };
