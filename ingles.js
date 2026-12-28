/**
 * Inglês para quem joga com o app em inglês (leva 22). Só a EXIBIÇÃO muda: o que o servidor grava continua
 * em português, porque o app e as regras leem esses textos ("Combate!", " ataca ", "N de dano"...).
 *
 *   traduzir(texto)  → o texto em inglês, ou null quando a frase não é uma das conhecidas (diário, erros, avisos);
 *   termo(nome)      → nome de jogo em inglês (magia, técnica, arma, item, peça, raça, classe, perícia...), ou null;
 *   paraIngles(t)    → traduzir ou termo, e o próprio texto quando nenhum conhece;
 *   noIdioma(t, req) → paraIngles se o pedido veio de um aparelho em inglês (X-Idioma: en), senão o texto.
 *
 * Texto escrito pela IA (narração, nomes de inimigos, itens que o Mestre inventou) fica no idioma da mesa:
 * esse se escolhe em Ajustes, e a IA já narra em inglês.
 */
"use strict";

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const ehEn = (idioma) => String(idioma || "").toLowerCase().startsWith("en");
const idiomaDoPedido = (req) => (ehEn(req?.get?.("x-idioma")) ? "en" : "pt");

// ───────────────────────────── Termos (nomes de jogo) ─────────────────────────────

const ATRIBUTOS = { Força: "Strength", Destreza: "Dexterity", Constituição: "Constitution", Inteligência: "Intelligence", Sabedoria: "Wisdom", Carisma: "Charisma" };
const SIGLAS = { FOR: "STR", DES: "DEX", CON: "CON", INT: "INT", SAB: "WIS", CAR: "CHA" };
const PERICIAS = {
  Acrobacia: "Acrobatics", "Adestrar Animais": "Animal Handling", Arcanismo: "Arcana", Atletismo: "Athletics", Atuação: "Performance",
  Enganação: "Deception", Furtividade: "Stealth", História: "History", Intimidação: "Intimidation", Intuição: "Insight",
  Investigação: "Investigation", Medicina: "Medicine", Natureza: "Nature", Percepção: "Perception", Persuasão: "Persuasion",
  Prestidigitação: "Sleight of Hand", Religião: "Religion", Sobrevivência: "Survival",
};
const DESCRICOES_MAGIAS = [
  "A freezing ray that wounds and slows the target.", "An electric discharge at the fingertips.",
  "A spectral hand that picks up, pushes or opens light things at a distance.", "Three darts of energy that seek the target.",
  "A fan of flames bursts from open hands.", "An invisible barrier that deflects blows for an instant.",
  "A drowsy mist that knocks out weak creatures.", "Your steps become light and quick for an hour.",
  "Three beams of fire shot at once.", "Vanish in a silver mist and reappear up to 6 squares away, in a spot you can see. Bonus action.",
  "See in the dark as if it were day.", "A sphere of fire that explodes on the target.", "A bolt that crosses the air with a thunderclap.",
  "Undoes a spell that is being cast.", "Heavy hail crashes down on the target.",
  "Opens a passage to a place you see or know: any free square on the map.", "A blast of cutting cold that freezes everything ahead.",
  "Raises a solid stone wall.", "A light that comes down from above and burns the target.",
  "A quick blessing that helps an ally with the next task.", "A touch that closes cuts and eases pain.",
  "A word of faith that heals an ally at a distance.", "A touch that opens wounds on the enemy.", "Allies feel steadier and more accurate.",
  "A weapon of light that floats and strikes the enemy.", "A short prayer that restores an ally's strength.",
  "Removes a poison, a disease or a paralysis.", "Protective spirits wound whoever comes close.", "Brings back someone who has just fallen.",
  "A spectral guardian strikes the enemy.", "An intense light that closes deep wounds.", "A column of sacred fire comes down from the sky.",
  "A wave of light that restores almost all of an ally's health.",
  // leva 25: Artífice
  "A spark of energy fired from a device.", "Gears spin around an ally and deflect blows.", "Runes light up on an ally's weapon and charge it with energy.",
  "A flask that bursts into fire and sets ablaze whoever doesn't dodge, up to 1 square from the target.",
  "Patches and sparks close wounds (heals 1d8 + Intelligence).", "A net of steel wires that closes over the enemy.",
  "A thick cloud that hides you and whoever is close.", "A blast of energy that crosses the whole line, up to 8 squares.",
  "Plates and runes cover an ally like living armor.", "A projectile that chases the target and explodes on it.",
  "Gears and blades spin around you, wounding and slowing enemies up to 2 squares away.",
];
const DESCRICOES_TECNICAS = [
  "A blow with the full weight of the body.", "Throws a weapon with strength and precision.", "Rushes forward and strikes with the momentum of the run.",
  "A wide spin that hits with redoubled force.", "A blow that breaks shields and bones.", "A flurry of blows from someone who has won a thousand fights.",
  "A single blow that decides the battle.", "A light weapon in the weak spot, when the target is distracted.", "A sure shot from the shadows.",
  "Appears behind the target and strikes where it hurts most.", "Aims calmly and hits the gap in the armor.",
  "A silent blow that drops almost anyone.", "Vanishes into the shadow and reappears with the blade in the target.",
  // leva 25: Monge
  "A quick sequence of punches and kicks.", "Runs as light as the wind.", "A blow to a vital point: the target makes a Constitution save or loses the turn.",
  "Stands on guard and dodges everything.", "A spinning kick that hits the target and every enemy right next to you.",
  "A palm strike that throws the target 3 squares back.", "Breathes deeply and closes their own wounds.", "A palm strike with the strength of a dragon.",
  "A deadly vibration: the target makes a Constitution save or loses the turn.",
];
const ARMAS = {
  Adaga: "Dagger", Azagaia: "Javelin", Bordão: "Quarterstaff", Clava: "Club", "Clava grande": "Greatclub", "Foice curta": "Sickle",
  Lança: "Spear", Maça: "Mace", Machadinha: "Handaxe", "Martelo leve": "Light hammer", "Arco curto": "Shortbow", "Besta leve": "Light crossbow",
  Dardo: "Dart", Funda: "Sling", Alabarda: "Halberd", Chicote: "Whip", Cimitarra: "Scimitar", "Espada curta": "Shortsword",
  "Espada grande": "Greatsword", "Espada longa": "Longsword", Glaive: "Glaive", "Maça estrela": "Morningstar", "Machado de batalha": "Battleaxe",
  "Machado grande": "Greataxe", Malho: "Maul", Mangual: "Flail", "Martelo de guerra": "Warhammer", "Picareta de guerra": "War pick",
  Pique: "Pike", Rapieira: "Rapier", Tridente: "Trident", "Arco longo": "Longbow", "Besta de mão": "Hand crossbow", "Besta pesada": "Heavy crossbow",
  // ataques padrão das classes e apelidos comuns
  Cajado: "Staff", Martelo: "Hammer", "Golpe de escudo": "Shield bash", "Centelha Arcana": "Arcane Spark", "Luz Sagrada": "Sacred Light",
  "Golpe desarmado": "Unarmed strike", Manoplas: "Gauntlets", Shuriken: "Shuriken", Pistola: "Pistol", Mosquete: "Musket", Espada: "Sword", Machado: "Axe", Arco: "Bow", Besta: "Crossbow", Faca: "Knife", Punhal: "Dagger",
};
const ITENS = {
  "Ataduras limpas": "Clean bandages", "Poção de cura": "Healing potion", "Poção de cura maior": "Greater healing potion",
  "Poção de cura superior": "Superior healing potion", "Elixir da vida": "Elixir of life", "Lágrima da fênix": "Phoenix tear",
  "Chá revigorante": "Invigorating tea", "Tônico de mana": "Mana tonic", "Essência arcana": "Arcane essence", "Néctar estelar": "Star nectar",
  "Coração de cristal": "Crystal heart", "Bugiganga curiosa": "Curious trinket", "Anel de prata gravado": "Engraved silver ring",
  "Estatueta de jade": "Jade statuette", "Gema do tamanho de um ovo": "Egg-sized gem", "Coroa de um rei esquecido": "Crown of a forgotten king",
  "Um frasco que fecha ferimentos.": "A flask that closes wounds.", "Líquido rubro e espesso; fecha cortes fundos.": "Thick ruby liquid; closes deep cuts.",
  "Brilha de leve no escuro; devolve o fôlego.": "Glows faintly in the dark; gives you your breath back.",
  "Um gole e a dor vira lembrança.": "One sip and the pain becomes a memory.",
  "Uma gota dourada que levanta quem estava por um fio.": "A golden drop that raises someone hanging by a thread.",
  "Amargo e quente; clareia a cabeça.": "Bitter and hot; clears the head.", "Azul e frio; devolve a energia de conjurar.": "Blue and cold; restores the energy to cast.",
  "Um frasco que zumbe baixinho.": "A flask that hums softly.", "Tem gosto de céu limpo.": "Tastes like a clear sky.",
  "Um cristal que se desfaz na mão e enche o peito de força.": "A crystal that crumbles in your hand and fills your chest with strength.",
  "Não serve para nada, mas alguém paga por isso.": "Good for nothing, but someone will pay for it.",
  "Trabalho fino de um ourives esquecido.": "Fine work by a forgotten goldsmith.", "Pequena, pesada e muito antiga.": "Small, heavy and very old.",
  "Corta a luz em sete cores.": "Splits light into seven colors.",
  "Ninguém lembra o nome do rei; todos reconhecem o ouro.": "No one remembers the king's name; everyone recognizes the gold.",
  "Estancam o sangue na hora.": "Stop the bleeding right away.",
};
const OUTROS = {
  // raridade
  comum: "common", incomum: "uncommon", raro: "rare", epico: "epic", épico: "epic", lendario: "legendary", lendário: "legendary",
  // elementos e condições
  fogo: "fire", gelo: "ice", raio: "lightning", veneno: "poison", luz: "radiant", sombra: "shadow",
  envenenado: "poisoned", "em chamas": "on fire", atordoado: "stunned", protegido: "protected", regenerando: "regenerating",
  // leva 25: condições das magias e técnicas de efeito, linhagens, joias da forja
  abençoado: "blessed", orientado: "guided", "com escudo arcano": "shielded", adormecido: "asleep", veloz: "hasted", lento: "slowed",
  preso: "restrained", oculto: "hidden", "com a arma infundida": "with an infused weapon", marcado: "marked", focado: "focused",
  iludido: "deceived", blindado: "armored", esquivando: "dodging",
  Rubi: "Ruby", Safira: "Sapphire", Topázio: "Topaz", Esmeralda: "Emerald", Diamante: "Diamond", Ônix: "Onyx",
  Agressivo: "Aggressive", "Sopro dracônico": "Draconic breath", "Truque de ilusão": "Illusion trick",
  // reputação
  aliados: "allies", "bem-vistos": "well regarded", neutros: "neutral", malvistos: "distrusted", inimigos: "enemies",
  // espaços de equipamento
  cabeça: "head", peito: "chest", mãos: "hands", pernas: "legs", pés: "feet", amuleto: "amulet", companheiro: "companion",
  // mapa
  Obstáculo: "Obstacle", Cobertura: "Cover", "Terreno difícil": "Difficult terrain", Água: "Water", Abismo: "Chasm",
  "Campo de batalha": "Battlefield", "Pilar de pedra": "Stone pillar", "Campo aberto com alguns obstáculos": "Open field with a few obstacles",
  // minijogos
  "a fechadura": "the lock", "o enigma das runas": "the rune riddle", "o detalhe escondido": "the hidden detail", "os selos arcanos": "the arcane seals", "a escalada": "the climb", "a ronda do guarda": "the guard's patrol", "com perfeição": "perfectly", bem: "well", "por pouco": "barely", mal: "poorly",
  // história e salvamento
  "O Começo": "The Beginning", "O Meio": "The Middle", "O Fim": "The End", "Ponto de salvamento": "Save point",
  // raças, classes, sexo, mana
  Masculino: "Male", Feminino: "Female", Outro: "Other", Mana: "Mana", mana: "mana",
  Taverna: "Tavern", Aventura: "Adventure", Campanha: "Campaign",
  ponto: "point", pontos: "points", "técnicas": "techniques", magias: "spells", alvo: "target", Alguém: "Someone",
};

/** Dicionário chave(pt) → inglês, montado na primeira consulta (os módulos de dados carregam sem ciclos). */
let DIC = null;
function dicionario() {
  if (DIC) return DIC;
  DIC = new Map();
  const por = (pt, en) => { if (pt && en && !DIC.has(chave(pt))) DIC.set(chave(pt), en); };
  const C = require("./catalogo");
  const { NOMES } = require("./nomes-temas");
  const { montarEn, MECANICO } = require("./nomes-temas-en");
  const EQ = require("./equipamentos");
  const PG = require("./progressao");
  for (const [pt, en] of Object.entries({ ...ATRIBUTOS, ...PERICIAS, ...ARMAS, ...ITENS, ...OUTROS, ...MECANICO })) por(pt, en);
  for (const c of require("./conquistas").LISTA) por(c.nome, c.nomeEn);          // nomes das conquistas (leva 26)
  const classico = montarEn("classico", NOMES.classico);
  C.MAGIAS.forEach((m, i) => { por(m.nome, classico.magias[m.nome]); por(m.descricao, DESCRICOES_MAGIAS[i]); });
  C.TECNICAS.forEach((t, i) => { por(t.nome, classico.tecnicas[t.nome]); por(t.descricao, DESCRICOES_TECNICAS[i]); });
  for (const p of EQ.PECAS) por(p.base, p.en);
  { const FJ = require("./forja"); for (const t of Object.keys(FJ.JOIAS)) for (const q of FJ.QUALIDADES) { const j = FJ.joiaDoCodigo(`${t}:${q.id}`); por(j.nome, j.nomeEn); } }
  for (const t of Object.values(PG.TALENTOS)) { por(t.nome, t.nomeEn); por(t.descricao, t.descricaoEn); }
  for (const lista of Object.values(PG.SUBCLASSES)) for (const s of Object.values(lista)) { por(s.nome, s.nomeEn); por(s.descricao, s.descricaoEn); }
  // nomes de cada tema (o clássico por último: os mecânicos já entraram acima)
  for (const [id, pt] of Object.entries(NOMES)) {
    const en = montarEn(id, pt);
    if (!en) continue;
    for (const cat of ["racas", "classes"]) for (const [mec, v] of Object.entries(pt[cat])) { por(v.nome, en[cat][mec].nome); por(v.descricao, en[cat][mec].descricao); }
    for (const cat of ["magias", "tecnicas"]) for (const [mec, v] of Object.entries(pt[cat])) por(v, en[cat][mec]);
    por(pt.atributoMagia, en.atributoMagia);
  }
  return DIC;
}

const EPITETO = { "da Vigília": "of the Vigil", "do Bastião": "of the Bastion", "dos Reis": "of Kings" };
const CATEGORIA = {
  "na defesa (CA)": "to defense (AC)", "no acerto": "to hit", "no acerto de magia": "to spell attacks", "nas salvaguardas": "to saving throws",
  "na iniciativa": "to initiative", "nos testes de perícia": "to skill checks",
};
/** Mantém minúscula a palavra que veio minúscula ("bateria" → "battery"). */
const comCaixa = (orig, en) => (orig && orig === orig.toLowerCase() && orig !== orig.toUpperCase() ? en.toLowerCase() : en);

/** "+2 no acerto e no dano · +1d6 de fogo · crítico com 19 ou 20" em inglês (texto de arma especial). */
function especialEn(s) {
  const partes = String(s).split(" · ").map((p) => {
    let m;
    if ((m = p.match(/^\+(\d+) no acerto e no dano$/))) return `+${m[1]} to hit and damage`;
    if ((m = p.match(/^\+(\S+) de (\S+)$/))) return `+${m[1]} ${termo(m[2]) || m[2]} damage`;
    if (p === "crítico com 19 ou 20") return "critical on 19 or 20";
    return null;
  });
  return partes.every(Boolean) ? partes.join(" · ") : null;
}
/** "+1 na iniciativa e +1 na defesa (CA)" em inglês (texto de peça). */
function pecaEn(s) {
  if (s === "sem bônus") return "no bonus";
  const partes = String(s).split(" e +").map((p, i) => {
    const m = (i ? `+${p}` : p).match(/^\+(\d+) (.+)$/);
    return m && CATEGORIA[m[2]] ? `+${m[1]} ${CATEGORIA[m[2]]}` : null;
  });
  return partes.every(Boolean) ? partes.join(" and ") : null;
}

/** Nome de jogo em inglês, ou null se não for um nome conhecido. */
function termo(nome) {
  if (typeof nome !== "string") return null;
  const s = nome.trim();
  if (!s) return null;
  const exato = dicionario().get(chave(s));
  if (exato) return comCaixa(s, exato);
  let m;
  // arma do saque: "Espada longa de fogo +2", "Adaga +1"
  if ((m = s.match(/^(.+) de (fogo|gelo|raio|veneno|luz|sombra)(?: \+(\d+))?$/))) { const b = termo(m[1]); if (b) return `${b} of ${OUTROS[m[2]]}${m[3] ? ` +${m[3]}` : ""}`; }
  // peça: "Botas de couro da Vigília +1"
  if ((m = s.match(/^(.+) (da Vigília|do Bastião|dos Reis)(?: \+(\d+))?$/))) { const b = termo(m[1]); if (b) return `${b} ${EPITETO[m[2]]}${m[3] ? ` +${m[3]}` : ""}`; }
  if ((m = s.match(/^(.+) \+(\d+)$/))) { const b = termo(m[1]); if (b) return `${b} +${m[2]}`; }
  if ((m = s.match(/^(.+) \(×(\d+)\)$/))) { const b = termo(m[1]); if (b) return `${b} (×${m[2]})`; }
  if ((m = s.match(/^(.+) \(chance (\d+)%\)$/))) { const b = termo(m[1]); if (b) return `${b} (chance ${m[2]}%)`; }
  if ((m = s.match(/^(.+) vs (.+)$/))) { const b = termo(m[1]); if (b) return `${b} vs ${m[2]}`; }
  if ((m = s.match(/^Salvaguarda de (.+)$/))) { const b = termo(m[1]); if (b) return `${b} saving throw`; }
  if ((m = s.match(/^(\d+) de ouro$/))) return `${m[1]} gold`;
  if ((m = s.match(/^(\d+) casas?$/))) return `${m[1]} ${m[1] === "1" ? "square" : "squares"}`;
  if ((m = s.match(/^(\d+) de (.+)$/))) { const b = termo(m[2]); if (b) return `${m[1]} ${b}`; }
  if ((m = s.match(/^cura (\S+)$/))) return `heals ${m[1]}`;
  if ((m = s.match(/^mana (\d+)$/))) return `mana ${m[1]}`;
  // descrição da arma do saque e da loja
  if ((m = s.match(/^(.+?) \(([^,]+), (marcial|simples), (à distância|corpo a corpo)\)(?:: (.+?))?\.( Sua classe não usa: venda ou dê a alguém do grupo\.)?$/))) {
    const b = termo(m[1]), e = m[5] ? especialEn(m[5]) : "";
    if (b && e !== null) return `${b} (${m[2]}, ${m[3] === "marcial" ? "martial" : "simple"}, ${m[4] === "corpo a corpo" ? "melee" : "ranged"})${e ? `: ${e}` : ""}.`
      + (m[6] ? " Your class doesn't use it: sell it or give it to someone in the party." : "");
  }
  // descrição da peça: "Botas de couro (pés): +1 na iniciativa."
  if ((m = s.match(/^(.+?) \(([^)]+)\): (.+?)\.( Sua classe não veste: venda ou dê a alguém do grupo\.)?$/))) {
    const b = termo(m[1]), e = termo(m[2]), t = pecaEn(m[3]);
    if (b && e && t) return `${b} (${e}): ${t}.` + (m[4] ? " Your class doesn't wear it: sell it or give it to someone in the party." : "");
  }
  if ((m = s.match(/^(\+\d+ no acerto e no dano|\+\S+ de \S+|crítico com 19 ou 20)( · .+)?$/))) return especialEn(s);
  return pecaEn(s);
}
const termoOu = (s) => termo(s) || s;

// ───────────────────────────── Frases (diário, erros, avisos) ─────────────────────────────
//
// Cada linha: [português, inglês]. Marcadores: {a} {b} {c} {d} = nome ou texto livre (fica como veio);
// {n} {m} {k} {j} = número; {t} {u} {v} = nome de jogo (vira termo); {x} {y} = trecho (traduzido por partes).
// Sem marcador, é a frase exata.

const FRASES = [
  // ── Diário: sessão, atos, fim ──
  ["A sessão começou.", "The session has begun."],
  ["Ato {n} — {t}", "Act {n} — {t}"],
  ["Fim da aventura: {a}", "End of the adventure: {a}"],
  ["{a} subiu para o nível {n}!", "{a} reached level {n}!"],
  ["Combate! Iniciativa: {a}", "Combat! Initiative: {a}"],
  ["Combate encerrado. Vitória do grupo!", "Combat is over. The party wins!"],
  ["O grupo caiu. Vocês despertam mais tarde, feridos, com 1 PV cada.", "The party fell. You wake up later, wounded, with 1 HP each."],
  ["Combate retomado.", "Combat resumed."],
  ["Combate pausado.", "Combat paused."],
  ["Combate pausado. Retome para agir.", "Combat is paused. Resume it to act."],
  ["O combate segue.", "The combat goes on."],
  ["{a} não pode agir agora — o combate segue.", "{a} can't act now — the combat goes on."],
  ["Vez de {a}.", "{a}'s turn."],
  ["Reforços: {a} entram no combate.", "Reinforcements: {a} join the combat."],
  ["Reforços: {a} entra no combate.", "Reinforcements: {a} joins the combat."],
  ["Dia {n} começa: vida e {t} recuperadas.", "Day {n} begins: health and {t} restored."],
  ["O Mestre não conseguiu narrar este resultado, mas ele vale.", "The Game Master couldn't narrate this result, but it still counts."],
  ["O Mestre não conseguiu narrar isto, mas vale.", "The Game Master couldn't narrate this, but it still counts."],
  ["Epílogo: o Mestre conta o destino de cada um.", "Epilogue: the Game Master tells everyone's fate."],
  ["Marco da história: +{n} XP para cada personagem.", "Story milestone: +{n} XP for each character."],
  // ── Diário: ações de combate ──
  ["Ataca {a} com {t}.", "Attacks {a} with {t}."],
  ["Conjura {t} em {a}.", "Casts {t} on {a}."],
  ["Conjura {t}.", "Casts {t}."],
  ["Usa {t} em {a}.", "Uses {t} on {a}."],
  ["Usa {t}.", "Uses {t}."],
  ["{a} encerra o turno.", "{a} ends the turn."],
  ["{a} ataca {b}: {k}{x}", "{a} attacks {b}: {k}{x}"],
  // ── leva 26: ataque de oportunidade, conquistas, descanso pela votação ──
  ["Ataque de oportunidade! {a} golpeia {b}, que se afasta ({t}): {k}{x}", "Opportunity attack! {a} strikes {b}, who moves away ({t}): {k}{x}"],
  ["Ataque de oportunidade! {a} golpeia {b}, que se afasta: {k}{x}", "Opportunity attack! {a} strikes {b}, who moves away: {k}{x}"],
  ["Conquista de {a}: {t}.", "{a} unlocked an achievement: {t}."],
  // ── presente de Natal (2026-12-24) ──
  ["Presente de Natal para {a}: {n} de ouro e {t}!", "Christmas gift for {a}: {n} gold and {t}!"],
  ["Presente de Natal para {a}: {n} de ouro!", "Christmas gift for {a}: {n} gold!"],
  ["O grupo descansa até o amanhecer.", "The party rests until dawn."],
  ["O grupo decide seguir sem descansar.", "The party decides to keep going without resting."],
  ["O descanso é para durante a aventura.", "Resting is for during the adventure."],
  ["Vocês acabaram de acordar: o dia mal começou.", "You just woke up: the day has barely begun."],
  ["Há uma rolagem pendente: role o dado antes.", "There's a pending roll: roll the die first."],
  ["{a} · {t} vs {b}: {k}{x}", "{a} · {t} vs {b}: {k}{x}"],
  ["{a} · {t}: {k}{x}", "{a} · {t}: {k}{x}"],
  ["{a} usa {t} em {b}: {c} recupera {n} PV", "{a} uses {t} on {b}: {c} recovers {n} HP"],
  ["{a} usa {t}: {c} recupera {n} PV", "{a} uses {t}: {c} recovers {n} HP"],
  ["{a} usa {t} em {b}: {c} recupera {n} de {u}", "{a} uses {t} on {b}: {c} recovers {n} {u}"],
  ["{a} usa {t}: {c} recupera {n} de {u}", "{a} uses {t}: {c} recovers {n} {u}"],
  ["{a} conjura {t}: {b} recupera {n} PV", "{a} casts {t}: {b} recovers {n} HP"],
  ["{a} recupera {n} PV ({t}).", "{a} recovers {n} HP ({t})."],
  ["{a} recupera {n} PV por estar regenerando.", "{a} recovers {n} HP from regenerating."],
  ["{a} recupera {n} PV", "{a} recovers {n} HP"],
  ["{a} sofre {n} de dano por estar {t} e cai.", "{a} takes {n} damage from being {t} and falls."],
  ["{a} sofre {n} de dano por estar {t}.", "{a} takes {n} damage from being {t}."],
  ["{a} sofre {n} de dano e cai", "{a} takes {n} damage and falls"],
  ["{a} sofre {n} de dano", "{a} takes {n} damage"],
  ["{a} está muito ferido e foge do combate.", "{a} is badly hurt and flees the combat."],
  // ── Mestre veterano: moral, sucesso com custo e relógios de ameaça ──
  ["{a} perde a coragem e foge do combate.", "{a} loses heart and flees the combat."],
  ["{a} larga as armas e se rende.", "{a} drops their weapons and surrenders."],
  ["{a} se machuca no esforço: {n} de dano.", "{a} gets hurt in the effort: {n} damage."],
  ["Ameaça avança — {a}: {n}/{m}", "Threat advances — {a}: {n}/{m}"],
  ["Ameaça recua — {a}: {n}/{m}", "Threat recedes — {a}: {n}/{m}"],
  ["Ameaça completa — {a}!", "Threat complete — {a}!"],
  ["{a} fica {t} por {n} turno.", "{a} is {t} for {n} turn."],
  ["{a} fica {t} por {n} turnos.", "{a} is {t} for {n} turns."],
  ["{a} está atordoado e perde a vez.", "{a} is stunned and loses the turn."],
  ["{a} não está mais {t}.", "{a} is no longer {t}."],
  ["{a} resiste por um fio e fica com 1 PV ({t}).", "{a} holds on by a thread and stays at 1 HP ({t})."],
  ["{a} se fere nos espinhos de {b} e perde {n} PV — e cai.", "{a} is hurt on {b}'s thorns and loses {n} HP — and falls."],
  ["{a} se fere nos espinhos de {b} e perde {n} PV.", "{a} is hurt on {b}'s thorns and loses {n} HP."],
  ["{a} é imune a {t}", "{a} is immune to {t}"],
  ["{a} é fraco a {t}: dano ×1,5", "{a} is weak to {t}: damage ×1.5"],
  ["{a} resiste a {t}: metade do dano", "{a} resists {t}: half damage"],
  ["a chuva enfraquece o fogo: metade do dano", "the rain weakens the fire: half damage"],
  ["{a} é imune a {t}.", "{a} is immune to {t}."],
  ["{a} é fraco a {t}: dano ×1,5.", "{a} is weak to {t}: damage ×1.5."],
  ["{a} resiste a {t}: metade do dano.", "{a} resists {t}: half damage."],
  ["A chuva enfraquece o fogo: metade do dano.", "The rain weakens the fire: half damage."],
  // ── Diário: mapa ──
  ["{a} reaparece em {b}.", "{a} reappears at {b}."],
  ["{a} avança até {b}.", "{a} advances to {b}."],
  ["{a} avança na direção de {b}.", "{a} moves toward {b}."],
  ["{a} espera, sem alvo ao alcance.", "{a} waits, with no target in reach."],
  ["Os créditos do líder acabaram. A aventura continua no modo grátis: só narração, até {n} por dia.", "The leader is out of credits. The adventure goes on in free mode: narration only, up to {n} a day."],
  ["Os créditos voltaram: a mesa saiu do modo grátis, com ilustrações e mapas de novo.", "Credits are back: the table left free mode, with illustrations and maps again."],
  ["{a} não jogou em {n} min: a IA joga a vez.", "{a} didn't play in {n} min: the AI takes the turn."],
  ["{a} avança para {b}, ao lado de {y}.", "{a} moves to {b}, next to {y}."],
  ["{a} avança para {b}.", "{a} moves to {b}."],
  ["{a} se reposiciona em {b}, ao lado de {y}.", "{a} repositions to {b}, next to {y}."],
  ["{a} se reposiciona em {b}, longe dos inimigos.", "{a} repositions to {b}, away from the enemies."],
  ["{a} mantém distância, sem alvo à vista.", "{a} keeps their distance, with no target in sight."],
  ["{t} pega também {y}, se acertar.", "{t} also hits {y}, if it lands."],
  ["{a} também é atingido pela área: {n} de dano, e cai.", "{a} is also caught in the area: {n} damage, and falls."],
  ["{a} se esquiva em parte da área: {n} de dano, e cai.", "{a} partly dodges the area: {n} damage, and falls."],
  ["{a} também é atingido pela área: {n} de dano.", "{a} is also caught in the area: {n} damage."],
  ["{a} se esquiva em parte da área: {n} de dano.", "{a} partly dodges the area: {n} damage."],
  // ── Combate tático (0.2.22): área numa casa, ações táticas, flanco e ajuda ──
  ["{t} pega {y}: cada um faz a salvaguarda de Destreza.", "{t} catches {y}: each one makes a Dexterity saving throw."],
  ["{t} pega {y}: cada um faz a salvaguarda de Constituição.", "{t} catches {y}: each one makes a Constitution saving throw."],
  ["{t} pega {y}: cada um faz a salvaguarda de Sabedoria.", "{t} catches {y}: each one makes a Wisdom saving throw."],
  ["Conjura {t} na casa {b}.", "Casts {t} on square {b}."],
  ["Fogo amigo: {t} pega também {y}, do grupo.", "Friendly fire: {t} also catches {y}, from the party."],
  ["O fogo amigo atinge {a}: {n} de dano.", "Friendly fire hits {a}: {n} damage."],
  ["{a} se protege em parte do fogo amigo: {n} de dano.", "{a} partly shields from friendly fire: {n} damage."],
  ["O fogo amigo derruba {a}: {n} de dano.", "Friendly fire knocks down {a}: {n} damage."],
  ["O fogo amigo derruba {a}: {n} de dano (salvaguarda: metade).", "Friendly fire knocks down {a}: {n} damage (save: half)."],
  ["Só o dono da mesa muda o fogo amigo.", "Only the table owner can change friendly fire."],
  ["Só o dono da mesa pode excluí-la.", "Only the table owner can delete it."],
  ["Conjura {t} em volta de si.", "Casts {t} around themselves."],
  ["Esquiva.", "Dodges."], ["Dispara.", "Dashes."], ["Desengaja.", "Disengages."], ["Ajuda um aliado.", "Helps an ally."],
  ["{a} entra em guarda e se esquiva: CA +{n} até a próxima vez.", "{a} takes a defensive stance and dodges: AC +{n} until their next turn."],
  ["{a} dispara: o deslocamento dobra neste turno ({n} casas para andar).", "{a} dashes: movement doubles this turn ({n} squares to move)."],
  ["{a} dispara: o deslocamento dobra neste turno ({n} casa para andar).", "{a} dashes: movement doubles this turn ({n} square to move)."],
  ["{a} se desengaja: pode se afastar sem levar ataque de oportunidade neste turno.", "{a} disengages: they can move away without provoking opportunity attacks this turn."],
  ["{a} distrai {b}: o próximo ataque de um aliado contra ele ganha +{n}.", "{a} distracts {b}: an ally's next attack against it gets +{n}."],
  ["{a} flanqueia o alvo com {b}: +{n} no ataque.", "{a} flanks the target with {b}: +{n} to hit."],
  ["Com a ajuda de {a}, {b} ganha +{n} no ataque.", "With {a}'s help, {b} gets +{n} to hit."],
  ["Ação tática desconhecida.", "Unknown tactical action."],
  ["Esta magia não tem área.", "This spell has no area."],
  ["Escolha no mapa onde a magia cai.", "Choose on the map where the spell lands."],
  ["Escolha outra casa: a explosão não cai em você.", "Choose another square: the blast can't land on you."],
  ["Escolha uma casa à sua volta para dar a direção.", "Choose a square around you to set the direction."],
  ["Longe demais: a magia alcança até {n} casas.", "Too far: the spell reaches up to {n} squares."],
  ["Longe demais: a magia alcança até {n} casa.", "Too far: the spell reaches up to {n} square."],
  ["Sem linha de visão até essa casa.", "No line of sight to that square."],
  ["A área não pega nenhum inimigo: escolha outro ponto.", "The area doesn't catch any enemy: choose another spot."],
  ["Esta ação só vale num combate com mapa.", "This action only works in a combat with a map."],
  ["Escolha o inimigo contra quem você ajuda.", "Choose the enemy you're helping against."],
  ["Para ajudar, fique ao lado de {a}.", "To help, stand next to {a}."],
  ["{a} se reposiciona em {b}.", "{a} repositions to {b}."],
  ["O vídeo do combate \"{t}\" está pronto: baixe em Ajustes → Vídeos.", "The battle video \"{t}\" is ready: download it in Settings → Videos."],
  ["{a} não encontra caminho até {b} e espera em {c}.", "{a} finds no path to {b} and waits at {c}."],
  // ── Diário: armas, peças e trocas ──
  ["{a} entrega {t} a {b}.", "{a} gives {t} to {b}."],
  ["{a} troca {t} por {u}.", "{a} swaps {t} for {u}."],
  ["{a} veste {t}.", "{a} puts on {t}."],
  ["{a} tira {t}.", "{a} takes off {t}."],
  ["{a} empunha {t}.", "{a} wields {t}."],
  ["{a} propõe a {b}: {t} por {u}.", "{a} offers {b}: {t} for {u}."],
  ["{a} desiste da troca com {b}.", "{a} withdraws the trade with {b}."],
  ["{a} recusa a troca com {b}.", "{a} declines the trade with {b}."],
  ["{a} e {b} trocam: {t} por {u}.", "{a} and {b} trade: {t} for {u}."],
  ["{a} ganhou {n}× {t}.", "{a} got {n}× {t}."],
  ["{a} perdeu {n}× {t}.", "{a} lost {n}× {t}."],
  // ── Diário: ouro, saque, loja, descanso, salvamento ──
  ["Ouro encontrado: {a}. Cada um escolhe um item do saque.", "Gold found: {a}. Each one picks an item from the loot."],
  ["{a} ficou com {t}.", "{a} took {t}."],
  ["{a} passa a noite na estalagem e acorda inteiro (−{n} de ouro).", "{a} spends the night at the inn and wakes up whole (−{n} gold)."],
  ["{a} comprou {t} (−{n} de ouro).", "{a} bought {t} (−{n} gold)."],
  ["{a} vendeu {t} (+{n} de ouro).", "{a} sold {t} (+{n} gold)."],
  ["{a} faz um descanso curto: recupera {n} PV e {m} de {u}", "{a} takes a short rest: recovers {n} HP and {m} {u}"],
  ["{a} faz um descanso curto: recupera {n} PV", "{a} takes a short rest: recovers {n} HP"],
  ["{a} faz um descanso curto: recupera {m} de {u}", "{a} takes a short rest: recovers {m} {u}"],
  ["O grupo voltou ao ponto de salvamento: {t}.", "The party went back to the save point: {t}."],
  // ── Diário: evolução ──
  ["{a} aprendeu o talento {t}: {u}", "{a} learned the talent {t}: {u}"],
  ["{a} se especializou: {t}. {u}", "{a} specialized: {t}. {u}"],
  ["{a} redistribuiu os atributos (−{n} de ouro).", "{a} redistributed the attributes (−{n} gold)."],
  ["{a} redistribuiu os atributos.", "{a} redistributed the attributes."],
  ["{a} evoluiu: {x}.", "{a} leveled up: {x}."],
  ["Reputação com {a}: {n} (agora {m}, {t}).", "Reputation with {a}: {n} (now {m}, {t})."],
  // ── Diário: minijogos e votação ──
  ["{a} enfrentou {t} e se saiu {u}: {n} na rolagem.", "{a} faced {t} and did {u}: {n} on the roll."],
  ["Votação aberta pelo Mestre: \"{a}\" ({b})", "Vote opened by the Game Master: \"{a}\" ({b})"],
  ["Votação aberta por {c}: \"{a}\" ({b})", "Vote opened by {c}: \"{a}\" ({b})"],
  ["Votação aberta: \"{a}\" ({b})", "Vote opened: \"{a}\" ({b})"],
  ["Votação encerrada sem votos: \"{a}\"", "Vote closed with no votes: \"{a}\""],
  ["Votação encerrada: \"{a}\" — o grupo escolheu \"{b}\" (empate, decidido na sorte). Placar: {c}. {x}",
    "Vote closed: \"{a}\" — the party chose \"{b}\" (tie, decided by luck). Score: {c}. {x}"],
  ["Votação encerrada: \"{a}\" — o grupo escolheu \"{b}\" (empate, decidido na sorte). Placar: {c}.",
    "Vote closed: \"{a}\" — the party chose \"{b}\" (tie, decided by luck). Score: {c}."],
  ["Votação encerrada: \"{a}\" — o grupo escolheu \"{b}\". Placar: {c}. {x}", "Vote closed: \"{a}\" — the party chose \"{b}\". Score: {c}. {x}"],
  ["Votação encerrada: \"{a}\" — o grupo escolheu \"{b}\". Placar: {c}.", "Vote closed: \"{a}\" — the party chose \"{b}\". Score: {c}."],

  ["Mesa criada.", "Table created."],
  ["Dia {n} — {a}", "Day {n} — {a}"],
  ["{a} seguiu seu caminho, levando as marcas e as histórias desta aventura.", "{a} went their own way, carrying the scars and the stories of this adventure."],
  ["Pacote {t} (pedido {a})", "{t} pack (order {a})"],
  ["Pacote {t} (Google Play)", "{t} pack (Google Play)"],
  ["Descobrir o que ameaça este lugar e quem precisa de ajuda.", "Find out what threatens this place and who needs help."],
  ["Seguir as pistas até a origem da ameaça.", "Follow the clues to the source of the threat."],
  ["Enfrentar a ameaça e decidir o destino de todos.", "Face the threat and decide everyone's fate."],
  // ── Resultado das rolagens (campo res) ──
  ["acertou, {n} de dano", "hit, {n} damage"],
  ["sucesso", "success"],
  ["falha", "failure"],
  ["imune: 0 de dano", "immune: 0 damage"],
  ["crítico! fraqueza: {n} de dano", "critical! weakness: {n} damage"],
  ["crítico! resistiu: {n} de dano", "critical! resisted: {n} damage"],
  ["fraqueza: {n} de dano", "weakness: {n} damage"],
  ["resistiu: {n} de dano", "resisted: {n} damage"],
  ["crítico! {n} de dano", "critical! {n} damage"],
  ["falha crítica", "critical failure"],
  ["errou por pouco", "barely missed"],
  ["sucesso crítico", "critical success"],
  ["falha por pouco", "barely failed"],
  ["sucesso, com custo", "success, at a cost"],
  ["errou", "missed"],

  // ── Erros e avisos ──
  ["A aventura ainda não começou.", "The adventure hasn't started yet."],
  ["Não consegui confirmar a compra com a Google Play. Tente de novo.", "I couldn't confirm the purchase with Google Play. Try again."],
  ["A aventura já começou.", "The adventure has already started."],
  ["A aventura já começou: não dá para trocar.", "The adventure has already started: it can't be changed."],
  ["A aventura já começou: o tema não muda mais.", "The adventure has already started: the theme can't change anymore."],
  ["A compra não foi concluída.", "The purchase wasn't completed."],
  ["A loja não tem isso.", "The shop doesn't have that."],
  ["A senha precisa ter pelo menos 6 caracteres.", "The password must have at least 6 characters."],
  ["A vez mudou. Confira de quem é a vez e tente de novo.", "The turn changed. Check whose turn it is and try again."],
  ["A votação precisa de pelo menos 2 opções diferentes.", "The vote needs at least 2 different options."],
  ["A votação é para durante a aventura.", "Votes are for during the adventure."],
  ["As compras de créditos ainda não estão abertas.", "Credit purchases aren't open yet."],
  ["As compras pela Google Play ainda não foram configuradas no servidor.", "Google Play purchases haven't been set up on the server yet."],
  ["Atributos inválidos.", "Invalid attributes."],
  ["Casa inválida.", "Invalid square."],
  ["Ficha inválida.", "Invalid character sheet."],
  ["Compra inválida.", "Invalid purchase."],
  ["Compre os créditos pela Google Play.", "Buy credits through Google Play."],
  ["Conta não encontrada. Use o e-mail ou o ID do usuário.", "Account not found. Use the email or the user ID."],
  ["Conta não encontrada.", "Account not found."],
  ["Diga se aceita ou não.", "Say whether you accept or not."],
  ["Crie pelo menos um personagem.", "Create at least one character."],
  ["Crie seu personagem.", "Create your character."],
  ["Código da tela inválido.", "Invalid screen code."],
  ["Código inválido.", "Invalid code."],
  ["Código já existe.", "Code already exists."],
  ["Depois de conjurar uma magia com a ação, só um truque como ação bônus.", "After casting a spell with your action, only a cantrip as a bonus action."],
  ["Depois de uma magia de ação bônus, só um truque como ação neste turno.", "After a bonus-action spell, only a cantrip as your action this turn."],
  ["Descreva a imagem.", "Describe the image."],
  ["Descreva seu personagem.", "Describe your character."],
  ["Diga o que faz.", "Say what you do."],
  ["Em combate não dá: termine a luta primeiro.", "Not during combat: finish the fight first."],
  ["Em combate não dá: entregue ou troque armas depois da luta.", "Not during combat: give or trade weapons after the fight."],
  ["Em combate ou com rolagem pendente não dá para salvar.", "You can't save during combat or with a pending roll."],
  ["Em combate, conjure na sua vez, como a ação do turno.", "In combat, cast on your turn, as the turn's action."],
  ["Email e senha obrigatórios.", "Email and password are required."],
  ["Email inválido.", "Invalid email."],
  ["Email já cadastrado.", "Email already registered."],
  ["Email ou senha incorretos.", "Wrong email or password."],
  ["Entrada não encontrada.", "Entry not found."],
  ["Erro ao iniciar o login com Google.", "Error starting the Google sign-in."],
  ["Erro ao registrar.", "Error signing up."],
  ["Escolha a arma.", "Choose the weapon."],
  ["Escolha a magia.", "Choose the spell."],
  ["Escolha alguém do grupo.", "Choose someone in the party."],
  ["Escolha o ataque ou a magia.", "Choose the attack or the spell."],
  ["Escolha o item.", "Choose the item."],
  ["Escolha o que evoluir.", "Choose what to improve."],
  ["Escolha uma das opções.", "Choose one of the options."],
  ["Escolha outra casa para reaparecer.", "Choose another square to reappear in."],
  ["Escreva a pergunta da votação.", "Write the vote's question."],
  ["Escreva um pouco mais (pelo menos 5 letras).", "Write a little more (at least 5 letters)."],
  ["Espaço de equipamento inválido.", "Invalid equipment slot."],
  ["Espere o Mestre terminar de narrar.", "Wait for the Game Master to finish narrating."],
  ["Essa aventura não é deste tema.", "That adventure isn't from this theme."],
  ["Essa arma não está no seu inventário.", "That weapon isn't in your inventory."],
  ["Essa casa está ocupada.", "That square is taken."],
  ["Essa casa fica fora do mapa.", "That square is off the map."],
  ["Essa especialização não é da sua classe.", "That specialization isn't for your class."],
  ["Essa foto não é um JPEG válido.", "That photo isn't a valid JPEG."],
  ["Essa magia não está na sua ficha.", "That spell isn't on your sheet."],
  ["Essa magia só funciona em você mesmo.", "That spell only works on yourself."],
  ["Essa peça não está no seu inventário.", "That piece isn't in your inventory."],
  ["Essa proposta não vale mais.", "That offer is no longer valid."],
  ["Essa tela já está mostrando outra mesa.", "That screen is already showing another table."],
  ["Esse aliado não está na mesa.", "That ally isn't at the table."],
  ["Esse alvo não está de pé no combate.", "That target isn't standing in the combat."],
  ["Esse ataque não está na sua ficha.", "That attack isn't on your sheet."],
  ["Esse ataque não é uma arma que dá para trocar.", "That attack isn't a weapon you can swap."],
  ["Esse talento não existe.", "That talent doesn't exist."],
  ["Esta compra foi feita por outra conta.", "This purchase was made by another account."],
  ["Esta compra pertence a outra conta.", "This purchase belongs to another account."],
  ["Esta rolagem não tem desafio.", "This roll has no challenge."],
  ["Este combate não tem mapa.", "This combat has no map."],
  ["Este pedido não está mais esperando pagamento.", "This order is no longer waiting for payment."],
  ["Faça login novamente.", "Please sign in again."],
  ["Foto grande demais: escolha outra.", "Photo too large: choose another one."],
  ["Há uma rolagem pendente.", "There's a pending roll."],
  ["Há uma rolagem pendente: role o dado antes de se mover.", "There's a pending roll: roll the die before moving."],
  ["Há uma rolagem pendente: role o dado antes.", "There's a pending roll: roll the die first."],
  ["Já existe uma votação aberta.", "There's already an open vote."],
  ["Longe demais: você ainda tem {t} de deslocamento.", "Too far: you still have {t} of movement."],
  ["Longe demais: o teleporte alcança até {t}.", "Too far: the teleport reaches up to {t}."],
  ["Magia de dano só no combate.", "Damage spells only in combat."],
  ["Magias e ataques vão em listas de nomes.", "Spells and attacks go in lists of names."],
  ["Mande os seis atributos, em números inteiros.", "Send all six attributes, as whole numbers."],
  ["Mande os seis atributos.", "Send all six attributes."],
  ["Mesa não encontrada.", "Table not found."],
  ["Mesa principal protegida.", "Main table is protected."],
  ["Muitas fotos em pouco tempo. Tente daqui a pouco.", "Too many photos in a short time. Try again in a bit."],
  ["Muitas requisições. Aguarde um minuto.", "Too many requests. Wait a minute."],
  ["Muitas telas esperando. Tente de novo em alguns minutos.", "Too many screens waiting. Try again in a few minutes."],
  ["Muitos pedidos ao Mestre. Espere alguns minutos.", "Too many requests to the Game Master. Wait a few minutes."],
  ["Nada a alterar.", "Nothing to change."],
  ["No saguão você ainda pode editar a ficha à vontade.", "In the lobby you can still edit your sheet freely."],
  ["Nome obrigatório.", "Name is required."],
  ["Não achei essa tela. Atualize a página na TV e leia o QR Code de novo.", "I couldn't find that screen. Reload the page on the TV and scan the QR code again."],
  ["Não autenticado.", "Not signed in."],
  ["Não consegui criar a mesa.", "I couldn't create the table."],
  ["Não consegui criar a projeção. Tente de novo.", "I couldn't create the projection. Try again."],
  ["Não dá para ir até lá.", "You can't get there."],
  ["Não dá para passar por ali.", "You can't go through there."],
  ["Não dá para reaparecer ali.", "You can't reappear there."],
  ["Não dá para redistribuir no meio do combate.", "You can't redistribute in the middle of combat."],
  ["Não foi possível calcular as métricas agora.", "Couldn't calculate the metrics right now."],
  ["Não foi possível gerar a imagem agora.", "Couldn't generate the image right now."],
  ["Não há combate agora.", "There's no combat right now."],
  ["Não há combate ativo.", "There's no active combat."],
  ["Não há inimigos de pé.", "There are no enemies standing."],
  ["Não há nada para evoluir agora.", "There's nothing to improve right now."],
  ["Não há nada vestido aí.", "Nothing is worn there."],
  ["Não há personagens nesta mesa.", "There are no characters at this table."],
  ["Não há rolagem pendente para você.", "There's no pending roll for you."],
  ["Não há saque para escolher.", "There's no loot to choose."],
  ["Não há votação aberta.", "There's no open vote."],
  ["Não é a sua vez.", "It's not your turn."],
  ["O Mestre está narrando. Espere um pouco.", "The Game Master is narrating. Wait a moment."],
  ["O Mestre está narrando a ação de {a}. Espere um pouco.", "The Game Master is narrating {a}'s action. Wait a moment."],
  ["O Mestre não respondeu. Tente de novo.", "The Game Master didn't answer. Try again."],
  ["O combate está pausado.", "The combat is paused."],
  ["O d20 vai de 1 a 20.", "The d20 goes from 1 to 20."],
  ["O epílogo vem depois do fim da aventura.", "The epilogue comes after the end of the adventure."],
  ["O primeiro talento vem no nível 2.", "The first talent comes at level 2."],
  ["Opção inválida.", "Invalid option."],
  ["Os atributos ficaram iguais: mude algum ponto de lugar.", "The attributes are the same: move some point around."],
  ["Os pontos são números inteiros positivos.", "Points are positive whole numbers."],
  ["Pacote desconhecido.", "Unknown pack."],
  ["Pedido não encontrado.", "Order not found."],
  ["Personagem não encontrado.", "Character not found."],
  ["Ponto de salvamento não encontrado.", "Save point not found."],
  ["Projeção não encontrada.", "Projection not found."],
  ["Quantidade inválida (de -1000 a 1000, diferente de zero).", "Invalid amount (from -1000 to 1000, not zero)."],
  ["Resultado inválido.", "Invalid result."],
  ["Role o dado pendente antes de redistribuir.", "Roll the pending die before redistributing."],
  ["Seu inventário está cheio. Escolha o ouro ou libere espaço.", "Your inventory is full. Choose the gold or free up space."],
  ["Seu inventário está cheio.", "Your inventory is full."],
  ["Seu personagem não está no mapa.", "Your character isn't on the map."],
  ["Sua ação já está sendo processada.", "Your action is already being processed."],
  ["Sua ficha já tem ataques demais.", "Your sheet already has too many attacks."],
  ["Sugestão inválida.", "Invalid suggestion."],
  ["Sugestão não encontrada.", "Suggestion not found."],
  ["Só o dono pode reiniciar.", "Only the owner can restart."],
  ["Só o dono da mesa decide sobre o vídeo do combate.", "Only the table owner decides about the battle video."],
  ["O vídeo do combate não está disponível neste servidor.", "The battle video is not available on this server."],
  ["Esse combate não tem golpes para mostrar.", "This battle has no hits to show."],
  ["Este envio não vale mais. Grave o vídeo de novo.", "This upload is no longer valid. Record the video again."],
  ["O vídeo ficou grande demais.", "The video is too large."],
  ["O vídeo não chegou inteiro. Grave de novo.", "The video did not arrive complete. Record it again."],
  ["Vídeo não encontrado.", "Video not found."],
  ["O vídeo já está sendo gerado.", "The video is already being made."],
  ["O vídeo já está pronto.", "The video is already ready."],
  ["Esse combate não tem mais vídeo para gerar.", "This battle no longer has a video to make."],
  ["Só o dono da mesa muda a jogada da IA.", "Only the table owner can change the AI play."],
  ["Tempo inválido.", "Invalid time."],
  ["Só quem abriu a votação ou quem criou a mesa pode encerrar.", "Only whoever opened the vote or created the table can close it."],
  ["Só quem criou a mesa pode salvar.", "Only whoever created the table can save."],
  ["Só quem criou a mesa pode voltar a um ponto de salvamento.", "Only whoever created the table can go back to a save point."],
  ["Só quem tem personagem na mesa vota.", "Only those with a character at the table can vote."],
  ["Tipo de ação inválido: use \"ataque\" ou \"magia\".", "Invalid action type: use \"ataque\" or \"magia\"."],
  ["Tipo inválido.", "Invalid type."],
  ["Token inválido.", "Invalid token."],
  ["Troque de equipamento fora do combate.", "Change equipment outside of combat."],
  ["Usuário não encontrado.", "User not found."],
  ["Usuário ou senha inválidos.", "Invalid user or password."],
  ["Você já escolheu sua especialização.", "You've already chosen your specialization."],
  ["Você já está descansado.", "You're already rested."],
  ["Você já fez o descanso curto deste ato.", "You've already taken this act's short rest."],
  ["Você já fez o descanso curto hoje. Ele volta no próximo dia.", "You've already taken today's short rest. It comes back on the next day."],
  ["Você já fez sua ação neste turno.", "You've already taken your action this turn."],
  ["Você já fez sua ação: não dá mais para se mover neste turno.", "You've already taken your action: you can't move anymore this turn."],
  ["Você já jogou o desafio desta rolagem.", "You've already played this roll's challenge."],
  ["Você já mandou várias sugestões hoje. Obrigado! Tente de novo amanhã.", "You've sent several suggestions today. Thank you! Try again tomorrow."],
  ["Você já trocou de arma neste turno.", "You've already swapped weapons this turn."],
  ["Você já usou sua ação bônus neste turno.", "You've already used your bonus action this turn."],
  ["Você já usou um item neste turno.", "You've already used an item this turn."],
  ["Você não tem essa arma no inventário.", "You don't have that weapon in your inventory."],
  ["Você não tem essa peça no inventário.", "You don't have that piece in your inventory."],
  ["Você não tem esse item.", "You don't have that item."],
  ["Você não tem um teleporte para usar agora.", "You don't have a teleport to use now."],
  ["Você não tem pontos de atributo para distribuir agora.", "You have no attribute points to distribute right now."],
  ["Você não tem talento para escolher agora. O próximo vem a cada 2 níveis.", "You have no talent to choose right now. The next one comes every 2 levels."],
  ["Você não é membro desta mesa.", "You're not a member of this table."],
  ["Você precisa enxergar a casa de destino.", "You need to see the destination square."],
  ["{t} passaria de 20.", "{t} would go over 20."],
  ["{a} não tem mais {t}.", "{a} no longer has {t}."],
  ["{a} não pode ficar abaixo de {n}.", "{a} can't go below {n}."],
  ["{a} não pode passar de 20.", "{a} can't go over 20."],
  ["{a} está a {t}: longe demais para um ataque corpo a corpo. Aproxime-se no mapa.", "{a} is {t} away: too far for a melee attack. Get closer on the map."],
  ["{a} está a {t}: longe demais para {u} (alcance de {n} casas).", "{a} is {t} away: too far for {u} (range of {n} squares)."],
  ["{a} está caído e não pode se mover.", "{a} is down and can't move."],
  ["{a} está caído.", "{a} is down."],
  ["{a} não tem “{t}” na ficha: não dá para usar.", "{a} doesn't have “{t}” on the sheet: it can't be used."],
  ["{t} está em suas mãos: troque de arma antes de vender.", "{t} is in your hands: swap weapons before selling."],
  ["{t} não serve para a sua classe: falta a proficiência com essa arma.", "{t} isn't for your class: you lack proficiency with that weapon."],
  ["{t} não serve para a sua classe: falta a proficiência com {u}.", "{t} isn't for your class: you lack proficiency with {u}."],
  ["{t} não serve para a sua classe: venda ou dê a alguém do grupo.", "{t} isn't for your class: sell it or give it to someone in the party."],
  ["{t} não é poção nem item rápido.", "{t} is neither a potion nor a quick item."],
  ["{t} é a sua única arma em mãos: pegue outra antes de entregar.", "{t} is your only weapon in hand: take another before giving it away."],
  ["{t} é a única arma de {a}.", "{t} is {a}'s only weapon."],
  ["{t} foi escolhido duas vezes.", "{t} was chosen twice."],
  ["{a} não tem essa arma.", "{a} doesn't have that weapon."],
  ["Essa escolha não está entre as opções.", "That choice isn't among the options."],
  ["{t} não está entre as opções.", "{t} isn't among the options."],
  ["A especialização vem no nível {n}.", "The specialization comes at level {n}."],
  ["A loja não compra {t}.", "The shop doesn't buy {t}."],
  ["A soma dos atributos tem de continuar {n} (a sua deu {m}).", "The attributes must still add up to {n} (yours added up to {m})."],
  ["A sugestão pode ter até {n} caracteres.", "The suggestion can have up to {n} characters."],
  ["Atributo inválido: {a}.", "Invalid attribute: {a}."],
  ["Esta mesa já está em {n} telas. Encerre uma antes de abrir outra.", "This table is already on {n} screens. Close one before opening another."],
  ["Falta ouro: {t} custa {n}.", "Not enough gold: {t} costs {n}."],
  ["Falta ouro: a estalagem custa {n}.", "Not enough gold: the inn costs {n}."],
  ["Falta ouro: redistribuir custa {n} e você tem {m}.", "Not enough gold: redistributing costs {n} and you have {m}."],
  ["Fora de alcance: {a} está a {t} (alcance de {n} casas).", "Out of range: {a} is {t} away (range of {n} squares)."],
  ["Fora de alcance: chegue ao lado de {a} (está a {t}).", "Out of range: get next to {a} (it's {t} away)."],
  ["Mesa cheia ({n} jogadores).", "Table is full ({n} players)."],
  ["O inventário de {a} está cheio.", "{a}'s inventory is full."],
  ["Os minutos vão de {n} a {m}.", "Minutes go from {n} to {m}."],
  ["Sem linha de visão até {a}.", "No line of sight to {a}."],
  ["Seu inventário está cheio: libere espaço para guardar {t}.", "Your inventory is full: free up space to store {t}."],
  ["Você está vestindo {t}: tire antes de vender.", "You're wearing {t}: take it off before selling."],
  ["Você já está com {t}.", "You're already holding {t}."],
  ["Você já leva {n} armas: escolha qual trocar.", "You're already carrying {n} weapons: choose which one to swap."],
  ["Você já tem {n} pedidos esperando pagamento. Cancele um ou espere a confirmação.", "You already have {n} orders waiting for payment. Cancel one or wait for the confirmation."],
  ["Você já tem um ataque chamado {t}.", "You already have an attack called {t}."],
  ["Você já tem {t}.", "You already have {t}."],
  ["Você não tem {t} no inventário.", "You don't have {t} in your inventory."],
  ["Você tem {n} ponto para distribuir.", "You have {n} point to distribute."],
  ["Você tem {n} pontos para distribuir.", "You have {n} points to distribute."],
  ["Você pode escolher {n} {t} agora.", "You can choose {n} {t} now."],
  ["Você não tem {t} para escolher agora.", "You have no {t} to choose right now."],
  ["{u} insuficiente: {t} custa {n} e você tem {m}.", "Not enough {u}: {t} costs {n} and you have {m}."],
  ["Este pedido já está {a}.", "This order is already {a}."],
  ["{a}: terreno aberto com alguns obstáculos", "{a}: open ground with a few obstacles"],
  // ── Leva 25: condições, magias e técnicas de efeito, raças ──
  ["{a} não cai no sono (elfo).", "{a} doesn't fall asleep (elf)."],
  ["{a} se recupera e age (não perde a vez duas vezes seguidas).", "{a} recovers and acts (no one loses two turns in a row)."],
  ["{a} está {t} e perde a vez.", "{a} is {t} and loses the turn."],
  ["{a} sofre {n} de dano por estar {t} (resiste: metade) e cai.", "{a} takes {n} damage from being {t} (resists: half) and falls."],
  ["{a} sofre {n} de dano por estar {t} (resiste: metade).", "{a} takes {n} damage from being {t} (resists: half)."],
  ["{a} acorda com o golpe.", "{a} wakes up from the blow."],
  ["{a} é jogado {t} para trás.", "{a} is thrown {t} back."],
  ["{a} é empurrado {t} para longe.", "{a} is pushed {t} away."],
  ["{a} não sai do lugar: não há espaço atrás.", "{a} doesn't budge: there's no room behind."],
  ["{a} resiste (salvaguarda {b} vs CD {n}).", "{a} resists (saving throw {b} vs DC {n})."],
  ["{a} falha (salvaguarda {b} vs CD {n}).", "{a} fails (saving throw {b} vs DC {n})."],
  ["{a} falha (salvaguarda {b} vs CD {n}) e perde: {c}.", "{a} fails (saving throw {b} vs DC {n}) and loses: {c}."],
  ["{a} resiste ao efeito de {b} (salvaguarda de {t} {c} vs CD {n}).", "{a} resists {b}'s effect ({t} saving throw {c} vs DC {n})."],
  ["{a} prende o golpe com magia (salvaguarda de {t} {c} vs CD {n}): {x}", "{a} binds the blow with magic ({t} saving throw {c} vs DC {n}): {x}"],
  ["{a} se recusa a cair e fica com 1 PV (fúria do meio-orc).", "{a} refuses to fall and stays at 1 HP (half-orc fury)."],
  ["Repreensão infernal: chamas envolvem {a}, {n} de fogo — e cai.", "Hellish rebuke: flames engulf {a}, {n} fire damage — and it falls."],
  ["Repreensão infernal: chamas envolvem {a}, {n} de fogo.", "Hellish rebuke: flames engulf {a}, {n} fire damage."],
  ["Repreensão infernal: chamas envolvem {a}, {n} de fogo ({b}).", "Hellish rebuke: flames engulf {a}, {n} fire damage ({b})."],
  ["{a} desmorona.", "{a} crumbles."],
  ["{a} cai no sono.", "{a} falls asleep."],
  ["{a} caem no sono.", "{a} fall asleep."],
  ["{a} resiste ao sono: tem vida demais.", "{a} resists the sleep: too much health."],
  ["Uma parede de pedra sobe entre {a} e {b}: {c} (por {n} rodadas).", "A stone wall rises between {a} and {b}: {c} (for {n} rounds)."],
  ["{a} se livra de: {b} e recupera {n} PV.", "{a} is freed from: {b} and recovers {n} HP."],
  ["{a} se livra de: {b}.", "{a} is freed from: {b}."],
  ["{a} não tinha nada a tirar e recupera {n} PV.", "{a} had nothing to remove and recovers {n} HP."],
  ["{a} não tinha nada a tirar.", "{a} had nothing to remove."],
  ["{a} ganha {t} de movimento neste turno.", "{a} gains {t} of movement this turn."],
  ["{a} recupera {n} PV.", "{a} recovers {n} HP."],
  ["Dano extra: {a}.", "Extra damage: {a}."],
  ["Sorte de halfling: {a} rola de novo o 1 e tira {n}.", "Halfling luck: {a} rerolls the 1 and gets {n}."],
  ["{a} avança com fúria: +3 casas neste turno.", "{a} charges in fury: +3 squares this turn."],
  ["{a} parte para cima com fúria (+2 para acertar neste turno).", "{a} goes in with fury (+2 to hit this turn)."],
  ["{a} cria uma ilusão que confunde {b}.", "{a} creates an illusion that confuses {b}."],
  ["{a} solta o sopro dracônico ({t}, CD {n}): {b}", "{a} unleashes the draconic breath ({t}, DC {n}): {b}"],
  ["Essa magia é para um inimigo.", "That spell is for an enemy."],
  ["Não há inimigos de pé.", "There are no enemies standing."],
  ["{t}: só uma vez por combate.", "{t}: only once per combat."],
  ["Sua raça não tem essa ação.", "Your race doesn't have that action."],
  ["Só no combate.", "Only in combat."],
  ["{a} está longe demais.", "{a} is too far away."],
  ["{a} está fora do sopro (cone de 3 casas).", "{a} is outside the breath (3-square cone)."],
  ["{t} não é um ataque: {a} usa na vez, pelo botão.", "{t} is not an attack: {a} uses it on their turn, with the button."],
  ["Só o dono da mesa muda os dados reais.", "Only the table owner can change the real dice setting."],
  ["O dono da mesa deixou só a rolagem automática.", "The table owner allowed only automatic rolls."],
  ["Joia para a forja: +{a} de {t} numa arma (a partir do nível {n}).", "Gem for the forge: +{a} {t} on a weapon (from level {n})."],
  // ── Leva 25: forja ──
  ["Essa arma não está no seu inventário.", "That weapon isn't in your inventory."],
  ["Você não tem essa joia.", "You don't have that gem."],
  ["{t} pede o nível {n}.", "{t} requires level {n}."],
  ["{t} não tem encaixe livre ({n} no total; aumente a potência para ter mais).", "{t} has no free socket ({n} in total; raise its potency to get more)."],
  ["{t} não tem encaixe livre ({n} no total).", "{t} has no free socket ({n} in total)."],
  ["Falta ouro: engastar custa {n}.", "Not enough gold: socketing costs {n}."],
  ["Seu inventário está cheio: libere espaço para separar a arma.", "Your inventory is full: free up space to split the weapon."],
  ["Seu inventário está cheio: libere espaço para guardar a joia.", "Your inventory is full: free up space to keep the gem."],
  ["{a} engasta {t} na arma: agora é {u} (−{n} de ouro).", "{a} sockets {t} into the weapon: it's now {u} (−{n} gold)."],
  ["Essa arma não tem joias.", "That weapon has no gems."],
  ["Escolha uma das joias da arma.", "Choose one of the weapon's gems."],
  ["Falta ouro: tirar a joia custa {n}.", "Not enough gold: removing the gem costs {n}."],
  ["{a} tira {t} de {u} (−{n} de ouro).", "{a} removes {t} from {u} (−{n} gold)."],
  ["{a} tira {t} de {u}.", "{a} removes {t} from {u}."],
  ["{t} já está na potência máxima (+3).", "{t} is already at maximum potency (+3)."],
  ["A potência +{n} pede o nível {m}.", "Potency +{n} requires level {m}."],
  ["Falta ouro: a potência +{n} custa {m}.", "Not enough gold: potency +{n} costs {m}."],
  ["{a} reforça a arma na forja: agora é {t} (−{n} de ouro).", "{a} strengthens the weapon at the forge: it's now {t} (−{n} gold)."],
  ["{t} já é da melhor qualidade.", "{t} is already of the best quality."],
  ["Precisa de 3 {t}: você tem {n}.", "You need 3 {t}: you have {n}."],
  ["Falta ouro: combinar custa {n}.", "Not enough gold: combining costs {n}."],
  ["{a} funde 3 {t} em {u} (−{n} de ouro).", "{a} fuses 3 {t} into {u} (−{n} gold)."],
  ["{a} funde 3 {t} em {u}.", "{a} fuses 3 {t} into {u}."],
  // leva 27: inimigos um por vez e a votação do descanso
  ["Os inimigos estão agindo. Espere a sua vez.", "The enemies are acting. Wait for your turn."],
  ["Falta 1 voto para encerrar (mais da metade da mesa precisa votar). Você pode cancelar a votação.", "1 more vote needed to close (more than half the table must vote). You can cancel the vote."],
  ["Faltam {n} votos para encerrar (mais da metade da mesa precisa votar). Você pode cancelar a votação.", "{n} more votes needed to close (more than half the table must vote). You can cancel the vote."],
  ["Só a votação do descanso pode ser cancelada.", "Only the rest vote can be cancelled."],
  ["Só quem abriu a votação ou quem criou a mesa pode cancelar.", "Only whoever opened the vote or the table owner can cancel it."],
  ["Votação cancelada por {a}: \"{b}\". O grupo segue sem descansar.", "Vote cancelled by {a}: \"{b}\". The party keeps going without resting."],
  ["Votação cancelada: \"{b}\". O grupo segue sem descansar.", "Vote cancelled: \"{b}\". The party keeps going without resting."],
  // leva 27: itens
  ["{t} é um item da história: não dá para vender.", "{t} is a story item: it can't be sold."],
  ["{a} jogou fora {n}× {t}.", "{a} threw away {n}× {t}."],
  ["{a} jogou fora {t}.", "{a} threw away {t}."],
  ["{t} está em suas mãos: troque de arma antes.", "{t} is in your hands: switch weapons first."],
  ["Você está vestindo {t}: tire antes.", "You're wearing {t}: take it off first."],
  ["{a} vendeu {n} relíquias (+{m} de ouro).", "{a} sold {n} relics (+{m} gold)."],
  ["{a} vendeu {n} relíquia (+{m} de ouro).", "{a} sold {n} relic (+{m} gold)."],
  ["Você não tem relíquias para vender.", "You have no relics to sell."],
  ["Foto do dado grande demais.", "The die photo is too large."],
  ["A foto do dado não é um JPEG válido.", "The die photo is not a valid JPEG."],
  ["Muitas fotos do dado em pouco tempo.", "Too many die photos in a short time."],
  ["Para usar o dado real, tire a foto do dado: ela vai para o diário da mesa como prova. Sem a foto, use o dado digital.", "To use a real die, take a photo of it: it goes to the table log as proof. Without the photo, use the digital die."],
  // 0.2.27: o vídeo da rolagem do d20 real
  ["Para usar o dado real, grave a rolagem do dado em vídeo: ele vai para o diário da mesa como prova. Sem o vídeo, use o dado digital.", "To use a real die, record a video of the roll: it goes to the table log as proof. Without the video, use the digital die."],
  ["O vídeo do dado venceu ou não é desta rolagem. Grave de novo.", "The die video expired or is not from this roll. Record it again."],
  ["O vídeo do dado ficou grande demais. Grave de novo, mais curto.", "The die video is too large. Record it again, shorter."],
  ["Isso não parece um vídeo. Grave a rolagem pelo app.", "That does not look like a video. Record the roll in the app."],
  ["O vídeo ficou curto demais. Grave a rolagem inteira, do lançamento até o dado parar.", "The video is too short. Record the whole roll, from the throw until the die stops."],
  ["Não deu para ver o dado rolando no vídeo. Jogue o dado na frente da câmera e grave de novo.", "The die could not be seen rolling in the video. Throw the die in front of the camera and record again."],
  ["Não consegui abrir o vídeo do dado. Grave de novo.", "Could not open the die video. Record it again."],
  ["Muitos vídeos do dado em pouco tempo.", "Too many die videos in a short time."],
  ["O servidor está convertendo outros vídeos. Tente de novo em alguns segundos.", "The server is converting other videos. Try again in a few seconds."],
  ["O servidor não consegue receber vídeos agora. Use o dado digital.", "The server cannot receive videos right now. Use the digital die."],
  ["Não consegui receber o vídeo do dado. Tente de novo.", "Could not receive the die video. Try again."],
  ["{a} entrega {n}× {t} a {c}.", "{a} hands {n}× {t} to {c}."],
  // leva 27: mercado dos jogadores
  ["{a} pôs à venda {n}× {t} por {m} de ouro.", "{a} put up {n}× {t} for {m} gold."],
  ["{a} pôs à venda {t} por {m} de ouro.", "{a} put up {t} for sale for {m} gold."],
  ["{a} tirou {t} do mercado.", "{a} took {t} off the market."],
  ["{a} comprou {n}× {t} de {c} por {m} de ouro.", "{a} bought {n}× {t} from {c} for {m} gold."],
  ["{a} comprou {t} de {c} por {m} de ouro.", "{a} bought {t} from {c} for {m} gold."],
  ["{t} está em uso: troque ou tire antes de anunciar.", "{t} is in use: switch or take it off before listing it."],
  ["O preço vai de 1 a {n} de ouro.", "The price goes from 1 to {n} gold."],
  ["Você já tem {n} anúncios: cancele um antes.", "You already have {n} listings: cancel one first."],
  ["Esse anúncio já saiu do mercado.", "That listing is no longer on the market."],
  ["Só quem anunciou pode cancelar.", "Only the seller can cancel it."],
  ["Seu inventário está cheio: libere espaço antes.", "Your inventory is full: free up space first."],
  ["Esse anúncio é seu: cancele em vez de comprar.", "That listing is yours: cancel it instead of buying."],
  ["Quem anunciou saiu da mesa: o anúncio saiu do mercado.", "The seller left the table: the listing was removed."],
  // ── Leva 28: turno como no BG3 (bloco, levantar, empurrar, testes contra a morte, reações, superfícies) ──
  ["Só o dono da mesa muda os testes contra a morte.", "Only the table owner can change death saving throws."],
  ["Primeiro ataque com uma arma; depois a outra mão golpeia.", "Attack with a weapon first; then your off hand strikes."],
  ["Para golpear com a outra mão, leve uma arma de uma mão em cada mão, do mesmo jeito que atacou (corpo a corpo ou à distância).", "To strike with your off hand, hold a one-handed weapon in each hand, of the same kind you attacked with (melee or ranged)."],
  ["Escolha a mão: principal ou outra.", "Choose the hand: main or off hand."],
  ["Suas armas corpo a corpo já ocupam as duas mãos ({a}): escolha qual sai.", "Your melee weapons already fill both hands ({a}): choose which one goes."],
  ["Suas armas à distância já ocupam as duas mãos ({a}): escolha qual sai.", "Your ranged weapons already fill both hands ({a}): choose which one goes."],
  ["Essa arma não está nas suas mãos.", "That weapon isn't in your hands."],
  ["{t} é o seu único ataque: pegue outra arma antes de guardar.", "{t} is your only attack: take another weapon before putting it away."],
  ["{a} guarda {b} e empunha {t}.", "{a} puts away {b} and wields {t}."],
  ["{a} guarda {t}.", "{a} puts away {t}."],
  ["Escolha o aliado caído que você levanta.", "Choose the downed ally you lift."],
  ["{a} está fora de combate até o fim da luta.", "{a} is out of the fight until it ends."],
  ["Para levantar {a}, fique ao lado dele.", "To lift {a}, stand next to them."],
  ["Escolha o inimigo que você empurra.", "Choose the enemy you shove."],
  ["Para empurrar, fique ao lado de {a}.", "To shove, stand next to {a}."],
  ["Não há para onde empurrar {a}: a casa atrás dele está bloqueada ou ocupada.", "There is nowhere to shove {a}: the square behind it is blocked or taken."],
  ["Use \"sempre\" ou \"nunca\".", "Use \"sempre\" (always) or \"nunca\" (never)."],
  ["Levanta um aliado.", "Lifts an ally."],
  ["Empurra um inimigo.", "Shoves an enemy."],
  ["{a} levanta {b}, que volta à luta com 1 PV.", "{a} lifts {b}, who rejoins the fight with 1 HP."],
  ["{a} empurra {b} para {c} (Força {n} contra {m}).", "{a} shoves {b} to {c} (Strength {n} vs {m})."],
  ["{a} resiste ao empurrão de {b} (Força {n} contra {m}).", "{a} resists {b}'s shove (Strength {n} vs {m})."],
  ["{a} tira 20 no teste contra a morte e se levanta com 1 PV!", "{a} rolls a 20 on the death saving throw and gets up with 1 HP!"],
  ["{a} luta pela vida: {n} no teste contra a morte, sucesso ({m}/3 sucessos, {k}/3 falhas).", "{a} fights for their life: {n} on the death saving throw, success ({m}/3 successes, {k}/3 failures)."],
  ["{a} luta pela vida: {n} no teste contra a morte, falha ({m}/3 sucessos, {k}/3 falhas).", "{a} fights for their life: {n} on the death saving throw, failure ({m}/3 successes, {k}/3 failures)."],
  ["{a} luta pela vida: {n} no teste contra a morte, duas falhas ({m}/3 sucessos, {k}/3 falhas).", "{a} fights for their life: {n} on the death saving throw, two failures ({m}/3 successes, {k}/3 failures)."],
  ["{a} sofre a terceira falha e fica fora de combate até o fim da luta.", "{a} suffers the third failure and is out of the fight until it ends."],
  ["{a} fica estável: não corre mais perigo, mas segue caído até alguém levantá-lo.", "{a} is stable: no longer in danger, but stays down until someone lifts them."],
  ["{a} reage com {t}: CA +{n} contra o golpe de {b}.", "{a} reacts with {t}: AC +{n} against {b}'s blow."],
  ["{a} reage com {t} contra a magia de {b}: {n}{c} = {m} vs CD {k}, a magia se desfaz no ar.", "{a} reacts with {t} against {b}'s spell: {n}{c} = {m} vs DC {k}, the spell unravels in the air."],
  ["{a} reage com {t} contra a magia de {b}: {n}{c} = {m} vs CD {k}, não consegue desfazer.", "{a} reacts with {t} against {b}'s spell: {n}{c} = {m} vs DC {k}, but fails to undo it."],
  ["O chão pega fogo em {n} casas até o fim da próxima rodada.", "The ground catches fire on {n} squares until the end of the next round."],
  ["O chão pega fogo em 1 casa até o fim da próxima rodada.", "The ground catches fire on 1 square until the end of the next round."],
  ["O chão congela em {n} casas até o fim da próxima rodada.", "The ground freezes on {n} squares until the end of the next round."],
  ["O chão congela em 1 casa até o fim da próxima rodada.", "The ground freezes on 1 square until the end of the next round."],
  ["{a} atravessa o chão em chamas: {n} de dano de fogo — {b} cai.", "{a} crosses the burning ground: {n} fire damage — {b} falls."],
  ["{a} atravessa o chão em chamas: {n} de dano de fogo.", "{a} crosses the burning ground: {n} fire damage."],
  ["{a} começa a vez no chão em chamas: {n} de dano de fogo — {b} cai.", "{a} starts their turn on burning ground: {n} fire damage — {b} falls."],
  ["{a} começa a vez no chão em chamas: {n} de dano de fogo.", "{a} starts their turn on burning ground: {n} fire damage."],
  ["{a} pisa no chão em chamas: {n} de dano de fogo — {b} cai.", "{a} steps on burning ground: {n} fire damage — {b} falls."],
  ["{a} pisa no chão em chamas: {n} de dano de fogo.", "{a} steps on burning ground: {n} fire damage."],
  ["Ataque Extra: {a} ataca {b} com {t}. Role o dado.", "Extra Attack: {a} strikes {b} with {t}. Roll the die."],
  ["Golpeia {a} com {t} na outra mão.", "Strikes {a} with {t} in the other hand."],
];

/** Trechos que aparecem dentro de outras frases (rolagens e golpes dos inimigos). */
const TRECHOS = [
  [/ vs CA /g, " vs AC "], [/ vs CD /g, " vs DC "], [/ \(dado real\)/g, " (real die)"],
  [/\(cobertura \+(\d+)\)/g, "(cover +$1)"], [/\(protegido \+(\d+)\)/g, "(protected +$1)"],
  [/\(talentos e equipamento \+(\d+)\)/g, "(talents and gear +$1)"], [/\(talentos \+(\d+)\)/g, "(talents +$1)"],
  [/→ crítico, acertou, /g, "→ critical, hit, "], [/→ acertou, /g, "→ hit, "], [/(\d+) de dano/g, "$1 damage"],
  [/ — (.+) cai$/, " — $1 falls"], [/→ errou$/, "→ missed"], [/ — CRÍTICO! /g, " — CRITICAL! "], [/ — errou\.$/, " — missed."],
  [/ — sucesso\.$/, " — success."], [/ — falha\.$/, " — failure."],
  [/\+(\d+) de flanco/g, "+$1 flanking"], [/\+(\d+) de ajuda de ([^,)]+)/g, "+$1 help from $2"],   // combate tático
  // a CA das condições no golpe do inimigo: "(esquivando +4)", "(com escudo arcano +5, blindado +3)"
  [/(\(|, )(protegido|abençoado|orientado|com escudo arcano|adormecido|veloz|lento|preso|oculto|marcado|focado|iludido|blindado|esquivando) ([+−-]\d+)/g,
    (_, antes, nome, v) => `${antes}${OUTROS[nome]} ${v}`],
];
const PEDACO_PT = /(^|[\s(])(de|do|da|não|você|errou|acertou|sucesso|falha|cobertura|protegido|talentos|cai|dano|aprendeu)(?=$|[\s,.:)])/i;

/** Um trecho: frase conhecida inteira, senão os trechos conhecidos trocados; null se sobrar português. */
function trecho(s, especial) {
  if (especial) return especial(s);
  const inteira = traduzir(s);
  if (inteira) return inteira;
  let t = s;
  for (const [re, en] of TRECHOS) t = t.replace(re, en);
  return PEDACO_PT.test(t) ? null : t;
}

/** "+2 FOR, aprendeu Bola de Fogo, Investida" (evolução). */
function partesDaEvolucao(s) {
  const out = s.split(", ").map((p) => {
    let m;
    if ((m = p.match(/^\+(\d+) ([A-Z]{3})$/))) return `+${m[1]} ${SIGLAS[m[2]] || m[2]}`;
    if ((m = p.match(/^aprendeu (.+)$/))) return `learned ${termoOu(m[1])}`;
    return termo(p) || p;
  });
  // os nomes aprendidos vêm separados por vírgula: os que sobram depois de "aprendeu" também são nomes
  return out.join(", ");
}

const ESCAPAR = /[.*+?^${}()|[\]\\]/g;
let COMPILADAS = null, EXATAS = null;
function compilar() {
  if (COMPILADAS) return;
  COMPILADAS = []; EXATAS = new Map();
  for (const [pt, en] of FRASES) {
    if (!/\{[a-z]\}/.test(pt)) { EXATAS.set(pt, en); continue; }
    const nomes = [];
    const fonte = pt.split(/(\{[a-z]\})/).map((p) => {
      const m = p.match(/^\{([a-z])\}$/);
      if (!m) return p.replace(ESCAPAR, "\\$&");
      nomes.push(m[1]);
      return "nmkj".includes(m[1]) ? "([+−-]?\\d+(?:[.,]\\d+)?)" : "(.+?)";
    }).join("");
    COMPILADAS.push({ re: new RegExp(`^${fonte}$`), nomes, en, pt });
  }
  // as mais específicas primeiro: mais texto fixo ganha de menos
  const fixo = (pt) => pt.replace(/\{[a-z]\}/g, "").length;
  COMPILADAS.sort((x, y) => fixo(y.pt) - fixo(x.pt));
}

/** A frase em inglês, ou null se não for uma frase conhecida (ou se algum nome de jogo dentro dela não tiver inglês). */
function traduzir(texto) {
  if (typeof texto !== "string" || !texto.trim()) return null;
  compilar();
  const s = texto.trim();
  if (EXATAS.has(s)) return EXATAS.get(s);
  for (const f of COMPILADAS) {
    const m = s.match(f.re);
    if (!m) continue;
    const valores = {};
    let ok = true;
    f.nomes.forEach((n, i) => {
      const v = m[i + 1];
      if ("tuv".includes(n)) valores[n] = termoOu(v);
      else if ("xy".includes(n)) {
        const especial = f.pt.includes("evoluiu") ? partesDaEvolucao : n === "y" ? (z) => z.replace(/ e /g, " and ") : null;
        const t = trecho(v, especial);
        if (t === null) ok = false; else valores[n] = t;
      } else if ("nmkj".includes(n)) valores[n] = v.replace(",", ".");
      else valores[n] = v;
    });
    if (!ok) continue;
    return f.en.replace(/\{([a-z])\}/g, (_, n) => valores[n] ?? "");
  }
  return null;
}

/** Inglês de uma frase ou de um nome; o próprio texto quando não há tradução. */
function paraIngles(texto) {
  if (typeof texto !== "string") return texto;
  return traduzir(texto) || termo(texto) || texto;
}
/** No idioma do pedido: em inglês só se o aparelho estiver em inglês. */
const noIdioma = (texto, req) => (idiomaDoPedido(req) === "en" ? paraIngles(texto) : texto);

/** Entrada do diário com o inglês ao lado (textoEn, resEn), só nas linhas que o servidor escreve. */
function entradaEmIngles(e) {
  if (!e || typeof e !== "object" || e.tipo === "narr") return e;
  // prêmios da batalha: a linha já vem pronta em inglês, junto com os dados do cartão
  const pronto = e.dados && typeof e.dados === "object" && e.dados.premios && e.dados.premios.textoEn;
  if (typeof pronto === "string" && pronto) { e.textoEn = pronto; return e; }
  const t = traduzir(e.texto);
  if (t && t !== e.texto) e.textoEn = t;
  const r = e.res ? traduzir(e.res) : null;
  if (r && r !== e.res) e.resEn = r;
  return e;
}

// ───────────────────────────── Temas ─────────────────────────────

const TEMAS_EN = {
  surpresa: ["Surprise", "The Game Master picks", "The Game Master draws one of the themes for you."],
  classico: ["Classic Fantasy", "Inspired by D&D", "Dungeons, dragons and taverns full of rumors."],
  "escola-magia": ["School of Magic", "Inspired by Harry Potter", "A castle school, rival houses and a forbidden secret."],
  "grande-jornada": ["The Great Journey", "Inspired by The Lord of the Rings", "A fellowship, a dangerous artifact and a dark lord."],
  tronos: ["Thrones and Treachery", "Inspired by Game of Thrones", "Noble houses, fragile alliances and daggers in the dark."],
  "horror-cosmico": ["Cosmic Horror", "Inspired by Lovecraft", "Cults, coastal villages and truths that drive you mad."],
  piratas: ["Pirate Seas", "Inspired by Pirates of the Caribbean", "Ships, cursed treasure and mutinies on the high seas."],
  faroeste: ["Weird West", "Inspired by Red Dead and Deadlands", "Gunslingers, ghost towns and pacts in the desert."],
  cyberpunk: ["Neon and Chrome", "Inspired by Cyberpunk and Blade Runner", "Megacorporations, implants and neon rain."],
  "opera-espacial": ["Space Opera", "Inspired by Star Wars", "Starships, galactic empires and a mysterious force."],
  "terra-devastada": ["Wasteland", "Inspired by Fallout and Mad Max", "Survivors, radiation and convoys in the badlands."],
  "londres-vapor": ["Steam London", "Inspired by Sherlock Holmes", "Fog, gears and impossible crimes."],
  olimpo: ["Heroes of Olympus", "Inspired by Greek mythology", "Fickle gods, monsters and prophecies."],
  "saga-viking": ["Viking Saga", "Inspired by Norse mythology", "Longships, frost giants and Ragnarök lurking."],
  samurais: ["Age of Samurai", "Inspired by feudal Japan", "Honor, warring clans and yokai spirits."],
  "lendas-brasil": ["Legends of Brazil", "Inspired by Brazilian folklore", "Saci, Curupira, Iara and a forest that has an owner."],
  "misterio-mansao": ["Mansion Mystery", "Inspired by Agatha Christie", "A crime, a storm and everyone is a suspect."],
  "ultimos-de-pe": ["The Last Ones Standing", "Inspired by The Walking Dead", "The walking dead, shelters and hard choices."],
  "herois-mascarados": ["Masked Heroes", "Inspired by superhero comics", "Powers, secret identities and a genius villain."],
  "contos-sombrios": ["Dark Tales", "Inspired by the Brothers Grimm", "Enchanted forests, witches and ancient curses."],
  "tavola-redonda": ["The Round Table", "Inspired by the legends of King Arthur", "Knights, the Grail and Merlin's magic."],
};
const DURACOES_EN = {
  curta: ["One night", "A complete adventure in about 2 hours."],
  campanha: ["Campaign", "A long story, for several sessions."],
};

/** Tema público ({ id, nome, inspiracao, resumo, icone }) em inglês. */
function temaEmIngles(t) {
  const en = TEMAS_EN[t?.id];
  return en ? { ...t, nome: en[0], inspiracao: en[1], resumo: en[2] } : t;
}
function duracaoEmIngles(d) {
  const en = DURACOES_EN[d?.id];
  return en ? { ...d, nome: en[0], resumo: en[1] } : d;
}
/** Os nomes do tema (contrato nomes do tema) em inglês, montados sobre os do português. */
function nomesDoTemaEmIngles(id, pt) {
  return require("./nomes-temas-en").montarEn(id, pt) || pt;
}

/**
 * Inglês dos nomes que aparecem nas fichas, no combate e no mapa de uma mesa: { "Poção de cura": "Healing potion", ... }.
 * O app usa para mostrar itens, ataques, magias e descrições sem trocar o nome guardado.
 */
function termosDaMesa(fichas = [], extras = []) {
  const saida = {};
  const pegar = (s) => {
    if (typeof s !== "string" || !s.trim() || s in saida) return;
    const en = termo(s) || traduzir(s);
    if (en && en !== s) saida[s] = en;
  };
  for (const f of fichas) {
    if (!f || typeof f !== "object") continue;
    for (const k of ["raca", "classe", "sexo"]) pegar(f[k]);
    for (const p of f.pericias || []) pegar(p);
    for (const a of f.ataques || []) { pegar(a?.nome); pegar(a?.descricao); }
    for (const m of f.magias || []) { pegar(m?.nome); pegar(m?.descricao); }
    for (const i of f.inventario || []) { pegar(i?.nome); pegar(i?.descricao); pegar(i?.efeito); pegar(i?.raridade); }
    for (const v of Object.values(f.equipados || {})) pegar(v);
    for (const p of Object.values(f.pendencias || {})) for (const o of (p && p.opcoes) || []) { pegar(o?.nome); pegar(o?.descricao); }
    for (const s of f.status || []) pegar(typeof s === "string" ? s : s?.tipo === "em_chamas" ? "em chamas" : s?.tipo);
  }
  for (const s of extras) pegar(s);
  return saida;
}

/** Troca, no lugar, os campos de texto (só exibição) que tenham inglês conhecido. */
function trocar(lista, ...campos) {
  if (!Array.isArray(lista)) return;
  for (const o of lista) if (o && typeof o === "object") for (const c of campos) if (typeof o[c] === "string") o[c] = paraIngles(o[c]);
}
function creditosEmIngles(c) {
  if (!c || typeof c !== "object") return;
  trocar(c.pacotes, "nome"); trocar(c.pedidos, "nome"); trocar(c.extrato, "descricao");
}
/**
 * Respostas de telas com texto fixo do servidor, para o aparelho em inglês. Só campos que o app mostra e não
 * devolve ao servidor (a compra vai pelo id, a venda pela chave `item`, o ponto de salvamento pelo id).
 */
function respostaEmIngles(caminho, corpo) {
  try {
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return corpo;
    const c = String(caminho || "");
    if (/^\/api\/mesa\/[^/]+\/loja$/.test(c)) { trocar(corpo.itens, "nome", "descricao"); trocar(corpo.vender, "nome"); }
    if (/^\/api\/mesa\/[^/]+\/cronica$/.test(c)) trocar(corpo.marcos, "texto");
    if (Array.isArray(corpo.salvamentos)) trocar(corpo.salvamentos, "rotulo");
    if (corpo.epilogo && typeof corpo.epilogo === "object") trocar(corpo.epilogo.personagens, "destino");
    if (c === "/api/user/mesas" && Array.isArray(corpo.mesas)) for (const m of corpo.mesas) if (TEMAS_EN[m?.tema]) m.temaNome = TEMAS_EN[m.tema][0];
    if (c.startsWith("/api/conta/creditos")) { creditosEmIngles(corpo); creditosEmIngles(corpo.creditos); if (corpo.pedido) trocar([corpo.pedido], "nome"); }
    if (corpo.arco && typeof corpo.arco === "object") trocar([corpo.arco], "nomeAto", "objetivo");
  } catch (e) { console.error("[ingles]", e.message); }
  return corpo;
}

// ───────────────────────────── Teste: sobrou português? ─────────────────────────────

const PALAVRAS_PT = /\b(não|você|vocês|seu|sua|está|são|já|também|então|até|após|ação|ações|vez|turno|turnos|ouro|nível|arma|armas|magia|magias|errou|acertou|sofre|recupera|cai|foge|de dano|pontos? de vida|mesa|personagem|ficha|aventura|combate|rolagem|inimigo|inimigos|escolha|escolher|grupo|dano|casa|casas|vida|tema|Mestre)\b|[ãõç]/i;
/** Para os testes: o texto parece ter português? */
const temPortugues = (s) => typeof s === "string" && PALAVRAS_PT.test(s);

module.exports = {
  idiomaDoPedido, ehEn, chave, termo, termoOu, traduzir, paraIngles, noIdioma, entradaEmIngles,
  TEMAS_EN, DURACOES_EN, temaEmIngles, duracaoEmIngles, nomesDoTemaEmIngles, termosDaMesa, temPortugues, respostaEmIngles, FRASES,
};
