/**
 * Variedade do Mestre, sem nenhuma chamada a mais à IA:
 *  - CRIATURAS: a lista de inimigos de cada tema, com papel, níveis e regiões. Todas têm corpo no mapa 3D (figura3d.js);
 *  - candidatos(): os poucos tipos que o Mestre recebe para a próxima luta, sorteados sem repetir as espécies das
 *    últimas lutas da mesa. O sorteio só muda depois de uma luta ou quando o grupo muda de região: assim o Mestre
 *    pode preparar o encontro com antecedência;
 *  - historico(): o que o Mestre relê a cada chamada. As narrações têm lugar garantido, por mais rolagens que haja;
 *  - blocoAntiRepeticao(): palavras gastas e o tipo de gancho da vez;
 *  - semRepetir(): sorteio que só repete quando a lista acaba (encontros de estrada, sementes de aventura).
 *
 * MESTRE_VARIEDADE=0 volta ao comportamento de antes.
 */
"use strict";

const { chave } = require("./regras");

/** Regiões do mundo. O mapa grande usa as mesmas. */
const REGIOES = { p: "povoado", e: "estrada", f: "mata", m: "montanha", a: "agua", s: "subsolo", r: "ruina", x: "ermo" };
const PAPEIS = { b: "bruto", g: "ágil", d: "atira de longe", c: "conjurador", n: "fraco, em bando", l: "líder" };

/** "tipo:papel:nível mínimo-máximo:regiões" (letras de REGIOES; * = qualquer uma). */
const LISTAS = {
  "classico": "goblin:n:1-4:efs|hobgoblin:b:2-8:emr|orc:b:1-8:emx|ogro:b:3-10:fmx|troll:b:5-14:fmsx|esqueleto:n:1-7:sr|zumbi:n:1-6:srx|múmia:b:5-13:rs|espectro:g:5-15:rs|vampiro:l:8-20:pr|cultista:c:1-12:psr|necromante:c:4-20:rs|bandido:g:1-7:pef|assassino:g:4-18:p|besteiro mercenário:d:1-12:pe|cavaleiro renegado:l:4-16:per|bruxa:c:2-12:fx|lobo:n:1-5:efm|lobo atroz:b:4-10:fm|lobisomem:l:5-14:pf|aranha gigante:g:1-9:fsr|morcego gigante:g:1-6:sm|enxame de ratos:n:1-4:psr|cobra venenosa:g:1-6:fxa|gosma:b:1-9:sr|basilisco:b:5-13:mrx|minotauro:b:5-14:sr|gárgula:b:4-13:pr|golem de pedra:b:7-18:rsm|elemental de fogo:c:6-16:smx|árvore viva:b:4-14:f|homem-peixe:g:1-9:a|caranguejo gigante:b:1-8:a|hidra:l:7-18:ax|dragão jovem:l:6-15:mrx|dragão:l:12-20:mrx|diabrete:g:2-10:rs|demônio:l:9-20:rs|kobold:n:1-4:smr|gnoll:b:2-9:ex|troll da ponte:b:4-12:ea",
  "escola-magia": "aranha gigante:g:1-9:fsr|armadura encantada:b:2-12:pr|fantasma:g:1-12:pr|bruxo sombrio:c:3-18:psr|gárgula:b:3-13:pm|boneco encantado:n:1-6:p|enxame de morcegos:n:1-6:sr|diabrete:g:1-8:ps|planta carnívora:b:2-11:f|sombra dos livros:c:2-10:p|sombra:g:3-13:sr|lobisomem:l:5-14:f|troll:b:4-13:sfm|serpente gigante:b:5-14:sa|golem de pedra:b:6-17:sr|homem-peixe:g:2-10:a|duende travesso:n:1-5:pf|fada maligna:c:2-11:f|cão de três cabeças:l:6-15:s|dragão jovem:l:7-17:m|ex-aluno mago:c:3-15:pe|cavaleiro sem cabeça:l:5-15:er|esqueleto:n:1-7:sr|gosma de poção:b:1-9:ps|golem de livros:n:1-6:p|basilisco:l:7-17:s|árvore viva:b:4-14:f|sombra alada:g:1-7:emx",
  "grande-jornada": "orc:b:1-9:emx|orc arqueiro:d:1-10:efm|lobo:n:1-5:efm|lobo atroz:b:3-10:emx|troll:b:4-14:msx|troll da caverna:b:6-15:s|espectro:g:4-15:erx|cavaleiro espectro:l:8-20:er|aranha gigante:g:2-11:fs|goblin:n:1-5:sm|hobgoblin:b:3-10:emr|bandido:g:1-8:pe|batedor das estepes:d:2-11:ex|guerreiro traidor:b:3-14:pr|feiticeiro caído:c:5-20:r|morto-vivo do pântano:n:2-9:x|árvore viva:b:5-15:f|morcego gigante:g:1-7:s|serpente marinha:l:7-17:a|tentáculo do lago:b:5-14:a|golem de pedra:b:7-18:mr|dragão:l:12-20:mr|demônio de fogo:l:13-20:s|gigante de pedra:b:8-18:m|esqueleto de rei:l:5-15:rs|corsário:g:3-12:a|gnoll:b:2-9:ex|espião encapuzado:g:1-10:pe",
  "tronos": "soldado:b:1-12:per|mercenário:b:1-14:pe|assassino:g:3-20:p|cavaleiro:l:3-18:per|lobo:n:1-6:efm|arqueiro:d:1-14:epfm|besteiro da muralha:d:2-13:mrp|bandido:g:1-8:ef|general mercenário:l:5-15:pe|selvagem das montanhas:b:1-11:mx|batedor selvagem:d:1-10:fmx|cão de guerra:n:1-8:pe|carrasco:b:3-13:p|espião:g:1-12:p|sacerdotisa fanática:c:3-16:pr|lutador de arena:b:2-12:p|pirata das ilhas:g:1-12:a|capitão pirata:l:5-16:a|guarda real:b:4-17:p|morto-vivo do gelo:n:4-14:mxr|cavaleiro morto-vivo:l:8-20:mxr|troll:b:7-17:mx|lobo atroz:b:4-12:fm|contrabandista:g:1-10:asp|recruta desertor:g:1-9:efr|cultista alquimista:c:3-14:ps|dragão jovem:l:9-19:rx",
  "horror-cosmico": "cultista:c:1-13:pasr|abominação:b:5-17:sra|profundo:b:2-13:a|possuído:n:1-10:p|horror alado:g:5-16:mrx|gângster:g:1-10:p|capanga:b:1-9:pe|cientista louco:c:2-13:p|carniçal:g:2-12:sr|enxame de ratos:n:1-5:sp|cão infernal:g:3-12:ex|sombra:g:3-14:prs|fantasma:g:2-12:pr|tentáculo:b:4-14:as|gosma negra:b:5-17:s|marinheiro afogado:n:1-9:a|sacerdote do abismo:l:6-20:asr|múmia:b:4-13:r|serpente gigante:b:4-13:fs|boneco de cera:n:1-8:p|cadáver reanimado:b:2-11:p|vulto na névoa:g:3-13:exf|aranha pálida gigante:g:3-12:sf|assassino de jaleco:g:2-12:p|lenhador lunático:b:1-9:pf|sapo gigante:n:1-7:ax|morcego gigante:g:1-8:sr|árvore viva:b:5-14:f",
  "piratas": "pirata:g:1-10:ap|marujo amaldiçoado:n:1-10:ar|tubarão:b:2-11:a|caranguejo gigante:b:1-10:a|soldado da marinha:d:1-12:ap|capitão pirata:l:4-18:ap|esqueleto pirata:n:1-9:rsa|contrabandista:g:1-9:pse|tentáculo do kraken:b:6-17:a|kraken:l:12-20:a|homem-peixe:g:2-12:a|cobra venenosa:g:1-7:fx|aranha gigante:g:2-10:fs|cão selvagem das ilhas:n:1-6:f|bruxa do mar:c:3-15:af|espírito afogado:g:3-13:ar|caçador de recompensas:l:3-14:pe|guerreiro canibal:b:1-10:f|xamã:c:3-14:f|golem de coral:b:6-16:ra|serpente marinha:l:7-18:a|atirador do convés:d:1-12:ap|morcego gigante:g:1-6:s|lagarto dos mangues:b:2-10:ax|cavaleiro inquisidor:l:5-15:p|ladrão do porto:g:1-8:p|sapo venenoso gigante:n:1-7:fx|enxame de ratos:n:1-4:sp|múmia:b:4-12:rs|golem de pedra:b:5-15:rm",
  "faroeste": "pistoleiro:d:1-14:pe|bandido:g:1-9:per|xerife corrupto:l:3-14:p|coiote:n:1-5:ex|cascavel:g:1-6:xm|caçador de recompensas:l:3-15:pe|atirador do desfiladeiro:d:2-13:mx|capanga da ferrovia:b:1-10:ep|lobo:n:1-6:fm|lobisomem:l:5-14:fpx|esqueleto pistoleiro:d:2-12:rx|morto-vivo:n:1-9:rx|cavaleiro sem cabeça:l:6-16:ex|espírito do deserto:g:3-14:x|cultista pregador:c:2-13:pr|bruxa:c:3-13:fx|escorpião gigante:b:2-11:x|vespa gigante:g:1-8:xf|touro furioso:b:1-9:ex|cavalo fantasma:g:3-11:ex|morcego gigante:g:1-7:s|mineiro possuído:b:1-10:s|serpente gigante:b:5-14:xa|ladrão de dinamite:g:2-11:sep|militar desertor:d:1-10:em|vampiro:l:7-18:p|autômato a vapor:b:4-15:pe|homem-lagarto:g:3-11:xa|enxame de ratos:n:1-4:ps|golem de pedra vermelha:b:6-16:m",
  "cyberpunk": "segurança corporativo:d:1-12:p|drone:g:1-10:pexr|gangue de rua:g:1-8:pr|ciborgue:b:2-15:pr|hacker:c:1-14:p|torreta:d:1-12:pr|robô de combate:b:4-17:pr|androide assassino:l:5-19:p|ninja corporativo:g:4-16:p|motoqueiro:g:1-10:e|franco-atirador:d:3-15:pr|mercenário:b:1-14:pe|traficante de implantes:c:1-10:ps|mutante do esgoto:b:1-11:s|cão robô:n:1-9:pr|mech:l:8-20:per|policial blindado:b:2-13:pe|lutador clandestino:b:1-10:p|sonda de vigilância:n:1-9:pr|barata mutante:n:1-7:s|agente secreto:l:4-15:p|cientista clandestino:c:2-12:ps|saqueador:g:1-8:xre|robô sentinela:b:2-12:r|fantasma holográfico:g:3-13:p|possuído pela rede:n:2-11:p|contrabandista:g:1-10:ase|tanque:l:9-20:ex|soldado das docas:d:1-11:a|gosma de nanites:b:5-15:sr",
  "opera-espacial": "soldado imperial:d:1-13:ps|robô de combate:b:3-16:psr|caçador de recompensas:l:3-16:pe|alienígena:g:2-14:sxf|pirata espacial:g:1-11:es|drone:g:1-10:esr|torreta:d:2-13:sr|comandante:l:4-17:ps|monge renegado:l:6-20:pr|contrabandista:g:1-10:pe|androide:b:2-13:ps|mech:l:8-20:pxr|inseto parasita:n:1-9:sf|rainha alienígena:l:9-20:s|lagarto das dunas:b:4-14:x|tentáculo do pântano:b:3-12:ax|dinossauro:b:4-14:fx|tiranossauro:l:9-19:f|lobo de cristal:n:2-10:mf|gladiador:b:2-13:p|cultista estelar:c:2-14:r|feiticeira do vazio:c:5-19:r|mutante:b:1-11:rs|robô de limpeza defeituoso:n:1-5:s|gosma espacial:b:2-12:sa|vespa gigante:g:2-10:fx|golem de asteroide:b:7-17:m|mercenário:b:1-13:pe|fantasma de dados:g:3-13:r|caçador nativo:d:1-10:fmx|espião sabotador:g:1-11:ps",
  "terra-devastada": "saqueador:g:1-9:exr|mutante:b:1-13:xrs|cão selvagem:n:1-6:ex|barata gigante:n:1-8:sr|guerreiro da estrada:b:1-12:e|motoqueiro:g:1-11:e|escorpião gigante:b:2-12:x|atirador de elite:d:2-14:rem|cultista da bomba:c:2-13:rp|zumbi radioativo:n:1-9:rp|rato gigante:n:1-5:sr|robô sentinela:b:3-14:rs|torreta:d:2-12:r|chefe de gangue:l:4-15:pe|canibal:b:1-10:fr|ladrão de água:g:1-8:px|tanque:l:9-20:ex|mech:l:8-19:r|drone:g:1-10:xr|lagarto gigante:b:3-12:x|vespa gigante:g:2-10:fx|gosma tóxica:b:2-12:sa|mutante gigante:l:7-18:xr|militar do abrigo:d:2-14:sp|cientista:c:2-13:s|caranguejo mutante:b:2-11:a|homem-peixe mutante:g:2-11:a|árvore mutante:b:4-13:f|lobo sem pelo:n:1-7:fm|corpo infectado:n:1-9:pr|mercenário de caravana:d:1-9:pe|elemental de areia:c:7-17:x",
  "londres-vapor": "autômato:b:2-15:pr|capanga:b:1-9:p|batedor de carteira:g:1-6:p|cientista louco:c:2-14:ps|lobisomem:l:5-15:pf|vampiro:l:7-20:p|assassino da névoa:g:3-15:p|gangue das docas:g:1-9:pa|policial corrupto:b:1-10:p|enxame de ratos:n:1-5:s|cadáver reanimado:b:2-12:ps|fantasma:g:2-13:pr|cultista da sociedade secreta:c:2-14:pr|ladrão de casaca:g:1-10:p|gárgula:b:3-13:pr|drone a vapor:g:2-11:p|aranha mecânica:g:2-12:sr|boneca de porcelana:n:1-8:p|boxeador:b:1-9:p|cão de caça:n:1-6:fe|cavaleiro duelista:l:3-15:p|contrabandista:g:1-9:ase|mutante costurado:b:4-15:p|múmia:b:4-13:pr|bruxa:c:2-13:p|caçador de feras:d:2-13:fex|autômato gigante:l:9-19:pe|gosma química:b:2-11:s|salteador de estrada:d:1-9:e|marinheiro bruto:b:1-9:a|tentáculo do rio:b:4-13:a|mercenário das montanhas:d:2-11:m",
  "olimpo": "sátiro:g:1-9:f|vespa gigante:g:2-11:m|ciclope:b:4-15:mx|hidra:l:7-19:ax|guerreiro de bronze:b:1-13:pr|minotauro:l:5-16:s|esqueleto guerreiro:n:1-9:rs|mulher-serpente:l:6-17:r|cobra gigante:b:3-12:fr|touro de bronze:b:4-14:ex|gigante:b:7-18:m|cérbero:l:8-19:s|cão infernal:g:3-12:s|espectro do submundo:g:4-15:sr|hoplita:b:1-12:pe|arqueiro persa:d:1-13:e|pirata:g:1-10:a|homem-peixe:g:2-11:a|feiticeira das ondas:c:3-14:a|caranguejo gigante:b:2-11:a|sacerdotisa de Hécate:c:3-16:er|gladiador:b:2-12:p|bandido:g:1-8:e|lobo:n:1-6:fm|golem em forma de leão:b:5-15:rx|autômato de bronze:l:7-18:rp|árvore viva:b:4-13:f|elemental de fogo:c:6-16:s|tentáculo de Cila:b:6-16:a|mercenário:g:1-11:pe|escorpião gigante:b:3-12:x|serpente marinha:l:8-18:a|enxame de vespas:n:1-6:f",
  "saga-viking": "guerreiro viking:b:1-12:pe|draugr:b:2-14:rsx|lobo:n:1-6:fme|troll:b:4-15:fms|berserker:b:2-14:pe|gigante de gelo:l:7-19:mx|lobo gigante:l:5-14:fmx|bruxa:c:2-14:fr|jarl rival:l:4-16:p|caçador arqueiro:d:1-12:fe|pirata saqueador:g:1-10:a|serpente marinha:l:7-19:a|fantasma do gelo:g:3-13:xr|aranha gigante:g:2-10:fs|dragão:l:10-20:mr|monge guerreiro saxão:b:1-10:p|soldado saxão:b:1-11:pe|anão traidor:b:3-13:sm|elfo negro:g:4-16:s|espectro:g:4-15:rs|golem de gelo:b:6-17:mx|morto-vivo afogado:n:2-11:a|sacerdote do lobo:c:3-15:fr|esqueleto:n:1-7:rs|homem-peixe:g:2-11:a|cão de guerra:n:1-7:pe|ladrão de gado:g:1-7:ep|tentáculo do abismo:b:6-16:a|árvore viva:b:5-14:f|elemental de gelo:c:6-16:xm|cultista das runas:c:2-13:rp|morcego gigante:g:1-7:s",
  "samurais": "ronin:b:1-14:pe|ninja:g:2-16:pf|oni:l:5-18:mrs|bandido:g:1-8:ef|espírito vingativo:g:2-14:pr|samurai traidor:l:3-16:p|arqueiro ashigaru:d:1-11:pe|soldado de lança:b:1-10:pe|raposa kitsune:c:3-15:f|aranha gigante:g:3-13:fs|esqueleto gigante:l:7-18:rx|monge guerreiro:b:2-13:m|espírito tengu:g:4-15:m|sapo demoníaco:g:2-11:a|serpente gigante:b:5-15:am|dragão:l:11-20:am|pirata wako:g:1-11:a|sombra felina:g:2-11:p|boneca amaldiçoada:n:1-8:p|feiticeiro onmyoji:c:3-16:pr|espírito de guarda-chuva:n:1-6:pr|cão infernal:g:3-12:er|assassina:g:3-15:p|general morto-vivo:l:8-19:r|zumbi:n:1-8:rx|lobo:n:1-6:fm|pistoleiro de arcabuz:d:2-13:pe|caranguejo gigante:b:2-10:a|árvore assombrada:b:4-13:f|elemental de vento:c:6-15:mx|lanceiro mercenário:b:2-12:e|morcego gigante:g:1-7:s|gosma das sombras:b:3-12:s",
  "lendas-brasil": "caipora:g:1-12:f|mula sem cabeça:b:4-15:ex|boitatá:l:5-17:fx|cuca:l:6-18:fs|capanga:b:1-9:pe|jagunço:d:1-12:pex|cangaceiro:g:1-13:ex|comandante dos jagunços:l:4-14:p|lobisomem:l:4-14:efp|morto-vivo corpo-seco:n:2-11:xe|saci:g:1-11:fe|curupira:g:2-13:f|cobra gigante:l:6-17:af|sucuri:b:3-12:a|assombração:g:1-12:pr|bruxa:c:2-13:f|garimpeiro bandido:g:1-8:am|caçador:d:1-10:f|enxame de vespas:n:1-6:f|morcego gigante:g:1-7:sm|aranha caranguejeira:g:2-10:fs|caranguejo gigante do mangue:b:2-10:a|homem-peixe dos rios:g:2-12:a|tentáculo do rio:b:5-14:a|árvore viva:b:4-14:f|touro encantado:b:3-13:ex|cavalo assombrado:g:3-12:ex|golem de barro:b:4-14:pr|feiticeiro:c:3-15:pr|cachorro do mato:n:1-6:fe|pirata de rio:g:1-10:a|esqueleto de bandeirante:n:2-11:rm|elemental de fogo:c:6-15:xm|sombra de onça:g:4-13:fm",
  "misterio-mansao": "mordomo suspeito:g:1-9:p|fantasma:g:1-13:pr|cão de guarda:n:1-7:pe|boneco amaldiçoado:n:1-9:p|assassino mascarado:l:3-16:p|lenhador:b:1-9:f|cozinheiro com cutelo:b:1-8:p|armadura vazia:b:2-13:pr|enxame de morcegos:n:1-6:rs|enxame de ratos:n:1-5:s|vampiro:l:7-18:rs|médico cientista louco:c:2-13:ps|cultista:c:2-14:sr|ladrão de joias:g:1-9:pe|vigia armado:d:1-10:pe|sombra:g:3-13:prs|gárgula:b:3-13:pm|cadáver reanimado:b:2-12:sr|bruxa:c:3-14:fr|espantalho:n:1-8:ex|lobo:n:1-6:fm|cavaleiro sem cabeça:l:5-15:er|múmia do museu:b:3-12:r|serpente:g:1-7:fsx|afogado do lago:n:2-10:a|boneco de cera:n:1-8:p|capanga do herdeiro:b:1-8:pe|aranha gigante:g:3-11:sr|árvore viva:b:5-13:f|tentáculo do poço:b:4-13:as|caçador:d:1-10:fm|fantasma da noiva:l:4-14:r",
  "ultimos-de-pe": "zumbi:n:1-10:*|zumbi corredor:g:1-12:per|saqueador:g:1-9:per|cão infectado:n:1-8:pef|militar:d:1-13:per|zumbi gigante:l:5-17:pr|zumbi blindado:b:2-13:rp|bandido sobrevivente:g:1-8:fe|atirador de telhado:d:2-13:p|canibal:b:1-10:fp|motoqueiro:g:1-10:e|líder cultista:l:3-14:pr|infectado do esgoto:b:2-11:s|enxame de ratos:n:1-6:s|zumbi afogado:n:1-9:a|cientista:c:2-12:ps|mutante:l:6-18:sr|robô sentinela:b:4-13:r|drone:g:2-10:pr|torreta:d:3-12:r|lobo faminto:n:1-7:fm|infectado rastejante:n:1-7:psr|mercenário:b:2-13:pe|cavalo infectado:b:2-9:ex|enxame de vespas:n:1-7:fx|lenhador lunático:b:1-9:pf|lutador fugitivo:b:1-9:r|pirata de rio:g:1-9:a|zumbi congelado:b:3-12:mx|caçador:d:1-10:fmx",
  "herois-mascarados": "capanga:n:1-8:pe|robô:b:2-14:psr|vilão mascarado:l:4-20:p|mercenário:d:1-13:pe|mutante:b:2-15:spx|ninja:g:2-15:p|cientista louco:c:2-15:ps|androide:b:4-16:p|mafioso:g:1-9:pa|feiticeira:c:4-18:pr|mech:l:8-20:pe|drone:g:1-11:pe|homem-lagarto:b:3-14:sa|criatura de gosma:b:3-14:s|elemental de fogo:c:6-17:pm|golem de asfalto:b:5-16:pe|agente traidor:d:2-13:p|atirador de elite:d:3-15:pm|lutador:b:1-11:p|motoqueiro:g:1-9:e|alienígena:g:5-17:rx|torreta:d:2-13:sr|tentáculo:b:5-15:a|vespa gigante:g:3-12:f|lobisomem:l:5-15:f|vampiro:l:6-17:pr|árvore viva:b:5-14:f|dinossauro de museu:b:4-14:r|cão robô:n:1-9:ps|ladrão de banco:g:1-8:p|soldado clone:n:2-12:rs|elemental de gelo:c:6-16:mx|enxame de ratos:n:1-6:s|tanque:l:9-19:e",
  "contos-sombrios": "lobo:n:1-6:fe|bruxa:c:2-16:fx|ogro:b:3-13:mfr|árvore viva:b:4-14:f|duende:n:1-7:fp|lobisomem:l:5-15:fp|cavaleiro sem cabeça:l:5-16:er|espantalho:n:1-9:ex|boneca amaldiçoada:n:1-8:p|gigante:l:7-18:m|troll da ponte:b:4-13:ea|fada maligna:c:3-15:f|vampiro:l:7-18:rp|caçador da rainha:d:2-13:f|soldado de brinquedo:n:1-9:p|corvo de sombra:g:2-10:xr|esqueleto:n:1-7:rs|aranha gigante:g:2-11:fs|enxame de ratos:n:1-6:ps|sapo gigante:n:1-8:ax|serpente encantada:g:2-11:fr|rainha feiticeira:l:8-20:r|armadura encantada:b:3-13:r|bandido:g:1-8:e|golem de palha:b:4-13:fm|espectro:g:4-14:rx|dragão jovem:l:7-17:mr|raposa trapaceira:g:1-8:fe|fantasma afogada:g:2-12:a|lenhador bruto:b:1-9:f|anão amaldiçoado:b:1-10:sm|gárgula:b:3-13:pr|homem-peixe:g:2-11:a|gosma de caldeirão:b:2-10:sp",
  "tavola-redonda": "cavaleiro negro:l:3-18:per|saxão:b:1-10:pe|dragão:l:9-20:mr|fada maligna:c:3-16:fa|gigante:b:7-18:m|cavaleiro verde:l:6-17:f|bruxa:c:2-14:fx|bandido:g:1-8:ef|arqueiro saxão:d:1-11:ef|lobo:n:1-6:fm|cavaleiro traidor:l:4-16:p|soldado do usurpador:b:1-11:pe|espectro:g:4-14:rx|esqueleto de cavaleiro:b:3-13:rs|serpente do lago:b:5-15:a|cão de caça infernal:g:3-12:ex|troll:b:5-14:msx|mercenário:b:1-12:pe|besteiro:d:1-12:pr|feiticeira:l:6-20:r|armadura encantada:b:3-14:r|árvore viva:b:5-14:f|selvagem picto:b:1-9:mx|assassino:g:3-15:p|druida caído:c:3-15:f|homem-peixe:g:2-10:a|aranha gigante:g:3-11:s|morcego gigante:g:1-6:s|dragão jovem:l:6-14:mr|golem em forma de leão:b:6-15:r|cavalo fantasma:g:3-12:ex|zumbi:n:1-8:xr|pirata irlandês:g:1-10:a|minotauro:b:6-15:s",
};

const CRIATURAS = Object.fromEntries(Object.entries(LISTAS).map(([tema, s]) => [tema, s.split("|").map((l) => {
  const [tipo, papel, nivel, regioes] = l.split(":"), [min, max] = nivel.split("-").map(Number);
  return { tipo, papel, min, max, regioes: regioes === "*" ? Object.values(REGIOES) : [...regioes].map((r) => REGIOES[r]) };
})]));

// ── Região da cena ──
const PALAVRAS = {
  subsolo: "caverna gruta tunel tuneis mina minas galeria galerias masmorra calabouco cripta catacumba catacumbas porao esgoto esgotos subsolo subterraneo metro bunker abrigo submundo adega cave dungeon mine tunnel crypt sewer cellar basement underground",
  agua: "porto cais doca docas praia costa mar ilha rio lago lagoa riacho cachoeira navio barco conves galeao mangue recife harbor harbour dock beach coast sea island river lake ship deck",
  montanha: "montanha montanhas penhasco desfiladeiro pico serra encosta passo cume pedreira colina geleira canion mountain cliff peak ridge canyon hill quarry",
  mata: "floresta mata bosque selva clareira arvoredo jardim pomar mato estufa forest woods jungle grove glade garden",
  ermo: "pantano brejo charco deserto duna dunas oasis tundra ermo descampado campina charneca sertao planicie campo campos swamp marsh desert dunes wasteland moor plains",
  ruina: "ruina ruinas templo santuario cemiterio tumulo mausoleu torre fortaleza abadia mosteiro altar abandonada abandonado laboratorio ruin ruins temple shrine cemetery graveyard tomb tower fortress abbey abandoned",
  estrada: "estrada trilha caminho ponte encruzilhada rodovia ferrovia trilhos acampamento caravana posto trem road trail path bridge crossroads highway railway camp train",
  povoado: "taverna taberna estalagem pousada bar cantina saloon pub cidade rua beco praca mercado vila vilarejo aldeia bairro castelo palacio salao salao casa mansao biblioteca escola sala quarto oficina loja banco delegacia estacao nave hangar fazenda tavern inn city street alley square market village town castle palace hall house mansion library school room shop station farm",
};
const INDICE = new Map(Object.entries(PALAVRAS).flatMap(([regiao, s]) => s.split(" ").map((p) => [p, regiao])));
/** Região de uma cena pelo nome: "Trilha da Pedreira" → estrada (a primeira palavra conhecida manda). "" se não reconhece. */
function regiaoDaCena(cena) {
  for (const p of chave(cena || "").split(/[^a-z0-9]+/)) { const r = INDICE.get(p); if (r) return r; }
  return "";
}

// ── Sorteio ──
/** Gerador de números com semente (mesma semente, mesma sequência). */
function sorteioFixo(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Uma criatura é "a mesma" pela primeira palavra que diz a espécie: "lobo atroz" e "lobo" contam como lobo. */
const VAZIAS = new Set(["enxame", "de", "do", "da", "dos", "das", "a", "o"]);
const especie = (tipo) => { const s = chave(tipo).split(/[^a-z0-9]+/).filter((p) => p && !VAZIAS.has(p) && !/^\d+$/.test(p))[0] || ""; return s.length > 4 ? s.replace(/s$/, "") : s; };

const LUTAS_SEM_REPETIR = 5;
const QUANTOS = 6;
/**
 * Os tipos para a próxima luta. `lutas`: [{ tipos: [..] }], da mais antiga para a mais nova.
 * Garante papéis diferentes, prefere a região da cena e só volta a uma espécie depois de LUTAS_SEM_REPETIR lutas.
 */
function candidatos({ tema, nivel = 1, regiao = "", lutas = [], semente = "" }) {
  const lista = CRIATURAS[tema] || CRIATURAS.classico, rng = sorteioFixo(`${semente}|${lutas.length ? lutas[lutas.length - 1].n || lutas.length : 0}|${regiao}`);
  const gastas = new Map();
  lutas.slice(-LUTAS_SEM_REPETIR).forEach((l, i, a) => (l.tipos || []).forEach((t) => gastas.set(especie(t), a.length - i)));
  // o jogo recalibra os números ao grupo: criatura fraca ainda serve num nível alto; a forte demais, não
  const nota = (c) => (nivel < c.min ? 20 + (c.min - nivel) * 3 : nivel > c.max ? 3 + (nivel - c.max) : 0)
    + (!regiao || c.regioes.includes(regiao) ? 0 : 8) + (gastas.has(especie(c.tipo)) ? 60 - gastas.get(especie(c.tipo)) * 6 : 0) + rng() * 7;
  const ordem = lista.map((c) => ({ c, v: nota(c) })).sort((a, b) => a.v - b.v);
  const escolhidos = [], especies = new Set(), papeis = {};
  // papéis diferentes primeiro, mas só entre os que servem ao lugar e ao nível: sem isso, o único atirador do tema viria sempre
  for (const [limite, teto] of [[1, 8], [2, 8], [2, 20], [9, 999]]) for (const { c, v } of ordem) {
    if (escolhidos.length >= QUANTOS) break;
    if (v >= teto || especies.has(especie(c.tipo)) || (papeis[c.papel] || 0) >= limite) continue;
    escolhidos.push(c); especies.add(especie(c.tipo)); papeis[c.papel] = (papeis[c.papel] || 0) + 1;
  }
  return escolhidos;
}

/** Bloco do contexto, fora do combate. */
function blocoDeInimigos({ tema, nivel, cena, regiao, lutas = [], semente }) {
  const r = regiao || regiaoDaCena(cena), l = candidatos({ tema, nivel, regiao: r, lutas, semente });
  const antes = [...new Set(lutas.slice(-LUTAS_SEM_REPETIR).flatMap((x) => x.tipos || []))];
  return `\nINIMIGOS DA PRÓXIMA LUTA: em "tipo", mande a espécie da criatura (minúsculas, sem número). `
    + `Escolha 1 ou 2 destes tipos, os que melhor servirem à história: ${l.map((c) => `${c.tipo} (${PAPEIS[c.papel]})`).join(", ")}. `
    + `Se a cena do arco já disser quem é o inimigo, vale o arco, misturado com um destes. Dê a cada um nome, jeito e motivo próprios.`
    + (antes.length ? `\nJÁ ENFRENTADOS nas últimas lutas (não use de novo, a não ser que a história exija; se voltarem, com outra tática e outro motivo): ${antes.join(", ")}.` : "")
    + `\nVarie também o jeito da luta em relação à anterior: emboscada, defesa de alguém, perseguição, duelo, invasão, fuga, disputa por um objeto.`;
}

// ── Chefe da luta ──
/** Espécies que só aparecem como líder nas listas ("dragão" sim; "cavaleiro", que num tema é soldado comum, não). */
const SO_LIDER = (() => {
  const todas = Object.values(CRIATURAS).flat(), comuns = new Set(todas.filter((c) => c.papel !== "l").map((c) => chave(c.tipo)));
  return new Set(todas.filter((c) => c.papel === "l").map((c) => chave(c.tipo)).filter((t) => !comuns.has(t)));
})();
const TITULOS = new Set("chefe lider capitao capita comandante xerife general rei rainha imperador imperatriz principe princesa lorde lord senhor senhora barao baronesa conde condessa patrao patroa jarl boss chief captain leader king queen warlord".split(" "));
const primeiraPalavra = (s) => chave(s).split(/[^a-z0-9]+/).filter((p) => p && !VAZIAS.has(p))[0] || "";
/**
 * Quem é chefe entre os inimigos que o Mestre mandou (Set com os próprios itens): a luta nunca copia um chefe.
 * Vale quem o Mestre marcou ("chefe": true), quem é de uma espécie que só aparece como líder, quem tem título de chefe
 * no começo do nome ou do tipo, quem tem de longe mais vida que os outros e quem veio sozinho com a vida de um grupo.
 */
function chefesDaLuta(lista, nJogadores = 1, nivel = 1) {
  const pv = (i) => Number(i.pv) || 7, soma = lista.reduce((s, i) => s + pv(i), 0);
  return new Set(lista.filter((i) => i.chefe === true || [i.nome, i.tipo].some((x) => SO_LIDER.has(chave(x || "")) || TITULOS.has(primeiraPalavra(x || "")))
    || (lista.length > 1 ? pv(i) >= 2.5 * (soma - pv(i)) / (lista.length - 1) : nJogadores > 1 && pv(i) >= Math.max(25, 4 * nJogadores * nivel))));
}

// ── Diário que o Mestre relê ──
const NARRACOES = 9, OUTRAS = 8;
/**
 * Das linhas do diário (da mais antiga para a mais nova), as que o Mestre relê: as últimas narrações, as ações dos
 * jogadores desde a primeira delas e só as últimas rolagens e avisos. Sem repetir e na ordem.
 */
function historico(linhas, { narracoes = NARRACOES, outras = OUTRAS } = {}) {
  const narr = linhas.filter((l) => l.tipo === "narr").slice(-narracoes), desde = narr[0]?.id ?? -Infinity;
  const acoes = linhas.filter((l) => l.tipo === "acao" && l.id >= desde).slice(-narracoes * 2);
  const resto = linhas.filter((l) => l.tipo !== "narr" && l.tipo !== "acao").slice(-outras);
  return [...narr, ...acoes, ...resto].sort((a, b) => a.id - b.id);
}

// ── Palavras gastas e gancho da vez ──
const COMUNS = new Set(("sobre entre depois antes ainda agora enquanto porque quando mesmo mesma outro outra outros outras vocês voces grupo todos todas cada pelos pelas aquele aquela aquilo esses essas estes estas "
  + "seus suas dele dela deles delas muito muita pouco apenas parece estava estão estao foram sendo fazer fazem diante frente atrás atras dentro perto longe direção direcao momento their there where while still about after before again would could which these those other party group around through").split(" "));
/** Palavras de conteúdo que apareceram em 3 ou mais das últimas narrações (sem nomes próprios nem as da cena). */
function palavrasGastas(narracoes, fora = []) {
  const proibidas = new Set(fora.flatMap((x) => chave(x).split(/[^a-z0-9]+/))), em = new Map();
  for (const texto of narracoes.slice(-10)) {
    const vistas = new Set();
    for (const [i, p] of String(texto || "").split(/\s+/).entries()) {
      const limpa = p.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""), k = chave(limpa);
      if (k.length < 5 || COMUNS.has(limpa.toLowerCase()) || COMUNS.has(k) || proibidas.has(k) || vistas.has(k)) continue;
      if (i && /^\p{Lu}/u.test(limpa) && !/[.!?—]$/.test(String(texto).split(/\s+/)[i - 1])) { proibidas.add(k); em.delete(k); continue; }   // nome próprio
      vistas.add(k); const a = em.get(k) || { n: 0, p: limpa.toLowerCase() }; a.n++; em.set(k, a);
    }
  }
  return [...em.values()].filter((a) => a.n >= 3).sort((a, b) => b.n - a.n).slice(0, 8).map((a) => a.p);
}
const GANCHOS = ["alguém que quer algo do grupo e diz o preço", "um objeto fora do lugar que conta o que houve ali", "uma notícia ou um recado que muda o plano", "alguém que mente mal, e dá para notar",
  "um prazo que acabou de ficar mais curto", "um caminho novo que se abre (uma passagem, um convite, uma carona)", "a consequência de algo que o grupo fez antes", "um rival ou aliado que faz a sua jogada",
  "uma escolha entre duas coisas boas ou duas ruins", "algo do passado de um dos personagens que aparece aqui", "o lugar que muda: o tempo, a luz, a água, a multidão", "uma oportunidade que não vai durar"];
/** Fora do combate: o que não repetir e um tipo de gancho diferente a cada narração, em rodízio. */
function blocoAntiRepeticao({ recentes = [], nomes = [], semente = "", total = 0 }) {
  const narr = recentes.filter((r) => r.tipo === "narr").map((r) => r.texto), gastas = palavrasGastas(narr, nomes);
  const inicio = Math.floor(sorteioFixo(semente)() * GANCHOS.length);
  const aberturas = [...new Set(narr.slice(-4).map((t) => String(t).split(/\s+/).slice(0, 4).join(" ")).filter(Boolean))];
  return `\n\nPARA NÃO SE REPETIR:`
    + (gastas.length ? `\n- Palavras gastas nas últimas narrações (troque a imagem, não só a palavra): ${gastas.join(", ")}.` : "")
    + (aberturas.length ? `\n- Não comece como as últimas: ${aberturas.map((a) => `"${a}…"`).join(", ")}.` : "")
    + `\n- Gancho desta vez, se couber na cena: ${GANCHOS[(inicio + total) % GANCHOS.length]}.`;
}

/** Sorteia de `lista` um índice que não esteja em `usados`; quando acabam, recomeça (sem repetir o último). */
function semRepetir(tamanho, usados = [], rng = Math.random) {
  let u = usados.filter((i) => Number.isInteger(i) && i >= 0 && i < tamanho);
  if (u.length >= tamanho) u = u.slice(-1);
  const livres = Array.from({ length: tamanho }, (_, i) => i).filter((i) => !u.includes(i));
  const i = livres[Math.floor(rng() * livres.length) % livres.length];
  return { i, usados: [...u, i] };
}

module.exports = { CRIATURAS, REGIOES, PAPEIS, GANCHOS, regiaoDaCena, sorteioFixo, especie, candidatos, chefesDaLuta, blocoDeInimigos, historico, palavrasGastas, blocoAntiRepeticao, semRepetir, LUTAS_SEM_REPETIR };
