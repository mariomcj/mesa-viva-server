/**
 * Ícones gerados pela IA, guardados no servidor e reaproveitados por todas as mesas.
 *
 * - Inimigos: um ícone por tipo de criatura em cada tema ("classico:goblin"). Quando um combate começa sem o ícone,
 *   ele é gerado em segundo plano (o app mostra as iniciais até chegar). Limite por dia (ICONES_POR_DIA, padrão 40);
 *   ICONES_INIMIGOS=0 desliga. Se já existe o ícone de uma criatura com a mesma aparência, ele serve e nada é gerado. Uma biblioteca dos tipos mais comuns é feita de uma vez por tool/gerar-icones.js.
 * - Itens: feitos de uma vez pelo mesmo script (2 versões para escolher) e servidos em /icones/itens/<nome>.png.
 *
 * A imagem da IA (1024 × 1024, ~1,5 MB) é reduzida para 192 × 192 (imagem-pequena.js) antes de ir para o app.
 */
const fs = require("fs");
const path = require("path");
const { reduzirPng } = require("./imagem-pequena");
const { figuraDoInimigo } = require("./figura3d");

const LADO = 192;

const semAcento = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
/** "Lágrima da fênix" → "lagrima-da-fenix" (o app calcula o mesmo nome para achar o ícone do item). */
function slug(s) {
  return semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

/** Tipo da criatura: o que o Mestre mandou em "tipo"; senão o nome sem o número ("Goblin 2" → "Goblin"). */
function tipoDoInimigo(i) {
  const t = String(i?.tipo || "").trim();
  if (t) return t;
  return String(i?.nome || "Inimigo").replace(/\s+(\d+|[A-Z])$/, "").trim() || "Inimigo";
}
const chaveDoInimigo = (temaId, i) => `${temaId || "classico"}:${slug(tipoDoInimigo(i)) || "inimigo"}`;

/** O que a criatura parece ("c:lobo", "h:humano:mago"): tipos com a mesma aparência podem dividir o ícone. "" sem figura. */
function aparenciaDe(tipo) {
  const f = figuraDoInimigo({ tipo, nome: tipo });
  return f?.criatura ? `c:${f.criatura}` : f?.raca ? `h:${f.raca}:${f.classe || ""}` : "";
}

function promptDoInimigo(tema, i) {
  const tipo = tipoDoInimigo(i);
  const nome = String(i?.nome || tipo).replace(/\s+\d+$/, "");
  const estilo = tema?.estiloImagem || "pintura digital de fantasia, estilo de ilustração de livro de RPG";
  return `Ícone de inimigo para um jogo de RPG: retrato em busto de ${nome}${nome.toLowerCase() !== tipo.toLowerCase() ? ` (${tipo})` : ""}, `
    + `olhando para a frente, ameaçador. ${estilo}. Enquadramento centralizado e fechado no rosto e nos ombros, fundo escuro liso, `
    + "sem texto, sem letras, sem moldura, sem bordas, imagem quadrada.";
}

/**
 * Itens comuns sem catálogo (o Mestre os cria pelo nome: "Tocha", "Corda de cânhamo", "Rubi lascado"…): o app acha o
 * ícone por uma palavra do nome, em português ou inglês, antes de cair no genérico do tipo. A mesma lista está no app
 * (app/lib/servicos/icones.dart, ICONES_POR_PALAVRA): ao mudar aqui, mude lá.
 * `slug` é o arquivo; os que começam com "generico-" ou "bolsa-de-ouro" já existem e só ganham palavras.
 */
const ITENS_COMUNS = [
  { slug: "joia-rubi", descricao: "um rubi vermelho lapidado, joia de forja", palavras: ["rubi", "ruby"] },
  { slug: "joia-safira", descricao: "uma safira azul lapidada, joia de forja", palavras: ["safira", "sapphire"] },
  { slug: "joia-topazio", descricao: "um topázio amarelo lapidado, joia de forja", palavras: ["topazio", "topaz"] },
  { slug: "joia-esmeralda", descricao: "uma esmeralda verde lapidada, joia de forja", palavras: ["esmeralda", "emerald"] },
  { slug: "joia-diamante", descricao: "um diamante branco brilhante, joia de forja", palavras: ["diamante", "diamond"] },
  { slug: "joia-onix", descricao: "um ônix negro polido, joia de forja", palavras: ["onix", "onyx"] },
  { slug: "tocha", descricao: "uma tocha de madeira acesa", palavras: ["tocha", "tochas", "archote", "torch", "torches"] },
  { slug: "corda", descricao: "um rolo de corda de cânhamo", palavras: ["corda", "cordas", "rope"] },
  { slug: "mochila", descricao: "uma mochila de couro de aventureiro", palavras: ["mochila", "backpack", "pack"] },
  { slug: "racao", descricao: "rações de viagem: pão, queijo e carne seca embrulhados", palavras: ["racao", "racoes", "provisoes", "comida", "rations", "provisions", "food"] },
  { slug: "cantil", descricao: "um cantil de couro com tampa", palavras: ["cantil", "odre", "waterskin", "canteen"] },
  { slug: "grimorio", descricao: "um grimório de capa de couro com runas", palavras: ["grimorio", "spellbook", "grimoire"] },
  { slug: "simbolo-sagrado", descricao: "um símbolo sagrado de prata num cordão", palavras: ["simbolo sagrado", "holy symbol"] },
  { slug: "ferramentas-de-ladrao", descricao: "um estojo de gazuas e ferramentas de ladrão", palavras: ["ferramentas de ladrao", "gazua", "gazuas", "thieves tools", "lockpick", "lockpicks"] },
  { slug: "kit-de-cura", descricao: "uma bolsa de curandeiro com ervas e bandagens", palavras: ["kit de cura", "kit de curandeiro", "kit medico", "kit de herbalismo", "healer s kit", "herbalism kit"] },
  { slug: "erva", descricao: "um ramo de ervas medicinais", palavras: ["erva", "ervas", "raiz", "herb", "herbs"] },
  { slug: "saco-de-dormir", descricao: "um saco de dormir enrolado e amarrado", palavras: ["saco de dormir", "cobertor", "bedroll", "blanket"] },
  { slug: "lanterna", descricao: "uma lanterna de ferro com vidro", palavras: ["lanterna", "lamparina", "lantern", "lamp"] },
  { slug: "pederneira", descricao: "uma pederneira e um pedaço de aço para fazer fogo", palavras: ["pederneira", "isqueiro", "tinderbox", "flint"] },
  { slug: "vela", descricao: "uma vela de cera acesa", palavras: ["vela", "velas", "candle", "candles"] },
  { slug: "mapa", descricao: "um mapa antigo de pergaminho dobrado", palavras: ["mapa", "map"] },
  { slug: "livro", descricao: "um livro antigo de capa gasta", palavras: ["livro", "tomo", "diario", "book", "tome", "journal"] },
  { slug: "carta", descricao: "uma carta dobrada com lacre", palavras: ["carta", "bilhete", "letter", "note"] },
  { slug: "oleo", descricao: "um frasco de óleo de lamparina", palavras: ["oleo", "oil"] },
  { slug: "picareta", descricao: "uma picareta de mineiro", palavras: ["picareta", "pa", "pickaxe", "shovel"] },
  { slug: "espelho", descricao: "um pequeno espelho de mão de prata", palavras: ["espelho", "mirror"] },
  { slug: "orbe", descricao: "um orbe de cristal com brilho por dentro", palavras: ["orbe", "cristal", "orb", "crystal"] },
  { slug: "instrumento", descricao: "um alaúde de madeira", palavras: ["alaude", "flauta", "lira", "instrumento", "lute", "flute", "lyre", "instrument"] },
  { slug: "generico-chave", palavras: ["chave", "key"] },
  { slug: "generico-pergaminho", palavras: ["pergaminho", "scroll"] },
  { slug: "generico-joia", palavras: ["joia", "gema", "anel", "colar", "gem", "jewel", "ring", "necklace"] },
  { slug: "generico-municao", palavras: ["flecha", "flechas", "virote", "virotes", "arrow", "arrows", "bolt", "bolts"] },
  { slug: "bolsa-de-ouro", palavras: ["moeda", "moedas", "coin", "coins"] },
];

/** O ícone de um item comum pelo nome (o primeiro da lista com uma palavra do nome), ou null. */
function iconeComum(nome) {
  const s = `-${slug(nome)}-`;
  for (const it of ITENS_COMUNS) if (it.palavras.some((p) => s.includes(`-${slug(p)}-`))) return it.slug;
  return null;
}

function promptDoItem(nome, descricao = "") {
  return `Ícone de item para um jogo de RPG de fantasia: ${nome}${descricao ? ` (${descricao})` : ""}. `
    + "Um único objeto, realista, pintura digital detalhada, centralizado e inteiro, em leve ângulo de três quartos, "
    + "iluminação quente de tocha vinda de cima, fundo escuro liso quase preto, sem texto, sem letras, sem moldura, sem mãos, imagem quadrada.";
}

/**
 * `d`: { db, gerarImagem(prompt) → url | null, pasta (public), base() → endereço público do servidor,
 *        limiteDia, ligado, aoFicarPronto(codigo), baixar(url) → Buffer (testes) }.
 */
function criarIcones(d) {
  const { db } = d;
  const pasta = d.pasta || path.join(__dirname, "public");
  const limiteDia = Number.isFinite(d.limiteDia) ? d.limiteDia : 40;
  db.exec("CREATE TABLE IF NOT EXISTS icones (chave TEXT PRIMARY KEY, url TEXT NOT NULL, nome TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)");
  const memoria = new Map();
  const pendentes = new Set();
  const falhas = new Map();          // chave → quando falhou (tenta de novo depois de 10 min)

  function iconeDe(chave) {
    if (memoria.has(chave)) return memoria.get(chave);
    const url = db.prepare("SELECT url FROM icones WHERE chave = ?").get(chave)?.url || "";
    memoria.set(chave, url);
    return url;
  }
  function guardar(chave, url, nome) {
    db.prepare("INSERT INTO icones (chave, url, nome, t) VALUES (?, ?, ?, ?) ON CONFLICT (chave) DO UPDATE SET url = excluded.url, nome = excluded.nome, t = excluded.t")
      .run(chave, url, String(nome || "").slice(0, 60), Date.now());
    memoria.set(chave, url);
    parecidos = null;
  }
  /**
   * Ícone já pronto de uma criatura com a mesma aparência, para não gastar IA com cada tipo novo: "lobo atroz" usa o do
   * lobo, "cavaleiro renegado" o do mercenário do mesmo tema. Bicho e monstro servem de qualquer tema; gente, só do mesmo.
   */
  let parecidos = null;
  function iconeParecido(temaId, ini) {
    const a = aparenciaDe(tipoDoInimigo(ini));
    if (!a) return "";
    if (!parecidos) {
      parecidos = new Map();
      for (const l of db.prepare("SELECT chave, url, nome FROM icones WHERE chave NOT LIKE 'item:%' ORDER BY t").all()) {
        const b = aparenciaDe(l.nome || l.chave.split(":")[1].replace(/-/g, " ")), tema = l.chave.split(":")[0];
        if (!b || !l.url) continue;
        if (!parecidos.has(`${tema}|${b}`)) parecidos.set(`${tema}|${b}`, l.url);
        if (b[0] === "c" && !parecidos.has(b)) parecidos.set(b, l.url);
      }
    }
    return parecidos.get(`${temaId || "classico"}|${a}`) || parecidos.get(a) || "";
  }
  function geradosHoje() {
    const meiaNoite = new Date(); meiaNoite.setHours(0, 0, 0, 0);
    return db.prepare("SELECT COUNT(*) c FROM icones WHERE chave NOT LIKE 'item:%' AND t >= ?").get(meiaNoite.getTime()).c;
  }

  /** Lê os bytes da imagem que a IA devolveu: arquivo em public/images ou endereço remoto. */
  async function bytesDe(url) {
    if (d.baixar) return d.baixar(url);
    const m = String(url).match(/\/images\/([A-Za-z0-9_.-]+)$/);
    if (m && fs.existsSync(path.join(pasta, "images", m[1]))) return fs.readFileSync(path.join(pasta, "images", m[1]));
    if (!/^https?:\/\//.test(url)) return null;
    const ctl = new AbortController();
    const relogio = setTimeout(() => ctl.abort(), 20_000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    } finally { clearTimeout(relogio); }
  }

  /**
   * Gera uma imagem, reduz e grava em public/icones/<subpasta>/<arquivo>.png. Devolve o endereço público ou null.
   * Apaga o original grande que a IA deixou em public/images.
   */
  async function gerarArquivo(prompt, subpasta, arquivo) {
    const url = await d.gerarImagem(prompt);
    if (!url || String(url).startsWith("data:")) return null;       // sem créditos ou a IA falhou: não guarda a reserva
    const buf = await bytesDe(url);
    if (!buf || buf.length < 100) return null;
    const pequeno = reduzirPng(buf, LADO);
    const ehJpeg = !pequeno && buf[0] === 0xff && buf[1] === 0xd8;
    const nome = `${arquivo}.${ehJpeg ? "jpg" : "png"}`;
    const dir = path.join(pasta, "icones", subpasta);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, nome), pequeno || buf);
    const m = String(url).match(/\/images\/(icone_[A-Za-z0-9_.-]+)$/);
    if (m) { try { fs.unlinkSync(path.join(pasta, "images", m[1])); } catch {} }
    return `/icones/${subpasta.split(path.sep).join("/")}/${nome}`;     // relativo: o endereço do servidor entra ao mandar para o app
  }

  /** Gera o ícone de um inimigo e guarda. `forcar`: ignora o limite do dia (script da biblioteca). */
  async function gerarInimigo(chave, tema, ini, { forcar = false } = {}) {
    if (pendentes.has(chave)) return null;
    if (!forcar && geradosHoje() + pendentes.size >= limiteDia) return null;
    pendentes.add(chave);
    try {
      const url = await gerarArquivo(promptDoInimigo(tema, ini), "inimigos", chave.replace(":", "--"));
      if (!url) { falhas.set(chave, Date.now()); return null; }
      guardar(chave, url, tipoDoInimigo(ini));
      return url;
    } catch (e) {
      falhas.set(chave, Date.now());
      console.error(`[icones] ${chave}: ${e.message}`);
      return null;
    } finally { pendentes.delete(chave); }
  }

  /**
   * Põe em cada inimigo do combate o ícone que já existe (`icone`) e pede, em segundo plano, os que faltam.
   * Quando um fica pronto, chama aoFicarPronto(codigo). Devolve true se mudou algum inimigo.
   */
  function completar(combate, tema, codigo) {
    if (!combate || !Array.isArray(combate.inimigos)) return false;
    let mudou = false;
    for (const i of combate.inimigos) {
      if (!i || i.icone) continue;
      const chave = chaveDoInimigo(tema?.id, i);
      const url = iconeDe(chave) || iconeParecido(tema?.id, i);
      if (url) { i.icone = url.startsWith("/") && d.base ? `${d.base()}${url}` : url; mudou = true; continue; }
      if (d.ligado === false || !d.gerarImagem) continue;
      if (d.podeGerar && !d.podeGerar(codigo)) continue;         // mesa no modo grátis: só os ícones que já existem
      if (Date.now() - (falhas.get(chave) || 0) < 10 * 60_000) continue;
      gerarInimigo(chave, tema, i).then((pronto) => { if (pronto && d.aoFicarPronto) d.aoFicarPronto(codigo); }).catch(() => {});
    }
    return mudou;
  }

  return { iconeDe, iconeParecido, guardar, geradosHoje, gerarArquivo, gerarInimigo, completar, pendentes };
}

module.exports = { slug, tipoDoInimigo, aparenciaDe, chaveDoInimigo, promptDoInimigo, promptDoItem, criarIcones, LADO, ITENS_COMUNS, iconeComum };
