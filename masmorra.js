/**
 * Masmorra (piloto): quando o grupo entra num lugar fechado do mapa do mundo, a TV mostra salas e corredores em 3D.
 *
 * A planta é sorteada uma vez por mesa e lugar e fica guardada (coluna `masmorra`): quem volta encontra a mesma.
 * O Mestre recebe a sala atual e as saídas e, na mesma resposta de sempre, diz em "sala" para onde o grupo foi: não há
 * chamada a mais à IA. O código confere se dá para chegar lá. Sala ainda não visitada não sai do servidor: a TV só vê
 * o começo escuro do corredor.
 *
 * Neste piloto: só masmorra de pedra (ruína, templo, torre, cemitério e castelo) e só nos temas de fantasia antiga.
 * MASMORRA_3D=0 desliga.
 */
"use strict";

const { chave } = require("./regras");
const { sorteioFixo } = require("./encontros");
const MUN = require("./mapa-mundo");
const C3 = require("./cena3d");      // em que tipo de lugar o grupo ficou, pelo "onde" do Mestre ou pela narração

const VERSAO = 1, MAX_GUARDADAS = 12;
/** Narrações na mesma sala até o Mestre receber a ordem de levar o grupo à próxima. */
const LIMITE_SALA = 3;
// a planta: 4 × 3 quadros, no máximo uma sala em cada um; a folga entre as salas é sempre de 4 casas ou mais
const QC = 4, QL = 3, QW = 13, QH = 12, COLUNAS = QC * QW, LINHAS = QL * QH;
const TEMAS = new Set(["classico", "contos-sombrios", "escola-magia", "grande-jornada", "tavola-redonda", "tronos", "saga-viking", "olimpo"]);
const TIPOS = new Set(["ruina", "templo", "torre", "cemiterio", "castelo"]);

const peca = (tipo, nome, x, y, l = 1, a = 1) => ({ tipo, nome, x, y, l, a });
/**
 * Cada tipo de sala: nome, o que o Mestre recebe e as peças. As peças pedem lugar em `s` (ver mobiliar): se não couber
 * ou fechar a passagem, a peça não entra.
 */
const SALAS = {
  entrada: { pt: "Entrada", en: "Entrance", ha: "o vestíbulo por onde se entra", m: (s) => { s.canto("obstaculo", "Braseiro"); s.canto("obstaculo", "Braseiro"); s.solta("dificil", "Escombros"); } },
  guarda: { pt: "Sala da guarda", en: "Guardroom", ha: "posto de guarda abandonado", em: ["castelo", "torre", "ruina"], m: (s) => { s.parede("cobertura", "Barris"); s.parede("cobertura", "Caixotes"); s.meio("cobertura", "Mesa comprida", 2, 1); s.canto("obstaculo", "Armário"); } },
  cripta: { pt: "Cripta", en: "Crypt", ha: "sarcófagos de pedra em fila", em: ["cemiterio", "templo", "castelo", "ruina"], m: (s) => { for (let i = 0; i < 4; i++) s.parede("cobertura", "Sarcófago", 1, 2); s.canto("obstaculo", "Candelabro"); s.canto("obstaculo", "Candelabro"); } },
  capela: { pt: "Capela", en: "Chapel", ha: "um altar gasto entre velas", em: ["templo", "cemiterio", "castelo"], m: (s) => { s.norte("cobertura", "Altar", 2, 1); s.canto("obstaculo", "Candelabro"); s.canto("obstaculo", "Candelabro"); s.solta("cobertura", "Bancos virados", 2, 1); s.solta("cobertura", "Bancos virados", 2, 1); } },
  colunas: { pt: "Salão das colunas", en: "Hall of columns", ha: "colunas que somem no escuro do teto", em: ["templo", "castelo", "ruina", "cemiterio", "torre"], m: (s) => { s.quatro("obstaculo", "Coluna de pedra"); s.solta("dificil", "Escombros"); } },
  fosso: { pt: "Sala do fosso", en: "Pit room", ha: "um fosso sem fundo no meio do piso", em: ["ruina", "torre", "castelo", "templo", "cemiterio"], m: (s) => { s.meio("abismo", "Fosso", 2, 2); s.canto("obstaculo", "Coluna de pedra"); s.canto("obstaculo", "Coluna de pedra"); } },
  cisterna: { pt: "Cisterna", en: "Cistern", ha: "água parada e escura, até os joelhos", em: ["castelo", "ruina", "torre", "templo"], m: (s) => { s.meio("agua", "Água parada", 3, 2); s.canto("obstaculo", "Coluna de pedra"); s.canto("cobertura", "Barris"); } },
  prisao: { pt: "Calabouço", en: "Dungeon cells", ha: "celas de ferro enferrujado", em: ["castelo", "torre", "ruina"], m: (s) => { s.norte("obstaculo", "Grade da cela", 3, 1); s.parede("cobertura", "Caixotes"); s.solta("dificil", "Ossos"); s.canto("obstaculo", "Braseiro"); } },
  biblioteca: { pt: "Biblioteca esquecida", en: "Forgotten library", ha: "estantes de livros comidos pelo tempo", em: ["torre", "templo", "castelo"], m: (s) => { for (let i = 0; i < 4; i++) s.norte("obstaculo", "Estante de livros"); s.meio("cobertura", "Mesa comprida", 2, 1); s.canto("obstaculo", "Candelabro"); } },
  deposito: { pt: "Depósito", en: "Storeroom", ha: "provisões largadas às pressas", em: ["castelo", "torre", "ruina"], m: (s) => { for (let i = 0; i < 3; i++) s.parede("cobertura", i % 2 ? "Caixotes" : "Barris"); s.canto("cobertura", "Barris e caixotes"); s.canto("obstaculo", "Armário"); } },
  desabada: { pt: "Sala desabada", en: "Collapsed room", ha: "parte do teto veio abaixo", em: ["ruina", "cemiterio", "torre", "templo", "castelo"], m: (s) => { s.solta("obstaculo", "Parede caída", 2, 1); for (let i = 0; i < 3; i++) s.solta("dificil", "Escombros"); s.canto("obstaculo", "Rochas"); } },
  estatuas: { pt: "Galeria das estátuas", en: "Statue gallery", ha: "estátuas que parecem acompanhar quem passa", em: ["templo", "cemiterio", "castelo", "ruina"], m: (s) => { s.norte("obstaculo", "Estátua", 1, 1, .2); s.norte("obstaculo", "Estátua", 1, 1, .8); s.parede("obstaculo", "Estátua"); s.canto("obstaculo", "Braseiro"); } },
  tesouro: { pt: "Câmara do tesouro", en: "Treasure room", ha: "um baú fechado, à espera", em: ["castelo", "ruina", "torre", "templo", "cemiterio"], m: (s) => { s.norte("cobertura", "Baú"); s.canto("obstaculo", "Coluna de pedra"); s.canto("obstaculo", "Coluna de pedra"); s.canto("obstaculo", "Candelabro"); } },
  fim: { pt: "Câmara profunda", en: "Deep chamber", ha: "um estrado com uma estátua antiga, o coração do lugar", m: (s) => { s.norte("obstaculo", "Estátua antiga", 2, 1); s.quatro("obstaculo", "Coluna de pedra"); s.canto("obstaculo", "Braseiro"); s.canto("obstaculo", "Braseiro"); } },
};
const FIM = { cemiterio: ["Câmara do túmulo", "Tomb chamber"], templo: ["Santuário", "Sanctum"], castelo: ["Salão antigo", "Ancient hall"], torre: ["Câmara selada", "Sealed chamber"], ruina: ["Câmara profunda", "Deep chamber"] };
const LADOS = { n: ["norte", "north"], s: ["sul", "south"], l: ["leste", "east"], o: ["oeste", "west"] }, OPOSTO = { n: "s", s: "n", l: "o", o: "l" };

const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const ler = (v) => { if (obj(v)) return v; try { return obj(JSON.parse(v)); } catch { return null; } };
const naCaixa = (r, x, y) => x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3];

// ── sorteio ──
/** A planta de um lugar. A mesma semente dá sempre a mesma planta. */
function gerar(semente, tipo, nivel = 1) {
  const rng = sorteioFixo(`masmorra|${VERSAO}|${semente}`), n = (a, b) => a + Math.floor(rng() * (b - a + 1)), um = (l) => l[Math.floor(rng() * l.length)];
  const quantas = 6 + Math.min(3, Math.floor(nivel / 3)), quadros = new Map(), salas = [], pares = [];
  const abrir = (c, l) => {
    const w = n(5, 8), h = n(5, 7);
    const s = { id: `s${salas.length + 1}`, t: "", c, l0: l, x: c * QW + 1 + n(0, 9 - w), y: l * QH + 2 + n(0, 8 - h), l: w, a: h, p: [] };
    salas.push(s); quadros.set(`${c},${l}`, s); return s;
  };
  abrir(n(1, QC - 2), QL - 1);                                              // entra-se pelo sul
  const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (salas.length < quantas) {
    const de = rng() < .6 ? salas[salas.length - 1] : um(salas);            // mais para fundo que para os lados
    const livres = VIZ.map(([a, b]) => [de.c + a, de.l0 + b]).filter(([c, l]) => c >= 0 && l >= 0 && c < QC && l < QL && !quadros.has(`${c},${l}`));
    if (livres.length) pares.push([de, abrir(...um(livres))]);
    else if (de === salas[salas.length - 1]) { const outra = salas.find((s) => VIZ.some(([a, b]) => { const c = s.c + a, l = s.l0 + b; return c >= 0 && l >= 0 && c < QC && l < QL && !quadros.has(`${c},${l}`); })); const v = VIZ.map(([a, b]) => [outra.c + a, outra.l0 + b]).filter(([c, l]) => c >= 0 && l >= 0 && c < QC && l < QL && !quadros.has(`${c},${l}`)); pares.push([outra, abrir(...um(v))]); }
  }
  // um atalho entre salas vizinhas, para não ser só ida e volta
  const ja = new Set(pares.map(([a, b]) => `${a.id}|${b.id}`)), atalhos = [];
  for (const a of salas) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = quadros.get(`${a.c + dx},${a.l0 + dy}`); if (b && !ja.has(`${a.id}|${b.id}`) && !ja.has(`${b.id}|${a.id}`)) atalhos.push([a, b]); }
  if (atalhos.length) pares.push(um(atalhos));

  const ligacoes = pares.map(([a, b]) => ligar(a, b, n, rng));
  // a mais funda é a última: o lugar do clímax
  const passos = distancias({ salas, ligacoes }, "s1");
  const funda = [...salas].sort((a, b) => passos.get(b.id) - passos.get(a.id) || b.l * b.a - a.l * a.a)[0];
  salas[0].t = "entrada"; funda.t = "fim";
  const saco = Object.keys(SALAS).filter((t) => SALAS[t].em && (SALAS[t].em.includes(tipo) || !tipo)).map((t) => [t, rng()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  salas.filter((s) => !s.t).forEach((s, i) => { s.t = saco[i % saco.length]; });
  for (const s of salas) { mobiliar(s, ligacoes, rng); delete s.c; delete s.l0; }
  return { v: VERSAO, tipo, salas, ligacoes, sala: "s1", vistas: [], dentro: false };
}
/** Corredor de duas casas de largura entre duas salas vizinhas: reto quando dá, com uma dobra quando não. */
function ligar(a, b, n, rng) {
  const deitado = a.l0 === b.l0; let [p, q] = deitado ? (a.x < b.x ? [a, b] : [b, a]) : (a.y < b.y ? [a, b] : [b, a]);
  const [e, w, f, h] = deitado ? ["x", "l", "y", "a"] : ["y", "a", "x", "l"];      // e: ao longo do corredor; f: de través
  const ini = p[e] + p[w], fim = q[e] - 1, faixa = (s) => [s[f] + 1, s[f] + s[h] - 3];
  const [p0, p1] = faixa(p), [q0, q1] = faixa(q), c0 = Math.max(p0, q0), c1 = Math.min(p1, q1), reto = c0 <= c1 && rng() < .55;
  const fp = reto ? n(c0, c1) : n(p0, p1), fq = reto ? fp : n(q0, q1), dobra = n(ini + 1, Math.max(ini + 1, fim - 2));
  const r = (e0, e1, f0, f1) => (deitado ? [e0, f0, e1 - e0 + 1, f1 - f0 + 1] : [f0, e0, f1 - f0 + 1, e1 - e0 + 1]);
  const caixas = fp === fq ? [r(ini, fim, fp, fp + 1)] : [r(ini, dobra + 1, fp, fp + 1), r(dobra, dobra + 1, Math.min(fp, fq), Math.max(fp, fq) + 1), r(dobra, fim, fq, fq + 1)];
  // `de` é a sala do oeste ou do norte; a porta fechada só aparece na parede do fundo (a saída norte de quem está no sul)
  return { de: p.id, para: q.id, lado: deitado ? "l" : "s", caixas, fecho: deitado ? "" : ["porta", "grade", ""][n(0, 2)] };
}
const vizinhasDe = (m, id) => m.ligacoes.flatMap((k) => (k.de === id ? [{ id: k.para, lado: k.lado, k }] : k.para === id ? [{ id: k.de, lado: OPOSTO[k.lado], k }] : []));
function distancias(m, de) {
  const d = new Map([[de, 0]]), fila = [de];
  while (fila.length) { const a = fila.shift(); for (const v of vizinhasDe(m, a)) if (!d.has(v.id)) { d.set(v.id, d.get(a) + 1); fila.push(v.id); } }
  return d;
}

// ── níveis: cada sala fica numa altura, e os corredores viram escadas ──
// Nada disto é guardado: sai da própria planta, então as masmorras já sorteadas também ganham escadas.
const DEGRAU = 1.08;                                                       // metros do mapa entre um nível e o outro
/** O nível de cada sala (0 = a entrada, −1 = um lance abaixo). Vizinhas ficam a no máximo um lance, quando dá. */
function niveis(m) {
  const n = new Map([[m.salas[0].id, 0]]), fila = [m.salas[0].id];
  while (fila.length) {
    const a = fila.shift();
    for (const v of vizinhasDe(m, a)) if (!n.has(v.id)) {
      const s = salaDe(m, v.id), sorte = (s.x * 7 + s.y * 13 + s.l * 5 + s.a * 3) % 8, quer = n.get(a) + (sorte < 5 ? -1 : sorte < 7 ? 1 : 0);      // mais para baixo que para cima
      const perto = vizinhasDe(m, v.id).filter((w) => n.has(w.id)).map((w) => n.get(w.id)), nota = (q) => Math.max(...perto.map((w) => Math.abs(w - q)));
      n.set(v.id, [quer, n.get(a) - 1, n.get(a) + 1, n.get(a)].reduce((x, y) => (nota(x) > 1 && nota(y) < nota(x) ? y : x)));
      fila.push(v.id);
    }
  }
  return n;
}
/** O corredor em trechos [x, y, l, a, altura no começo, altura no fim], do oeste para o leste ou do norte para o sul. A escada fica nas partes retas. */
function trechos(k, h0, h1) {
  const deitado = k.lado === "l", e = deitado ? 0 : 1, f = 1 - e, [p, meio, q] = k.caixas, l = [];
  const fatia = (c, i, a, b) => l.push(deitado ? [i, c[1], 1, c[3], a, b] : [c[0], i, c[2], 1, a, b]);
  const retas = []; const fim = (c) => c[e] + c[e + 2];
  if (!meio) for (let i = p[e]; i < fim(p); i++) retas.push([p, i]);
  else { for (let i = p[e]; i < meio[e]; i++) retas.push([p, i]); for (let i = meio[e] + 2; i < fim(q); i++) retas.push([q, i]); }
  const quer = Math.min(retas.length, 2 * Math.round(Math.abs(h1 - h0) / DEGRAU)), ordem = retas.map((_, i) => i);
  if (meio) { const na = meio[e] - p[e]; ordem.sort((a, b) => ((a < na) === (na * 2 >= retas.length) ? 0 : 1) - ((b < na) === (na * 2 >= retas.length) ? 0 : 1) || Math.abs(a - na + .5) - Math.abs(b - na + .5)); }
  // reta: a escada começa logo na porta de quem está mais alto
  else if (h1 > h0) ordem.reverse();
  const escada = new Set(ordem.slice(0, quer)); let h = h0; const passo = quer ? (h1 - h0) / quer : 0;
  retas.forEach(([c, i], n) => { if (meio && i === meio[e] + 2 && c === q) l.push([...meio, h, h]); const b = escada.has(n) ? h + passo : h; fatia(c, i, h, b); h = b; });
  if (meio && !l.some((t) => t[2] === meio[2] && t[3] === meio[3] && t[0] === meio[0] && t[1] === meio[1])) l.push([...meio, h, h]);
  return l;
}
const recortar = (l, c) => l.map(([x, y, w, h, a, b]) => { const x0 = Math.max(x, c[0]), y0 = Math.max(y, c[1]), x1 = Math.min(x + w, c[0] + c[2]), y1 = Math.min(y + h, c[1] + c[3]); return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0, a, b] : null; }).filter(Boolean);
/** O estrado do altar e o da estátua: dois degraus acima da sala, se não atrapalhar uma saída. */
function estrado(m, s) {
  const p = s.p.find((q) => /^(Altar|Estátua antiga|Baú)$/.test(q.nome)); if (!p) return [];
  const x0 = Math.max(s.x, p.x - 1), x1 = Math.min(s.x + s.l, p.x + p.l + 1), a = Math.min(2, s.a - 3), cabe = !soleiras(s, m.ligacoes).some(([x, y]) => x >= x0 && x < x1 && y < s.y + a);
  return a > 0 && cabe && !s.p.some((q) => q.tipo === "abismo" && q.y < s.y + a) ? [peca("alto", "Estrado de pedra", x0, s.y, x1 - x0, a)] : [];
}
/** As casas da sala encostadas em cada saída. */
function soleiras(s, ligacoes) {
  const l = [];
  for (const k of ligacoes) if (k.de === s.id || k.para === s.id) for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) if (k.caixas.some((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => naCaixa(c, x + a, y + b)))) l.push([x, y]);
  if (s.t === "entrada") { const m = s.x + (s.l >> 1); l.push([m - 1, s.y + s.a - 1], [m, s.y + s.a - 1]); }        // a porta da rua, no sul
  return l;
}
function mobiliar(s, ligacoes, rng) {
  const portas = soleiras(s, ligacoes), k = (x, y) => y * COLUNAS + x, reservada = new Set(portas.map(([x, y]) => k(x, y))), cheia = new Map();
  const dentro = (x, y) => x >= s.x && y >= s.y && x < s.x + s.l && y < s.y + s.a, fecha = (t) => t === "obstaculo" || t === "abismo" || t === "cobertura";
  /** Ainda dá para ir de qualquer saída a qualquer outra, e sobra lugar para o grupo? */
  const passa = () => {
    const [x0, y0] = portas[0], visto = new Set([k(x0, y0)]), fila = [[x0, y0]];
    while (fila.length) { const [x, y] = fila.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = x + a, q = y + b; if (dentro(p, q) && !visto.has(k(p, q)) && !fecha(cheia.get(k(p, q)))) { visto.add(k(p, q)); fila.push([p, q]); } } }
    return portas.every(([x, y]) => visto.has(k(x, y))) && visto.size >= 10;
  };
  const tentar = (tipo, nome, casas, l, a) => {
    for (const [x, y] of casas) {
      const c = []; for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) c.push([i, j]);
      if (!c.every(([i, j]) => dentro(i, j) && !cheia.has(k(i, j)) && !(reservada.has(k(i, j)) && tipo !== "dificil"))) continue;
      c.forEach(([i, j]) => cheia.set(k(i, j), tipo));
      if (fecha(tipo) && !passa()) { c.forEach(([i, j]) => cheia.delete(k(i, j))); continue; }
      s.p.push(peca(tipo, nome, x, y, l, a)); return true;
    }
    return false;
  };
  const embaralhar = (l) => l.map((c) => [c, rng()]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const todas = (ok) => { const l = []; for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) if (ok(x, y)) l.push([x, y]); return l; };
  const X1 = s.x + s.l - 1, Y1 = s.y + s.a - 1;
  SALAS[s.t].m({
    canto: (t, n) => tentar(t, n, embaralhar([[s.x, s.y], [X1, s.y], [s.x, Y1], [X1, Y1]]), 1, 1),
    parede: (t, n, l = 1, a = 1) => tentar(t, n, embaralhar(todas((x, y) => x === s.x || x + l - 1 === X1)), l, a),
    norte: (t, n, l = 1, a = 1, f = .5) => { const d = (p) => Math.abs(p[0] + (l - 1) / 2 - s.x - (s.l - 1) * f); return tentar(t, n, todas((x, y) => y === s.y).sort((p, q) => d(p) - d(q)), l, a); },
    meio: (t, n, l = 1, a = 1) => tentar(t, n, [[Math.round((s.x + X1 - l + 1) / 2), Math.round((s.y + Y1 - a + 1) / 2)]], l, a),
    solta: (t, n, l = 1, a = 1) => tentar(t, n, embaralhar(todas((x, y) => x > s.x && y > s.y && y < Y1)), l, a),
    quatro: (t, n) => { for (const [x, y] of [[s.x + 1, s.y + 1], [X1 - 1, s.y + 1], [s.x + 1, Y1 - 1], [X1 - 1, Y1 - 1]]) tentar(t, n, [[x, y]], 1, 1); },
  });
}

// ── estado da mesa ──
const ligada = () => process.env.MASMORRA_3D !== "0";
/** O lugar do mapa do mundo em que o grupo está, se ele pode ter masmorra; senão null. */
function lugarDe(mesa) {
  if (!ligada() || !mesa || mesa.fase !== "jogo" || !TEMAS.has(mesa.tema || "classico")) return null;
  const mundo = MUN.mundoDe(mesa.tema); if (!mundo) return null;
  const v = MUN.viagemDe(mundo, mesa), l = mundo.porId.get(v.lugar);
  return l && TIPOS.has(l.tipo) ? { ...l, chamado: (en) => v.nomes?.[l.id] || (en ? l.en : l.nome) } : null;
}
const valida = (m) => !!obj(m) && m.v === VERSAO && Array.isArray(m.salas) && Array.isArray(m.ligacoes) && m.salas.some((s) => s.id === m.sala) && m.salas.every((s) => SALAS[s.t]);
/** Mesa de antes do "onde": ficou marcada como dentro, mas a cena já é na superfície. Conserta-se sozinha na próxima narração. */
const saiuAntes = (mesa) => !mesa?.cena3d && C3.SUPERFICIE.test(chave(mesa?.cena || ""));
const guardadas = (mesa) => ler(mesa?.masmorra) || {};
/** A masmorra do lugar onde o grupo está: a guardada ou a sorteada (ainda sem gravar). */
function atual(mesa) {
  const l = lugarDe(mesa); if (!l) return null;
  const g = guardadas(mesa)[l.id];
  return { lugar: l, m: valida(g) ? g : gerar(`${mesa.codigo || ""}|${l.id}`, l.tipo, l.nivel) };
}
const salaDe = (m, id) => m.salas.find((s) => s.id === id);
const nomeDaSala = (m, s, en) => (s.t === "fim" ? (FIM[m.tipo] || FIM.ruina)[en ? 1 : 0] : SALAS[s.t][en ? "en" : "pt"]);

/** Dá para ir da sala atual até `id` passando só por salas já visitadas? */
function chega(m, id) {
  const vistas = new Set(m.vistas), visto = new Set([m.sala]), fila = [m.sala];
  while (fila.length) { const a = fila.shift(); if (a === id) return true; if (a !== m.sala && !vistas.has(a)) continue; for (const v of vizinhasDe(m, a)) if (!visto.has(v.id)) { visto.add(v.id); fila.push(v.id); } }
  return false;
}
const DENTRO = /\b(masmorra|calabouco|cripta|catacumba|catacumbas|subterraneo|subterraneos|subsolo|porao|poroes|tumba|mausoleu|dungeon|crypt|catacombs?|tomb|cellar|underground|vaults?)\b/;
const PERTO = /\b(frente|diante|fora|exterior|arredores|perto|rumo|caminho|trilha|estrada|outside|front|near|road|path)\b/;      // "Diante da cripta" ainda é do lado de fora
const FORA = new Set(["estrada", "floresta", "vila", "cidade", "ponte", "montanha", "pantano", "deserto", "porto", "ilha"]);
/** O que a resposta do Mestre faz: "fora", o id da sala nova ou "" (fica). */
function destino(m, r, cenaAntes) {
  const pedido = chave(typeof r?.sala === "string" ? r.sala : "").trim(), cena = typeof r?.cena === "string" ? r.cena.trim() : "", mudou = !!cena && chave(cena) !== chave(cenaAntes || "");
  if (/^(fora|saida|sair|rua|outside|out|exit)$/.test(pedido)) return m.dentro ? "fora" : "";
  const onde = C3.ondeValido(r?.onde), naoEstaNasSalas = !!onde && (C3.aberto(onde) || onde === "interior");
  const porNome = (t, lista) => { const c = chave(t); return c && lista.find((s) => [nomeDaSala(m, s, false), nomeDaSala(m, s, true)].some((n) => ` ${c} `.includes(` ${chave(n)} `))); };
  const id = pedido && (salaDe(m, (pedido.match(/^s\d+/) || [""])[0]) || porNome(pedido, m.salas))?.id;
  if (!m.dentro) {                                                                              // entra-se pela entrada; quem já esteve lá pode reaparecer na sala que o Mestre disser
    if (naoEstaNasSalas) return "";
    if (id && m.vistas.includes(id)) return id;
    if (onde === "masmorra") return "s1";
    // nunca entrou neste mapa e a cena, sem mudar, já é lá dentro: a mesa estava na masmorra antes de o mapa existir
    const jaEstava = !mudou && !m.vistas.length && !r?.lugar, texto = chave(mudou ? cena : jaEstava ? cenaAntes || "" : "");
    return id || (DENTRO.test(texto) && !PERTO.test(texto)) ? "s1" : "";
  }
  if (id) return id !== m.sala && chega(m, id) ? id : "";
  if (naoEstaNasSalas) return "fora";
  const vizinhas = vizinhasDe(m, m.sala).map((v) => salaDe(m, v.id));
  const s = mudou && porNome(cena, vizinhas); if (s) return s.id;
  if (mudou && (C3.SUPERFICIE.test(chave(cena)) || (FORA.has(MUN.tipoDaCena(cena)) && !DENTRO.test(chave(cena))))) return "fora";
  if (onde) return "";                                                                          // o Mestre confirmou que o grupo segue lá dentro
  // ele não disse onde o grupo está: vale o que a narração conta ("Vocês sobem a escada em espiral até a superfície")
  if (C3.saiuPelaNarracao(r?.narracao)) return "fora";
  const nova = C3.lugarNarrado(r?.narracao, (t) => porNome(t, vizinhas)); return nova ? nova.id : "";
}

// ── contexto do Mestre (fora do combate) ──
const listaDePecas = (s) => { const n = new Map(); for (const p of s.p) n.set(p.nome, (n.get(p.nome) || 0) + 1); return [...n].map(([k, q]) => (q > 1 ? `${k.toLowerCase()} (${q})` : k.toLowerCase())).join(", "); };
function bloco(mesa) {
  const a = atual(mesa); if (!a) return "";
  const { m } = a, en = mesa.idioma === "en", dizer = (s) => `${s.id} = ${nomeDaSala(m, s, en)} (${SALAS[s.t].ha}${s.p.length ? `; tem: ${listaDePecas(s)}` : ""})`;
  if (!m.dentro) return `\n\nMASMORRA: este lugar tem salas e corredores que os jogadores veem num mapa. Quando o grupo ENTRAR ali, acrescente ao JSON "sala": "s1" e narre a chegada: ${dizer(salaDe(m, "s1"))}. `
    + (m.vistas.length ? "" : `Se a história JÁ se passa lá dentro, mande "sala": "s1" agora, sem narrar outra chegada: continue a cena de onde ela está e, daqui em diante, siga as salas deste mapa. `)
    + (m.vistas.length ? `Se o grupo voltou a uma sala já visitada, mande o id dela: ${m.vistas.map((id) => `${id} = ${nomeDaSala(m, salaDe(m, id), en)}`).join(", ")}. ` : "")
    + `Enquanto ele estiver do lado de fora, não mande "sala".`;
  const s = salaDe(m, m.sala), viz = vizinhasDe(m, s.id), vistas = new Set(m.vistas);
  const nv = niveis(m), escada = (d) => { const q = nv.get(d) - nv.get(s.id); return q < 0 ? ", escada que desce" : q > 0 ? ", escada que sobe" : ""; };
  const saida = (v) => { const d = salaDe(m, v.id); return `${LADOS[v.lado][0]}${escada(d.id)}: ${vistas.has(d.id) ? `${d.id} = ${nomeDaSala(m, d, en)} (já visitada)` : `${dizer(d)}${d.t === "fim" ? ", a sala mais funda: bom lugar para o ponto alto" : ""} (NÃO explorada: os jogadores ainda não sabem o que há lá)`}`; };
  const longe = m.vistas.filter((id) => id !== s.id && !viz.some((v) => v.id === id)).map((id) => `${id} = ${nomeDaSala(m, salaDe(m, id), en)}`);
  const novas = viz.filter((v) => !vistas.has(v.id)).map((v) => salaDe(m, v.id)), n = Number(m.n) || 0;
  const parada = n >= LIMITE_SALA && novas.length ? `\nSALA PARADA (só você sabe): há ${n} narrações o grupo não sai daqui, e os jogadores veem isso no mapa. Responda à ação, feche o que falta nesta sala e, nesta mesma narração, faça o grupo seguir para ${novas.map((s) => `"${s.id}"`).join(" ou ")}: narre o corredor em uma frase e a chegada, e mande "sala". Só fique se os jogadores disseram agora que querem ficar.` : "";
  return `\n\nMASMORRA (os jogadores veem o grupo andar neste mapa; o norte fica no alto):`
    + `\n- O grupo está em: ${dizer(s)}`
    + `\n- Saídas: ${viz.map(saida).join(" | ")}${s.id === "s1" ? " | sul: a escada que sobe para fora" : ""}`
    + (longe.length ? `\n- Já visitadas, mais longe: ${longe.join(", ")}` : "")
    + `\nQuando o grupo PASSAR para outra sala, acrescente ao JSON "sala": "id" (só o id) e descreva a sala como está aqui. Uma sala não explorada por vez; às já visitadas dá para voltar direto. Se ele sair da masmorra, por esta entrada ou por qualquer outro caminho, "sala": "fora". `
    + `Se a história já tirou o grupo daqui, vale a história: mande "sala": "fora" agora. `
    + `Se ninguém mudou de sala, não mande "sala". Não invente outras saídas nem salas, e não conte o que há nas não exploradas antes de o grupo chegar. Se os jogadores escolhem uma saída, eles CHEGAM à outra sala nesta mesma narração.${parada}`;
}

// ── o que a TV desenha ──
/** As primeiras casas de um corredor, contadas a partir da sala conhecida: o resto fica no escuro. */
function comeco(k, s) {
  const c = k.de === s.id ? k.caixas[0] : k.caixas[k.caixas.length - 1], lado = k.de === s.id ? k.lado : OPOSTO[k.lado], [x, y, l, a] = c, n = Math.min(3, lado === "l" || lado === "o" ? l : a);
  return { lado, caixa: lado === "l" ? [x, y, n, a] : lado === "o" ? [x + l - n, y, n, a] : lado === "s" ? [x, y, l, n] : [x, y + a - n, l, n] };
}
/** Só as salas visitadas, os corredores entre elas e o começo dos outros. null = o grupo não está numa masmorra. */
function publica(mesa, idioma) {
  const l = lugarDe(mesa), m = l && guardadas(mesa)[l.id]; if (!l || !valida(m) || !m.dentro || saiuAntes(mesa)) return null;
  const en = idioma === "en", vistas = new Set(m.vistas), nv = niveis(m), h = (id) => nv.get(id) * DEGRAU, alt = (k) => trechos(k, h(k.de), h(k.para));
  // `h` e `alt` são as alturas (0.2.36 e a TV antiga não leem): eixo x = o corredor vai do oeste para o leste; y = do norte para o sul
  return { id: `${mesa.codigo || ""}-${l.id}`, lugar: l.chamado(en), colunas: COLUNAS, linhas: LINHAS, sala: m.sala, nome: nomeDaSala(m, salaDe(m, m.sala), en),
    salas: m.vistas.map((id) => { const s = salaDe(m, id); return { id, nome: nomeDaSala(m, s, en), entrada: s.t === "entrada", x: s.x, y: s.y, l: s.l, a: s.a, h: h(id), pecas: [...s.p, ...estrado(m, s)] }; }),
    corredores: m.ligacoes.filter((k) => vistas.has(k.de) && vistas.has(k.para)).map((k) => ({ de: k.de, para: k.para, caixas: k.caixas, eixo: k.lado === "l" ? "x" : "y", alt: alt(k) })),
    saidas: [...m.salas.filter((s) => s.t === "entrada" && vistas.has(s.id)).map((s) => ({ de: s.id, lado: "s", caixa: [s.x + (s.l >> 1) - 1, s.y + s.a, 2, 2], fecho: "", eixo: "y", alt: [0, 1].map((i) => [s.x + (s.l >> 1) - 1, s.y + s.a + i, 2, 1, h(s.id) + DEGRAU * i / 2, h(s.id) + DEGRAU * (i + 1) / 2]) })),      // a saída para fora, no sul
      ...m.ligacoes.filter((k) => vistas.has(k.de) !== vistas.has(k.para)).map((k) => { const s = salaDe(m, vistas.has(k.de) ? k.de : k.para), c = comeco(k, s); return { de: s.id, ...c, fecho: c.lado === "n" ? k.fecho : "", eixo: k.lado === "l" ? "x" : "y", alt: recortar(alt(k), c.caixa) }; })] };
}

/** O grupo está numa masmorra e ainda há sala ao lado das já vistas para explorar? */
function explorando(mesa) { const a = atual(mesa); if (!a || !a.m.dentro || saiuAntes(mesa)) return false; const vistas = new Set(a.m.vistas); return a.m.salas.some((s) => !vistas.has(s.id)); }
/** O nome da sala em que o grupo está agora; "" fora da masmorra. */
function salaAtual(mesa) { const a = atual(mesa); return a && a.m.dentro && !saiuAntes(mesa) ? nomeDaSala(a.m, salaDe(a.m, a.m.sala), mesa.idioma === "en") : ""; }
/** A luta que esta resposta abre acontece dentro da masmorra? (o lugar sem nome conhecido vira chão de pedra, e não campo) */
function lutaDentro(mesa, r) {
  const a = atual(mesa); if (!a) return false;
  const p = destino(a.m, r, mesa.cena); return p ? p !== "fora" : !!a.m.dentro;
}
/** `d`: { db, salvarMesa }. */
function instalar({ db, salvarMesa }) {
  for (const c of ["masmorra", "cena3d"]) try { db.exec(`ALTER TABLE mesas ADD COLUMN ${c} TEXT`); } catch (e) {}
  const buscar = (codigo) => db.prepare("SELECT codigo, tema, fase, cena, idioma, viagem, masmorra, cena3d FROM mesas WHERE codigo = ?").get(codigo);
  /** Depois de cada narração (e de o grupo andar no mapa do mundo): entra, muda de sala ou sai. Devolve true se mudou. */
  function aoNarrar(ctx, r, { combate, cenaAntes } = {}) {
    if (!ligada()) return false;
    const mesa = buscar(ctx.codigo); if (!mesa) return false;
    const todas = guardadas(mesa), l = lugarDe(mesa); let mudou = false;
    for (const [id, m] of Object.entries(todas)) if (id !== l?.id && m?.dentro) { m.dentro = false; mudou = true; }        // foi para outro lugar do mundo
    if (l && !combate && saiuAntes(mesa) && todas[l.id]?.dentro) { todas[l.id].dentro = false; mesa.masmorra = todas; mudou = true; }
    const a = !combate && l && atual(mesa), para = a ? destino(a.m, r, cenaAntes) : "";
    if (para) {
      const m = a.m;
      if (para === "fora") m.dentro = false; else { m.dentro = true; m.sala = para; m.n = 0; if (!m.vistas.includes(para)) m.vistas.push(para); }
      delete todas[l.id]; todas[l.id] = m; mudou = true;                                                                     // a última usada fica no fim
      for (const id of Object.keys(todas).slice(0, -MAX_GUARDADAS)) delete todas[id];
    }
    if (!para && a && a.m.dentro && todas[l.id] && r?.narracao) { a.m.n = (Number(a.m.n) || 0) + 1; todas[l.id] = a.m; salvarMesa(ctx.codigo, { masmorra: todas }); ctx.mesa.masmorra = todas; }
    if (mudou) { salvarMesa(ctx.codigo, { masmorra: todas }); ctx.mesa.masmorra = todas; }
    return mudou;
  }
  /** O grupo está agora nas salas de uma masmorra? */
  const dentro = (codigo) => { const mesa = buscar(codigo); return !!mesa && !!salaAtual(mesa); };
  return { aoNarrar, dentro };
}

module.exports = { COLUNAS, LINHAS, SALAS, TEMAS, TIPOS, gerar, vizinhasDe, distancias, soleiras, niveis, trechos, lugarDe, atual, chega, destino, lutaDentro, explorando, LIMITE_SALA, salaAtual, bloco, publica, instalar };
