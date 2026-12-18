/**
 * Nomes da leva 25 em cada tema, em português e inglês: as raças Orc, Draconato, Gnomo e Infernal, as classes
 * Artífice e Monge, as 11 magias do Artífice e as 9 técnicas do Monge. nomes-temas.js e nomes-temas-en.js somam
 * estes aos de antes (mesmo contrato, mesma regra de propriedade intelectual: só nomes originais ou de domínio
 * público).
 *
 * Por tema:
 *   racas:   [nome, frase, nome em inglês, frase em inglês] para Orc, Draconato, Gnomo e Infernal, nesta ordem;
 *   classes: idem para Artífice e Monge;
 *   magias / tecnicas: os nomes no tema, separados por " ; ", na ordem do catálogo (MAGIAS_LEVA25, TECNICAS_LEVA25);
 *   magiasEn / tecnicasEn: idem em inglês.
 * No clássico, os nomes em português são os mecânicos (magias e técnicas: null) e o inglês é o mecânico em inglês.
 */
"use strict";

const RACAS_LEVA25 = ["Orc", "Draconato", "Gnomo", "Infernal"];
const CLASSES_LEVA25 = ["Artífice", "Monge"];
const MAGIAS_LEVA25 = ["Raio Faiscante", "Engrenagem Protetora", "Infundir Arma", "Granada Alquímica", "Reparo Arcano", "Rede de Aço",
  "Bomba de Fumaça", "Canhão Arcano", "Armadura Infundida", "Míssil Teleguiado", "Tempestade de Engrenagens"];
const TECNICAS_LEVA25 = ["Rajada de Golpes", "Passo do Vento", "Golpe Atordoante", "Defesa Paciente", "Chute Giratório", "Mão Aberta",
  "Integridade Corporal", "Palma do Dragão", "Palma Vibrante"];

const DADOS = {
  classico: {
    racas: [
      ["Orc", "Guerreiro das tribos das montanhas, forte e feroz (raça clássica)", "Orc", "Fierce, strong warrior of the mountain tribes (classic race)"],
      ["Draconato", "Descendente dos dragões, com escamas e sopro (raça clássica)", "Dragonkin", "Descendant of dragons, with scales and breath (classic race)"],
      ["Gnomo", "Pequeno inventor curioso, resistente à magia (raça clássica)", "Gnome", "Small, curious inventor who resists magic (classic race)"],
      ["Infernal", "Marcado por um pacto antigo, de chifres e sangue de fogo (raça clássica)", "Infernal", "Marked by an old pact, with horns and fiery blood (classic race)"],
    ],
    classes: [
      ["Artífice", "Inventor que põe magia nas engenhocas (conjura por Inteligência)", "Artificer", "Inventor who puts magic into gadgets (casts with Intelligence)"],
      ["Monge", "Lutador de mãos nuas, rápido e disciplinado (luta por Destreza)", "Monk", "Swift, disciplined bare-handed fighter (fights with Dexterity)"],
    ],
    magias: null, tecnicas: null,
    magiasEn: "Spark Bolt ; Protective Gear ; Infuse Weapon ; Alchemical Grenade ; Arcane Repair ; Steel Net ; Smoke Bomb ; Arcane Cannon ; Infused Armor ; Homing Missile ; Gear Storm",
    tecnicasEn: "Flurry of Blows ; Wind Stride ; Stunning Strike ; Patient Defense ; Spinning Kick ; Open Hand ; Body Integrity ; Dragon Palm ; Vibrating Palm",
  },

  "escola-magia": {
    racas: [
      ["Clã das Presas", "De uma família de guerreiros de presas, forte e direta", "Tusk Clan", "From a family of tusked warriors, strong and blunt"],
      ["Sangue de Dragão", "Descende dos dragões do castelo, com escamas e sopro", "Dragon Blood", "Descends from the castle's dragons, with scales and breath"],
      ["Inventor do Porão", "Pequeno inventor que vive nas oficinas do porão da escola", "Basement Tinkerer", "Small inventor who lives in the school's basement workshops"],
      ["Marca do Pacto", "De uma família marcada por um pacto antigo com o fogo", "Pact Mark", "From a family marked by an old pact with fire"],
    ],
    classes: [
      ["Artesão de Varinhas", "Fabricante de varinhas, poções e engenhocas", "Wandmaker", "Maker of wands, potions and gadgets"],
      ["Mestre do Corpo", "Aluno das artes do corpo e do sopro interior", "Body Master", "Student of the arts of body and inner breath"],
    ],
    magias: "Faísca de Varinha ; Broche Protetor ; Encantar Arma ; Frasco Explosivo ; Feitiço de Remendo ; Rede Enfeitiçada ; Névoa de Caldeirão ; Raio de Cajado ; Capa Encantada ; Coruja Explosiva ; Tempestade de Livros",
    magiasEn: "Wand Spark ; Protective Brooch ; Enchant Weapon ; Exploding Flask ; Mending Charm ; Bewitched Net ; Cauldron Mist ; Staff Beam ; Enchanted Cloak ; Exploding Owl ; Storm of Books",
    tecnicas: "Sequência de Treino ; Passo Leve ; Golpe no Ponto Vital ; Guarda Serena ; Chute em Espiral ; Palma Repulsora ; Respiração Curativa ; Palma Flamejante ; Toque Ressonante",
    tecnicasEn: "Training Combo ; Light Step ; Vital Point Strike ; Serene Guard ; Spiral Kick ; Repelling Palm ; Healing Breath ; Flaming Palm ; Resonant Touch",
  },

  "grande-jornada": {
    racas: [
      ["Bravo das Estepes", "Guerreiro das tribos das estepes, forte e feroz", "Steppe Brave", "Warrior of the steppe tribes, strong and fierce"],
      ["Herdeiro do Dragão", "De uma linhagem tocada pelo sangue dos dragões antigos", "Dragon Heir", "Of a lineage touched by the blood of ancient dragons"],
      ["Gente das Tocas", "Povo miúdo das tocas, inventivo e esperto", "Burrow Folk", "Tiny folk of the burrows, inventive and clever"],
      ["Marcado pela Sombra", "Carrega no sangue o fogo de uma sombra antiga", "Shadow-Marked", "Carries the fire of an ancient shadow in the blood"],
    ],
    classes: [
      ["Mestre Ferreiro", "Ferreiro de runas que dá vida ao metal", "Master Smith", "Rune smith who brings metal to life"],
      ["Monge da Montanha", "Asceta das montanhas que luta de mãos nuas", "Mountain Monk", "Mountain ascetic who fights bare-handed"],
    ],
    magias: "Faísca Rúnica ; Escudo de Runas ; Runa na Lâmina ; Frasco de Fogo ; Remendo Rúnico ; Rede de Correntes ; Fumaça do Cachimbo ; Raio da Forja ; Cota de Runas ; Dardo Buscador ; Turbilhão de Lâminas",
    magiasEn: "Rune Spark ; Rune Shield ; Rune on the Blade ; Fire Flask ; Rune Mending ; Chain Net ; Pipe Smoke ; Forge Beam ; Rune Mail ; Seeking Dart ; Whirl of Blades",
    tecnicas: "Fúria de Punhos ; Passo da Brisa ; Golpe no Nervo ; Postura da Pedra ; Giro da Montanha ; Palma da Avalanche ; Calma Interior ; Palma do Dragão Antigo ; Toque do Trovão",
    tecnicasEn: "Fist Fury ; Breeze Step ; Nerve Strike ; Stone Stance ; Mountain Spin ; Avalanche Palm ; Inner Calm ; Elder Dragon Palm ; Thunder Touch",
  },

  tronos: {
    racas: [
      ["Bárbaro das Estepes", "Guerreiro das tribos selvagens além do mar", "Steppe Barbarian", "Warrior of the wild tribes beyond the sea"],
      ["Sangue do Dragão", "Descendente da antiga casa dos senhores de dragões", "Blood of the Dragon", "Descendant of the old house of dragon lords"],
      ["Relojoeiro da Corte", "Pequeno artesão das torres de relógio da capital", "Court Clockmaker", "Small artisan of the capital's clock towers"],
      ["Filho do Fogo Rubro", "Nascido sob o fogo de um culto antigo", "Child of Red Fire", "Born under the fire of an ancient cult"],
    ],
    classes: [
      ["Engenheiro de Cerco", "Construtor de trabucos, bestas e engenhos", "Siege Engineer", "Builder of trebuchets, crossbows and engines"],
      ["Irmão do Mosteiro", "Monge guerreiro de um mosteiro nas montanhas", "Monastery Brother", "Warrior monk of a mountain monastery"],
    ],
    magias: "Faísca de Pólvora ; Escudo de Ferro ; Lâmina Banhada ; Pote de Fogo Grego ; Unguento de Campanha ; Rede de Ferro ; Fumaça de Cerco ; Balista Arcana ; Armadura Temperada ; Virote Teleguiado ; Chuva de Virotes",
    magiasEn: "Powder Spark ; Iron Shield ; Coated Blade ; Greek Fire Pot ; Field Ointment ; Iron Net ; Siege Smoke ; Arcane Ballista ; Tempered Armor ; Guided Bolt ; Rain of Bolts",
    tecnicas: "Punhos do Mosteiro ; Passo Silencioso ; Golpe no Pescoço ; Guarda do Penitente ; Chute do Noviço ; Palma do Abade ; Jejum Restaurador ; Golpe do Dragão ; Toque Fatal",
    tecnicasEn: "Monastery Fists ; Silent Step ; Throat Strike ; Penitent's Guard ; Novice's Kick ; Abbot's Palm ; Restoring Fast ; Dragon Strike ; Fatal Touch",
  },

  "horror-cosmico": {
    racas: [
      ["Lutador de Rinha", "Lutador de rinhas clandestinas, forte e sem medo", "Pit Fighter", "Fighter of underground pits, strong and fearless"],
      ["Sangue Escamoso", "De uma vila costeira onde todos têm escamas na pele", "Scaled Blood", "From a coastal village where everyone has scaly skin"],
      ["Relojoeiro Miúdo", "Pequeno relojoeiro de mãos firmes e mente rápida", "Little Clockmaker", "Small clockmaker with steady hands and a quick mind"],
      ["Filho do Pacto", "Nascido de um pacto com algo que não é deste mundo", "Child of the Pact", "Born of a pact with something not of this world"],
    ],
    classes: [
      ["Inventor Excêntrico", "Engenhoqueiro de aparelhos estranhos", "Eccentric Inventor", "Builder of strange devices"],
      ["Lutador Oriental", "Mestre de artes marciais vindo do Oriente", "Eastern Fighter", "Martial arts master from the East"],
    ],
    magias: "Descarga Elétrica ; Amuleto de Bronze ; Arma Eletrificada ; Coquetel Incendiário ; Remendo de Campanha ; Rede de Arame ; Granada de Fumaça ; Raio Galvânico ; Colete Blindado ; Foguete Guiado ; Tempestade Mecânica",
    magiasEn: "Electric Discharge ; Bronze Amulet ; Electrified Weapon ; Incendiary Cocktail ; Field Patch ; Wire Net ; Smoke Grenade ; Galvanic Beam ; Armored Vest ; Guided Rocket ; Mechanical Storm",
    tecnicas: "Sequência de Socos ; Passo Ligeiro ; Golpe na Têmpora ; Guarda Fechada ; Chute Voador ; Empurrão de Palma ; Respiração Profunda ; Golpe da Serpente ; Toque da Morte",
    tecnicasEn: "Punch Combo ; Quick Step ; Temple Strike ; Closed Guard ; Flying Kick ; Palm Shove ; Deep Breath ; Serpent Strike ; Touch of Death",
  },

  piratas: {
    racas: [
      ["Bucaneiro Brutal", "Pirata enorme das ilhas selvagens", "Brutal Buccaneer", "Huge pirate from the wild islands"],
      ["Sangue de Serpente", "Descende das serpentes do mar, com escamas", "Serpent Blood", "Descends from the sea serpents, with scales"],
      ["Carpinteiro de Bordo", "Pequeno faz-tudo que conserta qualquer navio", "Ship's Carpenter", "Small handyman who can fix any ship"],
      ["Maldito do Abismo", "Marcado por um pacto com o fundo do mar", "Abyss-Cursed", "Marked by a pact with the bottom of the sea"],
    ],
    classes: [
      ["Armeiro de Bordo", "Fabrica pistolas, bombas e engenhocas", "Ship's Armorer", "Makes pistols, bombs and gadgets"],
      ["Lutador do Porto", "Briguento de mãos nuas das tavernas", "Dockside Brawler", "Bare-handed brawler of the taverns"],
    ],
    magias: "Faísca de Pederneira ; Escudo de Cobre ; Pólvora na Lâmina ; Bomba de Pólvora ; Remendo de Bordo ; Rede de Pesca ; Fumaça de Canhão ; Disparo de Canhão ; Couraça de Bronze ; Bala Encantada ; Chuva de Estilhaços",
    magiasEn: "Flint Spark ; Copper Shield ; Powder on the Blade ; Powder Bomb ; Shipboard Patch ; Fishing Net ; Cannon Smoke ; Cannon Shot ; Bronze Cuirass ; Enchanted Bullet ; Shrapnel Rain",
    tecnicas: "Soco de Taverna ; Passo de Convés ; Cabeçada ; Guarda de Marujo ; Chute Rodado ; Empurrão ao Mar ; Gole de Rum ; Murro do Kraken ; Golpe da Âncora",
    tecnicasEn: "Tavern Punch ; Deck Step ; Headbutt ; Sailor's Guard ; Spinning Heel ; Overboard Shove ; Swig of Rum ; Kraken Punch ; Anchor Blow",
  },

  faroeste: {
    racas: [
      ["Brutamontes da Serra", "Lenhador gigante das serras, forte como um touro", "Mountain Bruiser", "Giant lumberjack of the ranges, strong as a bull"],
      ["Filho da Serpente", "Nascido de uma linhagem escamosa do deserto", "Child of the Serpent", "Born of a scaly bloodline from the desert"],
      ["Relojoeiro da Cidade", "Pequeno inventor da loja de relógios", "Town Clockmaker", "Small inventor from the clock shop"],
      ["Marcado pelo Diabo", "Fez um trato na encruzilhada e ganhou o fogo", "Devil-Marked", "Made a deal at the crossroads and got the fire"],
    ],
    classes: [
      ["Armeiro", "Inventor de armas e engenhocas a vapor", "Gunsmith", "Inventor of weapons and steam gadgets"],
      ["Andarilho do Oriente", "Lutador de mãos nuas que veio pelos trilhos", "Eastern Wanderer", "Bare-handed fighter who came along the rails"],
    ],
    magias: "Faísca do Dínamo ; Placa de Aço ; Bala Carregada ; Dinamite ; Remendo de Doutor ; Laço de Aço ; Fumaça de Pólvora ; Canhão Giratório ; Colete de Aço ; Bala Teleguiada ; Chuva de Chumbo",
    magiasEn: "Dynamo Spark ; Steel Plate ; Charged Bullet ; Dynamite ; Doctor's Patch ; Steel Lasso ; Gunpowder Smoke ; Rotary Cannon ; Steel Vest ; Homing Bullet ; Rain of Lead",
    tecnicas: "Murros de Saloon ; Passo da Poeira ; Golpe na Nuca ; Guarda do Viajante ; Coice de Mula ; Palma do Trem ; Fôlego do Deserto ; Palma do Trovão ; Golpe do Silêncio",
    tecnicasEn: "Saloon Punches ; Dust Step ; Nape Strike ; Traveler's Guard ; Mule Kick ; Train Palm ; Desert Breath ; Thunder Palm ; Silent Blow",
  },

  cyberpunk: {
    racas: [
      ["Cria de Gangue", "Valentão de gangue com genes de combate", "Gang Spawn", "Gang tough with combat genes"],
      ["Pele de Escamas", "Modificado com escamas e um jato de fogo na garganta", "Scale Skin", "Modded with scales and a fire jet in the throat"],
      ["Gênio de Bolso", "Pequeno técnico prodígio que conserta tudo", "Pocket Genius", "Small prodigy technician who fixes everything"],
      ["Demônio de Neon", "Modificado com chifres, olhos de brasa e pele quente", "Neon Demon", "Modded with horns, ember eyes and hot skin"],
    ],
    classes: [
      ["Engenheiro de Drones", "Construtor de drones e gambiarras", "Drone Engineer", "Builder of drones and jury-rigs"],
      ["Lutador de Rua", "Artista marcial com reflexos turbinados", "Street Fighter", "Martial artist with boosted reflexes"],
    ],
    magias: "Pistola de Pulso ; Drone Escudo ; Lâmina Eletrificada ; Granada de Plasma ; Kit de Reparo ; Rede de Contenção ; Granada de Fumaça ; Canhão de Trilho ; Exoesqueleto ; Míssil Inteligente ; Enxame de Lâminas",
    magiasEn: "Pulse Pistol ; Shield Drone ; Electrified Blade ; Plasma Grenade ; Repair Kit ; Containment Net ; Smoke Grenade ; Rail Cannon ; Exoskeleton ; Smart Missile ; Blade Swarm",
    tecnicas: "Rajada Turbinada ; Corrida Neural ; Golpe de Choque ; Reflexo Turbinado ; Chute de Pistão ; Palma de Impacto ; Nanorreparo ; Punho de Plasma ; Pulso Ressonante",
    tecnicasEn: "Boosted Flurry ; Neural Sprint ; Shock Strike ; Boosted Reflex ; Piston Kick ; Impact Palm ; Nanorepair ; Plasma Fist ; Resonant Pulse",
  },

  "opera-espacial": {
    racas: [
      ["Krag", "Guerreiro de um mundo de gravidade alta, feroz", "Krag", "Fierce warrior from a high-gravity world"],
      ["Saurion", "Réptil de sangue quente que cospe energia", "Saurion", "Warm-blooded reptile that spits energy"],
      ["Pip", "Pequeno alienígena engenhoso das estações", "Pip", "Small, ingenious alien from the stations"],
      ["Ardani", "Nativo de um planeta vulcânico, de pele em brasa", "Ardani", "Native of a volcanic planet, with glowing skin"],
    ],
    classes: [
      ["Engenheiro de Nave", "Mecânico que mantém a nave inteira", "Ship Engineer", "Mechanic who keeps the ship in one piece"],
      ["Monge Estelar", "Guerreiro de mãos nuas de um templo orbital", "Star Monk", "Bare-handed warrior of an orbital temple"],
    ],
    magias: "Pistola de Íons ; Escudo Defletor ; Carga de Plasma ; Granada de Fótons ; Kit de Solda ; Rede Magnética ; Nuvem de Interferência ; Canhão de Prótons ; Armadura Energizada ; Torpedo Guiado ; Tempestade de Detritos",
    magiasEn: "Ion Pistol ; Deflector Shield ; Plasma Charge ; Photon Grenade ; Welding Kit ; Magnetic Net ; Jamming Cloud ; Proton Cannon ; Energized Armor ; Guided Torpedo ; Debris Storm",
    tecnicas: "Rajada Cinética ; Passo Antigravidade ; Golpe Paralisante ; Guarda Gravitacional ; Chute Orbital ; Palma Repulsora ; Meditação Estelar ; Punho Supernova ; Pulso Gravitacional",
    tecnicasEn: "Kinetic Flurry ; Antigravity Step ; Paralyzing Strike ; Gravity Guard ; Orbital Kick ; Repulsor Palm ; Stellar Meditation ; Supernova Fist ; Gravity Pulse",
  },

  "terra-devastada": {
    racas: [
      ["Bruto das Areias", "Saqueador gigante das terras secas", "Sand Brute", "Giant raider of the dry lands"],
      ["Cria Irradiada", "Mutante de pele escamosa que cospe radiação", "Irradiated Spawn", "Scaly-skinned mutant that spits radiation"],
      ["Mecânico Miúdo", "Pequeno gênio dos motores e da sucata", "Little Mechanic", "Small genius of engines and scrap"],
      ["Filho da Cratera", "Nascido perto da cratera, de pele quente e olhos de brasa", "Crater Child", "Born near the crater, with hot skin and ember eyes"],
    ],
    classes: [
      ["Engenhoqueiro", "Monta armas e armadilhas com sucata", "Contraption Maker", "Builds weapons and traps out of scrap"],
      ["Andarilho Sereno", "Lutador de mãos nuas que vaga em paz", "Serene Wanderer", "Bare-handed fighter who roams in peace"],
    ],
    magias: "Faísca de Bateria ; Placa de Sucata ; Lâmina Energizada ; Coquetel Molotov ; Fita Isolante ; Rede de Arame ; Fumaça de Pneu ; Canhão de Sucata ; Blindagem de Sucata ; Foguete Caseiro ; Turbilhão de Sucata",
    magiasEn: "Battery Spark ; Scrap Plate ; Energized Blade ; Molotov Cocktail ; Duct Tape ; Wire Net ; Tire Smoke ; Scrap Cannon ; Scrap Plating ; Homemade Rocket ; Scrap Whirlwind",
    tecnicas: "Soco de Sobrevivente ; Passo na Areia ; Golpe Seco ; Guarda do Deserto ; Chute de Poeira ; Empurrão Violento ; Fôlego de Ferro ; Punho Radiativo ; Pulso Mortal",
    tecnicasEn: "Survivor's Punch ; Sand Step ; Sharp Blow ; Desert Guard ; Dust Kick ; Violent Shove ; Iron Breath ; Radiant Fist ; Deadly Pulse",
  },

  "londres-vapor": {
    racas: [
      ["Fornalheiro", "Alimentador de fornalhas, forte e acostumado ao calor", "Stoker", "Furnace stoker, strong and used to the heat"],
      ["Sangue de Wyvern", "Família de escamas e sopro de vapor quente", "Wyvern Blood", "Family with scales and a breath of hot steam"],
      ["Relojoeiro de Bolso", "Pequeno relojoeiro de mãos de precisão", "Pocket Watchmaker", "Small watchmaker with precise hands"],
      ["Filho da Fornalha", "Nascido no fogo de uma fábrica amaldiçoada", "Child of the Furnace", "Born in the fire of a cursed factory"],
    ],
    classes: [
      ["Mecânico de Autômatos", "Constrói e conserta autômatos e engenhocas", "Automaton Mechanic", "Builds and repairs automatons and gadgets"],
      ["Mestre de Bartitsu", "Lutador da arte de defesa dos cavalheiros", "Bartitsu Master", "Fighter of the gentlemen's art of defense"],
    ],
    magias: "Faísca Galvânica ; Engrenagem de Latão ; Lâmina a Vapor ; Frasco de Éter ; Remendo de Latão ; Rede de Cobre ; Nuvem de Vapor ; Canhão de Vapor ; Couraça de Latão ; Torpedo de Relógio ; Tempestade de Rodas",
    magiasEn: "Galvanic Spark ; Brass Gear ; Steam Blade ; Ether Flask ; Brass Mending ; Copper Net ; Steam Cloud ; Steam Cannon ; Brass Cuirass ; Clockwork Torpedo ; Storm of Wheels",
    tecnicas: "Rajada de Bartitsu ; Passo de Cavalheiro ; Golpe no Queixo ; Guarda Vitoriana ; Chute de Savate ; Palma Pneumática ; Disciplina de Ferro ; Punho de Fornalha ; Toque Elétrico",
    tecnicasEn: "Bartitsu Flurry ; Gentleman's Step ; Chin Strike ; Victorian Guard ; Savate Kick ; Pneumatic Palm ; Iron Discipline ; Furnace Fist ; Electric Touch",
  },

  olimpo: {
    racas: [
      ["Bárbaro da Trácia", "Guerreiro feroz das tribos do norte", "Thracian Barbarian", "Fierce warrior of the northern tribes"],
      ["Cria de Píton", "Descende da serpente de Delfos, com escamas", "Python's Spawn", "Descends from the serpent of Delphi, with scales"],
      ["Cabiro", "Pequeno artesão das forjas dos deuses", "Cabeirus", "Small artisan of the forges of the gods"],
      ["Filho do Tártaro", "Carrega no sangue o fogo do mundo de baixo", "Child of Tartarus", "Carries the fire of the underworld in the blood"],
    ],
    classes: [
      ["Discípulo de Dédalo", "Inventor de asas, engenhos e autômatos", "Disciple of Daedalus", "Inventor of wings, engines and automatons"],
      ["Pancratista", "Lutador do pancrácio, de mãos nuas", "Pankratiast", "Bare-handed fighter of the pankration"],
    ],
    magias: "Faísca de Hefesto ; Égide de Bronze ; Lâmina de Hefesto ; Fogo Grego ; Unguento de Asclépio ; Rede de Hefesto ; Fumaça do Oráculo ; Raio de Ciclope ; Couraça de Bronze ; Dardo de Talos ; Turbilhão de Bronze",
    magiasEn: "Spark of Hephaestus ; Bronze Aegis ; Blade of Hephaestus ; Greek Fire ; Ointment of Asclepius ; Net of Hephaestus ; Oracle's Smoke ; Cyclops Beam ; Bronze Breastplate ; Dart of Talos ; Bronze Whirlwind",
    tecnicas: "Golpes do Pancrácio ; Passo de Atalanta ; Golpe no Plexo ; Guarda de Bronze ; Chute Olímpico ; Palma de Anteu ; Fôlego de Atleta ; Palma da Quimera ; Toque das Moiras",
    tecnicasEn: "Pankration Blows ; Atalanta's Step ; Solar Plexus Strike ; Bronze Guard ; Olympic Kick ; Antaeus Palm ; Athlete's Breath ; Chimera Palm ; Touch of the Fates",
  },

  "saga-viking": {
    racas: [
      ["Troll das Montanhas", "Guerreiro enorme das montanhas geladas", "Mountain Troll", "Huge warrior of the frozen mountains"],
      ["Sangue de Fafnir", "Descende do dragão das sagas, com escamas", "Fafnir's Blood", "Descends from the dragon of the sagas, with scales"],
      ["Duende das Rochas", "Pequeno artesão das rochas, esperto e inventivo", "Rock Sprite", "Small artisan of the rocks, clever and inventive"],
      ["Filho de Muspel", "Nascido do fogo do reino de Muspel", "Child of Muspel", "Born of the fire of the realm of Muspel"],
    ],
    classes: [
      ["Ferreiro de Runas", "Forja armas e talismãs com runas", "Rune Smith", "Forges weapons and talismans with runes"],
      ["Lutador de Glíma", "Mestre da luta de mãos nuas dos nórdicos", "Glima Wrestler", "Master of the Norse bare-handed wrestling"],
    ],
    magias: "Faísca Rúnica ; Talismã de Ferro ; Runa de Guerra ; Barril de Breu ; Remendo Rúnico ; Rede de Ran ; Fumaça de Fogueira ; Raio da Forja ; Cota de Runas ; Lança Buscadora ; Tempestade de Ferro",
    magiasEn: "Rune Spark ; Iron Talisman ; War Rune ; Pitch Barrel ; Rune Mending ; Ran's Net ; Bonfire Smoke ; Forge Beam ; Rune Mail ; Seeking Spear ; Iron Storm",
    tecnicas: "Fúria de Punhos ; Passo na Neve ; Golpe de Glíma ; Guarda de Pedra ; Chute do Fiorde ; Empurrão do Gigante ; Fôlego do Inverno ; Punho de Fafnir ; Palma de Hel",
    tecnicasEn: "Fist Fury ; Snow Step ; Glima Throw ; Stone Guard ; Fjord Kick ; Giant's Shove ; Winter Breath ; Fafnir's Fist ; Hel's Palm",
  },

  samurais: {
    racas: [
      ["Bruto das Montanhas", "Guerreiro selvagem das montanhas do norte", "Mountain Brute", "Wild warrior of the northern mountains"],
      ["Sangue de Ryu", "Descende dos dragões dos rios, com escamas", "Ryu Blood", "Descends from the river dragons, with scales"],
      ["Kobito", "Gente pequena e engenhosa das aldeias da montanha", "Kobito", "Small, ingenious folk of the mountain villages"],
      ["Filho do Vulcão", "Nascido do fogo do vulcão sagrado", "Child of the Volcano", "Born of the fire of the sacred volcano"],
    ],
    classes: [
      ["Mestre Karakuri", "Construtor de autômatos e armadilhas", "Karakuri Master", "Builder of automatons and traps"],
      ["Monge Guerreiro", "Lutador de mãos nuas de um mosteiro", "Warrior Monk", "Bare-handed fighter of a monastery"],
    ],
    magias: "Fagulha de Pólvora ; Engrenagem de Bambu ; Lâmina Encantada ; Bomba de Pólvora ; Remendo de Seda ; Rede de Ferro ; Fumaça de Shinobi ; Canhão de Bronze ; Armadura Karakuri ; Flecha Buscadora ; Tempestade de Lâminas",
    magiasEn: "Powder Ember ; Bamboo Gear ; Enchanted Blade ; Powder Bomb ; Silk Mending ; Iron Net ; Shinobi Smoke ; Bronze Cannon ; Karakuri Armor ; Seeking Arrow ; Storm of Blades",
    tecnicas: "Rajada de Punhos ; Passo de Fumaça ; Golpe no Ponto Vital ; Postura Imóvel ; Chute do Tufão ; Palma do Tsunami ; Fôlego do Ki ; Garra do Dragão ; Palma da Morte Lenta",
    tecnicasEn: "Fist Flurry ; Smoke Step ; Vital Point Strike ; Unmoving Stance ; Typhoon Kick ; Tsunami Palm ; Ki Breath ; Dragon Claw ; Slow Death Palm",
  },

  "lendas-brasil": {
    racas: [
      ["Filho do Mapinguari", "Gigante peludo e feroz da mata funda", "Mapinguari's Child", "Hairy, fierce giant of the deep forest"],
      ["Cria da Boitatá", "Descende da cobra de fogo, com escamas", "Boitatá's Spawn", "Descends from the fire serpent, with scales"],
      ["Filho do Saci", "Pequeno, esperto e cheio de truques e invenções", "Saci's Child", "Small, clever and full of tricks and inventions"],
      ["Filho do Capiroto", "Fez trato com o Coisa-Ruim e ganhou o fogo", "Devil's Child", "Made a deal with the Evil One and got the fire"],
    ],
    classes: [
      ["Inventor de Gambiarra", "Faz engenhocas com o que tiver à mão", "Jury-Rig Inventor", "Makes gadgets out of whatever is at hand"],
      ["Lutador de Huka-Huka", "Lutador de mãos nuas da luta do Xingu", "Huka-Huka Wrestler", "Bare-handed fighter of the Xingu wrestling"],
    ],
    magias: "Faísca de Pedra ; Patuá de Ferro ; Lâmina Benzida ; Bomba de Rojão ; Remendo de Feira ; Rede de Pescador ; Fumaça de Defumação ; Raio da Boitatá ; Gibão Encantado ; Busca-Pé ; Redemoinho do Saci",
    magiasEn: "Flint Spark ; Iron Amulet ; Blessed Blade ; Firework Bomb ; Market Patch ; Fisherman's Net ; Smudging Smoke ; Boitatá Beam ; Enchanted Leather Coat ; Chaser Rocket ; Saci's Whirlwind",
    tecnicas: "Sequência de Pancadas ; Pé de Vento ; Pescoção ; Esquiva Mansa ; Chute de Meia-Lua ; Tapa de Mão Aberta ; Fôlego de Caboclo ; Palma da Boitatá ; Toque do Pajé",
    tecnicasEn: "Pummeling Combo ; Gust Foot ; Neck Slap ; Gentle Dodge ; Half-Moon Kick ; Open-Hand Slap ; Caboclo's Breath ; Boitatá Palm ; Shaman's Touch",
  },

  "misterio-mansao": {
    racas: [
      ["Jardineiro Brutal", "Jardineiro enorme, de mãos calejadas e pavio curto", "Brutal Gardener", "Huge gardener with calloused hands and a short fuse"],
      ["Herdeiro Exótico", "Primo distante de pele escamosa e hálito quente", "Exotic Heir", "Distant cousin with scaly skin and hot breath"],
      ["Relojoeiro da Vila", "Pequeno relojoeiro curioso que repara tudo", "Village Clockmaker", "Small, curious clockmaker who fixes everything"],
      ["Ovelha Negra", "O herdeiro de olhar ardente que dizem amaldiçoado", "Black Sheep", "The heir with burning eyes they say is cursed"],
    ],
    classes: [
      ["Engenhoqueiro", "Inventor de traquitanas e armadilhas", "Gadgeteer", "Inventor of contraptions and traps"],
      ["Instrutor de Jiu-Jítsu", "Professor de luta de mãos nuas", "Jujutsu Instructor", "Teacher of bare-handed fighting"],
    ],
    magias: "Faísca de Isqueiro ; Broche de Aço ; Lâmina Eletrificada ; Frasco Explosivo ; Curativo Caseiro ; Laço de Arame ; Fumaça de Charuto ; Raio do Gerador ; Colete Reforçado ; Dardo Teleguiado ; Turbilhão de Cacos",
    magiasEn: "Lighter Spark ; Steel Brooch ; Electrified Blade ; Exploding Flask ; Home Bandage ; Wire Snare ; Cigar Smoke ; Generator Beam ; Reinforced Vest ; Homing Dart ; Whirl of Shards",
    tecnicas: "Sequência de Golpes ; Passo Discreto ; Golpe no Nervo ; Guarda de Salão ; Chute de Salão ; Palma no Peito ; Respiração Calma ; Golpe do Tigre ; Toque Paralisante",
    tecnicasEn: "Strike Combo ; Discreet Step ; Nerve Strike ; Parlor Guard ; Parlor Kick ; Chest Palm ; Calm Breath ; Tiger Strike ; Paralyzing Touch",
  },

  "ultimos-de-pe": {
    racas: [
      ["Segurança de Boate", "Grandalhão de cara fechada que já viu de tudo", "Club Bouncer", "Stone-faced big guy who has seen it all"],
      ["Cuspidor de Fogo", "Artista de circo que cospe fogo", "Fire-Breather", "Circus performer who breathes fire"],
      ["Técnico de TI", "Baixinho genial com computadores e gambiarras", "IT Tech", "Short genius with computers and jury-rigs"],
      ["Bombeiro Chamuscado", "Saiu vivo do incêndio e não sente o calor", "Scorched Firefighter", "Came out of the fire alive and doesn't feel the heat"],
    ],
    classes: [
      ["Mecânico", "Conserta carros e monta armadilhas", "Mechanic", "Fixes cars and builds traps"],
      ["Faixa Preta", "Lutador de artes marciais, de mãos nuas", "Black Belt", "Bare-handed martial artist"],
    ],
    magias: "Choque Caseiro ; Escudo de Tampa ; Taco Eletrificado ; Garrafa Incendiária ; Remendo Rápido ; Rede de Pesca ; Extintor no Rosto ; Pregador Pneumático ; Armadura de Fita ; Drone Bomba ; Tornado de Pregos",
    magiasEn: "Homemade Shocker ; Lid Shield ; Electrified Bat ; Fire Bottle ; Quick Patch ; Fishing Net ; Extinguisher Blast ; Nail Gun ; Duct Tape Armor ; Bomb Drone ; Nail Tornado",
    tecnicas: "Sequência de Socos ; Arrancada ; Golpe na Têmpora ; Guarda Alta ; Chute Rodado ; Empurrão de Palma ; Segundo Fôlego ; Soco do Dragão ; Golpe do Ponto Morto",
    tecnicasEn: "Punch Combo ; Sprint ; Temple Strike ; High Guard ; Spinning Heel ; Palm Shove ; Second Wind ; Dragon Punch ; Dead Point Strike",
  },

  "herois-mascarados": {
    racas: [
      ["Muralha Humana", "Herói de músculos absurdos e pavio curto", "Human Wall", "Hero with absurd muscles and a short fuse"],
      ["Réptil Humano", "Mutante de escamas que cospe energia", "Human Reptile", "Scaly mutant who spits energy"],
      ["Gênio Mirim", "Pequeno cientista prodígio", "Kid Genius", "Small prodigy scientist"],
      ["Filho do Abismo", "Herói de chifres com poderes de fogo", "Child of the Abyss", "Horned hero with fire powers"],
    ],
    classes: [
      ["Inventor de Armaduras", "Gênio que constrói armaduras e engenhocas", "Armor Inventor", "Genius who builds armor and gadgets"],
      ["Artista Marcial", "Herói de mãos nuas e reflexos perfeitos", "Martial Artist", "Bare-handed hero with perfect reflexes"],
    ],
    magias: "Raio do Pulso ; Disco Defensor ; Arma Energizada ; Granada de Choque ; Reparo de Campo ; Rede de Energia ; Cortina de Fumaça ; Canhão do Peito ; Armadura Turbinada ; Míssil de Pulso ; Tempestade de Drones",
    magiasEn: "Wrist Beam ; Defender Disc ; Energized Weapon ; Shock Grenade ; Field Repair ; Energy Net ; Smoke Screen ; Chest Cannon ; Boosted Armor ; Pulse Missile ; Drone Storm",
    tecnicas: "Rajada de Socos ; Passo Relâmpago ; Golpe de Pressão ; Guarda Perfeita ; Chute Tornado ; Palma Sônica ; Fator de Cura ; Punho do Dragão ; Toque Vibratório",
    tecnicasEn: "Punch Flurry ; Lightning Step ; Pressure Strike ; Perfect Guard ; Tornado Kick ; Sonic Palm ; Healing Factor ; Dragon Fist ; Vibrating Touch",
  },

  "contos-sombrios": {
    racas: [
      ["Filho do Troll", "Cresceu debaixo da ponte, forte e feroz", "Troll's Child", "Grew up under the bridge, strong and fierce"],
      ["Cria do Dragão", "Nascido do ovo de um dragão de conto antigo", "Dragon's Spawn", "Hatched from the egg of a dragon of old tales"],
      ["Duende Sapateiro", "Pequeno artesão que trabalha de noite", "Shoemaker Elf", "Small artisan who works at night"],
      ["Afilhado do Diabo", "Afilhado do Diabo, como no conto antigo", "Devil's Godchild", "The Devil's godchild, as in the old tale"],
    ],
    classes: [
      ["Mestre Brinquedeiro", "Faz brinquedos que andam, lutam e explodem", "Toymaster", "Makes toys that walk, fight and explode"],
      ["Eremita da Floresta", "Asceta que luta de mãos nuas", "Forest Hermit", "Ascetic who fights bare-handed"],
    ],
    magias: "Faísca de Lamparina ; Soldadinho de Chumbo ; Lâmina de Fiandeira ; Abóbora Explosiva ; Remendo de Costureira ; Rede de Aranha ; Fumaça de Caldeirão ; Canhão de Brinquedo ; Armadura de Lata ; Pássaro Mecânico ; Ciranda de Lâminas",
    magiasEn: "Lantern Spark ; Tin Soldier ; Spinner's Blade ; Exploding Pumpkin ; Seamstress's Mending ; Spider Net ; Cauldron Smoke ; Toy Cannon ; Tin Armor ; Clockwork Bird ; Dance of Blades",
    tecnicas: "Golpes do Eremita ; Passo de Lebre ; Golpe Entorpecente ; Guarda do Ermitão ; Chute de Rodopio ; Palma do Vento Norte ; Fôlego da Floresta ; Garra de Dragão ; Toque Gélido",
    tecnicasEn: "Hermit's Blows ; Hare Step ; Numbing Strike ; Recluse's Guard ; Whirling Kick ; North Wind Palm ; Forest Breath ; Dragon's Claw ; Icy Touch",
  },

  "tavola-redonda": {
    racas: [
      ["Gigante das Colinas", "Bruto das colinas do norte, forte e feroz", "Hill Giant", "Brute of the northern hills, strong and fierce"],
      ["Filho do Dragão Rubro", "Sangue do dragão vermelho de Gales", "Child of the Red Dragon", "Blood of the red dragon of Wales"],
      ["Povo das Colinas Ocas", "Pequeno povo encantado, engenhoso e curioso", "Hollow Hill Folk", "Small enchanted folk, ingenious and curious"],
      ["Filho de Íncubo", "Diz-se que nasceu como Merlin, de um ser infernal", "Incubus's Child", "Said to be born like Merlin, of an infernal being"],
    ],
    classes: [
      ["Armeiro de Camelot", "Forjador de armas e engenhos do rei", "Camelot Armorer", "Forger of the king's weapons and engines"],
      ["Monge de Glastonbury", "Monge guerreiro da abadia sagrada", "Glastonbury Monk", "Warrior monk of the holy abbey"],
    ],
    magias: "Faísca da Forja ; Broquel Encantado ; Lâmina Encantada ; Barril de Breu ; Remendo do Ferreiro ; Rede de Ferro ; Fumaça da Forja ; Balestra de Camelot ; Armadura Encantada ; Virote Encantado ; Turbilhão de Espadas",
    magiasEn: "Forge Spark ; Enchanted Buckler ; Enchanted Blade ; Pitch Barrel ; Smith's Mending ; Iron Net ; Forge Smoke ; Camelot Arbalest ; Enchanted Armor ; Enchanted Bolt ; Whirl of Swords",
    tecnicas: "Golpes do Penitente ; Passo do Peregrino ; Golpe no Elmo ; Guarda da Abadia ; Chute do Noviço ; Palma da Penitência ; Jejum Sagrado ; Palma do Dragão Rubro ; Toque do Juízo",
    tecnicasEn: "Penitent's Blows ; Pilgrim's Step ; Helm Strike ; Abbey Guard ; Novice's Kick ; Penance Palm ; Holy Fast ; Red Dragon Palm ; Touch of Judgment",
  },
};

const lista = (s) => String(s).split(" ; ").map((x) => x.trim());

/** Os nomes da leva 25 de um tema em português, no formato compacto de nomes-temas.js. */
function emPortugues(id) {
  const d = DADOS[id];
  if (!d) throw new Error(`nomes-leva25: tema ${id} sem os nomes da leva 25`);
  const par = (v) => [v[0], v[1]];
  return {
    racas: Object.fromEntries(RACAS_LEVA25.map((mec, i) => [mec, par(d.racas[i])])),
    classes: Object.fromEntries(CLASSES_LEVA25.map((mec, i) => [mec, par(d.classes[i])])),
    magias: d.magias ? Object.fromEntries(MAGIAS_LEVA25.map((mec, i) => [mec, lista(d.magias)[i]])) : null,
    tecnicas: d.tecnicas ? Object.fromEntries(TECNICAS_LEVA25.map((mec, i) => [mec, lista(d.tecnicas)[i]])) : null,
  };
}
/** Os nomes da leva 25 de um tema em inglês, no formato de nomes-temas-en.js. */
function emIngles(id) {
  const d = DADOS[id];
  if (!d) throw new Error(`nomes-leva25: tema ${id} sem os nomes da leva 25`);
  return { racas: d.racas.map((v) => [v[2], v[3]]), classes: d.classes.map((v) => [v[2], v[3]]), magias: d.magiasEn, tecnicas: d.tecnicasEn };
}

module.exports = { DADOS_LEVA25: DADOS, RACAS_LEVA25, CLASSES_LEVA25, MAGIAS_LEVA25, TECNICAS_LEVA25, emPortugues, emIngles, lista };
