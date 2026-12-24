/**
 * Nenhum item parado no inventário (leva 27): todo item tem uso ou venda.
 *   - Preço de venda para tudo o que não tinha (a loja só comprava o que vende, o saque e as relíquias): um valor-base
 *     por tipo, mais alto para o equipamento de aventura conhecido e para os tesouros, multiplicado pela raridade.
 *   - Item da história (chave, carta, mapa, prova da missão): não vende, para não quebrar a trama. É o que o Mestre marca
 *     com "historia": true, o que o Mestre dá e o jogo não reconhece, e (nos itens antigos, sem a marca) o que tem nome de
 *     item de história. Pode ser usado com o Mestre e jogado fora.
 *   - Usar: o item sem efeito de jogo vira uma ação para o Mestre (o app manda "Uso ..." como uma jogada).
 *   - Jogar fora: POST /api/item/descartar (rota em novidades.js).
 * Este arquivo não depende de nada no carregamento (regras.js e novidades.js usam ele).
 */
"use strict";

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** O nome tem uma destas palavras (inteiras) ou expressões? */
const tem = (nome, palavras) => { const k = ` ${chave(nome)} `; return palavras.some((p) => k.includes(` ${p} `)); };

/** Multiplicador da raridade no valor-base. */
const MULT_RARIDADE = { comum: 1, incomum: 4, raro: 10, epico: 25, lendario: 60 };

/** Equipamento de aventura conhecido (o do kit inicial e o que o Mestre costuma dar), com o valor de uma unidade comum. */
const MERCADORIAS = [
  { valor: 1, palavras: ["tocha", "tochas", "archote", "torch", "torches", "racao", "racoes", "provisoes", "comida", "rations", "provisions", "food",
    "cantil", "odre", "waterskin", "canteen", "erva", "ervas", "raiz", "herb", "herbs", "pederneira", "isqueiro", "tinderbox", "flint",
    "vela", "velas", "candle", "candles", "oleo", "oil", "giz", "chalk", "sabao", "soap", "pao", "bread", "queijo", "cheese"] },
  { valor: 2, palavras: ["corda", "cordas", "rope", "saco de dormir", "cobertor", "bedroll", "blanket", "picareta", "pa", "pickaxe", "shovel",
    "saco", "sack", "pe de cabra", "crowbar", "martelo", "hammer", "pitons", "cravos", "grampos", "apito", "whistle", "corrente", "chain",
    "rede", "net", "panela", "pot", "cobertor", "manto de viagem"] },
  { valor: 4, palavras: ["mochila", "backpack", "pack", "kit de cura", "kit de curandeiro", "kit medico", "kit de herbalismo", "healer s kit", "herbalism kit",
    "lanterna", "lamparina", "lantern", "lamp", "espelho", "mirror", "kit", "bussola", "compass", "barraca", "tent", "algemas", "manacles"] },
  { valor: 10, palavras: ["simbolo sagrado", "holy symbol", "ferramentas de ladrao", "gazua", "gazuas", "thieves tools", "lockpick", "lockpicks",
    "ferramentas", "tools", "alaude", "flauta", "lira", "tambor", "instrumento", "lute", "flute", "lyre", "drum", "instrument", "luneta", "spyglass",
    "foco arcano", "arcane focus", "varinha", "wand", "cajado", "staff"] },
  { valor: 20, palavras: ["grimorio", "spellbook", "grimoire", "livro de oracoes", "prayer book"] },
];
/** Tesouro: vale ouro como as relíquias do saque. */
const TESOURO = { valor: 10, palavras: ["anel", "colar", "gema", "gemas", "joia", "joias", "moeda", "moedas", "calice", "taca", "coroa", "idolo", "estatueta",
  "bracelete", "pulseira", "broche", "brinco", "brincos", "tiara", "candelabro", "prataria", "ouro", "prata",
  "ring", "necklace", "gem", "gems", "jewel", "jewels", "coin", "coins", "chalice", "goblet", "crown", "idol", "statuette", "bracelet", "brooch", "earring", "silverware"] };
/** Nomes de item de história (para os itens antigos, que não têm a marca). */
const HISTORIA = ["chave", "chaves", "carta", "cartas", "bilhete", "mapa", "diario", "convite", "contrato", "documento", "documentos", "selo", "sinete",
  "insignia", "salvo conduto", "mandado", "pista", "prova", "testamento", "escritura",
  "key", "keys", "letter", "letters", "note", "map", "journal", "diary", "invitation", "contract", "document", "seal", "signet", "insignia", "warrant", "clue", "evidence", "deed"];

/** O valor de uma unidade de mercadoria comum pelo nome, ou 0 se não reconhece. */
function valorDaMercadoria(nome) {
  for (const m of MERCADORIAS) if (tem(nome, m.palavras)) return m.valor;
  return tem(nome, TESOURO.palavras) ? TESOURO.valor : 0;
}

/** É item da história (não vende)? A marca vale primeiro; sem ela, o nome (itens antigos). Item com mecânica nunca é. */
function daHistoria(it) {
  if (!it || typeof it !== "object") return false;
  if (it.efeito || it.arma || it.peca || it.joia || it.tipo === "pocao" || it.tipo === "municao") return false;
  if (it.origem === "historia") return true;
  if (it.origem) return false;
  return tem(it.nome, HISTORIA);
}

/** Valor-base de venda de um item que não tem preço próprio (0 só para item da história). */
function valorBase(it) {
  if (!it || daHistoria(it)) return 0;
  const mult = MULT_RARIDADE[it.raridade] || 1;
  const conhecido = valorDaMercadoria(it.nome);
  const porTipo = it.tipo === "municao" ? 1 : it.tipo === "equipamento" ? 5 : it.tipo === "rapido" || it.tipo === "pocao" ? 3 : 2;
  return Math.max(1, (conhecido || porTipo) * mult);
}

/**
 * A marca de um item que o Mestre deu na história: "historia" quando ele pediu ("historia": true) ou quando o jogo não
 * reconhece o item (não é consumível, munição, arma, peça, joia, relíquia, mercadoria nem tesouro). "" nos outros.
 * `normalizado`: o item já passado por regras.normalizarItem (que reconhece arma, peça e joia pelo nome).
 */
function origemAoGanhar(normalizado, pedido, { ehArma = () => false, ehReliquia = () => false } = {}) {
  const it = normalizado;
  if (!it || it.efeito || it.arma || it.peca || it.joia || it.tipo === "pocao" || it.tipo === "rapido" || it.tipo === "municao") return "";
  if (pedido === true) return "historia";
  if (ehArma(it.nome) || ehReliquia(it.nome) || valorDaMercadoria(it.nome)) return "";
  return "historia";
}

module.exports = { MULT_RARIDADE, MERCADORIAS, TESOURO, HISTORIA, valorDaMercadoria, daHistoria, valorBase, origemAoGanhar, chave };
