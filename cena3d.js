/**
 * Cena 3D fora do combate: onde o grupo está agora e o que a TV e o app mostram quando ele não está numa masmorra.
 *
 *  - O Mestre diz em toda resposta, em "onde", o tipo de lugar em que o grupo ficou (não há chamada a mais à IA). Se ele
 *    esquecer, vale o que a própria narração e o nome da cena contam: é o que tira o grupo da cripta quando ele sobe a
 *    escada até a superfície, mesmo que o Mestre não avise.
 *  - Dentro de uma masmorra quem desenha é masmorra.js. Fora dela, daqui sai um cenário sorteado sempre igual para o mesmo
 *    lugar e a mesma cena, com o que o Mestre listou em "elementos".
 *
 * CENA_3D=0 desliga o cenário (a masmorra continua).
 */
"use strict";

const { chave } = require("./regras");
const { sorteioFixo } = require("./encontros");
const MUN = require("./mapa-mundo");

/** Tipos de lugar que o Mestre pode dizer. `aberto`: a céu aberto (quem está ali não está na masmorra). */
const LOCAIS = {
  interior: { pt: "dentro de casa, taverna, loja ou quarto" },
  salao: { pt: "dentro de castelo, templo, torre, laboratório, nave ou outro prédio grande" },
  subterraneo: { pt: "caverna, mina, túnel ou esgoto" },
  rua: { pt: "rua, praça ou mercado", aberto: true },
  campo: { pt: "estrada, campo, fazenda ou acampamento", aberto: true },
  floresta: { pt: "mata, bosque ou selva", aberto: true },
  pantano: { pt: "pântano ou mangue", aberto: true },
  montanha: { pt: "serra, penhasco ou desfiladeiro", aberto: true },
  deserto: { pt: "deserto ou terra seca", aberto: true },
  neve: { pt: "neve ou gelo", aberto: true },
  costa: { pt: "praia, porto, cais ou margem", aberto: true },
  navio: { pt: "no convés de um barco ou navio", aberto: true },
  cemiterio: { pt: "cemitério ou a entrada de uma cripta, do lado de fora", aberto: true },
  ruina: { pt: "ruínas, pátio ou muralha, a céu aberto", aberto: true },
};
/** Como cada um é desenhado no 3D (AMBIENTE, em mapa3d/fontes/cenario.js). */
const AMBIENTE = { interior: "taverna", salao: "masmorra", subterraneo: "caverna", rua: "cidade", campo: "campo", floresta: "floresta", pantano: "pantano", montanha: "montanha", deserto: "deserto", neve: "neve", costa: "costa", navio: "navio", cemiterio: "cemiterio", ruina: "cemiterio" };
/** O lado de fora de cada tipo de lugar do mapa do mundo. */
const FORA_DO_LUGAR = { vila: "rua", cidade: "rua", castelo: "ruina", templo: "ruina", torre: "ruina", ruina: "ruina", cemiterio: "cemiterio", mina: "montanha", caverna: "montanha", montanha: "montanha", porto: "costa", ilha: "costa", estrada: "campo", ponte: "campo", floresta: "floresta", pantano: "pantano", deserto: "deserto" };
const FUTURO = new Set(["cyberpunk", "opera-espacial"]), MODERNO = new Set(["horror-cosmico", "misterio-mansao", "ultimos-de-pe", "herois-mascarados", "terra-devastada", "londres-vapor"]);

// ── que lugar um texto descreve ──
const SUPERFICIE = /\b(superficie|ar livre|ceu aberto|lado de fora|luz do dia|luz do sol|surface|open air|open sky|outdoors|daylight|sunlight|outside)\b/;
const PERTO = /\b(frente|diante|fora|exterior|arredores|perto|rumo|caminho|trilha|estrada|entrada|portao|portoes|porta|boca|saida|patio|jardim|jardins|muralha|muralhas|alto|outside|front|near|road|path|entrance|gate|gates|mouth|courtyard|garden|gardens|exit)\b/;
const PALAVRAS = {
  interior: "taverna taberna estalagem hospedaria pousada saloon cantina bar botequim cozinha quarto casa casebre casarao mansao cabana choupana chale loja oficina ferraria forja armazem celeiro estabulo adega biblioteca escritorio apartamento sala delegacia hospital tavern inn pub kitchen bedroom house mansion cabin hut cottage shop store workshop smithy warehouse barn stable cellar library office apartment",
  salao: "salao castelo palacio fortaleza torre templo igreja santuario capela mosteiro catedral prisao calabouco masmorra cripta catacumba catacumbas tumba mausoleu camara corredor corredores laboratorio nave estacao base bunker hangar fabrica usina cela hall castle palace fortress keep tower temple church shrine chapel monastery cathedral prison dungeon crypt catacomb catacombs tomb mausoleum chamber corridor hallway lab laboratory spaceship station factory cell",
  subterraneo: "caverna cavernas gruta grutas tunel tuneis mina minas galeria galerias esgoto esgotos subterraneo subterraneos subsolo covil toca cave caves cavern tunnel tunnels mine mines sewer sewers underground lair burrow",
  rua: "rua ruas praca beco becos cidade vila aldeia vilarejo povoado mercado feira bairro ruela avenida telhado telhados arena street streets square alley city town village market fair avenue rooftop rooftops",
  campo: "estrada trilha caminho encruzilhada acampamento campo campos campina colina colinas pradaria planicie fazenda plantacao lavoura ponte pedreira vale road trail path crossroads camp campsite field fields hill hills prairie plain plains farm bridge quarry valley",
  floresta: "floresta mata bosque selva clareira arvoredo jardim jardins parque forest woods wood grove glade jungle clearing garden gardens park",
  pantano: "pantano brejo charco mangue manguezal lodacal swamp marsh bog mire",
  montanha: "montanha montanhas serra pico penhasco desfiladeiro cume encosta passo ravina canion mountain mountains peak cliff cliffs pass ridge ravine canyon",
  deserto: "deserto dunas duna oasis sertao ermo desert dunes dune wasteland",
  neve: "neve gelo geleira geada tundra nevasca snow ice glacier frost blizzard",
  costa: "porto cais doca docas praia costa ilha enseada baia margem rio lago riacho cachoeira farol harbor harbour port dock docks pier beach shore coast island isle bay riverbank river lake stream waterfall lighthouse",
  navio: "navio barco conves escuna galeao jangada balsa ship boat deck galleon raft ferry",
  cemiterio: "cemiterio tumulo tumulos sepultura lapides cemetery graveyard grave graves",
  ruina: "ruina ruinas patio muralha muralhas portao portoes ameias ruin ruins courtyard wall walls gate gates battlements",
};
const DA_PALAVRA = new Map(Object.entries(PALAVRAS).flatMap(([t, s]) => s.split(" ").map((p) => [p, t])));
const LUGAR_FECHADO = /\b(masmorra|calabouco|cripta|catacumbas?|tumba|mausoleu|subterraneos?|tunel|tuneis|caverna|gruta|mina|galerias?|esgotos?|porao|templo|torre|castelo|camara|corredor|corredores|ruinas?|dungeon|crypt|catacombs?|tomb|mausoleum|underground|tunnels?|cave|cavern|mine|sewers?|cellar|temple|tower|castle|chamber|corridor|ruins?)\b/;
/** Tipo de lugar pelo nome da cena: vale o primeiro lugar citado ("Estrada da Floresta" = campo); "" se não reconhece. */
function tipoDoTexto(texto, lugar = null) {
  const c = chave(texto || ""); if (!c) return "";
  const t = c.split(/[^a-z0-9]+/).map((p) => DA_PALAVRA.get(p)).find(Boolean) || "";
  if (t && LOCAIS[t].aberto) return t;                                              // "Estrada para a cripta", "Margem do rio"
  if (t && /^(sala|salao|corredor|camara|galerias?|quarto|cela|room|hall|corridor|hallway|chamber)\b/.test(c)) return t;      // "Corredor da entrada" é lá dentro
  const perto = PERTO.exec(c);
  if (SUPERFICIE.test(c) || (perto && LUGAR_FECHADO.test(c))) {                     // "Entrada da cripta", "Superfície da mina"
    if (/\b(cripta|catacumbas?|tumba|mausoleu|crypt|catacombs?|tomb|mausoleum)\b/.test(c)) return "cemiterio";
    if (/\b(caverna|gruta|mina|galerias?|cave|cavern|mine)\b/.test(c)) return "montanha";
    if (/\b(porao|adega|cellar)\b/.test(c)) return "interior";
    if (/\b(templo|torre|castelo|ruinas?|masmorra|calabouco|temple|tower|castle|ruins?|dungeon)\b/.test(c)) return "ruina";
    return lugar ? FORA_DO_LUGAR[lugar.tipo] || "campo" : "campo";
  }
  return t;
}

// ── o que a narração conta ──
const GRUPO = /\b(voces|o grupo|todos|os aventureiros|os herois|a companhia|you|the party|the group|everyone|the heroes)\b/;
/** Frase que não conta um fato já acontecido com o grupo. */
const INCERTA = /\b(nao|ninguem|nunca|ainda|quase|talvez|se voces|caso|poderiam?|podem|deveriam?|querem|precisam|tentam|parecem?|leva(?:ria)? (?:a|ao|para|ate)|conduz|promete|avistam|veem|ouvem|lembram|not|never|almost|maybe|perhaps|if you|could|would|should|might|can|must|need to|try to|leads? to|see|hear)\b/;
const SAI = /\b(sobe|sai|chega|emerge|alcanca|surge|irrompe|volta|esta|deixa|escapa|retorna|sobem|subiram|saem|sairam|chegam|chegaram|emergem|emergiram|alcancam|alcancaram|surgem|surgiram|irrompem|voltam|voltaram|estao|deixam|deixaram|escapam|escaparam|retornam|climb|leave|left|exit|emerge|reach|reached|step|come|came|are|return|returned|escape|escaped|burst)\b/;
const DEIXA = /\b(?:sai|deixa|escapa|saem|sairam|escapam|escaparam|deixam|deixaram|leave|leaves|left|exit|exits|escape|escapes|escaped)\b[^,;]{0,24}\b(?:masmorra|cripta|catacumbas?|tumba|mausoleu|subterraneos?|calabouco|templo|torre|castelo|ruinas?|dungeon|crypt|catacombs?|tomb|mausoleum|underground|temple|tower|castle|ruins?)\b(?! (?:secreta|menor|lateral))/;
const RUMO_A = /\b(rumo|em direcao|a caminho|na direcao|perto|towards?|heading)\b/;
const CHEGA = /\b(?:entra|chega|adentra|pisa|alcanca|acampa|desembarca|embarca|volta|retorna|entram|chegam|adentram|pisam|alcancam|estao|acampam|param|desembarcam|embarcam|voltam|retornam|entraram|chegaram|enter|arrive|reach|step into|camp|stop|return)\b((?:\s+\S+){1,9})/;
const frases = (s) => String(s || "").split(/(?<=[.!?…])\s+|\n+/).map(chave).filter(Boolean);
const doGrupo = (f) => GRUPO.test(f) && !/["“”«»]|^\s*[-—–]/.test(f) && !INCERTA.test(f);
/** A narração conta que o grupo saiu de um lugar fechado para o ar livre? */
function saiuPelaNarracao(narracao) {
  const l = frases(narracao); let saiu = false;
  l.forEach((f, i) => {
    const dele = doGrupo(f);
    // "Vocês sobem a escada em espiral. A luz do dia…": a frase seguinte completa a primeira
    const segue = i > 0 && doGrupo(l[i - 1]) && /\b(sobe|sai|sobem|subiram|saem|sairam|climbs?|leaves?|exits?)\b/.test(l[i - 1]) && !INCERTA.test(f);
    if ((dele && ((SAI.test(f) && SUPERFICIE.test(f)) || DEIXA.test(f))) || (segue && SUPERFICIE.test(f))) saiu = true;
    else if (saiu && dele && /\b(desce|entra|adentra|descem|desceram|entram|entraram|adentram|descends?|enters?)\b/.test(f) && LUGAR_FECHADO.test(f)) saiu = false;      // saiu e voltou a entrar
  });
  return saiu;
}
/** O tipo do lugar a que a narração diz que o grupo chegou; "" se ela não diz. Vale a última frase. */
function chegouPelaNarracao(narracao, lugar) {
  let t = "";
  for (const f of frases(narracao)) { if (!doGrupo(f) || RUMO_A.test(f)) continue; const m = CHEGA.exec(f), q = m && tipoDoTexto(m[1], lugar); if (q) t = q; }
  return t;
}
/** A última sala, das que `achar` conhece, em que a narração diz que o grupo entrou. */
function lugarNarrado(narracao, achar) {
  let q = null; for (const f of frases(narracao)) { if (!doGrupo(f) || RUMO_A.test(f)) continue; const m = CHEGA.exec(f); q = (m && achar(m[1])) || q; } return q;
}
/** O valor de "onde" que o Mestre mandou: um dos LOCAIS, "masmorra" ou "". */
function ondeValido(v) { const c = chave(typeof v === "string" ? v : "").trim(); return c === "masmorra" || c === "dungeon" ? "masmorra" : Object.hasOwn(LOCAIS, c) ? c : tipoDoTexto(c); }
const aberto = (t) => !!LOCAIS[t]?.aberto;

// ── estado da mesa (coluna `cena3d`): { onde, lugar } ──
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const ler = (v) => { if (obj(v)) return v; try { return obj(JSON.parse(v)); } catch { return null; } };
const ligada = () => process.env.CENA_3D !== "0";
/** O lugar do mapa do mundo em que o grupo está (null num tema sem mapa). */
function lugarDaMesa(mesa) {
  const mundo = MUN.mundoDe(mesa?.tema); if (!mundo) return null;
  const v = MUN.viagemDe(mundo, mesa), l = mundo.porId.get(v.lugar);
  return l ? { id: l.id, tipo: l.tipo, ha: l.ha, chamado: (en) => v.nomes?.[l.id] || (en ? l.en : l.nome) } : null;
}
const padrao = (cena, lugar) => tipoDoTexto(cena, lugar) || (lugar && FORA_DO_LUGAR[lugar.tipo]) || "campo";
/** Onde o grupo está agora, para o desenho: um dos LOCAIS. `masmorra` guardado sem masmorra à vista vira a parte de fora. */
function ondeEsta(mesa, lugar = lugarDaMesa(mesa)) {
  const g = ler(mesa?.cena3d);
  if (g && Object.hasOwn(LOCAIS, g.onde) && (g.lugar || "") === (lugar?.id || "")) return g.onde;
  const t = padrao(mesa?.cena, lugar);
  // guardado como masmorra, mas o grupo saiu: a cena ainda pode levar o nome da cripta
  return g?.onde === "masmorra" && !aberto(t) ? (lugar && FORA_DO_LUGAR[lugar.tipo]) || "campo" : t;
}
/** O lugar depois desta resposta. `dentro`: o grupo está nas salas de masmorra.js. */
function aposNarrar(mesa, r, { cenaAntes = "", dentro = false } = {}) {
  const lugar = lugarDaMesa(mesa), pedido = ondeValido(r?.onde), cena = typeof r?.cena === "string" ? r.cena.trim() : "", mudou = !!cena && chave(cena) !== chave(cenaAntes || "");
  if (dentro) return "masmorra";
  if (pedido && pedido !== "masmorra") return pedido;
  if (pedido === "masmorra") { const t = tipoDoTexto(cena || cenaAntes, lugar); return t && !aberto(t) ? t : "subterraneo"; }        // tema sem salas sorteadas: caverna ou salão
  const g = ler(mesa?.cena3d), antes = g && (g.lugar || "") === (lugar?.id || "") ? g.onde : "";
  const viajou = g && !antes && lugar, texto = mudou ? tipoDoTexto(cena, lugar) : "", chegou = chegouPelaNarracao(r?.narracao, lugar);
  if (texto) return texto;
  if (!aberto(antes) && antes && saiuPelaNarracao(r?.narracao)) return aberto(chegou) ? chegou : (lugar && FORA_DO_LUGAR[lugar.tipo]) || "campo";
  if (chegou) return chegou;
  if (antes && antes !== "masmorra") return antes;
  if (viajou && !cena) return FORA_DO_LUGAR[lugar.tipo] || "campo";                    // andou no mapa do mundo sem dizer mais nada
  return ondeEsta({ ...mesa, cena: cena || mesa?.cena }, lugar);
}

// ── a hora do dia (hora.js acerta o período da mesa pela narração antes de tudo) ──
/** A hora que a tela mostra: o período da mesa; uma mesa gravada antes de hora.js pode ter a hora narrada guardada à parte. */
function horaDaMesa(mesa, periodo = "") { const g = ler(mesa?.cena3d); return (g?.hora && (g.de || "") === (periodo || "") ? g.hora : periodo) || ""; }
/** O grupo vai estar ao ar livre no fim desta resposta? (é quando "está escuro" quer dizer que é noite) */
function foraDeCasa(mesa, r) { const o = ondeValido(r?.onde); return aberto(o || (ler(mesa?.cena3d)?.onde === "masmorra" ? "masmorra" : ondeEsta(mesa))); }

// ── contexto do Mestre ──
const HORA_NA_TELA = { manha: "de dia, de manhã", tarde: "de dia, à tarde", noite: "de noite, escuro", madrugada: "de madrugada, escuro" };
/** `temSalas`: o lugar tem masmorra sorteada; `sala`: o nome da sala em que o grupo está, se estiver dentro. */
function bloco(mesa, { temSalas = false, sala = "" } = {}) {
  if (!mesa || mesa.fase === "criacao") return "";
  const agora = sala ? `dentro da masmorra (${sala})` : LOCAIS[ondeEsta(mesa)].pt, hora = horaDaMesa(mesa, ler(mesa.mundo)?.periodo);
  return `\n\nCENA 3D: os jogadores veem numa tela o lugar em que o grupo está, e o desenho tem de bater com o que você narra. Agora a tela mostra: ${agora}, ${HORA_NA_TELA[hora] || HORA_NA_TELA.manha}.`
    + `\nEm TODA resposta acrescente ao JSON "onde": o lugar em que o grupo está no FIM desta narração, mesmo que nada tenha mudado. Só um destes: `
    + `${temSalas ? `"masmorra" (dentro das salas e corredores do mapa MASMORRA) | ` : ""}${Object.entries(LOCAIS).map(([k, v]) => `"${k}" (${v.pt})`).join(" | ")}.`
    + `\nEm TODA resposta mande também "periodo": a hora do dia no FIM desta narração, mesmo que não tenha mudado ("manha" | "tarde" | "noite" | "madrugada"). Se você narra escuridão, lua ou ruas vazias de madrugada, o "periodo" é "noite" ou "madrugada".`
    + `\nSe a tela não combina com o que a história já contou, vale a história: mande o "onde" e o "periodo" certos agora. Quando o grupo mudar de lugar, mande também "cena" e "elementos" novos.` + ondeCadaUm(mesa);
}
/** Onde cada personagem está dentro da cena, e o que há nela (passeio.js, que também usa este arquivo: por isso só entra aqui). */
const ondeCadaUm = (mesa) => { try { return require("./passeio").bloco(mesa); } catch (e) { console.error("[passeio]", e.message); return ""; } };

// ── o cenário ──
/** Colunas e linhas; o grupo fica na casa do meio. */
const TAMANHO = { aberto: [20, 18], interior: [14, 12], salao: [18, 14] };
const peca = (tipo, nome, x, y, l = 1, a = 1) => ({ tipo, nome, x, y, l, a });
/** O que o Mestre listou e dá para desenhar: [o que procura, tipo, nome da peça, largura, altura]. */
const ELEMENTOS = [
  [/fogueira|lareira apagada|campfire|bonfire/, "obstaculo", "Fogueira", 1, 1], [/braseir|tocha|pira\b|brazier|torch/, "obstaculo", "Braseiro", 1, 1], [/lareira|forja|forno|fireplace|hearth|forge/, "obstaculo", "Lareira de pedra", 2, 1],
  [/carroca|carroc|carruagem|charrete|diligencia|wagon|cart|carriage/, "cobertura", "Carroça", 2, 1], [/poco|cisterna|\bwell\b/, "obstaculo", "Poço", 1, 1], [/fonte|chafariz|fountain/, "obstaculo", "Fonte", 2, 2],
  [/barri(l|s)|tonel|barrel/, "cobertura", "Barris", 1, 1], [/caix(a|o|ote)|engradad|crate|cargo/, "cobertura", "Caixotes", 1, 1], [/\bbau|tesouro|chest/, "cobertura", "Baú", 1, 1],
  [/estatua|idolo|statue/, "obstaculo", "Estátua", 1, 1], [/altar|oferenda/, "cobertura", "Altar", 2, 1], [/lapide|tumulo|sepultura|cova|grave|tombstone/, "cobertura", "Lápides", 2, 1], [/sarcofag|caixao|coffin/, "cobertura", "Sarcófago", 1, 2],
  [/tronco|tora|\blog\b|fallen tree/, "cobertura", "Tronco caído", 2, 1], [/toco|stump/, "cobertura", "Toco de árvore", 1, 1], [/carvalho|figueira|salgueiro|arvore|\btree/, "obstaculo", "Carvalho", 1, 1], [/pinheir|\bpine/, "obstaculo", "Pinheiro", 1, 1],
  [/rocha|pedra|pedregulh|bloco|\brock|boulder|stone/, "obstaculo", "Rochas", 1, 1], [/arbusto|moita|samambai|bush|fern/, "cobertura", "Samambaias", 1, 1], [/mato|capim|relva|tall grass/, "dificil", "Mato alto", 2, 1],
  [/coluna|pilar|obelisc|column|pillar/, "obstaculo", "Coluna de pedra", 1, 1], [/muro|parede caida|escombr|destroc|ruina|rubble|debris|wreck/, "obstaculo", "Parede caída", 2, 1], [/cerca|fence/, "cobertura", "Cerca", 3, 1],
  [/tenda|barraca de|tent\b/, "obstaculo", "Tenda", 2, 2], [/banca|barraca|stall/, "cobertura", "Banca de feira", 2, 1], [/mesa|table/, "cobertura", "Mesa comprida", 2, 1], [/estante|livros|bookshel/, "obstaculo", "Estante de livros", 1, 1], [/balcao|counter/, "obstaculo", "Balcão", 3, 1],
  [/barco|bote|canoa|jangada|\bboat|canoe/, "cobertura", "Barco", 2, 1], [/placa|letreiro|\bsign/, "cobertura", "Placa", 1, 1], [/poste|lampiao|lampada|lamp ?post|street ?light/, "obstaculo", "Poste de luz", 1, 1], [/feno|palha|\bhay/, "cobertura", "Fardos de feno", 2, 1],
  [/cristal|cristais|crystal/, "obstaculo", "Cristais", 1, 1], [/cacto|cactus/, "obstaculo", "Cacto", 1, 1], [/candelabr|vela\b|velas\b|candle/, "obstaculo", "Candelabro", 1, 1], [/jaula|cela|grade|cage/, "obstaculo", "Grade da cela", 3, 1], [/trilhos|vagonete|rails?\b/, "dificil", "Trilhos", 1, 4],
];
const RIACHO = /\b(riacho|corrego|rio|regato|stream|brook|river|creek)\b/;

/** Peças que não se repetem no mesmo lugar. */
const SO_UM = /^(Lareira|Balcão|Poço|Fonte|Altar|Estátua|Fogueira|Mastro|Entrada|Boca|Portão|Ponte|Cais|Trono|Estrado)/;
/** Cenário de um lugar: sempre o mesmo para a mesma semente. `texto`: cena e elementos, já sem acento. */
function montar(onde, { semente = "", cena = "", elementos = [], era = "antiga" } = {}) {
  const [COLUNAS, LINHAS] = TAMANHO[onde] || TAMANHO.aberto, MEIO = [COLUNAS >> 1, LINHAS >> 1];
  const rng = sorteioFixo(`cena3d|1|${semente}|${onde}|${chave(cena)}`), n = (a, b) => a + Math.floor(rng() * (b - a + 1)), um = (l) => l[Math.floor(rng() * l.length)];
  const T = [], cheia = new Set(), k = (x, y) => y * COLUNAS + x, texto = chave(cena), tem = (re) => re.test(texto); let trilha = null;
  // o grupo fica no meio e chega pelo sul
  const livre = (x, y) => x >= 0 && y >= 0 && x < COLUNAS && y < LINHAS && !cheia.has(k(x, y)) && !(Math.abs(x - MEIO[0]) <= 3 && y >= MEIO[1] - 2 && y <= MEIO[1] + 2) && !(Math.abs(x - MEIO[0]) <= 1 && y > MEIO[1]);
  const cabe = (x, y, l, a) => { for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) if (!livre(i, j)) return false; return true; };
  const em = (tipo, nome, x, y, l = 1, a = 1) => { if (!cabe(x, y, l, a)) return false; for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) cheia.add(k(i, j)); T.push(peca(tipo, nome, x, y, l, a)); return true; };
  /** Espalha: `q` peças na área [x0, y0, x1, y1]. */
  const solta = (q, tipo, nomes, area, l = 1, a = 1) => { for (let i = 0; i < q; i++) for (let t = 0; t < 14; t++) if (em(tipo, Array.isArray(nomes) ? um(nomes) : nomes, n(area[0], area[2] - l + 1), n(area[1], area[3] - a + 1), l, a)) break; };
  const chao = (tipo, nome, x, y, l, a) => { T.push(peca(tipo, nome, x, y, l, a)); for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) cheia.add(k(i, j)); };
  const TUDO = [0, 0, COLUNAS - 1, LINHAS - 1], NORTE = [2, 1, 17, 6], OESTE = [0, 3, 5, 15], LESTE = [14, 3, 19, 15], SUL = [0, 13, 19, 17];
  const lados = (q, tipo, nomes, l, a) => { solta(Math.ceil(q / 2), tipo, nomes, OESTE, l, a); solta(Math.floor(q / 2), tipo, nomes, LESTE, l, a); };
  const caminho = () => { const a = n(5, 8), b = n(9, 14); trilha = [[MEIO[0], LINHAS + 1], [MEIO[0], 12], [n(9, 11), 8], [a, 5], [n(6, 12), 2], [b, -1]]; };
  const riacho = (y) => { const x = n(6, 11); chao("agua", "Riacho", 0, y, x, 2); chao("agua", "Riacho", x, y - 1, COLUNAS - x, 2); return x; };
  const tendas = () => { em("obstaculo", "Tenda", 4, 5, 3, 2) || em("obstaculo", "Tenda", 4, 4, 3, 2); em("obstaculo", "Tenda", 13, 5, 3, 2) || em("obstaculo", "Tenda", 13, 4, 3, 2); em("obstaculo", "Fogueira", 10, 6); em("cobertura", "Tronco caído", 7, 6, 2, 1); em("cobertura", "Caixotes", 12, 6); };
  const casas = (y, min = 3, max = 4) => { let x = n(0, 1); while (x < COLUNAS - 3) { const l = Math.min(n(min, max), COLUNAS - x); em("obstaculo", "Casa", x, y + n(0, 1), l, 3); x += l + n(0, 1); } };
  const entrada = (nome) => em("obstaculo", nome, 8, 3, 4, 3);
  const SECO = ["Rochas", "Rocha"], VERDE = ["Pinheiro", "Carvalho", "Pinheiro alto"];

  if (onde === "interior") {
    em("obstaculo", "Lareira de pedra", 6, 0, 2, 1); em("obstaculo", "Estante de livros", 9, 0); em("obstaculo", "Armário", 11, 0); em("cobertura", "Barris", 0, 0); em("cobertura", "Barris", 1, 0);
    if (tem(/\b(quarto|bedroom|apartamento)\b/)) { em("cobertura", "Baú", 12, 1); em("cobertura", "Mesa redonda", 2, 3); em("obstaculo", "Estante de livros", 10, 0); }
    else if (tem(/\b(biblioteca|escritorio|library|office)\b/)) { for (const x of [2, 3, 4, 10, 12]) em("obstaculo", "Estante de livros", x, 0); em("cobertura", "Mesa comprida", 1, 4, 2, 1); em("cobertura", "Mesa comprida", 11, 4, 2, 1); em("cobertura", "Mesa comprida", 1, 8, 2, 1); }
    else if (tem(/\b(armazem|celeiro|estabulo|warehouse|barn|stable)\b/)) { for (const [x, y] of [[1, 3], [2, 5], [12, 3], [11, 5], [1, 8], [12, 8]]) em("cobertura", um(["Caixotes", "Barris"]), x, y); em("cobertura", "Fardos de feno", 10, 2, 2, 1); }
    else { em("obstaculo", "Balcão", 1, 2, 1, 4); em("cobertura", "Mesa redonda", 10, 2); em("cobertura", "Mesa redonda", 12, 5); em("cobertura", "Mesa comprida", 1, 8, 2, 1); em("cobertura", "Mesa comprida", 11, 8, 2, 1); em("cobertura", "Mesa redonda", 3, 1); }
    em("obstaculo", "Pilar de madeira", 3, 7); em("obstaculo", "Pilar de madeira", 11, 6); em("cobertura", "Caixotes", 13, 10); em("cobertura", "Barris", 0, 10);
  } else if (onde === "salao") {
    chao("alto", "Estrado de pedra", 6, 0, 6, 2); T.push(peca("obstaculo", "Estátua", 9, 0, 1, 1));
    for (const y of [2, 6, 10]) for (const x of [3, 15]) em("obstaculo", "Coluna de pedra", x, y); em("obstaculo", "Braseiro", 5, 1); em("obstaculo", "Braseiro", 12, 1); em("obstaculo", "Braseiro", 1, 8); em("obstaculo", "Braseiro", 16, 8);
    if (tem(/\b(templo|igreja|capela|santuario|cripta|catacumbas?|tumba|temple|church|chapel|shrine|crypt|tomb)\b/)) { em("cobertura", "Altar", 8, 3, 2, 1); for (const y of [4, 8]) for (const x of [4, 12]) em("cobertura", tem(/\b(cripta|catacumbas?|tumba|crypt|tomb)\b/) ? "Sarcófago" : "Bancos virados", x, y, 2, 1); } else { em("cobertura", "Baú", 1, 1); em("cobertura", "Barris", 16, 3); em("cobertura", "Mesa comprida", 5, 4, 2, 1); }
  } else if (onde === "subterraneo") {
    solta(9, "obstaculo", "Rochas", [0, 0, 19, 3], 2, 1); solta(5, "obstaculo", "Rochas", [0, 3, 3, 17], 1, 2); solta(5, "obstaculo", "Rochas", [16, 3, 19, 17], 1, 2); solta(5, "obstaculo", "Estalagmites", TUDO); em("obstaculo", "Braseiro", 6, 6); em("obstaculo", "Braseiro", 14, 7);
    if (tem(/\b(mina|minas|galerias?|mine|mines)\b/)) { T.push(peca("dificil", "Trilhos", 12, 1, 1, 6)); em("cobertura", "Caixotes", 14, 5); em("cobertura", "Barris", 5, 8); em("obstaculo", "Pilar de madeira", 8, 4); em("obstaculo", "Pilar de madeira", 15, 4); }
    else { chao("agua", "Lago subterrâneo", n(1, 2), 10, 4, 3); solta(2, "obstaculo", "Cristais", NORTE); }
  } else if (onde === "rua") {
    casas(1); solta(1, "obstaculo", "Casa", [0, 6, 3, 9], 3, 4); solta(1, "obstaculo", "Casa", [17, 6, 19, 9], 3, 4); em("obstaculo", "Poste de luz", 5, 6); em("obstaculo", "Poste de luz", 14, 6);
    if (tem(/\b(mercado|feira|market|fair)\b/)) { em("cobertura", "Banca de feira", 7, 6, 2, 1); em("cobertura", "Banca de feira", 11, 6, 2, 1); em("cobertura", "Banca de feira", 4, 9, 2, 1); em("cobertura", "Banca de feira", 14, 9, 2, 1); }
    else if (era === "antiga") em(...(tem(/\b(praca|cidade|square|city)\b/) ? ["obstaculo", "Fonte", 14, 8, 2, 2] : ["obstaculo", "Poço", 6, 8]));
    em("cobertura", "Barris", 5, 11); em("cobertura", "Caixotes", 14, 12); if (era === "antiga") em("cobertura", "Carroça", 3, 12, 2, 1); solta(3, "cobertura", ["Barris", "Caixotes"], [2, 10, 17, 14]); if (era !== "futuro") solta(2, "obstaculo", "Carvalho", SUL);
  } else if (onde === "floresta") {
    if (!tem(/\b(clareira|glade|clearing)\b/)) caminho(); if (rng() < .4) riacho(4); solta(12, "obstaculo", VERDE, [0, 0, 19, 4]); lados(14, "obstaculo", VERDE); solta(4, "cobertura", ["Samambaias", "Toco de árvore"], TUDO); solta(2, "cobertura", "Tronco caído", TUDO, 2, 1); solta(4, "obstaculo", "Rocha com musgo", TUDO); solta(5, "dificil", "Mato alto", TUDO, 2, 1); solta(3, "obstaculo", VERDE, SUL);
  } else if (onde === "pantano") {
    chao("agua", "Charco", 0, 2, n(6, 9), 3); chao("agua", "Charco", 13, 4, 7, 4); chao("agua", "Charco", 0, 10, 5, 4); chao("agua", "Charco", 14, 12, 6, 3); solta(9, "obstaculo", ["Árvore seca", "Árvore seca", "Salgueiro"], TUDO); solta(7, "dificil", "Mato alto", TUDO, 2, 1); solta(3, "cobertura", "Tronco caído", TUDO, 2, 1); solta(5, "cobertura", "Samambaias", TUDO); caminho();
  } else if (onde === "montanha") {
    caminho(); solta(4, "obstaculo", "Penhasco", [0, 0, 19, 3], 4, 3); solta(2, "obstaculo", "Penhasco", [0, 4, 3, 12], 3, 4); solta(2, "obstaculo", "Penhasco", [16, 4, 19, 12], 3, 4); solta(9, "obstaculo", SECO, TUDO); solta(4, "obstaculo", "Pinheiro", TUDO); solta(3, "dificil", "Cascalho", TUDO, 2, 1);
    if (tem(/\b(caverna|gruta|mina|cave|cavern|mine)\b/)) { T.length = 0; cheia.clear(); entrada("Boca da caverna"); solta(4, "obstaculo", "Penhasco", [0, 0, 19, 4], 4, 3); solta(9, "obstaculo", SECO, TUDO); solta(5, "obstaculo", "Pinheiro", TUDO); em("cobertura", "Caixotes", 13, 6); trilha = [[10, 19], [10, 6]]; }
  } else if (onde === "deserto") {
    solta(5, "obstaculo", "Duna", [0, 0, 19, 5], 4, 2); lados(4, "obstaculo", "Duna", 3, 2); solta(6, "obstaculo", "Cacto", TUDO); solta(6, "obstaculo", SECO, TUDO); solta(3, "dificil", "Ossos", TUDO); if (tem(/oasis/)) { chao("agua", "Oásis", 11, 3, 6, 3); solta(5, "obstaculo", "Palmeira", [9, 1, 19, 7]); solta(3, "dificil", "Mato alto", [9, 1, 19, 7], 2, 1); }
  } else if (onde === "neve") {
    caminho(); solta(12, "obstaculo", ["Pinheiro", "Pinheiro alto"], [0, 0, 19, 5]); lados(9, "obstaculo", ["Pinheiro", "Rochas"]); solta(4, "obstaculo", "Duna", TUDO, 3, 2); solta(2, "cobertura", "Tronco caído", TUDO, 2, 1);
  } else if (onde === "costa") {
    const cais = tem(/\b(porto|cais|docas?|harbou?r|port|docks?|pier)\b/); chao("agua", "Mar", 0, 0, COLUNAS, cais ? 5 : 4); T.push(peca("dificil", "Cais", cais ? 9 : 14, 0, 2, 6)); T.push(peca("dificil", "Barco", 4, 2, 3, 2)); if (cais) { T.push(peca("dificil", "Barco", 13, 1, 4, 2)); solta(5, "cobertura", ["Barris", "Caixotes"], [2, 6, 18, 9]); solta(1, "obstaculo", "Casa", [0, 7, 3, 12], 4, 3); solta(1, "obstaculo", "Casa", [16, 7, 19, 12], 4, 3); em("obstaculo", "Poste de luz", 7, 6); }
    else { solta(6, "obstaculo", "Palmeira", [0, 6, 19, 16]); solta(5, "obstaculo", "Rochas", [0, 4, 19, 8]); solta(2, "cobertura", "Tronco caído", TUDO, 2, 1); }
  } else if (onde === "navio") {
    chao("agua", "Mar", 0, 0, 5, LINHAS); chao("agua", "Mar", 16, 0, 4, LINHAS); chao("agua", "Mar", 5, 0, 11, 1); T.push(peca("alto", "Convés", 5, 1, 11, 17)); T.push(peca("obstaculo", "Mastro do navio", 10, 4)); em("cobertura", "Barris", 6, 5); em("cobertura", "Caixotes", 14, 6); em("cobertura", "Barris", 14, 12); em("cobertura", "Caixotes", 6, 11); em("cobertura", "Barris", 13, 3);
  } else if (onde === "cemiterio") {
    entrada("Entrada da cripta"); trilha = [[10, 19], [10, 6]]; for (const y of [3, 6, 9, 12]) for (const x of [2, 5, 14, 17]) if (rng() < .8) em("cobertura", "Lápides", x - (x > 10 ? 0 : 1), y, 2, 1); solta(5, "obstaculo", ["Árvore seca", "Árvore seca", "Pinheiro"], TUDO); solta(2, "cobertura", "Cerca", [0, 0, 19, 2], 3, 1); solta(1, "obstaculo", "Estátua", NORTE); solta(5, "dificil", "Mato alto", TUDO, 2, 1); solta(2, "obstaculo", "Parede caída", SUL, 2, 1);
  } else if (onde === "ruina") {
    trilha = [[10, 19], [10, 5]]; em("obstaculo", "Portão da muralha", 8, 2, 4, 2); em("obstaculo", "Muralha", 0, 2, 8, 2); em("obstaculo", "Muralha", 12, 2, 8, 2); em("obstaculo", "Coluna de pedra", 6, 6); em("obstaculo", "Coluna de pedra", 14, 6); solta(4, "obstaculo", "Parede caída", TUDO, 2, 1); solta(3, "obstaculo", "Coluna de pedra", TUDO); solta(4, "obstaculo", "Carvalho", TUDO); solta(5, "dificil", ["Mato alto", "Escombros"], TUDO, 2, 1); solta(1, "obstaculo", "Estátua", OESTE);
  } else {                                                                          // campo
    if (tem(/\b(encruzilhada|crossroads)\b/)) { trilha = [[10, 19], [10, 8], [0, 5], [10, 8], [19, 4], [10, 8], [9, -1]]; em("cobertura", "Placa", 12, 6); } else caminho();
    if (tem(/\b(acampamento|camp|campsite)\b/)) tendas(); if (tem(/\b(fazenda|plantacao|lavoura|farm)\b/)) { em("obstaculo", "Casa", 2, 2, 4, 3); chao("dificil", "Plantação", 14, 3, 6, 5); em("cobertura", "Fardos de feno", 7, 4, 2, 1); em("cobertura", "Carroça", 3, 9, 2, 1); }
    if (tem(/\b(ponte|bridge)\b/)) { chao("agua", "Rio", 0, 3, COLUNAS, 3); T.push(peca("dificil", "Ponte de madeira", 9, 2, 3, 5)); trilha = [[10, 19], [10, 7], [10, -1]]; }
    em("cobertura", "Cerca", 1, 12, 3, 1); em("cobertura", "Cerca", 15, 10, 3, 1); solta(7, "obstaculo", ["Carvalho", "Carvalho", "Pinheiro"], TUDO); solta(4, "obstaculo", "Rochas", TUDO); solta(8, "dificil", "Mato alto", TUDO, 2, 1); solta(3, "cobertura", "Samambaias", TUDO); if (rng() < .5) solta(1, "cobertura", "Carroça", LESTE, 2, 1);
  }

  // o que o Mestre pôs na cena, perto do grupo; o que já existe ali não se repete
  const postos = new Set(), PERTO_DELE = [[MEIO[0] - 5, MEIO[1] - 4, MEIO[0] + 5, MEIO[1] - 2], [MEIO[0] - 7, MEIO[1] - 5, MEIO[0] + 7, MEIO[1] + 4], TUDO];
  for (const e of (Array.isArray(elementos) ? elementos : []).slice(0, 8)) {
    const t = chave(e);
    if (RIACHO.test(t) && !T.some((q) => q.tipo === "agua") && LOCAIS[onde]?.aberto && onde !== "rua") { T.splice(0, T.length, ...T.filter((q) => q.y + q.a <= 2 || q.y >= 5)); T.push(peca("agua", "Riacho", 0, 3, 9, 1), peca("agua", "Riacho", 8, 2, 12, 1)); continue; }
    const m = ELEMENTOS.find(([re]) => re.test(t)); if (!m || postos.has(m[2])) continue; postos.add(m[2]);
    if (SO_UM.test(m[2]) && T.some((q) => q.nome.split(" ")[0] === m[2].split(" ")[0])) continue;
    if (T.some((q) => q.nome === m[2] && Math.abs(q.x - MEIO[0]) <= 6 && Math.abs(q.y - MEIO[1]) <= 5)) continue;
    for (const area of PERTO_DELE) { let ok = false; for (let v = 0; v < 24 && !ok; v++) ok = em(m[1], m[2], n(area[0], area[2] - m[3] + 1), n(area[1], area[3] - m[4] + 1), m[3], m[4]); if (ok) break; }
  }
  return { colunas: COLUNAS, linhas: LINHAS, terreno: T, ...(trilha && !["rua", "costa", "navio"].includes(onde) ? { trilha } : {}) };
}
/** A hora e o tempo do desenho. */
function climaDe(onde, periodo, clima, cena) {
  const noite = periodo === "noite" || periodo === "madrugada", c = chave(`${clima || ""} ${cena || ""}`);
  if (onde === "interior") return noite || !periodo ? "penumbra" : "claro";
  if (onde === "salao") return "claro";
  if (onde === "subterraneo") return "escuro";
  if (/\b(chuv\w*|tempestade|temporal|garoa|tormenta|aguaceiro|rain\w*|storm\w*|drizzle)\b/.test(c)) return onde === "neve" ? (noite ? "noite" : "nevoa") : noite ? "chuvanoite" : "chuva";
  return noite ? "noite" : /\b(nevoa|neblina|nevoeiro|bruma\w*|nublad\w*|encobert\w*|fog\w*|mist\w*|overcast|cloud\w*)\b/.test(c) ? "nevoa" : "dia";
}
/** O que a TV e o app desenham fora da masmorra e do combate; null antes do jogo começar. `mundo`: { periodo, clima }. */
function publica(mesa, idioma, mundo = {}) {
  if (!ligada() || !mesa || mesa.fase !== "jogo") return null;
  const en = idioma === "en", lugar = lugarDaMesa(mesa), onde = ondeEsta(mesa, lugar), cena = String(mesa.cena || "").trim(), era = FUTURO.has(mesa.tema) ? "futuro" : MODERNO.has(mesa.tema) ? "moderna" : "antiga";
  const elementos = Array.isArray(mesa.elementos) ? mesa.elementos : (() => { try { const l = JSON.parse(mesa.elementos); return Array.isArray(l) ? l : []; } catch { return []; } })();
  const id = `${mesa.codigo || ""}-${lugar?.id || mesa.tema || ""}-${onde}-${chave(cena).replace(/[^a-z0-9]+/g, "-")}`, d = montar(onde, { semente: `${mesa.codigo || ""}|${lugar?.id || ""}`, cena, elementos, era });
  const nomeLugar = lugar ? lugar.chamado(en) : "", nome = cena || nomeLugar, hora = horaDaMesa(mesa, mundo.periodo);
  return { aberta: true, id, lugar: nomeLugar || nome, sala: id, nome, onde, colunas: d.colunas, linhas: d.linhas,
    cenario: { lugar: AMBIENTE[onde], clima: climaDe(onde, hora, mundo.clima, cena), era, ...d },
    // no formato da masmorra: uma página aberta antes desta versão desenha uma sala vazia em vez de falhar
    salas: [{ id, nome, entrada: false, x: 3, y: 3, l: 8, a: 7, h: 0, pecas: [] }], corredores: [], saidas: [] };
}

/** `d`: { db, salvarMesa }. */
function instalar({ db, salvarMesa }) {
  try { db.exec("ALTER TABLE mesas ADD COLUMN cena3d TEXT"); } catch (e) {}
  const buscar = (codigo) => db.prepare("SELECT * FROM mesas WHERE codigo = ?").get(codigo);
  /** Depois de cada narração fora do combate, já com o grupo no lugar certo do mapa do mundo. `dentro`: está nas salas da masmorra. */
  function aoNarrar(ctx, r, { combate, cenaAntes, dentro = false } = {}) {
    if (combate) return false;
    const mesa = buscar(ctx.codigo); if (!mesa) return false;
    const novo = { onde: aposNarrar(mesa, r, { cenaAntes, dentro }), lugar: lugarDaMesa(mesa)?.id || "" }, g = ler(mesa.cena3d);
    // a cena e os elementos novos ainda não estão no banco (server.js grava no fim): valem os da resposta
    const cena = typeof r?.cena === "string" && r.cena.trim() ? r.cena.trim().slice(0, 60) : mesa.cena || "", outra = cena !== (cenaAntes ?? mesa.cena ?? "");
    const elementos = Array.isArray(r?.elementos) ? r.elementos.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 40)).filter(Boolean).slice(0, 8) : outra ? [] : mesa.elementos;
    let passeio = null; try { passeio = require("./passeio").aposNarrar(db, ctx, { ...mesa, cena, elementos, cena3d: { ...novo, passeio: g?.passeio } }, r); } catch (e) { console.error("[passeio]", e.message); }
    if (passeio || g?.passeio) novo.passeio = passeio || g.passeio;
    if (!passeio && g && ["onde", "lugar", "hora"].every((k) => (g[k] || "") === (novo[k] || ""))) return false;
    salvarMesa(ctx.codigo, { cena3d: novo }); ctx.mesa.cena3d = novo; return true;
  }
  return { aoNarrar };
}

module.exports = { ELEMENTOS, LOCAIS, SUPERFICIE, AMBIENTE, FORA_DO_LUGAR, TAMANHO, tipoDoTexto, horaDaMesa, foraDeCasa, saiuPelaNarracao, chegouPelaNarracao, lugarNarrado, ondeValido, aberto, ondeEsta, aposNarrar, bloco, montar, climaDe, publica, instalar };
