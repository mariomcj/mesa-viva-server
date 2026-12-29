"use strict";
/**
 * Mapa 3D da TV: que corpo, que armas e que cenário a tela mostra. Só escolhe o desenho: não muda regra nenhuma.
 *  - figuraDoHeroi(f): corpo do jogador pela raça, classe, sexo e armas da ficha; cabelo, barba e pele saem do conceito
 *    que o jogador escreveu, quando ele os cita (vão só essas palavras-chave, nunca o texto). O que ele escolheu em
 *    "Aparência no mapa 3D" da ficha (f.aparencia) vale mais que o conceito.
 *    `nomes` leva o nome mecânico de cada arma na mão, para o desenho dela; `tipoEscudo`, o do escudo.
 *    `raridades`: a raridade do que está em uso, para o brilho de cada peça ({ corpo, outra, distancia: armas; cabeca, peito,
 *    maos, pernas, pes, amuleto: peças }). O que é comum não entra. `companheiro`: { bicho, cor?, raridade? }.
 *  - figuraDoInimigo(i): corpo do inimigo pelo tipo e pelo nome. Bicho e máquina vão em `criatura` (um modelo de
 *    public/mapa3d/criaturas/); esqueleto, fantasma e minotauro são corpos de gente transformados. O que ainda não tem
 *    modelo (urso, harpia...) vira { raca: null }: a TV mostra a peça com o retrato.
 *  - cenario3d(mapa, ambiente, periodo, clima): lugar (floresta, cidade, taverna, masmorra) e hora ou tempo.
 */
const C = require("./catalogo");
const AN = require("./animacoes");
const AMB = require("./ambiente-musica");
const { aparenciaValida } = require("./aparencia");
const EQ = require("./equipamentos");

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

/** O bicho que acompanha o herói, pela peça vestida no espaço do companheiro. Peça antiga: a primeira palavra do nome que casar diz qual é. */
const BICHO_DA_PECA = { "Corvo treinado": "corvo", "Cão de caça": "cao", "Gato preto": "gato", "Fogo-fátuo": "fatuo", "Coruja": "coruja", "Falcão": "falcao", "Robô ajudante": "robo", "Bicho de estimação": "furao" };
const BICHO_DO_NOME = [
  [/\b(lob[oa])\b/, "lobo"], [/\b(drone)\b/, "drone"], [/\b(fad(a|inha))\b/, "fada"], [/\b(rat(o|inho))\b/, "rato"], [/\b(papagaio)\b/, "papagaio"], [/\b(pombo)\b/, "pombo"], [/\b(maca(co|quinho)|sagui)\b/, "macaco"], [/\b(sapo)\b/, "sapo"],
  [/\b(lagart(o|ixa)|calango)\b/, "lagarto"], [/\b(serpente|cobra)\b/, "cobra"], [/\b(raposa)\b/, "raposa"], [/\b(esquilo)\b/, "esquilo"], [/\b(cavalo|egua|mula|burro|ponei|jumento)\b/, "cavalo"], [/\b(morcego)\b/, "morcego"], [/\b(tartaruga)\b/, "tartaruga"], [/\b(tatu)\b/, "tatu"],
];
const COR_DO_BICHO = [[/\b(branc[oa]|albin[oa]|alv[oa])\b/, "#e9e4da"], [/\b(pret[oa]|negr[oa])\b/, "#2a272b"], [/\b(cinza|cinzent[oa]|prateado|prateada)\b/, "#8b8d92"], [/\b(laranja|ruiv[oa]|avermelhad[oa])\b/, "#c9713a"], [/\b(marrom|castanh[oa]|caramelo)\b/, "#8a5a34"]];
function companheiroDe(peca) {
  if (!peca) return null; const nome = chave(peca.item.nome), base = BICHO_DA_PECA[peca.peca.base]; if (!base) return null;
  const outro = peca.peca.legado ? BICHO_DO_NOME.find(([re]) => re.test(nome)) : null, cor = peca.peca.legado ? COR_DO_BICHO.find(([re]) => re.test(nome)) : null;
  return { bicho: outro ? outro[1] : base, ...(cor ? { cor: cor[1] } : {}), ...(brilha(peca.item) ? { raridade: peca.item.raridade } : {}) };
}
const brilha = (item) => !!item && EQ.RARIDADES.indexOf(item.raridade) > 0;

const daMao = (lista) => (lista && lista[0] ? lista[0].arma.nome : null);
/** Corpo do jogador. `armas`: R.armasPorConjunto(f) = { corpo: [{ arma }], distancia: [{ arma }] }. */
function figuraDoHeroi(f, armas = {}) {
  const classe = CLASSE[f.classe] || "guerreiro", a = ARMA[daMao(armas.corpo)], b = ARMA[armas.corpo?.[1]?.arma?.nome], longe = ARMA[daMao(armas.distancia)];
  let corpo = a || ARMA_DA_CLASSE[classe];
  if (a && b) corpo = a === "adaga" && b === "adaga" ? "adagas" : a === "espada" && ["espada", "adaga"].includes(b) ? "espadas" : a;
  if (classe === "mago" && (!a || a === "bordao")) corpo = "cajado";
  const eq = f.equipados && typeof f.equipados === "object" ? f.equipados : {};
  const r = { raca: RACA[f.raca] || "humano", sexo: f.sexo === "Feminino" ? "F" : "M", classe, corpo, ...(longe ? { distancia: longe } : {}), ...aparencia(f.conceito) };
  const escolhas = aparenciaValida(f.aparencia); if (Object.keys(escolhas).length) r.escolhas = escolhas;   // por cima do automático, sem mexer no resto
  if (longe && !a && classe !== "mago") r.prefere = "distancia";
  // o desenho de cada arma: cimitarra, rapieira e espada longa têm o mesmo golpe, mas não a mesma cara
  const nomes = { ...(a && corpo !== "cajado" ? { corpo: daMao(armas.corpo) } : {}), ...(corpo === "adagas" || corpo === "espadas" ? { outra: armas.corpo?.[1]?.arma?.nome } : {}), ...(longe ? { distancia: daMao(armas.distancia) } : {}) };
  if (corpo === "adagas" && !a) delete nomes.outra;
  if (Object.keys(nomes).length) r.nomes = nomes;
  const maos = chave(eq.maos);
  if (/escudo|broquel|rodela|paves|shield/.test(maos)) { r.escudo = true; const t = /broquel|rodela|buckler/.test(maos) ? "broquel" : /paves|torre|corpo inteiro|tower/.test(maos) ? "paves" : null; if (t) r.tipoEscudo = t; }
  if (eq.cabeca) r.elmo = true;
  if (r.raca === "draconato" && f.linhagem) r.linhagem = f.linhagem;
  // o brilho de cada peça pela raridade e o bicho que anda ao lado
  const vest = EQ.vestidas(f), raridades = {}, por = (onde, item) => { if (brilha(item)) raridades[onde] = item.raridade; };
  if (a) por("corpo", armas.corpo[0].item); if (corpo === "adagas" || corpo === "espadas") por("outra", armas.corpo?.[1]?.item); if (longe) por("distancia", armas.distancia[0].item);
  for (const v of vest) if (v.espaco !== "companheiro") por(v.espaco, v.item);
  if (Object.keys(raridades).length) r.raridades = raridades;
  const bicho = companheiroDe(vest.find((v) => v.espaco === "companheiro")); if (bicho) r.companheiro = bicho;
  return r;
}

const p = (s) => new RegExp(`\\b(${s})`);
// criaturas com modelo próprio (public/mapa3d/criaturas/) ou com um corpo de gente transformado. A primeira que casar com o nome vale,
// e vem antes das pessoas: "cavaleiro esqueleto" é esqueleto. `null` = a peça com o retrato (ainda sem modelo).
const lobo = { criatura: "lobo" }, cao = { criatura: "cao" }, inseto = { criatura: "inseto" }, cobra = { criatura: "cobra" };
const gente = (x) => ({ raca: "humano", classe: "guerreiro", corpo: "garras", barba: "nenhuma", ...x });
const CRIATURAS = [
  // pelo nome inteiro primeiro: palavras que enganam
  [p("mula[- ]sem[- ]cabeca|headless mule"), { criatura: "cavalo", semCabeca: true, arde: true, cor: "#4a342a" }],
  [p("cavaleir\\w* sem cabeca|headless horseman"), gente({ corpo: "espada", oco: true })],
  [p("boitata"), { criatura: "cobra", arde: true, cor: "#d0662a", brilho: "#ff6a1a", escala: 1.35 }],
  [p("cuca\\b"), { raca: "draconato", classe: "mago", corpo: "cajado", linhagem: "veneno", sexo: "F" }],
  [p("bonec[oa]|marionete|fantoche|espantalho|doll|puppet|scarecrow"), { raca: "halfling", classe: "artifice", corpo: "adaga", palido: true, barba: "nenhuma" }],
  [p("armadura (encantad|animad|viv|amaldicoad|assombrad|vazi)|(animated|enchanted|haunted|living) armou?r|helmed horror"), gente({ corpo: "espada", elmo: true, oco: true })],
  [p("enxame|swarm|nuvem de (insetos|vespas|moscas)"), (t) => (/morceg|\bbat/.test(t) ? { criatura: "morcego", grupo: "enxame" } : /\brat|roedor/.test(t) ? { criatura: "rato", grupo: "enxame" } : /aranh|spider/.test(t) ? { criatura: "aranha", grupo: "enxame" } : { criatura: "vespa", grupo: "enxame" })],
  [p("lobis|werewol|licantrop|lycan"), { criatura: "lobo", cor: "#4b4038", escala: 1.4 }],
  [p("(lob[oa]|wol[fv]\\w*) (atroz|gigante|alfa|das sombras|negr\\w)|(dire|winter|shadow|alpha|giant) wolf|worg|warg|vargr|fenrir"), { criatura: "lobo", cor: "#55555c", escala: 1.35 }],
  [p("lob[oa]s?\\b|wol(f|ves)\\b|alcateia"), lobo],
  [p("cerbero|cerberus"), { criatura: "cao", cor: "#3a2622", grupo: "cabecas", escala: 1.5 }],
  [p("(cao|cachorr\\w+|hound) (do inferno|infernal)|hell ?hound"), { criatura: "cao", cor: "#4a1d14", arde: true, escala: 1.25 }],
  [p("(cao|caes|cadela|cachorr\\w+|dogs?) (infectad|zumbi|podre|morto|mutante|raivos|doente)|(zombie|infected|rabid|undead) (dog|hound)"), { criatura: "cao", cor: "#74805a" }],
  [p("cao\\b|caes\\b|cadela|cachorr|mastim|dogs?\\b|hounds?\\b|mastiff"), cao],
  [p("coiotes?\\b|coyote|chaca[il]|jackal|hiena|hyena"), { criatura: "raposa", cor: "#8f7d63" }],
  [p("raposa|fox(es)?\\b|kitsune"), { criatura: "raposa" }],
  [p("minotaur"), { raca: "minotauro", classe: "bruto", corpo: "machado", barba: "nenhuma" }],
  [p("onis?\\b"), { raca: "oni", classe: "bruto", corpo: "porrete", barba: "nenhuma" }],
  [p("tour[oa]s?\\b|boi\\b|bois\\b|bufalo|bisao|bull\\b|bison|buffalo|gorgon"), { criatura: "touro" }],
  [p("cavalos?\\b|egua|corcel|garanhao|horses?\\b|steed|pesadelo equino|nightmare"), { criatura: "cavalo" }],
  [p("rat(o|a|os|azana|azanas)\\b|rats?\\b|roedor|camundong|wererat"), (t) => ({ criatura: "rato", ...(/gigante|giant|atroz|dire/.test(t) ? { escala: 1.6 } : {}) })],
  [p("tartaruga|caranguej|siri\\b|crab|lagosta|lobster"), (t) => (/tartaruga/.test(t) ? null : { criatura: "caranguejo", ...(/gigante|giant/.test(t) ? { escala: 1.4 } : {}) })],
  [p("aranh|spider|tarantula|aracnid|arachnid|drider"), (t) => ({ criatura: "aranha", ...(/gigante|giant|rainha|queen/.test(t) ? { escala: 1.3 } : {}) })],
  [p("hidra|hydra"), { criatura: "cobra", grupo: "cabecas", escala: 1.5 }],
  [p("serpente (gigante|marinha)|sucuri|anaconda|giant (snake|serpent)"), { criatura: "cobra", escala: 1.45 }],
  [p("cobras?\\b|cascave|serpent|snakes?\\b|vibora|viper|naja|jiboia|rattler|naga\\b"), cobra],
  [p("vespa|abelh|marimbond|mosquit|mosca|wasp|hornet|\\bbees?\\b|stirge"), (t) => ({ criatura: "vespa", ...(/gigante|giant/.test(t) ? { escala: 1.4 } : {}) })],
  [p("horror(es)? alad|winged horror|byakhee|noturn[oa] descarnad|nightgaunt"), { criatura: "morcego", cor: "#4c3f5c", escala: 1.5 }],
  [p("morceg|bats?\\b"), { criatura: "morcego" }],
  [p("barata|cockroach|roach|besour|beetle|inset|insect|formiga|ants?\\b|escorpi|scorpi|centopeia|centipede|louva-?deus|mantis|gafanhot|ankheg|umber"), (t) => ({ ...inseto, ...(/barata|roach/.test(t) ? { cor: "#6e452c" } : {}), ...(/gigante|giant/.test(t) ? { escala: 1.35 } : {}) })],
  [p("alienigena|aliens?\\b|extraterrestre|xeno"), { criatura: "inseto", cor: "#5d7f6a", escala: 1.6 }],
  [p("dragao|dragoes|dragon\\b|dragons\\b|drag[ao]\\b|draco\\b|wyvern|wyrm|serpe\\b|drake\\b"), (t) => ({ criatura: "dragao", escala: /filhote|jovem|wyrmling|young|baby|drake/.test(t) ? 1 : 1.4, ...(/vermelh|fogo|red\b|fire/.test(t) ? { cor: "#b0523c" } : /azul|gelo|branc|blue|white|ice|frost/.test(t) ? { cor: "#7fa2c4" } : /verde|green|veneno/.test(t) ? { cor: "#6a9455" } : /negr|pret|sombra|black|shadow/.test(t) ? { cor: "#4a474f" } : /dourad|ouro|gold|bronze/.test(t) ? { cor: "#c79a45" } : {}) })],
  [p("golem|constructo|colosso|elemental|gigante de (pedra|gelo|fogo)|stone giant"), (t) => (/\b(ar|vento|air|wind)\b/.test(t) ? gente({ classe: "clerigo", efeito: "fantasma" }) : { criatura: "golem", escala: 1.2, ...(/fogo|lava|magma|fire/.test(t) ? { arde: true } : /gelo|agua|ice|frost|water/.test(t) ? { cor: "#7fb2d8" } : /barro|argila|carne|areia|clay|flesh|sand/.test(t) ? { cor: "#a07a58" } : {}) })],
  [p("arvore|treant|ent\\b|entes?\\b|curupira de madeira|planta|trepadeira|raizes|vinha\\b|shambling|tree\\b|plant\\b|curandeira de galhos"), { criatura: "arvore" }],
  [p("gosma|slimes?\\b|ooze|gelatin|cubo gelatinoso|gelatinous|pudim negro|pudding|ameba|geleia|bolha viva|blob"), (t) => ({ criatura: "gosma", ...(/negr|pret|black|sombra/.test(t) ? { cor: "#3a3a40" } : /vermelh|sangue|red\b|blood/.test(t) ? { cor: "#b04a3a" } : /azul|gelo|blue|ice/.test(t) ? { cor: "#4a86b0" } : {}) })],
  [p("tubar|sharks?\\b"), { criatura: "tubarao" }],
  [p("kraken|polvo|lula\\b|octopus|squid|tentacul|tentacle|cthulh|shoggoth"), (t) => ({ criatura: "tentaculo", ...(/^\W*(o |um )?tentac/.test(t) ? {} : { grupo: "bracos" }), ...(/kraken|cthulh/.test(t) ? { escala: 1.4 } : {}) })],
  [p("abomina[cts]|aberra[cts]"), { criatura: "tentaculo", grupo: "bracos", cor: "#5d6b4c" }],
  [p("profundos?\\b|deep ones?|sapo|sapos|r[ãa]s?\\b|frogs?\\b|toads?\\b|bullywug|homem-peixe|sahuagin|fishman"), { criatura: "sapo", escala: 1.25 }],
  [p("tiranossaur|t-?rex\\b|tyrannosaur"), { criatura: "trex", escala: 1.3 }],
  [p("dinossaur|dinosaur|raptor|velociraptor|lagart|lizard\\b|basilisc|reptil"), { criatura: "raptor" }],
  [p("torretas?|turrets?\\b|metralhadora automatica|canhao automatico"), { criatura: "torreta" }],
  [p("drones?\\b|sonda\\b|probe\\b"), { criatura: "drone" }],
  [p("tanque|tank\\b|mechs?\\b|mecha\\b|exoesquelet|exoskelet|robo gigante|giant robot|automato gigante"), { criatura: "mech", escala: 1.25 }],
  [p("(robo|droide?|dróide|androide?|robot) (aranha|sentinela|vigia|de limpeza|domestic)"), { criatura: "robo" }],
  [p("robos?\\b|robot|dro(i|o)de|droid|androide?s?\\b|automat|cyborg|ciborgue|maquina de guerra|war machine"), (t) => ({ criatura: /automat/.test(t) ? "mech" : "combate", ...(/automat/.test(t) ? { cor: "#b08a55" } : {}) })],
  [p("lich\\b|liche"), { raca: "esqueleto", classe: "mago", corpo: "cajado", manto: true, coroa: true, olhos: "#7dff9a" }],
  [p("draugr"), { raca: "esqueleto", classe: "guerreiro", corpo: "machado", manto: true }],
  [p("esquelet|skelet|caveir|ossada|esqueletic"), (t) => ({ raca: "esqueleto", classe: /mag[oa]|mage|wizard|feiticeir/.test(t) ? "mago" : "guerreiro", corpo: /mag[oa]|mage|wizard|feiticeir/.test(t) ? "cajado" : "espada", ...(/mag[oa]|mage|wizard|feiticeir/.test(t) ? { manto: true } : { escudo: true }) })],
  [p("mumia|mummy|mummies"), gente({ classe: "bruto", mumia: true })],
  [p("sombras?\\b|shadows?\\b|espectr|wraith|specter|spectre|nazgul|vulto|umbra"), (t) => (/^\W*(assassin|ladr|guard|cacador|mestre|lamina|cultist)/.test(t) ? undefined : gente({ classe: "clerigo", efeito: "sombra" }))],
  [p("fantasma|ghost|aparic|assombra|espirito|spirit\\b|alma penada|banshee|poltergeist|phantom|yurei|visagem"), gente({ classe: "clerigo", efeito: "fantasma" })],
  [p("gargul|gargoyle"), { raca: "diabrete", corpo: "garras", efeito: "pedra", escala: 1.25 }],
  [p("satir|satyr|faun"), { raca: "infernal", classe: "monge", corpo: "bordao", barba: "curta" }],
  [p("caipora|curupira|saci\\b"), { raca: "halfling", classe: "monge", corpo: "lanca", cabelo: "longo", corCabelo: "#b8401f", barba: "nenhuma" }],
  [p("fad[ao]s?\\b|fair(y|ies)|pixie|sprite|sidhe"), { raca: "elfo", classe: "mago", corpo: "cajado", escala: .8, sexo: "F" }],
  // ainda sem modelo: ficam com o retrato
  [p("urso|bear\\b|tigre|tiger|leao|leoa|lions?\\b|pantera|panther|onca|jaguar|javali|boar|porco|corvo|crow|raven|aguia|eagle|coruja|owl|crocodil|jacare|alligator|grifo|griffon|gryphon|hipogrif|harpia|harpy|harpies|quimera|chimera|manticor|esfinge|sphinx|cogumelo|fungo|mushroom|mimic|observador|beholder|centaur|enguia|verme|worms?\\b|besta-fera|feras?\\b|beasts?\\b|nave\\b|sereia|mermaid|triton|elefant|gorila|macaco|unicorn|pegaso|fenix|phoenix"), null],
];
const INIMIGOS = [
  [p("goblins?\\b|duendes?\\b|kobolds?\\b|gremlins?\\b|gnolls?\\b"), { raca: "goblin", corpo: "garras" }],
  [p("diabrete|imps?\\b|quasit|capeta|diabinho"), { raca: "diabrete", corpo: "garras" }],
  [p("demoni|demon|diabo|devil|balor"), { raca: "diabrete", corpo: "garras", escala: 1.55 }],
  [p("zumbi|zombie|carnical|ghoul|morto-vivo|mortos-vivos|undead|cadaver|corpse|infectad|afogad|errante|mordedor|possuid|possessed"), { raca: "humano", classe: "bruto", corpo: "garras", zumbi: true, barba: "nenhuma" }],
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
  [p("mutante|mutant|aberrante"), { raca: "meioorc", classe: "bruto", corpo: "punhos", zumbi: true, barba: "nenhuma" }],
  [p("ronin|saxao|saxoes|saxon|militar|recruta|miliciano|milicia|centuriao|hoplita|espartan"), { classe: "guerreiro", corpo: "espada" }],
  [p("gangue|gang\\b|punk|motoqueir|biker|vilao|vila mascarad|villain|mascarad|traficante|mafios|delinquente"), { classe: "ladino", corpo: "adagas" }],
  [p("pirat|corsari|bucaneir|marujo|marinheir|sailor|cangaceir|jagunc"), { classe: "ladino", corpo: "espada" }],
  [p("arqueir|archer|cacador|hunter|ranger|besteir|crossbow|atirador|pistoleir|gunslinger|franco-atirador|sniper"), { classe: "ladino", corpo: "adaga" }],
  [p("guarda|guard\\b|soldad|soldier|cavaleir|knight|guerreir|warrior|capita|captain|sentinela|mercenar|legionari|samurai|gladiador|paladin|xerife|sheriff|policia|agente|vigia|escudeir|comandante|general\\b|tenente|sargento|lanceir|espadachim|swords|duelista|seguranca|rei\\b|rainha|principe|baro[na]|lorde?\\b|senhor da guerra|tirano"), { classe: "guerreiro", corpo: "espada", elmo: true }],
  [p("aldea|aldeo|campones|villager|peasant|fazendeir|taverneir|mercador|merchant|ferreir|operari|minerador|mineir|cientista|doutor|engenheir|homem|mulher|humano|humana|human\\b|hacker|mordomo|butler|nobre|noble|cozinheir|jardineir|servo\\b|criad[oa]\\b|tecnic|piloto"), { classe: "artifice", corpo: "porrete" }],
];
const POVO = [[p("drow|elf[oa]s?\\b|elf\\b|elfic|elv"), "elfo"], [p("an(ao|oes|a)\\b|dwarf|dwarv|duergar"), "anao"], [p("halfling|hobbit|pequenino"), "halfling"], [p("gnom"), "gnomo"], [p("draconat|dragonborn"), "draconato"], [p("infernal\\b|tiefling"), "infernal"]];
const FEMININO = p("feiticeira|bruxa|maga\\b|sacerdotisa|ladra\\b|assassina|guerreira|capita\\b|arqueira|cacadora|rainha|elfa|ana\\b|orquisa|princesa|baronesa|senhora|dama|mulher|vampira|soldada|necromanta|cavaleira|bandida|mercenaria|camponesa|aldea\\b|witch|priestess|queen|sorceress|huntress|woman");
const ARMA_LONGE = { tiro: "pistola", virote: "besta", flecha: "arco", arremesso: "arremesso", pedra: "arremesso", orbe: "cajado" };

/** Corpo do inimigo, pelo tipo da criatura e pelo nome. `{ raca: null }` = a peça com o retrato. */
function figuraDoInimigo(i = {}) {
  const t = chave(`${i.tipo || ""} ${i.nome || ""}`), grande = p("dragao|dragon|golem|gigante|giant|hidra|hydra|kraken|colosso|treant|tanque").test(t) ? { escala: 1.4 } : {};
  // "caçador de dragões", "rei dos ratos": quem manda é a pessoa, não o que vem depois do "de"
  const pessoa = [i.tipo, i.nome].map((x) => chave(x || "")).some((x) => { const [antes, resto] = x.split(/ (?:d[aeo]s?|of(?: the)?) (.+)/); return resto && !/^(gigante|giant)/.test(antes) && INIMIGOS.some(([re]) => re.test(antes)) && !CRIATURAS.some(([re]) => re.test(antes)); });
  if (!pessoa) for (const [re, x] of CRIATURAS) {
    if (!re.test(t)) continue; const f = typeof x === "function" ? x(t) : x; if (f === undefined) continue; if (!f) return { raca: null, ...grande };
    if (f.criatura) return { raca: null, ...f, ...(!f.escala && /\b(gigante|giant|colossal|ancestral)/.test(t) ? { escala: 1.35 } : {}) };   // raca: null: uma página antiga em cache mostra o retrato
    return comAlcance({ ...f, sexo: f.raca === "humano" && FEMININO.test(t) ? "F" : f.sexo || "M" }, i);
  }
  const povo = POVO.find(([re]) => re.test(t)), base = INIMIGOS.find(([re]) => re.test(t));
  if (!base && !povo) return { raca: null, ...grande };
  const r = { raca: "humano", classe: "guerreiro", corpo: "espada", ...(base ? base[1] : {}) };
  if (povo && r.raca === "humano" && !r.zumbi) r.raca = povo[1];
  r.sexo = FEMININO.test(t) ? "F" : "M";
  return comAlcance(r, i);
}
/** Quem luta de longe leva a arma certa na mão. */
function comAlcance(r, i) {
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
  else hora = /\b(chuv|tempestade|temporal|garoa|tormenta|aguaceiro|rain|storm|drizzle)/.test(tudo) ? (noite ? "chuvanoite" : "chuva") : noite ? "noite" : /\b(nevoa|neblina|nevoeir|brum|nublad|encobert|fog|mist|overcast|cloud)/.test(tudo) ? "nevoa" : "dia";
  return { lugar, clima: hora };
}

module.exports = { figuraDoHeroi, figuraDoInimigo, cenario3d, aparencia, ARMA };
