"""Os 19 mapas: recorte, cores e lugares. Lugar: nome | nome em inglês | tipo (regra do jogo) | símbolo (vazio = o do tipo) | x,y | nível | o que há ali (para o Mestre)."""
TEMAS = {}

TEMAS["escola-magia"] = dict(nome="Terras de Altavela", en="Altavela Grounds", semente=11, dentro=1, terra="tudo", lagos=[(620, 970, 330, 225)], rios=[[(2050, 330), (2010, 620), (2080, 900), (1960, 1180), (1930, 1420), (1880, 1700), (1960, 1990)], [(760, 1100), (820, 1350), (700, 1600), (740, 1990)]],
    pal=dict(chao=(158, 172, 112), chao2=(178, 178, 122), chao3=(128, 154, 92), mata=(70, 100, 66), rocha=(134, 134, 144)), neve=230, alt=74, campo=.016,
    mata=[(2420, 820, 420, 330, 1.7), (2700, 1300, 260, 220, 1.3), (300, 480, 260, 200, 1.3), (2700, 1800, 260, 160, 1.2), (300, 1780, 260, 180, 1.2)], arv={"mata": ["pinho-escuro", "escura", "folha", "roxa"]},
    serras=[([(60, 260), (500, 200), (900, 170), (1400, 160), (1900, 190), (2400, 160), (2940, 230)], 80, 96), ([(1200, 520), (1360, 470)], 26, 44)], rosa=(200, 1500), barcos=[(760, 880, 13), (520, 1040, 12)],
    lugares="""
Grande Salão|Great Hall|vila|escola|1500,900|1|mesas compridas, velas no ar e o teto que imita o céu
Casa da Lanterna|Lantern House|vila|torre-ouro|1260,760|1|torre dos curiosos; a porta pede uma pergunta nova
Casa da Raiz|Root House|vila|torre-verde|1270,1070|1|torre dos leais, com um jardim que cresce por dentro
Casa da Maré|Tide House|vila|torre-azul|1070,890|1|torre dos astutos, com janelas para o fundo do lago
Casa do Cometa|Comet House|vila|torre-rubra|1735,745|1|torre dos ousados; a escada muda de lugar
Biblioteca Velada|Veiled Library|ruina|livros|1500,680|2|livros acorrentados e uma ala proibida
Estufas de Vidro|Glass Greenhouses|floresta|estufa|1730,1065|2|plantas que mordem, cantam ou fogem
Pátio dos Duelos|Duelling Court|estrada|arena|1490,1115|1|círculo de treino marcado por feitiços antigos
Torre do Relógio|Clock Tower|torre|relogio|1905,905|3|um relógio que às vezes anda para trás
Observatório|Observatory|torre|domo|1710,505|4|lentes que mostram mais do que estrelas
Porões Selados|Sealed Cellars|caverna||1080,640|3|corredores sob a escola que não estão na planta
Cais dos Botes|Boat Landing|porto|porto|885,1050|1|botes que remam sozinhos
Ilha do Espelho|Mirror Island|ilha|estatua|600,960|5|uma ilha que reflete quem a visita, não o que é
Campo de Voo|Flying Field|estrada|placa|1490,1340|1|arquibancadas das quatro casas e aros no alto
Estrada dos Lampiões|Lamplight Road|estrada|poste|1700,1470|1|lampiões que acendem quando alguém mente
Vila de Sineira|Sineira Village|vila||1690,1690|1|doces, penas, varinhas e fofoca
Estação da Névoa|Mist Station|vila|estacao|2160,1650|1|um trem por mês, sempre atrasado
Casa Torta|Crooked House|ruina|mansao-sombria|1330,1640|4|luz acesa no sótão, e ninguém mora lá
Cemitério dos Fundadores|Founders' Graveyard|cemiterio||1080,1400|5|quatro túmulos, e um quinto sem nome
Cabana da Guardiã|Keeper's Hut|floresta|cabana|2140,1130|2|bichos feridos, chá forte e bons conselhos
Mata Proibida|Forbidden Wood|floresta||2260,830|4|trilhas que mudam depois do pôr do sol
Clareira das Corujas|Owl Clearing|floresta||2480,1050|5|as corujas sabem os nomes de todos
Coração da Mata|Heart of the Wood|floresta|arvore-gigante|2590,720|8|a árvore mais velha, que sonha acordada
Ninho de Seda|Silk Nest|caverna||2790,960|10|teias grossas como cordas
Passo dos Ventos|Windy Pass|montanha||2170,430|6|o vento repete conversas antigas
Primeira Escola|First School|ruina||2560,400|11|a escola que existiu antes desta e caiu numa noite
Pico da Fênix|Phoenix Peak|montanha||820,340|12|cinzas quentes na neve
Caverna do Eco|Echo Cave|caverna||1300,370|7|o eco responde com outra voz
Círculo de Pedras|Stone Circle|ruina|runas|420,1390|7|magia sem varinha, mais antiga que as casas
Brejo das Lanternas|Lantern Marsh|pantano||820,1690|5|luzes que chamam pelo nome
""")

TEMAS["grande-jornada"] = dict(nome="Terras do Crepúsculo", en="Twilight Lands", semente=21, borrao=50, terra=[[(330, -200), (3200, -200), (3200, 2200), (620, 2200), (520, 1880), (300, 1720), (380, 1450), (210, 1250), (330, 1020), (180, 760), (340, 520), (220, 260)]],
    rios=[([(1290, 330), (1330, 560), (1430, 760), (1400, 1000), (1500, 1220), (1450, 1450), (1300, 1640), (1180, 1850), (1130, 2000)], 1.5), [(840, 470), (760, 720), (820, 930), (620, 1110), (330, 1150)], [(2050, 900), (1850, 1080), (1680, 1180), (1500, 1240)]], lagos=[(1890, 1650, 150, 95)],
    pal=dict(chao=(170, 172, 112), chao2=(190, 178, 118), mata=(94, 118, 66), rocha=(132, 128, 126), deserto=(150, 130, 112)), tinge=[(2620, 800, 520, (92, 78, 76), 1.7), (2450, 1450, 330, (146, 128, 96), 1.1)], neve=210,
    mata=[(1680, 760, 200, 190, 1.4), (560, 860, 170, 130, 1.1), (1010, 1660, 200, 120, 1.1)], bosques=[(1690, 700, 260, "ouro"), (2560, 900, 620, "seca")], alt=74, neve_no_alto=52,
    serras=[([(1080, 160), (1110, 420), (1060, 640), (1120, 860), (1070, 1080), (1130, 1260)], 62, 92), ([(2130, 380), (2190, 620), (2150, 800), (2230, 1010), (2380, 1130), (2700, 1160), (2960, 1090)], 54, 86), ([(2150, 330), (2500, 230), (2950, 260)], 50, 80), ([(1700, 1880), (2100, 1830), (2450, 1900)], 40, 60)], rosa=(190, 1880), barcos=[(120, 980, 14), (180, 1560, 13)],
    lugares="""
Vale das Colinas|Hillvale|vila|vila|560,640|1|pomares, cachimbos e gente que nunca viu guerra
Ponte do Moleiro|Miller's Bridge|ponte||800,790|1|a última ponte antes das terras selvagens
Pousada da Encruzilhada|Crossroads Inn|vila|vila|890,1000|1|viajantes de toda parte, e nem todos são o que dizem
Porto das Despedidas|Farewell Harbour|porto|porto|400,1130|2|navios brancos que partem para o oeste e não voltam
Torres do Mar|Sea Towers|torre|torre-branca|330,420|5|três torres élficas voltadas para o poente
Mata Velha|Old Wood|floresta||600,880|3|árvores rancorosas e um riacho que canta
Colina dos Reis|Barrow Hill|cemiterio||690,1290|4|túmulos de reis; não durma ao pé das pedras
Vila de Barro Alto|Highclay|vila|vila|620,1490|1|oleiros e barqueiros do sul
Vale Escondido|Hidden Vale|cidade|cidade-grega|960,520|2|casa de sábios, cachoeiras e bons conselhos
Passo da Neve|Snow Pass|montanha||1160,430|7|a montanha não gosta de quem a atravessa
Portão dos Anões|Dwarven Gate|mina|mina|990,1130|6|a porta só abre para quem acerta a pergunta
Salões Esquecidos|Forgotten Halls|caverna||1250,1010|9|o reino dos anões, no escuro há cem anos
Bosque de Âmbar|Amber Wood|floresta|arvore-gigante|1680,700|3|os elfos se despedem do mundo entre folhas douradas
Pedras do Rio|River Stones|ruina|estatua|1480,900|4|estátuas sem rosto vigiam a corrente
Campos de Trigueira|Trigueira Fields|vila|fazenda|1390,1330|2|planície de cavaleiros e cavalos velozes
Fortaleza da Ravina|Ravine Keep|castelo|castelo|1240,1410|4|muralha que nunca caiu, dizem
Torre do Traidor|Traitor's Tower|torre|torre-negra|1230,1200|8|um mago que trocou de lado
Floresta dos Sussurros|Whisper Forest|floresta||1010,1650|5|as trilhas nunca voltam ao mesmo ponto
Cidade dos Estandartes|City of Banners|cidade|cidade|1960,1390|3|a última grande cidade dos homens
Ruínas do Vau|Ford Ruins|ruina||1790,1130|5|a cidade antiga à beira do rio, tomada duas vezes
Lago dos Barqueiros|Boatmen's Lake|porto|porto|1750,1760|2|aldeia sobre a água, desconfiada de estranhos
Pântano das Velas|Candle Marsh|pantano||2050,950|7|rostos sob a água e luzes que chamam
Escada Esquecida|Forgotten Stair|montanha||2200,1240|10|degraus que ninguém lembra de ter talhado
Portão de Ferro|Iron Gate|castelo|castelo-negro|2330,860|11|a entrada das terras escuras
Planície de Cinzas|Ash Plain|deserto|cratera|2560,900|12|nada cresce, e o chão é morno
Torre do Senhor Sombrio|Dark Lord's Tower|torre|torre-negra|2740,700|14|a janela mais alta está sempre acesa
Monte da Forja|Forge Mountain|montanha|vulcao|2480,560|14|onde o artefato nasceu, e onde pode acabar
Porto dos Corsários|Corsair Haven|porto|porto|440,1700|6|velas negras à espera de ordens
Colinas do Ermo|Wild Hills|estrada||1700,450|5|terra de ninguém, com fogueiras apagadas às pressas
Pico do Longo Sono|Long Sleep Peak|montanha||1800,250|12|ouro, silêncio e uma respiração lenta
""")

TEMAS["tronos"] = dict(nome="Reino de Valdraga", en="Realm of Valdraga", semente=31, terra=[[(900, 60), (1500, 40), (2060, 90), (2230, 300), (2120, 520), (2200, 760), (2430, 900), (2360, 1180), (2480, 1420), (2240, 1640), (2010, 1720), (1890, 1900), (1500, 1940), (1180, 1880), (1080, 1700), (820, 1620), (640, 1380), (800, 1200), (640, 1000), (790, 780), (700, 520), (820, 300)]],
    ilhas=[(430, 720, 95), (2700, 1080, 115), (2650, 480, 70)], rios=[([(1480, 560), (1420, 760), (1540, 940), (1470, 1120), (1590, 1290), (1560, 1500), (1440, 1700), (1480, 1930)], 1.3), [(1180, 830), (980, 940), (820, 1060), (640, 1090), (500, 1090)], [(1900, 1000), (2100, 1080), (2360, 1100)]],
    pal=dict(chao=(160, 164, 112), chao2=(178, 168, 120), chao3=(130, 146, 94), mata=(76, 98, 66), mar1=(112, 148, 154), mar2=(40, 68, 90), rocha=(130, 130, 134)), neve=560, alt=66, espuma=.9,
    mata=[(1250, 620, 230, 130, 1.2), (1850, 780, 160, 130, 1.2), (980, 1330, 160, 110, 1.1)], arv={"mata": ["pinho", "folha", "pinho-escuro"]}, serras=[([(1000, 380), (1130, 480), (1060, 640), (1150, 800)], 46, 70), ([(1850, 480), (2000, 620), (1960, 760)], 40, 60), ([(1100, 230), (1500, 190), (1900, 240)], 34, 60), ([(2050, 1350), (2200, 1450)], 34, 52)], rosa=(330, 1650), barcos=[(520, 1180, 14), (2560, 760, 15), (2340, 1840, 13)],
    lugares="""
Porto-Coroa|Crownport|cidade|cidade|1880,1560|2|capital do reino: mercados, espiões e o trono vazio
Palácio da Coroa|Crown Palace|castelo|castelo-rubro|2090,1530|6|sede da coroa; cada corredor tem ouvidos
Vila dos Tintureiros|Dyers' Village|vila|vila|1680,1440|1|panos vermelhos e boatos baratos
Ponte dos Juramentos|Oath Bridge|ponte||1560,1230|2|onde as casas selaram, e quebraram, a paz
Casa Alcateia|House Alcateia|castelo|castelo|1330,520|4|lobos no brasão, honra antiga, cofres vazios
Vila do Lobo|Wolf's Village|vila|vila|1520,590|1|lenha, neve e lealdade aos lobos
Muralha Antiga|Old Rampart|ruina|torre-caida|1500,300|8|o muro que separava o reino de alguma coisa
Terras Mortas|Dead Lands|deserto|runas|1450,120|12|pegadas na neve que começam do nada
Forte da Geada|Frost Fort|castelo|torre-negra|1850,330|7|vigias esquecidos pela coroa
Casa Leonel|House Leonel|castelo|castelo-dourado|880,790|5|ouro, sorrisos e cobradores
Minas de Ouro Velho|Old Gold Mines|mina||1090,900|6|as minas secaram, e ninguém pode saber
Porto Leonel|Leonel Harbour|porto|porto|720,1020|2|a frota mais rica do oeste
Ilha dos Saqueadores|Raiders' Isle|ilha|castelo-negro|430,720|9|cobram pedágio até de navio da coroa
Santuário das Nove Velas|Shrine of Nine Candles|templo|igreja|1320,1010|3|as confissões daqui valem mais que ouro
Encruzilhada do Rei|King's Crossroads|estrada|forca|1420,1290|1|três enforcados e uma estalagem cheia
Casa Rosal|House Rosal|castelo|castelo-dourado|1180,1560|3|jardins, torneios e casamentos bem calculados
Vila das Flores|Flower Village|vila|vila|1010,1490|1|perfume, festa e recrutamento forçado
Campos do Torneio|Tourney Fields|estrada|arena|1370,1530|2|lanças, apostas e um campeão marcado
Mata da Emboscada|Ambush Wood|floresta||1010,1300|5|uma comitiva inteira sumiu aqui
Casa Serpente|House Serpente|castelo|castelo-rubro|1590,1790|7|sol forte, venenos finos e memória longa
Vila do Areal|Sandside|vila|vila|1350,1800|2|pescadores que não respondem perguntas
Casa Falcão|House Falcão|castelo|castelo|1960,680|6|castelo no penhasco, só um caminho para subir
Vila do Penhasco|Cliffside|vila|vila|1760,850|2|cabras, vento e uma porta sempre trancada
Bosque Pálido|Pale Wood|floresta|arvore-gigante|1700,640|5|os antigos juravam aqui, e juravam a sério
Cripta dos Bastardos|Crypt of Bastards|cemiterio||1640,1040|5|nomes riscados das lápides
Campo de Batalha|Battlefield|deserto|cemiterio|1900,1180,liso|4|corvos gordos e estandartes rasgados
Baía dos Cercos|Siege Bay|porto|porto|2290,1130|3|máquinas de guerra apodrecendo na praia
Ilha do Dragão|Dragon Isle|ilha|castelo-negro|2700,1080|13|trono de pedra negra e ovos que ninguém viu
Farol do Exílio|Exile's Lighthouse|torre|farol|2650,480|8|para onde vão os herdeiros inconvenientes
""")

TEMAS["horror-cosmico"] = dict(nome="Costa de Nova Inglaterra", en="New England Coast", semente=41, terra=[[(-200, -200), (1900, -200), (1830, 90), (1960, 260), (1780, 420), (1900, 640), (1720, 800), (1830, 960), (1660, 1060), (1740, 1240), (1930, 1330), (1820, 1520), (1950, 1700), (1780, 1860), (1850, 2200), (-200, 2200)]],
    ilhas=[(2290, 560, 95), (2520, 1180, 80), (2200, 1580, 75), (2720, 300, 55)], rios=[([(180, 620), (480, 700), (780, 660), (1040, 780), (1330, 780), (1560, 890), (1720, 940), (1950, 960)], 1.6), [(700, 1850), (900, 1660), (1180, 1600), (1430, 1660), (1720, 1620), (2050, 1610)]], lagos=[(560, 1190, 130, 80)],
    pal=dict(chao=(138, 142, 112), chao2=(152, 144, 114), chao3=(110, 124, 94), mata=(70, 86, 70), pantano=(86, 98, 76), praia=(178, 172, 146), mar1=(92, 122, 122), mar2=(26, 44, 58), rio=(88, 122, 122), rocha=(112, 122, 92), estrada=(190, 176, 146)), campo=.02,
    mata=[(300, 380, 300, 200, 1.4), (420, 1560, 240, 180, 1.3), (1200, 330, 200, 130, 1.1), (1400, 1400, 130, 100, 1.1)], arv={"mata": ["pinho-escuro", "escura", "seca"], "campo": ["escura", "seca", "pinho-escuro"]}, serras=[([(80, 160), (260, 230), (180, 60)], 40, 56), ([(380, 880), (560, 940)], 28, 42)], forma="morro", rosa=(2780, 1760), barcos=[(2050, 900, 14), (2420, 820, 13)], nevoa=(150, 164, 156, .55), papel=dict(escuro=.55, quente=(.98, 1.0, .93)),
    lugares="""
Arkham|Arkham|cidade|cidade|1070,900|1|cidade velha de telhados inclinados e portas marcadas
Universidade Miskatonic|Miskatonic University|cidade|livros|1240,690|2|a biblioteca tem uma sala que não está no catálogo
Hospício de Arkham|Arkham Asylum|ruina|hospital|860,820|5|um paciente desenha sempre o mesmo mapa
Vila de Salgueiral|Willowmere|vila|vila|800,1040|1|aldeia quieta demais aos domingos
Dunwich|Dunwich|vila|fantasma|460,540|3|famílias antigas, celeiros sem janela
Colina da Sentinela|Sentinel Hill|montanha|runas|280,640|9|pedras em círculo que zumbem no verão
Ponte Coberta|Covered Bridge|ponte||680,650|2|os cavalos se recusam a atravessar
Fazenda dos Whateley|Whateley Farm|ermo-x|fazenda|250,400|6|algo grande come no segundo andar
Floresta Morta|Blighted Wood|floresta|cratera|620,330|7|as plantas brilham de noite desde que a pedra caiu
Estação de Trem|Train Station|vila|estacao|1090,1120|1|o último trem chega com um passageiro a mais
Clube dos Cavalheiros|Gentlemen's Club|povoado-x|mansao|1270,1090|4|charutos, chá e juramentos numa língua errada
Innsmouth|Innsmouth|porto|fantasma|1650,690|6|peixe barato, olhos que não piscam
Recife do Diabo|Devil Reef|ilha|vagas|2060,660,agua|10|nas noites de lua, alguém nada até lá
Ordem de Dagon|Order of Dagon|templo|templo|1590,510|8|a igreja trocou de santo há oitenta anos
Kingsport|Kingsport|porto|porto|1690,1290|1|pescadores, neblina e festas antigas
Casa na Névoa|House in the Mist|ruina|mansao-sombria|1830,1160,liso|7|a porta da frente dá para o precipício
Farol Apagado|Dark Lighthouse|torre|farol|1820,300|4|acende sozinho, sem faroleiro
Cemitério da Colina|Hilltop Cemetery|cemiterio||930,680|3|covas abertas por dentro
Túneis dos Contrabandistas|Smugglers' Tunnels|caverna||1530,980|4|vão muito além do que os contrabandistas cavaram
Lago Sem Fundo|Bottomless Lake|pantano|lago|760,1200|5|a sonda desceu trezentos metros e voltou mordida
Brejo dos Sussurros|Whispering Marsh|pantano||1190,1480|5|sapos em coro, sempre a mesma frase
Vila do Moinho Queimado|Burntmill|vila|vila|900,1500|2|ninguém fala do inverno de 1888
Mata dos Caçadores|Hunters' Wood|floresta||470,1500|4|os cães voltam sem os donos
Pedreira Funda|Deep Quarry|mina||270,1210|6|acharam uma parede polida lá embaixo
Hotel da Praia|Beach Hotel|vila|mansao|1690,1560|2|fora de temporada, com todos os quartos ocupados
Ilha da Tempestade|Storm Island|ilha|runas|2290,560|11|surgiu do mar na semana passada
Naufrágio do Aurora|Wreck of the Aurora|ilha|naufragio|2230,1220,agua|7|a carga saiu do porão andando
Ilha dos Ossos|Bone Island|ilha|caveira|2520,1180|12|os esqueletos não são de gente
Estação Baleeira|Whaling Station|porto|porto|2200,1580|5|o último turno ainda está lá
""".replace("ermo-x", "vila").replace("povoado-x", "castelo"))

TEMAS["piratas"] = dict(nome="Arquipélago dos Corais", en="Coral Archipelago", semente=51, borrao=30, costa1=.12, terra=[[(330, 330), (620, 230), (900, 320), (960, 520), (780, 680), (500, 640), (320, 520)], [(1350, 220), (1640, 170), (1820, 290), (1760, 480), (1500, 520), (1330, 400)], [(1180, 860), (1500, 780), (1800, 850), (1900, 1040), (1740, 1210), (1420, 1230), (1190, 1080)], [(2250, 520), (2560, 460), (2730, 640), (2620, 850), (2340, 830), (2200, 690)], [(280, 1130), (560, 1050), (720, 1190), (650, 1420), (400, 1470), (250, 1320)], [(1000, 1540), (1300, 1490), (1430, 1640), (1290, 1800), (1010, 1780)], [(2060, 1340), (2390, 1270), (2620, 1420), (2560, 1660), (2250, 1720), (2030, 1560)]],
    ilhas=[(1120, 640, 60), (2010, 260, 60), (2880, 1130, 62), (860, 960, 58), (1740, 1640, 70), (190, 820, 60), (2780, 250, 66), (1830, 1860, 50), (520, 1740, 80), (2870, 1720, 60)], pal=dict(chao=(180, 186, 108), chao2=(204, 194, 126), chao3=(134, 168, 86), mata=(74, 130, 70), praia=(240, 222, 168), mar1=(116, 206, 200), mar2=(30, 110, 146), rocha=(140, 126, 112)), espuma=1.4, sem_neve=1, alt=52,
    mata=[(620, 420, 150, 100, 1.2), (1620, 1020, 160, 90, 1.2), (2480, 640, 130, 90, 1.2), (2360, 1540, 160, 90, 1.2), (480, 1290, 110, 90, 1.1)], arv={"mata": ["selva", "palmeira", "selva"], "campo": ["palmeira"], "brejo": ["palmeira", "brejo"]}, campo=.02, serras=[([(640, 320), (760, 400)], 26, 50), ([(1490, 890), (1640, 900)], 26, 54)], rosa=(1980, 1080, 60), barcos=[(1050, 300, 15), (1980, 720, 15), (930, 1330, 14), (1650, 1430, 14)],
    como=dict(barco="de navio"), rotas=dict(folga=1.45, alcance=1150),
    lugares="""
Porto Sem Lei|Lawless Port|porto|porto|1450,1160|1|rum, cartas marcadas e tripulação barata
Taverna do Papagaio Cego|Blind Parrot Tavern|vila|vila|1300,980|1|todo mapa à venda aqui é falso, menos um
Vila Mangueira|Mango Village|vila|vila|1750,1090|1|pescadores que escondem fugitivos
Forte São Telmo|Fort Saint Elmo|castelo|forte|1560,830|4|canhões da coroa voltados para a própria cidade
Porto Real das Velas|Royal Sail Harbour|cidade|cidade|2330,650|2|o governador, a marinha e um baile de máscaras
Mansão do Governador|Governor's Mansion|castelo|casarao|2510,520|5|um aquário grande demais para peixes
Prisão da Maré|Tide Prison|ruina|prisao|2620,740|6|as celas de baixo alagam duas vezes por dia
Estaleiro Velho|Old Shipyard|porto|porto|820,570|1|navios remendados, sem perguntas
Vila do Coqueiral|Palm Village|vila|vila|520,560|1|aldeia de quem abandonou o mar
Mata dos Tambores|Drum Jungle|floresta||620,390|4|os tambores param quando alguém chega perto
Caverna do Contrabando|Smugglers' Cave|caverna||880,400|3|entrada só na maré baixa
Pico do Vigia|Lookout Peak|montanha|morro|1660,260|4|vê-se tudo, até o que não devia estar ali
Aldeia dos Náufragos|Castaways' Village|vila|fantasma|1470,400|3|trinta náufragos de trinta navios
Templo Afogado|Drowned Temple|templo|ruina|1430,1650|8|degraus que descem para dentro do mar
Pântano do Jacaré|Crocodile Swamp|pantano||1120,1650|5|cinco capitães entraram, um bracelete saiu
Porto dos Caçadores|Hunters' Harbour|porto|porto|590,1190|2|caçadores de recompensa e seus cartazes
Mina de Sal Negro|Black Salt Mine|mina||400,1270|5|trabalho forçado, vigias distraídos
Cemitério de Âncoras|Anchor Graveyard|cemiterio||490,1420|6|uma âncora para cada navio perdido
Vulcão Adormecido|Sleeping Volcano|montanha|vulcao|2390,1420|9|a fumaça voltou na semana passada
Ruínas do Povo do Mar|Sea People Ruins|ruina|piramide|2220,1500|8|estátuas com escamas
Praia dos Ossos|Bone Beach|deserto|caveira|2510,1590|7|o tesouro está aqui, e a maldição também
Vila Perdida|Lost Village|vila|tribo|2300,1650|3|um povo que nunca quis ser encontrado
Ilha do Papagaio|Parrot Island|ilha|oasis|1120,640|2|água doce e papagaios que falam demais
Farol dos Afogados|Drowned Men's Light|torre|farol|2010,260|5|guia os navios para as pedras
Ilha da Caveira|Skull Island|ilha|caveira|2880,1130|11|quem chega primeiro nunca sai primeiro
Banco de Areia|Sandbar|ilha|naufragio|860,960|3|um galeão inteiro aparece na maré baixa
Ilha da Sereia|Mermaid Island|ilha|vagas|1740,1640|7|o canto vem de debaixo da areia
Rochedo do Enforcado|Hanged Man's Rock|ilha|forca|190,820|4|aviso da marinha aos piratas
Ilha Fora do Mapa|Island Off the Map|ilha|torii-x|2780,250|13|só aparece em noite sem lua
Navio-Fantasma|Ghost Ship|ilha|navio-negro|1870,1500,agua|10|o convés está seco, e o jantar, quente
Olho do Redemoinho|Eye of the Whirlpool|ilha|redemoinho|900,1200,agua|12|o mar gira ao redor de alguma coisa
Refúgio do Motim|Mutiny Refuge|porto|porto|520,1740|3|uma ilha sem capitão, por votação
""".replace("torii-x", "runas"))

TEMAS["faroeste"] = dict(nome="Território de Areia Rubra", en="Red Sand Territory", semente=61, terra="tudo", deserto_geral=.42, no_deserto=.022, campo=.02, forma="mista", sem_neve=1, alt=62,
    rios=[([(2200, -10), (2120, 260), (2230, 520), (2080, 760), (2150, 1020), (1960, 1240), (2020, 1500), (1880, 1750), (1930, 2000)], 1.4), [(480, 200), (640, 480), (560, 700)]], lagos=[],
    pal=dict(chao=(206, 162, 108), chao2=(218, 178, 122), chao3=(184, 142, 92), deserto=(224, 170, 112), mata=(132, 132, 80), pantano=(148, 128, 84), rocha=(182, 108, 72), rio=(126, 156, 150), estrada=(238, 214, 164), estrada2=(120, 74, 46), trilha=(110, 62, 38)), mata=[(2620, 420, 260, 180, 1.3), (330, 300, 220, 140, 1.2)],
    arv={"mata": ["pinho", "claro"], "campo": ["cacto", "seca", "claro"], "deserto": ["cacto", "cacto", "seca"], "brejo": ["seca"]}, serras=[([(780, 180), (980, 300), (900, 480), (1060, 640)], 50, 76), ([(1500, 1650), (1760, 1580), (1650, 1800)], 44, 70), ([(180, 1000), (330, 1150), (260, 1350)], 44, 72), ([(2500, 1250), (2700, 1360), (2620, 1560)], 46, 78), ([(2350, 180), (2700, 150), (2900, 260)], 40, 66)], trilhos=[[(-10, 860), (420, 870), (900, 840), (1290, 890), (1700, 880), (2060, 830), (2500, 860), (3010, 800)]], rosa=(200, 1780), papel=dict(quente=(1.0, .96, .88)),
    lugares="""
Água Seca|Dry Creek|vila|faroeste|1300,800|1|um saloon, um banco e um poço quase vazio
Estação do Trilho|Railhead Station|vila|estacao|1690,850|1|a ferrovia chegou, e com ela os problemas
Prata Velha|Old Silver|cidade|faroeste|2320,780|2|cidade rica que não faz perguntas
Rancho Sela Quebrada|Broken Saddle Ranch|vila|fazenda|1520,560|1|gado sumindo sem rastro
Missão de Santa Cruz|Santa Cruz Mission|templo|igreja|1080,1050|3|os mortos voltam todo domingo para a missa
Encruzilhada do Pacto|Pact Crossroads|estrada|placa|1420,1060|4|à meia-noite, alguém espera com um contrato
Forte Coronel Hale|Fort Hale|castelo|forte|1860,1080|3|soldados sem soldo há seis meses
Mina Cantante|Singing Mine|mina||930,360|5|a prata canta à noite, e quem ouve cava
Vila dos Mineiros|Miners' Camp|vila|acampamento|1160,480|1|barracas, dinamite e febre
Desfiladeiro do Corvo|Raven Gulch|montanha|mesa|700,560|4|lugar perfeito para uma emboscada
Cidade-Fantasma|Ghost Town|ruina|fantasma|560,980|6|as portas batem, mesmo sem vento
Cemitério da Bota|Boot Hill|cemiterio||1130,1270|3|as covas são rasas demais
Salar Branco|White Salt Flat|deserto||700,1330|6|miragens que deixam pegadas
Covil dos Sem-Sangue|Bloodless Hideout|caverna||330,860|8|o bando que leva tiro e ri
Aldeia do Rio Claro|Clearwater Camp|vila|tribo|2150,440|2|o povo do rio conhece os nomes do que dorme na pedra
Pedra dos Espíritos|Spirit Rock|montanha|mesa|2480,560|7|pinturas que mudam de lugar
Mata do Pinheiro Alto|Highpine Wood|floresta||2700,400|4|lenhadores somem, os machados ficam
Ponte do Trem|Train Bridge|ponte||2130,890|3|o trem sem maquinista passa à uma da manhã
Oásis da Viúva|Widow's Oasis|deserto|oasis|1560,1300|2|água boa, dona perigosa
Cânion do Eco|Echo Canyon|montanha|mesa|1700,1620|7|o eco responde antes da pergunta
Rancho do Barão|Baron's Ranch|castelo|casarao|2380,1060|6|o dono de tudo, até do xerife
Vila da Fronteira|Border Town|vila|faroeste|2190,1650|2|duas leis, nenhuma cumprida
Poço de Piche|Tar Pit|pantano||2420,1380|5|ossos enormes boiam às vezes
Ruínas do Sol|Sun Ruins|ruina|piramide|2700,1680|10|um templo mais velho que os povos do deserto
Caverna do Primeiro Pacto|Cave of the First Pact|caverna||2760,1220|13|quem assinou primeiro ainda mora aqui
Duelo do Meio-Dia|High Noon Rock|estrada|forca|1250,1560|3|um relógio de sol e muitas manchas
Acampamento dos Foras da Lei|Outlaw Camp|deserto|acampamento|900,1620|5|recompensa por cada cabeça, menos uma
Vale dos Ossos|Valley of Bones|deserto|caveira|480,1620|9|os urubus não pousam aqui
Posto da Diligência|Stagecoach Post|vila|faroeste|760,790|1|a última parada antes do nada
Caixa-d'Água Oito|Water Tower Eight|estrada|caixa-dagua|1960,620|1|o trem só para se tiver água
""")

TEMAS["opera-espacial"] = dict(nome="Setor da Corrente", en="The Current Sector", motor="espaco", semente=71, qualidade=84, como=dict(estrada="pela rota de salto", trilha="por uma rota sem mapa"),
    nebulosas=[(560, 520, 460, (104, 38, 96)), (2380, 480, 480, (34, 66, 140)), (1500, 1050, 620, (120, 80, 60)), (720, 1560, 460, (30, 110, 120)), (2500, 1560, 480, (140, 40, 70))], rotas=dict(alcance=760, folga=1.5),
    lugares="""
Porto Lúmen|Lumen Port|porto|estacao|1420,1130|1|cantina, contrabando e naves de toda parte
Terra Nova|New Terra|cidade|terra|1190,960,r40|1|colônias livres, por enquanto
Vesper|Vesper|vila|areia|1130,1290,r36|1|mundo de areia, oficinas e tédio
Cais de Orla|Rimdock|porto|estacao|860,1130|2|última oficina antes da borda
Miralua|Miralua|vila|oceano|1640,1370,r36|1|aldeias flutuantes sobre um oceano morno
Coroa|Corona|cidade|metropole|1860,860,r50|6|cidade-planeta, trono do império
Estaleiros Imperiais|Imperial Shipyards|castelo|frota|2110,690|8|cruzadores novos a cada mês
Academia de Aço|Steel Academy|castelo|estacao|1680,640|6|onde fazem oficiais, e sensitivos somem
Cinturão de Ferro|Iron Belt|mina|asteroides|1590,890|3|mineradores, sucata e minas soltas
Posto do Bloqueio|Blockade Post|estrada|frota|1610,1090|3|toda nave é revistada, quase toda
Verdemar|Verdemar|floresta|selva|830,810,r42|3|floresta que cobre um mundo inteiro
Templo da Corrente|Temple of the Current|templo|portal|620,640|7|o eco da energia que liga os vivos
Base Aurora|Aurora Base|castelo|gelo|520,1010,r34|2|a resistência se esconde no gelo
Cavernas de Cristal|Crystal Caves|caverna|roxo|330,760,r36|5|o cristal responde a quem sente a Corrente
Cemitério de Naves|Ship Graveyard|cemiterio|destrocos|1010,560|5|uma guerra inteira congelada
Forja de Kharr|Kharr Forge|mina|lava|2230,980,r38|7|armas do império e trabalho forçado
Lua dos Caçadores|Hunters' Moon|vila|rocha|1960,1160,r28|3|recompensas, regras estranhas e brigas
Mercado Suspenso|Hanging Market|cidade|gasoso|2150,1330,r46|3|cidade nas nuvens de um gigante
Prisão de Nix|Nix Prison|ruina|sombrio|2560,1130,r34|9|ninguém fugiu, segundo eles
Nebulosa do Véu|Veil Nebula|pantano|nebulosa|770,1420|4|sensores cegos, vozes no rádio
Bruma|Bruma|pantano|nevoeiro|560,1590,r36|5|neblina, ruínas e um eremita que mente a idade
Colônia Perdida|Lost Colony|ruina|rocha|930,1690,r30|6|as mesas postas, ninguém em casa
Rota dos Contrabandistas|Smugglers' Run|estrada|asteroides|1250,1580|4|curta, barata e quase mortal
Praia de Vidro|Glass Beach|deserto|areia|1520,1720,r34|5|a areia derreteu numa batalha
Arena de Dorn|Dorn Arena|cidade|rocha|1890,1610,r32|4|gladiadores, apostas e um chefão
Mundo-Jardim|Garden World|floresta|selva|2260,1640,r38|6|lindo, e carnívoro
Laboratório Zero|Lab Zero|ruina|estacao|2600,1480|10|o que criaram aqui aprendeu a abrir portas
Portal Antigo|Ancient Gate|templo|portal|2620,820|11|feito por quem existia antes das estrelas
Olho Negro|Black Eye|deserto|buraco|2520,420|14|o tempo escorre diferente aqui
Fortaleza do Inquisidor|Inquisitor's Fortress|castelo|sombrio|2160,370,r40|13|quem entra ouve a própria voz pedir perdão
Estrela Moribunda|Dying Star|deserto|estrela|1370,330|9|faltam dias, ou horas
Oráculo|Oracle|vila|roxo|1330,640,r30|3|um planeta que responde perguntas pela metade
""")

TEMAS["cyberpunk"] = dict(nome="Distritos de Neon", en="Neon Districts", motor="cidade", cara="neon", semente=82, dentro=1, ilhas=[(2500, 1810, 80)], terra=[[(-200, -200), (3200, -200), (3200, 1250), (2700, 1330), (2520, 1560), (2060, 1650), (1900, 1880), (1500, 1900), (1420, 2200), (-200, 2200)]],
    rios=[([(780, -40), (840, 300), (740, 640), (880, 960), (820, 1300), (980, 1620), (940, 2040)], 78)], parques=[(1980, 420, 150, 95)], altos=[(1500, 760, 420, 330), (2350, 620, 260, 200)], rosa=(2820, 1780),
    como=dict(estrada="pela avenida", trilha="por becos e passarelas", barco="de lancha"),
    lugares="""
Beco dos Esquecidos|Forgotten Alley|vila|mercado|1180,1420|1|macarrão, implante usado e chuva ácida
Mercado da Chuva|Rain Market|cidade|mercado|1480,1290|1|tudo tem preço, inclusive lembranças
Bloco Andorinha|Swallow Block|vila|predios|1230,1130|1|quarenta andares de gente que se conhece
Bar Curto-Circuito|Short Circuit Bar|vila|loja|1720,1130|1|os serviços sujos são combinados aqui
Clínica do Doutor Solda|Doc Solder's Clinic|vila|hospital|960,1240|2|cromo barato, anestesia opcional
Terminal Central|Central Terminal|cidade|estacao|1500,1010|1|trens a cada minuto, câmeras a cada metro
Praça dos Hologramas|Hologram Square|cidade|teatro|1770,860|2|fantasmas de propaganda pedem ajuda
Torre Aurix|Aurix Tower|castelo|torre-vidro|1510,700|8|a sede da megacorporação; o topo fica acima das nuvens
Torre Helion|Helion Tower|castelo|torre-vidro|1250,620|7|remédios, drogas e quem não vê a diferença
Bairro Alto|High Quarter|cidade|predios|1790,560|5|jardins de verdade e segurança armada
Parque Sintético|Synthetic Park|floresta|parque|1980,400|3|árvores de plástico, raízes de cabo
Clube Vênus Zero|Club Venus Zero|vila|teatro|2070,770|3|dançarinos sintéticos com ordens escondidas
Delegacia Privada|Private Precinct|castelo|delegacia|1480,430|5|a polícia de quem paga em dia
Mina de Dados|Data Mine|mina|bunker|1130,330|8|servidores gelados, onde mora algo que pensa
Antena-Mãe|Mother Antenna|torre|antena|1560,190|9|todo sinal da cidade passa por ela
Laboratório de Memória|Memory Lab|ruina|domo|2350,480|9|quem sai não sabe que entrou
Arcologia Espelho|Mirror Arcology|castelo|torre-vidro|2420,740|10|uma cidade fechada dentro da cidade
Prisão Vertical|Vertical Prison|ruina|prisao|2720,480|9|celas empilhadas até sumir na névoa
Usina de Fusão|Fusion Plant|mina|usina|2760,900|7|se parar, metade da cidade apaga
Ferro-Velho Cromado|Chrome Scrapyard|ruina|sucata|2360,1040|3|corpos sintéticos que ainda piscam
Docas Clandestinas|Smuggler Docks|porto|guindaste|2510,1470|3|contêineres que respiram
Mercado Flutuante|Floating Market|porto|porto|1935,1740|2|barcos, enguias e chips molhados
Plataforma Morta|Dead Platform|ilha|bunker|2500,1810,agua|8|abandonada, mas alguém acendeu a luz
Ponte dos Drones|Drone Bridge|ponte|ponte|800,880|3|pedágio de gangue de um lado, de empresa do outro
Setor Industrial|Industrial Sector|vila|fabrica|500,820|2|fumaça, turnos dobrados e greve proibida
Fábrica de Sintéticos|Synthetics Factory|ruina|fabrica|480,470|6|a linha de montagem ligou sozinha
Metrô Inundado|Flooded Subway|caverna|metro|1010,1660|4|gente que nunca mais subiu à rua
Esgotos Profundos|Deep Sewers|caverna|caverna|640,1480|6|experimentos descartados que sobreviveram
Zona Apagada|Blackout Zone|deserto|predios-ruina|360,1190|7|sem luz, sem rede, sem lei
Lixão dos Satélites|Satellite Dump|deserto|cratera|270,1640|8|o que cai do céu vira templo ou arma
Cemitério Digital|Digital Graveyard|cemiterio|livros|1430,1660|4|os mortos respondem mensagens
""")

TEMAS["londres-vapor"] = dict(nome="Londres a Vapor", en="Steam London", motor="cidade", cara="vapor", semente=92, dentro=1, terra="tudo", rios=[([(-40, 1360), (320, 1290), (640, 1440), (960, 1390), (1190, 1130), (1500, 1060), (1820, 1130), (2080, 1290), (2290, 1190), (2480, 960), (2700, 1000), (2840, 1190), (3040, 1210)], 118)],
    parques=[(700, 860, 250, 120), (1150, 330, 190, 110), (2560, 1560, 190, 120)], altos=[(1900, 830, 260, 180)], nevoa=(214, 196, 140, .62), rosa=(190, 1780), barcos=[(420, 1330, 11), (2180, 1255, 12), (2920, 1205, 12)],
    como=dict(estrada="de carruagem", trilha="a pé, pela névoa", barco="de barcaça"), enfeites=[(1420, 560, "dirigivel"), (2400, 420, "dirigivel")],
    lugares="""
Baker Street|Baker Street|cidade|casarao|960,620|1|um violino toca no número 221B
Hyde Park|Hyde Park|floresta|parque|700,850|2|duelos ao amanhecer e pegadas de metal
Mayfair|Mayfair|cidade|mansao|1050,870|3|palacetes, convites e chantagem
Vila dos Cocheiros|Coachmen's Mews|vila|vila|770,480|1|quem dirige a cidade sabe de tudo
Clube Diógenes|Diogenes Club|castelo|mansao|1290,910|4|ninguém fala, e todos escutam
Scotland Yard|Scotland Yard|castelo|delegacia|1400,1140,liso|3|casos arquivados depressa demais
Parlamento|Parliament|castelo|parlamento|1190,1290,liso|6|discursos em cima, reuniões secretas embaixo
Museu Britânico|British Museum|ruina|museu|1390,640|4|uma múmia trocou de sala sozinha
Covent Garden|Covent Garden|cidade|mercado|1580,860|1|flores, frutas e batedores de carteira
Teatro Liceu|Lyceum Theatre|vila|teatro|1740,690|2|o palco tem um alçapão que não está na planta
Fleet Street|Fleet Street|vila|loja|1760,960|1|jornais que imprimem o crime antes da hora
Catedral de São Paulo|Saint Paul's Cathedral|templo|igreja|1990,850|3|o sussurro na cúpula responde
Banco da Coroa|Crown Bank|castelo|banco|2180,730|7|cofre com fechadura a vapor
Torre de Londres|Tower of London|castelo|castelo|2290,1000,liso|8|corvos de latão no lugar dos de verdade
Whitechapel|Whitechapel|vila|vila|2430,750|2|cortiços, coragem e medo do escuro
Hospital Saint Bart|Saint Bart's Hospital|vila|hospital|1950,570|2|o necrotério perdeu um corpo
Estação King's Cross|King's Cross Station|vila|estacao|1690,400|1|trens, baús e gente fugindo
Cemitério de Highgate|Highgate Cemetery|cemiterio|cemiterio|1390,230|5|um caixão com tubo de ar
Observatório de Vapor|Steam Observatory|torre|domo|840,230|6|a lente aponta para a cidade, não para o céu
Fábrica de Autômatos|Automaton Works|mina|fabrica|2680,520|6|operários que não almoçam
Gasômetro Velho|Old Gasworks|ruina|usina|2420,320|5|cheiro doce, luz azul
Docas das Índias|India Docks|porto|guindaste|2720,820,liso|3|chá, especiarias e caixas que se mexem
Limehouse|Limehouse|porto|porto|2500,1190,liso|2|marinheiros, fumaça e dívidas
Rio de Lama|Mudlark Shore|pantano|pantano|2010,1450|3|crianças acham de tudo na maré baixa
Ponte da Torre|Tower Bridge|ponte|ponte|2080,1290|2|abre sozinha às três da manhã
Southwark|Southwark|vila|vila|1700,1330|1|cervejarias, feiras e lutas de aposta
Prisão de Newgate|Newgate Prison|ruina|prisao|1450,1480|6|um preso confessa crimes futuros
Lambeth|Lambeth|vila|vila|1080,1610|1|inventores pobres e janelas acesas
Esgotos do Tâmisa|Thames Sewers|caverna|caverna|1620,1650|5|uma cidade inteira por baixo da outra
Palácio de Cristal|Crystal Palace|templo|estufa|2550,1540|7|a exposição do futuro, com um intruso
Hangar dos Dirigíveis|Airship Hangar|torre|dirigivel|2160,1750|7|um deles voltou sem tripulação
Covil do Professor|The Professor's Lair|ruina|mansao-sombria|640,1680|13|a teia inteira se move daqui
Fazenda de Battersea|Battersea Farm|vila|fazenda|420,1550|2|a última horta antes das chaminés
""")

TEMAS["herois-mascarados"] = dict(nome="Cidade Aurora", en="Aurora City", motor="cidade", cara="moderna", semente=101, dentro=1, ilhas=[(2800, 1230, 105)], terra=[[(-200, -200), (2560, -200), (2480, 260), (2620, 560), (2500, 900), (2560, 1200), (2330, 1480), (2180, 1690), (1700, 1740), (1560, 2200), (-200, 2200)]],
    rios=[([(-40, 600), (300, 660), (620, 900), (900, 980), (1130, 1230), (1180, 1500), (1080, 1760), (1140, 2040)], 82)], parques=[(1540, 640, 250, 140), (380, 1700, 260, 150)], altos=[(1880, 960, 320, 240), (1380, 1020, 160, 130)], rosa=(2790, 1690), barcos=[(2720, 960, 15), (2060, 1840, 14)],
    como=dict(estrada="pela avenida", trilha="por ruas de dentro", barco="de barco"),
    lugares="""
Centro|Downtown|cidade|predios|1700,1020|1|vidraças, buzinas e heróis na primeira página
Torre Meridiano|Meridian Tower|castelo|torre-vidro|1930,900|8|o gênio mais amado da cidade mora no topo
Redação do Farol|The Beacon Newsroom|vila|loja|1490,930|1|a manchete de amanhã já está pronta
Praça da Estátua|Statue Square|cidade|estatua|1750,1240|1|homenagem a um herói que sumiu
Banco Municipal|City Bank|castelo|banco|2080,1110|3|assaltado toda terça-feira
Delegacia Central|Central Precinct|castelo|delegacia|1470,1180|2|metade ajuda, metade persegue mascarados
Prefeitura|City Hall|castelo|parlamento|1870,690|5|a lei do registro será votada hoje
Parque Central|Central Park|floresta|parque|1540,630|2|encontros secretos entre patos e arbustos
Hospital Santa Clara|Santa Clara Hospital|vila|hospital|1230,780|1|um paciente cura os outros sem querer
Colégio Horizonte|Horizon School|vila|escola-moderna|1110,570|1|provas, bailes e poderes novos
Bairro das Padarias|Bakery Quarter|vila|vila|900,740|1|onde os heróis têm família
Universidade Aurora|Aurora University|cidade|livros|1330,380|2|bolsas generosas, patrocinador misterioso
Laboratório Prisma|Prisma Lab|ruina|domo|1680,300|7|a explosão que deu poderes começou aqui
Museu de História|History Museum|ruina|museu|2090,430|4|uma relícia pisca atrás do vidro
Estádio do Cometa|Comet Stadium|estrada|arena|2330,680|3|sessenta mil reféns em potencial
Teatro Abandonado|Abandoned Theatre|ruina|teatro|2280,980|4|quartel de uma equipe que se desfez
Cais Novo|New Quay|porto|guindaste|2380,1290|2|carga sem nota, vigias sem rosto
Mercado do Porto|Harbour Market|porto|mercado|2070,1560|1|peixe, fofoca e informantes
Vila Operária|Workers' Row|vila|predios|1790,1510|1|o vigilante daqui não aparece na tevê
Metrô Fantasma|Ghost Subway|caverna|metro|1430,1420|4|a linha 9 nunca foi inaugurada
Esgoto Velho|Old Sewer|caverna|caverna|1470,1700|5|algo criado em laboratório fez ninho
Ponte Dourada|Golden Bridge|ponte|ponte|1150,1330|2|o lugar preferido dos vilões para discursos
Zona Industrial|Industrial Zone|mina|fabrica|780,1370|4|robôs montados no turno da noite
Usina Voltare|Voltare Plant|mina|usina|540,1180|6|um apagão tem nome e uniforme
Ferro-Velho|Junkyard|ruina|sucata|820,1660|3|peças do último invasor gigante
Parque de Diversões|Amusement Park|deserto|roda-gigante|380,1690|5|fechado, mas a música toca
Cemitério da Colina|Hill Cemetery|cemiterio|cemiterio|380,960|3|o túmulo do herói está vazio
Penitenciária de Contenção|Containment Prison|castelo|prisao|470,380|9|celas sob medida para cada poder
Bunker do Governo|Government Bunker|caverna|bunker|800,260|8|a lista com todas as identidades
Ilha do Doutor|The Doctor's Island|ilha|castelo-negro|2800,1230,agua|12|vulcão falso, plano verdadeiro
Farol da Guarda|Watch Lighthouse|torre|farol|2380,240|6|base secreta com café ruim
""")

TEMAS["terra-devastada"] = dict(nome="O Ermo", en="The Waste", semente=111, terra="tudo", deserto_geral=.36, no_deserto=.03, campo=.03, forma="mista", sem_neve=1, alt=58, lagos=[(2470, 1500, 260, 170), (520, 420, 130, 80)],
    rios=[([(1650, -10), (1580, 240), (1700, 470), (1640, 720), (1790, 930), (2010, 1080), (2180, 1300), (2330, 1460)], 1.2)], pal=dict(chao=(160, 142, 108), chao2=(178, 156, 114), chao3=(134, 122, 94), deserto=(190, 158, 112), mata=(110, 104, 74), pantano=(116, 128, 70), rio=(136, 146, 96), mar1=(142, 156, 98), mar2=(84, 104, 66), rocha=(142, 118, 98), estrada=(118, 112, 108), estrada2=(60, 54, 50), trilha=(84, 56, 40), tinta=(48, 38, 32)),
    arv={"mata": ["seca", "seca", "escura"], "campo": ["seca", "seca", "claro"], "deserto": ["seca"], "brejo": ["seca", "brejo"]}, mata=[(480, 700, 220, 140, 1.2)], tinge=[(1160, 380, 260, (124, 138, 74), 1.1), (2700, 480, 260, (112, 92, 80), 1.2)],
    serras=[([(860, 160), (980, 300), (900, 480)], 44, 66), ([(1950, 250), (2200, 330), (2360, 240)], 44, 66), ([(260, 1400), (420, 1560), (330, 1760)], 44, 64), ([(1450, 1690), (1700, 1760), (1950, 1720)], 40, 60)], rosa=(2800, 1800), espuma=.5, papel=dict(quente=(1, .96, .88), escuro=.62), como=dict(estrada="pela velha rodovia", trilha="pelo ermo", barco="de balsa"),
    lugares="""
Posto Esperança|Hope Station|vila|posto|1320,1020|1|gasolina racionada, sopa quente e um muro de pneus
Vila Latão|Tin Town|vila|sucata|1120,1210|1|casas de lata e a melhor mecânica do ermo
Entroncamento 40|Junction 40|estrada|placa|1520,1160|1|quatro estradas, quatro donos
Feira da Troca|Barter Fair|cidade|mercado|1720,1310|2|troca-se tudo, menos conselho
Poço do Velho|Old Man's Well|vila|poco|1010,980|1|a única água limpa em três dias de estrada
Fazenda Teimosa|Stubborn Farm|vila|fazenda|1330,1380|1|milho amarelo num mundo cinza
Abrigo 12|Shelter 12|caverna|bunker|1130,760|4|lacrado há gerações; alguém bateu por dentro
Abrigo Aberto|Open Shelter|caverna|bunker|2070,640|6|a porta foi arrancada, e não por fora
Cidade Partida|Broken City|ruina|predios-ruina|1500,620|5|arranha-céus tombados e moradores calados
Hospital Zero|Hospital Zero|ruina|hospital|1330,480|7|remédio vale ouro, e o plantão nunca acabou
Cratera Verde|Green Crater|deserto|cratera|1160,300|9|brilha à noite e canta no contador
Seita do Motor|Engine Cult|templo|usina|1830,740|6|rezam para uma turbina que ainda gira
Ponte Caída|Fallen Bridge|ponte|ponte-caida|1790,960|3|dá para passar, um de cada vez
Fortaleza do Comboio|Convoy Fortress|castelo|comboio|2180,900|8|o senhor da guerra vive sobre rodas
Mina de Cobre|Copper Mine|mina|mina|2270,360|5|escravos do pó e um túnel proibido
Torre de Rádio|Radio Tower|torre|antena|1880,430|4|a mesma mensagem há sessenta anos
Base Silenciosa|Silent Base|castelo|missil|2690,470|12|a máquina que guarda os mísseis acordou
Cemitério de Aviões|Plane Graveyard|cemiterio|aviao|2560,800|5|dormitórios de saqueadores nas fuselagens
Lago Ácido|Acid Lake|porto|porto|2200,1500|3|pescadores com máscara e botes de vinil
Barragem Rachada|Cracked Dam|ponte|barragem|2100,1150|6|se cair, some metade do ermo
Ilha dos Mutantes|Mutant Island|ilha|tribo|2480,1500|7|não atacam primeiro
Pântano Fervente|Boiling Marsh|pantano|pantano|2620,1130|8|vapor verde e coisas que coaxam alto
Mar de Dunas|Sea of Dunes|deserto|dunas|720,1560|6|a areia cobre e descobre uma cidade
Oásis de Sucata|Scrap Oasis|vila|oasis|990,1580|2|sombra, água e um preço alto
Arena da Poeira|Dust Arena|estrada|arena|1260,1690|5|corridas, apostas e ferro retorcido
Trem Parado|Stalled Train|ruina|estacao|760,1180|3|quarenta vagões, um lacrado
Mata Cinzenta|Grey Wood|floresta|bosque|480,730|5|árvores mortas que dão fruta
Laboratório do Velho Mundo|Old World Lab|ruina|domo|540,1000|10|o cientista ainda trabalha, ou o que sobrou dele
Garganta dos Saqueadores|Raider Gulch|montanha|mesa|420,1400|6|pedágio cobrado em botas
Colinas de Vidro|Glass Hills|montanha|morro|1720,1620|8|a areia virou espelho no dia da guerra
Vila do Norte|Northtown|vila|acampamento|700,360|3|frio, orgulho e rifles limpos
""")

TEMAS["olimpo"] = dict(nome="Hélade dos Deuses", en="Hellas of the Gods", semente=121, borrao=30, costa1=.12, terra=[[(-200, -200), (1500, -200), (1560, 160), (1400, 330), (1480, 560), (1300, 700), (1360, 900), (1150, 960), (980, 860), (720, 930), (560, 820), (360, 900), (-200, 760)], [(420, 1090), (800, 1060), (1110, 1130), (1180, 1340), (1040, 1520), (960, 1720), (800, 1560), (690, 1750), (560, 1550), (420, 1400)], [(2560, -200), (3200, -200), (3200, 1500), (2820, 1440), (2700, 1200), (2800, 960), (2620, 780), (2720, 520), (2520, 300)], [(1650, 1690), (2050, 1640), (2430, 1680), (2560, 1760), (2300, 1840), (1900, 1850), (1660, 1800)]],
    ilhas=[(1790, 480, 70), (2130, 300, 80), (1700, 900, 75), (2050, 760, 70), (2380, 960, 75), (1550, 1210, 80), (1950, 1200, 75), (2340, 1330, 80), (210, 1180, 75), (1350, 1560, 60), (240, 1620, 80), (2750, 1660, 60)], lagos=[(560, 560, 110, 60)],
    pal=dict(chao=(184, 180, 118), chao2=(206, 190, 130), chao3=(150, 160, 96), mata=(108, 128, 74), praia=(240, 226, 180), mar1=(108, 188, 206), mar2=(24, 92, 142), rocha=(170, 160, 146)), alt=54, neve_no_alto=52, campo=.03,
    arv={"mata": ["oliva", "cipreste", "oliva"], "campo": ["oliva", "cipreste"], "brejo": ["brejo", "seca"]}, serras=[([(700, 240), (920, 300), (1080, 230)], 44, 84), ([(180, 420), (320, 560)], 34, 52), ([(640, 1230), (800, 1290)], 28, 46), ([(2850, 300), (2900, 640)], 34, 54)], mata=[(1130, 520, 130, 90, 1.1)], rosa=(1450, 1870, 56), barcos=[(1950, 560, 14), (1330, 1050, 13), (2230, 1100, 14)],
    como=dict(barco="de trirreme"), rotas=dict(alcance=1100, folga=1.5),
    lugares="""
Atenas|Athens|cidade|cidade-grega|1220,780|1|filósofos, azeite e a coruja da deusa
Porto do Pireu|Piraeus Harbour|porto|porto|1290,920|1|navios para qualquer profecia
Aldeia das Oliveiras|Olive Village|vila|vila-grega|900,760|1|a colheita sumiu numa só noite
Delfos|Delphi|templo|templo|700,700|3|o oráculo responde, mas nunca o que se pergunta
Tebas|Thebes|cidade|cidade-grega|960,560|3|uma esfinge cobra pedágio em enigmas
Monte Olimpo|Mount Olympus|montanha|montanha|880,240|14|os deuses olham, e às vezes descem
Bosque de Ártemis|Artemis' Grove|floresta|bosque|1130,500|4|caçar aqui ofende alguém importante
Passo das Termópilas|Hot Gates|estrada|pedras|1290,400|5|trezentos fantasmas ainda guardam o caminho
Trácia|Thrace|vila|vila-grega|1360,190|2|cavalos bravos, vinho forte
Lago dos Mortos|Lake of the Dead|pantano|pantano|410,570|7|uma das bocas do mundo de baixo
Portões do Hades|Gates of Hades|caverna|caverna|260,680|13|o cão tem três cabeças e pouca paciência
Montanha do Titã|Titan's Mountain|montanha|montanha|280,450|11|correntes velhas, voz mansa
Corinto|Corinth|cidade|cidade-grega|880,1130|2|dois mares, dez impostos
Esparta|Sparta|cidade|cidade-grega|760,1430|3|aqui se fala pouco e se treina muito
Micenas|Mycenae|castelo|castelo|1040,1290|5|um rei com maldição de família
Olímpia|Olympia|estrada|arena|540,1290|2|corridas, lutas e juramentos a Zeus
Covil da Hidra|Hydra's Lair|pantano|pantano|980,1480|8|corte uma cabeça e conte duas
Cabo do Fim|Cape End|templo|ruina|690,1640|6|o templo afunda um dedo por ano
Ilha do Ciclope|Cyclops Island|ilha|caverna|210,1180|7|ovelhas gordas, pastor de um olho só
Ilha dos Lotófagos|Lotus Island|ilha|oasis|240,1620|4|ninguém quer ir embora
Lemnos|Lemnos|ilha|vulcao|1790,480|6|a forja de Hefesto solta faíscas
Ilha das Amazonas|Amazon Island|ilha|forte|2130,300|6|visitantes lutam ou servem
Delos|Delos|ilha|templo|1700,900|3|ninguém pode nascer nem morrer aqui
Lesbos|Lesbos|ilha|vila-grega|2050,760|2|poetas, música e um coração partido
Ilha da Górgona|Gorgon's Isle|ilha|estatua|2380,960|10|estátuas perfeitas demais
Rochedo das Harpias|Harpy Rock|ilha|torre-caida|1550,1210|5|roubam a comida e as cartas
Naxos|Naxos|ilha|vila-grega|1950,1200|1|festa de Dioniso, dia sim, dia também
Ilha de Circe|Circe's Island|ilha|mansao|2340,1330|8|porcos com olhar muito humano
Cila e Caríbdis|Scylla and Charybdis|ilha|redemoinho|1320,1330,agua|9|escolha o monstro da esquerda ou o da direita
Cnossos|Knossos|cidade|cidade-grega|1850,1740|3|palácio de touros e segredos
Labirinto|Labyrinth|ruina|labirinto-pedra|2160,1750|9|o fio acaba antes do centro
Porto de Creta|Crete Harbour|porto|porto|2440,1750|2|asas de cera à venda, sem garantia
Troia|Troy|castelo|castelo|2720,700|6|dez anos de cerco e um presente estranho
Aldeia do Escamandro|Scamander Village|vila|vila-grega|2850,890|2|o rio traz elmos e recados
Bosque do Velocino|Fleece Grove|floresta|arvore-gigante|2700,330|9|o dragão que guarda nunca dorme
Deserto da Esfinge|Sphinx Desert|deserto|piramide|2870,1220|8|perguntas sob a areia
""")

TEMAS["saga-viking"] = dict(nome="Fiordes de Midgard", en="Fjords of Midgard", semente=131, borrao=26, costa1=.13, terra=[[(1000, -200), (3200, -200), (3200, 1000), (2900, 1060), (2700, 940), (2560, 1080), (2350, 1010), (2300, 760), (2200, 1010), (2060, 1150), (1900, 1090), (1880, 820), (1760, 1120), (1570, 1260), (1420, 1160), (1520, 900), (1300, 960), (1130, 840), (1340, 680), (1090, 640), (980, 480), (1220, 400), (980, 260)], [(1500, 1480), (1900, 1400), (2300, 1450), (2560, 1600), (2420, 1800), (1980, 1860), (1620, 1780), (1440, 1640)], [(180, 1180), (520, 1100), (760, 1240), (740, 1480), (460, 1590), (200, 1460)]],
    ilhas=[(560, 420, 105), (760, 830, 70), (1050, 1460, 75), (2820, 1420, 95), (330, 780, 62), (980, 1810, 60)], pal=dict(chao=(150, 158, 116), chao2=(170, 168, 128), chao3=(120, 138, 100), mata=(78, 100, 76), praia=(196, 190, 166), mar1=(124, 160, 172), mar2=(34, 62, 90), rocha=(126, 130, 138)), neve=640, alt=66, campo=.03, gelo=[(560, 420, 200, 170, 1.4)],
    arv={"mata": ["pinho", "pinho-escuro", "pinho"], "campo": ["pinho", "pinho-escuro"]}, mata=[(1900, 700, 150, 100, 1.2), (2560, 700, 200, 120, 1.2), (480, 1330, 150, 100, 1.1)], serras=[([(1400, 200), (1700, 330), (2000, 260)], 50, 84), ([(2000, 520), (2150, 640), (2080, 860)], 34, 62), ([(2400, 260), (2700, 340), (2940, 260)], 50, 84), ([(1640, 640), (1700, 860)], 28, 56), ([(1900, 1590), (2100, 1650)], 28, 46)], rosa=(230, 1800), barcos=[(1230, 1330, 15), (900, 640, 14), (2650, 1300, 14)],
    como=dict(barco="de drakkar"), rotas=dict(alcance=1050, folga=1.5),
    lugares="""
Hrafnvik|Hrafnvik|porto|aldeia-viking|1640,1150|1|aldeia dos corvos, onde toda saga começa
Salão do Jarl|Jarl's Hall|castelo|salao|1460,1040|2|hidromel, juramentos e uma cadeira vazia
Vila do Fiorde|Fjordstead|vila|aldeia-viking|2000,1010|1|os barcos voltaram sem remadores
Skogby|Skogby|vila|aldeia-viking|2440,900|1|lenhadores que não entram na mata depois do sol
Porto dos Drakkars|Longship Harbour|porto|drakkar|2660,1000|2|trinta proas de dragão à espera do verão
Mata dos Trolls|Troll Wood|floresta|bosque|2590,700|4|pedras que ontem não estavam ali
Bosque das Nornas|Norns' Grove|floresta|freixo|1900,680|6|três irmãs, um fio e uma tesoura
Ponte de Pedra|Stone Bridge|ponte|ponte|2310,560|3|alguém mora embaixo e cobra em cabras
Túmulo do Rei Bjorn|King Bjorn's Barrow|cemiterio|cemiterio|2850,820|5|o rei não gosta de visita
Pedras Rúnicas|Rune Stones|ruina|runas|1180,540|4|as letras brilham antes das batalhas
Minas de Ferro|Iron Mines|mina|mina|1760,430|5|os anões trancaram por dentro
Casa da Vidente|Seer's House|vila|cabana|1240,780|2|ela já sabe por que vieram
Lago Congelado|Frozen Lake|pantano|lago|2230,360|6|rostos sob o gelo, todos olhando para cima
Passo do Vento Uivante|Howling Pass|montanha|montanha|1450,330|7|o vento chama pelo nome do pai
Fortaleza dos Gigantes|Giants' Keep|castelo|castelo-negro|2640,220|11|degraus da altura de um homem
Caverna do Lobo|Wolf's Cave|caverna|caverna-gelo|2900,480|13|a corrente range a cada inverno
Fim do Gelo|Ice's End|deserto|vagas|1960,170|12|onde o mundo acaba, ou finge acabar
Raiz do Freixo|Root of the Ash|templo|freixo|1180,260|10|uma raiz da árvore do mundo
Ilha de Gelo|Ice Island|ilha|caverna-gelo|560,420|9|um navio inteiro dentro do gelo
Rochedo das Focas|Seal Rock|ilha|pedras|330,780|3|uma das focas tira a pele à noite
Ilha do Exilado|Exile's Island|ilha|cabana|760,830|4|o homem mais honrado foi banido
Terra Verde|Greenland|vila|aldeia-viking|330,1350|3|colonos teimosos e pasto curto
Mata do Oeste|Western Wood|floresta|bosque|500,1330|5|um povo que ninguém conhece deixa sinais
Praia da Descoberta|Discovery Beach|porto|porto|640,1470|3|uvas, neblina e flechas
Ilha do Ferreiro|Smith's Island|ilha|vulcao|1050,1460|6|martelo dia e noite, ninguém à vista
Mosteiro Saqueado|Raided Monastery|templo|igreja|1700,1720|3|o sino toca sem corda
Vila dos Saxões|Saxon Village|vila|vila|1620,1560|2|trégua frágil, cerveja boa
Forte da Paliçada|Palisade Fort|castelo|forte|1960,1490|5|o jarl traidor guarda ouro inglês
Campo do Holmgang|Holmgang Field|estrada|arena|2220,1530|3|duelos com regras e plateia
Pântano dos Draugr|Draugr Marsh|pantano|pantano|2010,1760|7|os mortos usam os próprios elmos
Mercado de Hedeby|Hedeby Market|cidade|mercado|2400,1650|2|prata, âmbar e línguas de todo lado
Ilha dos Berserkers|Berserker Isle|ilha|forte|2820,1420|8|treinam mordendo os escudos
Cauda da Serpente|Serpent's Coil|ilha|redemoinho|1230,1640,agua|13|a água sobe e desce como um peito
Ilha dos Mortos|Isle of the Dead|ilha|caveira|980,1810|9|os barcos em chamas chegam até aqui
""")

TEMAS["samurais"] = dict(nome="Ilhas de Hinomori", en="Hinomori Islands", semente=141, borrao=28, costa1=.12, terra=[[(2100, 80), (2560, 40), (2760, 240), (2600, 480), (2260, 500), (2080, 300)], [(1960, 600), (2300, 560), (2440, 740), (2360, 980), (2160, 1130), (1900, 1230), (1600, 1290), (1300, 1370), (980, 1420), (760, 1350), (900, 1180), (1200, 1120), (1480, 1000), (1740, 900), (1880, 760)], [(280, 1300), (560, 1260), (700, 1450), (640, 1720), (400, 1800), (230, 1580)], [(960, 1560), (1260, 1530), (1440, 1640), (1260, 1780), (980, 1740)]],
    ilhas=[(1400, 640, 80), (2720, 760, 60), (2640, 1300, 85), (1750, 1560, 66), (2150, 1550, 74), (780, 900, 75), (380, 700, 70)], pal=dict(chao=(160, 170, 116), chao2=(184, 180, 126), chao3=(126, 150, 96), mata=(86, 118, 78), praia=(226, 214, 172), mar1=(134, 184, 184), mar2=(50, 98, 124), rocha=(136, 134, 142)), alt=64, neve=130, campo=.03,
    arv={"mata": ["pinho", "folha", "rubra"], "campo": ["pinho", "cereja", "claro"]}, bosques=[(1000, 1300, 130, "cereja"), (1130, 1660, 130, "bambu"), (2330, 780, 110, "cereja")], mata=[(1000, 1300, 110, 60, 1.1), (1130, 1660, 120, 70, 1.2), (470, 1480, 110, 90, 1.1)], serras=[([(1700, 1000), (1900, 960), (2060, 860)], 32, 64), ([(2280, 180), (2480, 260)], 34, 60), ([(1250, 1230), (1450, 1180)], 24, 48)], rosa=(210, 300), barcos=[(1150, 900, 13), (2480, 1160, 14), (1850, 1440, 13)],
    como=dict(barco="de barco a vela"), rotas=dict(alcance=1000, folga=1.5),
    lugares="""
Aldeia de Komehara|Komehara Village|vila|vila-jp|1680,1180|1|arrozais, sinos de vento e bandidos no caminho
Kiyomachi|Kiyomachi|cidade|cidade-jp|1480,1110|2|a cidade do imperador sem poder
Castelo do Xogum|Shogun's Castle|castelo|castelo-jp|2130,960|8|assoalho que canta quando pisam nele
Porto de Shiomi|Shiomi Harbour|porto|porto|2230,1060|1|peixe, seda e navios de fora
Estrada dos Cinquenta Pousos|Road of Fifty Inns|estrada|poste|1870,1120|1|estalagens, ronins e fofoca
Casa de Chá da Lua|Moon Tea House|vila|vila-jp|2110,740|1|cerimônias, espiões e silêncio
Monte Hinomori|Mount Hinomori|montanha|vulcao|1920,960|10|a montanha sagrada solta fumaça
Santuário da Raposa|Fox Shrine|templo|torii|1700,1010|4|mil portais vermelhos e uma cauda a mais
Templo do Sino Mudo|Silent Bell Temple|templo|pagode|1290,1230|3|os monges fizeram voto de não contar
Bosque das Cerejeiras|Cherry Grove|floresta|bosque|1010,1290|3|as flores não caem desde o crime
Castelo Kurogane|Kurogane Castle|castelo|castelo-negro|820,1320|6|um daimyo que compra canhões
Campo das Mil Lanças|Field of a Thousand Spears|deserto|cemiterio|1150,1350|5|a armadura vazia ainda anda
Vila dos Ferreiros|Swordsmiths' Village|vila|vila-jp|2280,650|2|uma lâmina que pede sangue
Desfiladeiro dos Tengu|Tengu Gorge|montanha|montanha|1945,770|7|mestres de espada com narizes compridos
Floresta de Bambu|Bamboo Forest|floresta|bosque|1130,1660|4|quem segue as luzes azuis se perde
Vila Oculta|Hidden Village|vila|vila-jp|1330,1640|3|não existe, segundo quem mora nela
Praia dos Contrabandistas|Smugglers' Beach|porto|porto|985,1690|3|lanternas piscam na lua nova
Hakugen|Hakugen|vila|vila-jp|2470,380|2|neve, ursos e um povo antigo
Passo da Mulher de Neve|Snow Woman's Pass|montanha|montanha|2380,200|7|não aceite abrigo de quem não deixa pegada
Mosteiro do Norte|Northern Monastery|templo|pagode|2230,360|5|ensinam um golpe só, por dez anos
Minas de Prata|Silver Mines|mina|mina|2620,240|6|condenados e um oni no fundo
Porto de Kaigan|Kaigan Port|porto|porto|620,1440|1|mercadores estrangeiros e relógios
Castelo do Sul|Southern Castle|castelo|castelo-jp|430,1390|4|o clã que escolhe lado por último
Mata dos Espíritos|Spirit Wood|floresta|bosque|470,1560|5|árvores com cordas e donos
Fontes Termais|Hot Springs|vila|lago|520,1690|1|trégua sagrada: nada de armas na água
Caverna do Oni|Oni's Cave|caverna|caverna|330,1580|9|tambor, fumaça e cheiro de saquê
Pântano dos Kappa|Kappa Marsh|pantano|pantano|2300,850|4|cumprimente com uma reverência bem baixa
Ilha dos Corvos|Crow Island|ilha|torre-negra|1400,640|8|escola de assassinos sem bandeira
Ilha do Tesouro Naval|Naval Treasure Island|ilha|naufragio|2720,760|5|uma frota afundada pelo vento divino
Ilha dos Demônios|Demon Island|ilha|castelo-negro|2640,1300|12|o portão tem dentes
Torii do Mar|Sea Torii|ilha|torii|1960,1390,agua|3|na maré alta, passam barcos sem tripulação
Ilha da Tartaruga|Turtle Island|ilha|pagode|1750,1560|2|ela mudou de lugar no último terremoto
Ilha do Exílio|Exile Island|ilha|cabana|2150,1550|4|um poeta que era general
Ilha dos Yurei|Yurei Island|ilha|fantasma|780,900|8|uma vila que janta toda noite, há cem anos
Palácio do Dragão|Dragon Palace|ilha|vagas|1120,1000,agua|11|um dia lá embaixo, um século aqui
Rochedo da Tempestade|Storm Rock|ilha|torii|380,700|10|o trovão tem tambores e dono
""")

TEMAS["lendas-brasil"] = dict(nome="Terra das Encantarias", en="Land of Enchantments", semente=151, borrao=40, terra=[[(-200, -200), (2160, -200), (2300, 60), (2230, 260), (2480, 380), (2700, 600), (2760, 860), (2600, 1080), (2520, 1320), (2280, 1480), (2150, 1700), (1900, 1800), (1760, 2200), (-200, 2200)]],
    ilhas=[(2640, 220, 90), (2830, 1240, 70), (2480, 1700, 80)], rios=[([(-20, 640), (260, 560), (520, 640), (800, 540), (1100, 600), (1400, 480), (1700, 420), (2000, 330), (2330, 210), (2420, 180)], 2.3), ([(620, 1180), (760, 960), (700, 760), (800, 560)], 1.1), ([(1500, 1000), (1420, 780), (1480, 620), (1420, 490)], 1.1), ([(1300, 1560), (1600, 1460), (1800, 1240), (2100, 1130), (2380, 1130), (2700, 1100)], 1.4)],
    pal=dict(chao=(158, 176, 98), chao2=(190, 180, 110), chao3=(120, 156, 78), mata=(52, 106, 56), praia=(240, 224, 170), mar1=(108, 192, 188), mar2=(24, 96, 134), rio=(122, 150, 124), rocha=(142, 128, 112), deserto=(222, 186, 122), pantano=(96, 124, 82)), sem_neve=1, alt=48, campo=.022, forma="mista",
    arv={"mata": ["selva", "selva", "folha", "palmeira"], "campo": ["claro", "palmeira", "folha"], "deserto": ["cacto", "seca"], "brejo": ["palmeira", "brejo"]}, no_deserto=.05, mata=[(420, 380, 520, 260, 1.7), (1050, 300, 420, 200, 1.5), (420, 860, 380, 200, 1.4), (1000, 780, 240, 130, 1.2), (2250, 1330, 170, 130, 1.1)], deserto=[(2080, 780, 300, 180, 1.4)], serras=[([(1500, 1160), (1700, 1080), (1880, 1150)], 34, 52), ([(1380, 1700), (1560, 1650)], 30, 48)], rosa=(2790, 1820), barcos=[(2620, 480, 13), (2380, 1560, 13), (560, 640, 9)],
    como=dict(barco="de canoa"),
    lugares="""
Vila de Santa Luzia|Santa Luzia Village|vila|vila-br|1400,1290|1|procissão, bolo de milho e um segredo no altar
Arraial do Junho|June Fair Village|vila|circo|1680,1330|1|fogueira, sanfona e um dançarino de chapéu
Fazenda do Coronel|The Colonel's Farm|castelo|casarao|1230,1080|5|terra demais, vizinhos de menos
Porto das Canoas|Canoe Landing|porto|palafita|1230,650|1|a última venda antes da mata grande
Aldeia Jaci|Jaci Village|vila|oca|820,690|1|os mais velhos falam com o rio
Aldeia do Alto Rio|Upriver Village|vila|oca|330,700|2|sabem o nome verdadeiro do Curupira
Igarapé da Iara|Iara's Creek|pantano|cachoeira|580,500|6|o canto vem de dentro da água
Mata do Curupira|Curupira's Forest|floresta|bosque|420,360|5|as pegadas apontam para o lado errado
Castanheira-Mãe|Mother Tree|floresta|arvore-gigante|760,310|7|a árvore que segura o céu
Clareira do Mapinguari|Mapinguari's Clearing|floresta|caveira|180,210|11|cheiro ruim, um olho e uma boca na barriga
Garimpo Maldito|Cursed Gold Dig|mina|mina|1010,430|5|ouro que volta sozinho para a terra
Cidade Encantada|Enchanted City|ruina|piramide|1180,230|10|aparece para quem se perde de verdade
Queimada|The Burning|deserto|cratera|1050,820|4|o Boitatá ronda as cinzas
Encontro das Águas|Meeting of the Waters|porto|palafita|1560,560|2|duas cores de rio, dois donos
Festa do Boto|Boto's Feast|vila|palafita|1860,480|1|ninguém tira o chapéu do moço bonito
Cidade da Baía|Bay City|cidade|cidade|2220,360|2|ladeiras, sinos e tambor até de manhã
Ilha dos Búfalos|Buffalo Island|ilha|fazenda|2640,220|3|barro, chifre e assombração
Farol do Naufrágio|Shipwreck Light|torre|farol|2590,560|4|a luz chama canoas que não voltaram
Sertão da Pedra|Stone Backlands|deserto|dunas|2080,720|4|sol, cruz de beira de estrada e promessa
Vila do Açude|Dam Village|vila|vila-br|1840,840|1|a água sumiu, o santo também
Pedra do Reino|Kingdom Rock|montanha|mesa|2330,840|9|um rei encantado dorme lá dentro
Bando do Sertão|Backlands Gang|estrada|acampamento|2280,640|5|chapéu de couro, rifle e código de honra
Engenho Velho|Old Mill|ruina|moinho|2480,960|5|a moenda gira nas noites sem vento
Porto das Jangadas|Raft Harbour|porto|porto|2620,930|1|pescadores que leem as nuvens
Encruzilhada das Sete Velas|Seven Candles Crossroads|estrada|placa|1550,1180|6|um feiticeiro atende na sexta-feira
Gruta da Cuca|Cuca's Cave|caverna|caverna|1760,1080|9|ela dorme uma noite a cada sete anos
Cemitério dos Anjinhos|Little Angels' Graveyard|cemiterio|cemiterio|1900,1310|4|almas guardam um pote de moedas
Quilombo da Serra|Highland Quilombo|vila|vila-br|2070,1230|2|tambor que avisa, gente que resiste
Mata do Saci|Saci's Wood|floresta|bosque|2260,1320|3|redemoinhos, assobios e nós nos cavalos
Pantanal Grande|Great Wetland|pantano|pantano|780,1290|5|jacarés demais, e um deles fala
Estrada da Boiada|Cattle Road|estrada|placa|1090,1390|2|a Mula-sem-cabeça passa na quinta
Vila do Lobisomem|Werewolf Village|vila|vila-br|1010,1620|3|sétimo filho, portas trancadas
Missão em Ruínas|Ruined Mission|ruina|igreja|620,1620|6|sinos enterrados que ainda tocam
Serra do Caçador|Hunter's Range|montanha|morro|1470,1660|7|o caçador que a mata não perdoou
Manguezal|Mangrove|pantano|pantano|2060,1540|4|lama, caranguejo e uma velha de cachimbo
Ilha do Tesouro|Treasure Island|ilha|caveira|2480,1700|8|o ouro só sai com a alma do dono
Pedra da Sereia|Mermaid's Rock|ilha|vagas|2830,1240|7|oferendas no mar, resposta na maré
""")

TEMAS["ultimos-de-pe"] = dict(nome="Vale do Silêncio", en="Silent Valley", semente=161, terra="tudo", lagos=[(2350, 480, 270, 160)], rios=[([(2130, 560), (1980, 760), (1790, 880), (1700, 1120), (1500, 1300), (1420, 1560), (1240, 1760), (1200, 2010)], 1.5)], pal=dict(chao=(152, 158, 116), chao2=(172, 164, 120), chao3=(124, 136, 96), mata=(82, 100, 70), pantano=(98, 108, 78), rocha=(134, 132, 128), estrada=(112, 112, 116), estrada2=(52, 52, 56), trilha=(92, 70, 52)), alt=54, neve=110, campo=.022,
    arv={"mata": ["folha", "pinho", "rubra", "seca"], "campo": ["claro", "seca", "pinho"]}, mata=[(430, 520, 320, 200, 1.4), (2600, 1100, 260, 200, 1.3), (760, 1640, 240, 140, 1.2)], serras=[([(100, 240), (420, 170), (760, 200)], 44, 62), ([(2620, 140), (2900, 240)], 34, 54), ([(2500, 1650), (2800, 1580)], 34, 52)], trilhos=[[(-10, 1110), (380, 1090), (820, 1130), (1240, 1080), (1560, 990), (1900, 1010), (2400, 860), (3010, 820)]], nevoa=(196, 200, 196, .32), papel=dict(escuro=.62, quente=(.99, .98, .93)), rosa=(200, 1800),
    como=dict(estrada="pela rodovia cheia de carros", trilha="pelo mato, em silêncio", barco="de bote"),
    lugares="""
Fazenda Boa Vista|Goodview Farm|vila|fazenda|1010,860|1|cercas dobradas, sopa rala e uma criança que não fala
Vila Cercada|Walled Village|vila|vila|780,980|1|ônibus tombados fazem o muro
Escola Municipal|Town School|vila|escola-moderna|1210,970|1|abrigo de quarenta pessoas e três professores
Posto Trevo|Clover Station|estrada|posto|1420,1090|1|ainda sai combustível, se alguém bombear
Mercado Saqueado|Looted Market|ruina|loja|1250,1190|2|as latas acabaram, os mortos não
Cidade de Campo Largo|Campo Largo Town|cidade|predios-ruina|1560,820|3|oito mil moradores, todos ainda lá
Hospital Regional|Regional Hospital|ruina|hospital|1720,670|7|remédio no terceiro andar, escada bloqueada
Delegacia|Police Station|castelo|delegacia|1400,680|3|armas trancadas e a chave num bolso que anda
Igreja da Matriz|Parish Church|templo|igreja|1220,680|3|o padre toca o sino de propósito
Ponte Engarrafada|Jammed Bridge|ponte|ponte|1740,1010|3|duzentos carros, alguns ocupados
Estação de Trem|Train Station|vila|estacao|1960,1040|2|um grupo espera um trem que prometeram
Prisão Estadual|State Prison|castelo|prisao|2270,890|6|muros ótimos, donos péssimos
Porto do Lago|Lake Dock|porto|porto|2195,625|2|vivem em barcos amarrados uns aos outros
Ilha do Clube|Club Island|ilha|mansao|2370,470|5|festa todo sábado, regras no resto da semana
Barragem|Dam|ponte|barragem|2060,360|5|luz elétrica, se alguém manter a turbina
Base Militar|Army Base|castelo|bunker|2620,330|9|a ordem era não deixar ninguém sair
Laboratório de Campo|Field Lab|ruina|domo|2790,620|11|as anotações param no paciente 41
Avião Caído|Crashed Plane|cemiterio|aviao|2520,760|4|a caixa-preta ainda pisca
Mata dos Caçadores|Hunters' Wood|floresta|bosque|2590,1080|4|armadilhas para bicho, e para gente
Santuário|Sanctuary|cidade|forte|2300,1280|4|todos são bem-vindos; ninguém sai
Fábrica de Conservas|Cannery|mina|fabrica|1980,1370,liso|5|comida para um inverno, dono armado
Shopping|Shopping Mall|ruina|predios|1720,1330|6|a horda foi trancada aqui dentro
Pântano da Represa|Reservoir Marsh|pantano|pantano|1500,1480|5|eles não boiam, andam no fundo
Vila dos Motoqueiros|Bikers' Camp|vila|acampamento|1810,1640|3|cobram pedágio e cumprem a palavra
Cemitério Municipal|Town Cemetery|cemiterio|cemiterio|1010,1290|3|o único lugar onde os mortos ficam quietos
Fazenda de Moinho|Windmill Farm|vila|moinho|690,1310|1|água limpa e um casal que não envelhece bem
Parque de Diversões|Amusement Park|deserto|roda-gigante|1050,1560,liso|5|a roda-gigante serve de vigia
Acampamento da Mata|Forest Camp|floresta|acampamento|740,1620|2|crianças sem adultos
Túnel da Serra|Mountain Tunnel|caverna|metro|390,1010|6|do outro lado, dizem, não aconteceu
Mata Fria|Cold Wood|floresta|bosque|460,540|4|silêncio demais, até para os pássaros
Cabana do Lago Seco|Dry Lake Cabin|vila|cabana|740,560|2|um diário aberto na página de ontem
Torre de Rádio|Radio Tower|torre|antena|460,260|7|uma voz repete coordenadas
Mina Fechada|Closed Mine|mina|mina|900,320|6|quem se escondeu lá mudou de costumes
Colina da Fogueira|Bonfire Hill|montanha|morro|2560,1560|8|sinal de fumaça que atrai todo mundo
""")

TEMAS["contos-sombrios"] = dict(nome="Reino do Era Uma Vez", en="Once Upon a Realm", semente=171, terra="tudo", lagos=[(2140, 1230, 230, 150)], rios=[[(1900, 1170), (1650, 1020), (1450, 1080), (1220, 960), (1000, 1080), (760, 1000), (480, 1120), (220, 1060), (-10, 1120)], [(2320, 1330), (2480, 1560), (2420, 1780), (2500, 2010)]],
    pal=dict(chao=(138, 146, 110), chao2=(158, 150, 116), chao3=(108, 126, 94), mata=(52, 72, 60), pantano=(82, 92, 74), rocha=(112, 110, 122), mar1=(96, 128, 136), mar2=(40, 62, 82), estrada=(212, 192, 152)), alt=66, neve=230, campo=.03, tinge=[(1200, 640, 520, (70, 78, 84), 1.0)],
    arv={"mata": ["escura", "pinho-escuro", "escura", "roxa"], "campo": ["escura", "folha", "escura", "pinho-escuro", "rubra"], "brejo": ["seca", "brejo"]}, mata=[(1150, 640, 560, 260, 1.8), (2600, 760, 260, 200, 1.3), (640, 1560, 260, 160, 1.2), (1700, 1660, 220, 130, 1.1)], serras=[([(60, 260), (420, 180), (900, 170), (1300, 150)], 50, 82), ([(2300, 260), (2600, 330), (2900, 240)], 50, 82), ([(250, 640), (330, 860)], 30, 54)], nevoa=(150, 158, 172, .42), papel=dict(escuro=.56, quente=(.97, .97, 1.0)), rosa=(2800, 1800),
    lugares="""
Vila do Moinho|Mill Village|vila|vila|1480,1230|1|o moleiro mentiu ao rei sobre a filha
Hamelin|Hamelin|cidade|cidade|1780,1350|2|sem ratos, e sem crianças
Casa da Avó|Grandmother's House|vila|cabana|1290,820|2|a voz dela está mais grossa
Vila do Lenhador|Woodcutter's Village|vila|vila|860,860|1|migalhas de pão no batente
Floresta Sem Volta|No-Return Forest|floresta|bosque|1050,620|5|as árvores trocam de lugar quando se pisca
Casa de Doce|Gingerbread House|ruina|doce|1330,560|7|o forno está sempre aceso
Torre Sem Porta|Doorless Tower|torre|torre-branca|760,560|5|uma trança de quinze metros
Casa dos Sete|House of the Seven|vila|cabana|640,360|2|sete camas, oito pratos
Mina dos Sete Irmãos|Seven Brothers' Mine|mina|mina|460,310|4|diamantes e uma canção triste
Castelo do Espelho|Mirror Castle|castelo|castelo-negro|1010,290|11|a rainha pergunta toda noite
Caixão de Vidro|Glass Coffin|cemiterio|cemiterio|860,400|6|ela respira, ou é o vidro que embaça
Poço dos Desejos|Wishing Well|estrada|poco|1570,860|3|três desejos, três preços
Castelo do Rei Sapo|Frog King's Castle|castelo|castelo-dourado|1960,1010|3|a bola de ouro caiu de novo
Lago dos Cisnes|Swan Lake|porto|porto|1880,1230|2|seis irmãos com penas nos ombros
Ilha da Rosa|Rose Island|ilha|castelo|2140,1220|8|uma rosa arrancada e um dono que ruge
Castelo dos Espinhos|Castle of Thorns|castelo|castelo-rubro|1650,520|9|cem anos de sono e muitos príncipes presos
Colina da Forca|Gallows Hill|estrada|forca|1310,1360|4|o enforcado dá bons conselhos
Encruzilhada do Diabo|Devil's Crossroads|estrada|placa|1550,1480|5|quem tem pressa assina
Casa do Barba Azul|Bluebeard's House|castelo|mansao-sombria|2370,1010|8|uma chave pequena que mancha
Vila da Cinza|Cinder Village|vila|vila|2060,1520|1|uma moça, duas irmãs e um sapato
Palácio do Baile|Ball Palace|cidade|escola|2300,1580|3|à meia-noite, os criados voltam a ser bichos
Montanha de Vidro|Glass Mountain|montanha|montanha|2560,420|12|ninguém sobe duas vezes
Mata do Lobo|Wolf's Wood|floresta|bosque|2560,790|6|ele prefere conversar antes
Caverna do Anão|The Imp's Cave|caverna|caverna|2790,1000|9|dança em volta do fogo e canta o próprio nome
Pântano da Mãe d'Água|Nixie's Marsh|pantano|pantano|2700,1290|5|ela troca riqueza por filhos
Cabana de Ossos|House of Bones|ruina|caveira|2170,530|10|a cerca tem crânios, e um lugar vago
Músicos da Estrada|Wayside Musicians|estrada|acampamento|1150,1160|1|um burro, um cão, um gato e um galo
Aldeia dos Tolos|Village of Fools|vila|vila|910,1270|1|plantaram sal e esperam a colheita
Mata dos Corvos|Raven Wood|floresta|bosque|640,1530|4|sete corvos que já foram meninos
Moinho Assombrado|Haunted Mill|ruina|moinho|380,1290|5|moem à noite, e não é trigo
Vila dos Alfaiates|Tailors' Village|vila|vila|1030,1590|1|sete de um golpe só, diz a faixa
Cemitério das Bruxas|Witches' Graveyard|cemiterio|cemiterio|1360,1720|7|enterradas de bruços, por garantia
Mata das Rosas|Rosewood|floresta|bosque|1710,1660|3|Branca de Neve tinha uma irmã? Pergunte ao urso
Torre do Relojoeiro|Clockmaker's Tower|torre|relogio|300,1620|6|cada relógio marca o fim de alguém
""")

TEMAS["tavola-redonda"] = dict(nome="Bretanha de Artur", en="Arthur's Britain", semente=181, borrao=30, costa1=.12, terra=[[(1450, 60), (1900, 40), (2050, 220), (1880, 420), (2060, 560), (2180, 820), (2360, 980), (2520, 1180), (2440, 1420), (2560, 1560), (2300, 1680), (1950, 1680), (1600, 1760), (1300, 1720), (1000, 1860), (820, 1820), (1050, 1640), (1330, 1540), (1080, 1460), (1000, 1260), (1230, 1190), (1340, 960), (1400, 780), (1260, 560), (1360, 300)], [(220, 700), (560, 600), (800, 760), (820, 1080), (600, 1290), (300, 1220), (160, 960)], [(2620, 1820), (2900, 1720), (3200, 1700), (3200, 2200), (2500, 2200)]],
    ilhas=[(1080, 420, 65), (1050, 960, 72), (560, 1640, 80), (2360, 480, 60)], lagos=[(1560, 1480, 110, 62), (1650, 660, 95, 50)], rios=[([(1750, 1160), (1900, 1300), (2140, 1360), (2330, 1330), (2600, 1310)], 1.4), [(1620, 1020), (1440, 1160), (1330, 1330), (1150, 1370)]], pal=dict(chao=(152, 172, 110), chao2=(178, 180, 120), chao3=(118, 150, 88), mata=(76, 112, 70), praia=(226, 214, 172), mar1=(126, 174, 178), mar2=(44, 90, 118), rocha=(136, 136, 136)), alt=54, neve=250, campo=.03,
    arv={"mata": ["folha", "folha", "pinho", "ouro"], "campo": ["claro", "folha"]}, mata=[(1780, 960, 170, 100, 1.2), (2050, 1530, 150, 80, 1.1), (460, 860, 140, 100, 1.1)], serras=[([(1600, 250), (1760, 330), (1660, 500)], 34, 60), ([(1180, 1300), (1260, 1400)], 26, 50), ([(1620, 780), (1700, 900)], 26, 48)], rosa=(260, 270), barcos=[(930, 1400, 14), (2620, 1000, 14), (2180, 1860, 14)], rotas=dict(alcance=1050, folga=1.5),
    lugares="""
Camelot|Camelot|cidade|castelo-dourado|1800,1440|2|a Távola tem uma cadeira que ninguém ousa ocupar
Vila de Camelot|Camelot Village|vila|vila|1725,1565|1|escudeiros, ferreiros e apostas de justa
Lago da Dama|Lady's Lake|pantano|lago|1500,1380|5|uma mão, uma espada e uma condição
Avalon|Avalon|ilha|arvore-gigante|1050,960|11|maçãs no inverno e feridas que não doem
Pedra da Espada|Sword Stone|ruina|espada|1930,1290|3|a fenda ficou, e brilha
Londinium|Londinium|cidade|cidade|2220,1410|2|muralha romana, mercado saxão
Torre de Merlim|Merlin's Tower|torre|torre-azul|1560,1220|6|o mago deixou recados para quem ainda não nasceu
Círculo de Pedras|Stone Circle|ruina|runas|1600,1640|5|foi trazido de longe, em uma noite
Abadia de Glastonbury|Glastonbury Abbey|templo|igreja|1420,1600|3|um cálice que ninguém pode descrever
Tintagel|Tintagel|castelo|castelo|1080,1680|4|onde tudo começou, com um engano
Vila dos Mineiros|Tinners' Village|vila|vila|1240,1640|1|estanho, capela e batidas na rocha
Mina de Estanho|Tin Mine|mina|mina|950,1790|4|os que batem lá embaixo não são gente
Caerleon|Caerleon|cidade|castelo|1370,1240,liso|2|a corte de inverno do rei
Dragão Vermelho|Red Dragon Hill|montanha|montanha|1180,1290|9|dois dragões lutam sob o castelo que cai
Floresta de Broceliande|Broceliande Forest|floresta|bosque|1780,950|6|o amor e o feitiço usam a mesma trilha
Capela Perigosa|Chapel Perilous|templo|igreja|1920,830|8|velas negras e uma vigília de cavaleiros mortos
Capela Verde|Green Chapel|cemiterio|cemiterio|1520,830|7|o gigante verde marcou a data
Castelo do Rei Pescador|Fisher King's Castle|castelo|castelo|2000,1070|8|faça a pergunta certa, ou a terra continua seca
Terra Devastada|Waste Land|deserto|cratera|2200,1090|7|nada cresce desde o golpe doloroso
Ponte da Espada|Sword Bridge|ponte|ponte-suspensa|1730,1180|5|estreita e afiada, só para quem ama
Vila do Vau|Ford Village|vila|vila|2050,1420|1|um cavaleiro desafia quem quer atravessar
Mata Real|Royal Wood|floresta|bosque|2060,1560|2|a caça do veado branco
Porto de Dover|Dover Port|porto|porto|2370,1620|1|navios, peregrinos e espiões
Costa dos Saxões|Saxon Shore|castelo|forte|2430,1240|6|estandartes do cavalo branco
Eburacum|Eburacum|cidade|cidade|1960,650|3|o norte obedece quando quer
Muralha do Imperador|Emperor's Wall|ruina|torre-caida|1700,560|5|o velho muro, com vigias mais velhos ainda
Vila das Charnecas|Moorland Village|vila|vila|1500,630|1|turfa, neblina e hospitalidade
Castelo de Orkney|Orkney Castle|castelo|castelo-negro|1790,190|10|os filhos do rei Lot guardam rancor
Lago do Monstro|Monster's Lake|pantano|lago|1500,400|7|um pescoço comprido na névoa
Ilha da Bruma|Isle of Mist|ilha|torre-negra|1080,420|12|a escola secreta de Morgana
Joyous Gard|Joyous Gard|castelo|castelo-dourado|1920,490|5|o castelo do melhor cavaleiro, e do pior segredo
Porto de Tara|Tara Harbour|porto|porto|750,870|2|reis demais para uma ilha só
Colina das Fadas|Fairy Hill|montanha|morro|520,780|8|uma dança lá dentro dura cem anos
Vila do Trevo|Clover Village|vila|vila|560,1060|1|harpas, cerveja preta e juramentos
Mosteiro da Ilha|Island Monastery|templo|igreja|330,990|3|copiam livros, escondem um
Ilha de Lyonesse|Lyonesse|ilha|ruina|560,1640|9|sinos sob o mar, o resto afundou
Bretanha Menor|Little Britain|porto|porto|2700,1840|3|Lancelote cresceu perto daqui, no fundo de um lago
Rochedo do Eremita|Hermit's Rock|ilha|cabana|2360,480|3|ele foi da Távola, antes da vergonha
""")

_s = lambda i, x1, y1, x2, y2, piso, que: (i, x1, y1, x2, y2, piso, que)
TEMAS["misterio-mansao"] = dict(nome="Solar dos Vasconcelos", en="Vasconcelos Manor", motor="casa", semente=191, dentro=1, terra="tudo", casa=(950, 560, 2050, 1320), lagos=[(560, 1560, 300, 190)], rios=[([(2560, -10), (2500, 300), (2620, 620), (2560, 980), (2640, 1330), (2540, 1640), (2600, 2010)], 1.9)],
    pal=dict(chao=(122, 142, 94), chao2=(138, 150, 102), chao3=(100, 124, 82), mata=(58, 82, 60), mar1=(96, 132, 140), mar2=(44, 74, 92), rio=(88, 122, 132), estrada=(206, 190, 158)), alt=0, campo=.02, arv={"mata": ["escura", "pinho-escuro", "folha"], "campo": ["folha", "cipreste", "escura"]}, mata=[(260, 500, 260, 300, 1.4), (2860, 700, 160, 420, 1.3), (330, 1000, 160, 120, 1.0), (1150, 1880, 420, 90, 1.1)], papel=dict(escuro=.55, quente=(.95, .97, 1.0)), nevoa=(110, 124, 146, .25), rosa=(2830, 1840),
    comodos=[_s("biblioteca", 950, 560, 1230, 800, "escuro", "livros"), _s("sala-de-musica", 1230, 560, 1480, 800, "madeira", "piano"), _s("jardim-de-inverno", 1480, 560, 1760, 800, "verde", "plantas"), _s("cozinha", 1760, 560, 2050, 800, "xadrez", "cozinha"), _s("escritorio-do-patriarca", 950, 800, 1190, 1040, "tapete", "escritorio"), _s("salao-de-baile", 1190, 800, 1480, 1040, "madeira", "baile"),
             _s("sala-de-bilhar", 1480, 800, 1760, 1040, "azul", "bilhar"), _s("adega", 1760, 800, 2050, 1040, "pedra", "adega"), _s("quartos-de-hospedes", 950, 1040, 1330, 1320, "madeira", "quartos"), _s("saguao", 1330, 1040, 1670, 1320, "xadrez", "hall"), _s("sala-de-jantar", 1670, 1040, 2050, 1320, "tapete", "jantar")],
    portas=[("biblioteca", "sala-de-musica", (1230, 690)), ("sala-de-musica", "jardim-de-inverno", (1480, 690)), ("jardim-de-inverno", "cozinha", (1760, 690)), ("biblioteca", "escritorio-do-patriarca", (1070, 800)), ("sala-de-musica", "salao-de-baile", (1340, 800)), ("cozinha", "adega", (1905, 800)), ("salao-de-baile", "sala-de-bilhar", (1480, 920)), ("escritorio-do-patriarca", "quartos-de-hospedes", (1070, 1040)), ("salao-de-baile", "saguao", (1405, 1040)), ("sala-de-bilhar", "saguao", (1600, 1040)),
            ("quartos-de-hospedes", "saguao", (1330, 1180)), ("saguao", "sala-de-jantar", (1670, 1180)), ("sala-de-bilhar", "sala-de-jantar", (1716, 1040)), ("saguao", "patio-de-entrada", (1500, 1320)), ("cozinha", "casa-dos-criados", (2050, 690)), ("jardim-de-inverno", "jardim-das-rosas", (1620, 560)), ("adega", "tunel-secreto", (2050, 920)), ("quartos-de-hospedes", "capela-da-familia", (950, 1200))],
    como=dict(estrada="por aqui perto", trilha="pelo terreno, na chuva", barco="de bote"),
    lugares="""
Saguão|Entrance Hall|vila|nada|1500,1180|1|escadaria dupla, relógio parado e todos os casacos molhados
Sala de Jantar|Dining Room|vila|nada|1860,1180|1|um lugar a mais na mesa
Biblioteca|Library|ruina|nada|1090,680|2|um livro fora do lugar, uma parede oca
Sala de Música|Music Room|vila|nada|1355,680|1|o piano toca uma nota errada, sempre a mesma
Jardim de Inverno|Winter Garden|floresta|nada|1620,680|2|orquídeas raras, e uma delas é veneno
Cozinha|Kitchen|vila|nada|1905,680|1|a cozinheira ouviu a discussão inteira
Escritório do Patriarca|Patriarch's Study|castelo|nada|1070,920|4|cofre atrás do retrato, testamento rasgado
Salão de Baile|Ballroom|castelo|nada|1335,920|3|cristais, máscaras e uma mancha sob o tapete
Sala de Bilhar|Billiard Room|vila|nada|1620,920|1|charutos, apostas e um álibi fraco
Adega|Wine Cellar|caverna|nada|1905,920|3|uma garrafa aberta há pouco tempo
Quartos de Hóspedes|Guest Rooms|vila|nada|1140,1180|1|todas as portas trancam por fora
Pátio de Entrada|Front Courtyard|estrada|estatua|1500,1480|1|marcas de pneu que só chegam
Casa dos Criados|Servants' House|vila|cabana|2240,690|1|eles veem tudo e contam pouco
Jardim das Rosas|Rose Garden|floresta|parque|1620,400|2|terra remexida debaixo das roseiras
Labirinto de Sebes|Hedge Maze|ruina|labirinto|1240,320|5|um grito veio do centro
Túnel Secreto|Secret Tunnel|caverna|caverna|2250,960|6|contrabando antigo, pegadas novas
Capela da Família|Family Chapel|templo|igreja|720,1130|3|a cripta tem um nome a mais
Cemitério dos Vasconcelos|Vasconcelos Graveyard|cemiterio|cemiterio|540,920|4|uma cova aberta, à espera
Casa de Barcos|Boathouse|porto|porto|812,1500|2|falta um remo
Ilhota do Lago|Lake Islet|ilha|ruina|560,1560|6|um pavilhão onde se encontravam em segredo
Estábulos|Stables|vila|fazenda|2210,1230|1|os cavalos estão nervosos desde ontem
Garagem|Garage|vila|loja|2030,1520|1|todos os pneus furados, menos um
Estufa Abandonada|Abandoned Greenhouse|ruina|estufa|870,380|4|vidros quebrados e um caderno de venenos
Torre do Relógio|Clock Tower|torre|relogio|600,560|5|parou na hora do crime
Ponte Caída|Fallen Bridge|ponte|ponte-caida|2560,1480|3|a tempestade levou, ou alguém ajudou
Vila do Vale|Valley Village|vila|vila|2830,1430|4|do outro lado do rio, sem telefone
Mirante|Lookout|montanha|pedras|1960,250|5|daqui se vê a janela do escritório
Moinho Velho|Old Mill|ruina|moinho|2330,330|7|alguém dormiu aqui na última semana
Pântano da Neblina|Foggy Bog|pantano|pantano|1330,1760|6|engole sapatos e provas
Casa do Caseiro|Groundskeeper's Cottage|vila|cabana|1820,1740|2|a espingarda ainda está morna
Mata Fechada|Thick Wood|floresta|bosque|280,480|6|uma lanterna acende e apaga
""")
