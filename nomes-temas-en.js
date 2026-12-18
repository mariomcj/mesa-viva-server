/**
 * Nomes do tema em inglês (leva 22): o mesmo contrato de nomes-temas.js, só para mostrar a quem joga em inglês.
 *
 * A mecânica e o que fica gravado não mudam: a ficha continua com os nomes mecânicos em português
 * ("Elfo", "Mago", "Bola de Fogo"). Aqui cada tema traz, na MESMA ordem do português:
 *   racas: Humano, Anão, Elfo, Halfling, Meio-orc → [nome, frase]
 *   classes: Guerreiro, Ladino, Mago, Clérigo → [nome, frase]
 *   magias: as 33 magias, na ordem do tema em português (no clássico, a do catálogo), separadas por " ; "
 *   tecnicas: as 13 técnicas, idem
 * A frase ganha a mecânica entre parênteses como no português ("(like a Dwarf)").
 */
"use strict";

const RACAS = ["Humano", "Anão", "Elfo", "Halfling", "Meio-orc", "Orc", "Draconato", "Gnomo", "Infernal"];   // leva 25: as 4 últimas
const CLASSES = ["Guerreiro", "Ladino", "Mago", "Clérigo", "Artífice", "Monge"];

/** Nomes mecânicos em inglês. */
const MECANICO = {
  Humano: "Human", Anão: "Dwarf", Elfo: "Elf", Halfling: "Halfling", "Meio-orc": "Half-orc",
  Guerreiro: "Fighter", Ladino: "Rogue", Mago: "Wizard", Clérigo: "Cleric",
  Orc: "Orc", Draconato: "Dragonkin", Gnomo: "Gnome", Infernal: "Infernal", Artífice: "Artificer", Monge: "Monk",
};
const SUFIXO_RACA = (mec) => `(like ${/^[AEIOU]/.test(MECANICO[mec]) ? "an" : "a"} ${MECANICO[mec]})`;
const SUFIXO_CLASSE = {
  Guerreiro: "(fights as a Fighter)",
  Ladino: "(acts as a Rogue, with Dexterity)",
  Mago: "(casts as a Wizard, with Intelligence)",
  Clérigo: "(casts as a Cleric, with Wisdom)",
  Artífice: "(casts as an Artificer, with Intelligence)",
  Monge: "(fights as a Monk, with Dexterity)",
};

const DADOS = {
  classico: {
    atributoMagia: "Mana",
    racas: [
      ["Human", "Versatile, ambitious folk of the kingdoms and villages (classic race)"],
      ["Dwarf", "Sturdy mountain folk, masters of stone and metal (classic race)"],
      ["Elf", "Graceful, long-lived folk of the ancient forests (classic race)"],
      ["Halfling", "Small, nimble and lucky folk who love their comforts (classic race)"],
      ["Half-orc", "Strong and tough, child of two peoples (classic race)"],
    ],
    classes: [
      ["Fighter", "Master of weapons and armor (fights with weapons)"],
      ["Rogue", "Stealthy, nimble and full of tricks (acts with Dexterity)"],
      ["Wizard", "Scholar of arcane secrets (casts with Intelligence)"],
      ["Cleric", "Servant of a god who heals and protects (casts with Wisdom)"],
    ],
    magias: "Ray of Frost ; Shocking Grasp ; Mage Hand ; Magic Missile ; Burning Hands ; Arcane Shield ; Sleep ; Longstrider ; Scorching Ray ; Misty Step ; Shadow Sight ; Fireball ; Lightning Bolt ; Counterspell ; Ice Storm ; Dimension Door ; Cone of Cold ; Wall of Stone ; Sacred Flame ; Guidance ; Cure Light Wounds ; Healing Word ; Inflict Wounds ; Bless ; Spiritual Weapon ; Prayer of Healing ; Lesser Restoration ; Spirit Guardians ; Revivify ; Guardian of Faith ; Cure Serious Wounds ; Column of Flame ; Divine Healing",
    tecnicas: "Power strike ; Spear throw ; Charge ; Whirlwind strike ; Crushing blow ; Champion's fury ; Devastating blow ; Sneak attack ; Sneak shot ; Backstab ; Precise shot ; Deadly strike ; Shadow blade",
  },

  "escola-magia": {
    atributoMagia: "Magic",
    racas: [
      ["Common Lineage", "From an ordinary or a wizarding family, learned everything from scratch"],
      ["Mine Goldsmith", "From a family of goldsmiths in the enchanted mines"],
      ["Fey Lineage", "Descends from an ancient fey people, with bright eyes"],
      ["Kitchen Kid", "From a family of the school's cooks and herbalists"],
      ["Highland Warden", "Scholarship student from a line of mountain wardens"],
    ],
    classes: [
      ["Dueling Champion", "Champion of the school's duels and magical sports"],
      ["Master of Passages", "Knows every secret passage and every prank"],
      ["Spell Scholar", "Diligent student of wand spells"],
      ["Healer's Apprentice", "Studies healing and protective magic in the infirmary"],
    ],
    magias: "Frost Charm ; Spark Touch ; Levitate Objects ; Twinkling Darts ; Fan of Flames ; Blocking Charm ; Drowsiness Charm ; Quick Steps ; Scarlet Ray ; Smoke Vanish ; Cat's Eyes ; Flame Charm ; Wand Thunder ; Undoing Charm ; Winter Blizzard ; Enchanted Shortcut ; Glacial Breath ; Conjured Wall ; Spark of Light ; Word of Encouragement ; Quick Patch ; Healing Whisper ; Withering Touch ; Cheer Charm ; Conjured Sword ; Infirmary Song ; Restoring Charm ; School Ghosts ; Deep Awakening ; Guardian Gargoyle ; Infirmary Cure ; Pillar of White Fire ; Full Cure",
    tecnicas: "Staff Strike ; Disc Throw ; Duelist's Lunge ; Dueling Pirouette ; Shield Bash ; Championship Finale ; Decisive Play ; Perfect Prank ; Slingshot Pellet ; Sneaky Trip ; Prefect's Aim ; Forbidden Strike ; Vanish and Strike",
  },

  "grande-jornada": {
    atributoMagia: "Light",
    racas: [
      ["Border Warden", "Border warden or heir of a fallen kingdom"],
      ["Son of Stone", "Warrior of the stone halls beneath the mountain"],
      ["Twilight Wanderer", "From an ancient forest whose people are departing"],
      ["Dale Folk", "Small, peaceful folk of green dales, with no taste for adventure"],
      ["Horde Runaway", "Fled the dark lord's hordes and seeks another path"],
    ],
    classes: [
      ["Captain of the Guard", "Squire, captain or scout of the free lands"],
      ["Wanderer", "Trail wanderer or repentant thief"],
      ["Rune Sage", "Traveling sage, scholar of ancient runes"],
      ["Shrine Keeper", "Keeper of a shrine and herbal healer"],
    ],
    magias: "Breath of Winter ; Thunder Touch ; Hand of the Wind ; Arrows of Light ; Flare of the Hands ; Rune of Protection ; Song of Sleep ; Traveler's Step ; Ember Spear ; Mist Step ; Owl Eyes ; Star of Fire ; Wrath of the Storm ; Word of Undoing ; Mountain Hail ; Hidden Path ; Wind of the Glaciers ; Bones of the Earth ; Pure Flame ; Counsel of the Elders ; Healing Herbs ; Word of Relief ; Touch of Shadow ; Song of Courage ; Sword of Light ; Song of Healing ; Ancient Balm ; Ancient Sentinels ; Call Back ; Shrine Watcher ; Healer's Hands ; Fire from the Sky ; Light of Dawn",
    tecnicas: "Steady Strike ; Thrown Spear ; Border Charge ; Wheel of Steel ; Hammer Blow ; Fury of Kings ; Last-Hour Strike ; Ambush Attack ; Arrow from the Thicket ; Knife on the Trail ; True Arrow ; Point of No Return ; Twilight Blade",
  },

  tronos: {
    atributoMagia: "Alchemy",
    racas: [
      ["Folk of the Realm", "Minor noble, servant or soldier of the realm"],
      ["Lord of the Mines", "Master of mines and debt collector of the mountains"],
      ["Last of the Old Ones", "From an almost extinct people, looked upon with suspicion"],
      ["Court Servant", "Servant, cook or spy in the halls of the court"],
      ["Child of the Ice", "From a wild people of the frozen lands"],
    ],
    classes: [
      ["Sworn Knight", "Sworn knight, sellsword or guard"],
      ["Master of Secrets", "Spy and poisoner who lives on secrets"],
      ["Court Alchemist", "Court scholar, rare and feared"],
      ["Priest of the Faith", "Priest of an old faith or a new one"],
    ],
    magias: "Frost Flask ; Eel's Touch ; Silk Threads ; Poisoned Darts ; Naphtha Breath ; Quicksilver Aegis ; Sleeping Powder ; Elixir of Haste ; Vitriol Jet ; Smoke and Mirrors ; Belladonna Drops ; Alchemical Fire ; Bottled Lightning ; Neutralizing Salt ; Frost Bomb ; Secret Passage ; Icy Mist ; Mortar Wall ; Fire of Judgment ; Counsel of the Altar ; Herbal Ointment ; Brief Prayer ; Touch of Plague ; Blessing of the Altar ; Sword of the Oath ; Litany of Healing ; Purifying Bloodletting ; Choir of the Ancestors ; Rite of Return ; Temple Sentinel ; Sacred Surgery ; Pyre of Judgment ; Miracle of the Altar",
    tecnicas: "Longsword Strike ; Hunting Dart ; Cavalry Charge ; Pinwheel ; Mace Blow ; Tourney Fury ; Mercy Stroke ; Dagger up the Sleeve ; Bolt in the Gloom ; Knife in the Back ; True Bolt ; Poison's Kiss ; Blade of the Council",
  },

  "horror-cosmico": {
    atributoMagia: "Will",
    racas: [
      ["Ordinary Person", "Anyone who saw what they shouldn't have"],
      ["Sturdy Docker", "Short and sturdy, a miner or a dockworker"],
      ["Reclusive Heir", "Strangely beautiful, from an old, reclusive family"],
      ["Forgotten Newsboy", "A small, overlooked person, a servant or a newsboy"],
      ["Rough Sailor", "Rough-looking, a sailor or a boxer"],
    ],
    classes: [
      ["War Veteran", "Veteran of the Great War or a police officer"],
      ["Private Eye", "Journalist, detective or bootlegger"],
      ["Professor of the Occult", "Scholar of dead languages and forbidden books"],
      ["Doctor on Call", "Priest, doctor or nurse who tends the wounded"],
    ],
    magias: "Touch of the Void ; Ozone Spark ; Invisible Hand ; Darts of the Abyss ; Pale Flame ; Chalk Sign ; Numbing Whisper ; Hurried Step ; Searing Gaze ; Fold in Space ; Eyes That See Too Much ; Star Fire ; Ethereal Discharge ; Word of Silence ; Cold from Beyond ; Angular Portal ; Breath of the Void ; Basalt Wall ; Light of the Blessed Candle ; Premonition ; Bandage and Prayer ; Word of Comfort ; Pestilent Touch ; Blessed Medal ; Ghost Blade ; Rosary Prayer ; Smelling Salts ; Circle of Salt ; Back from the Threshold ; Guardian Angel ; Field Surgery ; Purifying Fire ; Inexplicable Miracle",
    tecnicas: "Rifle Butt ; Thrown Knife ; Trench Rush ; Arcing Blow ; Crowbar Blow ; Survivor's Fury ; Point-Blank Shot ; Razor Slash ; Shot in the Dark ; Treacherous Blow ; Calculated Shot ; Silent Strike ; Blade in the Gloom",
  },

  piratas: {
    atributoMagia: "Tide",
    racas: [
      ["Harbor Sailor", "A sailor from any port"],
      ["Master Gunner", "Master gunner or ship's carpenter"],
      ["Child of the Isles", "Storm-eyed navigator, born among the islands"],
      ["Cabin Boy", "Cabin boy, cook or harbor pickpocket"],
      ["Harpooner", "Harpooner or boarding brute"],
    ],
    classes: [
      ["Swashbuckler", "Swordsman, gunner or boatswain"],
      ["Smuggler", "Smuggler, cheat or dockside thief"],
      ["Sea Sorcerer", "Reads enchanted maps and speaks with the tides"],
      ["Devotee of the Tides", "Ship's healer, devoted to a sea goddess"],
    ],
    magias: "Deep Sea Jet ; Eel Shock ; Hand of the Sea Breeze ; Rain of Shells ; Gunpowder Breath ; Foam Shield ; Siren Song ; Run on the Waves ; Red-Hot Shot ; Vanish in the Fog ; Enchanted Spyglass ; Powder Keg ; Storm Lightning ; Curse Breaker ; High Seas Hail ; Secret Current ; Icy Breaker ; Raised Reef ; St. Elmo's Fire ; Fair Wind ; Rum and Bandage ; Sailor's Prayer ; Scurvy's Bite ; Goddess's Blessing ; Ghost Saber ; Shanty of the Deck ; Ship's Remedy ; Ghost Crew ; Returned by the Sea ; Guardian of the Tides ; Ship's Surgeon ; Waterspout of Fire ; Goddess's Grace",
    tecnicas: "Saber Strike ; Harpoon ; Boarding ; Deck Spin ; Anchor Blow ; Captain's Fury ; Storm Strike ; Dockside Stab ; Pistol up the Sleeve ; Mutiny Dagger ; Musket Shot ; Corsair's Cut ; Blade of the Fog",
  },

  faroeste: {
    atributoMagia: "Faith",
    racas: [
      ["Settler", "Settler, cowhand or immigrant looking for land"],
      ["Stubborn Miner", "Short, hard-headed miner"],
      ["Ageless Stranger", "Strange-featured traveler who never seems to age"],
      ["Telegraph Operator", "Card player, telegraph operator or errand boy"],
      ["Railroad Muscle", "Fairground boxer, railroad hand or hunter of the wilds"],
    ],
    classes: [
      ["Gunslinger", "Gunslinger, sheriff or former soldier"],
      ["Train Robber", "Card cheat, train robber or scout"],
      ["Crossroads Witch", "Elixir peddler, fortune teller or pact magician"],
      ["Traveling Preacher", "Preacher, healer or small-town doctor"],
    ],
    magias: "Blizzard Breath ; Electric Touch ; Ghost Lasso ; Sharpened Cards ; Kerosene Gust ; Lucky Horseshoe ; Sleeping Elixir ; Coyote Step ; Ember Bullet ; Vanish in the Dust ; Coyote Eyes ; Enchanted Dynamite ; Desert Lightning ; Pact Breaker ; Hailstorm ; Crossroads Door ; North Wind ; Rock Wall ; Fire of the Sermon ; Preacher's Word ; Preacher's Prayer ; Hallelujah ; Hand of Fever ; Blessing of the Road ; Ghost Revolver ; Healing Hymn ; Miracle Tonic ; Ghost Riders ; Back from the Grave ; Desert Angel ; Doctor's Scalpel ; Fire and Brimstone ; Miracle on the Frontier",
    tecnicas: "Saloon Punch ; Thrown Hatchet ; Horseback Charge ; Spinning Pistol-Whip ; Chair Smash ; Sheriff's Fury ; High Noon Duel ; Knife in the Boot ; Shot from the Window ; Shot in the Back ; Rifle Shot ; Quick Draw ; Sunset Dagger",
  },

  cyberpunk: {
    atributoMagia: "Battery",
    racas: [
      ["Clean Skin", "Ordinary person with few implants"],
      ["Reinforced Worker", "Former mining-rig worker, compact and reinforced"],
      ["Luxury Model", "Luxury gene-model, beautiful and fast"],
      ["Duct Rat", "Street kid who grew up and gets in where they don't fit"],
      ["Chrome Brute", "Fighter with synthetic muscle and chrome on display"],
    ],
    classes: [
      ["Mercenary", "Mercenary, security or ex-cop"],
      ["Infiltrator", "Thief, getaway driver or system intruder"],
      ["Hacker", "Neural-interface hacker"],
      ["Back-Alley Medic", "Underground doctor or techno-shaman of the slums"],
    ],
    magias: "Cryo Jet ; Shock Glove ; Remote Arm ; Microdrone Swarm ; Pulse Flamethrower ; Dispersion Field ; Neural Pulse ; Turbo Legs ; Cutting Laser ; Optical Camo ; Thermal Optics ; Incendiary Grenade ; Arc Cannon ; Counter-Hack ; Nitrogen Rain ; Grapple Jump ; Cryo Cloud ; Foam Barrier ; Ultraviolet Ray ; Tactical Assistant ; Nanoheal ; Remote Injection ; Contact Toxin ; Stim Network ; Combat Drone ; Nanite Mist ; System Purge ; Guardian Swarm ; Defibrillator ; Sentry Turret ; Express Surgery ; Satellite Beam ; Full Regeneration",
    tecnicas: "Hydraulic Punch ; Thrown Blade ; Turbo Dash ; Blade Spin ; Pneumatic Hammer ; Combat Overclock ; Overload Strike ; Weak-Point Strike ; Silenced Shot ; Blind Spot ; Smart Shot ; Monowire Cut ; Invisible Blade",
  },

  "opera-espacial": {
    atributoMagia: "Energy",
    racas: [
      ["Colony Human", "Human from any world in the galaxy"],
      ["Brontari", "Stocky species from a high-gravity world, born mechanics"],
      ["Velari", "Slender, long-lived species, sensitive to the Current"],
      ["Lodrin", "Small species from a swampy world, curious and nimble"],
      ["Torvak", "Large, thick-skinned species from a warrior world"],
    ],
    classes: [
      ["Star Soldier", "Soldier, fighter pilot or bounty hunter"],
      ["Smuggler", "Smuggler, spy or ship thief"],
      ["Current Sensitive", "Sensitive of the Current or gadget scientist"],
      ["Field Medic", "Field medic or keeper of the ancient order"],
    ],
    magias: "Cryo Shot ; Ion Touch ; Move with the Mind ; Micromissiles ; Plasma Jet ; Energy Shield ; Calming Touch ; Thruster Boots ; Thermal Beam ; Phase Jump ; Infrared Visor ; Plasma Grenade ; Ion Discharge ; Nullifying Pulse ; Crystal Storm ; Quantum Jump ; Vacuum Wave ; Gravity Barrier ; Light of the Order ; Intuition of the Current ; Regen Spray ; Remote Dose ; Entropic Touch ; Bond of the Current ; Floating Blade ; Regen Pulse ; Antitoxin ; Protective Vortex ; Reanimation ; Star Sentinel ; Laser Surgery ; Orbital Ray ; Light of the Stars",
    tecnicas: "Electrified Strike ; Thrown Disc ; Jetpack Leap ; Blade Spin ; Armored Fist ; Veteran's Fury ; Gravity Strike ; Thermal Knife ; Silent Shot ; Cloaked Strike ; Precision Shot ; Neural Strike ; Phantom Blade",
  },

  "terra-devastada": {
    atributoMagia: "Charge",
    racas: [
      ["Survivor", "Ordinary survivor of the ruins"],
      ["Tunnel Born", "Born in the tunnels, short and radiation-hardy"],
      ["Vault Child", "Born in a sealed vault, pale with quick reflexes"],
      ["Little Scavenger", "Tiny scavenger who gets into any ruin"],
      ["Mutant", "Strong mutant with radiation-scarred skin"],
    ],
    classes: [
      ["Convoy Guard", "Convoy guard, gunner or war driver"],
      ["Scavenger", "Scavenger, trader or scout of the ruins"],
      ["Scrapper", "Works miracles with scrap or has mutant gifts"],
      ["Ash Healer", "Field medic or preacher of a new faith"],
    ],
    magias: "Cryo Extinguisher ; Live Wire ; Scrap Claw ; Nail Burst ; Blowtorch ; Magnetized Plate ; Tranquilizer Dart ; Spring Boots ; Cutting Torch ; Dust Curtain ; Night Vision ; Firebomb ; Generator Discharge ; Short Circuit ; Radioactive Hail ; Escape Tunnel ; Freon Cloud ; Scrap Barricade ; Light of the New Faith ; Survivor's Nose ; Patch Kit ; Rallying Cry ; Radioactive Touch ; Sermon of Ashes ; Scrap Drone ; Round of Meds ; Detox ; Spore Cloud ; Battery Shock ; Scrap Sentinel ; Garage Surgery ; Tank Explosion ; Desert Miracle",
    tecnicas: "Pipe Strike ; Rebar Spear ; Savage Charge ; Swinging Chain ; Sledgehammer Blow ; Desert Fury ; Bumper Strike ; Rusty Knife ; Crossbow Shot ; Ambush Strike ; Scope Shot ; End of the Line ; Knife in the Dust",
  },

  "londres-vapor": {
    atributoMagia: "Pressure",
    racas: [
      ["Londoner", "Londoner of any social class"],
      ["Boiler Engineer", "Boiler engineer or northern miner"],
      ["Eccentric Aristocrat", "From an old, eccentric aristocratic family"],
      ["Street Informant", "Street urchin, informant or postman"],
      ["Dockside Pugilist", "Dockworker or underground prizefighter"],
    ],
    classes: [
      ["Colonial Veteran", "Former colonial soldier, constable or pugilist"],
      ["Amateur Detective", "Reformed burglar, amateur detective or journalist"],
      ["Inventor", "Inventor or spiritualist of strange science"],
      ["Neighborhood Doctor", "Doctor, nurse or parish vicar"],
    ],
    magias: "Ether Grenade ; Galvanic Glove ; Extending Arm ; Air Darts ; Gas Flamethrower ; Armored Umbrella ; Chloroform Handkerchief ; Spring Boots ; Caloric Ray ; Steam Curtain ; Night Monocle ; Boiler Bomb ; Voltaic Arc ; Ether Damper ; Refrigeration Blast ; Pneumatic Tube ; Cooling Breath ; Cast-Iron Wall ; Magnesium Light ; Vicar's Counsel ; Antiseptic Dressing ; Smelling Salts ; Dose of Arsenic ; Sunday Sermon ; Automatic Cane ; Medicinal Steam ; Restorative Tonic ; Séance Spirits ; Galvanic Revival ; Guardian Automaton ; Modern Surgery ; Pillar of Lit Gas ; Universal Elixir",
    tecnicas: "Pugilist's Jab ; Thrown Cane ; Bayonet Charge ; Cane Twirl ; Wrench Blow ; Ring Fury ; Knockout ; Sword Cane ; Pocket Revolver ; Strike in the Fog ; Marksman's Aim ; Master Stroke ; Blade in the Mist",
  },

  olimpo: {
    atributoMagia: "Favor",
    racas: [
      ["Mortal", "Greek mortal or demigod of uncertain origin"],
      ["Child of the Forge", "Descends from the smiths who helped Hephaestus"],
      ["Child of a Nymph", "Son or daughter of a nymph of the woods and rivers"],
      ["Arcadian Shepherd", "Shepherd of Arcadia, clever and swift"],
      ["Cyclops Blood", "Descends from giants or from a cyclops"],
    ],
    classes: [
      ["Hoplite", "Hoplite, athlete or hero of many trials"],
      ["Favored of Hermes", "Thief and trickster under the protection of Hermes"],
      ["Initiate of the Mysteries", "Island sorceress or initiate of the mysteries"],
      ["Temple Priest", "Priest of a god, with the god's blessings"],
    ],
    magias: "Breath of Boreas ; Spark of Zeus ; Breath of Aeolus ; Arrows of Artemis ; Flames of Hestia ; Aegis of Athena ; Favor of Hypnos ; Sandals of Hermes ; Ray of Helios ; Helm of Hades ; Gaze of the Owl ; Fire of Hephaestus ; Thunderbolt of Zeus ; Word of Hecate ; Winter of Demeter ; Path of Iris ; Breath of Tartarus ; Cyclopean Wall ; Fire of Apollo ; Whisper of the Muse ; Touch of Asclepius ; Paean's Song ; Touch of Thanatos ; Blessing of Olympus ; Spear of Athena ; Hymn of Apollo ; Balm of Hygieia ; Shades of the Heroes ; Return from the Styx ; Bronze Guardian ; Hands of Asclepius ; Fire of Olympus ; Nectar of the Gods",
    tecnicas: "Hoplite Strike ; Javelin Throw ; Phalanx Charge ; Discus Spin ; Blow of Heracles ; Fury of Ares ; Strike of the Titans ; Cunning of Hermes ; Hidden Arrow ; Ulysses's Trick ; Orion's Aim ; Cut of the Fates ; Blade of Nyx",
  },

  "saga-viking": {
    atributoMagia: "Rune Power",
    racas: [
      ["Child of Midgard", "Norseman of Midgard, the world of men"],
      ["Forge Dwarf", "Dwarf of the underground forges"],
      ["Light Elf", "Elf of the light or of the woods, of cold beauty"],
      ["Island Folk", "Small folk of the islands, fishers and storytellers"],
      ["Giant Blood", "Someone with giant's blood in their veins"],
    ],
    classes: [
      ["Berserker", "Clan warrior, berserker or shieldmaiden"],
      ["Raider", "Hunter, explorer or raider of the coasts"],
      ["Rune Skald", "Rune skald or seer's apprentice"],
      ["Clan Priest", "Priest of a Norse god"],
    ],
    magias: "Breath of Niflheim ; Touch of Thor ; Rune of Reach ; Runic Arrows ; Breath of Surtr ; Rune of the Shield ; Winter Sleep ; Wolf Step ; Ember Dart ; Cloak of Mist ; Raven Eyes ; Fire of Muspelheim ; Fury of Thor ; Broken Rune ; Fimbulwinter ; Bifrost Bridge ; Breath of the Jotun ; Runestone Wall ; Light of Baldur ; Counsel of the Norns ; Song of Eir ; Breath of Eir ; Touch of Hel ; Blessing of Odin ; Axe of the Valkyries ; Mead Song ; Idun's Apple ; Warriors of Valhalla ; Call of Valhalla ; Wolf of Odin ; Rune of Life ; Pyre of the Gods ; Gift of Frigg",
    tecnicas: "Axe Strike ; Clan Spear ; Berserker Charge ; Wheel of Axes ; Shield Strike ; Jarl's Fury ; Ragnarök Strike ; Raider's Knife ; Hunter's Arrow ; Loki's Strike ; Arrow of Ullr ; Fenrir's Strike ; Blade of the Long Night",
  },

  samurais: {
    atributoMagia: "Ki",
    racas: [
      ["Common Folk", "Ordinary people of any station"],
      ["Mountain Swordsmith", "Swordsmith of the mountains, short and strong"],
      ["Kitsune Blood", "Descends from kitsune or forest spirits"],
      ["Road Messenger", "Servant, messenger or traveling performer"],
      ["Oni Blood", "Descends from oni, large and red-skinned"],
    ],
    classes: [
      ["Samurai", "Samurai, ronin or warrior nun"],
      ["Shinobi", "Shinobi, thief or dice player"],
      ["Onmyoji", "Talisman sorcerer and reader of omens"],
      ["Temple Monk", "Shinto priest or Buddhist monk"],
    ],
    magias: "Frost Talisman ; Thunder Seal ; Spirit Hand ; Paper Cranes ; Fan of Fire ; Sacred Barrier ; Spirit's Lullaby ; Crane Steps ; Fire Arrow ; Mist Step ; Fox Eyes ; Flaming Talisman ; Wrath of Raijin ; Nullifying Seal ; Breath of the Yuki-onna ; Torii Portal ; Mountain Wind ; Castle Wall ; Shrine Flame ; Favorable Omen ; Healing Prayer ; Healing Mantra ; Cursed Touch ; Blessing of the Kami ; Blade of the Kami ; Healing Sutra ; Purifying Tea ; Ancestral Spirits ; Return of the Soul ; Komainu Guardian ; Healing Needles ; Pillar of the Sun ; Grace of Amaterasu",
    tecnicas: "Descending Cut ; Yari Throw ; Tiger's Advance ; Circular Cut ; Tetsubo Blow ; Spirit of the Ronin ; Single Cut ; Hidden Kunai ; Blowgun ; Shadow Strike ; Longbow Arrow ; Silent Touch ; Blade of the Moon",
  },

  "lendas-brasil": {
    atributoMagia: "Enchantment",
    racas: [
      ["Backlander", "Backlander, coast dweller, river dweller or city folk"],
      ["Prospector", "Short, stubborn prospector, hard as stone"],
      ["Enchanted One", "Has the enchanted blood of the river or the forest"],
      ["Market Kid", "Clever kid, errand girl or market vendor"],
      ["Werewolf's Child", "Giant cowhand, werewolf's child or burly capoeirista"],
    ],
    classes: [
      ["Capoeirista", "Cowhand, capoeirista or brave soldier"],
      ["Trickster", "Street trickster, hunter or river smuggler"],
      ["Herb Sorcerer", "Folk healer who knows the secrets of herbs"],
      ["Prayer Healer", "Prayer healer, devotee of a saint or shaman's apprentice"],
    ],
    magias: "Breath of the Minuano ; Electric Eel Shock ; Saci's Hand ; Enchanted Slingshot ; Ember Hands ; Protective Charm ; Lullaby ; Curupira's Trail ; Fire of the Headless Mule ; Whirlwind ; Owl Eye ; Fire of the Boitatá ; Thunderbolt of Tupã ; Undo the Evil Eye ; Rain of Stones ; Door to the Enchanted Realm ; Cold Snap ; Wattle-and-Daub Wall ; Light of the Saint ; Luck Charm ; Folk Blessing ; Strong Prayer ; Evil Eye ; Saint's Blessing ; Enchanted Machete ; Litany of Healing ; Herbal Bottle ; Spirits of the Forest ; Back from Beyond ; Guardian Jaguar ; Shaman's Herb ; St. John's Bonfire ; Miracle of the Saint",
    tecnicas: "Machete Strike ; Javelin Throw ; Cowhand's Run ; Half-Moon Kick ; Headbutt ; Fury of the Cangaço ; Stingray Tail ; Leg Sweep ; Ambush Shot ; Knife Slash ; Hunter's Aim ; Trickster's Strike ; Razor in the Shadow",
  },

  "misterio-mansao": {
    atributoMagia: "Wit",
    racas: [
      ["Guest", "Anyone at all: guest, heir or visitor"],
      ["Meticulous Butler", "Short, meticulous butler or cook"],
      ["Blue Blood", "Aristocrat from an old, cold family"],
      ["Forgotten Nephew", "Maid, messenger or the family's forgotten nephew"],
      ["Bodyguard", "Chauffeur, bodyguard or former boxer"],
    ],
    classes: [
      ["Former Officer", "Former officer, bodyguard or off-duty policeman"],
      ["Jewel Thief", "Journalist, jewel thief or private detective"],
      ["Amateur Chemist", "Chemist, medium or crime novelist"],
      ["Family Doctor", "Family doctor, vicar or nurse"],
    ],
    magias: "Siphon Jet ; Doorbell Wire ; Stage Trick ; Billiard Balls ; Lighter and Brandy ; Silver Tray ; Sleeping Powder in the Tea ; Hurried Steps ; Fireplace Ember ; Lights Out ; Trained Eye ; Shattered Lamp ; Generator Failure ; Brilliant Deduction ; Crystal Chandelier ; Secret Passage ; Breath of the Cellar ; Toppled Bookcase ; Chapel Candle ; Sharp Intuition ; Doctor's Bag ; Sip of Brandy ; Drop of Poison ; A Toast to All ; Suit of Armor in the Hall ; Chamomile Tea ; Antidote ; Ghosts of the House ; Coming Around ; Guard Dog ; Kitchen Surgery ; Library Fire ; Miraculous Recovery",
    tecnicas: "Poker Strike ; Thrown Candlestick ; Rush down the Hall ; Cane Strike ; Candelabra Blow ; Colonel's Fury ; Marble Bust ; Letter Opener ; Muffled Shot ; Push down the Stairs ; Clean Shot ; Fatal Blow ; Knife in the Dark",
  },

  "ultimos-de-pe": {
    atributoMagia: "Stamina",
    racas: [
      ["Ordinary Person", "Anyone who is still standing"],
      ["Trucker", "Someone short and stocky, a mechanic or a trucker"],
      ["Athlete", "Athlete or runner, nimble and with keen senses"],
      ["Delivery Kid", "Teenager or bike courier who hides well"],
      ["Big Guy", "Bouncer, fighter or burly firefighter"],
    ],
    classes: [
      ["Front Line", "Police officer, soldier or fighter"],
      ["Scout", "Courier, thief or scout who always finds a way"],
      ["Improviser", "Chemistry student who improvises traps"],
      ["First Responder", "Nurse, doctor, priest or pastor"],
    ],
    magias: "Fire Extinguisher ; Stun Gun ; Hooked Pole ; Slingshot ; Homemade Flamethrower ; Car Door ; Sedative ; Desperate Run ; Signal Flare ; Smoke Grenade ; Headlamp ; Molotov Cocktail ; High-Voltage Cable ; Plan B ; Dry Ice ; Escape Route ; Liquid Nitrogen ; Barricade ; Improvised Torch ; Survival Tip ; First Aid ; Cry of Courage ; Contaminated Syringe ; Speech of Hope ; Trained Dog ; Shared Medicine ; Antibiotic ; Wire Fence ; CPR ; Lookout in the Tower ; Emergency Stitches ; Gas Tank ; Field Hospital",
    tecnicas: "Baseball Bat Swing ; Thrown Rebar ; Shield Charge ; Machete Spin ; Sledgehammer Blow ; Desperate Fury ; Firefighter's Axe ; Silent Knife ; Crossbow Shot ; Blow from Behind ; Headshot ; Silent Strike ; Blade in the Dark",
  },

  "herois-mascarados": {
    atributoMagia: "Energy",
    racas: [
      ["No Powers", "No powers: just training, courage and gadgets"],
      ["Dense Body", "Dense, super-strong body from a chemical accident"],
      ["Dimensional Visitor", "Power from another dimension, with a striking look"],
      ["Miniature", "Shrinks or goes unnoticed, very nimble"],
      ["Armored Mutant", "Super-strong with tough skin from a mutation"],
    ],
    classes: [
      ["Brawler", "Street brawler or ex-soldier who can take a hit"],
      ["Vigilante", "Acrobatic vigilante or masked detective"],
      ["Energy Controller", "Controls energy, is a genius inventor or a mystic"],
      ["Protector", "Healer and generator of protective fields"],
    ],
    magias: "Freezing Blast ; Electric Touch ; Telekinesis ; Homing Blasts ; Hands of Fire ; Protective Field ; Paralyzing Touch ; Super Jump ; Heat Ray ; Short Teleport ; Heightened Sense ; Energy Blast ; Electric Discharge ; Power Nullifier ; Sudden Blizzard ; Dimensional Portal ; Arctic Breath ; Concrete Wall ; Ray of Light ; Telepathic Support ; Healing Touch ; Healing Pulse ; Draining Touch ; Aura of Courage ; Light Construct ; Healing Wave ; Purification ; Shock Aura ; Second Wind ; Holographic Guardian ; Regeneration ; Plasma Column ; Total Cure",
    tecnicas: "Super Punch ; Thrown Baton ; Flying Charge ; Sweeping Spin ; Seismic Punch ; Heroic Fury ; Final Blow ; Acrobatic Strike ; Hidden Dart ; Shadow Attack ; Perfect Aim ; Knockout Blow ; Baton in the Shadows",
  },

  "contos-sombrios": {
    atributoMagia: "Spell",
    racas: [
      ["Woodcutter's Child", "Child of a woodcutter, of a miller, or a runaway princess"],
      ["Mountain Dwarf", "One of the dwarves of the mountain mines"],
      ["Fair Folk", "A creature of the fair folk living among humans"],
      ["Tom Thumb", "Brave little tailor or folk no bigger than a thumb"],
      ["Ogre's Child", "Child of an ogre or a troll, shunned by the village"],
    ],
    classes: [
      ["Returning Soldier", "Soldier back from the war, hunter or woodcutter"],
      ["Clever Thief", "Clever thief or fairground cheat"],
      ["Witch's Apprentice", "Witch's apprentice or reader of a forbidden book"],
      ["Pilgrim", "Convent sister, pilgrim or healer"],
    ],
    magias: "Snow's Kiss ; Flint Spark ; Help of the Little Birds ; Enchanted Needles ; Dragon's Breath ; Enchanted Cloak ; Enchanted Spindle ; Seven-League Boots ; Magic Tinderbox ; Vanish into the Woods ; Wolf Eyes ; Witch's Oven ; Giant's Lightning ; Spell Breaking ; Eternal Winter ; Magic Mirror ; Breath of the North ; Wall of Thorns ; Candlelight ; Fairy's Counsel ; Water from the Fountain of Life ; Healing Tear ; Poisoned Apple ; Pilgrim's Blessing ; Enchanted Sword ; Convent Song ; Woodland Herb ; Guardian Ravens ; Awakening Kiss ; Loyal Wolf ; Healer's Remedy ; Fire from the Sky ; Fairy Godmother's Grace",
    tecnicas: "Axe Chop ; Thrown Axe ; Hunter's Charge ; Woodcutter's Spin ; Club Blow ; Tailor's Courage ; Seven at One Blow ; Fox's Trick ; Sling Stone ; Big Bad Wolf's Strike ; Hunter's Arrow ; Midnight Cut ; Blade of the Woods",
  },

  "tavola-redonda": {
    atributoMagia: "Grace",
    racas: [
      ["Briton", "Briton, Saxon or descendant of Romans"],
      ["Barrow Keeper", "Smith of the hills or keeper of barrows"],
      ["Child of Avalon", "Of the fair folk, from Avalon or the hollow hills"],
      ["Page", "Page, court jester or minstrel"],
      ["Northern Wildling", "Giant's child or wild warrior of the north"],
    ],
    classes: [
      ["Knight", "Knight or squire in search of glory"],
      ["Spy Minstrel", "Hunter or minstrel who hears more than he sings"],
      ["Druid", "Merlin's apprentice or druid of the groves"],
      ["Grail Pilgrim", "Monk, nun or pilgrim in search of the Grail"],
    ],
    magias: "Breath of Winter ; Thunder's Touch ; Fairy Hand ; Mistletoe Arrows ; Druidic Flame ; Blessing of the Lady of the Lake ; Mist of Avalon ; Stag's Step ; Sunbeam ; Fairy Step ; Merlin's Gaze ; Dragon Fire ; Lightning of Taranis ; Disenchantment ; Northern Storm ; Hollow Hill ; Breath of Ice ; Circle of Stones ; Sacred Fire ; Vision of the Grail ; Monk's Touch ; Pilgrim's Prayer ; Morgana's Curse ; Blessing of Camelot ; Sword of Sacred Light ; Canticle of the Nuns ; Holy Water ; Guardian Angels ; Miracle of the Chalice ; Spectral Knight ; Balm of Avalon ; Wrath of the Heavens ; Light of the Grail",
    tecnicas: "Sword Strike ; Thrown Spear ; Jousting Charge ; Sword Twirl ; Mace Blow ; Lancelot's Fury ; King's Strike ; Hidden Dagger ; Arrow from the Woods ; Mordred's Betrayal ; Archer's Arrow ; Final Stroke ; Blade of the Mists",
  },
};

const lista = (s) => s.split(" ; ").map((x) => x.trim());

/**
 * Nomes de um tema em inglês, no formato do contrato, montados sobre os nomes em português (`pt`,
 * de nomes-temas.js: dá as chaves mecânicas e a ordem). Tema sem tradução: null.
 */
function montarEn(id, pt) {
  const d0 = DADOS[id];
  if (!d0 || !pt) return null;
  // leva 25: os nomes novos (nomes-leva25.js) vão no fim das listas, na mesma ordem do português
  const L = require("./nomes-leva25").emIngles(id);
  const d = { ...d0, racas: [...d0.racas, ...L.racas], classes: [...d0.classes, ...L.classes],
    magias: `${d0.magias} ; ${L.magias}`, tecnicas: `${d0.tecnicas} ; ${L.tecnicas}` };
  const par = (mec, [nome, frase], sufixo) => [mec, { nome, descricao: frase.includes("(") ? frase : `${frase} ${sufixo}` }];
  const magias = lista(d.magias), tecnicas = lista(d.tecnicas);
  const chavesM = Object.keys(pt.magias), chavesT = Object.keys(pt.tecnicas);
  if (magias.length !== chavesM.length || tecnicas.length !== chavesT.length) throw new Error(`nomes-temas-en: ${id} fora de ordem`);
  return Object.freeze({
    racas: Object.freeze(Object.fromEntries(RACAS.map((mec, i) => par(mec, d.racas[i], SUFIXO_RACA(mec))))),
    classes: Object.freeze(Object.fromEntries(CLASSES.map((mec, i) => par(mec, d.classes[i], SUFIXO_CLASSE[mec])))),
    magias: Object.freeze(Object.fromEntries(chavesM.map((k, i) => [k, magias[i]]))),
    tecnicas: Object.freeze(Object.fromEntries(chavesT.map((k, i) => [k, tecnicas[i]]))),
    atributoMagia: d.atributoMagia,
  });
}

module.exports = { DADOS_EN: DADOS, MECANICO, montarEn };
