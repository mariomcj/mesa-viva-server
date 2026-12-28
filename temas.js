/**
 * Temas da história e durações da aventura.
 *
 * Cada tema tem uma parte pública (id, nome, inspiracao, resumo, icone — vai para o app)
 * e uma parte só do servidor:
 *   ambientacao  instruções ao Mestre: mundo, clima, conflitos, vilões típicos
 *   fichas       como reinterpretar raças, classes, magias e equipamento no tema
 *                (a mecânica não muda: só nome, sabor e descrição)
 *   estiloImagem estilo das imagens de fundo geradas
 *   estiloMapa   materiais e cores do mapa de combate visto de cima (em inglês, vai no prompt da imagem)
 *   sementes     elementos sorteados no começo da aventura, para duas mesas do mesmo tema
 *                terem histórias diferentes
 *
 * Propriedade intelectual: temas inspirados em obras protegidas usam mundo, nomes e personagens
 * ORIGINAIS. Só obras em domínio público (mitologias, folclore, Rei Artur, Sherlock Holmes,
 * Irmãos Grimm, Lovecraft) podem usar figuras canônicas.
 */
"use strict";

const crypto = require("crypto");
const { NOMES } = require("./nomes-temas");

const TEMAS = [
  {
    id: "classico",
    nome: "Fantasia Clássica",
    inspiracao: "Inspirado em D&D",
    resumo: "Masmorras, dragões e tavernas cheias de boatos.",
    icone: "espada",
    ambientacao: "Fantasia medieval clássica num mundo original: vilas de fronteira, estradas perigosas, ruínas de impérios esquecidos e masmorras cheias de armadilhas. As tavernas são o lugar dos boatos, dos contratos e das encrencas. Conflitos típicos: monstros saqueando vilas, tesouros perdidos, cultos tentando despertar algo antigo, rivalidade com outros aventureiros. Vilões típicos: chefes goblins e hobgoblins, necromantes, dragões jovens e gananciosos, bandidos com patronos poderosos. A magia existe, é rara e respeitada, e os deuses respondem a quem tem fé.",
    fichas: "Raças e classes como são: Humano, Anão, Elfo, Halfling, Meio-orc, Orc, Draconato, Gnomo e Infernal; Guerreiro, Ladino, Mago, Clérigo, Artífice e Monge. As magias têm a cara clássica que o nome sugere. Antecedentes de fantasia medieval: ferreiro, caçador, acólito de templo, órfão de rua, escudeiro, aprendiz de mago. Equipamento medieval: espadas, machados, arcos, armaduras de couro ou cota de malha, tochas, corda e rações de viagem.",
    estiloImagem: "pintura digital de fantasia medieval clássica, luz de tochas e velas, cores quentes, estilo de ilustração de livro de RPG",
    estiloMapa: "medieval fantasy dungeon and countryside, worn flagstones, wooden planks, crates and barrels, torches casting warm pools of light, warm earthy palette",
    sementes: [
      "um mapa rasgado em três pedaços, cada um com um dono diferente",
      "uma vila que culpa os aventureiros por um sumiço",
      "um dragão jovem que prefere negociar a lutar",
      "a masmorra é, na verdade, a prisão de algo que não deve sair",
      "o contratante mente sobre o que há lá dentro",
      "um grupo rival de aventureiros chega primeiro",
      "uma ponte antiga é o único caminho, e algo a guarda",
      "um tesouro amaldiçoado que muda quem o carrega",
      "uma festa da colheita interrompida por um ataque",
      "um goblin desertor que pede ajuda ao grupo",
      "uma torre de mago abandonada que acende sozinha à noite",
    ],
  },
  {
    id: "escola-magia",
    nome: "Escola de Magia",
    inspiracao: "Inspirado em Harry Potter",
    resumo: "Um castelo-escola, casas rivais e um segredo proibido.",
    icone: "varinha",
    ambientacao: "Um castelo-escola de magia escondido do mundo comum, com nome original (por exemplo, o Colégio de Altavela): torres que mudam de lugar, escadas caprichosas, estufas de plantas perigosas, salas proibidas e retratos que cochicham. Os alunos se dividem em quatro casas rivais com nomes originais (por exemplo, Casa da Lanterna, Casa da Raiz, Casa da Maré e Casa do Cometa), que disputam pontos, duelos e torneios. Conflitos típicos: um segredo proibido nas profundezas do castelo, um professor que esconde algo, um artefato roubado, uma criatura solta, um ex-aluno que voltou para se vingar. O mundo comum não sabe da magia, e guardar esse segredo importa. Use apenas nomes, feitiços, criaturas, esportes e lugares originais, sem nada próprio dos livros ou filmes que inspiram o tema.",
    fichas: "Os personagens são alunos do terceiro ou quarto ano (ou um jovem zelador, um monitor, um aprendiz de professor). A raça vira origem: Humano = de família comum ou de magos; Anão = de uma família de ourives das minas encantadas; Elfo = de linhagem feérica antiga; Halfling = de uma família de cozinheiros e herbalistas da escola; Meio-orc = bolsista de uma linhagem de guardiões das montanhas. A classe vira vocação: Guerreiro = campeão de duelos e de esportes mágicos; Ladino = mestre das passagens secretas e das travessuras; Mago = estudioso de feitiços; Clérigo = aprendiz de curandeiro e de magia de proteção. As magias viram feitiços de aula feitos com varinha, com o mesmo efeito (Bola de Fogo = feitiço de chama; Sono = feitiço de sonolência; Mãos Mágicas = feitiço de levitar objetos; Escudo Arcano = feitiço de bloqueio). Equipamento: varinha, uniforme com o brasão da casa, livros de feitiços, caldeirão de bolso, um bicho de estimação. Raças e classes novas (mesma mecânica): Orc = de uma família de guerreiros de presas, forte e direta; Draconato = descende dos dragões do castelo, com escamas e sopro; Gnomo = pequeno inventor que vive nas oficinas do porão da escola; Infernal = de uma família marcada por um pacto antigo com o fogo; Artífice = fabricante de varinhas, poções e engenhocas; Monge = aluno das artes do corpo e do sopro interior.",
    estiloImagem: "ilustração de fantasia juvenil, castelo gótico encantado, velas flutuantes, luz dourada e azul, clima de mistério acolhedor, estilo capa de livro ilustrada",
    estiloMapa: "enchanted gothic castle school, polished stone floors, rugs, long wooden tables, bookshelves, floating candles as small glowing dots, gold and deep blue palette",
    sementes: [
      "um corredor que só aparece em noite de lua nova",
      "o diário de um aluno desaparecido há cinquenta anos",
      "a final do torneio entre as casas foi sabotada",
      "um professor novo que ninguém lembra de ter contratado",
      "uma planta das estufas fugiu e não para de crescer",
      "a biblioteca proibida perde um livro por noite",
      "um colega rival pede ajuda escondido",
      "os retratos do castelo pararam de falar",
      "um baile de inverno em que alguém troca de rosto",
      "uma prova final muito mais perigosa do que parece",
      "o fundador do colégio deixou uma charada nas fundações",
    ],
  },
  {
    id: "grande-jornada",
    nome: "A Grande Jornada",
    inspiracao: "Inspirado em O Senhor dos Anéis",
    resumo: "Uma comitiva, um artefato perigoso e um senhor sombrio.",
    icone: "anel",
    ambientacao: "Um mundo antigo de fantasia épica, original, no seu crepúsculo: reinos humanos enfraquecidos, salões de anões esquecidos, florestas élficas que se despedem do mundo, vales tranquilos que nunca viram guerra. Um artefato perigoso, criado por você (uma coroa, um cálice, uma pedra ou um anel com nome original), precisa ser levado para longe, escondido ou destruído, e um senhor sombrio, também original, o procura com servos e espiões. Conflitos típicos: a própria viagem (montanhas, pântanos, travessias), a tentação do artefato, a lealdade dentro da comitiva, aliados que precisam ser convencidos. Vilões típicos: o senhor sombrio, seus cavaleiros sem rosto, um mago traidor, hordas de orcs e lobos. Tom de amizade, esperança e sacrifício. Nunca use nomes, lugares, povos, idiomas ou objetos próprios da obra que inspira o tema.",
    fichas: "Raças como povos antigos: Humano = guardião de fronteira ou herdeiro de um reino caído; Anão = guerreiro dos salões de pedra; Elfo = viajante de uma floresta que está partindo; Halfling = gente pequena e pacata de vales verdes, que nunca quis aventuras; Meio-orc = alguém que fugiu das hordas do senhor sombrio. Classes: Guerreiro = escudeiro, capitão ou batedor; Ladino = andarilho, ladrão arrependido; Mago = sábio errante, estudioso de runas; Clérigo = guardião de um santuário, curandeiro de ervas. As magias têm ar antigo e discreto, de luzes, runas e cantos, com o mesmo efeito (Mísseis Mágicos = setas de luz; Visão das Sombras = olhos de coruja; Escudo Arcano = runa de proteção). Equipamento: capa de viagem, cajado, espada herdada, mapas, cachimbo, pão de viagem. Raças e classes novas (mesma mecânica): Orc = guerreiro das tribos das estepes, forte e feroz; Draconato = de uma linhagem tocada pelo sangue dos dragões antigos; Gnomo = povo miúdo das tocas, inventivo e esperto; Infernal = carrega no sangue o fogo de uma sombra antiga; Artífice = ferreiro de runas que dá vida ao metal; Monge = asceta das montanhas que luta de mãos nuas.",
    estiloImagem: "pintura épica de fantasia em estilo óleo clássico, paisagens vastas e montanhas, luz de crepúsculo, tons terrosos e dourados, sensação de jornada",
    estiloMapa: "epic high-fantasy wilderness, grassy hills, rocky outcrops, ancient ruins, winding dirt paths, earthy greens and golds",
    sementes: [
      "a comitiva precisa atravessar uma montanha que dizem estar viva",
      "um dos membros começa a ouvir a voz do artefato",
      "um reino aliado se recusa a abrir os portões",
      "um velho guardião pede para carregar o artefato",
      "os servos do senhor sombrio aprenderam a se disfarçar",
      "a única ponte de pedra foi derrubada",
      "um rio que só se atravessa pagando um preço",
      "uma floresta onde o tempo passa diferente",
      "um mapa que mostra um caminho que não existe mais",
      "um espião dentro do acampamento",
      "o artefato só pode ser destruído no lugar onde nasceu",
    ],
  },
  {
    id: "tronos",
    nome: "Tronos e Traições",
    inspiracao: "Inspirado em Game of Thrones",
    resumo: "Casas nobres, alianças frágeis e punhais no escuro.",
    icone: "coroa",
    ambientacao: "Um reino feudal original, frio e áspero, dividido entre casas nobres com brasões, lemas e rancores de gerações (crie nomes originais). A coroa está fraca, a sucessão é disputada e cada banquete pode ser uma armadilha. Conflitos típicos: casamentos arranjados, conspirações, assassinatos, cercos, juramentos quebrados, rumores de criaturas antigas nas terras geladas. Vilões típicos: o conselheiro que sorri, a matriarca implacável, o irmão bastardo ambicioso, o mercenário que vende lealdade. A política pesa tanto quanto a espada, e ninguém é totalmente bom ou mau. Nunca use casas, lugares, personagens, títulos ou frases próprios da obra que inspira o tema.",
    fichas: "Raças como povos e linhagens do reino: Humano = nobre menor, servo ou soldado; Anão = mestre de minas e cobrador de dívidas das montanhas; Elfo = de um povo quase extinto, visto com desconfiança; Halfling = criado, cozinheiro ou espião da corte; Meio-orc = filho de um povo selvagem das terras geladas. Classes: Guerreiro = cavaleiro juramentado, mercenário ou guarda; Ladino = espião, envenenador, mestre de segredos; Mago = sábio da corte ou alquimista, raro e temido; Clérigo = sacerdote de uma fé antiga ou de uma fé nova. A magia é rara e suspeita: as magias viram alquimia, venenos e rituais, com o mesmo efeito (Sono = pó sonífero; Bola de Fogo = fogo alquímico; Curar Ferimentos Leves = unguento de ervas do curandeiro). Equipamento: brasão da casa, espada longa, adaga escondida, carta lacrada, anel de sinete. Raças e classes novas (mesma mecânica): Orc = guerreiro das tribos selvagens além do mar; Draconato = descendente da antiga casa dos senhores de dragões; Gnomo = pequeno artesão das torres de relógio da capital; Infernal = nascido sob o fogo de um culto antigo; Artífice = construtor de trabucos, bestas e engenhos; Monge = monge guerreiro de um mosteiro nas montanhas.",
    estiloImagem: "pintura sombria de fantasia medieval realista, castelos de pedra, neve e estandartes, luz fria e cinzenta, contraste dramático, estilo cinematográfico",
    estiloMapa: "grim realistic medieval setting, cold grey stone, snow patches, mud, wooden palisades, fallen banners, desaturated cold palette with red accents",
    sementes: [
      "um casamento real daqui a três dias",
      "o rei morreu e ninguém ainda sabe",
      "uma carta prova que o herdeiro não é filho do rei",
      "um torneio em que um campeão será envenenado",
      "uma casa menor pede proteção contra uma maior",
      "um refém valioso escapou",
      "um cerco a uma fortaleza com comida para uma semana",
      "um conselheiro que serve a duas casas",
      "um juramento antigo obriga o grupo a lutar por quem odeia",
      "algo desce das terras geladas e ninguém acredita",
      "uma dívida de sangue cobrada em pleno banquete",
    ],
  },
  {
    id: "horror-cosmico",
    nome: "Horror Cósmico",
    inspiracao: "Inspirado em Lovecraft",
    resumo: "Cultos, vilas no litoral e verdades que enlouquecem.",
    icone: "tentaculo",
    ambientacao: "Nova Inglaterra dos anos 1920: cidadezinhas costeiras decadentes, universidades com bibliotecas proibidas, pântanos e ilhas onde o mar sussurra. Os contos de Lovecraft são de domínio público, então você pode usar Arkham, Innsmouth, Dunwich, a Universidade Miskatonic, o Necronomicon, Dagon, Cthulhu e os Profundos. Conflitos típicos: desaparecimentos, cultos que preparam um ritual, livros que não deviam ser lidos, heranças malditas, criaturas que não deveriam existir. O horror cresce devagar, com pistas, sons, cheiros e coisas vistas de relance; os inimigos raramente aparecem por inteiro. Vitórias custam caro e nunca são completas: fechar um portal, queimar um livro, salvar alguns. Sem violência gráfica: o medo vem do desconhecido.",
    fichas: "Os personagens são investigadores comuns. A raça vira origem (mesma mecânica): Humano = qualquer pessoa; Anão = alguém baixo e robusto, mineiro ou estivador; Elfo = alguém de beleza estranha, de família antiga e reclusa; Halfling = pessoa miúda e esquecida, criado ou jornaleiro; Meio-orc = alguém de aparência rude, marinheiro ou boxeador. Classes: Guerreiro = veterano da Grande Guerra ou policial; Ladino = jornalista, detetive particular, contrabandista de bebida; Mago = professor de ocultismo, estudioso de línguas mortas; Clérigo = padre, médico ou enfermeira. As magias são rituais perigosos de livros antigos, com o mesmo efeito, mas sempre com um custo de tremedeira, cheiro de ozônio ou um sussurro (Escudo Arcano = sinal arcano traçado com giz; Raio de Gelo = toque do vazio; Visão das Sombras = olhos que veem o que não deviam). Equipamento: lanterna, revólver, caderno de anotações, recortes de jornal, crucifixo, frasco de uísque. Raças e classes novas (mesma mecânica): Orc = lutador de rinhas clandestinas, forte e sem medo; Draconato = de uma vila costeira onde todos têm escamas na pele; Gnomo = pequeno relojoeiro de mãos firmes e mente rápida; Infernal = nascido de um pacto com algo que não é deste mundo; Artífice = engenhoqueiro de aparelhos estranhos; Monge = mestre de artes marciais vindo do Oriente.",
    estiloImagem: "ilustração de horror cósmico nos anos 1920, névoa marítima, tons verde-acinzentados e sépia, sombras profundas, pavor silencioso, estilo pintura a óleo sombria",
    estiloMapa: "1920s cosmic horror coast, rotting wooden docks, wet cobblestones, patches of fog, strange carvings, sickly green-grey and sepia palette",
    sementes: [
      "a carta de um parente morto convida o grupo para a leitura do testamento",
      "um farol que acende sem faroleiro",
      "pescadores de Innsmouth vendem peixes que ninguém reconhece",
      "um livro sumiu da biblioteca da Miskatonic e o bibliotecário está mudado",
      "um eclipse daqui a quatro noites",
      "uma ilha surgiu no mar depois da tempestade",
      "um culto disfarçado de clube de cavalheiros",
      "todo o grupo tem o mesmo sonho",
      "uma escavação encontrou uma cidade de ângulos impossíveis",
      "um paciente do sanatório fala uma língua morta",
      "uma criança sabe coisas que não devia",
    ],
  },
  {
    id: "piratas",
    nome: "Mares de Piratas",
    inspiracao: "Inspirado em Piratas do Caribe",
    resumo: "Navios, tesouros amaldiçoados e motins em alto-mar.",
    icone: "navio",
    ambientacao: "Um arquipélago tropical original na era de ouro da pirataria: portos sem lei, fortes da coroa, ilhas fora dos mapas, recifes e tempestades. Tesouros amaldiçoados, mapas falsos, motins e as lendas do mar (sereias, navios-fantasma, o kraken das histórias de marinheiro) convivem com a marinha, os mercadores e os caçadores de recompensa. Conflitos típicos: corrida por um tesouro, fuga da marinha, uma maldição a ser quebrada, traição da tripulação, duelo com um capitão rival. Vilões típicos: almirante obcecado, capitão pirata amaldiçoado, governador corrupto, bruxa do mar que cobra caro. Tom de aventura, humor e bravata. Nunca use personagens, navios, ilhas ou maldições próprios da obra que inspira o tema; crie capitães, navios e ilhas originais.",
    fichas: "Raças como gente do mar: Humano = marinheiro de qualquer porto; Anão = mestre-artilheiro ou carpinteiro de bordo; Elfo = navegador de olhos cor de tempestade, nascido entre as ilhas; Halfling = grumete, cozinheiro ou batedor de carteiras do porto; Meio-orc = arpoador ou brutamontes de abordagem. Classes: Guerreiro = espadachim, artilheiro, contramestre; Ladino = contrabandista, trapaceiro, ladrão do cais; Mago = feiticeiro do mar, cartógrafo de mapas encantados; Clérigo = curandeiro de bordo, devoto de uma deusa do mar com nome original. As magias têm cara de mar e de superstição, com o mesmo efeito (Raio de Gelo = jato de água gelada do fundo do mar; Passos Longos = correr sobre as ondas; Bola de Fogo = barril de pólvora encantado; Sono = canto de sereia). Equipamento: sabre, pistola de pederneira, bússola, luneta, chapéu de três pontas, garrafa de rum. Raças e classes novas (mesma mecânica): Orc = pirata enorme das ilhas selvagens; Draconato = descende das serpentes do mar, com escamas; Gnomo = pequeno faz-tudo que conserta qualquer navio; Infernal = marcado por um pacto com o fundo do mar; Artífice = fabrica pistolas, bombas e engenhocas; Monge = briguento de mãos nuas das tavernas.",
    estiloImagem: "pintura de aventura pirata, mar turquesa e céu de tempestade, velas e cordames, luz dourada do pôr do sol, cores vivas, estilo ilustração de aventura clássica",
    estiloMapa: "pirate adventure, ship decks with planks and cannons, sandy beaches, turquoise shallows, palm tree canopies, ropes and crates, vivid warm palette",
    sementes: [
      "um mapa tatuado nas costas de um prisioneiro",
      "um navio-fantasma que aparece nas noites de neblina",
      "o tesouro amaldiçoado transforma quem o toca em criatura do mar",
      "um motim prestes a estourar no próprio navio do grupo",
      "uma ilha que só aparece na maré baixa",
      "a marinha oferece perdão em troca de um capitão",
      "uma sereia presa no aquário de um governador",
      "um duelo marcado na praia ao amanhecer",
      "um porto pirata em festa no dia do leilão de um refém",
      "o tesouro é, na verdade, uma pessoa",
      "uma tempestade que persegue o navio",
    ],
  },
  {
    id: "faroeste",
    nome: "Faroeste Sobrenatural",
    inspiracao: "Inspirado em Red Dead e Deadlands",
    resumo: "Pistoleiros, cidades-fantasma e pactos no deserto.",
    icone: "revolver",
    ambientacao: "Um Velho Oeste original, poeirento e assombrado, por volta de 1870: cidades de fronteira, ferrovias avançando, minas de prata, desertos e cânions onde coisas antigas acordam. Pistoleiros, xerifes, pregadores e caçadores de recompensa convivem com mortos que não descansam, pactos feitos na encruzilhada e espíritos do deserto. Conflitos típicos: uma cidade dominada por um barão, um bando de foras da lei com um poder estranho, uma mina amaldiçoada, uma dívida de alma, um duelo ao meio-dia. Vilões típicos: barão da ferrovia, pistoleiro que não morre, pregador falso, o homem de preto da encruzilhada. Os povos nativos têm vozes, razões e saberes próprios: nada de estereótipos. Nunca use personagens, bandos, minerais, termos ou lugares próprios das obras que inspiram o tema.",
    fichas: "Raças como gente da fronteira: Humano = colono, vaqueiro, imigrante; Anão = minerador baixinho e cabeça-dura; Elfo = viajante de feições estranhas que parece nunca envelhecer; Halfling = jogador de cartas, telegrafista, garoto de recados; Meio-orc = boxeador de feira, trabalhador da ferrovia, caçador do ermo. Classes: Guerreiro = pistoleiro, xerife, ex-soldado; Ladino = trapaceiro de cartas, ladrão de trem, batedor; Mago = vendedor de elixires, cartomante, feiticeiro de encruzilhada; Clérigo = pregador itinerante, curandeira, médico de cidade pequena. As magias viram milagres, truques de baralho e pactos, com o mesmo efeito (Mísseis Mágicos = cartas de baralho afiadas; Arma Espiritual = revólver fantasma; Curar Ferimentos Leves = oração do pregador; Bola de Fogo = dinamite encantada). Equipamento: revólver, rifle de alavanca, chapéu, laço, cavalo, cantil, Bíblia gasta. Raças e classes novas (mesma mecânica): Orc = lenhador gigante das serras, forte como um touro; Draconato = nascido de uma linhagem escamosa do deserto; Gnomo = pequeno inventor da loja de relógios; Infernal = fez um trato na encruzilhada e ganhou o fogo; Artífice = inventor de armas e engenhocas a vapor; Monge = lutador de mãos nuas que veio pelos trilhos.",
    estiloImagem: "pintura de faroeste sombrio e sobrenatural, deserto ao entardecer, poeira vermelha, céu alaranjado e roxo, silhuetas de cactos, luz de lampião, clima de western cinematográfico",
    estiloMapa: "weird western frontier, dusty red desert ground, wooden boardwalks, saloon floorboards, cacti, wagons, lantern glow, orange and purple dusk palette",
    sementes: [
      "uma cidade onde os mortos voltam todo domingo para a missa",
      "um trem que chega à estação sem maquinista",
      "o xerife fez um pacto e o prazo está acabando",
      "uma mina de prata que canta à noite",
      "um bando de foras da lei que não sangra",
      "uma recompensa pela cabeça de um dos personagens",
      "um duelo marcado para o meio-dia de amanhã",
      "um circo itinerante que leva as crianças embora",
      "uma tempestade de areia que traz vozes",
      "um barão comprando a cidade, casa por casa",
      "um vale onde a ferrovia nunca consegue terminar o trilho",
    ],
  },
  {
    id: "cyberpunk",
    nome: "Neon e Cromo",
    inspiracao: "Inspirado em Cyberpunk e Blade Runner",
    resumo: "Megacorporações, implantes e chuva de neon.",
    icone: "chip",
    ambientacao: "Uma megacidade original em 2080, vertical e chuvosa, onde as megacorporações valem mais que os governos, o céu é um painel de anúncios e o chão é dos esquecidos. Há implantes cibernéticos, inteligências artificiais, sintéticos quase humanos, gangues, mercados clandestinos e redes de dados invadidas com a mente. Conflitos típicos: um serviço para roubar um protótipo, uma IA que quer liberdade, um executivo que quer desertar, uma droga nova nas ruas, memórias implantadas. Vilões típicos: executivo implacável, caçador corporativo, chefe de gangue cromado, IA fria e paciente. Temas: o que é ser humano, o preço do progresso, a lealdade entre párias. Nunca use nomes, empresas, gírias, cidades ou termos próprios das obras que inspiram o tema; crie tudo original.",
    fichas: "Raças viram tipos de corpo e origem (mesma mecânica): Humano = pessoa comum com poucos implantes; Anão = ex-operário de plataforma de mineração, compacto e reforçado; Elfo = modelo genético de luxo, belo e rápido; Halfling = criança de rua que cresceu, especialista em entrar onde não cabe; Meio-orc = lutador com músculos sintéticos e cromo à mostra. Classes: Guerreiro = mercenário, segurança, ex-policial; Ladino = ladrão, motorista de fuga, invasora de sistemas; Mago = hacker de interface neural; Clérigo = médica clandestina ou tecnoxamã. As magias viram programas, implantes e drones, com o mesmo efeito (Mísseis Mágicos = enxame de micro-drones; Escudo Arcano = campo de dispersão; Sono = pulso neural; Visão das Sombras = ótica térmica; Mãos Mágicas = braço remoto; Bola de Fogo = granada incendiária). Equipamento: pistola inteligente, lâmina retrátil no antebraço, jaqueta blindada, terminal de pulso, créditos num chip. Raças e classes novas (mesma mecânica): Orc = valentão de gangue com genes de combate; Draconato = modificado com escamas e um jato de fogo na garganta; Gnomo = pequeno técnico prodígio que conserta tudo; Infernal = modificado com chifres, olhos de brasa e pele quente; Artífice = construtor de drones e gambiarras; Monge = artista marcial com reflexos turbinados.",
    estiloImagem: "arte cyberpunk noturna, chuva, reflexos de neon rosa e ciano no asfalto molhado, arranha-céus enormes, hologramas, atmosfera noir futurista",
    estiloMapa: "cyberpunk city at night, wet asphalt and metal grating, neon signs glowing on the ground, crates, vents and cables, puddles reflecting pink and cyan light",
    sementes: [
      "um protótipo roubado que está vivo",
      "uma IA contrata o grupo anonimamente",
      "um executivo quer desertar nas próximas quatro horas",
      "as memórias de um dos personagens foram editadas",
      "um apagão total no distrito por uma noite",
      "uma gangue que protege o bairro, em vez de ameaçá-lo",
      "um sintético que não sabe que é sintético",
      "um leilão clandestino de órgãos cibernéticos",
      "uma clínica que instala implantes de graça",
      "um vazamento de dados que expõe todo mundo",
      "uma torre corporativa com um andar que não existe na planta",
    ],
  },
  {
    id: "opera-espacial",
    nome: "Ópera Espacial",
    inspiracao: "Inspirado em Star Wars",
    resumo: "Naves, impérios galácticos e uma força misteriosa.",
    icone: "planeta",
    ambientacao: "Uma galáxia original dominada por um império autoritário que esmaga planetas rebeldes, enquanto uma resistência espalhada sobrevive em bases escondidas. Há cargueiros surrados, cantinas de porto espacial, contrabandistas, caçadores de recompensa, robôs com personalidade e mundos de um clima só (deserto, gelo, floresta, cidade-planeta). Existe uma energia mística que liga os seres vivos, chamada de a Corrente, e uma antiga ordem de guardiões dela, quase extinta e com nome original. Conflitos típicos: entregar uma mensagem vital, resgatar um prisioneiro, roubar planos, furar um bloqueio, despertar para o poder da Corrente. Vilões típicos: um comandante imperial de armadura, um inquisidor que caça sensitivos, um senhor do crime. Nunca use nomes, ordens, planetas, espécies, armas ou termos próprios da obra que inspira o tema.",
    fichas: "Raças viram espécies da galáxia (mesma mecânica): Humano = humano de qualquer mundo; Anão = espécie atarracada de um mundo de alta gravidade, mecânica nata; Elfo = espécie esguia e longeva, sensível à Corrente; Halfling = espécie pequena de um mundo pantanoso, curiosa e ágil; Meio-orc = espécie grande de pele grossa, de um mundo guerreiro. Classes: Guerreiro = soldado, piloto de caça, caçador de recompensa; Ladino = contrabandista, espiã, ladrão de naves; Mago = sensitivo da Corrente ou cientista de engenhocas; Clérigo = médico de campo ou guardião da ordem antiga. As magias viram dons da Corrente ou engenhocas, com o mesmo efeito (Mãos Mágicas = mover objetos com a mente; Escudo Arcano = escudo de energia; Bola de Fogo = granada de plasma; Sono = toque calmante da Corrente; Raio de Gelo = disparo criogênico). Equipamento: pistola de raios, lâmina de energia (rara e herdada), comunicador, jaqueta de piloto, um robô ajudante. Raças e classes novas (mesma mecânica): Orc = guerreiro de um mundo de gravidade alta, feroz; Draconato = réptil de sangue quente que cospe energia; Gnomo = pequeno alienígena engenhoso das estações; Infernal = nativo de um planeta vulcânico, de pele em brasa; Artífice = mecânico que mantém a nave inteira; Monge = guerreiro de mãos nuas de um templo orbital.",
    estiloImagem: "arte de ópera espacial retrô, naves e planetas no horizonte, nebulosas coloridas, luz dramática, estilo pôster de ficção científica clássica pintado à mão",
    estiloMapa: "retro space opera, starship corridors and hangars, metal deck plates, consoles, cargo containers, glowing panel lights, teal, orange and chrome palette",
    sementes: [
      "um robô velho guarda uma mensagem que o império quer",
      "um cargueiro leva um passageiro clandestino muito importante",
      "um bloqueio imperial cerca o único planeta com combustível",
      "um sensitivo da Corrente que ainda é criança",
      "a base da resistência tem um traidor",
      "uma cantina em que todos querem a cabeça do mesmo piloto",
      "um planeta-cemitério de naves antigas",
      "uma corrida ilegal de naves cujo prêmio é a liberdade",
      "um templo da ordem extinta está acordando",
      "uma arma capaz de apagar estrelas está em teste",
      "um oficial imperial quer desertar",
    ],
  },
  {
    id: "terra-devastada",
    nome: "Terra Devastada",
    inspiracao: "Inspirado em Fallout e Mad Max",
    resumo: "Sobreviventes, radiação e comboios no ermo.",
    icone: "caveira",
    ambientacao: "Décadas depois de uma guerra que queimou o mundo: desertos radioativos, cidades em ruínas e estradas onde comboios armados disputam combustível e água. Há assentamentos improvisados em postos de gasolina, abrigos subterrâneos lacrados há gerações, seitas que adoram máquinas antigas, mutações e tempestades de poeira tóxica. Conflitos típicos: proteger um comboio, encontrar água limpa, abrir um abrigo, derrubar um senhor da guerra, decidir quem merece o pouco que sobrou. Vilões típicos: senhor da guerra com seu exército de motoristas, cientista do velho mundo enlouquecido, IA militar adormecida, saqueadores da estrada. Humor ácido e esperança teimosa. Nunca use nomes, facções, produtos, criaturas ou lugares próprios das obras que inspiram o tema; crie tudo original.",
    fichas: "Raças viram tipos de sobrevivente (mesma mecânica): Humano = sobrevivente comum; Anão = nascido nos túneis, baixo e resistente à radiação; Elfo = nascido num abrigo lacrado, pálido e de reflexos rápidos; Halfling = catador miúdo que entra em qualquer ruína; Meio-orc = mutante forte, de pele marcada pela radiação. Classes: Guerreiro = guarda de comboio, atirador, motorista de guerra; Ladino = catador, negociante, batedor; Mago = técnico que faz milagre com sucata ou mutante com dons estranhos; Clérigo = médico de campo, pregadora de uma fé nova. As magias viram engenhocas, drogas de combate e poderes mutantes, com o mesmo efeito (Bola de Fogo = coquetel incendiário; Raio de Gelo = extintor criogênico; Curar Ferimentos Leves = kit de remendo; Visão das Sombras = óculos de visão noturna; Escudo Arcano = placa de sucata magnetizada). Equipamento: espingarda de cano serrado, armadura de pneus e placas, máscara de gás, contador de radiação caseiro, garrafas de água; balas e combustível servem de moeda. Raças e classes novas (mesma mecânica): Orc = saqueador gigante das terras secas; Draconato = mutante de pele escamosa que cospe radiação; Gnomo = pequeno gênio dos motores e da sucata; Infernal = nascido perto da cratera, de pele quente e olhos de brasa; Artífice = monta armas e armadilhas com sucata; Monge = lutador de mãos nuas que vaga em paz.",
    estiloImagem: "arte pós-apocalíptica, deserto alaranjado e poeira, carros enferrujados e ruínas, céu amarelado, luz forte e sombras duras, estilo ilustração de aventura retrofuturista",
    estiloMapa: "post-apocalyptic desert wasteland, cracked orange sand, rusted car wrecks, scrap barricades, oil stains, harsh sun-bleached palette",
    sementes: [
      "um caminhão-tanque com a última água limpa da região",
      "um abrigo subterrâneo abriu a porta pela primeira vez",
      "uma rádio transmite de uma cidade que todos acham morta",
      "um senhor da guerra quer casar com a líder de um assentamento",
      "uma criança imune à radiação",
      "uma tempestade tóxica chega em dois dias",
      "uma seita que adora um míssil como se fosse um deus",
      "uma corrida mortal pelo direito de usar uma estrada",
      "um robô militar que ainda segue ordens de antes da guerra",
      "uma estufa secreta com sementes do velho mundo",
      "um mercador que vende mapas de lugares que não existem",
    ],
  },
  {
    id: "londres-vapor",
    nome: "Londres a Vapor",
    inspiracao: "Inspirado em Sherlock Holmes",
    resumo: "Névoa, engrenagens e crimes impossíveis.",
    icone: "engrenagem",
    ambientacao: "Londres vitoriana, por volta de 1890, com um toque de vapor: névoa amarela, lampiões a gás, dirigíveis sobre o Tâmisa, autômatos de latão, fábricas fumegantes e cortiços ao lado de palacetes. Crimes impossíveis desafiam a Scotland Yard. As histórias de Arthur Conan Doyle são de domínio público, então você pode usar Sherlock Holmes, o doutor Watson, a senhora Hudson, o inspetor Lestrade, Irene Adler, Mycroft Holmes e o professor Moriarty, como aliados, mentores distantes ou ameaças, sem roubar o protagonismo do grupo. Conflitos típicos: assassinato num quarto trancado, roubo de uma invenção, sociedade secreta, chantagem na alta sociedade, um autômato acusado de crime. A investigação conta: dê pistas reais e deduções possíveis, e peça testes de Investigação, Intuição e Percepção.",
    fichas: "Raças viram origens sociais (mesma mecânica): Humano = londrino de qualquer classe; Anão = engenheiro de caldeiras ou mineiro do norte; Elfo = aristocrata de família antiga e excêntrica; Halfling = menino de rua, informante, carteiro; Meio-orc = estivador do porto, pugilista de ringue clandestino. Classes: Guerreiro = ex-militar das colônias, policial, pugilista; Ladino = arrombador regenerado, detetive amador, jornalista; Mago = inventor ou espiritualista; Clérigo = médico, enfermeira, vigário. As magias viram invenções a vapor e ciência estranha, com o mesmo efeito (Mísseis Mágicos = dardos de ar comprimido; Escudo Arcano = guarda-chuva blindado; Raio de Gelo = granada de éter gelado; Sono = lenço com clorofórmio; Mãos Mágicas = braço mecânico extensível). Equipamento: bengala com espada, revólver de bolso, lupa, relógio de bolso, cartola, óculos de proteção. Raças e classes novas (mesma mecânica): Orc = alimentador de fornalhas, forte e acostumado ao calor; Draconato = família de escamas e sopro de vapor quente; Gnomo = pequeno relojoeiro de mãos de precisão; Infernal = nascido no fogo de uma fábrica amaldiçoada; Artífice = constrói e conserta autômatos e engenhocas; Monge = lutador da arte de defesa dos cavalheiros.",
    estiloImagem: "ilustração vitoriana steampunk, Londres sob névoa amarela, lampiões a gás, engrenagens de latão e dirigíveis, tons sépia e âmbar, estilo gravura colorida",
    estiloMapa: "victorian steampunk city, cobblestone streets, brass pipes and gears, glowing gas lamps, wooden crates, patches of yellow fog, sepia and amber palette",
    sementes: [
      "um corpo num quarto trancado por dentro, com a janela a trinta metros do chão",
      "um autômato de latão confessa um assassinato",
      "um bilhete de Moriarty endereçado a um dos personagens",
      "uma invenção que para corações à distância",
      "uma série de roubos que só leva relógios",
      "uma sessão espírita em que o morto acusa alguém da sala",
      "um dirigível some no meio da névoa",
      "uma fábrica onde os operários estão desaparecendo",
      "Holmes está fora de Londres e pede ajuda por telegrama",
      "um clube de cavalheiros com um sócio a menos a cada semana",
      "uma herdeira jura que estão trocando ela por uma sósia",
    ],
  },
  {
    id: "olimpo",
    nome: "Heróis do Olimpo",
    inspiracao: "Inspirado na mitologia grega",
    resumo: "Deuses caprichosos, monstros e profecias.",
    icone: "raio",
    ambientacao: "A Grécia mítica: ilhas sob sol forte, templos de mármore, oráculos, cidades-estado rivais e mares cheios de monstros. Os deuses do Olimpo (Zeus, Hera, Atena, Poseidon, Apolo, Ártemis, Hermes, Hades e os demais) são reais, vaidosos e caprichosos, interferem na vida dos mortais e cobram oferendas e promessas. Conflitos típicos: uma profecia a cumprir ou a evitar, um monstro enviado por um deus ofendido, uma tarefa impossível imposta por um rei, uma descida ao mundo dos mortos, um herói rival. Vilões típicos: titãs, monstros míticos (górgonas, hidras, ciclopes, harpias, a esfinge), reis tiranos, um deus menor ressentido. A arrogância diante dos deuses é punida, e a esperteza é tão heroica quanto a força.",
    fichas: "Raças viram povos e linhagens míticas (mesma mecânica): Humano = mortal grego ou semideus; Anão = descendente dos ferreiros ajudantes de Hefesto; Elfo = filho ou filha de uma ninfa; Halfling = pastor da Arcádia, esperto e veloz; Meio-orc = descendente de gigantes ou de um ciclope. Classes: Guerreiro = hoplita, atleta, herói; Ladino = protegido de Hermes, ladrão, trapaceiro; Mago = feiticeira de uma ilha, iniciado em mistérios; Clérigo = sacerdote ou sacerdotisa de um deus à escolha, com as bênçãos dele. As magias viram dádivas dos deuses, com o mesmo efeito (Bola de Fogo = fogo da forja de Hefesto; Raio de Gelo = sopro de Bóreas, o vento norte; Passos Longos = sandálias aladas de Hermes; Sono = favor de Hipnos; Arma Espiritual = lança de luz de Atena). Equipamento: escudo redondo de bronze, lança, espada curta, túnica, amuleto de um deus, odre de vinho. Raças e classes novas (mesma mecânica): Orc = guerreiro feroz das tribos do norte; Draconato = descende da serpente de Delfos, com escamas; Gnomo = pequeno artesão das forjas dos deuses; Infernal = carrega no sangue o fogo do mundo de baixo; Artífice = inventor de asas, engenhos e autômatos; Monge = lutador do pancrácio, de mãos nuas.",
    estiloImagem: "pintura mitológica grega, mármore branco e céu azul intenso, mar Egeu, luz dourada do sol, estilo afresco antigo e pintura neoclássica",
    estiloMapa: "greek mythology, white marble floors, broken columns, olive trees, mosaics, Aegean blue water, bright golden sunlight palette",
    sementes: [
      "o oráculo de Delfos dá ao grupo uma profecia contraditória",
      "Hera quer se vingar de um dos personagens",
      "um rei promete a mão da filha a quem matar a fera do bosque",
      "o fogo do Olimpo foi roubado outra vez",
      "Caronte parou de levar as almas e os mortos estão voltando",
      "uma ilha de sereias no único caminho de volta",
      "jogos em honra a Zeus com um deus disfarçado entre os atletas",
      "Hermes perdeu algo e não pode admitir",
      "um herói famoso pede ajuda e depois quer o crédito",
      "um titã acorda debaixo da montanha",
      "chega de presente uma caixa que não deve ser aberta",
    ],
  },
  {
    id: "saga-viking",
    nome: "Saga Viking",
    inspiracao: "Inspirado na mitologia nórdica",
    resumo: "Drakkars, gigantes de gelo e o Ragnarök à espreita.",
    icone: "machado",
    ambientacao: "A Escandinávia mítica: fiordes gelados, salões de hidromel, drakkars, aldeias cercadas de neve e florestas onde vivem trolls e espíritos. Os deuses nórdicos (Odin, Thor, Freya, Loki, Tyr, Hel e os demais) observam, apostam e às vezes caminham entre os mortais; as Nornas tecem o destino e os corvos levam notícias. Conflitos típicos: uma rixa de sangue entre clãs, uma expedição além do mar, gigantes de gelo descendo das montanhas, um juramento feito no salão, presságios do Ragnarök. Vilões típicos: jötnar (gigantes), draugr (mortos dos túmulos), um jarl traiçoeiro, uma vidente com planos próprios, o lobo Fenrir forçando as correntes. Glória, honra e um bom nome depois da morte são o que importa; a covardia é a pior vergonha.",
    fichas: "Raças viram povos dos Nove Mundos (mesma mecânica): Humano = nórdico de Midgard; Anão = anão das forjas subterrâneas; Elfo = elfo da luz ou do bosque; Halfling = gente miúda das ilhas, pescadores e contadores de histórias; Meio-orc = alguém com sangue de gigante. Classes: Guerreiro = guerreiro de clã, berserker, escudeira; Ladino = caçador, explorador, saqueador; Mago = escaldo das runas ou aprendiz de vidente; Clérigo = sacerdote de um deus nórdico. As magias viram runas e feitiçaria antiga, com o mesmo efeito (Bola de Fogo = runa do fogo de Muspelheim; Raio de Gelo = sopro de Niflheim; Escudo Arcano = runa de proteção; Arma Espiritual = machado espectral das valquírias; Curar Ferimentos Leves = canto de cura de Eir). Equipamento: machado, escudo redondo pintado, lança, manto de pele, chifre de hidromel, amuleto do martelo. Raças e classes novas (mesma mecânica): Orc = guerreiro enorme das montanhas geladas; Draconato = descende do dragão das sagas, com escamas; Gnomo = pequeno artesão das rochas, esperto e inventivo; Infernal = nascido do fogo do reino de Muspel; Artífice = forja armas e talismãs com runas; Monge = mestre da luta de mãos nuas dos nórdicos.",
    estiloImagem: "pintura épica nórdica, fiordes nevados, céu com aurora boreal, drakkars e madeira entalhada, tons frios de azul e cinza com fogo laranja, estilo ilustração de saga",
    estiloMapa: "norse saga, snowy ground, longhouse wooden floors, carved wood, longships on the shore, campfires, cold blues and greys with orange fire",
    sementes: [
      "um inverno que não termina há três anos",
      "um drakkar volta à aldeia sem tripulação",
      "o filho do jarl desafia um dos personagens para um duelo de honra",
      "Loki, disfarçado, oferece ajuda",
      "um túmulo antigo foi aberto e o draugr saiu",
      "um gigante quer casar com a filha do chefe",
      "um corvo de Odin pousa no ombro de um dos personagens",
      "uma expedição a uma terra nova a oeste",
      "um juramento feito bêbado no salão precisa ser cumprido",
      "a corrente de Fenrir está enfraquecendo",
      "uma vidente prevê a morte de alguém do grupo antes do fim do ano",
    ],
  },
  {
    id: "samurais",
    nome: "Era dos Samurais",
    inspiracao: "Inspirado no Japão feudal",
    resumo: "Honra, clãs em guerra e espíritos yokai.",
    icone: "katana",
    ambientacao: "Um Japão feudal mítico, em tempo de guerra entre clãs: castelos de madeira, aldeias de arroz, estradas nas montanhas, santuários xintoístas, templos budistas e florestas onde vivem yokai (kitsune, tengu, kappa, oni, yurei). Os clãs disputam o poder sob um xogum enfraquecido, e honra, dever e sentimento vivem em conflito. Conflitos típicos: proteger uma aldeia de bandidos, vingar um senhor, escoltar uma princesa, acalmar um espírito furioso, desmascarar um traidor no castelo. Vilões típicos: daimyo ambicioso, ronin sem honra, oni faminto, espírito vingativo, shinobi de um clã inimigo. Use nomes japoneses inventados para pessoas e clãs; não transforme figuras históricas reais em vilões.",
    fichas: "Raças viram origens (mesma mecânica): Humano = gente comum de qualquer posição; Anão = forjador de espadas das montanhas, baixo e forte; Elfo = descendente de kitsune ou de espíritos do bosque; Halfling = criado, mensageiro ou artista de estrada; Meio-orc = descendente de oni, grande e de pele avermelhada, que luta contra a própria natureza. Classes: Guerreiro = samurai, ronin, monja guerreira; Ladino = shinobi, ladrão, jogador de dados; Mago = onmyoji, feiticeiro de talismãs; Clérigo = sacerdote xintoísta ou monge budista. As magias viram talismãs de papel e preces, com o mesmo efeito (Bola de Fogo = talismã flamejante; Sono = canção de ninar de um espírito; Escudo Arcano = barreira sagrada de corda e papel; Arma Espiritual = lâmina de luz de um kami). Equipamento: katana e wakizashi, arco longo, armadura laqueada, talismãs, chapéu de palha, bule de chá. Raças e classes novas (mesma mecânica): Orc = guerreiro selvagem das montanhas do norte; Draconato = descende dos dragões dos rios, com escamas; Gnomo = gente pequena e engenhosa das aldeias da montanha; Infernal = nascido do fogo do vulcão sagrado; Artífice = construtor de autômatos e armadilhas; Monge = lutador de mãos nuas de um mosteiro.",
    estiloImagem: "pintura japonesa no estilo ukiyo-e com toques cinematográficos, cerejeiras e névoa nas montanhas, lanternas de papel, tinta e aquarela, vermelho e preto em contraste",
    estiloMapa: "feudal Japan, tatami and wooden engawa floors, raked gravel gardens, cherry tree canopies, stone lanterns, koi ponds, red and black accents",
    sementes: [
      "o senhor do grupo foi envenenado num banquete",
      "uma aldeia paga tributo a um oni que ninguém nunca viu",
      "uma princesa precisa atravessar território inimigo em sete dias",
      "uma espada amaldiçoada que pede sangue",
      "uma kitsune se casou com o filho do daimyo",
      "um festival das lanternas em que os mortos voltam",
      "um ronin que já foi mestre de um dos personagens",
      "um santuário profanado e o kami está furioso",
      "duas aldeias brigam pela água do mesmo rio",
      "um shinobi carrega uma carta que pode começar uma guerra",
      "um castelo onde ninguém dorme porque uma yurei canta",
    ],
  },
  {
    id: "lendas-brasil",
    nome: "Lendas do Brasil",
    inspiracao: "Inspirado no folclore brasileiro",
    resumo: "Saci, Curupira, Iara e a mata que tem dono.",
    icone: "folha",
    ambientacao: "Um Brasil mítico e sem data, entre o interior antigo e a mata viva: vilarejos de beira de rio, fazendas, sertão, mangues, a Amazônia e a Mata Atlântica, festas juninas e procissões. As criaturas do folclore são reais e têm vontades: o Saci aprontando, o Curupira defendendo a mata dos caçadores, a Iara nos rios, o Boitatá de fogo, a Mula-sem-cabeça, o Boto nas festas, a Cuca, o Lobisomem, o Mapinguari. A mata tem dono: quem a respeita é ajudado, quem a explora paga caro. Conflitos típicos: um fazendeiro queimando a floresta, um encanto que prende a vila, uma criança levada pela Cuca, uma promessa a santo que não foi cumprida, um tesouro enterrado vigiado por almas. Vilões típicos: o coronel ganancioso, um feiticeiro de encruzilhada, um caçador que não respeita a mata, uma criatura enganada e furiosa. Trate as culturas indígenas, afro-brasileiras e caboclas com respeito, sem caricatura.",
    fichas: "Raças viram origens do Brasil mítico (mesma mecânica): Humano = sertanejo, caiçara, ribeirinho, gente da cidade; Anão = garimpeiro baixo e teimoso; Elfo = alguém com sangue encantado do rio ou da mata; Halfling = moleque esperto, menina de recados, vendedor de feira; Meio-orc = vaqueiro gigante, filho de lobisomem, capoeirista de força descomunal. Classes: Guerreiro = vaqueiro, capoeirista, soldado; Ladino = malandro, caçador, contrabandista do rio; Mago = feiticeiro ou benzedor que conhece segredos das ervas; Clérigo = rezadeira, devoto de um santo popular, aprendiz de pajé. As magias viram rezas, simpatias e encantos, com o mesmo efeito (Curar Ferimentos Leves = benzedura; Sono = cantiga de ninar encantada; Bola de Fogo = fogo do Boitatá; Passos Longos = rastro trocado do Curupira; Visão das Sombras = olho de coruja; Escudo Arcano = patuá de proteção). Equipamento: facão, peixeira, chapéu de couro, gibão, rede, cabaça d'água, terço, viola. Raças e classes novas (mesma mecânica): Orc = gigante peludo e feroz da mata funda; Draconato = descende da cobra de fogo, com escamas; Gnomo = pequeno, esperto e cheio de truques e invenções; Infernal = fez trato com o Coisa-Ruim e ganhou o fogo; Artífice = faz engenhocas com o que tiver à mão; Monge = lutador de mãos nuas da luta do Xingu.",
    estiloImagem: "ilustração do folclore brasileiro em estilo xilogravura de cordel colorida misturada com pintura, mata atlântica densa, rios ao luar, vaga-lumes, verdes e terrosos vibrantes",
    estiloMapa: "Brazilian folklore, dense Atlantic forest canopy, red dirt trails, rivers, mangrove roots, fireflies as small glowing dots, vibrant greens and earth tones",
    sementes: [
      "a vila não acorda depois da festa de São João",
      "o Saci roubou algo de um dos personagens e quer uma troca",
      "um coronel está queimando a mata e os bichos sumiram",
      "a Iara levou o noivo da filha do prefeito",
      "um tesouro enterrado vigiado pela alma de quem foi enganado para enterrá-lo",
      "o Boitatá apareceu longe do seu rio, ferido",
      "uma Mula-sem-cabeça corre pelas ruas toda quinta-feira",
      "um forasteiro elegante de chapéu branco só aparece nos bailes",
      "o Curupira pede ajuda contra um bando de caçadores",
      "uma promessa a santo vence nesta semana",
      "uma seca que só acaba se a mãe-d'água perdoar a vila",
      "o lobisomem é alguém da própria vila",
    ],
  },
  {
    id: "misterio-mansao",
    nome: "Mistério na Mansão",
    inspiracao: "Inspirado em Agatha Christie",
    resumo: "Um crime, uma tempestade e todos são suspeitos.",
    icone: "lupa",
    ambientacao: "Anos 1930, uma mansão isolada no campo durante uma tempestade que derrubou a ponte e cortou o telefone. Um jantar de família ou de negócios reúne convidados elegantes, cada um com um segredo, uma dívida ou um motivo. Um crime acontece (assassinato, envenenamento, o roubo de uma joia) e todos são suspeitos, talvez até alguém do grupo. Conflitos típicos: descobrir o culpado antes de outra vítima, sobreviver a uma noite de desconfiança, revelar segredos de família, testamentos e passagens secretas. Seja justo com a lógica: o culpado tem de poder ser deduzido pelas pistas; espalhe pistas verdadeiras e falsas, e deixe os NPCs mentirem por motivos próprios. Combate é raro e curto: o perigo vem das pessoas. Nunca use detetives, personagens ou tramas próprios da obra que inspira o tema.",
    fichas: "Os personagens são convidados, empregados ou investigadores. Raças viram tipos e origens (mesma mecânica): Humano = qualquer pessoa; Anão = mordomo ou cozinheiro baixo e meticuloso; Elfo = aristocrata de família antiga e fria; Halfling = criada, mensageiro, sobrinho esquecido; Meio-orc = motorista, guarda-costas, ex-pugilista. Classes: Guerreiro = ex-oficial, guarda-costas, policial de folga; Ladino = jornalista, ladrão de joias, detetive particular; Mago = químico, médium, escritora de romances policiais; Clérigo = médico da família, vigário, enfermeira. As magias viram truques e ciência da época, com o mesmo efeito (Sono = pó sonífero no chá; Visão das Sombras = lanterna e olho treinado; Mãos Mágicas = truque de mágico de palco; Curar Ferimentos Leves = maleta de médico; Escudo Arcano = bandeja de prata na hora certa). Equipamento: lupa, caderninho, cigarreira, revólver pequeno, lenço bordado, a chave de um quarto. Raças e classes novas (mesma mecânica): Orc = jardineiro enorme, de mãos calejadas e pavio curto; Draconato = primo distante de pele escamosa e hálito quente; Gnomo = pequeno relojoeiro curioso que repara tudo; Infernal = o herdeiro de olhar ardente que dizem amaldiçoado; Artífice = inventor de traquitanas e armadilhas; Monge = professor de luta de mãos nuas.",
    estiloImagem: "ilustração art déco dos anos 1930, mansão inglesa à noite sob tempestade, relâmpagos nas janelas, interiores de madeira escura, luz de candelabros, tons dourados e verde-escuros, mistério elegante",
    estiloMapa: "1930s art deco mansion at night, parquet floors, rugs, furniture, fireplaces, candelabra light, dark wood, gold and dark green palette",
    sementes: [
      "o anfitrião anuncia que mudou o testamento e morre antes da sobremesa",
      "todos os relógios da casa pararam na mesma hora",
      "a vítima deixou uma palavra escrita no espelho embaçado",
      "chega um convidado atrasado que diz ser alguém que morreu",
      "uma joia famosa sumiu e a polícia só chega de manhã",
      "o mordomo é o único sem álibi, e é inocente",
      "uma passagem secreta que só um dos personagens conhece",
      "uma carta anônima convidou todos, e ninguém conhece o anfitrião",
      "o veneno estava no copo errado",
      "o cachorro da casa não latiu na hora do crime",
      "um retrato da galeria mostra um rosto que está à mesa do jantar",
    ],
  },
  {
    id: "ultimos-de-pe",
    nome: "Os Últimos de Pé",
    inspiracao: "Inspirado em The Walking Dead",
    resumo: "Mortos-vivos, abrigos e escolhas difíceis.",
    icone: "zumbi",
    ambientacao: "Alguns meses depois de uma epidemia que transformou a maioria das pessoas em mortos-vivos lentos e famintos (chame-os de mortos, famintos ou do jeito que o grupo começar a chamar). Cidades abandonadas, estradas engarrafadas, mercados saqueados, fazendas fortificadas e grupos de sobreviventes que podem ser aliados ou ameaças piores que os mortos. Conflitos típicos: conseguir remédio, defender um abrigo, decidir se aceita estranhos, lidar com alguém mordido, negociar com um líder autoritário. Vilões típicos: o líder carismático de um assentamento tirânico, saqueadores, a fome e o frio, uma horda que se aproxima. O horror maior são as escolhas morais; dê respiros de humanidade (uma refeição quente, uma música, um aniversário). Nunca use personagens, grupos, lugares ou termos próprios da obra que inspira o tema.",
    fichas: "Os personagens são pessoas comuns do mundo de hoje (mesma mecânica): Humano = qualquer pessoa; Anão = alguém baixo e parrudo, mecânico ou caminhoneiro; Elfo = atleta, corredora, alguém ágil de sentidos aguçados; Halfling = adolescente, entregador de bicicleta, alguém que se esconde bem; Meio-orc = segurança, lutador, bombeiro grandalhão. Classes: Guerreiro = policial, militar, lutador; Ladino = entregador, ladrão, escoteira; Mago = estudante de química, técnico que improvisa armadilhas e explosivos; Clérigo = enfermeira, médico, padre ou pastora. Não existe magia: as magias viram improvisos com o mesmo efeito (Bola de Fogo = coquetel molotov; Mísseis Mágicos = besta ou estilingue; Sono = sedativo; Curar Ferimentos Leves = primeiros socorros; Visão das Sombras = lanterna de cabeça; Escudo Arcano = porta de carro usada como escudo). Equipamento: taco de beisebol, facão, pistola com poucas balas, mochila, rádio, comida enlatada. Raças e classes novas (mesma mecânica): Orc = grandalhão de cara fechada que já viu de tudo; Draconato = artista de circo que cospe fogo; Gnomo = baixinho genial com computadores e gambiarras; Infernal = saiu vivo do incêndio e não sente o calor; Artífice = conserta carros e monta armadilhas; Monge = lutador de artes marciais, de mãos nuas.",
    estiloImagem: "arte realista de sobrevivência pós-apocalíptica, cidade abandonada com mato crescendo no asfalto, céu nublado, cores dessaturadas, luz fria, clima tenso, pintura digital",
    estiloMapa: "realistic abandoned city, cracked asphalt with weeds, abandoned cars, rubble, overgrown sidewalks, desaturated cold palette",
    sementes: [
      "um hospital que pode ter o último estoque de insulina",
      "uma criança encontrada sozinha numa escola",
      "um grupo amigável bom demais para ser verdade",
      "alguém do grupo esconde uma mordida",
      "uma horda está vindo e o abrigo não vai aguentar",
      "uma rádio promete uma zona segura no litoral",
      "um shopping onde um grupo vive como se nada tivesse acontecido",
      "um cientista diz ter a cura e quer ser escoltado",
      "o inverno chegou e não há lenha",
      "um inimigo de antes do fim do mundo aparece pedindo ajuda",
      "uma ponte é a única saída da cidade, e alguém cobra pedágio",
    ],
  },
  {
    id: "herois-mascarados",
    nome: "Heróis Mascarados",
    inspiracao: "Inspirado em quadrinhos de super-heróis",
    resumo: "Poderes, identidades secretas e um vilão genial.",
    icone: "mascara",
    ambientacao: "Uma metrópole moderna original onde pessoas com poderes existem há poucas décadas; a imprensa as ama ou odeia, o governo quer registrá-las e o crime se adaptou. Os personagens são heróis novatos ou vigilantes, com identidades secretas, vidas comuns e problemas pessoais. Conflitos típicos: um vilão genial com um plano em etapas, um assalto espetacular, um parente em perigo, uma organização que quer copiar poderes, a opinião pública contra os heróis. Vilões típicos: o cientista genial e vaidoso, o chefão do crime de terno, a ex-heroína decepcionada, o monstro criado em laboratório. Tom de quadrinhos: ação colorida, frases de efeito e vida dupla. Nunca use heróis, vilões, equipes, cidades ou símbolos de nenhuma editora; tudo original.",
    fichas: "Raças viram a origem do poder (mesma mecânica): Humano = sem poderes, só treino e engenhocas; Anão = corpo denso e fortíssimo por acidente químico; Elfo = poder vindo de outra dimensão, aparência marcante; Halfling = encolhe ou passa despercebido, muito ágil; Meio-orc = força bruta e pele dura por mutação. Classes: Guerreiro = brigão de rua, ex-militar, o que aguenta o tranco; Ladino = vigilante acrobata, detetive mascarado; Mago = controlador de energia, inventor genial ou místico; Clérigo = curador, protetor, gerador de campos de força. As magias viram superpoderes com o mesmo efeito (Bola de Fogo = explosão de energia; Mísseis Mágicos = rajadas teleguiadas; Escudo Arcano = campo de força; Raio de Gelo = rajada congelante; Passos Longos = supersalto; Mãos Mágicas = telecinese; Sono = toque paralisante). Equipamento: uniforme e máscara, comunicador, bastão retrátil, cinto com bolsos, celular, mochila da escola ou crachá do trabalho. Raças e classes novas (mesma mecânica): Orc = herói de músculos absurdos e pavio curto; Draconato = mutante de escamas que cospe energia; Gnomo = pequeno cientista prodígio; Infernal = herói de chifres com poderes de fogo; Artífice = gênio que constrói armaduras e engenhocas; Monge = herói de mãos nuas e reflexos perfeitos.",
    estiloImagem: "arte de história em quadrinhos de super-heróis, cores vibrantes e contraste forte, prédios de metrópole ao entardecer, linhas de ação, estilo pintura de capa de revista em quadrinhos",
    estiloMapa: "comic book metropolis, rooftops, streets and plazas, water towers, air-conditioning units, bold ink outlines and vibrant flat colors",
    sementes: [
      "um vilão anuncia na TV que vai roubar a ponte mais famosa da cidade",
      "a identidade secreta de um dos personagens vazou para uma jornalista",
      "um herói veterano morreu e deixou um enigma",
      "uma lei de registro de poderes será votada amanhã",
      "um vilão sequestra o ônibus escolar",
      "os poderes de todos começam a falhar",
      "um clone malvado de um dos personagens",
      "um bilionário oferece patrocínio ao grupo",
      "um vilão que diz querer se regenerar",
      "um meteorito traz um poder novo para a cidade",
      "o melhor amigo de um personagem é o braço direito do vilão",
    ],
  },
  {
    id: "contos-sombrios",
    nome: "Contos Sombrios",
    inspiracao: "Inspirado nos Irmãos Grimm",
    resumo: "Florestas encantadas, bruxas e maldições antigas.",
    icone: "rosa",
    ambientacao: "O mundo dos contos dos Irmãos Grimm e de outros contos antigos, na versão original e sombria: florestas escuras onde é fácil se perder, aldeias pobres, reis caprichosos, casas de doce, poços, moinhos e torres sem porta. Os contos antigos são de domínio público, então você pode usar Chapeuzinho Vermelho e o lobo, João e Maria e a bruxa da floresta, Rapunzel, o flautista de Hamelin, Rumpelstiltskin, Branca de Neve e a rainha do espelho, Cinderela, o Barba Azul, sempre na versão dos contos antigos e nunca na de filmes ou estúdios. A magia tem regras: promessas obrigam, nomes têm poder, tudo vem em três (três tentativas, três desejos, três irmãos), e maldições se quebram com coragem ou esperteza. Conflitos típicos: crianças sumidas, um acordo com uma criatura que agora cobra, uma maldição sobre um reino, uma madrasta com espelho mágico. Vilões típicos: bruxas, lobos que falam, rainhas vaidosas, o diabo disfarçado de viajante. Medo de conto de fadas, não violência gráfica.",
    fichas: "Raças viram figuras de conto (mesma mecânica): Humano = filho de lenhador, de moleiro ou princesa fugida; Anão = um dos anões das minas da montanha; Elfo = criatura do povo das fadas vivendo entre humanos; Halfling = alfaiatezinho valente, criança esperta, gente do tamanho de um polegar; Meio-orc = filho de ogro ou de troll, rejeitado pela aldeia. Classes: Guerreiro = soldado que voltou da guerra, caçador, lenhador; Ladino = ladrão esperto, trapaceiro de feira; Mago = aprendiz de bruxa, leitor de um livro proibido; Clérigo = irmã de convento, peregrino, curandeira. As magias viram encantamentos de conto, com o mesmo efeito (Sono = maçã ou fuso encantado; Passos Longos = botas de sete léguas; Mãos Mágicas = ajuda dos passarinhos; Escudo Arcano = capa encantada; Visão das Sombras = olhos de lobo; Curar Ferimentos Leves = água da fonte da vida). Equipamento: capa com capuz, machado de lenhador, migalhas de pão, cesta, vela, fuso de fiar. Raças e classes novas (mesma mecânica): Orc = cresceu debaixo da ponte, forte e feroz; Draconato = nascido do ovo de um dragão de conto antigo; Gnomo = pequeno artesão que trabalha de noite; Infernal = afilhado do Diabo, como no conto antigo; Artífice = faz brinquedos que andam, lutam e explodem; Monge = asceta que luta de mãos nuas.",
    estiloImagem: "ilustração de conto de fadas sombrio, floresta escura e retorcida, luar azul, casas tortas, estilo gravura antiga colorida e pintura gótica, sombras profundas",
    estiloMapa: "dark fairy tale, twisted dark forest canopies, mossy stones, crooked cottage roofs, mushrooms, moonlit blue palette with deep shadows",
    sementes: [
      "as crianças da aldeia seguiram uma música e não voltaram",
      "uma casa de doces aparece numa clareira diferente a cada noite",
      "um homenzinho cobra o primeiro filho de uma rainha",
      "o espelho da rainha começou a mentir",
      "um lobo que fala pede para ser levado até a vila",
      "uma torre sem porta de onde vem um canto",
      "uma princesa dorme há cem anos e o espinheiro está morrendo",
      "um par de sapatos que não para de dançar",
      "três irmãos saíram para o mesmo desafio e só um voltou",
      "um poço que realiza desejos cobrando um preço",
      "um viajante bem vestido que sabe o nome verdadeiro de todos",
    ],
  },
  {
    id: "tavola-redonda",
    nome: "Távola Redonda",
    inspiracao: "Inspirado nas lendas do Rei Artur",
    resumo: "Cavaleiros, o Graal e a magia de Merlim.",
    icone: "calice",
    ambientacao: "A Bretanha lendária do Rei Artur: Camelot, a Távola Redonda, florestas encantadas, lagos com damas misteriosas, castelos de senhores rivais e invasores do outro lado do mar. As lendas arturianas são de domínio público, então você pode usar Artur, Guinevere, Merlim, Morgana, Lancelote, Gawain, Percival, Galahad, Mordred, a Dama do Lago, Excalibur e o Santo Graal. Os personagens são cavaleiros jovens, escudeiros ou aliados da corte em demandas próprias; as figuras famosas aparecem sem roubar o protagonismo deles. Conflitos típicos: a busca pelo Graal ou por uma relíquia, o desafio de um cavaleiro estranho, uma terra arrasada por uma maldição, intrigas na corte, a magia antiga sumindo diante da fé nova. Vilões típicos: Morgana e suas tramas, Mordred, um cavaleiro negro, gigantes, fadas ofendidas. Cavalaria, juramentos e dilemas de honra são o coração destas histórias.",
    fichas: "Raças viram povos da Bretanha (mesma mecânica): Humano = bretão, saxão ou descendente de romanos; Anão = ferreiro das colinas ou guardião de túmulos; Elfo = do povo das fadas, de Avalon ou das colinas ocas; Halfling = pajem, bobo da corte, menestrel; Meio-orc = filho de gigante ou guerreiro selvagem do norte. Classes: Guerreiro = cavaleiro ou escudeiro; Ladino = caçador, menestrel espião; Mago = aprendiz de Merlim ou druida; Clérigo = monge, freira, peregrino em busca do Graal. As magias viram encantos druídicos e milagres, com o mesmo efeito (Bola de Fogo = fogo de dragão evocado; Escudo Arcano = bênção da Dama do Lago; Arma Espiritual = espada de luz sagrada; Visão das Sombras = olhar de coruja de Merlim; Sono = névoa de Avalon). Equipamento: espada, lança e cavalo, cota de malha, escudo com brasão, manto, alaúde. Raças e classes novas (mesma mecânica): Orc = bruto das colinas do norte, forte e feroz; Draconato = sangue do dragão vermelho de Gales; Gnomo = pequeno povo encantado, engenhoso e curioso; Infernal = diz-se que nasceu como Merlin, de um ser infernal; Artífice = forjador de armas e engenhos do rei; Monge = monge guerreiro da abadia sagrada.",
    estiloImagem: "pintura pré-rafaelita de lenda arturiana, castelos e florestas encantadas, névoa sobre o lago, armaduras reluzentes, cores ricas e luz suave, estilo iluminura e óleo romântico",
    estiloMapa: "Arthurian legend, castle courtyards and halls, flagstones, enchanted forest clearings, misty lakeshores, rich jewel-tone palette",
    sementes: [
      "um cavaleiro verde desafia a corte em pleno Natal",
      "a Dama do Lago pede que Excalibur lhe seja devolvida por um dia",
      "uma terra onde nada cresce desde que o rei dela foi ferido",
      "Morgana oferece, pela primeira vez, um acordo honesto",
      "Merlim desapareceu e deixou só um enigma",
      "um torneio em que um cavaleiro sem brasão vence todos",
      "um dragão branco e um vermelho brigam debaixo de uma torre",
      "saxões cruzaram o mar e uma aldeia pede socorro",
      "um dos personagens tem uma visão do Graal",
      "Mordred quer recrutar o grupo",
      "uma floresta onde quem entra esquece o próprio nome",
    ],
  },
];

const SURPRESA = {
  id: "surpresa",
  nome: "Surpresa",
  inspiracao: "O Mestre escolhe",
  resumo: "O Mestre sorteia um dos temas para vocês.",
  icone: "dado",
};

const DURACOES = [
  { id: "curta", nome: "Uma noite", resumo: "Aventura completa em cerca de 2 horas." },
  { id: "campanha", nome: "Campanha", resumo: "História longa, para vários encontros." },
];

/** Temperos de estrutura: um é sorteado junto com a semente, para variar a forma da história. */
const TEMPEROS = [
  "o vilão tem um motivo que o grupo vai conseguir entender",
  "um aliado do começo esconde algo importante",
  "o objetivo do primeiro ato é uma isca para algo maior",
  "o lugar do confronto final já aparece, disfarçado, no começo",
  "alguém importante precisa ser convencido, não derrotado",
  "vencer exige pagar um preço, e o grupo escolhe qual",
  "o perigo tem um prazo que corre desde a primeira cena",
  "um NPC aparentemente sem importância se torna decisivo no fim",
  "o grupo descobre que já esteve, sem saber, do lado errado",
  "dois vilões disputam a mesma coisa, e o grupo fica no meio",
];

// Nomes do tema (só exibição; a mecânica continua com os nomes do catálogo): veja nomes-temas.js
for (const t of TEMAS) t.nomes = NOMES[t.id];

const POR_ID = new Map(TEMAS.map((t) => [t.id, t]));
const sortear = (lista) => lista[crypto.randomInt(lista.length)];

/** O tema pelo id; id ausente ou desconhecido (mesas antigas) = clássico. */
function temaPorId(id) { return POR_ID.get(id) || POR_ID.get("classico"); }

/** Id de tema pedido pelo app → id gravado: "surpresa" sorteia; inválido ou ausente = "classico". */
function resolverTema(id) {
  if (id === "surpresa") return sortear(TEMAS).id;
  return POR_ID.has(id) ? id : "classico";
}

function duracaoValida(id) { return DURACOES.some((d) => d.id === id) ? id : "curta"; }
function ehTemaValido(id) { return id === "surpresa" || POR_ID.has(id); }
function ehDuracaoValida(id) { return DURACOES.some((d) => d.id === id); }

/** Lista para o app: só os campos públicos, com "surpresa" primeiro. */
function listaPublica() {
  return {
    temas: [SURPRESA, ...TEMAS].map(({ id, nome, inspiracao, resumo, icone }) => ({ id, nome, inspiracao, resumo, icone })),
    duracoes: DURACOES.map((d) => ({ ...d })),
  };
}

// ── Nomes do tema ──

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras (igual a regras.chave). */
const chave = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const CATEGORIAS = ["racas", "classes", "magias", "tecnicas"];
const nomeDe = (v) => (typeof v === "string" ? v : v?.nome);

/** Por tema: chave do nome mecânico → nome no tema, e chave do nome no tema → nome mecânico. */
const INDICES = new Map(TEMAS.map((t) => {
  const exibe = new Map(), mecanico = new Map();
  for (const cat of CATEGORIAS) {
    for (const [mec, v] of Object.entries(t.nomes[cat])) {
      exibe.set(chave(mec), nomeDe(v));
      mecanico.set(chave(mec), mec);
    }
  }
  // o nome mecânico tem prioridade: um nome do tema nunca esconde outro mecânico
  for (const cat of CATEGORIAS) {
    for (const [mec, v] of Object.entries(t.nomes[cat])) if (!mecanico.has(chave(nomeDe(v)))) mecanico.set(chave(nomeDe(v)), mec);
  }
  return [t.id, { exibe, mecanico }];
}));
const indiceDe = (tema) => INDICES.get(temaPorId(tema?.id || tema).id);

/** Os nomes do tema (formato do contrato); tema ausente ou desconhecido (mesas antigas) = clássico. */
function nomesDoTema(tema) { return temaPorId(tema?.id || tema).nomes; }

/** Como um nome mecânico (raça, classe, magia ou técnica) aparece no tema; outro texto volta igual. */
function nomeNoTema(tema, nome) {
  if (typeof nome !== "string") return nome;
  return indiceDe(tema).exibe.get(chave(nome)) ?? nome;
}

/** O nome mecânico de um nome do tema (ou do próprio mecânico); outro texto volta igual. */
function nomeMecanico(tema, nome) {
  if (typeof nome !== "string") return nome;
  return indiceDe(tema).mecanico.get(chave(nome)) ?? nome;
}

/** Rótulo da barra de mana no tema ("Mana", "Bateria", "Fé"…). */
function atributoMagiaDoTema(tema) { return nomesDoTema(tema).atributoMagia; }

/**
 * Frase para o Mestre com os nomes do tema que aparecem na ficha ("Na ficha, Mago aparece como Hacker;
 * Bola de Fogo como Granada Incendiária…"). `mecanicos`: os nomes a explicar (padrão: todas as raças e classes).
 * Só os que mudam no tema; "" quando nada muda (clássico).
 */
function nomesParaMestre(tema, mecanicos) {
  const n = nomesDoTema(tema);
  const lista = mecanicos || [...Object.keys(n.racas), ...Object.keys(n.classes)];
  const pares = [];
  const vistos = new Set();
  for (const mec of lista) {
    const k = chave(mec);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    const exibido = nomeNoTema(tema, mec);
    if (chave(exibido) !== k) pares.push(`${nomeMecanico(tema, mec)} ${pares.length ? "como" : "aparece como"} ${exibido}`);
  }
  const mana = n.atributoMagia !== "Mana" ? `a mana aparece como ${n.atributoMagia}` : "";
  if (!pares.length && !mana) return "";
  return `Na ficha, ${[...pares, mana].filter(Boolean).join("; ")}.`;
}

/** Elemento do começo da aventura. `usadas`: as das aventuras mais recentes, que só voltam quando as outras acabam. */
function sortearSemente(tema, usadas = []) {
  const s = temaPorId(tema?.id || tema).sementes, livres = s.filter((x) => !usadas.includes(x));
  return sortear(livres.length ? livres : s);
}
function sortearTempero() { return sortear(TEMPEROS); }

module.exports = {
  TEMAS, SURPRESA, DURACOES, TEMPEROS,
  temaPorId, resolverTema, duracaoValida, ehTemaValido, ehDuracaoValida, listaPublica, sortearSemente, sortearTempero,
  nomesDoTema, nomeNoTema, nomeMecanico, atributoMagiaDoTema, nomesParaMestre,
};
