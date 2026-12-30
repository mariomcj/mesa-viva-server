/**
 * Motor de regras do Mesa Viva — d20 simplificado, inspirado no SRD 5.1 (CC-BY-4.0).
 * Portado de TypeScript para JavaScript.
 */
"use strict";

const C = require("./catalogo");
const MP = require("./mapa");
const PG = require("./progressao");
const EQ = require("./equipamentos");
const AN = require("./animacoes");
const AR = require("./area");
const { aparenciaValida } = require("./aparencia");
const FJ = require("./forja");          // joias (forja.js não usa regras.js no carregamento)

const ATRIBUTOS = ["for", "des", "con", "int", "sab", "car"];
const NOME_ATRIBUTO = { for: "Força", des: "Destreza", con: "Constituição", int: "Inteligência", sab: "Sabedoria", car: "Carisma" };
const PERICIAS = {
  Acrobacia: "des", "Adestrar Animais": "sab", Arcanismo: "int", Atletismo: "for", Atuação: "car",
  Enganação: "car", Furtividade: "des", História: "int", Intimidação: "car", Intuição: "sab",
  Investigação: "int", Medicina: "sab", Natureza: "int", Percepção: "sab", Persuasão: "car",
  Prestidigitação: "des", Religião: "int", Sobrevivência: "sab",
};
// leva 25: Orc, Draconato, Gnomo e Infernal; Artífice e Monge (os traços ficam em racas.js)
const RACAS = ["Humano", "Anão", "Elfo", "Halfling", "Meio-orc", "Orc", "Draconato", "Gnomo", "Infernal"];
const CLASSES = ["Guerreiro", "Ladino", "Mago", "Clérigo", "Artífice", "Monge"];
const SEXOS = ["Masculino", "Feminino", "Outro"];
const DADO_DE_VIDA = { Guerreiro: 10, Clérigo: 8, Ladino: 8, Mago: 6, Artífice: 8, Monge: 8 };
/** Linhagem do Draconato: o elemento do sopro e da resistência. */
const LINHAGENS = ["fogo", "gelo", "raio", "veneno"];
/** Dado das artes marciais do Monge (golpe desarmado e manoplas) pelo nível. */
const dadoMarcial = (nivel) => (nivel >= 17 ? "1d12" : nivel >= 11 ? "1d10" : nivel >= 5 ? "1d8" : "1d6");

const PADRAO_ATAQUES = {
  Guerreiro: [
    { nome: "Espada longa", bonus: 3, dano: "1d8+2" },
    { nome: "Golpe de escudo", bonus: 2, dano: "1d6+1" },
  ],
  Ladino: [
    { nome: "Adaga", bonus: 3, dano: "1d6" },
    { nome: "Arco curto", bonus: 2, dano: "1d6+1" },
  ],
  Mago: [
    { nome: "Cajado", bonus: 1, dano: "1d4" },
    { nome: "Centelha Arcana", bonus: 3, dano: "1d6" },
  ],
  Clérigo: [
    { nome: "Martelo", bonus: 2, dano: "1d6+1" },
    { nome: "Luz Sagrada", bonus: 3, dano: "1d6" },
  ],
  Artífice: [
    { nome: "Martelo leve", bonus: 2, dano: "1d4", alcance: "corpo" },
    { nome: "Besta leve", bonus: 3, dano: "1d8+1", alcance: "distancia" },
  ],
  Monge: [
    { nome: "Golpe desarmado", bonus: 4, dano: "1d6+2", alcance: "corpo" },
    { nome: "Dardo", bonus: 4, dano: "1d4+2", alcance: "distancia" },
  ],
};
const MAX_ATAQUES = 16;
/** Teto de inimigos num combate: ~1,3 por jogador, com mesa de até 10 jogadores. */
const MAX_INIMIGOS = 13;

/**
 * Ataques da ficha, sempre com "alcance" (corpo|distancia): o campo, se válido; senão a regra das palavras do nome.
 * Técnicas do catálogo são recalculadas pelo nível e atributos (bônus = proficiência + mod + extra; dano + mod).
 */
function _ataquesPorClasse(classe, fornecidos, at, prof) {
  const vistos = new Set();
  const validos = [];
  for (const a of fornecidos) {
    if (!a || typeof a !== "object") continue;
    const nome = safeStr(a.nome, "", 40).trim();          // 40: o nome das armas especiais ("Machado de batalha de sombra +3")
    if (!nome || vistos.has(chave(nome))) continue;
    vistos.add(chave(nome));
    const tec = C.tecnicaDoCatalogo(nome);
    if (tec) { validos.push(ataqueDaTecnica(tec, at, prof)); continue; }
    validos.push({ nome, bonus: Math.max(-5, Math.min(15, Number(a.bonus) || 0)), dano: safeStr(a.dano || "1d4", "1d4", 30) || "1d4", alcance: MP.alcanceDoAtaque(a) });
  }
  const lista = validos.length ? validos : (PADRAO_ATAQUES[classe] || PADRAO_ATAQUES.Guerreiro).map((a) => ({ ...a, alcance: MP.alcanceDoAtaque(a) }));
  return lista.slice(0, MAX_ATAQUES);
}

/**
 * Arma do catálogo como ataque da ficha (SRD 5.1): bônus = proficiência + modificador; dano = dado + modificador.
 * À distância usa Destreza; acuidade usa o maior entre Força e Destreza; o resto, Força. Versátil vale com uma mão.
 */
function ataqueDaArma(arma, at, prof, item = null) {
  const atributo = arma.alcance === "distancia" ? "des"
    : arma.props.includes("acuidade") ? (mod(at?.des) > mod(at?.for) ? "des" : "for") : "for";
  const e = item?.arma || null;                                    // arma especial: +N no acerto e no dano, dado extra
  const m = mod(at?.[atributo]) + (e?.bonus || 0);
  const dano = `${arma.dano}${m ? sinal(m) : ""}${e?.extra ? `+${e.extra}` : ""}`;
  return { nome: item ? item.nome : arma.nome, bonus: Math.max(-5, Math.min(15, (Number(prof) || 2) + m)), dano, alcance: arma.alcance };
}

/**
 * Leva 29, armas nas mãos como no BG3: dois conjuntos, corpo a corpo e à distância, cada um com a mão principal e a
 * outra mão. A arma de duas mãos ocupa as duas mãos do seu conjunto. A ordem dos ataques na ficha diz a mão: a
 * primeira arma do conjunto é a da mão principal; a segunda, a da outra mão.
 */
const CONJUNTOS = ["corpo", "distancia"];
const MAOS = ["principal", "outra"];
const conjuntoDaArma = (arma) => (arma?.alcance === "distancia" ? "distancia" : "corpo");
const maosDaArma = (arma) => (Array.isArray(arma?.props) && arma.props.includes("duasMaos") ? 2 : 1);
const NOME_CONJUNTO = { corpo: "corpo a corpo", distancia: "à distância" };
/** Quantas armas o personagem leva em mãos (ataques que são armas do catálogo): duas mãos em cada conjunto. */
const MAX_ARMAS_EQUIPADAS = CONJUNTOS.length * MAOS.length;

/**
 * Os ataques da ficha que são armas: [{ indice, ataque, arma, item }]. A arma vem do item do inventário com o mesmo
 * nome (armas especiais) ou, nas fichas de antes do inventário de armas, do catálogo (nome exato ou apelido).
 */
function armasEquipadas(f) {
  const lista = [];
  (f.ataques || []).forEach((ataque, indice) => {
    if (C.tecnicaDoCatalogo(ataque?.nome)) return;
    const item = itemDaFicha(f, ataque?.nome);
    const doItem = armaDoItem(item);
    const arma = doItem ? doItem.arma : C.armaDoAtaque(ataque?.nome);
    if (arma) lista.push({ indice, ataque, arma, item: doItem ? item : null });
  });
  return lista;
}

/** As armas em mãos por conjunto, na ordem da ficha: { corpo: [...], distancia: [...] } (itens de armasEquipadas). */
function armasPorConjunto(f) {
  const r = { corpo: [], distancia: [] };
  for (const e of armasEquipadas(f)) r[conjuntoDaArma(e.arma)].push(e);
  return r;
}

/** As armas de um conjunto que cabem nas duas mãos, na ordem (a primeira é a da mão principal). */
function queCabem(lista) {
  const dentro = [];
  let maos = 0;
  for (const e of lista) {
    const m = maosDaArma(e.arma);
    if (maos + m <= 2) { dentro.push(e); maos += m; }
  }
  return dentro;
}

const maosUsadas = (lista) => lista.reduce((s, e) => s + maosDaArma(e.arma), 0);

/**
 * As mãos da ficha: { corpo: { principal, outra, duasMaos }, distancia: {...} }, com os nomes dos ataques (null = vazia).
 * Com arma de duas mãos, `outra` fica null e `duasMaos` true. null se a ficha não tem arma em mãos.
 */
function maosDaFicha(f) {
  const por = armasPorConjunto(f);
  if (!por.corpo.length && !por.distancia.length) return null;
  const r = {};
  for (const k of CONJUNTOS) {
    const [p, o] = queCabem(por[k]);
    r[k] = { principal: p ? p.ataque.nome : null, outra: o ? o.ataque.nome : null, duasMaos: !!p && maosDaArma(p.arma) === 2 };
  }
  return r;
}

/**
 * Ficha antiga com mais armas do que cabem nas mãos (ex.: Espada grande e Machadinha, as duas de corpo a corpo):
 * as que sobram vão para o inventário e saem dos ataques. Se o inventário está cheio, ficam como estão.
 */
function acomodarArmasNasMaos(f) {
  const por = armasPorConjunto(f);
  const sobram = [];
  for (const k of CONJUNTOS) {
    const dentro = queCabem(por[k]);
    for (const e of por[k]) if (!dentro.includes(e)) sobram.push(e);
  }
  const fora = sobram.filter((e) => guardarArmaEmMaos(f, e)).sort((a, b) => b.indice - a.indice);
  for (const e of fora) f.ataques.splice(e.indice, 1);
  return fora.map((e) => e.ataque.nome);
}

/** As armas do inventário: [{ item, arma, especial }]. */
function armasDoInventario(f) {
  const lista = [];
  for (const item of f.inventario || []) {
    const a = armaDoItem(item);
    if (a) lista.push({ item, ...a });
  }
  return lista;
}

/** Uma arma como o personagem a usaria: acerto e dano dele, propriedades, raridade e bônus. */
function linhaDeArma(f, arma, item, eq, idioma) {
  const e = item?.arma || null;
  return {
    ...ataqueDaArma(arma, f.atributos, f.proficiencia, item),
    categoria: arma.categoria, props: [...arma.props], ...(arma.versatil ? { versatil: arma.versatil } : {}),
    equipada: eq.some((x) => chave(x.ataque.nome) === chave(item ? item.nome : arma.nome)),
    base: arma.nome, raridade: item?.raridade || "comum", especial: textoDaArmaEspecial(e, idioma), ...(e?.elemento ? { elemento: e.elemento } : {}),
    qtd: item ? item.qtd : 1, proficiente: C.proficienteEmArma(f.classe, arma), noInventario: !!item,
    conjunto: conjuntoDaArma(arma), maos: maosDaArma(arma),
  };
}

/**
 * O que a ficha pode empunhar: só as armas do inventário (e as que já estão em mãos), com bônus e dano do personagem.
 * `opcoes` traz as que a classe sabe usar; `semProficiencia`, as outras (dá para vender, enviar ou trocar com o grupo).
 */
function opcoesDeArmas(f, idioma = "pt") {
  const eq = armasEquipadas(f);
  const linhas = armasDoInventario(f).map((x) => linhaDeArma(f, x.arma, x.item, eq, idioma));
  // arma em mãos que não está no inventário (fichas antigas): aparece como equipada
  for (const e of eq) {
    if (!linhas.some((l) => chave(l.nome) === chave(e.ataque.nome))) linhas.push({ ...linhaDeArma(f, e.arma, null, eq, idioma), nome: e.ataque.nome, equipada: true });
  }
  const por = armasPorConjunto(f);
  return {
    classe: f.classe,
    equipadas: eq.map((e) => ({ nome: e.ataque.nome, arma: e.arma.nome })),
    // leva 29: as mãos de cada conjunto (o app novo mostra um espaço por mão)
    maos: maosDaFicha(f) || { corpo: { principal: null, outra: null, duasMaos: false }, distancia: { principal: null, outra: null, duasMaos: false } },
    podeEquiparNova: CONJUNTOS.some((k) => maosUsadas(queCabem(por[k])) < 2) && (f.ataques || []).length < MAX_ATAQUES,
    opcoes: linhas.filter((l) => l.proficiente),
    semProficiencia: linhas.filter((l) => !l.proficiente),
  };
}

/** A arma do inventário pelo nome do item (ou pelo nome da arma do catálogo, se houver um item comum dela). */
function armaDoInventario(f, nome) {
  const k = chave(nome);
  if (!k) return null;
  const lista = armasDoInventario(f);
  return lista.find((x) => chave(x.item.nome) === k) || lista.find((x) => !x.especial && chave(x.arma.nome) === k) || null;
}

/** Arma em mãos que não está no inventário (fichas antigas): vai para o inventário antes de sair das mãos. false se não cabe. */
function guardarArmaEmMaos(f, e) {
  if (e.item || itemDaFicha(f, e.ataque.nome)) return true;
  f.inventario = Array.isArray(f.inventario) ? f.inventario : [];
  if (f.inventario.length >= MAX_ITENS) return false;
  f.inventario.push({ nome: e.ataque.nome, qtd: 1, tipo: "equipamento", efeito: "", descricao: "" });
  f.equipamento = equipamentoDerivado(f.inventario);
  return true;
}

/**
 * Põe a arma `para` (do inventário) nas mãos. Leva 29: ela vai para o seu conjunto (corpo a corpo ou à distância) e
 * `mao` diz em qual mão ("principal" | "outra"); o que estava nessa mão volta para o inventário. A arma de duas mãos
 * ocupa o conjunto todo (as duas saem). Sem `mao` (app antigo): `de` sai das mãos e a nova entra onde couber; sem
 * `de` e sem lugar, recusa. Respeita a proficiência da classe. Muda f.ataques e devolve
 * { ok, antes, depois, guardadas } ou { erro } (sem mudar nada).
 */
function trocarArma(f, de, para, mao = null) {
  const achada = armaDoInventario(f, para);
  if (!achada) return { erro: C.armaDoCatalogo(para) ? `Você não tem ${C.armaDoCatalogo(para).nome} no inventário.` : "Essa arma não está no seu inventário." };
  const { arma: nova, item } = achada;
  if (!C.proficienteEmArma(f.classe, nova)) {
    return { erro: `${item.nome} não serve para a sua classe: falta a proficiência com ${chave(item.nome) === chave(nova.nome) ? "essa arma" : nova.nome}.` };
  }
  if (mao != null && !MAOS.includes(mao)) return { erro: "Escolha a mão: principal ou outra." };
  const eq = armasEquipadas(f);
  // a mesma arma já em mãos (pelo nome; ou, numa ficha antiga, a mesma arma comum com outro nome, como Cajado e Bordão)
  if (eq.some((e) => chave(e.ataque.nome) === chave(item.nome) || (!e.item && !achada.especial && e.arma.nome === nova.nome))) return { erro: `Você já está com ${item.nome}.` };
  const ataque = ataqueDaArma(nova, f.atributos, f.proficiencia, item);
  if (chave(ataque.nome) !== chave(de) && (f.ataques || []).some((a) => chave(a.nome) === chave(ataque.nome))) return { erro: `Você já tem um ataque chamado ${item.nome}.` };
  const g = JSON.parse(JSON.stringify(f));           // tudo ou nada
  g.ataques = Array.isArray(g.ataques) ? g.ataques : [];
  const guardadas = [];
  const tirar = (e) => {
    if (!guardarArmaEmMaos(g, e)) return `Seu inventário está cheio: libere espaço para guardar ${e.ataque.nome}.`;
    g.ataques.splice(e.indice, 1);
    guardadas.push(e.ataque.nome);
    return null;
  };
  if (de) {
    const e = armasEquipadas(g).find((x) => chave(x.ataque.nome) === chave(de));
    if (!e) return { erro: "Esse ataque não é uma arma que dá para trocar." };
    const falha = tirar(e);
    if (falha) return { erro: falha };
  }
  const conjunto = conjuntoDaArma(nova), precisa = maosDaArma(nova);
  const dentro = queCabem(armasPorConjunto(g)[conjunto]);
  let saem = [];
  if (precisa === 2 && (mao || de)) saem = dentro;                       // duas mãos: o conjunto todo
  else if (mao === "principal") saem = dentro.slice(0, 1);
  else if (mao === "outra") saem = dentro[0] && maosDaArma(dentro[0].arma) === 2 ? [dentro[0]] : dentro.slice(1, 2);
  else if (maosUsadas(dentro) + precisa > 2) {
    if (!de) {
      const ocupando = dentro.map((e) => e.ataque.nome).join(" e ");
      return { erro: `Suas armas ${NOME_CONJUNTO[conjunto]} já ocupam as duas mãos (${ocupando}): escolha qual sai.` };
    }
    saem = precisa === 2 ? dentro : dentro.slice(-1);                     // app antigo trocando: abre o lugar
  }
  for (const e of [...saem].sort((x, y) => y.indice - x.indice)) {
    const falha = tirar(e);
    if (falha) return { erro: falha };
  }
  if (g.ataques.length >= MAX_ATAQUES) return { erro: "Sua ficha já tem ataques demais." };
  // a mão principal é a primeira arma do conjunto: a nova entra antes das que ficaram (principal, duas mãos) ou depois
  const restantes = armasPorConjunto(g)[conjunto];
  const todas = armasEquipadas(g);
  const fim = todas.length ? todas[todas.length - 1].indice + 1 : 0;
  const pos = mao === "principal" || precisa === 2
    ? (restantes.length ? restantes[0].indice : fim)
    : (restantes.length ? restantes[restantes.length - 1].indice + 1 : fim);
  g.ataques.splice(pos, 0, ataque);
  Object.assign(f, g);
  return { ok: true, antes: guardadas[0] || null, depois: item.nome, guardadas };
}

/**
 * Leva 29: tira a arma `nome` das mãos (volta para o inventário), sem pôr outra no lugar. Não deixa a ficha sem ataque
 * nenhum. Devolve { ok, guardada } ou { erro }.
 */
function guardarArma(f, nome) {
  const e = armasEquipadas(f).find((x) => chave(x.ataque.nome) === chave(nome));
  if (!e) return { erro: "Essa arma não está nas suas mãos." };
  if ((f.ataques || []).length <= 1) return { erro: `${e.ataque.nome} é o seu único ataque: pegue outra arma antes de guardar.` };
  if (!guardarArmaEmMaos(f, e)) return { erro: `Seu inventário está cheio: libere espaço para guardar ${e.ataque.nome}.` };
  f.ataques.splice(e.indice, 1);
  return { ok: true, guardada: e.ataque.nome };
}

/**
 * Entrega uma unidade da arma `nome` do inventário de `de` para o de `para` (fora de combate; o servidor confere isso).
 * Se a arma estava em mãos e não sobra outra igual, ela sai das mãos; a única arma em mãos não pode ser entregue,
 * a não ser que `recebe` (numa troca) seja uma arma que a classe usa: aí ela entra no lugar.
 * Muda as duas fichas e devolve { ok, item, desarmou } ou { erro }.
 */
function entregarArma(de, para, nome, recebe = null) {
  const achada = armasDoInventario(de).find((x) => chave(x.item.nome) === chave(nome));
  if (!achada) return { erro: "Você não tem essa arma no inventário." };
  const { item } = achada;
  para.inventario = Array.isArray(para.inventario) ? para.inventario : [];
  const igual = itemDaFicha(para, item.nome);
  if (igual ? igual.qtd >= MAX_QTD : para.inventario.length >= MAX_ITENS) return { erro: `O inventário de ${para.nome} está cheio.` };
  const emMaos = armasEquipadas(de).find((e) => chave(e.ataque.nome) === chave(item.nome));
  let desarmou = false, substituta = null;
  if (emMaos && item.qtd <= 1) {
    if ((de.ataques || []).length <= 1) {
      const r = recebe ? armaDoItem(recebe) : null;
      if (!r || !C.proficienteEmArma(de.classe, r.arma)) return { erro: `${item.nome} é a sua única arma em mãos: pegue outra antes de entregar.` };
      substituta = ataqueDaArma(r.arma, de.atributos, de.proficiencia, recebe);
    }
    if (substituta) de.ataques[emMaos.indice] = substituta;
    else de.ataques.splice(emMaos.indice, 1);
    desarmou = true;
  }
  const copia = { ...item, qtd: 1, ...(item.arma ? { arma: { ...item.arma } } : {}) };
  item.qtd -= 1;
  if (item.qtd <= 0) de.inventario = de.inventario.filter((x) => x !== item);
  de.equipamento = equipamentoDerivado(de.inventario);
  if (igual) igual.qtd += 1;
  else para.inventario.push(copia);
  para.equipamento = equipamentoDerivado(para.inventario);
  return { ok: true, item: item.nome, desarmou };
}

/** Troca de armas entre duas fichas (A dá `deA`, B dá `deB`): tudo ou nada. Devolve { ok } ou { erro }. */
function trocarArmasEntre(a, deA, b, deB) {
  const ca = JSON.parse(JSON.stringify(a)), cb = JSON.parse(JSON.stringify(b));
  const itemA = armasDoInventario(ca).find((x) => chave(x.item.nome) === chave(deA))?.item;
  const itemB = armasDoInventario(cb).find((x) => chave(x.item.nome) === chave(deB))?.item;
  if (!itemA) return { erro: `${a.nome} não tem mais ${deA}.` };
  if (!itemB) return { erro: `${b.nome} não tem mais ${deB}.` };
  const copiaA = JSON.parse(JSON.stringify(itemA)), copiaB = JSON.parse(JSON.stringify(itemB));
  const r1 = entregarArma(ca, cb, deA, copiaB);
  if (r1.erro) return { erro: r1.erro.replace("Você não tem", `${a.nome} não tem`).replace("a sua única arma", `a única arma de ${a.nome}`).replace(/: pegue outra antes de entregar\./, ".") };
  const r2 = entregarArma(cb, ca, deB, copiaA);
  if (r2.erro) return { erro: r2.erro.replace("Você não tem", `${b.nome} não tem`).replace("a sua única arma", `a única arma de ${b.nome}`).replace(/: pegue outra antes de entregar\./, ".") };
  Object.assign(a, ca);
  Object.assign(b, cb);
  return { ok: true };
}

/** Crítico com 19 numa arma especial: ajusta a rolagem de ataque montada com ela. */
function aoMontarRolagemDaArma(f, rol) {
  if (!f || rol?.tipo !== "ataque") return rol;
  const nome = String(rol.rotulo || "").split(" vs ")[0];
  const e = armaDoItem(itemDaFicha(f, nome))?.especial;
  if (e?.critMin === 19) rol.critMin = Math.min(Number(rol.critMin) || 20, 19);
  return rol;
}

/**
 * Técnica do catálogo como ataque da ficha. Técnica de efeito (Passo do Vento, Defesa Paciente...) não tem dado:
 * vai com dano "" e `efeito` (o texto curto do que faz), e o servidor resolve sem rolagem.
 */
function ataqueDaTecnica(t, at, prof) {
  const m = mod(at?.[t.atributo]);
  if (t.util) return { nome: t.nome, bonus: 0, dano: "", alcance: t.alcance, efeito: t.resumo || "", utilidade: true };
  return { nome: t.nome, bonus: Math.max(-5, Math.min(25, prof + m + (t.bonusExtra || 0))), dano: m ? `${t.dano}${sinal(m)}` : t.dano, alcance: t.alcance };
}

/**
 * Monge: o golpe desarmado e as manoplas usam o dado das artes marciais do nível (1d6 → 1d12), pelo maior entre
 * Força e Destreza. Muda a lista de ataques no lugar (só o primeiro dado; o resto da expressão, como joias e bônus, fica).
 */
function artesMarciais(ataques, at, prof, nivel) {
  const dado = dadoMarcial(nivel);
  const m = Math.max(mod(at?.for), mod(at?.des));
  // o Monge sempre tem o golpe desarmado (a ficha que veio sem ele ganha, no começo da lista)
  if (!ataques.some((a) => chave(a.nome) === "golpe desarmado")) ataques.unshift({ nome: "Golpe desarmado", bonus: 0, dano: "1d6", alcance: "corpo" });
  for (const a of ataques) {
    const k = chave(a.nome);
    if (k === "golpe desarmado") {
      a.dano = `${dado}${m ? sinal(m) : ""}`;
      a.bonus = Math.max(-5, Math.min(15, prof + m));
      a.alcance = "corpo";
    } else if (k.startsWith("manoplas")) {
      const fd = (s) => { const x = String(s).match(/^(\d+)d(\d+)/); return x ? Number(x[1]) * (Number(x[2]) + 1) / 2 : 0; };
      if (fd(dado) > fd(a.dano)) a.dano = String(a.dano).replace(/^\d+d\d+/, dado);
    }
  }
  return ataques;
}

function safeStr(v, def, max) {
  let s = String(v ?? def);
  // Remove control chars
  s = s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\uFFFE\uFFFF\uFFFD]/g, "");
  // Remove lone surrogates (high without low, low without high)
  s = s.replace(/(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/g, "");
  // Truncate preserving surrogate pairs
  if (s.length > max) {
    s = s.substring(0, max);
    const last = s.charCodeAt(max - 1);
    if (last >= 0xD800 && last <= 0xDBFF) s = s.substring(0, max - 1);
  }
  return s;
}

function mod(valor) {
  const n = Number(valor ?? 10);
  return Math.floor((n - 10) / 2);
}

/** Número com sinal: 3 -> "+3", -1 -> "-1". */
function sinal(n) {
  const v = Number(n) || 0;
  return v >= 0 ? `+${v}` : `${v}`;
}

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras. */
function chave(s) {
  return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const d = (faces, rng = Math.random) => 1 + Math.floor(rng() * faces);

/**
 * Rola expressão como "2d6+3" ou "1d8-1". Em crítico, dobra dados (não bônus).
 */
function rolar(expr, critico = false, rng = Math.random) {
  const s = String(expr || "1d4").replace(/\s/g, "").toLowerCase();
  const re = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g;
  let total = 0;
  const dados = [];
  const pecas = [];          // [faces, valor com sinal], para o app mostrar cada dado rolando
  let m;
  while ((m = re.exec(s))) {
    if (m[3]) {
      const qtd = Math.min(40, Number(m[2] || 1) * (critico ? 2 : 1));
      const faces = Math.max(1, Math.min(100, Number(m[3])));
      const sg = m[1] === "-" ? -1 : 1;
      for (let i = 0; i < qtd; i++) { const r = d(faces, rng); dados.push(r); pecas.push([faces, sg * r]); total += sg * r; }
    } else if (m[5]) {
      total += (m[4] === "-" ? -1 : 1) * Number(m[5]);
    }
  }
  return { total: Math.max(0, total), dados, pecas };
}

/**
 * Os dados de um dano (ou cura) para o app animar: cada dado com as faces e o valor, e o resto
 * (modificador, elementos, talentos) em `fixo`, de modo que a soma das peças + fixo = total.
 */
function resumoDano(r, totalFinal, critico = false) {
  const pecas = (r?.pecas || []).slice(0, 12);
  const soma = pecas.reduce((s, [, v]) => s + v, 0);
  const total = Math.max(0, Math.round(Number(totalFinal ?? r?.total) || 0));
  return { pecas, fixo: total - soma, total, ...(critico ? { critico: true } : {}) };
}

function bonusPericia(f, pericia) {
  const atr = PERICIAS[pericia] ?? "sab";
  const treinada = (f.pericias || []).some((p) => p.toLowerCase() === pericia.toLowerCase());
  return mod(f.atributos?.[atr]) + (treinada ? f.proficiencia || 2 : 0);
}

// ── Magias, mana, inventário e evolução ──
const CONJURADORES = { Mago: "int", Clérigo: "sab", Artífice: "int" };     // classe que conjura → atributo da magia
const NIVEIS_PONTOS = [4, 8, 12, 16, 19];                    // +2 pontos de atributo
const NIVEIS_TECNICA = [2, 3, 5, 7, 9, 11, 13, 15, 17, 19];  // Guerreiro, Ladino e Monge: +1 técnica
const CLASSES_DE_TECNICA = ["Guerreiro", "Ladino", "Monge"];
const MAGIAS_POR_NIVEL = { Mago: 2, Clérigo: 1, Artífice: 1 };
const MAGIAS_INICIAIS = { Mago: 3, Clérigo: 2, Artífice: 2 };
const NIVEL_MAXIMO = 20;
const MAX_SOMA_ATRIBUTOS = 72;                               // na criação; cada nível de pontos soma +2
const TIPOS_ITEM = ["pocao", "rapido", "equipamento", "municao", "outro"];
const TIPOS_RAPIDOS = ["pocao", "rapido"];
const RARIDADES_ITEM = ["comum", "incomum", "raro", "epico", "lendario"];
const OURO_INICIAL = 15;
const MAX_ITENS = 30;
const MAX_QTD = 99;
const MAX_MAGIAS = 40;
const POCAO_DE_CURA = { nome: "Poção de cura", qtd: 2, tipo: "pocao", efeito: "cura 2d4+2", descricao: "Um frasco que fecha ferimentos." };

const circuloMaximo = (nivel) => Math.min(5, Math.ceil(Math.max(1, nivel) / 2));
const pontosGanhos = (nivel) => 2 * NIVEIS_PONTOS.filter((n) => n <= nivel).length;
const ehConjurador = (classe) => !!CONJURADORES[classe];
function manaMaxima(classe, nivel, at) {
  const atr = CONJURADORES[classe];
  return atr ? Math.max(2, 2 + 2 * nivel + mod(at?.[atr])) : 0;
}
/** Bônus de ataque mágico = proficiência + mod(atributo da classe). */
function bonusMagia(f) { return (f.proficiencia || 2) + mod(f.atributos?.[CONJURADORES[f.classe] || "int"]); }

/**
 * Efeito de item que o servidor aplica: "cura NdM+K" (N 1–10, M 4/6/8/10/12, K 0–20). Devolve o texto limpo,
 * "" para vazio, ou null se for inválido.
 */
function efeitoDeItem(v) {
  const s = String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!s) return "";
  // "mana N" (1 a 30): devolve energia de conjurar
  const mm = s.match(/^mana (\d{1,2})$/);
  if (mm) return Number(mm[1]) >= 1 && Number(mm[1]) <= 30 ? `mana ${Number(mm[1])}` : null;
  const m = s.match(/^cura (\d{1,2})d(\d{1,2})(?: ?\+ ?(\d{1,2}))?$/);
  if (!m) return null;
  const n = Number(m[1]), faces = Number(m[2]), k = Number(m[3] || 0);
  if (n < 1 || n > 10 || ![4, 6, 8, 10, 12].includes(faces) || k > 20) return null;
  return `cura ${n}d${faces}${k ? `+${k}` : ""}`;
}

/** Item guardado na ficha (leitura tolerante: tipo inválido vira "outro", efeito inválido some). null se não tem nome. */
function normalizarItem(it, semente = "") {
  if (!it || typeof it !== "object") return null;
  const nome = safeStr(it.nome, "", 40).trim();
  if (!nome) return null;
  const qtd = Math.max(1, Math.min(MAX_QTD, Math.floor(Number(it.qtd)) || 1));
  const tipo = TIPOS_ITEM.includes(it.tipo) ? it.tipo : "outro";
  const efeito = TIPOS_RAPIDOS.includes(tipo) ? efeitoDeItem(it.efeito) || "" : "";   // só poção e item rápido têm efeito
  // raridade (itens do saque e da loja): só entra quando existe, para os itens antigos ficarem como eram
  let raridade = RARIDADES_ITEM.includes(it.raridade) ? it.raridade : null;
  // arma especial (só o servidor cria, no saque): a arma do catálogo e os bônus dela
  const arma = tipo === "equipamento" ? armaEspecialValida(it.arma) : null;
  // peça de equipamento (capacete, botas, companheiro...): também só o servidor cria
  // peça antiga (armadura, elmo, botas, escudo, colar, bicho que o Mestre pôs no inventário): reconhecida pelo nome
  // (raridade e bônus sorteados uma vez, com a semente do jogador: ler de novo dá o mesmo)
  // (a peça antiga gravada antes do sorteio, com +1 e sem raridade, é sorteada também)
  const semPeca = !it.peca || (it.peca.legado === true && !raridade);
  const legada = !arma && !raridade && semPeca && (tipo === "equipamento" || tipo === "outro") && !C.armaDoAtaque(nome) ? EQ.pecaLegada(nome, semente) : null;
  if (legada) raridade = legada.raridade;
  const tipoFinal = legada ? "equipamento" : tipo;
  const peca = tipoFinal === "equipamento" && !arma ? legada?.peca || EQ.pecaValida(it.peca) : null;
  // joia da forja (leva 25): a que o servidor criou ou uma pelo nome ("Rubi lapidado", "Safira")
  const joia = !arma && !peca && !TIPOS_RAPIDOS.includes(tipoFinal) ? FJ.joiaDoCodigo(it.joia)?.codigo || FJ.joiaPeloNome(nome) : "";
  if (joia && !raridade) raridade = FJ.joiaDoCodigo(joia).raridade;
  // leva 27: item da história (o Mestre deu e marcou, ou o jogo não reconheceu): não vende
  const origem = it.origem === "historia" && !arma && !peca && !joia && !TIPOS_RAPIDOS.includes(tipoFinal) && tipoFinal !== "municao" ? { origem: "historia" } : {};
  return { nome, qtd, tipo: joia ? "outro" : tipoFinal, efeito, descricao: safeStr(it.descricao, "", 200), ...(raridade ? { raridade } : {}), ...(arma ? { arma } : {}), ...(peca ? { peca } : {}), ...(joia ? { joia } : {}), ...origem };
}

/** Dados extras de dano que uma arma especial pode ter. */
const DADOS_EXTRAS_ARMA = ["1d4", "1d6", "1d8"];
/**
 * Campo `arma` de um item: { base (arma do catálogo), bonus 0–3 no acerto e no dano, extra (dado a mais),
 * elemento, critMin 19 (crítico com 19 ou 20) }. null se não vale.
 */
function armaEspecialValida(a) {
  if (!a || typeof a !== "object") return null;
  const base = C.armaDoCatalogo(a.base);
  if (!base) return null;
  const bonus = Math.max(0, Math.min(3, Math.floor(Number(a.bonus)) || 0));
  const extra = DADOS_EXTRAS_ARMA.includes(a.extra) ? a.extra : "";
  const elemento = ELEMENTOS.includes(a.elemento) ? a.elemento : "";
  // joias engastadas na forja (leva 25): no máximo os encaixes da arma
  const joias = FJ.joiasValidas(a.joias);
  const r = { base: base.nome, bonus, ...(extra ? { extra } : {}), ...(elemento ? { elemento } : {}), ...(Number(a.critMin) === 19 ? { critMin: 19 } : {}) };
  const enc = FJ.encaixes(r);
  if (joias.length) r.joias = joias.slice(0, Math.max(0, enc.livres));
  if (a.forjada === true) r.forjada = true;
  return r;
}

/** A arma que um item do inventário representa: { arma (do catálogo), especial (bônus) ou null }; null se não é arma. */
function armaDoItem(it) {
  if (!it || typeof it !== "object" || !(Number(it.qtd) > 0)) return null;
  if (it.arma) {
    const arma = C.armaDoCatalogo(it.arma.base);
    return arma ? { arma, especial: it.arma } : null;
  }
  if (TIPOS_RAPIDOS.includes(it.tipo) || it.tipo === "municao") return null;
  const arma = C.armaDoAtaque(it.nome);
  return arma ? { arma, especial: null } : null;
}

/** "+2 no acerto e no dano · +1d6 de fogo · crítico com 19 ou 20" ("" numa arma comum). */
function textoDaArmaEspecial(e, idioma = "pt") {
  if (!e) return "";
  const en = idioma === "en";
  const NOMES_EN = { fogo: "fire", gelo: "ice", raio: "lightning", veneno: "poison", luz: "radiant", sombra: "shadow" };
  return [
    e.bonus ? (en ? `+${e.bonus} to hit and damage` : `+${e.bonus} no acerto e no dano`) : "",
    e.extra ? (en ? `+${e.extra} ${NOMES_EN[e.elemento] || ""} damage`.replace("  ", " ") : `+${e.extra} de ${e.elemento || "dano"}`) : "",
    e.critMin === 19 ? (en ? "critical on 19 or 20" : "crítico com 19 ou 20") : "",
    ...(e.joias || []).map((c) => { const j = FJ.joiaDoCodigo(c); return j ? (en ? `${j.nomeEn}: +${j.dado} ${NOMES_EN[j.elemento]}` : `${j.nome}: +${j.dado} de ${j.elemento}`) : ""; }),
  ].filter(Boolean).join(" · ");
}

/** Junta itens de mesmo nome (soma as quantidades) e limita a 30. */
function juntarItens(lista, semente = "") {
  const saida = [];
  for (const bruto of lista) {
    const it = normalizarItem(bruto, semente);
    if (!it) continue;
    const igual = saida.find((x) => chave(x.nome) === chave(it.nome));
    if (igual) igual.qtd = Math.min(MAX_QTD, igual.qtd + it.qtd);
    else if (saida.length < MAX_ITENS) saida.push(it);
  }
  return saida;
}

/** Inventário: o da ficha; ficha antiga (sem inventário) converte o equipamento e ganha 2 Poções de cura, uma vez. */
function inventarioDe(v, semente = "") {
  if (Array.isArray(v.inventario)) return juntarItens(v.inventario, semente);
  const equip = (Array.isArray(v.equipamento) ? v.equipamento : []).map((s) => ({ nome: safeStr(s, "", 40), qtd: 1, tipo: "equipamento" }));
  return juntarItens([...equip, { ...POCAO_DE_CURA }], semente);
}

/** Lista de textos para os apps antigos, derivada do inventário. */
const equipamentoDerivado = (inv) => inv.map((i) => (i.qtd > 1 ? `${i.nome} (×${i.qtd})` : i.nome)).slice(0, MAX_ITENS);

/** Magia guardada: as do catálogo valem pelo catálogo; as desconhecidas (fichas antigas) viram utilidade de 1º círculo. */
function normalizarMagia(m, nivel) {
  if (!m || typeof m !== "object") return null;
  const nome = safeStr(m.nome, "", 30).trim();
  if (!nome) return null;
  const desc = safeStr(m.descricao, "", 300);
  const cat = C.magiaDoCatalogo(nome);
  if (cat) return C.magiaParaFicha(cat, nivel, desc);
  return { nome, circulo: 1, tipo: "utilidade", efeito: "", alcance: "pessoal", custo: C.custoDe(1), descricao: desc };
}

/** Quantas pendências guardadas (aceita o formato público, com "quantas"). */
const qtdPendencia = (p) => Math.max(0, Math.floor(Number(typeof p === "object" && p ? p.quantas : p)) || 0);

/** Opções de evolução para a ficha: magias da classe até o círculo do nível e técnicas até o nível, sem as já conhecidas. */
function opcoesDeMagia(f) {
  const conhecidas = new Set((f.magias || []).map((m) => chave(m.nome)));
  return C.magiasDaClasse(f.classe, circuloMaximo(f.nivel)).filter((m) => !conhecidas.has(chave(m.nome))).map((m) => C.magiaParaFicha(m, f.nivel));
}
function opcoesDeAtaque(f) {
  const conhecidos = new Set((f.ataques || []).map((a) => chave(a.nome)));
  return C.tecnicasDaClasse(f.classe, f.nivel).filter((t) => !conhecidos.has(chave(t.nome)))
    .map((t) => ({ ...ataqueDaTecnica(t, f.atributos, f.proficiencia), nivelMinimo: t.nivelMinimo, descricao: t.descricao }));
}

/** Pendências públicas (null quando não há): pontos e as opções prontas de magias e técnicas. */
function pendenciasDe(guardadas, f) {
  const p = guardadas && typeof guardadas === "object" ? guardadas : {};
  const saida = {};
  const folga = ATRIBUTOS.reduce((s, a) => s + (20 - f.atributos[a]), 0);
  const pontos = Math.min(qtdPendencia(p.pontos), folga);
  if (pontos > 0) saida.pontos = pontos;
  const om = opcoesDeMagia(f), qm = Math.min(qtdPendencia(p.magias), om.length);
  if (qm > 0) saida.magias = { quantas: qm, opcoes: om };
  const oa = opcoesDeAtaque(f), qa = Math.min(qtdPendencia(p.ataques), oa.length);
  if (qa > 0) saida.ataques = { quantas: qa, opcoes: oa };
  return Object.keys(saida).length ? saida : null;
}

/** O que um personagem ganha ao chegar no nível `nivel`: { pontos, magias, ataques }. */
function ganhosDoNivel(classe, nivel) {
  return {
    pontos: NIVEIS_PONTOS.includes(nivel) ? 2 : 0,
    magias: MAGIAS_POR_NIVEL[classe] || 0,
    ataques: CLASSES_DE_TECNICA.includes(classe) && NIVEIS_TECNICA.includes(nivel) ? 1 : 0,
  };
}
/** Soma os ganhos do nível às pendências guardadas (formato interno: só as quantidades). */
function somarPendencias(guardadas, ganhos) {
  const p = guardadas && typeof guardadas === "object" ? guardadas : {};
  return {
    pontos: qtdPendencia(p.pontos) + ganhos.pontos,
    magias: qtdPendencia(p.magias) + ganhos.magias,
    ataques: qtdPendencia(p.ataques) + ganhos.ataques,
  };
}

/**
 * Gera ficha a partir do JSON da IA + conceito. Também converte fichas antigas na leitura (sem gravar nada):
 * equipamento → inventário (+2 Poções de cura), magias {nome, descricao} → formato do catálogo, mana e alcance dos ataques.
 */
function normalizarFicha(dados, uid, conceito) {
  const v = dados || {};
  const lvl = Math.max(1, Math.min(NIVEL_MAXIMO, Math.floor(Number(v.nivel)) || 1));
  const at = {};
  for (const a of ATRIBUTOS) at[a] = Math.max(3, Math.min(20, Number(v.atributos?.[a]) || 10));
  // Soma máxima: 72 na criação (73 no Humano, versátil), mais os pontos ganhos por nível — reduz aos poucos a partir dos maiores atributos
  const MAX_SOMA = MAX_SOMA_ATRIBUTOS + (v.raca === "Humano" ? 1 : 0) + pontosGanhos(lvl);
  let soma = ATRIBUTOS.reduce((s, a) => s + at[a], 0);
  if (soma > MAX_SOMA) {
    let excedente = soma - MAX_SOMA;
    while (excedente > 0) {
      const ordem = [...ATRIBUTOS].sort((a, b) => at[b] - at[a]);
      let mexeu = false;
      for (const a of ordem) {
        if (excedente <= 0) break;
        if (at[a] > 3) { at[a]--; excedente--; mexeu = true; }
      }
      if (!mexeu) break;
    }
  }
  const classe = CLASSES.includes(v.classe) ? v.classe : "Guerreiro";
  const prof = Math.ceil(1 + lvl / 4);
  const dv = DADO_DE_VIDA[classe] || 8;
  const pvMax = dv + mod(at.con) + (lvl - 1) * (Math.floor(dv / 2) + 1 + mod(at.con));
  const pvMaxFinal = Math.max(1, pvMax);
  // PV guardado vale, inclusive 0 (personagem caído). Só uma ficha nova, sem PV, começa com a vida cheia.
  const pvGuardado = v.pv === undefined || v.pv === null || v.pv === "" ? NaN : Number(v.pv);
  const pv = Number.isFinite(pvGuardado) ? Math.max(0, Math.min(Math.round(pvGuardado), pvMaxFinal)) : pvMaxFinal;
  const manaMax = manaMaxima(classe, lvl, at);
  const manaGuardada = v.mana === undefined || v.mana === null || v.mana === "" ? NaN : Number(v.mana);
  const mana = Number.isFinite(manaGuardada) ? Math.max(0, Math.min(Math.round(manaGuardada), manaMax)) : manaMax;
  const vistas = new Set();
  const magias = (Array.isArray(v.magias) ? v.magias : []).map((m) => normalizarMagia(m, lvl))
    .filter((m) => m && !vistas.has(chave(m.nome)) && vistas.add(chave(m.nome))).slice(0, MAX_MAGIAS);
  const inventario = inventarioDe(v, uid || "");
  const anotacoes = safeStr(v.anotacoes ?? v.notas, "", 1000);
  const f = {
    uid,
    xp: Math.max(0, Math.floor(Number(v.xp)) || 0),
    nome: safeStr(v.nome, "Herói", 30),
    sexo: SEXOS.includes(v.sexo) ? v.sexo : "Masculino",
    raca: RACAS.includes(v.raca) ? v.raca : "Humano",
    classe,
    antecedente: safeStr(v.antecedente, "", 30),
    nivel: lvl,
    proficiencia: prof,
    atributos: at,
    pvMax: pvMaxFinal,
    pv,
    manaMax,
    mana,
    // CA guardada (vem da criação); Artífice (10 + Des + 1) e Monge (10 + Des + Sab) nunca ficam abaixo da conta da classe
    ca: Math.max(10, Number(v.ca) || 10, classe === "Artífice" ? 11 + mod(at.des) : classe === "Monge" ? 10 + mod(at.des) + mod(at.sab) : 0),
    imagem: safeStr(v.imagem, "", 500),
    pericias: (Array.isArray(v.pericias) ? v.pericias : []).filter((p) => PERICIAS[p]).slice(0, Math.max(1, 2 + mod(at.int))),
    ataques: _ataquesPorClasse(classe, Array.isArray(v.ataques) ? v.ataques : [], at, prof),
    magias,
    inventario,
    equipamento: equipamentoDerivado(inventario),
    tracos: {
      personalidade: safeStr(v.tracos?.personalidade, "", 200),
      ideal: safeStr(v.tracos?.ideal, "", 200),
      vinculo: safeStr(v.tracos?.vinculo, "", 200),
      defeito: safeStr(v.tracos?.defeito, "", 200),
    },
    aparencia: aparenciaValida(v.aparencia),   // 0.2.32: cabelo, barba, pele e roupa no mapa 3D ({} = automático)
    dica: safeStr(v.dica, "", 200),
    conceito: conceito || safeStr(v.conceito, "", 300),
    notas: anotacoes,
    anotacoes,
    // Ouro (loja da vila e saque) e o descanso curto: o ato (que o app lê) e o dia do jogo em que foi usado (que vale).
    // Ficha antiga começa com o ouro inicial.
    ouro: v.ouro === undefined || v.ouro === null ? OURO_INICIAL : Math.max(0, Math.min(99999, Math.floor(Number(v.ouro)) || 0)),
    descanso: Math.max(0, Math.min(3, Math.floor(Number(v.descanso)) || 0)),
    descansoDia: Math.max(0, Math.min(99999, Math.floor(Number(v.descansoDia)) || 0)),
  };
  if (classe === "Monge") artesMarciais(f.ataques, at, prof, lvl);
  // Draconato: a linhagem (elemento do sopro e da resistência); fogo se não escolheu
  if (f.raca === "Draconato") f.linhagem = LINHAGENS.includes(v.linhagem) ? v.linhagem : "fogo";
  // Condições com duração (envenenado, protegido...): só aparecem na ficha enquanto valem
  const condicoes = statusValidos(v.status);
  if (condicoes.length && f.pv > 0) f.status = condicoes;
  // Talentos, subclasse e redistribuições: só entram na ficha quando existem (ficha antiga sai igual)
  const prog = PG.daFicha(v, classe, lvl);
  if (prog.talentos.length) f.talentos = prog.talentos;
  if (prog.subclasse) f.subclasse = prog.subclasse;
  if (prog.redistribuicoes) f.redistribuicoes = prog.redistribuicoes;
  if (prog.escolhas) f.escolhas = prog.escolhas;
  if (prog.bonus) f.bonus = prog.bonus;
  // Peças vestidas (capacete, botas...): só entram quando há alguma
  const equipados = EQ.equipadosValidos(v.equipados, inventario);
  if (equipados) {
    f.equipados = equipados;
    // bônus somado (com teto) para o app mostrar; as rolagens recalculam pelo progressao.efeitos
    const b = EQ.bonusDoEquipamento(f);
    const soma = {};
    for (const k of EQ.CATEGORIAS) if (b[k]) soma[k] = b[k];
    if (Object.keys(soma).length) f.bonusEquipamento = { ...soma, fontes: b.fontes };
  }
  // leva 28: os testes contra a morte (só enquanto caído) e as reações automáticas escolhidas na ficha
  const morte = testesDeMorteValidos(v.morte);
  if (morte && f.pv <= 0) f.morte = morte;
  const reacoes = reacoesValidas(v.reacoes);
  if (reacoes) f.reacoes = reacoes;
  // leva 29: o que não cabe nas mãos (ficha antiga) vai para o inventário; e as mãos para o app mostrar
  acomodarArmasNasMaos(f);
  const maos = maosDaFicha(f);
  if (maos) f.maos = maos;
  f.pendencias = pendenciasDe(v.pendencias, f);
  return f;
}

/** Testes contra a morte de quem está caído: { sucessos, falhas, estavel?, fora? } (0 a 3 cada); null se não há. */
function testesDeMorteValidos(m) {
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  const n = (x) => Math.max(0, Math.min(3, Math.floor(Number(x)) || 0));
  const r = { sucessos: n(m.sucessos), falhas: n(m.falhas) };
  if (m.estavel === true) r.estavel = true;
  if (m.fora === true) r.fora = true;
  return r.sucessos || r.falhas || r.estavel || r.fora ? r : null;
}
/** Reações que a ficha usa sozinha (Escudo Arcano, Contramágica): "sempre" (padrão) ou "nunca". null se ficou tudo no padrão. */
const REACOES = ["escudo", "contramagica"];
function reacoesValidas(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = {};
  for (const k of REACOES) if (v[k] === "nunca") r[k] = "nunca";
  return Object.keys(r).length ? r : null;
}

/** O ataque da ficha com esse nome (lista fechada: sem cair no primeiro). Aceita parte do nome com 4+ letras. */
function ataqueDaFicha(ficha, nome) {
  const k = chave(nome);
  if (!k) return null;
  const ataques = ficha.ataques || [];
  return ataques.find((a) => chave(a.nome) === k)
    || (k.length >= 4 ? ataques.find((a) => chave(a.nome).includes(k) || k.includes(chave(a.nome))) : null)
    || null;
}
/** A magia da ficha com esse nome (só nome exato, sem acentos/maiúsculas). */
function magiaDaFicha(ficha, nome) {
  const k = chave(nome);
  return k ? (ficha.magias || []).find((m) => chave(m.nome) === k) || null : null;
}
/** O item do inventário com esse nome. */
function itemDaFicha(ficha, nome) {
  const k = chave(nome);
  return k ? (ficha.inventario || []).find((i) => chave(i.nome) === k) || null : null;
}
const temItemRapido = (ficha) => (ficha.inventario || []).some((i) => TIPOS_RAPIDOS.includes(i.tipo) && i.qtd > 0);

/**
 * Rolagem de iniciativa (d20 + DES).
 */
function iniciativa(ficha) {
  return d(20) + mod(ficha.atributos.des) + PG.efeitos(ficha).iniciativa;
}

// ── Elementos e condições (as regras ficam em melhorias.js; aqui só o que a ficha e o inimigo guardam) ──
const ELEMENTOS = ["fogo", "gelo", "raio", "veneno", "luz", "sombra"];
// leva 25: as condições das magias e técnicas de efeito (regras em melhorias.js e efeitos.js)
const STATUS = ["envenenado", "em_chamas", "atordoado", "protegido", "regenerando",
  "abencoado", "orientado", "escudo", "adormecido", "veloz", "lento", "preso", "oculto", "infundido", "marcado", "focado", "iludido", "blindado",
  "esquivando"];   // combate tático: a ação Esquivar (CA +4 até a próxima vez)
const MAX_TURNOS_STATUS = 5;
/** Condições que guardam um elemento: infundido (o dano extra) e blindado (a resistência; "todos" = a todos). */
const STATUS_COM_ELEMENTO = ["infundido", "blindado"];
/** Lista de elementos válidos, sem repetir (aceita com ou sem acento e maiúsculas). */
function elementosValidos(v) {
  const saida = [];
  for (const x of Array.isArray(v) ? v : []) { const e = chave(x); if (ELEMENTOS.includes(e) && !saida.includes(e)) saida.push(e); }
  return saida;
}
/** Condições válidas de uma ficha ou inimigo: [{ tipo, turnos }], uma de cada tipo, com 1 a 5 turnos. */
function statusValidos(v) {
  const saida = [];
  for (const s of Array.isArray(v) ? v : []) {
    const turnos = Math.min(MAX_TURNOS_STATUS, Math.floor(Number(s?.turnos)) || 0);
    if (s && STATUS.includes(s.tipo) && turnos > 0 && !saida.some((x) => x.tipo === s.tipo)) {
      const el = STATUS_COM_ELEMENTO.includes(s.tipo) && (ELEMENTOS.includes(s.elemento) || s.elemento === "todos") ? s.elemento : "";
      saida.push({ tipo: s.tipo, turnos, ...(el ? { elemento: el } : {}) });
    }
  }
  return saida;
}

/**
 * Elementos a que uma ficha ou um inimigo resiste (metade do dano): o que o inimigo tem em `resistencias`;
 * no personagem, a raça (Anão: veneno; Infernal: fogo; Draconato: a linhagem) e a armadura infundida (blindado).
 */
function resistencias(alvo) {
  const lista = Array.isArray(alvo?.resistencias) ? [...alvo.resistencias] : [];
  if (alvo?.uid) {
    if (alvo.raca === "Anão") lista.push("veneno");
    if (alvo.raca === "Infernal") lista.push("fogo");
    if (alvo.raca === "Draconato") lista.push(LINHAGENS.includes(alvo.linhagem) ? alvo.linhagem : "fogo");
  }
  const b = statusValidos(alvo?.status).find((s) => s.tipo === "blindado" && s.elemento);
  if (b) lista.push(...(b.elemento === "todos" ? ELEMENTOS : [b.elemento]));
  return [...new Set(lista)];
}

function criarInimigo(id, dados) {
  // fraquezas, resistências e imunidades só entram quando o Mestre mandou alguma (inimigo comum fica como sempre foi)
  const extras = {};
  for (const k of ["fraquezas", "resistencias", "imunidades"]) { const l = elementosValidos(dados[k]); if (l.length) extras[k] = l; }
  if (dados.chefe === true) extras.chefe = true;
  return {
    ...extras,
    id, nome: dados.nome, pv: Math.max(1, dados.pv || 7),
    pvMax: Math.max(1, dados.pv || 7), ca: Math.max(10, dados.ca || 13),
    ataque: Number(dados.ataque) || 4, dano: dados.dano || "1d6+2", des: Number(dados.des) || 2,
    alcance: dados.alcance === "distancia" ? "distancia" : "corpo",
    ...(ELEMENTOS.includes(chave(dados.elemento)) ? { elemento: chave(dados.elemento) } : {}),
    // espécie para o ícone do inimigo (o mesmo ícone serve para "Goblin 1" e "Goblin Arqueiro")
    ...(typeof dados.tipo === "string" && dados.tipo.trim() ? { tipo: dados.tipo.trim().toLowerCase().slice(0, 30) } : {}),
  };
}

function iniciarCombate(jogadores, inimigosDados) {
  const ordem = [];
  for (const f of Object.values(jogadores)) {
    if (!f.pv || f.pv <= 0) continue;
    ordem.push({ id: f.uid, tipo: "pj", nome: f.nome, ini: d(20) + mod(f.atributos.des) + PG.efeitos(f).iniciativa });
  }
  const inimigos = inimigosDados.map((d, i) => ({ ...criarInimigo(`ini_${i}`, d), ...(d.golpes > 1 ? { golpes: Math.min(5, Math.floor(d.golpes)) } : {}) }));   // golpes: só escalarEncontro põe (reforço não ganha)
  for (const i of inimigos) ordem.push({ id: i.id, tipo: "ini", nome: i.nome, ini: d(20) + i.des });
  ordem.sort((a, b) => b.ini - a.ini || Math.random() - 0.5);
  return { rodada: 1, vez: 0, ordem, inimigos, inicioVez: Date.now() };
}

/** Multiplicador de dificuldade por nível médio do grupo (garantido no código, não só no prompt). */
function fatorNivel(nv) {
  const n = Math.max(1, Number(nv) || 1);
  // leva 25: degraus até o nível 20 (antes parava no 8); do 11 em diante o dano ganha mais um dado (dados: 2)
  if (n >= 20) return { pv: 4.5, ca: 8, atk: 9, dano: 10, dados: 2 };
  if (n >= 18) return { pv: 4.0, ca: 7, atk: 8, dano: 9, dados: 2 };
  if (n >= 16) return { pv: 3.6, ca: 7, atk: 7, dano: 8, dados: 2 };
  if (n >= 14) return { pv: 3.2, ca: 6, atk: 6, dano: 7, dados: 2 };
  if (n >= 12) return { pv: 2.8, ca: 6, atk: 5, dano: 6, dados: 2 };
  if (n >= 11) return { pv: 2.4, ca: 5, atk: 4, dano: 5, dados: 2 };
  if (n >= 10) return { pv: 2.4, ca: 5, atk: 4, dano: 5 };
  if (n >= 8) return { pv: 2.0, ca: 5, atk: 3, dano: 4 };
  if (n >= 6) return { pv: 1.8, ca: 4, atk: 2, dano: 3 };
  if (n >= 4) return { pv: 1.5, ca: 3, atk: 2, dano: 2 };
  if (n >= 2) return { pv: 1.25, ca: 2, atk: 1, dano: 1 };
  return { pv: 1, ca: 0, atk: 0, dano: 0 };
}

/** Escala a expressão de dano "NdM[+K]": soma bônus fixo e, se pedido, um dado extra. */
function escalarDano(dano, bonusFixo, dadoExtra) {
  const m = String(dano == null ? "" : dano).match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?$/i);
  if (!m) return dano;
  const n = Math.max(1, parseInt(m[1] || "1", 10)) + (Number(dadoExtra) || 0);
  const faces = m[2];
  const k = (m[3] ? parseInt(m[3].replace(/\s+/g, ""), 10) : 0) + (bonusFixo || 0);
  return `${n}d${faces}${k > 0 ? "+" + k : k < 0 ? String(k) : ""}`;
}

/** Golpes por rodada de um chefe que luta sozinho: metade do número de heróis (no nível 1, um a menos), de 1 a 5. Medido no simulador. */
const golpesDoChefe = (nJogadores, nivel) => Math.max(1, Math.min(5, Math.floor((Number(nJogadores) || 1) / 2) - (nivel < 2 ? 1 : 0)));

/**
 * Calibra a lista de inimigos ao grupo: garante a QUANTIDADE (~1,3× o nº de jogadores) e escala a
 * FORÇA (PV/CA/ataque/dano) pelo NÍVEL MÉDIO do grupo. Rede de segurança determinística: o modelo
 * (qwen) tende a copiar o exemplo de nível 1 e a ignorar o tamanho/nível do grupo.
 */
function escalarEncontro(inimigos, nJogadores, nivelMedio = 1, grupo = null) {
  let lista = (inimigos || []).filter((i) => i && typeof i === "object" && !Array.isArray(i)).map((i) => ({ ...i }));
  if (!lista.length || !(nJogadores > 0)) return lista;
  const alvo = Math.min(MAX_INIMIGOS, Math.max(1, Math.round(nJogadores * 1.3)));
  // o chefe é um só: quem faz número são os outros, e um chefe sozinho luta sozinho (balanco.js o deixa à altura do grupo)
  const chefes = require("./encontros").chefesDaLuta(lista, nJogadores, nivelMedio);
  for (const i of lista) { delete i.golpes; if (chefes.has(i)) i.chefe = true; else delete i.chefe; }
  if (lista.length === 1 && lista[0].chefe && golpesDoChefe(nJogadores, nivelMedio) > 1) lista[0].golpes = golpesDoChefe(nJogadores, nivelMedio);
  if (lista.length > alvo) {
    const forca = (i) => (i.chefe ? 1e6 : 0) + (Number(i.pv) || 7) + (Number(i.ca) || 13);
    lista = [...lista].sort((a, b) => forca(b) - forca(a)).slice(0, alvo);
  } else if (lista.length < alvo && chefes.size < lista.length) {
    const base = lista.filter((i) => !i.chefe), mandados = lista.length;
    const romanos = ["II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"];
    const limpo = (s) => String(s || "Inimigo").replace(/\s+[IVX]+$/i, "").trim();
    const cont = {};
    for (const i of base) { const k = limpo(i.nome); cont[k] = 1; }
    let guarda = 0;
    while (lista.length < alvo && guarda++ < MAX_INIMIGOS * 2) {
      const src = base[(lista.length - mandados) % base.length];
      const k = limpo(src.nome);
      cont[k] = (cont[k] || 1) + 1;
      lista.push({ ...src, nome: `${k} ${romanos[cont[k] - 2] || cont[k]}` });
    }
  }
  const f = fatorNivel(nivelMedio);
  if (f.pv !== 1 || f.ca || f.atk || f.dano) {
    lista = lista.map((i) => ({
      ...i,
      pv: Math.max(1, Math.round((Number(i.pv) || 7) * f.pv)),
      ca: Math.max(10, Math.round((Number(i.ca) || 13) + f.ca)),
      ataque: Math.round((Number(i.ataque) || 4) + f.atk),
      dano: escalarDano(i.dano || "1d6", f.dano, f.dados || (f.pv >= 1.5 ? 1 : 0)),
    }));
  }
  // leva 25: ajuste ao poder real do grupo (armas da forja, joias, magias), com limites (balanco.js)
  if (Array.isArray(grupo) && grupo.length) lista = require("./balanco").ajustarAoGrupo(lista, grupo).map((i) => ({ ...i, ca: Math.max(10, i.ca) }));
  return lista;
}

function vezAtual(combate) {
  if (!combate || !combate.ordem?.length) return null;
  return combate.ordem[combate.vez % combate.ordem.length];
}

/**
 * Bloco da vez (leva 28): heróis seguidos na ordem de iniciativa agem juntos, cada um com o seu turno.
 * c.bloco = { rodada, inicio, ids, feitos }: `inicio` é a posição do primeiro na ordem; `feitos`, quem já encerrou
 * (ou caiu, ou perdeu a vez). c.vez aponta sempre para o primeiro que ainda não encerrou (o app antigo segue um por vez).
 */
function blocoAtual(c) {
  const v = vezAtual(c);
  if (!v || v.tipo !== "pj") return null;
  const b = c.bloco;
  if (!b || typeof b !== "object" || b.rodada !== (Number(c.rodada) || 1) || !Array.isArray(b.ids) || !b.ids.includes(v.id)) return null;
  if ((b.feitos || []).includes(v.id)) return null;
  return b;
}
/** Quem pode agir agora (uids): os heróis do bloco que ainda não encerraram; sem bloco, só quem está na vez. */
function membrosDaVez(c) {
  const v = vezAtual(c);
  if (!v || v.tipo !== "pj") return [];
  const b = blocoAtual(c);
  return b ? b.ids.filter((id) => !(b.feitos || []).includes(id)) : [v.id];
}
/** `uid` pode agir agora (está na vez ou no bloco da vez, sem ter encerrado). */
const naVez = (c, uid) => !!uid && membrosDaVez(c).includes(uid);
/** Chave da vez: muda quando a vez passa a outro bloco ou a um inimigo (não quando um herói do bloco encerra). */
function chaveDaVez(c) {
  if (!c) return "";
  const b = blocoAtual(c);
  return `${Number(c.rodada) || 1}:${b ? b.inicio : (Number(c.vez) || 0) % (c.ordem?.length || 1)}`;
}

function combateAcabou(combate, fichas) {
  if (!combate) return true;
  if (!combate.inimigos?.some((i) => i.pv > 0)) return true;
  if (fichas) {
    const pjsVivos = Object.values(fichas).filter((f) => f.pv > 0).length;
    if (pjsVivos === 0) return true;
  }
  return false;
}

/** O ataque da ficha com esse nome (sem diferenciar maiúsculas e acentos); senão o primeiro; senão golpe desarmado. */
function acharAtaque(ficha, nome) {
  const ataques = ficha.ataques || [];
  const k = chave(nome);
  return ataques.find((at) => chave(at.nome) === k)
    || (k ? ataques.find((at) => chave(at.nome).includes(k) || k.includes(chave(at.nome))) : null)
    || ataques[0]
    || { nome: "Golpe desarmado", bonus: mod(ficha.atributos?.for) + 2, dano: "1d4" };
}

function montarRolagem(ficha, pedido, combate, id) {
  if (!pedido || typeof pedido !== "object") return null;
  if (pedido.tipo === "ataque") {
    const a = acharAtaque(ficha, pedido.ataque);
    const vivos = (combate?.inimigos || []).filter((i) => i.pv > 0);
    const alvo = vivos.find((i) => i.id === pedido.alvo || chave(i.nome) === chave(pedido.alvo)) || vivos[0];
    return {
      id, jogador: ficha.uid, tipo: "ataque", rotulo: `${a.nome} vs ${alvo ? alvo.nome : "alvo"}`,
      bonus: a.bonus, cd: alvo?.ca ?? 13, motivo: pedido.ataque, dano: a.dano, alvo: alvo?.id,
      ...(a.alcance ? { alcance: a.alcance } : {}),
    };
  }
  const cd = Math.max(5, Math.min(25, Math.round(Number(pedido.cd)) || 13));
  if (pedido.tipo === "salvaguarda") {
    const atr = ATRIBUTOS.includes(pedido.atributo) ? pedido.atributo : "des";
    return { id, jogador: ficha.uid, tipo: "teste", rotulo: `Salvaguarda de ${NOME_ATRIBUTO[atr]}`,
      bonus: mod(ficha.atributos?.[atr]), cd, motivo: safeStr(pedido.motivo, "", 120) };
  }
  const pericia = Object.keys(PERICIAS).find((p) => chave(p) === chave(pedido.pericia)) || "Percepção";
  return { id, jogador: ficha.uid, tipo: "teste", rotulo: pericia,
    bonus: bonusPericia(ficha, pericia), cd, motivo: safeStr(pedido.motivo, "", 120) };
}

/**
 * Como o golpe aparece no app (animação e som): { tipo: corpo | distancia | magia, elemento? }.
 * Rolagem antiga, sem alcance: corpo a corpo.
 */
function golpeDaRolagem(rol) {
  const tipo = rol.magia ? "magia" : rol.alcance === "distancia" ? "distancia" : "corpo";
  // forma do desenho (leva 21): pelo nome mostrado ("Rifle vs Goblin") e pelo mecânico ("Arco longo")
  const rotulo = String(rol.rotulo || ""), vs = rotulo.lastIndexOf(" vs ");
  const forma = AN.formaDoGolpe({ nome: rol.motivo, exibido: vs > 0 ? rotulo.slice(0, vs) : "", alcance: rol.alcance, magia: !!rol.magia });
  return { tipo, ...(ELEMENTOS.includes(rol.elemento) ? { elemento: rol.elemento } : {}), forma };
}

/**
 * Bônus de salvaguarda de um inimigo. Destreza é a da criatura (`des`); nos outros atributos, que o inimigo não tem,
 * vale metade do ataque (cresce com o nível do encontro) e +2 nos chefes.
 */
function bonusSalvaInimigo(i, atributo) {
  if (atributo === "des") return Number(i?.des) || 0;
  return Math.floor((Number(i?.ataque) || 4) / 2) + ((Number(i?.pvMax) || 0) >= 40 ? 2 : 0);
}
/**
 * `opcoes` (opcional): ajustarDano(rol, alvo, dano, critico) => { dano, selo, nota, avisos, depois } muda o dano pelo elemento;
 * selo(rol, resultado, seloDoElemento) => texto curto do resultado. Sem opções, resolve como sempre.
 */
function resolverRolagem(rol, natural, combate, nomeAtacante, opcoes = {}) {
  natural = Math.max(1, Math.min(20, Math.round(Number(natural)) || 1));
  const total = natural + (rol.bonus || 0);
  let sucesso = natural === 20 || (natural !== 1 && total >= (rol.cd || 13));
  // sucesso com custo (veterano.js): num teste, ficar até rol.faixaCusto abaixo da CD ainda é sucesso, com um preço
  const custo = !sucesso && rol.tipo !== "ataque" && natural !== 1 && Number(rol.faixaCusto) > 0 && total >= (rol.cd || 13) - Number(rol.faixaCusto);
  if (custo) sucesso = true;
  let dano, descricao, ajuste = null, rolado = null, principalDaArea = null;
  const naArea = [];   // magia de área: os outros inimigos atingidos (area.js)
  const aliadosNaArea = [];   // fogo amigo (combate tático)
  // bônus de equipamento já está em rol.bonus; aqui só explica a conta
  const fontes = Array.isArray(rol.fontes) ? rol.fontes.filter((x) => x && x.nome && Number(x.valor)) : [];
  const conta = `${natural}${sinal(rol.bonus)}${fontes.length ? ` (${fontes.map((x) => `${sinal(x.valor)} de ${x.nome}`).join(", ")})` : ""}`;
  if (rol.tipo === "ataque" && rol.area?.todos) {
    // MAGIA de área (combate tático, area.js): sem rolagem de ataque; o d20 vira a força da magia e todos salvam
    sucesso = true;
    const critico = natural === 20 || natural >= (Number(rol.critMin) || 20);
    const forca = Math.max(total, Number(rol.cd) || 13);
    const r = rolar(rol.dano || "1d4", critico);
    rolado = { r, critico };
    const alvo = combate?.inimigos?.find((i) => i.id === rol.alvo && i.pv > 0) || null;
    const atrSalva = AR.atributoDaSalva(rol.area);
    const salvar = (i) => (opcoes.salvaguarda ? opcoes.salvaguarda(i) : d(20)) + bonusSalvaInimigo(i, atrSalva);
    let principal = null;
    if (alvo) {
      let base = r.total;
      if (opcoes.ajustarDano) {
        ajuste = opcoes.ajustarDano(rol, alvo, base, critico) || null;
        if (ajuste && Number.isFinite(ajuste.dano)) base = Math.max(0, Math.round(ajuste.dano));
      }
      const salvaguarda = salvar(alvo);
      const metade = natural === 1 || salvaguarda >= forca;
      dano = metade ? Math.floor(base / 2) : base;
      alvo.pv = Math.max(0, alvo.pv - dano);
      if (!metade && ajuste?.depois) ajuste.depois();
      else if (metade && opcoes.naArea) { const l = opcoes.naArea(rol, alvo, { metade, dano }); if (l) (ajuste ||= { avisos: [] }).avisos = [...(ajuste.avisos || []), ...[].concat(l)]; }
      principal = { id: alvo.id, nome: alvo.nome, dano, metade, salvaguarda, caiu: alvo.pv <= 0 };
    } else dano = 0;
    for (const id of Array.isArray(rol.area.alvos) ? rol.area.alvos : []) {
      const outro = combate?.inimigos?.find((i) => i.id === id && i.pv > 0);
      if (!outro || outro === alvo) continue;
      let base = r.total;
      if (opcoes.ajustarDano) {
        const a = opcoes.ajustarDano(rol, outro, base, critico);
        if (a && Number.isFinite(a.dano)) base = Math.max(0, Math.round(a.dano));
      }
      const salvaguarda = salvar(outro);
      const metade = natural === 1 || salvaguarda >= forca;
      const danoOutro = metade ? Math.floor(base / 2) : base;
      outro.pv = Math.max(0, outro.pv - danoOutro);
      naArea.push({ id, nome: outro.nome, dano: danoOutro, metade, salvaguarda, caiu: outro.pv <= 0 });
      if (opcoes.naArea) { const l = opcoes.naArea(rol, outro, { metade, dano: danoOutro }); if (l) (ajuste ||= { avisos: [] }).avisos = [...(ajuste.avisos || []), ...[].concat(l)]; }
    }
    // fogo amigo (combate tático): os aliados na área salvam do mesmo jeito (d20 + o atributo da área), sem os bônus de elemento
    for (const a of Array.isArray(rol.area.aliados) ? rol.area.aliados : []) {
      const p = opcoes.aliadoDaArea ? opcoes.aliadoDaArea(a.id) : null;
      if (!p || !(p.pv > 0)) continue;
      const salvaguarda = (opcoes.salvaguarda ? opcoes.salvaguarda(p) : d(20)) + mod(p.atributos?.[atrSalva]);
      const metade = natural === 1 || salvaguarda >= forca;
      const danoAliado = metade ? Math.floor(r.total / 2) : r.total;
      p.pv = Math.max(0, p.pv - danoAliado);
      aliadosNaArea.push({ id: a.id, nome: p.nome, dano: danoAliado, metade, caiu: p.pv <= 0 });
    }
    const todos = [principal, ...naArea].filter(Boolean);
    descricao = `${rol.rotulo}: ${conta} = ${total} — magia de área, força ${forca}${critico ? " (CRÍTICO! dano em dobro)" : ""}${natural === 1 ? " (1 natural: todos se esquivam em parte)" : ""}. Cada inimigo na área fez a salvaguarda de ${AR.NOME_SALVA[atrSalva]} contra ${forca}: ${todos.map((a) => `${a.nome}, ${a.dano} de dano${a.metade ? " (salvaguarda: metade)" : ""}${a.caiu ? ", caiu" : ""}`).join("; ")}.${aliadosNaArea.length ? ` Fogo amigo, aliados na área: ${aliadosNaArea.map((a) => `${a.nome}, ${a.dano} de dano${a.metade ? " (salvaguarda: metade)" : ""}${a.caiu ? ", caiu" : ""}`).join("; ")}.` : ""}${ajuste?.nota ? ` (${ajuste.nota})` : ""}`;
    principalDaArea = principal;
  } else if (rol.tipo === "ataque") {
    if (sucesso) {
      // crítico no 20; talentos e subclasse podem baixar para 19 (rol.critMin), desde que o golpe acerte
      const critico = natural === 20 || natural >= (Number(rol.critMin) || 20);
      const r = rolar(rol.dano || "1d4", critico);
      dano = r.total;
      rolado = { r, critico };
      const alvo = combate?.inimigos?.find((i) => i.id === rol.alvo || i.nome === rol.alvo);
      if (alvo && opcoes.ajustarDano) {
        ajuste = opcoes.ajustarDano(rol, alvo, dano, critico) || null;
        if (ajuste && Number.isFinite(ajuste.dano)) dano = Math.max(0, Math.round(ajuste.dano));
      }
      if (alvo) alvo.pv = Math.max(0, alvo.pv - dano);
      if (ajuste?.depois) ajuste.depois();
      // magia de área: o mesmo dado de dano nos outros da área; quem passa na salvaguarda de Destreza leva metade
      for (const id of Array.isArray(rol.area?.alvos) ? rol.area.alvos : []) {
        const outro = combate?.inimigos?.find((i) => i.id === id && i.pv > 0);
        if (!outro || outro === alvo) continue;
        let base = r.total;
        if (opcoes.ajustarDano) {
          const a = opcoes.ajustarDano(rol, outro, base, critico);
          if (a && Number.isFinite(a.dano)) base = Math.max(0, Math.round(a.dano));
        }
        const salvaguarda = (opcoes.salvaguarda ? opcoes.salvaguarda(outro) : d(20)) + (Number(outro.des) || 0);
        const metade = salvaguarda >= (Number(rol.area.cd) || 13);
        const danoOutro = metade ? Math.floor(base / 2) : base;
        outro.pv = Math.max(0, outro.pv - danoOutro);
        naArea.push({ id, nome: outro.nome, dano: danoOutro, metade, salvaguarda, caiu: outro.pv <= 0 });
        // leva 25: condição de quem falhou a salvaguarda (granada em chamas, engrenagens que deixam lento) e acorda quem dormia
        if (opcoes.naArea) { const l = opcoes.naArea(rol, outro, { metade, dano: danoOutro }); if (l) (ajuste ||= { avisos: [] }).avisos = [...(ajuste.avisos || []), ...[].concat(l)]; }
      }
      descricao = `${rol.rotulo}: ${conta} = ${total} vs CA ${rol.cd} — ${critico ? "CRÍTICO! " : ""}${dano} de dano.${ajuste?.nota ? ` (${ajuste.nota})` : ""}`;
      if (naArea.length) descricao += ` A área pega também: ${naArea.map((a) => `${a.nome}, ${a.dano} de dano${a.metade ? " (salvaguarda: metade)" : ""}${a.caiu ? ", caiu" : ""}`).join("; ")}.`;
    } else {
      descricao = `${rol.rotulo}: ${conta} = ${total} vs CA ${rol.cd} — errou.`;
    }
  } else {
    descricao = `${rol.rotulo}: ${conta} = ${total} vs CD ${rol.cd} — ${custo ? "sucesso com custo" : sucesso ? "sucesso" : "falha"}.`;
  }
  const resultado = { natural, total, sucesso, dano, descricao, ...(custo ? { custo: true } : {}), ...(principalDaArea ? { principal: principalDaArea } : {}),
    ...(aliadosNaArea.length ? { aliados: aliadosNaArea } : {}) };
  // para o app animar o d20 e os dados de dano
  resultado.dados = { d20: natural, bonus: rol.bonus || 0, alvo: rol.cd || 13, contra: rol.tipo === "ataque" ? "CA" : "CD", total,
    ...(fontes.length ? { fontes: fontes.map((x) => ({ nome: String(x.nome).slice(0, 40), valor: Number(x.valor) })) } : {}),
    ...(rol.tipo === "ataque" ? { golpe: AN.comMaterial(golpeDaRolagem(rol), AN.materialDoInimigo(combate?.inimigos?.find((i) => i.id === rol.alvo || i.nome === rol.alvo))) } : {}),
    ...(rolado && dano !== undefined ? { dano: resumoDano(rolado.r, dano, rolado.critico) } : {}) };
  if (opcoes.selo) { const selo = opcoes.selo(rol, resultado, ajuste?.selo || ""); if (selo) resultado.selo = selo; }
  if (ajuste?.avisos?.length) resultado.avisos = ajuste.avisos;
  if (naArea.length) { resultado.area = naArea; resultado.dados.area = naArea.map(({ id, nome, dano, metade }) => ({ id, nome, dano, metade })); }
  // combate tático: a forma da área, para o app e a TV desenharem onde a magia caiu
  if (rol.tipo === "ataque" && rol.area?.todos && rol.area.casas) resultado.dados.zona = { forma: rol.area.forma, casas: rol.area.casas.slice(0, 200) };
  return resultado;
}

/**
 * Como ficou cada inimigo depois de um ataque (o alvo e os outros da área), para o Mestre não narrar
 * a morte de quem ainda está de pé. Lê a vida já descontada em `combate`. "" quando não é ataque ou não há alvo.
 */
function estadoDosAlvos(rol, combate, resultado) {
  if (rol?.tipo !== "ataque" || !combate?.inimigos) return "";
  const alvo = combate.inimigos.find((i) => i.id === rol.alvo || i.nome === rol.alvo);
  const linha = (i, atingido) => {
    if (i.pv <= 0) return `${i.nome} cai: 0 PV, fora da luta.`;
    return `${i.nome} ${atingido ? "fica com" : "não foi atingido e segue com"} ${i.pv} de ${i.pvMax ?? i.pv} PV: ${atingido ? "ferido, mas ainda de pé e lutando" : "de pé e lutando"}.`;
  };
  const linhas = [];
  if (alvo) linhas.push(linha(alvo, !!resultado?.sucesso));
  for (const a of resultado?.area || []) {
    const outro = combate.inimigos.find((i) => i.id === a.id);
    if (outro && outro !== alvo) linhas.push(linha(outro, true));
  }
  if (!linhas.length) return "";
  const dePe = linhas.some((l) => !/ cai: 0 PV/.test(l));
  return `COMO FICARAM OS INIMIGOS (decidido pelo código): ${linhas.join(" ")}${dePe ? " Quem ainda tem PV NÃO morre, não cai e não foge nesta narração: mostre só o ferimento (cambaleia, sangra, recua um passo)." : ""}`;
}

/**
 * Passa a vez depois que `quemAgiu` terminou (null = ninguém agiu ainda, ex.: combate acabou de começar)
 * e resolve os turnos dos inimigos até chegar a um jogador de pé. Altera `c` e a vida em `fichas`.
 * `opcoes.tatica(inimigo, alvosVivos)` (combate com mapa): move o inimigo e devolve { alvo|null, linhas, bonusCA };
 * sem alvo, o inimigo só se move; `ocorridos` extras (ataques de oportunidade) entram no relato. Sem tática (combate antigo), ataca um personagem de pé ao acaso.
 * Cada item de `ocorrido`: { linha, log: { texto, ok, tipo? } } (ok null = movimento, neutro).
 * Opcionais: `opcoes.inicioDoTurno(quem, "pj"|"ini")` => { linhas, pula } (condições com duração),
 * `opcoes.foge(inimigo, c, alvosVivos)` => o inimigo foge em vez de agir, `opcoes.bonusCA(alvo)` => CA extra do alvo,
 * `opcoes.bonusFixoCA(alvo)` => CA de talentos e subclasse, `opcoes.aoAcertar(inimigo, alvo, dano, c)` => linhas extras
 * depois de um golpe que acertou (pode mudar a vida dos dois).
 * `opcoes.umInimigo` (leva 27): para depois que um inimigo agiu, se a vez seguinte ainda é de outro inimigo de pé;
 * aí `ocorrido.maisInimigos` fica true e quem chamou continua depois de uma pausa (os inimigos agem um por vez).
 */
function passarVez(c, fichas, quemAgiu, opcoes = {}) {
  const ocorrido = [];
  let agiu = false;
  const lista = Object.values(fichas);
  const avancar = () => { delete c.golpes; c.vez = (Number(c.vez) || 0) + 1; if (c.vez >= c.ordem.length) { c.vez = 0; c.rodada = (c.rodada || 1) + 1; } };
  const anotar = (linhas) => { for (const l of linhas || []) ocorrido.push({ linha: l, log: { texto: l, ok: null, tipo: "sys" } }); };
  if (!c.ordem?.length) return ocorrido;
  c.vez = (Number(c.vez) || 0) % c.ordem.length;
  const rodadaAgora = () => Number(c.rodada) || 1;
  // o que já rodou nesta rodada, por posição na ordem: "i:<k>" o começo do turno (condições), "m:<k>" o teste contra a morte
  const marcas = () => {
    if (!c.marcasVez || c.marcasVez.rodada !== rodadaAgora() || !Array.isArray(c.marcasVez.feitas)) c.marcasVez = { rodada: rodadaAgora(), feitas: [] };
    return c.marcasVez.feitas;
  };
  const jaFez = (tipo, k) => marcas().includes(`${tipo}:${k}`) || (tipo === "i" && c.statusVez === `${c.rodada || 1}:${k}`);
  const marcar = (tipo, k) => { marcas().push(`${tipo}:${k}`); };
  const vivo = (id) => lista.some((ff) => ff.uid === id && ff.pv > 0);
  /** Começo do turno do herói na posição k: o teste contra a morte (caído) e as condições (de pé). true se ele age. */
  const comecar = (f, k) => {
    if (!f) return false;
    // o teste contra a morte só vale se alguém do grupo ainda está de pé (com todos caídos, o combate acaba)
    if (!(f.pv > 0) && opcoes.testeDeMorte && !jaFez("m", k) && lista.some((ff) => ff.pv > 0)) { marcar("m", k); anotar((opcoes.testeDeMorte(f, c) || {}).linhas); }
    if (!(f.pv > 0)) return false;
    if (opcoes.inicioDoTurno && !jaFez("i", k)) {
      marcar("i", k);
      const t = opcoes.inicioDoTurno(f, "pj", c) || {};
      anotar(t.linhas);
      if (f.pv <= 0 || t.pula) return false;
    }
    return true;
  };
  /** O herói da vez começou: os heróis logo depois dele na ordem (na mesma rodada) agem junto, cada um no seu turno. */
  const formarBloco = () => {
    if (blocoAtual(c)) return;
    const ids = [c.ordem[c.vez].id], feitos = [];
    if (opcoes.bloco !== false) {
      for (let k = c.vez + 1; k < c.ordem.length && c.ordem[k].tipo === "pj"; k++) {
        const o = c.ordem[k];
        if (ids.includes(o.id)) break;
        ids.push(o.id);
        if (!comecar(lista.find((ff) => ff.uid === o.id), k)) feitos.push(o.id);   // caído, fora da mesa ou perdeu a vez
      }
    }
    c.bloco = { rodada: rodadaAgora(), inicio: c.vez, ids, feitos };
  };
  if (quemAgiu) {
    const b = blocoAtual(c);
    if (b && b.ids.includes(quemAgiu)) {
      b.feitos = Array.isArray(b.feitos) ? b.feitos : [];
      if (!b.feitos.includes(quemAgiu)) b.feitos.push(quemAgiu);
      const resta = b.ids.find((id) => !b.feitos.includes(id) && vivo(id));
      if (resta) {                       // os outros heróis do bloco ainda agem: os inimigos esperam
        c.vez = c.ordem.findIndex((o, k) => k >= b.inicio && o.id === resta);
        return ocorrido;
      }
      c.vez = b.inicio + b.ids.length - 1;
      avancar();
    } else if (vezAtual(c)?.id === quemAgiu) avancar();
  }
  for (let seguranca = 0; seguranca < c.ordem.length * 2 + 12; seguranca++) {
    if (!c.inimigos?.some((i) => i.pv > 0)) break;
    const atual = vezAtual(c);
    if (!atual) break;
    if (atual.tipo === "pj") {
      if (blocoAtual(c)) break;           // bloco já começado: um herói encerrou e outro ainda age
      if (comecar(lista.find((ff) => ff.uid === atual.id), c.vez)) { formarBloco(); break; }   // vez de um jogador de pé: para aqui
      if (!lista.some((ff) => ff.pv > 0)) break;
      avancar();                          // jogador caído ou que saiu da mesa perde a vez
      continue;
    }
    const inimigo = c.inimigos.find((i) => i.id === atual.id);
    if (!inimigo || inimigo.pv <= 0) { avancar(); continue; }
    if (opcoes.umInimigo && agiu) { ocorrido.maisInimigos = true; break; }   // o próximo inimigo age depois da pausa
    agiu = true;
    // o chefe sozinho dá mais de um golpe: do segundo em diante o turno já começou (condições e moral não rodam de novo)
    const jaDeu = c.golpes?.id === inimigo.id ? Number(c.golpes.feitos) || 0 : 0;
    if (!jaDeu) delete c.golpes;
    if (opcoes.inicioDoTurno && !jaDeu) {
      const t = opcoes.inicioDoTurno(inimigo, "ini", c) || {};
      anotar(t.linhas);
      if (inimigo.pv <= 0 || t.pula) { avancar(); continue; }
    }
    const alvos = lista.filter((f) => f.pv > 0);
    if (!alvos.length) break;
    // foge: true (muito ferido), "foge" (perdeu a coragem) ou "rende" (veterano.js: moral)
    const fuga = opcoes.foge && !jaDeu ? opcoes.foge(inimigo, c, alvos) : false;
    if (fuga) {
      inimigo.pv = 0;
      inimigo.fugiu = true;
      if (fuga === "rende") inimigo.rendeu = true;
      anotar([fuga === "rende" ? `${inimigo.nome} larga as armas e se rende.` : fuga === "foge" ? `${inimigo.nome} perde a coragem e foge do combate.` : `${inimigo.nome} está muito ferido e foge do combate.`]);
      avancar();
      continue;
    }
    let alvo, bonusCA = 0, textoBonusCA = "";
    if (opcoes.tatica) {
      const plano = opcoes.tatica(inimigo, alvos) || {};
      for (const l of plano.linhas || []) ocorrido.push({ linha: l, log: { texto: l, ok: null, tipo: "sys" } });
      for (const o of plano.ocorridos || []) ocorrido.push(o);                 // ataques de oportunidade (reacoes.js)
      if (inimigo.pv <= 0) { avancar(); continue; }                            // caiu no caminho
      alvo = plano.alvo;
      bonusCA = Number(plano.bonusCA) || 0;
      textoBonusCA = typeof plano.textoCA === "string" ? plano.textoCA : "";    // cobertura e altura (leva 28)
      if (!alvo) { avancar(); continue; }   // não chegou perto: só se moveu
    } else {
      alvo = alvos[Math.floor(Math.random() * alvos.length)];
    }
    const protecao = opcoes.bonusCA ? Number(opcoes.bonusCA(alvo)) || 0 : 0;
    // o texto da proteção sai agora, com a CA que vale neste golpe (o acerto pode deixar o alvo preso, e isso é para o próximo)
    const textoProtecao = protecao ? (opcoes.textoCA && opcoes.textoCA(alvo)) || `protegido +${protecao}` : "";
    const fixo = opcoes.bonusFixoCA ? Number(opcoes.bonusFixoCA(alvo)) || 0 : 0;
    const ca = alvo.ca + bonusCA + protecao + fixo;
    // leva 25: condições do inimigo e do alvo no acerto (iludido −2, abençoado +1d4, alvo oculto −4...)
    const ajusteAtq = opcoes.bonusAtaque ? opcoes.bonusAtaque(inimigo, alvo) || null : null;
    // leva 28: a Contramágica de um herói pode desfazer a magia do inimigo antes do golpe
    const contra = opcoes.antesDoGolpe ? opcoes.antesDoGolpe(inimigo, alvo, c) || null : null;
    if (contra) { anotar(contra.linhas); if (contra.cancelado) { avancar(); continue; } }
    const extraAtq = Number(ajusteAtq?.valor) || 0;
    const nat = d(20);
    const total = nat + inimigo.ataque + extraAtq;
    let acertou = nat === 20 || (nat !== 1 && total >= ca);
    // leva 28: reação de quem ia ser atingido (Escudo Arcano: +5 na CA contra este golpe, se ainda adianta)
    let caFinal = ca, textoReacao = "";
    if (acertou && nat !== 20 && opcoes.aoSerAtingido) {
      const r = opcoes.aoSerAtingido(inimigo, alvo, { total, ca, c }) || null;
      if (r) {
        anotar(r.linhas);
        caFinal = ca + (Number(r.ca) || 0);
        textoReacao = r.texto || "";
        if (total < caFinal) acertou = false;
      }
    }
    let dano = 0, rolado = null, notaDano = "";
    if (acertou) {
      rolado = rolar(inimigo.dano, nat === 20);
      dano = rolado.total;
      // resistência do herói ao elemento do golpe (Anão a veneno, Infernal a fogo, armadura infundida...)
      if (opcoes.ajustarDanoNoHeroi) {
        const aj = opcoes.ajustarDanoNoHeroi(inimigo, alvo, dano) || null;
        if (aj && Number.isFinite(aj.dano)) { dano = Math.max(0, Math.round(aj.dano)); notaDano = aj.nota || ""; }
      }
      alvo.pv = Math.max(0, alvo.pv - dano);
    }
    const dados = { d20: nat, bonus: (inimigo.ataque || 0) + extraAtq, alvo: caFinal, contra: "CA", total, ...(rolado ? { dano: resumoDano(rolado, dano, nat === 20) } : {}),
      golpe: AN.comMaterial(AN.golpeDoInimigo(inimigo), EQ.materialDaArmadura(alvo)), inimigo: true };
    const extras = acertou && opcoes.aoAcertar ? opcoes.aoAcertar(inimigo, alvo, dano, c) || [] : [];
    const linha = `${inimigo.nome} ataca ${alvo.nome}: ${nat}${sinal(inimigo.ataque + extraAtq)}${ajusteAtq?.texto ? ` (${ajusteAtq.texto})` : ""} = ${total} vs CA ${caFinal}${textoBonusCA ? ` (${textoBonusCA})` : bonusCA ? ` (cobertura +${bonusCA})` : ""}${textoProtecao ? ` (${textoProtecao})` : ""}${textoReacao ? ` (${textoReacao})` : ""}${fixo ? ` (${alvo.equipados ? "talentos e equipamento" : "talentos"} +${fixo})` : ""} → ${acertou ? `${nat === 20 ? "crítico, " : ""}acertou, ${dano} de dano${notaDano ? ` (${notaDano})` : ""}${alvo.pv <= 0 ? ` — ${alvo.nome} cai` : ""}` : "errou"}`;
    ocorrido.push({ linha, log: { texto: linha, ok: acertou, dados } });
    anotar(extras);
    if (jaDeu + 1 < (Number(inimigo.golpes) || 1)) c.golpes = { ...c.golpes, id: inimigo.id, feitos: jaDeu + 1 };   // ainda bate de novo neste turno
    else avancar();
  }
  c.inicioVez = Date.now();
  return ocorrido;
}

module.exports = {
  ATRIBUTOS, NOME_ATRIBUTO, PERICIAS, RACAS, CLASSES, SEXOS, DADO_DE_VIDA,
  mod, sinal, d, rolar, resumoDano, bonusSalvaInimigo, bonusPericia, normalizarFicha, inicio: iniciativa,
  criarInimigo, iniciarCombate, escalarEncontro, golpesDoChefe, fatorNivel, vezAtual, combateAcabou, blocoAtual, membrosDaVez, naVez, chaveDaVez,
  testesDeMorteValidos, reacoesValidas, REACOES,
  montarRolagem, resolverRolagem, estadoDosAlvos, passarVez, chave, acharAtaque,
  CONJURADORES, NIVEIS_PONTOS, NIVEIS_TECNICA, NIVEL_MAXIMO, TIPOS_ITEM, TIPOS_RAPIDOS, MAX_ITENS, MAX_QTD, POCAO_DE_CURA, MAGIAS_INICIAIS,
  circuloMaximo, manaMaxima, bonusMagia, ehConjurador, efeitoDeItem, normalizarItem, juntarItens, equipamentoDerivado,
  ataqueDaArma, armasEquipadas, opcoesDeArmas, trocarArma, MAX_ARMAS_EQUIPADAS,
  CONJUNTOS, MAOS, conjuntoDaArma, maosDaArma, armasPorConjunto, maosDaFicha, acomodarArmasNasMaos, guardarArma, MAX_INIMIGOS,
  armaEspecialValida, armaDoItem, armasDoInventario, textoDaArmaEspecial, entregarArma, trocarArmasEntre, aoMontarRolagemDaArma, DADOS_EXTRAS_ARMA,
  RARIDADES_ITEM, OURO_INICIAL,
  ELEMENTOS, STATUS, MAX_TURNOS_STATUS, elementosValidos, statusValidos, golpeDaRolagem,
  ganhosDoNivel, somarPendencias, qtdPendencia, ataqueDaTecnica, ataqueDaFicha, magiaDaFicha, itemDaFicha, temItemRapido,
  LINHAGENS, dadoMarcial, artesMarciais, resistencias, CLASSES_DE_TECNICA, STATUS_COM_ELEMENTO, MAX_SOMA_ATRIBUTOS, MAGIAS_POR_NIVEL,
};