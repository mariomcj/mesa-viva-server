/**
 * Forja de armas com joias (leva 25). Base das regras: as runas de potência do Pathfinder 2e (a potência da arma
 * limita quantas runas de propriedade ela leva e exige nível), as gemas do Diablo II (cada gema dá um elemento,
 * três iguais viram uma de qualidade melhor) e o valor das gemas do D&D 5e (10, 50, 100, 500 e 1000 po).
 *
 *   - Joia: Rubi (fogo), Safira (gelo), Topázio (raio), Esmeralda (veneno), Diamante (luz) e Ônix (sombra).
 *     Engastada numa arma, soma um dado de dano NO ELEMENTO DELA (fraqueza, resistência e imunidade valem).
 *     No crítico: Rubi deixa em chamas, Safira lento, Topázio atordoado, Esmeralda envenenado; o Diamante cura
 *     quem ataca em 1d4 e o Ônix devolve a quem ataca metade do dano da joia.
 *   - Qualidade: lascada (1d4, nível 1, 10 po), imperfeita (1d6, nível 3, 50), lapidada (1d8, nível 5, 100),
 *     impecável (2d6, nível 9, 500) e perfeita (2d8, nível 13, 1000).
 *   - Encaixes: 1 + a potência da arma (+1, +2, +3), no máximo 3. A arma especial do saque, que já tem um
 *     elemento, usa um encaixe com ele.
 *   - Potência: +1 (nível 4), +2 (nível 10), +3 (nível 16), pagando ouro. Soma no acerto e no dano, como sempre.
 *   - Três joias iguais da mesma qualidade viram uma da qualidade seguinte.
 *   - Tirar uma joia custa ouro e a devolve ao inventário.
 *   - Artífice: 25% mais barato em tudo, combina e tira joias de graça.
 * Só fora de combate (como a loja). A arma ganha o nome da joia: "Espada longa de Rubi +1".
 *
 * Este arquivo não depende de regras.js no carregamento (regras.js usa as joias daqui para conferir os itens).
 */
"use strict";

const JOIAS = {
  rubi: { nome: "Rubi", nomeEn: "Ruby", genero: "m", elemento: "fogo", critico: { status: ["em_chamas", 2] } },
  safira: { nome: "Safira", nomeEn: "Sapphire", genero: "f", elemento: "gelo", critico: { status: ["lento", 1] } },
  topazio: { nome: "Topázio", nomeEn: "Topaz", genero: "m", elemento: "raio", critico: { status: ["atordoado", 1] } },
  esmeralda: { nome: "Esmeralda", nomeEn: "Emerald", genero: "f", elemento: "veneno", critico: { status: ["envenenado", 3] } },
  diamante: { nome: "Diamante", nomeEn: "Diamond", genero: "m", elemento: "luz", critico: { cura: "1d4" } },
  onix: { nome: "Ônix", nomeEn: "Onyx", genero: "m", elemento: "sombra", critico: { vida: 0.5 } },
};
const QUALIDADES = [
  { id: "lascada", m: "lascado", f: "lascada", en: "chipped", dado: "1d4", nivel: 1, valor: 10, raridade: "comum" },
  { id: "imperfeita", m: "imperfeito", f: "imperfeita", en: "flawed", dado: "1d6", nivel: 3, valor: 50, raridade: "incomum" },
  { id: "lapidada", m: "lapidado", f: "lapidada", en: "cut", dado: "1d8", nivel: 5, valor: 100, raridade: "raro" },
  { id: "impecavel", m: "impecável", f: "impecável", en: "flawless", dado: "2d6", nivel: 9, valor: 500, raridade: "epico" },
  { id: "perfeita", m: "perfeito", f: "perfeita", en: "perfect", dado: "2d8", nivel: 13, valor: 1000, raridade: "lendario" },
];
const MAX_ENCAIXES = 3;
/** Potência: nível mínimo e preço de cada degrau. */
const POTENCIA = { 1: { nivel: 4, preco: 150 }, 2: { nivel: 10, preco: 600 }, 3: { nivel: 16, preco: 2000 } };
const DESCONTO_ARTIFICE = 0.25;
/** A loja vende todas as qualidades (pedido do usuário em 2026-12-24; até então só lascada e imperfeita), por cerca de 1,2 vez o valor
 * (a lascada, 1,5): ela paga 40% na compra, então não dá lucro comprar e revender. Combinar três de baixo ainda sai mais barato até a impecável. */
const QUALIDADES_DA_LOJA = QUALIDADES.map((q) => q.id);
const PRECO_NA_LOJA = { lascada: 15, imperfeita: 60, lapidada: 120, impecavel: 600, perfeita: 1200 };

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const qualidade = (id) => QUALIDADES.find((q) => q.id === id) || null;
const proxima = (id) => QUALIDADES[QUALIDADES.findIndex((q) => q.id === id) + 1] || null;

/** "rubi:lascada" → { tipo, qualidade, nome, elemento, dado, nivel, valor } (null se não vale). */
function joiaDoCodigo(codigo) {
  const [tipo, q] = String(codigo || "").split(":");
  const j = JOIAS[tipo], ql = qualidade(q);
  if (!j || !ql) return null;
  return { codigo: `${tipo}:${ql.id}`, tipo, qualidade: ql.id, nome: nomeDaJoia(tipo, ql.id), nomeEn: `${ql.en[0].toUpperCase()}${ql.en.slice(1)} ${j.nomeEn.toLowerCase()}`,
    elemento: j.elemento, dado: ql.dado, nivel: ql.nivel, valor: ql.valor, raridade: ql.raridade };
}
const nomeDaJoia = (tipo, q) => { const j = JOIAS[tipo], ql = qualidade(q); return j && ql ? `${j.nome} ${j.genero === "f" ? ql.f : ql.m}` : ""; };

/** Reconhece uma joia pelo nome do item ("Rubi lapidado", "Safira", "Diamante bruto"): o código, ou "". */
function joiaPeloNome(nome) {
  const k = chave(nome);
  const m = k.match(/^(rubi|safira|topazio|esmeralda|diamante|onix)(?:\s+(.*))?$/);
  if (!m) return "";
  const resto = m[2] || "";
  const q = /lascad/.test(resto) ? "lascada" : /imperfeit|brut/.test(resto) ? "imperfeita" : /lapidad/.test(resto) ? "lapidada"
    : /impecavel/.test(resto) ? "impecavel" : /perfeit/.test(resto) ? "perfeita" : resto ? "" : "imperfeita";
  return q ? `${m[1]}:${q}` : "";
}

/** Item de inventário de uma joia. */
function itemDaJoia(codigo, qtd = 1) {
  const j = joiaDoCodigo(codigo);
  if (!j) return null;
  return { nome: j.nome, qtd, tipo: "outro", efeito: "", raridade: j.raridade, joia: j.codigo,
    descricao: `Joia para a forja: +${j.dado} de ${j.elemento} numa arma (a partir do nível ${j.nivel}).` };
}

/** O que a joia faz num crítico: { status: [tipo, turnos] } | { cura } | { cura (Ônix: metade do dano da joia) }, com o nome. */
function criticoDaJoia(tipo, danoDaJoia) {
  const j = JOIAS[tipo];
  if (!j) return {};
  if (j.critico.status) return { status: j.critico.status, nome: j.nome };
  const R = require("./regras");
  if (j.critico.cura) return { cura: R.rolar(j.critico.cura).total, nome: j.nome };
  return { cura: Math.max(1, Math.floor((Number(danoDaJoia) || 0) * j.critico.vida)), nome: j.nome };
}

/** Quantos encaixes a arma tem e quantos estão usados (a arma do saque com elemento usa um). */
function encaixes(arma) {
  const total = Math.min(MAX_ENCAIXES, 1 + (Number(arma?.bonus) || 0));
  const usados = (arma?.joias || []).length + (arma?.elemento && arma?.extra ? 1 : 0);
  return { total, usados, livres: Math.max(0, total - usados) };
}
/** Joias válidas de uma arma (códigos), sem passar de 3. */
const joiasValidas = (v) => (Array.isArray(v) ? v.map((c) => joiaDoCodigo(c)?.codigo).filter(Boolean).slice(0, MAX_ENCAIXES) : []);

const preco = (f, valor) => Math.max(1, Math.round(valor * (f?.classe === "Artífice" ? 1 - DESCONTO_ARTIFICE : 1)));
/** Preço de engastar: um quarto do valor da joia (mínimo 5). */
const custoEngaste = (f, j) => preco(f, Math.max(5, Math.round(j.valor / 4)));
/** Preço de tirar: metade do valor da joia (mínimo 10); grátis para o Artífice. */
const custoRemover = (f, j) => (f?.classe === "Artífice" ? 0 : preco(f, Math.max(10, Math.round(j.valor / 2))));
/** Preço de combinar 3 em 1: um quinto do valor da joia que sai; grátis para o Artífice. */
const custoCombinar = (f, nova) => (f?.classe === "Artífice" ? 0 : preco(f, Math.max(5, Math.round(nova.valor / 5))));
const custoPotencia = (f, n) => (POTENCIA[n] ? preco(f, POTENCIA[n].preco) : 0);

/** Quanto a loja paga por uma joia: 40% do valor (como poções e tônicos). */
const valorDeVenda = (codigo) => { const j = joiaDoCodigo(codigo); return j ? Math.max(1, Math.floor(j.valor * 0.4)) : 0; };

/** Nome da arma forjada: "Espada longa de Rubi +1" (a joia mais forte dá o nome). */
function nomeForjado(arma) {
  const js = (arma.joias || []).map(joiaDoCodigo).filter(Boolean);
  const forte = js.sort((a, b) => b.valor - a.valor)[0];
  const de = forte ? ` de ${JOIAS[forte.tipo].nome}` : arma.elemento ? ` de ${arma.elemento}` : "";
  return `${arma.base}${de}${arma.bonus ? ` +${arma.bonus}` : ""}`.slice(0, 40);
}
/** O nome do item é um dos que o jogo dá (então pode mudar com a forja)? Nome inventado pelo Mestre fica. */
function nomeDoJogo(item, arma) {
  const b = chave(arma.base);
  const k = chave(item.nome);
  return k === b || new RegExp(`^${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( de [a-zô ]+)?( \\+\\d)?( [ivx]+)?$`).test(k);
}

// ── As ações (puras: mudam a ficha e devolvem { ok, linha } ou { erro }) ──
function armaDaFicha(f, nome) {
  const R = require("./regras");
  const item = R.itemDaFicha(f, nome);
  const a = R.armaDoItem(item);
  return a ? { item, arma: a.arma } : null;
}

/**
 * Prepara o item da arma para mudar: separa uma unidade se houver várias (as outras ficam como estavam)
 * e cria o campo `arma` numa arma comum. Devolve o item que muda, ou { erro }.
 */
function itemParaForjar(f, item, base) {
  const R = require("./regras");
  if (item.qtd > 1) {
    if (f.inventario.length >= R.MAX_ITENS) return { erro: "Seu inventário está cheio: libere espaço para separar a arma." };
    item.qtd -= 1;
    const novo = { ...item, qtd: 1, ...(item.arma ? { arma: { ...item.arma, joias: [...(item.arma.joias || [])] } } : {}) };
    f.inventario.push(novo);
    item = novo;
  }
  if (!item.arma) item.arma = { base: base.nome, bonus: 0 };
  item.arma.joias = joiasValidas(item.arma.joias);
  return item;
}

/** Dá ao item o nome novo (único no inventário) e atualiza o ataque em mãos com o mesmo nome. */
function renomear(f, item) {
  const R = require("./regras");
  const antes = item.nome;
  if (nomeDoJogo(item, item.arma)) {
    let nome = nomeForjado(item.arma), n = 2;
    const romanos = ["", "", "II", "III", "IV", "V", "VI", "VII", "VIII"];
    while (f.inventario.some((x) => x !== item && chave(x.nome) === chave(nome))) nome = `${nomeForjado(item.arma)} ${romanos[n++] || n}`.slice(0, 40);
    item.nome = nome;
  }
  item.descricao = `${item.arma.base}${R.textoDaArmaEspecial(item.arma) ? `: ${R.textoDaArmaEspecial(item.arma)}` : ""}.`;
  // a arma em mãos com o nome antigo vira o ataque novo (acerto, dano e nome)
  const arma = require("./catalogo").armaDoCatalogo(item.arma.base);
  const i = (f.ataques || []).findIndex((a) => chave(a.nome) === chave(antes));
  const outraIgual = f.inventario.some((x) => x !== item && chave(x.nome) === chave(antes));
  if (i >= 0 && arma && !outraIgual) f.ataques[i] = R.ataqueDaArma(arma, f.atributos, f.proficiencia, item);
  f.equipamento = R.equipamentoDerivado(f.inventario);
  return item.nome;
}

function gastar(f, custo) {
  if ((f.ouro || 0) < custo) return `Falta ouro: custa ${custo} e você tem ${f.ouro || 0}.`;
  f.ouro -= custo;
  return "";
}
function tirarJoia(f, codigo) {
  const R = require("./regras");
  const it = (f.inventario || []).find((x) => joiaDoItem(x) === codigo && x.qtd > 0);
  if (!it) return false;
  it.qtd -= 1;
  if (it.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== it);
  f.equipamento = R.equipamentoDerivado(f.inventario);
  return true;
}
function guardarJoia(f, codigo, qtd = 1) {
  const R = require("./regras");
  const igual = (f.inventario || []).find((x) => joiaDoItem(x) === codigo && chave(x.nome) === chave(nomeDaJoia(...codigo.split(":"))));
  if (igual) { igual.qtd = Math.min(R.MAX_QTD, igual.qtd + qtd); return true; }
  if (f.inventario.length >= R.MAX_ITENS) return false;
  f.inventario.push(itemDaJoia(codigo, qtd));
  f.equipamento = R.equipamentoDerivado(f.inventario);
  return true;
}
/** Código da joia de um item do inventário ("" se não é joia). */
const joiaDoItem = (it) => (it?.joia && joiaDoCodigo(it.joia) ? joiaDoCodigo(it.joia).codigo : "");
/** O item de joia pelo nome ou pelo código. */
function joiaDaFicha(f, nomeOuCodigo) {
  const k = chave(nomeOuCodigo);
  return (f.inventario || []).find((x) => joiaDoItem(x) && (chave(x.nome) === k || joiaDoItem(x) === nomeOuCodigo)) || null;
}

/** Engasta a joia `joia` (nome do item) na arma `nome`. */
function engastar(f, nome, joia) {
  const a = armaDaFicha(f, nome);
  if (!a) return { erro: "Essa arma não está no seu inventário." };
  const gem = joiaDaFicha(f, joia);
  if (!gem) return { erro: "Você não tem essa joia." };
  const j = joiaDoCodigo(joiaDoItem(gem));
  if ((f.nivel || 1) < j.nivel) return { erro: `${j.nome} pede o nível ${j.nivel}.` };
  const enc = encaixes(a.item.arma || { bonus: 0 });
  if (enc.livres <= 0) return { erro: `${a.item.nome} não tem encaixe livre (${enc.total} no total${enc.total < MAX_ENCAIXES ? "; aumente a potência para ter mais" : ""}).` };
  const custo = custoEngaste(f, j);
  if ((f.ouro || 0) < custo) return { erro: `Falta ouro: engastar custa ${custo}.` };
  const item = itemParaForjar(f, a.item, a.arma);
  if (item.erro) return item;
  gastar(f, custo);
  tirarJoia(f, j.codigo);
  item.arma.joias.push(j.codigo);
  item.arma.forjada = true;
  const novo = renomear(f, item);
  return { ok: true, item: novo, custo, linha: `${f.nome} engasta ${j.nome} na arma: agora é ${novo} (−${custo} de ouro).` };
}

/** Tira a joia de índice `indice` da arma `nome` e devolve ao inventário. */
function remover(f, nome, indice) {
  const a = armaDaFicha(f, nome);
  if (!a?.item.arma?.joias?.length) return { erro: "Essa arma não tem joias." };
  const i = Number.isInteger(Number(indice)) ? Number(indice) : 0;
  const codigo = a.item.arma.joias[i];
  const j = joiaDoCodigo(codigo);
  if (!j) return { erro: "Escolha uma das joias da arma." };
  const custo = custoRemover(f, j);
  if ((f.ouro || 0) < custo) return { erro: `Falta ouro: tirar a joia custa ${custo}.` };
  const R = require("./regras");
  if (!joiaDaFicha(f, codigo) && f.inventario.length >= R.MAX_ITENS) return { erro: "Seu inventário está cheio: libere espaço para guardar a joia." };
  const item = itemParaForjar(f, a.item, a.arma);
  if (item.erro) return item;
  gastar(f, custo);
  item.arma.joias.splice(i, 1);
  guardarJoia(f, j.codigo);
  const novo = renomear(f, item);
  return { ok: true, item: novo, custo, linha: `${f.nome} tira ${j.nome} de ${novo}${custo ? ` (−${custo} de ouro)` : ""}.` };
}

/** Aumenta a potência da arma (+1 → +3). */
function melhorar(f, nome) {
  const a = armaDaFicha(f, nome);
  if (!a) return { erro: "Essa arma não está no seu inventário." };
  const atual = Number(a.item.arma?.bonus) || 0;
  const n = atual + 1;
  if (!POTENCIA[n]) return { erro: `${a.item.nome} já está na potência máxima (+3).` };
  if ((f.nivel || 1) < POTENCIA[n].nivel) return { erro: `A potência +${n} pede o nível ${POTENCIA[n].nivel}.` };
  const custo = custoPotencia(f, n);
  if ((f.ouro || 0) < custo) return { erro: `Falta ouro: a potência +${n} custa ${custo}.` };
  const item = itemParaForjar(f, a.item, a.arma);
  if (item.erro) return item;
  gastar(f, custo);
  item.arma.bonus = n;
  item.arma.forjada = true;
  const novo = renomear(f, item);
  return { ok: true, item: novo, custo, linha: `${f.nome} reforça a arma na forja: agora é ${novo} (−${custo} de ouro).` };
}

/** Combina 3 joias iguais (nome ou código) numa da qualidade seguinte. */
function combinar(f, joia) {
  const gem = joiaDaFicha(f, joia);
  if (!gem) return { erro: "Você não tem essa joia." };
  const j = joiaDoCodigo(joiaDoItem(gem));
  const nova = proxima(j.qualidade);
  if (!nova) return { erro: `${j.nome} já é da melhor qualidade.` };
  const total = (f.inventario || []).filter((x) => joiaDoItem(x) === j.codigo).reduce((s, x) => s + x.qtd, 0);
  if (total < 3) return { erro: `Precisa de 3 ${j.nome}: você tem ${total}.` };
  const nj = joiaDoCodigo(`${j.tipo}:${nova.id}`);
  const custo = custoCombinar(f, nj);
  if ((f.ouro || 0) < custo) return { erro: `Falta ouro: combinar custa ${custo}.` };
  const R = require("./regras");
  // a joia nova precisa de um lugar se não há uma pilha dela e as 3 gastas não esvaziam um lugar
  const precisaLugar = !(f.inventario || []).some((x) => joiaDoItem(x) === nj.codigo) && total > 3;
  if (precisaLugar && f.inventario.length >= R.MAX_ITENS) return { erro: "Seu inventário está cheio." };
  gastar(f, custo);
  for (let i = 0; i < 3; i++) tirarJoia(f, j.codigo);
  if (!guardarJoia(f, nj.codigo)) return { erro: "Seu inventário está cheio." };
  return { ok: true, item: nj.nome, custo, linha: `${f.nome} funde 3 ${j.nome} em ${nj.nome}${custo ? ` (−${custo} de ouro)` : ""}.` };
}

/** Qualidade da joia do saque pela raridade, sem passar do que o nível usa. */
function joiaDoSaque(nivel, raridade, rng = Math.random) {
  const tipos = Object.keys(JOIAS);
  const tipo = tipos[Math.floor(rng() * tipos.length) % tipos.length];
  let q = QUALIDADES.find((x) => x.raridade === raridade) || QUALIDADES[0];
  while (q.nivel > (nivel || 1) && QUALIDADES.indexOf(q) > 0) q = QUALIDADES[QUALIDADES.indexOf(q) - 1];
  return itemDaJoia(`${tipo}:${q.id}`);
}

/** Itens da loja: as joias simples (id "joia:rubi:lascada"). */
const lojaDeJoias = () => Object.keys(JOIAS).flatMap((t) => QUALIDADES_DA_LOJA.map((q) => ({ id: `joia:${t}:${q}`, preco: PRECO_NA_LOJA[q], item: itemDaJoia(`${t}:${q}`) })));

/** O que a tela da forja mostra para a ficha. */
function estado(f, idioma = "pt") {
  const R = require("./regras");
  const armas = R.armasDoInventario(f).map(({ item, arma }) => {
    const e = item.arma || { base: arma.nome, bonus: 0 };
    const enc = encaixes(e);
    const prox = POTENCIA[(Number(e.bonus) || 0) + 1];
    return {
      nome: item.nome, base: arma.nome, qtd: item.qtd, potencia: Number(e.bonus) || 0, encaixes: enc.total, livres: enc.livres,
      elementoDoSaque: e.elemento && e.extra ? e.elemento : "",
      joias: (e.joias || []).map((c, indice) => { const j = joiaDoCodigo(c); return { indice, codigo: c, nome: idioma === "en" ? j.nomeEn : j.nome, elemento: j.elemento, dado: j.dado, custoRemover: custoRemover(f, j) }; }),
      melhorar: prox ? { potencia: (Number(e.bonus) || 0) + 1, nivel: prox.nivel, custo: custoPotencia(f, (Number(e.bonus) || 0) + 1), pode: (f.nivel || 1) >= prox.nivel } : null,
      emMaos: R.armasEquipadas(f).some((x) => chave(x.ataque.nome) === chave(item.nome)),
      proficiente: require("./catalogo").proficienteEmArma(f.classe, arma),
      descricao: R.textoDaArmaEspecial(e, idioma),
    };
  });
  const joias = (f.inventario || []).filter((x) => joiaDoItem(x)).map((x) => {
    const j = joiaDoCodigo(joiaDoItem(x));
    const nova = proxima(j.qualidade);
    const total = (f.inventario || []).filter((y) => joiaDoItem(y) === j.codigo).reduce((s, y) => s + y.qtd, 0);
    return { item: x.nome, nome: idioma === "en" ? j.nomeEn : j.nome, codigo: j.codigo, qtd: x.qtd, elemento: j.elemento, dado: j.dado, nivel: j.nivel,
      pode: (f.nivel || 1) >= j.nivel, custoEngaste: custoEngaste(f, j),
      combinar: nova ? { resultado: idioma === "en" ? joiaDoCodigo(`${j.tipo}:${nova.id}`).nomeEn : nomeDaJoia(j.tipo, nova.id), custo: custoCombinar(f, joiaDoCodigo(`${j.tipo}:${nova.id}`)), pode: total >= 3 } : null };
  });
  return { ouro: f.ouro || 0, artifice: f.classe === "Artífice", armas, joias,
    regras: { qualidades: QUALIDADES.map((q) => ({ id: q.id, dado: q.dado, nivel: q.nivel, valor: q.valor })),
      joias: Object.entries(JOIAS).map(([id, j]) => ({ id, nome: idioma === "en" ? j.nomeEn : j.nome, elemento: j.elemento })),
      potencia: Object.entries(POTENCIA).map(([n, p]) => ({ potencia: Number(n), nivel: p.nivel, preco: p.preco })), maxEncaixes: MAX_ENCAIXES } };
}

// ── Rotas ──
function instalar(d) {
  const { app, authMw, mesaDoMembro, carregar, salvarFicha, registrar, broadcast, erro, texto, idiomaDe, ocupada, aoForjar } = d;
  function preparar(req, res) {
    const codigo = mesaDoMembro(req, res); if (!codigo) return null;
    const ctx = carregar(codigo, req.uid);
    const f = ctx.fichas[req.uid];
    if (!f) { erro(res, 400, "Crie seu personagem."); return null; }
    if (ctx.mesa.fase !== "jogo") { erro(res, 409, "A aventura ainda não começou."); return null; }
    if (ctx.mesa.combate) { erro(res, 409, "Em combate não dá: termine a luta primeiro."); return null; }
    if (ocupada && ocupada(ctx.mesa)) { erro(res, 409, "Espere o Mestre terminar de narrar."); return null; }
    return { codigo, ctx, f };
  }
  app.get("/api/mesa/:codigo/forja", authMw, (req, res) => {
    const codigo = mesaDoMembro(req, res); if (!codigo) return;
    const ctx = carregar(codigo, req.uid);
    const f = ctx.fichas[req.uid];
    if (!f) return erro(res, 400, "Crie seu personagem.");
    res.json({ aberta: ctx.mesa.fase === "jogo" && !ctx.mesa.combate, ...estado(f, idiomaDe(req)) });
  });
  const rota = (caminho, acao) => app.post(caminho, authMw, (req, res) => {
    const p = preparar(req, res); if (!p) return;
    const r = acao(p.f, req.body || {});
    if (r.erro) return erro(res, 409, r.erro);
    salvarFicha(p.codigo, p.f);
    registrar(p.codigo, { tipo: "sys", texto: r.linha, ok: true });
    if (caminho === "/api/forja/engastar" && aoForjar) try { aoForjar(p.codigo, p.f); } catch (e) { console.error("[conquistas]", e.message); }
    broadcast(p.codigo, "ficha", { uid: p.f.uid });
    res.json({ ok: true, item: r.item, ouro: p.f.ouro, forja: estado(p.f, idiomaDe(req)) });
  });
  rota("/api/forja/engastar", (f, b) => engastar(f, texto(b.arma, 40), texto(b.joia, 40)));
  rota("/api/forja/remover", (f, b) => remover(f, texto(b.arma, 40), b.indice));
  rota("/api/forja/melhorar", (f, b) => melhorar(f, texto(b.arma, 40)));
  rota("/api/forja/combinar", (f, b) => combinar(f, texto(b.joia, 40)));
}

module.exports = {
  JOIAS, QUALIDADES, POTENCIA, MAX_ENCAIXES, DESCONTO_ARTIFICE, PRECO_NA_LOJA, QUALIDADES_DA_LOJA,
  joiaDoCodigo, nomeDaJoia, joiaPeloNome, itemDaJoia, criticoDaJoia, encaixes, joiasValidas, valorDeVenda, nomeForjado, joiaDoItem,
  custoEngaste, custoRemover, custoCombinar, custoPotencia, engastar, remover, melhorar, combinar, joiaDoSaque, lojaDeJoias, estado, instalar,
};
