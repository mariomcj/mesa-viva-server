/**
 * Como o app anima cada golpe e cada magia (leva 21). Só escolhe o desenho: não muda regra nenhuma.
 *
 * - `formaDoGolpe`: a forma do ataque do jogador, pelo nome mostrado no tema ("Rifle") e pelo nome mecânico
 *   ("Arco longo"). Corpo a corpo: lamina, pesada, estocada, chicote, punho, garra, mordida, giro.
 *   À distância: flecha, virote, arremesso, pedra, tiro. Magia: orbe, misseis, bola, relampago, raio, toque,
 *   queda, cone, espiritual.
 * - `golpeDoInimigo`: tipo e forma do ataque do inimigo, pelo tipo da criatura e pelo nome.
 * - `efeitoDaMagia`: o desenho das magias sem ataque (cura, bencao, escudo, sono, contramagica, teleporte, magia).
 *
 * App antigo (0.2.9) ignora `forma` e `efeito`: continua com o desenho de antes.
 */

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const tem = (texto, re) => re.test(texto);

const FORMAS = {
  corpo: ["lamina", "pesada", "estocada", "chicote", "punho", "garra", "mordida", "giro"],
  distancia: ["flecha", "virote", "arremesso", "pedra", "tiro"],
  magia: ["orbe", "misseis", "bola", "relampago", "raio", "toque", "queda", "cone", "espiritual"],
};
const EFEITOS = ["cura", "bencao", "escudo", "sono", "contramagica", "teleporte", "magia"];

const RE = {
  tiro: /\b(pistola|rifle|fuzil|revolver|espingarda|escopeta|metralhadora|blaster|laser|canhao|arma de fogo|carabina|submetralhadora|disruptor|phaser|plasma|bacamarte|mosquete|garrucha|pistol|gun|shotgun)\b/,
  virote: /\b(besta|balestra|crossbow|virote)\b/,
  pedra: /\b(funda|estilingue|atiradeira|pedra|sling)\b/,
  arremesso: /\b(adaga|punhal|faca|machadinha|martelo leve|dardo|azagaia|lanca|tridente|shuriken|estrela|bumerangue|kunai|arremesso|arremessa|dagger|knife|javelin)\b/,
  giro: /\b(giratori[oa]|giro|rodopio|redemoinho)\b/,
  chicote: /\b(chicote|acoite|corrente|whip)\b/,
  punho: /\b(punho|soco|murro|chute|pontape|cabecada|desarmad[oa]|socoes|luva de combate|manoplas?|palma|rajada de golpes|golpe atordoante|mao aberta|fist|punch|kick|palm)\b/,
  garra: /\b(garras?|unhas?|claws?|arranh)/,
  mordida: /\b(mordida|morde|presas?|dentes|bite|fangs?)\b/,
  estocada: /\b(lanca|pique|tridente|azagaia|rapieira|florete|estoque|baioneta|espeto|estocada|investida|spear|rapier)\b/,
  pesada: /\b(machado|martelo|maca|malho|mangual|clava|porrete|picareta|bordao|cajado|alabarda|marreta|tacape|golpe esmagador|esmag|axe|hammer|mace|club|staff|maul)\b/,
};

const RE_MAGIA = {
  misseis: /\b(misseis|missil|dardos? mag|dardos? de energia|setas? mag)/,
  bola: /\b(bola de fogo|bola|esfera|meteoro|fireball|granada|grenade)\b/,
  relampago: /\b(relampago|trovao|tempestade eletrica|lightning)\b/,
  raio: /\b(raio|feixe|rajada|canhao|ray|beam|cannon)\b/,
  queda: /\b(chama sagrada|coluna|tempestade de gelo|granizo|chuva|cai do ceu|desce do alto|julgamento)\b/,
  cone: /\b(maos flamejantes|cone|sopro|leque|onda)\b/,
  espiritual: /\b(arma espiritual|guardiao|espiritos?|espectral)\b/,
  toque: /\b(toque|infligir|mao|maos|touch)\b/,
};

/** Forma do ataque do jogador. `exibido`: o nome que o jogador vê (tema); `nome`: o mecânico. */
function formaDoGolpe({ nome = "", exibido = "", alcance = "corpo", magia = false } = {}) {
  const textos = [chave(exibido), chave(nome)].filter(Boolean);
  if (magia) {
    // a magia do catálogo manda (o efeito é dela); o nome do tema desempata as inventadas
    for (const t of [...textos].reverse()) {
      for (const f of ["misseis", "bola", "relampago", "queda", "cone", "espiritual", "raio", "toque"]) if (tem(t, RE_MAGIA[f])) return f;
    }
    return alcance === "corpo" ? "toque" : "orbe";
  }
  if (alcance === "distancia") {
    for (const t of textos) {
      for (const f of ["tiro", "virote", "pedra"]) if (tem(t, RE[f])) return f;
      if (tem(t, /\b(arco|flecha|bow|arrow)\b/)) return "flecha";
      if (tem(t, RE.arremesso)) return "arremesso";
    }
    return "flecha";
  }
  for (const t of textos) {
    for (const f of ["giro", "chicote", "punho", "garra", "mordida", "estocada", "pesada"]) if (tem(t, RE[f])) return f;
  }
  return "lamina";
}

const RE_INIMIGO = {
  mordida: /\b(lob[oa]s?|cao|caes|cachorr|chacal|hiena|rato|ratazana|serpente|cobra|vibora|jiboia|naja|tubarao|crocodilo|jacare|morcego|lagart|aranha|vampiro|zumbi|piranha|sanguessuga|verme|minhoca|wolf|dog|rat|snake|spider|bat|zombie|shark)/,
  garra: /\b(urso|tigre|leao|leoa|pantera|onca|felino|gato|grifo|harpia|dragao|drag[oa]|draco|wyvern|serpe|fera|besta-fera|monstro|demonio|diabo|ghoul|carnical|lobisomem|troll|quimera|manticora|gargula|abominacao|horror|criatura|bear|tiger|lion|dragon|demon|beast|monster|werewolf)/,
  tiro: /\b(robo|robot|droide|droid|android|androide|drone|atirador|pistoleiro|soldado|mercenario|policial|seguranca|ciborgue|cyborg|sentinela|torreta|mech|cacador de recompensas|agente|gangster|capanga|guard|soldier|gunner)/,
  virote: /\b(besteiro|balesteiro|crossbow)/,
  flecha: /\b(arqueir[oa]|arco|cacador|archer|ranger)/,
  magia: /\b(mago|maga|feiticeir|bruxa|bruxo|xama|necromante|cultista|sacerdote|sacerdotisa|lich|clerigo|druida|ilusionista|conjurador|encantador|sabio|oraculo|wizard|witch|sorcer|shaman|necromancer|cultist|priest|mage)/,
  pesada: /\b(gigante|golem|ogro|troll|minotauro|bruto|brutamontes|ciclope|giant|brute)/,
  punho: /\b(monge|lutador|boxeador|pugilista|brawler|monk)/,
};

/** Tipo (corpo/distancia/magia) e forma do ataque de um inimigo, pela criatura (tipo e nome) e pelo alcance. */
function golpeDoInimigo(inimigo = {}) {
  const t = chave(`${inimigo.tipo || ""} ${inimigo.nome || ""}`);
  const longe = inimigo.alcance === "distancia";
  if (longe) {
    if (tem(t, RE_INIMIGO.magia)) return { tipo: "magia", forma: "orbe" };
    if (tem(t, RE_INIMIGO.tiro)) return { tipo: "distancia", forma: "tiro" };
    if (tem(t, RE_INIMIGO.virote)) return { tipo: "distancia", forma: "virote" };
    if (tem(t, RE_INIMIGO.mordida) && tem(t, /aranha|spider/)) return { tipo: "distancia", forma: "orbe" };   // teia/veneno cuspido
    if (tem(t, RE_INIMIGO.flecha)) return { tipo: "distancia", forma: "flecha" };
    return { tipo: "distancia", forma: tem(t, /\b(goblin|kobold|bandido|pirata|selvagem)\b/) ? "arremesso" : "flecha" };
  }
  if (tem(t, RE_INIMIGO.mordida)) return { tipo: "corpo", forma: "mordida" };
  if (tem(t, RE_INIMIGO.garra)) return { tipo: "corpo", forma: "garra" };
  if (tem(t, RE_INIMIGO.pesada)) return { tipo: "corpo", forma: "pesada" };
  if (tem(t, RE_INIMIGO.punho)) return { tipo: "corpo", forma: "punho" };
  if (tem(t, RE_INIMIGO.magia)) return { tipo: "corpo", forma: "toque" };
  return { tipo: "corpo", forma: "lamina" };
}

/** Do que o alvo é feito, só para o som do golpe: "osso" (também pedra e madeira), "metal" ou "" (carne e couro). */
const RE_MATERIAL = {
  osso: /\b(esquelet|skelet|caveir|ossada|lich\b|draugr|gargul|gargoyle|treant|arvore|espantalho|estatua|statue|pedra|rocha|stone)/,
  metal: /\b(robo|robot|droide|droid|android|androide|drone|automato|automaton|constructo|ciborgue|cyborg|torreta|turret|mech|tanque|cavaleir|knight|armadura|armou?r|paladin|templari|blindad|couracad|ferro\b|aco\b|bronze|metal|iron|steel|legionari|centuriao|gladiador)/,
};
function materialDoInimigo(inimigo = {}) {
  const t = chave(`${inimigo.tipo || ""} ${inimigo.nome || ""}`);
  if (tem(t, RE_MATERIAL.osso)) return "osso";
  if (tem(t, RE_MATERIAL.metal)) return "metal";
  return tem(t, /\bgolem/) && !tem(t, /\b(carne|flesh|barro|clay)\b/) ? "osso" : "";
}
/** O golpe com o material de quem recebe (o app antigo não lê o campo). */
const comMaterial = (golpe, material) => (material ? { ...golpe, material } : golpe);

const EFEITO_POR_NOME = [
  // leva 25: Engrenagem Protetora, Armadura Infundida, Defesa Paciente, Rede de Aço, Bomba de Fumaça, Infundir Arma, Passo do Vento
  [/\b(escudo|muralha|parede|barreira|protecao|armadura mag|shield|wall|engrenagem protetora|armadura infundida|defesa paciente)\b/, "escudo"],
  [/\b(rede de aco|bomba de fumaca|net|smoke)\b/, "contramagica"],
  [/\b(infundir arma|passo do vento|integridade corporal)\b/, "bencao"],
  [/\b(sono|dormir|sonolent|sleep)\b/, "sono"],
  [/\b(contramagica|dissipar|anular|counterspell|dispel)\b/, "contramagica"],
  [/\b(bencao|orientacao|passos longos|visao|restauracao|heroismo|ajuda|graca|bless|guidance)\b/, "bencao"],
];

/** Desenho de uma magia sem ataque (cura ou utilidade). `m`: a magia da ficha ou do catálogo (com `teleporte`, se houver). */
function efeitoDaMagia(m = {}, catalogo = null) {
  if (m.tipo === "cura") return "cura";
  if (m.teleporte || catalogo?.teleporte) return "teleporte";
  const n = chave(m.nome);
  for (const [re, e] of EFEITO_POR_NOME) if (tem(n, re)) return e;
  return "magia";
}

module.exports = { formaDoGolpe, golpeDoInimigo, materialDoInimigo, comMaterial, efeitoDaMagia, FORMAS, EFEITOS };
