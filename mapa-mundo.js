/**
 * Mapa do mundo: um desenho por tema (public/mundos/<tema>.webp + .json), dividido por todas as mesas dele.
 *
 * Cada mesa guarda só a própria viagem (coluna `viagem`): onde o grupo está, por onde passou e o que houve em cada lugar.
 * O Mestre recebe o lugar atual e os vizinhos e, na mesma resposta de sempre, diz em "lugar" para onde o grupo foi: não há
 * chamada a mais à IA. O código confere o lugar e leva o marcador pela estrada. Lugar ainda não descoberto não sai do servidor.
 *
 * Mesa nova começa numa vila sorteada; mesa que já existia, no lugar mais parecido com a cena em que está.
 * MAPA_DO_MUNDO=0 desliga.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { chave } = require("./regras");
const { sorteioFixo } = require("./encontros");

const PASTA = path.join(__dirname, "public", "mundos");
const MAX_TRILHA = 80, MAX_NOTAS = 3, MAX_PULOS = 6;
const REGIAO = { vila: "povoado", cidade: "povoado", castelo: "povoado", porto: "agua", ilha: "agua", estrada: "estrada", ponte: "estrada", floresta: "mata", montanha: "montanha",
  mina: "subsolo", caverna: "subsolo", ruina: "ruina", templo: "ruina", torre: "ruina", cemiterio: "ruina", pantano: "ermo", deserto: "ermo" };
const PALAVRAS = { mina: "mina minas mine mines", caverna: "caverna cavernas gruta tunel tuneis cave caves tunnel", floresta: "floresta mata bosque selva clareira forest woods wood grove glade",
  porto: "porto cais doca docas praia harbor harbour port dock beach", castelo: "castelo fortaleza palacio muralha castle fortress palace keep", templo: "templo igreja santuario capela mosteiro temple church shrine chapel monastery",
  cemiterio: "cemiterio cripta tumulo tumba catacumba catacumbas mausoleu cemetery graveyard crypt tomb catacombs", montanha: "montanha montanhas pico penhasco desfiladeiro serra mountain mountains peak cliff pass",
  pantano: "pantano brejo charco swamp marsh mire", deserto: "deserto dunas duna oasis desert dunes", ruina: "ruina ruinas masmorra calabouco ruin ruins dungeon", torre: "torre farol tower lighthouse",
  ilha: "ilha navio barco island isle ship boat", ponte: "ponte bridge", estrada: "estrada trilha encruzilhada caminho acampamento road trail path crossroads camp",
  cidade: "cidade praca mercado city market square", vila: "vila aldeia vilarejo taverna taberna estalagem fazenda casa rua beco village tavern inn farm house street alley" };
const TIPO_DA_PALAVRA = new Map(Object.entries(PALAVRAS).flatMap(([t, s]) => s.split(" ").map((p) => [p, t])));
const DENTRO_DA_CIDADE = new Set(["templo", "cemiterio", "torre", "castelo", "porto", "ponte", "estrada", "vila", "cidade"]);   // cena que pode ser um canto da própria cidade
const COMODO = new Set("sala salao quarto corredor entrada saida porao telhado interior escritorio cozinha andar patio room hall hallway corridor entrance basement rooftop kitchen office floor courtyard".split(" "));
const ehPovoado = (l) => l.tipo === "vila" || l.tipo === "cidade" || l.tipo === "porto";

const palavras = (s) => chave(s || "").split(/[^a-z0-9]+/).filter(Boolean);
const slug = (s) => palavras(s).join("-");
/** Tipo de lugar pelo nome da cena ("Galerias da Mina" → mina); "" se não reconhece. */
const tipoDaCena = (cena) => { for (const p of palavras(cena)) if (TIPO_DA_PALAVRA.has(p)) return TIPO_DA_PALAVRA.get(p); return ""; };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const ler = (v) => { if (obj(v)) return v; try { return obj(JSON.parse(v)); } catch { return null; } };

const MUNDOS = new Map();
for (const f of fs.existsSync(PASTA) ? fs.readdirSync(PASTA).filter((x) => x.endsWith(".json")) : []) {
  const m = JSON.parse(fs.readFileSync(path.join(PASTA, f), "utf8"));
  m.porId = new Map(m.lugares.map((l) => [l.id, l]));
  m.vizinhos = new Map(m.lugares.map((l) => [l.id, []]));
  for (const c of m.caminhos) { m.vizinhos.get(c.de).push({ id: c.para, tipo: c.tipo }); m.vizinhos.get(c.para).push({ id: c.de, tipo: c.tipo }); }
  m.inicios = m.lugares.filter((l) => ehPovoado(l) && l.nivel <= 3);
  MUNDOS.set(m.id, m);
}
const mundoDe = (tema) => (process.env.MAPA_DO_MUNDO === "0" ? null : MUNDOS.get(tema || "classico") || null);

/** O caminho mais curto entre dois lugares: [de, ..., para]; null se não há. */
function rota(mundo, de, para) {
  const veio = new Map([[de, null]]), fila = [de];
  while (fila.length) {
    const a = fila.shift();
    if (a === para) { const r = []; for (let x = para; x !== null; x = veio.get(x)) r.unshift(x); return r; }
    for (const v of mundo.vizinhos.get(a) || []) if (!veio.has(v.id)) { veio.set(v.id, a); fila.push(v.id); }
  }
  return null;
}
/** Lugares por distância: [{ lugar, pulos }], do mais perto para o mais longe. */
function porDistancia(mundo, de, ate) {
  const d = new Map([[de, 0]]), fila = [de];
  while (fila.length) { const a = fila.shift(); if (d.get(a) >= ate) continue; for (const v of mundo.vizinhos.get(a)) if (!d.has(v.id)) { d.set(v.id, d.get(a) + 1); fila.push(v.id); } }
  d.delete(de);
  return [...d].map(([id, pulos]) => ({ lugar: mundo.porId.get(id), pulos }));
}

/** O nome próprio de uma cena ("Vila de Carvalho" sim; "Galerias da Mina" e "Taverna Javali" não). */
function nomeDeLugar(cena, tipo) {
  const partes = String(cena || "").trim().split(/\s+/);
  if (partes.length < 2 || String(cena).length > 34 || /^(taverna|taberna|estalagem|casa|rua|beco|fazenda|pra[cç]a|mercado|tavern|inn|house|street|alley|farm|entrada|sal[aã]o|acampamento|trilha|estrada|trail|road|camp)$/i.test(partes[0])) return "";
  return TIPO_DA_PALAVRA.get(chave(partes[0])) === tipo && partes.slice(1).some((p) => /^\p{Lu}/u.test(p) && !TIPO_DA_PALAVRA.has(chave(p))) ? String(cena).trim() : "";
}

/** A viagem de uma mesa que ainda não tem uma. A mesma mesa e a mesma cena dão sempre o mesmo lugar. */
function comecar(mundo, mesa) {
  const rng = sorteioFixo(`mundo|${mesa.codigo || ""}`), dia = Math.max(1, Number(mesa.dia) || 1);
  let lugar = null, nome = "";
  const cena = mesa.fase === "jogo" ? String(mesa.cena || "") : "";
  if (cena) {
    lugar = acharPeloNome(mundo, cena, null) || porPalavra(mundo.lugares, cena).sort((a, b) => a.nivel - b.nivel)[0] || null;
    if (!lugar) {
      const tipo = tipoDaCena(cena), dela = mundo.lugares.filter((l) => l.tipo === tipo), regiao = mundo.lugares.filter((l) => REGIAO[l.tipo] === REGIAO[tipo]);
      const lista = (dela.length ? dela : tipo ? regiao : []).sort((a, b) => a.nivel - b.nivel).slice(0, 4);   // os menos perigosos do tipo
      if (lista.length) { lugar = lista[Math.floor(rng() * lista.length)]; nome = nomeDeLugar(cena, tipo); }
    }
  }
  if (!lugar) lugar = mundo.inicios[Math.floor(rng() * mundo.inicios.length)];
  return { lugar: lugar.id, trilha: [lugar.id], visitas: { [lugar.id]: { dia, notas: [] } }, nomes: nome ? { [lugar.id]: nome } : {} };
}

/** Confere o que está guardado (um lugar que saiu do mapa numa versão nova some da lista). */
function normalizar(mundo, v) {
  const o = ler(v);
  if (!o || !mundo.porId.has(o.lugar)) return null;
  const trilha = (Array.isArray(o.trilha) ? o.trilha : []).filter((id) => mundo.porId.has(id)).slice(-MAX_TRILHA);
  if (trilha.at(-1) !== o.lugar) trilha.push(o.lugar);
  const visitas = {};
  for (const [id, x] of Object.entries(obj(o.visitas) || {})) if (mundo.porId.has(id)) visitas[id] = { dia: Math.max(1, Number(x?.dia) || 1), notas: (Array.isArray(x?.notas) ? x.notas : []).map(String).slice(-MAX_NOTAS) };
  visitas[o.lugar] ||= { dia: 1, notas: [] };
  const nomes = Object.fromEntries(Object.entries(obj(o.nomes) || {}).filter(([id, n]) => mundo.porId.has(id) && typeof n === "string" && n).map(([id, n]) => [id, n.slice(0, 34)]));
  return { lugar: o.lugar, trilha, visitas, nomes };
}
/** A viagem da mesa: a guardada ou uma nova. */
const viagemDe = (mundo, mesa) => normalizar(mundo, mesa.viagem) || comecar(mundo, mesa);
const nomeDo = (l, v, en) => v?.nomes?.[l.id] || (en ? l.en : l.nome);

/** Lugar citado no texto: pelo id, pelo nome (dos dois idiomas) ou pelo nome que a mesa deu. */
function acharPeloNome(mundo, texto, viagem) {
  const s = slug(texto);
  if (!s) return null;
  if (mundo.porId.has(s)) return mundo.porId.get(s);
  let melhor = null, tamanho = 0;
  for (const l of mundo.lugares) for (const n of [l.nome, l.en, viagem?.nomes?.[l.id]]) {
    const k = slug(n);
    if (k && k.length > tamanho && `-${s}-`.includes(`-${k}-`)) { melhor = l; tamanho = k.length; }
  }
  return melhor;
}

/** Lugares que têm a primeira palavra da cena no nome ("Hospital Abandonado" → "Hospital Regional"); vazio se ela é um tipo de lugar ou um cômodo. */
function porPalavra(lugares, cena) {
  const p = palavras(cena)[0] || "";
  return p.length < 5 || TIPO_DA_PALAVRA.has(p) || COMODO.has(p) ? [] : lugares.filter((l) => palavras(`${l.nome} ${l.en}`).includes(p));
}

/** Leva o grupo a um lugar pela estrada. Devolve true se saiu do lugar. */
function mover(mundo, v, id, dia) {
  if (!mundo.porId.has(id) || id === v.lugar) return false;
  const r = rota(mundo, v.lugar, id);
  if (!r || r.length - 1 > MAX_PULOS) return false;
  for (const passo of r.slice(1)) { v.trilha.push(passo); v.visitas[passo] ||= { dia, notas: [] }; }
  v.trilha = v.trilha.slice(-MAX_TRILHA);
  v.lugar = id;
  return true;
}

const A_CAMINHO = /\b(rumo|caminho|estrada|trilha|diante|frente|perto|arredores|toward|towards|road|path|near|outside)\b/;
/** Para onde a resposta do Mestre leva o grupo; null = fica. "lugar" manda; sem ele, a cena nova pode dizer. */
function destino(mundo, v, r, cenaAntes) {
  if (typeof r?.lugar === "string" && r.lugar.trim()) { const l = acharPeloNome(mundo, r.lugar, v); return l && l.id !== v.lugar ? l : null; }
  const cena = typeof r?.cena === "string" ? r.cena : "";
  if (!cena || chave(cena) === chave(cenaAntes || "")) {
    // a cena já dizia o nome de um lugar onde o mapa nunca pôs o grupo (mudou no meio de uma luta, por exemplo): o mapa acompanha
    const texto = cena || cenaAntes || "", l = A_CAMINHO.test(chave(texto)) ? null : acharPeloNome(mundo, texto, v);
    return l && l.id !== v.lugar && !v.visitas?.[l.id] ? l : null;
  }
  const citado = acharPeloNome(mundo, cena, v);
  if (citado) return citado.id === v.lugar ? null : citado;
  const tipo = tipoDaCena(cena), aqui = mundo.porId.get(v.lugar);
  if (!tipo) { const l = porPalavra(mundo.vizinhos.get(v.lugar).map((x) => mundo.porId.get(x.id)), cena); return l.length === 1 && !porPalavra([aqui], cena).length ? l[0] : null; }
  if (tipo === aqui.tipo || tipo === "vila" || tipo === "cidade" || (ehPovoado(aqui) && DENTRO_DA_CIDADE.has(tipo))) return null;
  return mundo.vizinhos.get(v.lugar).map((x) => mundo.porId.get(x.id)).find((l) => l.tipo === tipo) || null;
}

const anotar = (v, texto) => {
  const t = String(texto || "").replace(/\s+/g, " ").trim(), x = v.visitas[v.lugar];
  if (t && x && x.notas.at(-1) !== t) x.notas = [...x.notas, t].slice(-MAX_NOTAS);
};
/** Primeira frase da narração, curta. */
const primeiraFrase = (s) => { const t = String(s || "").replace(/\s+/g, " ").trim(), f = (t.match(/^.{12,}?[.!?…](?=\s|$)/) || [t])[0]; return f.length > 150 ? `${f.slice(0, 149).replace(/\s+\S*$/, "")}…` : f; };

const COMO = { estrada: "pela estrada", trilha: "por trilha", barco: "de barco" };
const perigo = (l, nivel) => (l.nivel > nivel + 4 ? "perigoso demais por enquanto" : l.nivel > nivel + 1 ? "perigoso" : "");
/** Bloco do contexto do Mestre, fora do combate. */
function bloco(mesa, nivel = 1) {
  const mundo = mundoDe(mesa?.tema);
  if (!mundo) return "";
  const v = viagemDe(mundo, mesa), aqui = mundo.porId.get(v.lugar), en = mesa.idioma === "en";
  const linha = (l, extra) => `${l.id} = ${nomeDo(l, v, en)} (${[extra, l.ha, perigo(l, nivel), v.visitas[l.id] ? "já visitado" : ""].filter(Boolean).join("; ")})`;
  const perto = mundo.vizinhos.get(aqui.id).map((x) => linha(mundo.porId.get(x.id), mundo.como?.[x.tipo] || COMO[x.tipo]));
  const longe = porDistancia(mundo, aqui.id, 3).filter((x) => x.pulos > 1).slice(0, 8).map((x) => `${x.lugar.id} = ${nomeDo(x.lugar, v, en)}`);
  return `\n\nMAPA DO MUNDO (${en ? mundo.en : mundo.nome}; os jogadores veem o grupo andar nele):`
    + `\n- O grupo está em: ${linha(aqui)}`
    + `\n- Dali dá para ir a: ${perto.join(" | ")}`
    + (longe.length ? `\n- Mais longe: ${longe.join(" | ")}` : "")
    + `\nQuando o grupo VIAJAR e chegar a outro lugar do mapa, acrescente ao JSON o campo "lugar": "id do lugar" (só o id, da lista acima), e narre o caminho em uma frase. `
    + (mundo.dentro ? `Salas, ruas e prédios que não estão na lista ficam dentro do lugar atual: aí não mande "lugar". ` : `Taverna, casa, rua, sala ou galeria ficam dentro do lugar atual: aí não mande "lugar". `)
    + `Use os nomes do mapa; se a história pede um lugar que não está nele, use o mais parecido da lista e o que já foi contado continua valendo.`;
}
/** Para a criação da aventura: onde começa e que lugares usar nas cenas. */
function blocoDoArco(mesa) {
  const mundo = mundoDe(mesa?.tema);
  if (!mundo) return "";
  const v = viagemDe(mundo, mesa), aqui = mundo.porId.get(v.lugar), en = mesa.idioma === "en";
  const l = porDistancia(mundo, aqui.id, 4).filter((x) => x.lugar.nivel <= 6).slice(0, 12).map((x) => `${nomeDo(x.lugar, v, en)} (${x.lugar.ha})`);
  return `A história se passa num mapa que os jogadores veem. Começa em ${nomeDo(aqui, v, en)} (${aqui.ha}). Leve as cenas de cada ato a lugares diferentes, com estes nomes, do mais perto para o mais longe: ${l.join("; ")}. Se a ideia da aventura pede um lugar com outro nome, ponha-o dentro ou ao lado de um destes.`;
}

/** O que o app e a TV desenham. Só entram os lugares visitados e os vizinhos deles. */
function publica(mesa, idioma) {
  const mundo = mundoDe(mesa?.tema);
  if (!mundo || mesa.fase !== "jogo") return null;
  const v = viagemDe(mundo, mesa), en = idioma === "en", lugares = new Map();
  for (const id of Object.keys(v.visitas)) lugares.set(id, id === v.lugar ? "aqui" : "visitado");
  for (const id of Object.keys(v.visitas)) for (const x of mundo.vizinhos.get(id)) if (!lugares.has(x.id)) lugares.set(x.id, "perto");
  const trilha = [];
  for (let i = 1; i < v.trilha.length; i++) {
    const [a, b] = [v.trilha[i - 1], v.trilha[i]], c = mundo.caminhos.find((x) => (x.de === a && x.para === b) || (x.de === b && x.para === a));
    if (c) trilha.push({ para: b, tipo: c.tipo, pontos: c.de === a ? c.curva : [...c.curva].reverse() });
  }
  return { mapa: `/mundos/${mundo.id}.webp?v=${mundo.versao}`, largura: mundo.largura, altura: mundo.altura, nome: en ? mundo.en : mundo.nome, aqui: v.lugar,
    lugares: [...lugares].map(([id, estado]) => { const l = mundo.porId.get(id), x = v.visitas[id]; return { id, tipo: l.tipo, x: l.x, y: l.y, nome: nomeDo(l, v, en), estado, ...(x ? { dia: x.dia, notas: x.notas } : {}) }; }),
    trilha };
}

/** `d`: { db, salvarMesa }. */
function instalar({ db, salvarMesa }) {
  try { db.exec("ALTER TABLE mesas ADD COLUMN viagem TEXT"); } catch (e) {}
  const buscar = (codigo) => db.prepare("SELECT codigo, tema, fase, cena, dia, idioma, viagem FROM mesas WHERE codigo = ?").get(codigo);
  /** Fixa a viagem da mesa (a de antes do mapa ganha a dela na primeira vez que alguém a abre). */
  function garantir(codigo) {
    const m = buscar(codigo), mundo = m && mundoDe(m.tema);
    if (!mundo) return null;
    const v = normalizar(mundo, m.viagem);
    if (v) return v;
    const nova = comecar(mundo, m);
    salvarMesa(codigo, { viagem: nova });
    return nova;
  }
  /** Depois de cada narração: anda no mapa e anota o que houve. */
  function aoNarrar(ctx, r, { combate, cenaAntes } = {}) {
    const m = buscar(ctx.codigo), mundo = m && mundoDe(m.tema);
    if (!mundo || m.fase !== "jogo") return false;
    const v = garantir(ctx.codigo), dia = Math.max(1, Number(m.dia) || 1);
    const alvo = combate ? null : destino(mundo, v, r, cenaAntes), andou = !!alvo && mover(mundo, v, alvo.id, dia);
    const cenaNova = typeof r?.cena === "string" && r.cena.trim() && chave(r.cena) !== chave(cenaAntes || "");
    if (r?.narracao && (andou || cenaNova || !v.visitas[v.lugar].notas.length)) anotar(v, primeiraFrase(r.narracao));
    else if (!andou) return false;
    salvarMesa(ctx.codigo, { viagem: v });
    ctx.mesa.viagem = v;
    return andou;
  }
  /** Só para a aventura de reserva, que tem lugar certo: a mesa que ainda não andou começa lá. */
  function comecarEm(codigo, id) {
    const m = buscar(codigo), mundo = m && mundoDe(m.tema), v = mundo && garantir(codigo);
    if (!v || v.trilha.length > 1 || !mundo.porId.has(id)) return;
    salvarMesa(codigo, { viagem: { lugar: id, trilha: [id], visitas: { [id]: { dia: 1, notas: [] } }, nomes: {} } });
  }
  /** A luta entra no que houve no lugar (só as espécies, iguais nos dois idiomas). */
  function anotarLuta(codigo, tipos) {
    const v = garantir(codigo);
    if (!v || !tipos.length) return;
    anotar(v, `⚔ ${tipos.slice(0, 4).join(", ")}`);
    salvarMesa(codigo, { viagem: v });
  }
  return { garantir, aoNarrar, anotarLuta, comecarEm };
}

/** Região (encontros.js) do lugar onde o grupo está. */
const regiaoDaMesa = (mesa) => { const mundo = mundoDe(mesa?.tema); return mundo ? REGIAO[mundo.porId.get(viagemDe(mundo, mesa).lugar).tipo] || "" : ""; };

module.exports = { MUNDOS, REGIAO, mundoDe, rota, porDistancia, tipoDaCena, nomeDeLugar, comecar, normalizar, viagemDe, acharPeloNome, mover, destino, primeiraFrase, bloco, blocoDoArco, publica, regiaoDaMesa, instalar };
