"use strict";
/**
 * Combate tático (0.2.22): flanco, ajuda e as ações táticas da vez.
 *
 * - Flanco: no corpo a corpo, com um aliado de pé na casa oposta, do outro lado do inimigo (os dois colados nele),
 *   o ataque ganha +2.
 * - Ações táticas (gastam a ação do turno, sem dado e sem IA):
 *   - esquivar: CA +4 até o começo da sua próxima vez (a condição "esquivando");
 *   - disparada: o deslocamento dobra neste turno, e dá para andar depois da ação;
 *   - desengajar: neste turno, sair de perto dos inimigos não provoca ataque de oportunidade (e dá para andar depois);
 *   - ajudar: um inimigo colado em você; o próximo ataque de um aliado contra ele ganha +2. Vale até a sua próxima vez.
 *   - levantar (leva 28): um aliado caído ao seu lado volta com 1 PV, sem item nem magia (fora de combate não volta).
 * Ação bônus (leva 28), não gasta a ação:
 *   - empurrar: um inimigo colado em você; Força (d20 + FOR) contra d20 + DES dele. Ganhou: ele vai 1 casa para trás,
 *     se a casa estiver livre (não empurra para obstáculo, abismo ou casa ocupada: aí nem tenta).
 * Sem mapa: esquivar, ajudar e levantar valem (sem conferir distância); disparada, desengajar e empurrar não fazem sentido.
 */

const BONUS_FLANCO = 2;
const BONUS_AJUDA = 2;
const CA_ESQUIVA = 4;
const ACOES = ["esquivar", "disparada", "desengajar", "ajudar", "levantar", "empurrar"];
/** As que gastam a ação bônus em vez da ação. */
const ACOES_BONUS = ["empurrar"];

const mesmaCasa = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;

/**
 * O aliado que flanqueia `alvoId` com `atacanteUid`: de pé, na casa oposta à do atacante, com os dois colados no alvo.
 * `fichas`: { uid: ficha }. Devolve a ficha do aliado ou null.
 */
function aliadoNoFlanco(c, atacanteUid, alvoId, fichas, distancia) {
  const pa = c?.posicoes?.[atacanteUid], pe = c?.posicoes?.[alvoId];
  if (!pa || !pe || distancia(pa, pe) !== 1) return null;
  const oposta = { x: 2 * pe.x - pa.x, y: 2 * pe.y - pa.y };
  return Object.values(fichas || {}).find((f) => f && f.uid !== atacanteUid && f.pv > 0 && mesmaCasa(c.posicoes?.[f.uid], oposta)) || null;
}

/**
 * Bônus táticos numa rolagem de ataque de `f`, depois dos talentos (que reescrevem `rol.fontes`): o flanco (corpo a
 * corpo, com mapa) e a ajuda de um aliado contra o mesmo alvo (gasta aqui). Altera `rol` e `c.ajudas`.
 * A magia de área não ganha nada disso (não tem rolagem de ataque). Devolve as linhas do diário.
 */
function aoMontarAtaque(c, f, rol, fichas, distancia) {
  if (!c || !rol || rol.tipo !== "ataque" || rol.area?.todos || !rol.alvo) return [];
  const linhas = [];
  const fontes = Array.isArray(rol.fontes) ? rol.fontes : (rol.fontes = []);
  if (c.mapa && rol.alcance === "corpo") {
    const aliado = aliadoNoFlanco(c, f.uid, rol.alvo, fichas, distancia);
    if (aliado) {
      rol.bonus = (Number(rol.bonus) || 0) + BONUS_FLANCO;
      fontes.push({ nome: "flanco", valor: BONUS_FLANCO });
      rol.flanco = aliado.nome;
      linhas.push(`${f.nome} flanqueia o alvo com ${aliado.nome}: +${BONUS_FLANCO} no ataque.`);
    }
  }
  const ajudas = Array.isArray(c.ajudas) ? c.ajudas : [];
  const i = ajudas.findIndex((a) => a && a.alvo === rol.alvo && a.de !== f.uid);
  if (i >= 0) {
    const a = ajudas[i];
    ajudas.splice(i, 1);
    c.ajudas = ajudas;
    rol.bonus = (Number(rol.bonus) || 0) + BONUS_AJUDA;
    fontes.push({ nome: `ajuda de ${a.deNome}`, valor: BONUS_AJUDA });
    linhas.push(`Com a ajuda de ${a.deNome}, ${f.nome} ganha +${BONUS_AJUDA} no ataque.`);
  }
  return linhas;
}

/** A vez de `uid` começou: a ajuda que ele deu na vez anterior acaba. */
function aoComecarVez(c, uid) {
  if (c && Array.isArray(c.ajudas)) c.ajudas = c.ajudas.filter((a) => a && a.de !== uid);
}

/**
 * Confere e planeja uma ação tática de `f` (na vez dele, com a ação livre). `ctx`: { c, turno, alvoPedido, fichas }.
 * `fns`: { distancia, deslocamentoDe(c, f), deslocamentoBase(f), aplicarStatus(alvo, tipo, turnos), casas(n),
 *          livre(casa), rotulo(casa), d20(), fora(ficha), aoEntrar(inimigo, casa) => linhas }.
 * Devolve { erro } ou { linhas, aplicar() } — `aplicar` muda o combate, a ficha e o turno. Levantar devolve também `aliado`.
 */
function planejar(tipo, f, { c, turno, alvoPedido, fichas }, fns) {
  if (!ACOES.includes(tipo)) return { erro: "Ação tática desconhecida." };
  if (!c) return { erro: "Não há combate agora." };
  if (tipo === "empurrar") return planejarEmpurrao(f, { c, turno, alvoPedido }, fns);
  if (turno?.acaoUsada) return { erro: "Você já fez sua ação neste turno." };
  if (tipo === "levantar") return planejarLevantar(f, { c, turno, alvoPedido, fichas }, fns);
  if ((tipo === "disparada" || tipo === "desengajar") && !c.mapa) return { erro: "Esta ação só vale num combate com mapa." };
  if (tipo === "esquivar") {
    return {
      aplicar() {
        fns.aplicarStatus(f, "esquivando", 1);
        turno.acaoUsada = true;
        return [`${f.nome} entra em guarda e se esquiva: CA +${CA_ESQUIVA} até a próxima vez.`];
      },
    };
  }
  if (tipo === "disparada") {
    return {
      aplicar() {
        const d = fns.deslocamentoDe(c, f);
        d.total += fns.deslocamentoBase(f);
        turno.acaoUsada = true;
        turno.movendo = "disparada";
        return [`${f.nome} dispara: o deslocamento dobra neste turno (${fns.casas(Math.max(0, d.total - d.usado))} para andar).`];
      },
    };
  }
  if (tipo === "desengajar") {
    return {
      aplicar() {
        turno.acaoUsada = true;
        turno.movendo = "desengajar";
        turno.desengajou = true;
        return [`${f.nome} se desengaja: pode se afastar sem levar ataque de oportunidade neste turno.`];
      },
    };
  }
  // ajudar: um inimigo de pé (com mapa, colado em quem ajuda)
  const vivos = (c.inimigos || []).filter((i) => i.pv > 0);
  const alvo = alvoPedido ? vivos.find((i) => i.id === alvoPedido) : null;
  if (!alvo) return { erro: "Escolha o inimigo contra quem você ajuda." };
  if (c.mapa) {
    const pa = c.posicoes?.[f.uid], pb = c.posicoes?.[alvo.id];
    if (!pa || !pb || fns.distancia(pa, pb) > 1) return { erro: `Para ajudar, fique ao lado de ${alvo.nome}.` };
  }
  return {
    alvo,
    aplicar() {
      c.ajudas = (Array.isArray(c.ajudas) ? c.ajudas : []).filter((a) => a && a.de !== f.uid);
      c.ajudas.push({ de: f.uid, deNome: f.nome, alvo: alvo.id, alvoNome: alvo.nome });
      turno.acaoUsada = true;
      return [`${f.nome} distrai ${alvo.nome}: o próximo ataque de um aliado contra ele ganha +${BONUS_AJUDA}.`];
    },
  };
}

/** Levantar um aliado caído (ação): ao lado dele com mapa; volta com 1 PV e os testes contra a morte zeram. */
function planejarLevantar(f, { c, turno, alvoPedido, fichas }, fns) {
  const caidos = Object.values(fichas || {}).filter((x) => x && x.uid !== f.uid && !(x.pv > 0));
  const aliado = alvoPedido ? caidos.find((x) => x.uid === alvoPedido) : null;
  if (!aliado) return { erro: "Escolha o aliado caído que você levanta." };
  if (fns.fora && fns.fora(aliado)) return { erro: `${aliado.nome} está fora de combate até o fim da luta.` };
  if (c.mapa) {
    const pa = c.posicoes?.[f.uid], pb = c.posicoes?.[aliado.uid];
    if (!pa || !pb || fns.distancia(pa, pb) > 1) return { erro: `Para levantar ${aliado.nome}, fique ao lado dele.` };
  }
  return {
    aliado,
    aplicar() {
      aliado.pv = 1;
      delete aliado.morte;
      turno.acaoUsada = true;
      return [`${f.nome} levanta ${aliado.nome}, que volta à luta com 1 PV.`];
    },
  };
}

/** Empurrar (ação bônus): só com mapa, colado no inimigo e com a casa atrás dele livre. */
function planejarEmpurrao(f, { c, turno, alvoPedido }, fns) {
  if (!c.mapa) return { erro: "Esta ação só vale num combate com mapa." };
  if (turno?.bonusUsada) return { erro: "Você já usou sua ação bônus neste turno." };
  const vivos = (c.inimigos || []).filter((i) => i.pv > 0);
  const alvo = alvoPedido ? vivos.find((i) => i.id === alvoPedido) : null;
  if (!alvo) return { erro: "Escolha o inimigo que você empurra." };
  const pa = c.posicoes?.[f.uid], pb = c.posicoes?.[alvo.id];
  if (!pa || !pb || fns.distancia(pa, pb) > 1) return { erro: `Para empurrar, fique ao lado de ${alvo.nome}.` };
  const destino = { x: pb.x + Math.sign(pb.x - pa.x), y: pb.y + Math.sign(pb.y - pa.y) };
  if (!fns.livre(destino)) return { erro: `Não há para onde empurrar ${alvo.nome}: a casa atrás dele está bloqueada ou ocupada.` };
  return {
    alvo,
    aplicar() {
      turno.bonusUsada = true;
      const forca = Math.floor(((Number(f.atributos?.for) || 10) - 10) / 2), des = Number(alvo.des) || 0;
      const meu = fns.d20() + forca, dele = fns.d20() + des;
      const placar = `${meu} contra ${dele}`;
      if (meu <= dele) return [`${alvo.nome} resiste ao empurrão de ${f.nome} (Força ${placar}).`];
      c.posicoes[alvo.id] = { ...destino };
      return [`${f.nome} empurra ${alvo.nome} para ${fns.rotulo(destino)} (Força ${placar}).`, ...((fns.aoEntrar && fns.aoEntrar(alvo, destino)) || [])];
    },
  };
}

module.exports = { BONUS_FLANCO, BONUS_AJUDA, CA_ESQUIVA, ACOES, ACOES_BONUS, aliadoNoFlanco, aoMontarAtaque, aoComecarVez, planejar };
