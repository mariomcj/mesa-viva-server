/**
 * A hora do dia que a narração conta. O Mestre manda "periodo" em toda resposta, mas às vezes esquece ou repete o antigo:
 * aí vale o que os jogadores leram. É o que faz o mapa 3D ficar escuro quando a história diz que é madrugada.
 *
 * Duas forças: a frase clara ("é madrugada", "o sol nasce") vale mais do que o Mestre mandou no campo; a citação solta
 * ("na noite") só vale quando ele não mandou nada. Fala de personagem, nome próprio e outro dia ("ontem à noite") não contam.
 */
"use strict";
const { chave } = require("./regras");

const PERIODOS = ["manha", "tarde", "noite", "madrugada"], ESCUROS = new Set(["noite", "madrugada"]);
const SINONIMOS = { dia: "manha", morning: "manha", amanhecer: "manha", dawn: "manha", day: "manha", noon: "tarde", "meio-dia": "tarde", afternoon: "tarde", entardecer: "tarde", evening: "noite", anoitecer: "noite", night: "noite", midnight: "madrugada", "meia-noite": "madrugada" };
/** O valor que o Mestre mandou, sem acento nem maiúscula e aceitando sinônimos; "" quando não serve. */
const periodoValido = (v) => { const t = typeof v === "string" ? chave(v).trim() : ""; return PERIODOS.includes(t) ? t : SINONIMOS[t] || ""; };

const CLARAS = {
  madrugada: [
    /\b((e|era|ja e|ainda e|em plena|alta|meio da|fim da|final da|comeco da|frio da|ar da|vento da|silencio da|escuridao da|breu da|horas da|calada da|nesta|esta)( de)? madrugada|(uma|duas|tres|quatro|cinco|[1-5]) (horas )?da (manha|madrugada)|a madrugada (cobre|avanca|chega|esta|segue|envolve|pesa|e |ainda|deixa)|madrugada (fria|escura|adentro|silenciosa|gelada|alta|chuvosa))/g,
    /\b(before dawn|small hours|wee hours|dead of night|past midnight|(one|two|three|four) (o'clock )?in the morning)\b/g],
  noite: [
    /\b(anoitece\w*|luar|((e|ja e|ainda e|era|em plena|calada da|tarde da|alta|meio da|nesta|esta)( de)? noite)|(vento|ar|frio|escuridao|breu|ceu|silencio|sereno|brisa)( \w+)? (da|de) noite|noite (cai\b|caiu|ja caiu|chega\b|chegou|avanca|envolve|cobre|cobriu|fecha|fechou|recebe|fria|escura|fechada|estrelada|gelada|chuvosa|silenciosa|sem lua|adentro|esta (fria|escura|fechada|clara|alta))|sob (a lua|as estrelas|o ceu estrelado)|luz da lua|lua (cheia|minguante|crescente|nova|alta) )/g,
    /\b(nightfall|it is (now )?night|night (falls|has fallen|sky|air|wind)|moonlight|moonlit|starlit|(under|beneath) the (moon|stars))\b/g],
  manha: [
    /\b(amanhece\w*|clareia o dia|dia (clareia|amanhece|nasce)|sol (nasce\w*|nascendo|nasceu|da manha|ja (nasceu|esta alto))|nascer do sol|luz da manha|primeira luz|primeiros raios|a manha (chega|nasce|avanca|esta|e |segue)|manha (seguinte|fria|clara|ensolarada|cinzenta))/g,
    /\b(sunrise|daybreak|dawn breaks|morning (sun|light|comes)|the sun rises|next morning)\b/g],
  tarde: [
    /\b(entardece\w*|(fim|final|meio|comeco|sol|luz|calor) d[ea] tarde|a tarde (cai|avanca|chega|esta)|sol (a pino|do meio-dia|alto|forte)|em pleno dia|luz do (sol|dia)|raios de sol|meio-dia|por do sol)\b/g,
    /\b(midday|high noon|afternoon (sun|light)|broad daylight|daylight|sunlight|sunset)\b/g],
};
const SOLTAS = {
  madrugada: [/\bmadrugada\b/g, /\bmidnight\b/g], noite: [/\b(noite|meia-noite)\b/g, /\bnight\b/g], manha: [/\bmanha\b/g, /\bmorning\b/g], tarde: [/\b(a|de|da|pela|nesta|esta) tarde\b/g, /\bafternoon\b/g],
};
/** Lugar às escuras só diz a hora para quem está ao ar livre: dentro da cripta é sempre escuro. */
const RUA_ESCURA = /\b((esta|e|fica|continua|ainda esta) (muito |bem |tao |completamente |tudo )?escur[oa]( la fora)?|tudo escuro|(ruas?|cidade|vila|praca|estrada|mata|floresta)( \w+)? (escuras?|as escuras|na escuridao|mergulhad[oa]s? (na escuridao|no breu))|escuridao (cobre|toma|engole|envolve) (a|as|o|os) (ruas?|cidade|vila|praca|estrada)|it is dark|dark streets?|darkness (covers|swallows))\b/g;
const ANTES_NAO = /(\b(ontem|anteontem|amanha|boa|cada|toda|todas as|todas|outra|outras|aquela|naquela|como a|como|ate a|ate o|ate|antes d[aeo]|antes que a|depois d[aeo]|desde a|quando a|se a|assim que a|criaturas? da|filh[oa]s? da|senhor(a)? da|guardas? da|good|last|every|until|till|before|after|like|tomorrow|yesterday)( (a|o|de|pela|the|at))? ?)$/;
const DEPOIS_NAO = /^\w* ?(passada|anterior|passou|passa |acabou|acaba|terminou|termina|foi |que vem|de ontem|de amanha|before|ago)\b/;

/** O texto da narração, sem falas entre aspas ou com travessão e sem nomes próprios ("Taverna da Noite"). */
function semFalas(narracao) {
  const t = String(narracao || "").replace(/["“«][^"”»]*["”»]/g, " ").replace(/(^|\n)\s*[—–-][^\n]*/g, " ");
  return chave(t.replace(/(\p{Ll}|,) (Noite|Madrugada|Manhã|Tarde|Lua|Sol|Night|Moon|Dawn|Sun|Morning)(?!\p{L})/gu, "$1 ")).replace(/\s+/g, " ") + " ";
}
/** A última hora citada entre os padrões dados: { p, i } ou null. */
function ultima(t, grupos) {
  let m = null;
  for (const [p, l] of Object.entries(grupos)) for (const re of l) for (const x of t.matchAll(re)) {
    if (ANTES_NAO.test(t.slice(Math.max(0, x.index - 24), x.index)) || DEPOIS_NAO.test(t.slice(x.index + x[0].length))) continue;
    if (!m || x.index >= m.i) m = { p, i: x.index };
  }
  return m;
}
/** { periodo, clara }: a hora que a narração conta; periodo "" quando ela não diz. `foraDeCasa`: o grupo está ao ar livre. */
function periodoNarrado(narracao, { foraDeCasa = false } = {}) {
  const t = semFalas(narracao), a = ultima(t, foraDeCasa ? { ...CLARAS, noite: [...CLARAS.noite, RUA_ESCURA] } : CLARAS);
  if (a) { const m = a.p === "noite" && ultima(t, { madrugada: SOLTAS.madrugada }); return { periodo: m ? "madrugada" : a.p, clara: true }; }
  const b = ultima(t, SOLTAS); return { periodo: b ? b.p : "", clara: false };
}
/** Acerta `r.periodo` pela narração. `atual`: a hora guardada na mesa. */
function acertar(r, { atual = "", foraDeCasa = false } = {}) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return;
  let p = periodoValido(r.periodo); const n = periodoNarrado(r.narracao, { foraDeCasa }), novoDia = r.novo_dia === true || r.novo_dia === "true";
  if (novoDia && !n.periodo && p === atual) p = "";                                     // repetiu a hora de ontem: o dia novo começa de manhã
  if (n.periodo && (!p ? !(novoDia && !n.clara) : n.clara && ESCUROS.has(n.periodo) !== ESCUROS.has(p))) p = !p && atual && ESCUROS.has(atual) === ESCUROS.has(n.periodo) && !n.clara ? atual : n.periodo;
  if (p) r.periodo = p; else delete r.periodo;
}
module.exports = { PERIODOS, ESCUROS, periodoValido, periodoNarrado, acertar };
