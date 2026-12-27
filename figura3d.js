"use strict";
/**
 * Mapa 3D da TV: que corpo, que armas e que cenário a tela mostra. Só escolhe o desenho: não muda regra nenhuma.
 *  - figuraDoHeroi(f): corpo do jogador pela raça, classe, sexo e armas da ficha; cabelo, barba e pele saem do conceito
 *    que o jogador escreveu, quando ele os cita (vão só essas palavras-chave, nunca o texto).
 *  - figuraDoInimigo(i): corpo do inimigo pelo tipo e pelo nome. Criatura sem modelo (lobo, robô, dragão, esqueleto...)
 *    vira { raca: null }: a TV mostra a peça com o retrato dela.
 *  - cenario3d(mapa, ambiente, periodo, clima): lugar (floresta, cidade, taverna, masmorra) e hora ou tempo.
 */
const C = require("./catalogo");
const AN = require("./animacoes");
const AMB = require("./ambiente-musica");

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const RACA = { Humano: "humano", "Anão": "anao", Elfo: "elfo", Halfling: "halfling", "Meio-orc": "meioorc", Orc: "orc", Draconato: "draconato", Gnomo: "gnomo", Infernal: "infernal" };
const CLASSE = { Guerreiro: "guerreiro", Ladino: "ladino", Mago: "mago", "Clérigo": "clerigo", "Artífice": "artifice", Monge: "monge" };
const ARMA_DA_CLASSE = { guerreiro: "espada", ladino: "adagas", mago: "cajado", clerigo: "maca", artifice: "martelo", monge: "punhos" };
/** Desenho de cada arma do catálogo (nome mecânico). */
const ARMA = {
  "Adaga": "adaga", "Azagaia": "lanca", "Bordão": "bordao", "Clava": "maca", "Clava grande": "porrete", "Foice curta": "adaga", "Lança": "lanca", "Maça": "maca", "Machadinha": "machado", "Martelo leve": "martelo",
  "Manoplas": "punhos", "Arco curto": "arco", "Besta leve": "besta", "Dardo": "arremesso", "Funda": "arremesso", "Shuriken": "arremesso", "Alabarda": "lanca", "Chicote": "adaga", "Cimitarra": "espada", "Espada curta": "espada",
  "Espada grande": "espadona", "Espada longa": "espada", "Glaive": "lanca", "Maça estrela": "maca", "Machado de batalha": "machado", "Machado grande": "machado", "Malho": "martelo", "Mangual": "maca", "Martelo de guerra": "martelo",
  "Picareta de guerra": "martelo", "Pique": "lanca", "Rapieira": "espada", "Tridente": "lanca", "Arco longo": "arco", "Besta de mão": "besta", "Besta pesada": "besta", "Pistola": "pistola", "Mosquete": "mosquete",
};

/** O que o conceito diz da aparência. Só devolve o que reconheceu. */
function aparencia(conceito) {
  const t = chave(conceito), r = {}; if (!t) return r;
  const tem = (re) => re.test(t);
  if (tem(/\b(ruiv[oa]s?|cabelos? (vermelh|cor de fogo|laranj)\w*|red hair|redhead|ginger)\b/)) r.corCabelo = "#b8401f";
  else if (tem(/\b(loir[oa]s?|cabelos? dourados?|blond\w*)\b/)) r.corCabelo = "#e0b964";
  else if (tem(/\b(grisalh[oa]s?|cabelos? (brancos?|prateados?|cinzas?)|(white|silver|gr[ae]y) hair)\b/)) r.corCabelo = "#d3d6da";
  else if (tem(/\b(cabelos? (pretos?|negros?|escuros?)|(black|dark) hair)\b/)) r.corCabelo = "#2a1d13";
  else if (tem(/\b(cabelos? castanhos?|brown hair)\b/)) r.corCabelo = "#6a4022";
  if (tem(/\b(carec[ao]s?|calv[ao]s?|bald)\b/)) r.cabelo = "careca";
  else if (tem(/\b(cabec[ao] raspad[ao]|cabelos? raspados?|shaved head)\b/)) r.cabelo = "raspado";
  else if (tem(/\b(coques?|hair buns?)\b/)) r.cabelo = "coques";
  else if (tem(/\b(cabelos? (\w+ )?(longos?|compridos?)|trancas?|long (\w+ )?hair|braids?)\b/)) r.cabelo = "longo";
  else if (tem(/\b(cabelos? (\w+ )?curtos?|short (\w+ )?hair)\b/)) r.cabelo = "curto";
  if (tem(/\b(sem barba|imberbe|clean.?shaven|beardless)\b/)) r.barba = "nenhuma";
  else if (tem(/\b(barbud[oa]|barbas? (\w+ )?(longas?|compridas?|grandes?|trancadas?)|long (\w+ )?beard)\b/)) r.barba = "longa";
  else if (tem(/\b(barbas?|cavanhaque|beard(ed)?|goatee)\b/)) r.barba = "curta";
  if (tem(/\b(pele (negra|escura|retinta)|(homem|mulher) negr[oa]|dark skin(ned)?|black skin)\b/)) r.pele = 3;
  else if (tem(/\b(pele (morena|parda|bronzeada)|moren[oa]|tan(ned)? skin)\b/)) r.pele = 2;
  else if (tem(/\b(pele (clara|branca|palida)|palid[oa]|(fair|pale) skin)\b/)) r.pele = 0;
  return r;
}

const daMao = (lista) => (lista && lista[0] ? lista[0].arma.nome : null);
/** Corpo do jogador. `armas`: R.armasPorConjunto(f) = { corpo: [{ arma }], distancia: [{ arma }] }. */
function figuraDoHeroi(f, armas = {}) {
  const classe = CLASSE[f.classe] || "guerreiro", a = ARMA[daMao(armas.corpo)], b = ARMA[armas.corpo?.[1]?.arma?.nome], longe = ARMA[daMao(armas.distancia)];
  let corpo = a || ARMA_DA_CLASSE[classe];
  if (a && b) corpo = a === "adaga" && b === "adaga" ? "adagas" : a === "espada" && ["espada", "adaga"].includes(b) ? "espadas" : a;
  if (classe === "mago" && (!a || a === "bordao")) corpo = "cajado";
  const eq = f.equipados && typeof f.equipados === "object" ? f.equipados : {};
  const r = { raca: RACA[f.raca] || "humano", sexo: f.sexo === "Feminino" ? "F" : "M", classe, corpo, ...(longe ? { distancia: longe } : {}), ...aparencia(f.conceito) };
  if (longe && !a && classe !== "mago") r.prefere = "distancia";
  if (/escudo|broquel|rodela|pavese|shield/.test(chave(eq.maos))) r.escudo = true;
  if (eq.cabeca) r.elmo = true;
  if (r.raca === "draconato" && f.linhagem) r.linhagem = f.linhagem;
  return r;
}

const p = (s) => new RegExp(`\\b(${s})`);
// criaturas que não têm corpo de gente: ficam com o retrato, mesmo com outra palavra no nome ("cavaleiro esqueleto")
const SEM_CORPO = p("robos?\\b|robot|dro(i|o)de|droid|androide?s?\\b|drones?\\b|torretas?|turret|mech\\b|ciborgue|cyborg|automat|golem|constructo|esquelet|skelet|espect|fantasma|ghost|apari[cs]|assombra|espirit|spirit|elemental|sombra|shadow|lobis|lobo|loba|wol[fv]|cao\\b|caes\\b|cachorr|hound|dogs?\\b|rat(o|a|os|azana)s?\\b|rats?\\b|aranh|spider|serp|cobra|snake|vibora|urso|bear|tigre|tiger|leao|lion|javali|boar|corvo|crow|raven|morceg|bats?\\b|escorpi|scorpi|formiga|abelha|vespa|inseto|besouro|crocodil|jacare|tubar|polvo|kraken|lagart|dragao|dragoes|dragon|drag[ao]\\b|draco\\b|wyvern|wyrm|hidra|hydra|grifo|harpia|quimera|chimera|manticora|basilisco|gosma|ooze|slime|gelatin|cubo|planta|trepadeira|treant|ent\\b|cogumelo|fungo|mimic|observador|beholder|centauro|minotaur|gargul|gargoyle|lich\\b|mumia|mummy|enxame|swarm|verme|worm|alien|besta-fera|fera\\b|beast|tanque|nave\\b|cavalo|sereia|triton|sahuagin|sapo|bullywug");
const INIMIGOS = [
  [p("goblins?\\b|kobolds?\\b|gremlins?\\b|gnolls?\\b"), { raca: "goblin", corpo: "garras" }],
  [p("diabrete|imps?\\b|quasit|capeta|diabinho"), { raca: "diabrete", corpo: "garras" }],
  [p("demoni|demon|diabo|devil|balor"), { raca: "diabrete", corpo: "garras", escala: 1.55 }],
  [p("zumbi|zombie|carnical|ghoul|morto-vivo|mortos-vivos|undead|cadaver|corpse|infectad|afogad|errante|mordedor"), { raca: "humano", classe: "bruto", corpo: "garras", zumbi: true, barba: "nenhuma" }],
  [p("trolls?\\b|ogr[oe]s?\\b|gigante|giant|ciclope|cyclop"), { raca: "troll", classe: "bruto", corpo: "porrete" }],
  [p("(meio-?|half-?)orc"), { raca: "meioorc", classe: "bruto", corpo: "machado" }],
  [p("hobgoblin|bugbear"), { raca: "orc", classe: "guerreiro", corpo: "espada" }],
  [p("orcs?\\b|uruk|orog"), { raca: "orc", classe: "bruto", corpo: "machado" }],
  [p("vampir"), { classe: "ladino", corpo: "espada", palido: true, barba: "nenhuma" }],
  [p("mag[oa]s?\\b|feiticeir|brux[oa]|necromante|necromancer|warlock|conjurador|ilusionista|encantador|arcanista|wizard|witch|sorcer|mage\\b|cultist|xama|shaman"), { classe: "mago", corpo: "cajado" }],
  [p("sacerdot|clerig|cleric|padre|priest|acolit|acolyte|inquisidor|templari|druid"), { classe: "clerigo", corpo: "maca" }],
  [p("monge|monk|lutador|pugilista|boxeador|brawler|ninja"), { classe: "monge", corpo: "punhos" }],
  [p("barbar[oa]|barbarian|selvagem|canibal|brutamonte|bruto\\b|lenhador|berserk|carrasco|executioner|viking|jarl"), { classe: "bruto", corpo: "machado" }],
  [p("lad(rao|roes|ra)|thief|assassin|bandid|bandit|salteador|gatun|espia|espiao|spy|contrabandista|capanga|gangster|malandro|batedor|scout|ladin|rogue|fora-da-lei|outlaw|saquead|raider"), { classe: "ladino", corpo: "adagas" }],
  [p("pirat|corsari|bucaneir|marujo|marinheir|sailor|cangaceir|jagunc"), { classe: "ladino", corpo: "espada" }],
  [p("arqueir|archer|cacador|hunter|ranger|besteir|crossbow|atirador|pistoleir|gunslinger|franco-atirador|sniper"), { classe: "ladino", corpo: "adaga" }],
  [p("guarda|guard\\b|soldad|soldier|cavaleir|knight|guerreir|warrior|capita|captain|sentinela|mercenar|legionari|samurai|gladiador|paladin|xerife|sheriff|policia|agente|vigia|escudeir|comandante|general\\b|tenente|sargento|lanceir|espadachim|swords|duelista|seguranca|rei\\b|rainha|principe|baro[na]|lorde?\\b|senhor da guerra|tirano"), { classe: "guerreiro", corpo: "espada", elmo: true }],
  [p("aldea|aldeo|campones|villager|peasant|fazendeir|taverneir|mercador|merchant|ferreir|operari|minerador|mineir|cientista|doutor|engenheir|homem|mulher|humano|humana|human\\b"), { classe: "artifice", corpo: "porrete" }],
];
const POVO = [[p("drow|elf[oa]s?\\b|elf\\b|elfic|elv"), "elfo"], [p("an(ao|oes|a)\\b|dwarf|dwarv|duergar"), "anao"], [p("halfling|hobbit|pequenino"), "halfling"], [p("gnom"), "gnomo"], [p("draconat|dragonborn"), "draconato"], [p("infernal\\b|tiefling"), "infernal"]];
const FEMININO = p("feiticeira|bruxa|maga\\b|sacerdotisa|ladra\\b|assassina|guerreira|capita\\b|arqueira|cacadora|rainha|elfa|ana\\b|orquisa|princesa|baronesa|senhora|dama|mulher|vampira|soldada|necromanta|cavaleira|bandida|mercenaria|camponesa|aldea\\b|witch|priestess|queen|sorceress|huntress|woman");
const ARMA_LONGE = { tiro: "pistola", virote: "besta", flecha: "arco", arremesso: "arremesso", pedra: "arremesso", orbe: "cajado" };

/** Corpo do inimigo, pelo tipo da criatura e pelo nome. `{ raca: null }` = a peça com o retrato. */
function figuraDoInimigo(i = {}) {
  const t = chave(`${i.tipo || ""} ${i.nome || ""}`), grande = p("dragao|dragon|golem|gigante|giant|hidra|hydra|kraken|colosso|treant|tanque").test(t) ? { escala: 1.4 } : {};
  if (SEM_CORPO.test(t)) return { raca: null, ...grande };
  const povo = POVO.find(([re]) => re.test(t)), base = INIMIGOS.find(([re]) => re.test(t));
  if (!base && !povo) return { raca: null, ...grande };
  const r = { raca: "humano", classe: "guerreiro", corpo: "espada", ...(base ? base[1] : {}) };
  if (povo && r.raca === "humano" && !r.zumbi) r.raca = povo[1];
  r.sexo = FEMININO.test(t) ? "F" : "M";
  if (i.alcance === "distancia" && r.corpo !== "cajado") { const g = AN.golpeDoInimigo(i), l = ARMA_LONGE[g.forma]; if (l === "cajado") r.corpo = "cajado"; else if (l) { r.distancia = l; r.prefere = "distancia"; } }
  return r;
}

const DENTRO = /\b(taverna|estalagem|hospedaria|bar|saloon|cantina|botequim|salao|cozinha|sala|quarto|casa|casarao|mansao|biblioteca|celeiro|armazem|adega|navio|barco|conves|cabine|chale|cabana|tavern|inn|pub|hall|room|kitchen|house|mansion|library|barn|warehouse|ship|deck|cabin)\b/;
const FORTE = /\b(castelo|templo|corredor|camara|fortaleza|torre|santuario|mosteiro|prisao|cela|laboratorio|nave|estacao|bunker|metro|subsolo|deposito|fabrica|hangar|tunel|castle|temple|corridor|chamber|fortress|tower|shrine|prison|lab|laboratory|station|factory|spaceship|vault)\b/;
const RUA = /\b(rua|ruas|beco|praca|cidade|vila|vilarejo|aldeia|mercado|feira|cais|porto|bairro|patio|ponte|telhado|muralha|arena|coliseu|cemiterio|street|alley|square|city|town|village|market|docks?|harbou?r|courtyard|bridge|rooftop|wall|cemetery|graveyard)\b/;
/** Lugar e tempo do mapa 3D. */
function cenario3d(mapa, ambiente, periodo = "", clima = "") {
  const t = chave(`${mapa?.descricao || ""} ${(Array.isArray(mapa?.terreno) ? mapa.terreno : []).map((x) => x?.nome || "").join(" ")}`), a = AMB.ambienteValido(ambiente || AMB.ambienteDoCombate(mapa));
  const d = chave(mapa?.descricao || t);
  const lugar = a === "masmorra" || a === "floresta" ? a : a === "taverna" ? (RUA.test(d) && !/\b(taverna|estalagem|saloon|cantina|tavern|inn|pub)\b/.test(d) ? "cidade" : DENTRO.test(t) ? "taverna" : "cidade") : FORTE.test(d) ? "masmorra" : DENTRO.test(d) ? "taverna" : RUA.test(d) ? "cidade" : "floresta";
  const noite = periodo === "noite" || periodo === "madrugada", c = chave(clima), tudo = `${c} ${d}`;
  let hora;
  if (lugar === "taverna") hora = /\b(fumaca|incendi|smoke)/.test(d) ? "fumaca" : periodo === "manha" || periodo === "tarde" ? "claro" : "penumbra";
  else if (lugar === "masmorra") hora = /\b(nevoa|neblina|umid|pantan|mofo|fog|mist)/.test(d) ? "nevoa" : "escuro";
  else hora = /\b(chuv|tempestade|temporal|garoa|tormenta|aguaceiro|rain|storm|drizzle)/.test(tudo) ? "chuva" : noite ? "noite" : /\b(nevoa|neblina|nevoeir|brum|nublad|encobert|fog|mist|overcast|cloud)/.test(tudo) ? "nevoa" : "dia";
  return { lugar, clima: hora };
}

module.exports = { figuraDoHeroi, figuraDoInimigo, cenario3d, aparencia, ARMA };
