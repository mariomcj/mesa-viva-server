/**
 * Passeio: onde cada personagem está dentro da cena 3D, fora do combate (na TV e na aba Mapa do app).
 *
 *  - O Mestre pode dizer em "movimentos" quem foi até o quê, com as coisas que a tela mostra. Se ele não disser, vale a
 *    ação do jogador: quem examina o poço vai até o poço, quem segue em frente leva o grupo, quem fala dá um passo à frente.
 *  - É só desenho: nenhuma regra, teste ou distância depende disto, e não há chamada a mais à IA.
 *  - As posições valem para uma cena (coluna `cena3d`). Mudou de lugar ou de sala, o grupo chega junto outra vez.
 *
 * PASSEIO_3D=0 desliga: o grupo volta a ficar parado no meio da cena.
 */
"use strict";

const { chave } = require("./regras");
const MAS = require("./masmorra");
const C3 = require("./cena3d");

const LADO = 4;                  // a tela do celular mostra umas dez casas: ninguém se afasta mais que isto do meio do grupo
const SEM_ANDAR = 3;             // ao ar livre, depois de tantas narrações no mesmo ponto o grupo avança sozinho
const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const FORMACAO = [[0, 0], [-2, 2], [2, 2], [-2, -1], [2, -1], [0, 3], [-4, 1], [4, 1], [-4, 3], [4, 3]];      // a mesma de estadoDaCena (mapa3d/fontes/lugares.js)

const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const ler = (v) => { if (obj(v)) return v; try { return obj(JSON.parse(v)); } catch { return null; } };
/** O que está guardado: vai dentro da coluna `cena3d`, que já some da resposta do app e zera quando a aventura recomeça. */
const guardado = (mesa) => obj(ler(mesa?.cena3d)?.passeio);
const ligado = () => process.env.PASSEIO_3D !== "0";
const longe = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const reta = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** O chão de uma cena pública (masmorra.js ou cena3d.js): por onde se anda, o que há nela e onde o grupo começa. */
function chaoDe(d) {
  const sala = d.aberta ? null : d.salas.find((s) => s.id === d.sala), area = sala ? [sala.x, sala.y, sala.l, sala.a] : [0, 0, d.colunas, d.linhas];
  const pecas = (sala ? sala.pecas : d.cenario.terreno) || [], cheia = new Set(), k = (x, y) => `${x},${y}`;
  for (const p of pecas) if (p.tipo !== "alto" && p.tipo !== "dificil") for (let y = p.y; y < p.y + p.a; y++) for (let x = p.x; x < p.x + p.l; x++) cheia.add(k(x, y));
  const livre = (x, y) => x >= area[0] && y >= area[1] && x < area[0] + area[2] && y < area[1] + area[3] && !cheia.has(k(x, y));
  let casas;
  if (sala) {                                                            // a mesma ordem de estadoDaMasmorra (mapa3d/fontes/masmorra.js)
    const cx = sala.x + (sala.l - 1) / 2, cy = sala.y + (sala.a - 1) / 2 + .6, nota = ([x, y]) => Math.hypot(x - cx, (y - cy) * 1.15) + ((x + y) % 2 ? 2.4 : 0);
    casas = []; for (let y = sala.y; y < sala.y + sala.a; y++) for (let x = sala.x; x < sala.x + sala.l; x++) if (livre(x, y)) casas.push([x, y]);
    casas.sort((a, b) => nota(a) - nota(b));
  } else casas = FORMACAO.map(([a, b]) => [(d.colunas >> 1) + a, (d.linhas >> 1) + b]).filter(([x, y]) => livre(x, y));
  // só vale casa aonde se chega andando, sem cortar quina; uma peça pode fechar um canto da sala, então vale o maior pedaço de chão
  const alcance = (de) => {
    const ir = new Set([k(...de)]), fila = [de];
    while (fila.length) { const [x, y] = fila.pop(); for (const [a, b] of VIZ) { const p = x + a, q = y + b; if (!livre(p, q) || ir.has(k(p, q)) || (a && b && !(livre(x + a, y) && livre(x, y + b)))) continue; ir.add(k(p, q)); fila.push([p, q]); } }
    return ir;
  };
  let inicio = casas[0] || [area[0] + (area[2] >> 1), area[1] + (area[3] >> 1)], ir = alcance(inicio);
  for (const c of casas) if (!ir.has(k(...c))) { const outro = alcance(c); if (outro.size > ir.size) { ir = outro; inicio = c; } }
  const borda = sala ? 0 : 2, dentro = (x, y) => ir.has(k(x, y)) && x >= area[0] + borda && y >= area[1] + borda && x < area[0] + area[2] - borda && y < area[1] + area[3] - borda;
  casas = casas.filter(([x, y]) => ir.has(k(x, y)));
  return { pecas, casas, inicio, vai: dentro, chega: (x, y) => ir.has(k(x, y)), area, aberto: !!d.aberta && C3.aberto(d.onde), trilha: (d.cenario && d.cenario.trilha) || null };
}

// ── o que o texto quer dizer ──
const COMUNS = new Set("pedra madeira pedras velha velho alto alta seca grande caida caido luz com das dos feira cela musgo".split(" "));
/** Outros nomes para o que a cena tem: [o que se diz, começo do nome da peça]. */
const APELIDOS = [
  [/\b(casas?|porta|portas|predio|predios|loja|lojas|janelas?|house|door|building|shop)\b/, /^(Casa|Portão|Entrada)/], [/\b(rio|riacho|agua|lago|mar|margem|charco|river|water|lake|sea|shore)\b/, /^(Riacho|Rio|Lago|Mar|Charco|Oásis|Água|Fonte|Poço)/],
  [/\b(entrada|portao|portoes|caverna|gruta|cripta|gate|cave|crypt|entrance)\b/, /^(Entrada|Boca|Portão)/], [/\b(muralha|muro|muros|parede|wall|walls)\b/, /^(Muralha|Parede)/], [/\b(fogo|chamas?|fire)\b/, /^(Fogueira|Lareira|Braseiro)/],
  [/\b(arvores?|mata|galhos?|trees?)\b/, /^(Carvalho|Pinheiro|Salgueiro|Árvore|Palmeira)/], [/\b(ossos?|bones?)\b/, /^Ossos/], [/\b(trono|estrado|throne|dais)\b/, /^(Estátua antiga|Altar|Estátua)/], [/\b(cais|barco|navio|pier|ship|boat)\b/, /^(Cais|Barco|Mastro)/], [/\b(penhasco|rochedo|cliff)\b/, /^(Penhasco|Rocha)/],
];
/** As peças da cena de que o texto fala. */
function pecasDoTexto(texto, pecas) {
  const t = chave(texto || ""); if (!t) return [];
  const ditas = new Set(t.split(/[^a-z0-9]+/).filter((p) => p.length > 3)), igual = (p) => ditas.has(p) || ditas.has(`${p}s`) || (p.endsWith("s") && ditas.has(p.slice(0, -1)));
  const l = pecas.filter((p) => chave(p.nome).split(/[^a-z0-9]+/).some((w) => w.length > 3 && !COMUNS.has(w) && igual(w))); if (l.length) return l;
  for (const [re, , nome] of C3.ELEMENTOS) if (re.test(t)) { const q = pecas.filter((p) => p.nome === nome); if (q.length) return q; }
  for (const [re, nome] of APELIDOS) if (re.test(t)) { const q = pecas.filter((p) => nome.test(p.nome)); if (q.length) return q; }
  return [];
}
const TODOS = /^(todos|todas|grupo|o grupo|all|everyone|party|the party|the group)$/;
const ANDA = /\b(sigo|seguimos|siga|seguir|vou|vamos|avanco|avancamos|avancar|continuo|continuamos|caminho|caminhamos|ando|andamos|corro|corremos|atravesso|atravessamos|entro|entramos|parto|partimos|subo|subimos|desco|descemos|saio|saimos|go|walk|move|follow|head|run|advance|cross|enter|climb|leave)\b/;
const PROCURA = /\b(procuro|procurar|examino|examinar|investigo|investigar|olho|olhar|observo|vasculho|vasculhar|revisto|revistar|exploro|explorar|busco|rastros?|pistas?|look|search|examine|inspect|investigate|explore)\b/;
const FALA = /["“”]|\b(falo|falar|pergunto|perguntar|digo|respondo|converso|peco|convenco|negocio|ameaco|grito|canto|talk|ask|say|tell|speak|persuade)\b/;

// ── as posições ──
const inteiras = (p) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]);
/** Onde cada um está agora: o guardado, se ainda vale para esta cena; quem falta fica na formação. */
function posicoes(ch, estado, uids) {
  const l = {}, tomada = new Set(), k = (p) => p.join();
  for (const u of uids) { const p = estado?.pos?.[u]; if (inteiras(p) && ch.chega(...p) && !tomada.has(k(p))) { l[u] = p; tomada.add(k(p)); } }
  uids.forEach((u, i) => { if (l[u]) return; const p = [ch.casas[i], ...ch.casas].find((c) => c && !tomada.has(k(c))) || ch.casas[i % (ch.casas.length || 1)] || ch.inicio; l[u] = p; tomada.add(k(p)); });
  return l;
}
/** Casas para o grupo em volta de um ponto, espaçadas para um nome não cobrir o outro. */
function emVolta(ch, c, quantas, usadas = new Set()) {
  const l = [], k = (p) => p.join(), cabe = (p, folga) => ch.vai(...p) && !usadas.has(k(p)) && !l.some((q) => k(q) === k(p) || (Math.abs(q[0] - p[0]) < folga && q[1] === p[1]));
  for (const [a, b] of FORMACAO) { const p = [c[0] + a, c[1] + b]; if (l.length < quantas && cabe(p, 2)) l.push(p); }
  const todas = []; for (let y = c[1] - 5; y <= c[1] + 5; y++) for (let x = c[0] - 5; x <= c[0] + 5; x++) todas.push([x, y]);
  todas.sort((a, b) => reta(a, c) - reta(b, c)); for (const folga of [2, 1]) for (const p of todas) if (l.length < quantas && cabe(p, folga)) l.push(p);
  return l;
}
/** A melhor casa ao lado de uma peça para quem vem de `de`. */
function aoLado(ch, p, de, tomadas) {
  const l = []; for (let y = p.y - 1; y <= p.y + p.a; y++) for (let x = p.x - 1; x <= p.x + p.l; x++) if (ch.vai(x, y) && !tomadas.has(`${x},${y}`)) l.push([x, y]);
  // com folga: em casas vizinhas, um personagem cobre o nome do outro
  const colado = (c) => ([...tomadas].some((t) => { const [x, y] = t.split(",").map(Number); return longe(c, [x, y]) <= 1; }) ? 2.5 : 0);
  return l.sort((a, b) => reta(a, de) + colado(a) - reta(b, de) - colado(b))[0] || null;
}
const meioDaPeca = (p) => [p.x + (p.l - 1) / 2, p.y + (p.a - 1) / 2];
const nomeDaPeca = (p) => p.nome.toLowerCase();

/**
 * O estado depois de uma narração. `o`: { uids, nomes, caidos, ator, acao, movimentos }. Devolve null quando a cena não tem
 * como andar. O mesmo pedido dá sempre o mesmo resultado.
 */
function andar(d, antes, o) {
  const ch = chaoDe(d), uids = o.uids || []; if (!uids.length || !ch.casas.length) return null;
  const e = { id: d.id + "|" + d.sala, pos: posicoes(ch, antes, uids), olha: { ...(antes?.olha || {}) }, junto: { ...(antes?.junto || {}) }, vistos: [...(antes?.vistos || [])], n: (Number(antes?.n) || 0) + 1 };
  const tomadas = (menos) => new Set(uids.filter((u) => u !== menos).map((u) => e.pos[u].join())), caido = new Set(o.caidos || []);
  const meio = () => { const l = uids.map((u) => e.pos[u]); return [Math.round(l.reduce((s, p) => s + p[0], 0) / l.length), Math.round(l.reduce((s, p) => s + p[1], 0) / l.length)]; };
  const visto = (p) => e.vistos.includes(`${p.x},${p.y}`), marcar = (p) => { if (!visto(p)) e.vistos = [...e.vistos, `${p.x},${p.y}`].slice(-24); };
  /** O grupo todo para perto de um ponto; `guia` fica exatamente nele. */
  const grupo = (c, guia = null, peca = null) => {
    const outros = uids.filter((u) => u !== guia), casas = emVolta(ch, c, outros.length, new Set(guia ? [c.join()] : [])); if (casas.length < outros.length) return false;
    // cada um vai para a casa mais perto de onde está: ninguém cruza o grupo à toa
    for (const u of outros) { casas.sort((a, b) => reta(a, e.pos[u]) - reta(b, e.pos[u])); e.pos[u] = casas.shift(); delete e.olha[u]; delete e.junto[u]; }
    if (guia) e.pos[guia] = c; if (peca) marcar(peca); e.n = 0; return true;
  };
  const olhar = (u, p) => { e.olha[u] = meioDaPeca(p); e.junto[u] = nomeDaPeca(p); };
  const irAte = (u, p) => {
    const c = aoLado(ch, p, e.pos[u], tomadas(u)); if (!c) return false;
    const m = meio(); if (longe(c, m) > LADO && !grupo(c, u, p)) return false;
    e.pos[u] = c; olhar(u, p); marcar(p); return true;
  };
  const maisPerto = (l, de) => l.slice().sort((a, b) => reta(meioDaPeca(a), de) - reta(meioDaPeca(b), de));
  /** Um lugar novo para o grupo: o próximo trecho da trilha ou a próxima coisa da cena, a mais de três casas daqui. */
  const adiante = () => {
    const m = meio(), pontos = (ch.trilha || []).map(([x, y]) => ({ x: Math.round(x), y: Math.round(y), l: 1, a: 1, nome: "", caminho: true })).filter((p) => ch.vai(p.x, p.y) && p.y < m[1]).sort((a, b) => b.y - a.y);
    for (const p of [...pontos, ...maisPerto(ch.pecas.filter((p) => p.tipo !== "agua"), m)]) {
      if (visto(p)) continue; const c = p.caminho ? [p.x, p.y] : aoLado(ch, p, m, new Set()); if (!c || longe(c, m) < 3) continue;
      if (grupo(c, null, p)) return true;
    }
    e.vistos = []; return false;                                          // já viu tudo: da próxima vez recomeça
  };
  const praFrente = (u) => {
    const m = meio(), t = tomadas(u), l = [[0, -2], [-1, -2], [1, -2], [0, -3], [-2, -3], [2, -3], [-3, 0], [3, 0], [0, 2], [-1, 1], [1, 1]].map(([a, b]) => [m[0] + a, m[1] + b]).filter((p) => ch.vai(...p) && !t.has(p.join()) && p.join() !== e.pos[u].join());
    if (!l.length) return false; e.pos[u] = l[0]; delete e.olha[u]; delete e.junto[u]; return true;
  };

  // 1) o que o Mestre disse
  const quem = (s) => { const c = chave(typeof s === "string" ? s : "").trim(); return uids.find((u) => u === s) || uids.find((u) => c && chave(o.nomes?.[u] || "") === c) || uids.find((u) => c.length > 2 && chave(o.nomes?.[u] || "").split(" ").includes(c)) || null; };
  const feitos = new Set(); let todos = false;
  for (const mv of (Array.isArray(o.movimentos) ? o.movimentos : []).filter(obj).slice(0, 8)) {
    const ate = typeof mv.ate === "string" ? mv.ate.slice(0, 80) : "", geral = TODOS.test(chave(String(mv.quem || "")).trim()), u = geral ? null : quem(mv.quem); if (!geral && (!u || caido.has(u))) continue;
    const p = maisPerto(pecasDoTexto(ate, ch.pecas), u ? e.pos[u] : meio())[0];
    if (geral) { const c = p && aoLado(ch, p, meio(), new Set()); if (c ? grupo(c, null, p) : adiante()) todos = true; continue; }
    const outro = !p && quem(ate);
    if (p ? irAte(u, p) : outro && outro !== u ? (() => { const c = emVolta(ch, e.pos[outro], 1, tomadas(u))[0]; if (!c) return false; e.pos[u] = c; e.olha[u] = e.pos[outro]; delete e.junto[u]; return true; })() : praFrente(u)) feitos.add(u);
  }
  // 2) sem isso, o que o jogador disse que faz
  const a = o.ator, texto = chave(o.acao || "");
  if (a && uids.includes(a) && !caido.has(a) && !feitos.has(a) && !todos && texto) {
    const p = maisPerto(pecasDoTexto(texto, ch.pecas), e.pos[a])[0], fala = FALA.test(o.acao) || FALA.test(texto);
    if (p && irAte(a, p)) { /* foi até a coisa de que falou */ }
    else if (!fala && ANDA.test(texto) && adiante()) todos = true;
    else if (!fala && PROCURA.test(texto)) { const q = maisPerto(ch.pecas.filter((x) => !visto(x) && x.tipo !== "agua"), e.pos[a]).find((x) => longe(meioDaPeca(x), e.pos[a]) > 1); if (!q || !irAte(a, q)) praFrente(a); }
    else praFrente(a);
    if (!todos && !fala && ch.aberto && e.n >= SEM_ANDAR) adiante();
  }
  return e;
}

/** O que a tela mostra, para o Mestre usar na narração e em "movimentos". */
function coisasNaTela(d) { const l = [...new Set(chaoDe(d).pecas.map(nomeDaPeca))]; return l.slice(0, 14); }

/** A cena pública da mesa (salas da masmorra ou o cenário do lugar); null em combate ou antes do jogo. */
function cenaDe(mesa) {
  if (!ligado() || !mesa || mesa.fase !== "jogo" || (mesa.combate && mesa.combate !== "null")) return null;
  return MAS.publica(mesa, "pt") || C3.publica(mesa, "pt", {});
}
/** Põe em `d` (o que vai para a tela) onde cada personagem está. Sem nada guardado para esta cena, a tela usa a formação de sempre. */
function vestir(d, mesa, uids) {
  if (!d || !ligado()) return d;
  const e = guardado(mesa); if (!e || e.id !== d.id + "|" + d.sala) return d;
  const p = posicoes(chaoDe(d), e, uids);
  return { ...d, posicoes: Object.fromEntries(uids.map((u) => [u, { x: p[u][0], y: p[u][1], ...(inteirasOuMeias(e.olha?.[u]) ? { olha: e.olha[u] } : {}) }])) };
}
const inteirasOuMeias = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
/** Trecho do contexto do Mestre, junto da CENA 3D (cena3d.js). */
function bloco(mesa) {
  const d = cenaDe(mesa); if (!d) return "";
  const l = coisasNaTela(d); if (!l.length) return "";
  const e = guardado(mesa), vale = e && e.id === d.id + "|" + d.sala, perto = vale ? Object.keys(e.junto || {}).filter((u) => e.nomes?.[u]).map((u) => `${e.nomes[u]}: ${e.junto[u]}`) : [];
  return `\nOs personagens ANDAM nessa tela. Ela mostra agora: ${l.join(", ")}.${perto.length ? ` Quem está junto do quê: ${perto.join("; ")}.` : ""}`
    + `\nUse essas coisas na narração (alguém contorna o poço, espia atrás dos caixotes) e, em TODA resposta em que alguém sai do lugar, acrescente ao JSON "movimentos": [{"quem":"id do personagem ou todos","ate":"uma das coisas acima"}]. Mova quem agiu; se o grupo segue junto, "todos". Não decida por um jogador uma ação que ele não declarou.`;
}

/** O que o jogador escreveu e o Mestre acabou de narrar: a ação do diário antes desta narração, se não houve outra narração no meio. */
function acaoNarrada(db, codigo) {
  let narracoes = 0;
  for (const l of db.prepare("SELECT tipo, autor, texto FROM log WHERE codigo = ? ORDER BY id DESC LIMIT 30").all(codigo)) {
    if (l.tipo === "narr" && ++narracoes > 1) return null;
    if (l.tipo === "acao" && narracoes) return { ator: l.autor || null, acao: String(l.texto || "") };
  }
  return null;
}
/**
 * As posições depois de uma narração, para guardar junto da cena (coluna `cena3d`, quem chama é cena3d.js). `mesa`: a linha do banco com a
 * cena e o lugar novos. Devolve null quando nada muda.
 */
function aposNarrar(db, ctx, mesa, r) {
  if (!ligado() || !r?.narracao || (Array.isArray(r.combate?.inimigos) && r.combate.inimigos.length)) return null;      // começou uma luta: quem mostra é o mapa de combate
  const d = cenaDe({ ...mesa, combate: null }), fichas = Object.values(ctx.fichas || {}); if (!d) return null;
  const antes = guardado(mesa), aqui = antes && antes.id === d.id + "|" + d.sala, dita = acaoNarrada(db, ctx.codigo), nomes = Object.fromEntries(fichas.map((f) => [f.uid, f.nome]));
  // acabou de chegar: o grupo entra junto, e só anda quem o Mestre mandou
  const novo = andar(d, aqui ? antes : null, { uids: fichas.map((f) => f.uid), nomes, caidos: fichas.filter((f) => f.pv <= 0).map((f) => f.uid), ator: dita?.ator, acao: antes && !aqui ? "" : dita?.acao, movimentos: r.movimentos });
  return novo && { ...novo, nomes };
}

module.exports = { chaoDe, pecasDoTexto, posicoes, andar, coisasNaTela, cenaDe, vestir, bloco, acaoNarrada, aposNarrar, LADO, SEM_ANDAR };
