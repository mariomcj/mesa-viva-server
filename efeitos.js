/**
 * Efeitos de combate da leva 25: as magias e técnicas de efeito valem no jogo (não são só narração do Mestre),
 * os traços das raças e as ações de raça (sopro do Draconato, avanço do Orc, ilusão do Gnomo).
 *
 * Tudo aqui é acréscimo aos ganchos que já existiam:
 *   - aoMontarRolagem: condições de quem ataca e do alvo, Orc, Punho Aberto, Alquimista, joias e arma infundida;
 *   - opcoesDeRolagem: dano das joias e da arma infundida (cada uma no seu elemento), condição que o golpe deixa,
 *     empurrão (Mão Aberta) e quem dormia acorda ao levar dano;
 *   - opcoesDeTurno: acerto e dano dos inimigos contra as condições e resistências dos personagens, Meio-orc,
 *     Infernal e os inimigos conjuradores e chefes que deixam o herói lento, preso ou atordoado;
 *   - planejarUtilidade: o efeito de cada magia e técnica sem dado (catálogo, campo `util`).
 *
 * As condições moram em melhorias.js (nome, duração, CA); aqui só se decide quem ganha qual.
 * Este arquivo não usa o banco: o servidor passa as funções de que precisa (registrar, salvarFicha...).
 */
"use strict";

const R = require("./regras");
const C = require("./catalogo");
const MP = require("./mapa");
const PG = require("./progressao");
const MH = require("./melhorias");
const AR = require("./area");

// ── Raças ──
/** Traços de cada raça (o app e o livro de regras mostram; as regras ficam nas funções abaixo). */
const TRACOS = {
  Humano: { pt: "Versátil: +1 ponto de atributo na criação.", en: "Versatile: +1 attribute point at creation." },
  Anão: { pt: "Resistente a veneno (metade do dano). Deslocamento 5.", en: "Poison resistance (half damage). Speed 5." },
  Elfo: { pt: "+1 na iniciativa e imune ao sono mágico.", en: "+1 initiative and immune to magical sleep." },
  Halfling: { pt: "Sortudo: uma vez por combate, rola de novo um 1 natural. Deslocamento 5.", en: "Lucky: once per combat, reroll a natural 1. Speed 5." },
  "Meio-orc": { pt: "Uma vez por combate, fica com 1 PV em vez de cair.", en: "Once per combat, drop to 1 HP instead of 0." },
  Orc: { pt: "Agressivo: ação bônus para avançar até 3 casas. +1 de dano corpo a corpo.", en: "Aggressive: bonus action to advance up to 3 squares. +1 melee damage." },
  Draconato: { pt: "Sopro dracônico (uma vez por combate): cone de 3 casas, 2d6 do elemento da linhagem (3d6 no 6, 4d6 no 11, 5d6 no 16); salvaguarda de Destreza leva metade. Resistente ao elemento da linhagem.",
    en: "Draconic breath (once per combat): 3-square cone, 2d6 of the lineage element (3d6 at 6, 4d6 at 11, 5d6 at 16); a Dexterity save halves it. Resists the lineage element." },
  Gnomo: { pt: "+2 nas salvaguardas de Inteligência, Sabedoria e Carisma. Truque de ilusão (uma vez por combate, ação bônus): um inimigo fica com −2 para acertar por 2 turnos. Deslocamento 5.",
    en: "+2 to Intelligence, Wisdom and Charisma saves. Illusion trick (once per combat, bonus action): an enemy gets −2 to hit for 2 turns. Speed 5." },
  Infernal: { pt: "Resistente a fogo. Repreensão infernal: na primeira vez que alguém acerta você no combate, ele sofre 2d10 de fogo.",
    en: "Fire resistance. Hellish rebuke: the first time someone hits you in a combat, they take 2d10 fire damage." },
};
/** O sopro do Draconato no mapa: pega só inimigos (`grupo: false`), como sempre. */
const AREA_SOPRO = { forma: "cone", tamanho: 3 };
/** Ações de raça (o app mostra o botão quando a raça tem e ainda não usou no combate). */
const ACOES_RACIAIS = {
  Orc: { id: "agressivo", nome: "Agressivo", nomeEn: "Aggressive", bonus: true, porCombate: false, alvo: false, resumo: "avança até 3 casas a mais (ação bônus)", resumoEn: "moves up to 3 more squares (bonus action)" },
  Draconato: { id: "sopro", nome: "Sopro dracônico", nomeEn: "Draconic breath", bonus: false, porCombate: true, alvo: true, resumo: "cone de 3 casas no elemento da linhagem", resumoEn: "3-square cone in the lineage element",
    area: { ...AREA_SOPRO, corte: AR.CORTE_CONE, alcance: "corpo", magia: true, salva: "des", grupo: false } },
  Gnomo: { id: "ilusao", nome: "Truque de ilusão", nomeEn: "Illusion trick", bonus: true, porCombate: true, alvo: true, resumo: "um inimigo fica com −2 para acertar por 2 turnos (ação bônus)", resumoEn: "one enemy gets −2 to hit for 2 turns (bonus action)" },
};
/** Dados do sopro pelo nível: 2d6, 3d6 no 6, 4d6 no 11, 5d6 no 16. */
const dadosDoSopro = (nivel) => `${2 + (nivel >= 6) + (nivel >= 11) + (nivel >= 16)}d6`;

// ── Contas ──
const chefe = (i) => (Number(i?.pvMax) || 0) >= 40;
/** Atributo das CDs da ficha: o da magia (Mago, Artífice: Int; Clérigo: Sab); Monge: Sab; os outros: o maior entre For e Des. */
function atributoDaCd(f) {
  if (R.CONJURADORES[f?.classe]) return R.CONJURADORES[f.classe];
  if (f?.classe === "Monge") return "sab";
  return R.mod(f?.atributos?.des) > R.mod(f?.atributos?.for) ? "des" : "for";
}
/** CD das salvaguardas contra os efeitos de um personagem: 8 + proficiência + atributo. */
const cdDe = (f) => 8 + (Number(f?.proficiencia) || 2) + R.mod(f?.atributos?.[atributoDaCd(f)]);
/** Bônus de salvaguarda de um inimigo: metade do ataque (cresce com o nível do encontro) e +2 nos chefes. */
const bonusSalvaInimigo = (i) => R.bonusSalvaInimigo(i, "");
/** Salvaguarda de um inimigo contra `cd`: { passou, total, texto }. */
function salvaInimigo(i, cd, rng = Math.random) {
  const nat = R.d(20, rng), b = bonusSalvaInimigo(i), total = nat + b;
  const passou = nat === 20 || (nat !== 1 && total >= cd);
  return { passou, total, texto: `salvaguarda ${nat}${R.sinal(b)} = ${total} vs CD ${cd}` };
}
/**
 * Bônus de salvaguarda de um personagem: atributo + metade da proficiência; Gnomo +2 em Int, Sab e Car;
 * abençoado +1d4 (sorteado aqui). Devolve { valor, texto }.
 */
function bonusSalvaHeroi(f, atributo, rng = Math.random) {
  let valor = R.mod(f?.atributos?.[atributo]) + Math.floor((Number(f?.proficiencia) || 2) / 2);
  const partes = [];
  if (f?.raca === "Gnomo" && ["int", "sab", "car"].includes(atributo)) { valor += 2; partes.push("gnomo +2"); }
  if (MH.temStatus(f, "abencoado")) { const b = R.d(4, rng); valor += b; partes.push(`bênção +${b}`); }
  return { valor, texto: partes.join(", ") };
}
function salvaHeroi(f, atributo, cd, rng = Math.random) {
  const nat = R.d(20, rng), b = bonusSalvaHeroi(f, atributo, rng), total = nat + b.valor;
  const passou = nat === 20 || (nat !== 1 && total >= cd);
  return { passou, total, texto: `salvaguarda de ${R.NOME_ATRIBUTO[atributo] || atributo} ${nat}${R.sinal(b.valor)}${b.texto ? ` (${b.texto})` : ""} = ${total} vs CD ${cd}` };
}
const lista = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : nomes[0] || "");
/** Guardado por combate: c.racial[uid] = { sopro, ilusao, furia, sorte, repreensao, integridade }. */
function usosNoCombate(c, uid) {
  if (!c) return {};
  c.racial = c.racial && typeof c.racial === "object" ? c.racial : {};
  return (c.racial[uid] = c.racial[uid] && typeof c.racial[uid] === "object" ? c.racial[uid] : {});
}
/** Ataque do Monge que conta como desarmado: o golpe desarmado, as manoplas e as técnicas marcadas como desarmadas. */
function ehDesarmado(f, nome) {
  const k = R.chave(nome);
  if (k === "golpe desarmado" || k.startsWith("manoplas")) return true;
  return !!C.tecnicaDoCatalogo(nome)?.desarmado;
}

// ── Joias e arma infundida no ataque ──
/** O item de arma da ficha usado na rolagem (pelo nome mostrado antes do " vs "). */
function itemDaRolagem(f, rol) {
  const nome = String(rol?.rotulo || "").split(" vs ")[0].replace(/\s*\(.*$/, "");
  return R.itemDaFicha(f, rol?.motivo) || R.itemDaFicha(f, nome) || null;
}

/**
 * Rolagem de ataque recém-montada de um personagem (depois dos talentos, do clima e do elemento):
 *   - condições de quem ataca: abençoado (+1d4), orientado (+1d4, uma vez), focado (+2, ignora cobertura);
 *   - condições do alvo: escudo (+5 na CA), blindado (+3), protegido (+2), lento e preso (−2), oculto (−4 no acerto),
 *     marcado e adormecido (+2 no acerto);
 *   - raça e subclasse: Orc +1 de dano corpo a corpo, Punho Aberto +2 desarmado, Alquimista +2 em fogo e veneno;
 *   - joias da arma e arma infundida: dados extras, cada um no seu elemento (`rol.extras`);
 *   - o que o golpe deixa no alvo (técnicas e magias com `aoAcertar`): `rol.efeitoAcerto`, com a CD.
 * Testes (perícia e salvaguarda) só ganham a bênção, a orientação e o bônus do Gnomo.
 * Muda `f` (gasta a orientação) e devolve `rol`.
 */
function aoMontarRolagem(ctx, f, rol, { magia = false } = {}) {
  if (!rol || typeof rol !== "object" || !f) return rol;
  const notas = [];
  const somar = (v, nota) => { if (!v) return; rol.bonus = (rol.bonus || 0) + v; notas.push(nota); };
  if (MH.temStatus(f, "abencoado")) { const b = R.d(4); somar(b, `bênção +${b}`); }
  if (MH.temStatus(f, "orientado")) { const b = R.d(4); somar(b, `orientação +${b}`); MH.removerStatus(f, ["orientado"]); rol.gastouOrientacao = true; }
  if (rol.tipo !== "ataque") {
    const m = String(rol.rotulo || "").match(/^Salvaguarda de (\S+)/);
    const atr = m ? Object.keys(R.NOME_ATRIBUTO).find((k) => R.NOME_ATRIBUTO[k] === m[1]) : null;
    if (f.raca === "Gnomo" && ["int", "sab", "car"].includes(atr)) somar(2, "gnomo +2");
    if (notas.length) rol.rotulo += ` (${notas.join(", ")})`;
    return rol;
  }
  if (MH.temStatus(f, "focado")) {
    somar(2, "foco +2");
    if (Number(rol.cobertura) > 0) { rol.cd -= rol.cobertura; rol.rotulo = rol.rotulo.replace(` (cobertura +${rol.cobertura})`, ""); rol.cobertura = 0; notas.push("ignora a cobertura"); }
  }
  const alvo = ctx?.mesa?.combate?.inimigos?.find((i) => i.id === rol.alvo);
  if (alvo) {
    const ca = MH.caDasCondicoes(alvo);
    if (ca.valor) { rol.cd = Math.max(1, (rol.cd || 13) + ca.valor); notas.push(ca.texto); }
    for (const s of R.statusValidos(alvo.status)) { const v = MH.ACERTO_CONTRA_STATUS[s.tipo]; if (v) somar(v, `${MH.NOME_STATUS[s.tipo]} ${R.sinal(v)}`); }
  }
  // dano extra fixo
  const e = PG.efeitos(f);
  let extra = 0;
  if (f.raca === "Orc" && !magia && rol.alcance !== "distancia") extra += 1;
  if (e.danoDesarmado && !magia && ehDesarmado(f, rol.motivo)) extra += e.danoDesarmado;
  if (rol.elemento && e.danoElemento?.[rol.elemento]) extra += e.danoElemento[rol.elemento];
  if (extra) rol.danoExtra = (Number(rol.danoExtra) || 0) + extra;
  // joias e arma infundida (só armas, não magias)
  if (!magia) {
    const extras = [];
    const item = itemDaRolagem(f, rol);
    for (const j of item?.arma?.joias || []) { const g = require("./forja").joiaDoCodigo(j); if (g) extras.push({ dado: g.dado, elemento: g.elemento, joia: g.tipo }); }
    const inf = MH.statusDe(f, "infundido");
    if (inf) extras.push({ dado: "1d6", elemento: inf.elemento && inf.elemento !== "todos" ? inf.elemento : "raio", infusao: true });
    if (extras.length) rol.extras = extras;
  }
  // o que o golpe deixa no alvo
  const cat = magia ? C.magiaDoCatalogo(rol.motivo) : C.tecnicaDoCatalogo(rol.motivo);
  if (cat?.aoAcertar) rol.efeitoAcerto = { ...cat.aoAcertar, cd: cdDe(f) };
  if (notas.length) rol.rotulo += ` (${notas.join(", ")})`;
  return rol;
}

/** Empurra `alvo` (inimigo ou ficha) `casas` para longe de `de` no mapa. Devolve quantas andou. */
function empurrar(c, de, alvoId, casas) {
  if (!c?.mapa) return 0;
  MP.completarPosicoes(c);
  const pa = c.posicoes?.[de], pb = c.posicoes?.[alvoId];
  if (!pa || !pb) return 0;
  const dx = Math.sign(pb.x - pa.x), dy = Math.sign(pb.y - pa.y);
  if (!dx && !dy) return 0;
  const ocupadas = new Set(Object.entries(c.posicoes).filter(([id]) => id !== alvoId).map(([, p]) => `${p.x},${p.y}`));
  let n = 0, atual = { ...pb };
  for (let i = 0; i < casas; i++) {
    const prox = { x: atual.x + dx, y: atual.y + dy };
    if (!MP.passavel(c.mapa, prox.x, prox.y) || ocupadas.has(`${prox.x},${prox.y}`)) break;
    atual = prox; n++;
  }
  if (n) c.posicoes[alvoId] = atual;
  return n;
}

/**
 * Opções para regras.resolverRolagem por cima das que já existem (`base`): dano das joias e da arma infundida
 * (no alvo principal, cada uma com o seu elemento: fraqueza, resistência e imunidade valem), crítico da joia
 * (condição, cura do Diamante, vida do Ônix), condição que o golpe deixa (com salvaguarda quando o catálogo pede),
 * empurrão da Mão Aberta e quem dormia acorda ao levar dano. `aoMudarFicha(f)`: grava a ficha.
 */
function opcoesDeRolagem(ctx, f, base = {}, aoMudarFicha = () => {}) {
  const c = ctx?.mesa?.combate;
  const mundo = MH.normalizarMundo(ctx?.mesa?.mundo);
  const FJ = require("./forja");
  return {
    ...base,
    ajustarDano(rol, alvo, dano, critico) {
      const r = (base.ajustarDano ? base.ajustarDano(rol, alvo, dano, critico) : null) || { dano };
      let total = Number.isFinite(r.dano) ? r.dano : dano;
      const avisos = Array.isArray(r.avisos) ? r.avisos : [];
      const principal = alvo && alvo.id === rol.alvo;
      const depois = [];
      if (principal && Array.isArray(rol.extras) && total > 0) {
        const partes = [];
        for (const x of rol.extras) {
          const v = R.rolar(x.dado, critico).total;
          const el = MH.danoComElemento(v, x.elemento, alvo, mundo);
          total += el.dano;
          partes.push(`${el.dano} de ${x.elemento}${el.selo === "imune" ? " (imune)" : el.selo === "fraqueza" ? " (fraqueza)" : el.selo === "resistiu" ? " (resiste)" : ""}`);
          if (critico && x.joia && el.dano > 0) depois.push(() => {
            const efeito = FJ.criticoDaJoia(x.joia, el.dano);
            if (efeito.status && alvo.pv > 0) { const l = MH.aplicarStatus(alvo, efeito.status[0], efeito.status[1]); if (l) avisos.push(l); }
            if (efeito.cura && f.pv > 0 && f.pv < f.pvMax) { const v2 = Math.min(f.pvMax - f.pv, efeito.cura); f.pv += v2; avisos.push(`${f.nome} recupera ${v2} PV (${efeito.nome}).`); aoMudarFicha(f); }
          });
        }
        if (partes.length) avisos.push(`Dano extra: ${partes.join(", ")}.`);
      }
      return {
        ...r, dano: total, avisos,
        depois() {
          if (r.depois) r.depois();
          for (const fn of depois) fn();
          if (!alvo) return;
          if (total > 0 && MH.removerStatus(alvo, ["adormecido"]).length && alvo.pv > 0) avisos.push(`${alvo.nome} acorda com o golpe.`);
          if (!principal || alvo.pv <= 0 || !rol.efeitoAcerto) return;
          const ef = rol.efeitoAcerto;
          if (ef.empurrar && c) { const n = empurrar(c, f.uid, alvo.id, ef.empurrar); if (n) avisos.push(`${alvo.nome} é jogado ${MP.casas(n)} para trás.`); }
          if (ef.status) {
            if (ef.salva) {
              const s = salvaInimigo(alvo, ef.cd);
              if (s.passou) { avisos.push(`${alvo.nome} resiste (${s.texto}).`); return; }
              avisos.push(`${alvo.nome} falha (${s.texto}).`);
            }
            const l = MH.aplicarStatus(alvo, ef.status, ef.turnos);
            if (l) avisos.push(l);
          }
        },
      };
    },
    /** Área: quem falhou a salvaguarda leva a condição da magia; quem dormia acorda. */
    naArea(rol, outro, { metade, dano }) {
      const linhas = [];
      if (dano > 0 && MH.removerStatus(outro, ["adormecido"]).length && outro.pv > 0) linhas.push(`${outro.nome} acorda com o golpe.`);
      const ef = rol.efeitoAcerto;
      if (ef?.status && !metade && outro.pv > 0) { const l = MH.aplicarStatus(outro, ef.status, ef.turnos); if (l) linhas.push(l); }
      return linhas;
    },
  };
}

/** Halfling: uma vez por combate, o 1 natural vira outra rolagem. Devolve { natural, linha }. */
function sorteHalfling(c, f, natural, rng = Math.random) {
  if (natural !== 1 || f?.raca !== "Halfling" || !c) return { natural, linha: "" };
  const usos = usosNoCombate(c, f.uid);
  if (usos.sorte) return { natural, linha: "" };
  usos.sorte = true;
  const novo = R.d(20, rng);
  return { natural: novo, linha: `Sorte de halfling: ${f.nome} rola de novo o 1 e tira ${novo}.` };
}

// ── Turno dos inimigos ──
const RE_CONJURADOR = /\b(mago|maga|feiticeir|bruxa|bruxo|xama|necromante|cultista|sacerdote|sacerdotisa|lich|druida|ilusionista|conjurador|encantador|oraculo|wizard|witch|sorcer|shaman|necromancer|cultist|priest|mage|warlock)/;
const ehConjuradorInimigo = (i) => RE_CONJURADOR.test(R.chave(`${i?.tipo || ""} ${i?.nome || ""}`));
/** Elemento do golpe de um inimigo: o que o Mestre mandou, ou o do nome ("Elemental de Fogo"). */
const elementoDoInimigo = (i) => (R.ELEMENTOS.includes(i?.elemento) ? i.elemento : MH.elementoDoNome(i?.nome));

/**
 * Opções para regras.passarVez por cima das que já existem (`base`):
 *   - bonusAtaque: iludido −2 e abençoado +1d4 em quem ataca; oculto −4, marcado e adormecido +2 em quem é atacado;
 *   - ajustarDanoNoHeroi: resistência do herói ao elemento do golpe;
 *   - aoAcertar: Meio-orc fica com 1 PV, Infernal revida 2d10 de fogo (uma vez por combate cada), quem dormia acorda,
 *     e o conjurador ou chefe pode deixar o herói lento, preso ou atordoado (salvaguarda; ninguém é atordoado de novo
 *     antes de 3 rodadas).
 */
function opcoesDeTurno(base = {}, rng = Math.random) {
  return {
    ...base,
    bonusAtaque(inimigo, alvo) {
      let valor = 0;
      const partes = [];
      if (MH.temStatus(inimigo, "iludido")) { valor -= 2; partes.push("iludido −2"); }
      if (MH.temStatus(inimigo, "abencoado")) { const b = R.d(4, rng); valor += b; partes.push(`bênção +${b}`); }
      for (const s of R.statusValidos(alvo?.status)) { const v = MH.ACERTO_CONTRA_STATUS[s.tipo]; if (v) { valor += v; partes.push(`${alvo.nome} ${MH.NOME_STATUS[s.tipo]} ${R.sinal(v)}`); } }
      return { valor, texto: partes.join(", ") };
    },
    ajustarDanoNoHeroi(inimigo, alvo, dano) {
      const el = elementoDoInimigo(inimigo);
      if (!el || dano <= 0 || !R.resistencias(alvo).includes(el)) return null;
      return { dano: Math.max(1, Math.floor(dano / 2)), nota: `${alvo.nome} resiste a ${el}: metade` };
    },
    aoAcertar(inimigo, alvo, dano, c) {
      const linhas = base.aoAcertar ? [...(base.aoAcertar(inimigo, alvo, dano, c) || [])] : [];
      const usos = usosNoCombate(c, alvo.uid);
      if (alvo.pv <= 0 && alvo.raca === "Meio-orc" && !usos.furia) {
        usos.furia = true;
        alvo.pv = 1;
        linhas.push(`${alvo.nome} se recusa a cair e fica com 1 PV (fúria do meio-orc).`);
      }
      if (dano > 0 && alvo.raca === "Infernal" && !usos.repreensao && inimigo.pv > 0) {
        usos.repreensao = true;
        const v0 = R.rolar("2d10", false, rng).total;
        const el = MH.danoComElemento(v0, "fogo", inimigo, null);
        inimigo.pv = Math.max(0, inimigo.pv - el.dano);
        linhas.push(`Repreensão infernal: chamas envolvem ${inimigo.nome}, ${el.dano} de fogo${el.selo === "imune" ? " (imune)" : el.selo === "resistiu" ? " (resiste)" : el.selo === "fraqueza" ? " (fraqueza)" : ""}${inimigo.pv <= 0 ? " — e cai" : ""}.`);
      }
      if (dano > 0 && alvo.pv > 0 && MH.removerStatus(alvo, ["adormecido"]).length) linhas.push(`${alvo.nome} acorda com o golpe.`);
      // conjurador ou chefe: um golpe que acerta pode deixar uma condição (o herói faz salvaguarda)
      if (dano > 0 && alvo.pv > 0 && inimigo.pv > 0 && (ehConjuradorInimigo(inimigo) || chefe(inimigo))) {
        const chance = ehConjuradorInimigo(inimigo) ? 0.3 : 0.25;
        if (rng() < chance) {
          const podeAtordoar = chefe(inimigo) && !(Number(usos.atordoadoEm) > 0 && (c.rodada || 1) - usos.atordoadoEm < 3);
          const opcoes = [["lento", 2, "sab"], ["preso", 1, "for"], ...(podeAtordoar ? [["atordoado", 1, "con"]] : [])];
          const [status, turnos, atr] = opcoes[Math.floor(rng() * opcoes.length) % opcoes.length];
          const cd = 10 + Math.floor((Number(inimigo.ataque) || 4) / 2);
          const s = salvaHeroi(alvo, atr, cd, rng);
          if (s.passou) linhas.push(`${alvo.nome} resiste ao efeito de ${inimigo.nome} (${s.texto}).`);
          else {
            const l = MH.aplicarStatus(alvo, status, turnos);
            if (l) { linhas.push(`${inimigo.nome} prende o golpe com magia (${s.texto}): ${l}`); if (status === "atordoado") usos.atordoadoEm = c.rodada || 1; }
          }
        }
      }
      return linhas;
    },
  };
}

/** Depois do turno: some a Muralha de Pedra cuja hora passou. Devolve as linhas do diário. */
function depoisDoTurno(c) {
  if (!c?.mapa || !Array.isArray(c.mapa.terreno)) return [];
  const antes = c.mapa.terreno.length;
  const caiu = c.mapa.terreno.filter((t) => Number(t.ate) > 0 && (c.rodada || 1) >= t.ate);
  if (!caiu.length) return [];
  c.mapa.terreno = c.mapa.terreno.filter((t) => !caiu.includes(t));
  return antes !== c.mapa.terreno.length ? [`${caiu[0].nome || "A muralha"} desmorona.`] : [];
}

// ── Magias e técnicas de efeito ──
// O mapa do combate como a conta de área (area.js) pede
const comPosicao = (c, inimigos) => inimigos.map((i) => ({ id: i.id, pos: c.posicoes?.[i.id] }));
const fnsDoMapa = (c) => ({ dentro: (x, y) => MP.dentro(c.mapa, x, y), distancia: MP.distancia, visao: (a, b) => MP.linhaDeVisao(c.mapa, a, b), alcanceMax: MP.ALCANCE_DISTANCIA });

/**
 * O efeito de uma magia de utilidade ou técnica de efeito (`def`: do catálogo, com `util`), em duas partes:
 * confere tudo antes (alvo, alcance, uso por combate) e só muda o jogo em `aplicar()`, depois que o servidor
 * gastou a mana. `deps`: { alvoDeCura(ctx, f, alvoPedido, alcance) => { alvo } | { erro }, deslocamentoDe(c, f), centro }.
 * `deps.centro` ({x, y}): a casa escolhida no mapa para a magia que mira uma área (Sono, 0.2.30).
 * Devolve { erro } ou { alvo, aplicar() => { linhas, mudadas: [fichas], combate: bool, cura? } }.
 * Fora de combate, o que pede inimigo fica só na narração (como antes).
 */
function planejarUtilidade(ctx, f, def, alvoPedido, deps = {}) {
  const u = def?.util;
  if (!u) return { alvo: f, aplicar: () => ({ linhas: [], mudadas: [], combate: false }) };
  const c = ctx.mesa.combate || null;
  const fichas = Object.values(ctx.fichas || {});
  const vivos = (c?.inimigos || []).filter((i) => i.pv > 0);
  const pos = (id) => (c?.mapa ? c.posicoes?.[id] : null);
  const dist = (a, b) => (pos(a) && pos(b) ? MP.distancia(pos(a), pos(b)) : 0);
  const nada = { alvo: f, aplicar: () => ({ linhas: [], mudadas: [], combate: false, semEfeito: true }) };
  const cd = cdDe(f);
  const el = u.elemento === "raio" && PG.efeitos(f).danoElemento?.fogo ? "fogo" : u.elemento || "";   // Alquimista: infusão de fogo

  // ── alvo ──
  let inimigo = null, aliado = f, naZona = null, ponto = null;
  if (u.especial === "sono" && c?.mapa && deps.centro && pos(f.uid)) {
    const plano = AR.planejarArea({ forma: "explosao", tamanho: u.raio || 2 }, "distancia", pos(f.uid), deps.centro, null, comPosicao(c, vivos), fnsDoMapa(c));
    if (plano.erro) return { erro: plano.erro };
    ponto = plano.ponto;
    naZona = plano.ids;
    inimigo = vivos.find((i) => i.id === plano.ids[0]);
  } else if (u.alvo === "inimigo") {
    if (!c) return nada;
    inimigo = alvoPedido ? vivos.find((i) => i.id === alvoPedido || R.chave(i.nome) === R.chave(alvoPedido)) : null;
    if (alvoPedido && !inimigo && fichas.some((x) => x.uid === alvoPedido || R.chave(x.nome) === R.chave(alvoPedido))) return { erro: "Essa magia é para um inimigo." };
    inimigo ||= [...vivos].sort((a, b) => dist(f.uid, a.id) - dist(f.uid, b.id))[0];
    if (!inimigo) return { erro: "Não há inimigos de pé." };
    if (c.mapa && pos(f.uid) && pos(inimigo.id)) {
      if (dist(f.uid, inimigo.id) > MP.ALCANCE_DISTANCIA) return { erro: `Fora de alcance: ${inimigo.nome} está a ${MP.casas(dist(f.uid, inimigo.id))} (alcance de ${MP.ALCANCE_DISTANCIA} casas).` };
      if (!MP.linhaDeVisao(c.mapa, pos(f.uid), pos(inimigo.id))) return { erro: `Sem linha de visão até ${inimigo.nome}.` };
    }
  } else if (u.alvo === "aliado") {
    const a = deps.alvoDeCura ? deps.alvoDeCura(ctx, f, alvoPedido, def.alcance === "distancia" ? "distancia" : "corpo") : { alvo: f };
    if (a.erro) return { erro: a.erro };
    aliado = a.alvo || f;
  }
  if (u.umaVez && c && usosNoCombate(c, f.uid)[R.chave(def.nome)]) return { erro: `${def.nome}: só uma vez por combate.` };

  const aplicar = () => {
    const linhas = [];
    const mudadas = new Set();
    let combate = false, cura;
    const por = (alvo, status, turnos, elemento = "") => {
      const l = MH.aplicarStatus(alvo, status, turnos, elemento);
      if (l) { linhas.push(l); if (alvo.uid) mudadas.add(alvo); else combate = true; }
      return l;
    };
    if (u.umaVez && c) { usosNoCombate(c, f.uid)[R.chave(def.nome)] = true; combate = true; }
    switch (u.especial || "") {
      case "": {
        if (u.alvo === "inimigo") {
          if (u.salva) {
            const s = salvaInimigo(inimigo, cd);
            if (s.passou) { linhas.push(`${inimigo.nome} resiste (${s.texto}).`); break; }
            linhas.push(`${inimigo.nome} falha (${s.texto}).`);
          }
          por(inimigo, u.status, u.turnos);
        } else if (u.alvo === "aliados" || u.alvo === "aliados-perto") {
          const perto = fichas.filter((x) => x.pv > 0 && (u.alvo === "aliados" || x.uid === f.uid || !c?.mapa || dist(f.uid, x.uid) <= (u.raio || 2)));
          // Bênção: quem conjura e os mais feridos primeiro, até `max`
          const escolhidos = [f, ...perto.filter((x) => x.uid !== f.uid).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax)].filter((x) => x.pv > 0).slice(0, u.max || 10);
          for (const x of escolhidos) por(x, u.status, u.turnos, el);
        } else {
          por(u.alvo === "si" ? f : aliado, u.status, u.turnos, el);
        }
        // movimento novo já neste turno
        if (u.status === "veloz" && c?.mapa && deps.deslocamentoDe && R.naVez(c, f.uid)) { deps.deslocamentoDe(c, f).total += 2; combate = true; }
        break;
      }
      case "empurrar": {
        if (c?.mapa && pos(f.uid) && pos(inimigo.id)) {
          const n = empurrar(c, f.uid, inimigo.id, u.casas || 2);
          linhas.push(n ? `${inimigo.nome} é empurrado ${MP.casas(n)} para longe.` : `${inimigo.nome} não sai do lugar: não há espaço atrás.`);
          if (n) combate = true;
        } else por(inimigo, "marcado", 1);
        break;
      }
      case "sono": {
        let reserva = R.rolar(u.dados || "5d8").total;
        // com mapa, a mesma conta da prévia: a névoa não passa de um muro
        naZona ||= c.mapa && pos(inimigo.id) ? AR.atingidos({ forma: "explosao", tamanho: u.raio || 2 }, pos(inimigo.id), pos(inimigo.id), null, comPosicao(c, vivos), fnsDoMapa(c)) : null;
        const perto = vivos.filter((i) => i === inimigo || !c.mapa || naZona?.includes(i.id));
        const ordem = perto.sort((a, b) => a.pv - b.pv);
        const dormem = [];
        for (const i of ordem) {
          if (i.pv > reserva) break;
          reserva -= i.pv;
          if (MH.aplicarStatus(i, "adormecido", chefe(i) ? 1 : 3)) dormem.push(i.nome);
        }
        if (dormem.length) { linhas.push(`${lista(dormem)} ${dormem.length > 1 ? "caem" : "cai"} no sono.`); combate = true; }
        else linhas.push(`${inimigo.nome} resiste ao sono: tem vida demais.`);
        break;
      }
      case "contramagica": {
        const s = salvaInimigo(inimigo, cd);
        if (s.passou) { linhas.push(`${inimigo.nome} resiste (${s.texto}).`); break; }
        const tirou = MH.removerStatus(inimigo, MH.STATUS_BONS);
        linhas.push(`${inimigo.nome} falha (${s.texto})${tirou.length ? ` e perde: ${lista(tirou)}` : ""}.`);
        por(inimigo, "atordoado", 1);
        combate = true;
        break;
      }
      case "muralha": {
        if (c?.mapa && pos(f.uid) && pos(inimigo.id)) {
          const pa = pos(f.uid), pb = pos(inimigo.id);
          const dx = Math.sign(pb.x - pa.x), dy = Math.sign(pb.y - pa.y);
          const meio = { x: pa.x + dx * Math.max(1, Math.floor(MP.distancia(pa, pb) / 2)), y: pa.y + dy * Math.max(1, Math.floor(MP.distancia(pa, pb) / 2)) };
          const px = -dy, py = dx;
          const ocupadas = new Set(Object.values(c.posicoes || {}).map((p) => `${p.x},${p.y}`));
          const casasLivres = [];
          for (const k of [0, -1, 1, -2, 2]) {
            const x = meio.x + px * k, y = meio.y + py * k;
            if (casasLivres.length >= (u.casas || 5)) break;
            if (MP.passavel(c.mapa, x, y) && !ocupadas.has(`${x},${y}`)) casasLivres.push({ x, y });
          }
          if (casasLivres.length) {
            c.mapa.terreno = Array.isArray(c.mapa.terreno) ? c.mapa.terreno : [];
            for (const k of casasLivres) c.mapa.terreno.push({ tipo: "obstaculo", x: k.x, y: k.y, l: 1, a: 1, nome: def.nome, ate: (c.rodada || 1) + (u.turnos || 3) });
            linhas.push(`Uma parede de pedra sobe entre ${f.nome} e ${inimigo.nome}: ${casasLivres.map((k) => MP.rotulo(k)).join(", ")} (por ${u.turnos || 3} rodadas).`);
            combate = true;
            break;
          }
        }
        for (const x of fichas.filter((y) => y.pv > 0)) por(x, "protegido", 2);
        break;
      }
      case "restauracao": {
        const tirou = MH.removerStatus(aliado, ["envenenado", "em_chamas", "atordoado", "lento", "preso", "adormecido"]);
        const v = Math.min(aliado.pvMax - aliado.pv, R.rolar(u.cura || "1d4").total + PG.efeitos(f).cura);
        if (v > 0) { aliado.pv += v; cura = v; }
        linhas.push(`${aliado.nome}${tirou.length ? ` se livra de: ${lista(tirou)}` : " não tinha nada a tirar"}${v > 0 ? ` e recupera ${v} PV` : ""}.`);
        mudadas.add(aliado);
        break;
      }
      case "deslocamento": {
        if (c?.mapa && deps.deslocamentoDe) { deps.deslocamentoDe(c, f).total += u.casas || 3; combate = true; linhas.push(`${f.nome} ganha ${MP.casas(u.casas || 3)} de movimento neste turno.`); }
        else por(f, "oculto", 1);
        break;
      }
      case "curar-se": {
        const v = Math.min(f.pvMax - f.pv, R.rolar(u.dados || "2d8").total + R.mod(f.atributos?.[u.atributo || "sab"]) + PG.efeitos(f).cura);
        f.pv += Math.max(0, v);
        cura = Math.max(0, v);
        linhas.push(`${f.nome} recupera ${cura} PV.`);
        mudadas.add(f);
        break;
      }
      default: break;
    }
    return { linhas, mudadas: [...mudadas], combate, ...(cura != null ? { cura } : {}) };
  };
  return { alvo: inimigo || aliado, ...(ponto ? { ponto } : {}), aplicar };
}

// ── Ações de raça ──
/**
 * Confere e faz a ação de raça `tipo` ("agressivo" | "sopro" | "ilusao") no combate `c`.
 * Devolve { erro } ou { bonus, linhas, rolagem?: dados para o diário, mudadas }.
 * `deps`: { deslocamentoDe(c, f), centro? }: `centro` ({x, y}) é a casa que dá a direção do sopro (0.2.30; sem ela,
 * vale a casa do alvo). O servidor confere a vez, a ação e grava.
 */
function acaoRacial(ctx, f, tipo, alvoPedido, deps = {}, rng = Math.random) {
  const c = ctx.mesa.combate;
  const def = ACOES_RACIAIS[f.raca];
  if (!def || def.id !== tipo) return { erro: "Sua raça não tem essa ação." };
  if (!c) return { erro: "Só no combate." };
  const usos = usosNoCombate(c, f.uid);
  if (def.porCombate && usos[tipo]) return { erro: `${def.nome}: só uma vez por combate.` };
  const vivos = (c.inimigos || []).filter((i) => i.pv > 0);
  const pos = (id) => (c.mapa ? c.posicoes?.[id] : null);
  const escolherAlvo = () => {
    const pedido = alvoPedido ? vivos.find((i) => i.id === alvoPedido || R.chave(i.nome) === R.chave(alvoPedido)) : null;
    if (pedido) return pedido;
    const eu = pos(f.uid);
    return [...vivos].sort((a, b) => (eu && pos(a.id) && pos(b.id) ? MP.distancia(eu, pos(a.id)) - MP.distancia(eu, pos(b.id)) : a.pv - b.pv))[0] || null;
  };
  if (tipo === "agressivo") {
    if (c.mapa && deps.deslocamentoDe) { deps.deslocamentoDe(c, f).total += 3; return { bonus: true, linhas: [`${f.nome} avança com fúria: +3 casas neste turno.`], mudadas: [] }; }
    MH.aplicarStatus(f, "focado", 1);
    return { bonus: true, linhas: [`${f.nome} parte para cima com fúria (+2 para acertar neste turno).`], mudadas: [f] };
  }
  // sopro com a direção escolhida no mapa: quem o cone pega, do mais perto ao mais longe
  let ids = null;
  if (tipo === "sopro" && deps.centro && c.mapa && pos(f.uid)) {
    const plano = AR.planejarArea(AREA_SOPRO, "corpo", pos(f.uid), deps.centro, null, comPosicao(c, vivos), fnsDoMapa(c));
    if (plano.erro) return { erro: plano.erro };
    ids = plano.ids;
  }
  const alvo = ids ? vivos.find((i) => i.id === ids[0]) : escolherAlvo();
  if (!alvo) return { erro: "Não há inimigos de pé." };
  if (tipo === "ilusao") {
    if (c.mapa && pos(f.uid) && pos(alvo.id) && MP.distancia(pos(f.uid), pos(alvo.id)) > MP.ALCANCE_DISTANCIA) return { erro: `${alvo.nome} está longe demais.` };
    usos.ilusao = true;
    const l = MH.aplicarStatus(alvo, "iludido", 2);
    return { bonus: true, linhas: [`${f.nome} cria uma ilusão que confunde ${alvo.nome}.`, ...(l ? [l] : [])], mudadas: [] };
  }
  // sopro: cone de 3 casas na direção do alvo (sem mapa: só o alvo); salvaguarda de Destreza leva metade
  if (!ids && c.mapa && pos(f.uid) && pos(alvo.id) && MP.distancia(pos(f.uid), pos(alvo.id)) > AREA_SOPRO.tamanho) return { erro: `${alvo.nome} está fora do sopro (cone de 3 casas).` };
  const elemento = R.LINHAGENS.includes(f.linhagem) ? f.linhagem : "fogo";
  const cd = 8 + (Number(f.proficiencia) || 2) + R.mod(f.atributos?.con);
  const comMapa = c.mapa && pos(f.uid) && pos(alvo.id);
  ids ||= comMapa ? [alvo.id, ...AR.atingidos(AREA_SOPRO, pos(f.uid), pos(alvo.id), alvo.id, comPosicao(c, vivos), fnsDoMapa(c))] : [alvo.id];
  const zona = comMapa ? AR.casasDaArea(AREA_SOPRO, pos(f.uid), deps.centro || pos(alvo.id), fnsDoMapa(c), c.mapa.colunas, c.mapa.linhas) : [];
  const rolado = R.rolar(dadosDoSopro(f.nivel || 1), false, rng);
  usos.sopro = true;
  const partes = [];
  const area = [];
  for (const id of ids) {
    const i = vivos.find((x) => x.id === id);
    if (!i) continue;
    const s = salvaInimigo(i, cd, rng);
    const base = s.passou ? Math.floor(rolado.total / 2) : rolado.total;
    const r = MH.danoComElemento(base, elemento, i, MH.normalizarMundo(ctx.mesa.mundo));
    i.pv = Math.max(0, i.pv - r.dano);
    if (r.dano > 0) MH.removerStatus(i, ["adormecido"]);
    partes.push(`${i.nome} ${r.dano}${s.passou ? " (metade)" : ""}${r.selo === "imune" ? " (imune)" : r.selo === "fraqueza" ? " (fraqueza)" : r.selo === "resistiu" ? " (resiste)" : ""}${i.pv <= 0 ? ", cai" : ""}`);
    area.push({ id: i.id, nome: i.nome, dano: r.dano, metade: s.passou });
  }
  return {
    bonus: false, mudadas: [],
    linhas: [],
    rolagem: { texto: `${f.nome} solta o sopro dracônico (${elemento}, CD ${cd}): ${partes.join("; ")}`, ok: true,
      dados: { dano: R.resumoDano(rolado, rolado.total), golpe: { tipo: "magia", elemento, forma: "cone" }, area, ...(zona.length ? { zona: { forma: "cone", casas: zona } } : {}) } },
  };
}

module.exports = {
  TRACOS, ACOES_RACIAIS, dadosDoSopro, cdDe, atributoDaCd, bonusSalvaInimigo, salvaInimigo, bonusSalvaHeroi, salvaHeroi, usosNoCombate, ehDesarmado,
  aoMontarRolagem, opcoesDeRolagem, sorteHalfling, opcoesDeTurno, depoisDoTurno, planejarUtilidade, acaoRacial, empurrar,
  ehConjuradorInimigo, elementoDoInimigo,
};
