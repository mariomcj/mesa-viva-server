/**
 * Equipamentos vestidos: capacete, peitoral, luvas, calças, botas, amuleto e um companheiro (familiar ou servo).
 *
 * Cada peça é um item do inventário (tipo "equipamento") com o campo `peca`, que só o servidor cria (saque e loja).
 * A ficha guarda o que está vestido em `equipados` ({ espaço: nome do item }), e só quando há algo vestido.
 * O bônus entra pelas mesmas portas dos talentos (progressao.efeitos): CA contra os inimigos, acerto, magia,
 * salvaguardas, iniciativa e perícias. Cada tipo de bônus tem teto, para o combate não desequilibrar.
 *
 * Este módulo não depende de nenhum outro (regras e progressao é que o usam).
 */
"use strict";

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const RARIDADES = ["comum", "incomum", "raro", "epico", "lendario"];
const ESPACOS = ["cabeca", "peito", "maos", "pernas", "pes", "amuleto", "companheiro"];
const NOME_ESPACO = {
  cabeca: ["Cabeça", "Head"], peito: ["Peito", "Chest"], maos: ["Mãos", "Hands"], pernas: ["Pernas", "Legs"],
  pes: ["Pés", "Feet"], amuleto: ["Amuleto", "Amulet"], companheiro: ["Companheiro", "Companion"],
};
const CATEGORIAS = ["ca", "ataque", "magia", "resistencia", "iniciativa", "pericia"];
const NOME_CATEGORIA = {
  ca: ["na defesa (CA)", "to defense (AC)"], ataque: ["no acerto", "to hit"], magia: ["no acerto de magia", "to spell attacks"],
  resistencia: ["nas salvaguardas", "to saving throws"], iniciativa: ["na iniciativa", "to initiative"], pericia: ["nos testes de perícia", "to skill checks"],
};
/** Teto do bônus de equipamento em cada tipo de rolagem (somando todas as peças). */
const LIMITE_POR_CATEGORIA = 3;
/** O que a raridade dá: `p` no bônus principal da peça e `s` no secundário. */
const BONUS_DA_RARIDADE = {
  comum: { p: 0, s: 0 }, incomum: { p: 1, s: 0 }, raro: { p: 1, s: 1 }, epico: { p: 2, s: 1 }, lendario: { p: 2, s: 2 },
};
/** Do raro em diante a peça ganha um nome próprio (e o nome nunca repete o de uma peça de outra raridade). */
const EPITETO = { raro: "da Vigília", epico: "do Bastião", lendario: "dos Reis" };
/** Quanto a loja paga por uma peça. */
const VALOR_DA_PECA = { comum: 6, incomum: 40, raro: 90, epico: 180, lendario: 400 };
/** Chance de a peça sorteada ser uma que a classe veste (o resto serve para vender ou dar ao grupo). */
const CHANCE_PECA_DA_CLASSE = 0.9;

const TODOS = null;
const PESADA = ["Guerreiro", "Clérigo"];
const ARCANA = ["Mago", "Clérigo"];
/** Peças base: em que espaço vão, o bônus principal e o secundário, e quem veste (null = todos). */
const PECAS = [
  { base: "Elmo de ferro", en: "Iron helm", espaco: "cabeca", principal: "resistencia", secundario: "ca", classes: PESADA },
  { base: "Capuz de couro", en: "Leather hood", espaco: "cabeca", principal: "resistencia", secundario: "iniciativa", classes: TODOS },
  { base: "Chapéu pontudo", en: "Pointed hat", espaco: "cabeca", principal: "resistencia", secundario: "magia", classes: ["Mago"] },
  { base: "Cota de malha", en: "Chain shirt", espaco: "peito", principal: "ca", secundario: "resistencia", classes: PESADA },
  { base: "Gibão de couro", en: "Leather jerkin", espaco: "peito", principal: "ca", secundario: "iniciativa", classes: ["Guerreiro", "Ladino"] },
  { base: "Túnica encantada", en: "Enchanted robe", espaco: "peito", principal: "ca", secundario: "magia", classes: ARCANA },
  { base: "Manoplas de aço", en: "Steel gauntlets", espaco: "maos", principal: "ataque", secundario: "ca", classes: PESADA },
  { base: "Luvas de couro", en: "Leather gloves", espaco: "maos", principal: "ataque", secundario: "iniciativa", classes: TODOS },
  { base: "Luvas de seda arcana", en: "Arcane silk gloves", espaco: "maos", principal: "magia", secundario: "resistencia", classes: ARCANA },
  { base: "Grevas de aço", en: "Steel greaves", espaco: "pernas", principal: "ca", secundario: "resistencia", classes: PESADA },
  { base: "Calças de couro", en: "Leather trousers", espaco: "pernas", principal: "ca", secundario: "iniciativa", classes: TODOS },
  { base: "Botas de couro", en: "Leather boots", espaco: "pes", principal: "iniciativa", secundario: "ca", classes: TODOS },
  { base: "Botas silenciosas", en: "Silent boots", espaco: "pes", principal: "iniciativa", secundario: "pericia", classes: ["Ladino"] },
  { base: "Sandálias do peregrino", en: "Pilgrim sandals", espaco: "pes", principal: "iniciativa", secundario: "resistencia", classes: ARCANA },
  { base: "Amuleto arcano", en: "Arcane amulet", espaco: "amuleto", principal: "magia", secundario: "resistencia", classes: ARCANA },
  { base: "Medalhão do guardião", en: "Guardian medallion", espaco: "amuleto", principal: "resistencia", secundario: "ca", classes: TODOS },
  { base: "Corvo treinado", en: "Trained raven", espaco: "companheiro", principal: "pericia", secundario: "iniciativa", classes: TODOS },
  { base: "Cão de caça", en: "Hunting hound", espaco: "companheiro", principal: "pericia", secundario: "ca", classes: TODOS },
  { base: "Gato preto", en: "Black cat", espaco: "companheiro", principal: "pericia", secundario: "resistencia", classes: TODOS },
  { base: "Fogo-fátuo", en: "Will-o'-wisp", espaco: "companheiro", principal: "pericia", secundario: "magia", classes: ARCANA },
];
const pecaBase = (nome) => PECAS.find((p) => chave(p.base) === chave(nome)) || null;
const veste = (classe, base) => !base?.classes || base.classes.includes(classe);

/** Campo `peca` de um item: { base, espaco, principal, bonus 0–3, secundario?, bonus2 1–2 }. null se não vale. */
function pecaValida(p) {
  if (!p || typeof p !== "object") return null;
  const base = pecaBase(p.base);
  if (!base) return null;
  const bonus = Math.max(0, Math.min(3, Math.floor(Number(p.bonus)) || 0));
  const bonus2 = Math.max(0, Math.min(2, Math.floor(Number(p.bonus2)) || 0));
  return { base: base.base, espaco: base.espaco, principal: base.principal, bonus, ...(bonus2 ? { secundario: base.secundario, bonus2 } : {}) };
}

/** A peça que um item representa (com o item ainda no inventário), ou null. */
function pecaDoItem(it) {
  if (!it || typeof it !== "object" || !(Number(it.qtd) > 0) || it.tipo !== "equipamento") return null;
  return pecaValida(it.peca);
}

/** "+1 na iniciativa e +1 na defesa (CA)" ("sem bônus" numa peça comum). */
function textoDaPeca(p, idioma = "pt") {
  const i = idioma === "en" ? 1 : 0;
  if (!p) return "";
  const partes = [];
  if (p.bonus) partes.push(`+${p.bonus} ${NOME_CATEGORIA[p.principal][i]}`);
  if (p.bonus2 && p.secundario) partes.push(`+${p.bonus2} ${NOME_CATEGORIA[p.secundario][i]}`);
  return partes.length ? partes.join(i ? " and " : " e ") : i ? "no bonus" : "sem bônus";
}

/** Nome da peça: "Botas de couro", "Botas de couro +1", "Botas de couro da Vigília +1". */
function nomeDaPeca(base, raridade) {
  const b = BONUS_DA_RARIDADE[raridade] || BONUS_DA_RARIDADE.comum;
  return `${base.base}${EPITETO[raridade] ? ` ${EPITETO[raridade]}` : ""}${b.p ? ` +${b.p}` : ""}`;
}

/** Item de uma peça base com a raridade dada (o que o saque e a loja entregam). */
function itemDaPeca(base, raridade, classe = null) {
  const r = RARIDADES.includes(raridade) ? raridade : "comum";
  const b = BONUS_DA_RARIDADE[r];
  const peca = pecaValida({ base: base.base, bonus: b.p, bonus2: b.s });
  const usa = !classe || veste(classe, base);
  const descricao = `${base.base} (${NOME_ESPACO[base.espaco][0].toLowerCase()}): ${textoDaPeca(peca)}.`
    + (usa ? "" : " Sua classe não veste: venda ou dê a alguém do grupo.");
  return { nome: nomeDaPeca(base, r), qtd: 1, tipo: "equipamento", efeito: "", descricao, raridade: r, peca };
}

/** Uma peça sorteada para o saque: quase sempre uma que a classe veste. */
function gerarPeca(ficha, raridade, rng = Math.random) {
  const daClasse = PECAS.filter((p) => veste(ficha?.classe, p));
  const lista = daClasse.length && rng() < CHANCE_PECA_DA_CLASSE ? daClasse : PECAS;
  const base = lista[Math.min(lista.length - 1, Math.floor(rng() * lista.length))];
  return itemDaPeca(base, raridade, ficha?.classe);
}

/**
 * `equipados` limpo: só espaços válidos, com um item que ainda está no inventário e que vai naquele espaço.
 * Devolve null quando nada está vestido (a ficha não ganha o campo).
 */
function equipadosValidos(v, inventario) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const saida = {};
  for (const espaco of ESPACOS) {
    const nome = typeof v[espaco] === "string" ? v[espaco] : "";
    if (!nome) continue;
    const item = (inventario || []).find((i) => chave(i.nome) === chave(nome));
    const p = pecaDoItem(item);
    if (p && p.espaco === espaco) saida[espaco] = item.nome;
  }
  return Object.keys(saida).length ? saida : null;
}

/** As peças vestidas: [{ espaco, item, peca }]. */
function vestidas(f) {
  const lista = [];
  const eq = f?.equipados && typeof f.equipados === "object" ? f.equipados : {};
  for (const espaco of ESPACOS) {
    if (!eq[espaco]) continue;
    const item = (f.inventario || []).find((i) => chave(i.nome) === chave(eq[espaco]));
    const peca = pecaDoItem(item);
    if (peca && peca.espaco === espaco && veste(f.classe, pecaBase(peca.base))) lista.push({ espaco, item, peca });
  }
  return lista;
}

/**
 * Bônus somado das peças vestidas, com teto por tipo: { ca, ataque, magia, resistencia, iniciativa, pericia, fontes }.
 * `fontes` explica de onde veio cada ponto: [{ nome, categoria, valor }].
 */
function bonusDoEquipamento(f) {
  const total = Object.fromEntries(CATEGORIAS.map((c) => [c, 0]));
  const fontes = [];
  const somar = (nome, categoria, valor) => {
    if (!valor || !CATEGORIAS.includes(categoria)) return;
    const cabe = Math.min(valor, LIMITE_POR_CATEGORIA - total[categoria]);
    if (cabe <= 0) return;
    total[categoria] += cabe;
    fontes.push({ nome, categoria, valor: cabe });
  };
  for (const v of vestidas(f)) {
    somar(v.item.nome, v.peca.principal, v.peca.bonus);
    if (v.peca.secundario) somar(v.item.nome, v.peca.secundario, v.peca.bonus2);
  }
  return { ...total, fontes };
}

/** Veste a peça `nome` do inventário no espaço dela. Devolve { ok, espaco, antes } ou { erro }. */
function equipar(f, nome) {
  const item = (f.inventario || []).find((i) => chave(i.nome) === chave(nome));
  const p = pecaDoItem(item);
  if (!p) return { erro: "Essa peça não está no seu inventário." };
  if (!veste(f.classe, pecaBase(p.base))) return { erro: `${item.nome} não serve para a sua classe: venda ou dê a alguém do grupo.` };
  const eq = f.equipados && typeof f.equipados === "object" ? { ...f.equipados } : {};
  if (eq[p.espaco] && chave(eq[p.espaco]) === chave(item.nome)) return { erro: `Você já está com ${item.nome}.` };
  const antes = eq[p.espaco] || null;
  eq[p.espaco] = item.nome;
  f.equipados = eq;
  return { ok: true, espaco: p.espaco, antes, depois: item.nome };
}

/** Tira a peça de um espaço (ela continua no inventário). */
function desequipar(f, espaco) {
  if (!ESPACOS.includes(espaco)) return { erro: "Espaço de equipamento inválido." };
  const eq = f.equipados && typeof f.equipados === "object" ? { ...f.equipados } : {};
  if (!eq[espaco]) return { erro: "Não há nada vestido aí." };
  const antes = eq[espaco];
  delete eq[espaco];
  f.equipados = Object.keys(eq).length ? eq : undefined;
  if (!f.equipados) delete f.equipados;
  return { ok: true, espaco, antes };
}

/** O que o app mostra: os espaços (vestido ou vazio), as peças do inventário e o bônus somado. */
function painelDeEquipamento(f, idioma = "pt") {
  const i = idioma === "en" ? 1 : 0;
  const vest = vestidas(f);
  const b = bonusDoEquipamento(f);
  const pecas = [];
  for (const item of f.inventario || []) {
    const p = pecaDoItem(item);
    if (!p) continue;
    const base = pecaBase(p.base);
    pecas.push({
      nome: item.nome, qtd: item.qtd, raridade: item.raridade || "comum", espaco: p.espaco, base: p.base,
      texto: textoDaPeca(p, idioma), principal: p.principal, bonus: p.bonus, ...(p.secundario ? { secundario: p.secundario, bonus2: p.bonus2 } : {}),
      veste: veste(f.classe, base), vestida: vest.some((v) => v.item === item), valor: VALOR_DA_PECA[item.raridade] || VALOR_DA_PECA.comum,
    });
  }
  return {
    espacos: ESPACOS.map((e) => ({ espaco: e, rotulo: NOME_ESPACO[e][i], item: vest.find((v) => v.espaco === e)?.item.nome || null })),
    pecas,
    bonus: Object.fromEntries(CATEGORIAS.map((c) => [c, b[c]])),
    fontes: b.fontes.map((x) => ({ ...x, texto: `+${x.valor} ${NOME_CATEGORIA[x.categoria][i]}` })),
    limite: LIMITE_POR_CATEGORIA,
  };
}

/** "Couraça de ferro +1 (+1 CA), Luvas de couro +1 (+1 acerto)": o que o Mestre precisa saber do personagem. */
function resumoParaMestre(f) {
  const vest = vestidas(f);
  if (!vest.length) return "";
  return vest.map((v) => `${v.item.nome} (${textoDaPeca(v.peca)})`).join("; ");
}

module.exports = {
  RARIDADES, ESPACOS, NOME_ESPACO, CATEGORIAS, NOME_CATEGORIA, LIMITE_POR_CATEGORIA, BONUS_DA_RARIDADE, EPITETO, VALOR_DA_PECA,
  CHANCE_PECA_DA_CLASSE, PECAS, pecaBase, veste, pecaValida, pecaDoItem, textoDaPeca, nomeDaPeca, itemDaPeca, gerarPeca,
  equipadosValidos, vestidas, bonusDoEquipamento, equipar, desequipar, painelDeEquipamento, resumoParaMestre,
};
