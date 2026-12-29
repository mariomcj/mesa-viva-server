// Masmorra fora do combate: o que muda no mapa 3D quando o piso não é um retângulo só (salas, corredores e o que ainda está no escuro).
// O servidor (masmorra.js, na raiz) sorteia a planta e só manda as salas já visitadas; aqui só se desenha.
import * as THREE from 'three';

const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1]], SETE = [[0, 0], ...VIZ, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Luz de cada casa, lida por todos os materiais do cenário: o que o grupo não vê fica preto. */
export const LUZ = { uLuz: { value: null }, uLuzT: { value: new THREE.Vector2(1, 1) } };

/** Monta a planta a partir do que o servidor manda. */
export function lerPlanta(d) {
  const C = d.colunas, L = d.linhas, dona = new Array(C * L).fill(null), salas = d.salas, k = (x, y) => y * C + x;
  const encher = (c, v) => { for (let y = c[1]; y < c[1] + c[3]; y++) for (let x = c[0]; x < c[0] + c[2]; x++) if (x >= 0 && y >= 0 && x < C && y < L && !dona[k(x, y)]) dona[k(x, y)] = typeof v === 'function' ? v(x, y) : v; };
  for (const s of salas) encher([s.x, s.y, s.l, s.a], { sala: s.id });
  for (const c of d.corredores) for (const q of c.caixas) encher(q, { corredor: [c.de, c.para] });
  // o começo de um corredor que ninguém percorreu some aos poucos no escuro
  for (const e of d.saidas) encher(e.caixa, (x, y) => ({ saida: e.de, longe: e.lado === 'l' ? x - e.caixa[0] : e.lado === 'o' ? e.caixa[0] + e.caixa[2] - 1 - x : e.lado === 's' ? y - e.caixa[1] : e.caixa[1] + e.caixa[3] - 1 - y, fecho: e.fecho }));
  const em = (x, y) => (x < 0 || y < 0 || x >= C || y >= L ? null : dona[k(x, y)]), sala = (id) => salas.find((s) => s.id === id);
  return { C, L, salas, saidas: d.saidas, em, sala, tem: (x, y) => !!em(x, y), salaEm: (x, y) => { const q = em(x, y); return q && q.sala ? sala(q.sala) : null; },
    /** Só se anda no que já foi visto; o corredor escuro é o convite, não o caminho. */
    anda: (x, y) => { const q = em(x, y); return !!q && !q.saida; } };
}

/** Paredes em volta do piso: altas ao fundo e dos lados, baixas na frente, para nunca tapar quem está na sala. */
export function paredes(pl, X, Z, { alto = 2, baixo = .34 } = {}) {
  const { C, L, tem } = pl, h = new Float32Array((C + 2) * (L + 2)), H = (x, y) => (x < -1 || y < -1 || x > C || y > L ? 0 : h[(y + 1) * (C + 2) + x + 1]);
  for (let y = -1; y <= L; y++) for (let x = -1; x <= C; x++) {
    if (tem(x, y) || !SETE.some(([a, b]) => tem(x + a, y + b))) continue;
    const frente = tem(x, y - 1), lado = tem(x - 1, y) || tem(x + 1, y), fundo = tem(x, y + 1) || tem(x - 1, y + 1) || tem(x + 1, y + 1);
    h[(y + 1) * (C + 2) + x + 1] = frente ? baixo : lado || fundo ? alto : baixo;
  }
  const P = [], U = [], N = [], K = [], I = [], TP = [], TU = [], TN = [], TK = [], TI = [];
  const face = (topo, a, uv, n, c) => { const [p, u, nn, k, i] = topo ? [TP, TU, TN, TK, TI] : [P, U, N, K, I], b = p.length / 3; a.forEach((v, q) => { p.push(...v); u.push(...uv[q]); nn.push(...n); k.push(c[q], c[q], c[q]); }); i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let y = -1; y <= L; y++) for (let x = -1; x <= C; x++) {
    const t = H(x, y); if (!t) continue; const a = X(x) - .5, b = Z(y) - .5, r = 2.6;
    face(true, [[a, t, b], [a, t, b + 1], [a + 1, t, b + 1], [a + 1, t, b]], [[a / 2, b / 2], [a / 2, (b + 1) / 2], [(a + 1) / 2, (b + 1) / 2], [(a + 1) / 2, b / 2]], [0, 1, 0], t > 1 ? [.34, .34, .34, .34] : [.62, .62, .62, .62]);
    for (const [dx, dy, p, q] of [[1, 0, [a + 1, b + 1], [a + 1, b]], [-1, 0, [a, b], [a, b + 1]], [0, 1, [a, b + 1], [a + 1, b + 1]], [0, -1, [a + 1, b], [a, b]]]) {
      const v = H(x + dx, y + dy); if (v >= t) continue; const u = (w) => (dx ? w[1] : w[0]) / r;
      face(false, [[p[0], t, p[1]], [p[0], v, p[1]], [q[0], v, q[1]], [q[0], t, q[1]]], [[u(p), -t / r], [u(p), -v / r], [u(q), -v / r], [u(q), -t / r]], [dx, 0, dy], [1, .62, .62, 1]);
    }
  }
  const fazer = (p, u, n, k, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(i); return g; };
  return { lados: fazer(P, U, N, K, I), topos: fazer(TP, TU, TN, TK, TI), altura: H };
}

/** Onde vão as tochas: na parede do fundo de cada sala (e numa dos lados, se falta fundo ou a sala é comprida), longe das saídas e de parede baixa. */
export function tochas(pl) {
  const l = [];
  for (const s of pl.salas) {
    const livre = [], meio = s.x + (s.l - 1) / 2; for (let x = s.x; x < s.x + s.l; x++) if (!pl.tem(x, s.y - 1) && !pl.tem(x, s.y - 2) && !pl.tem(x - 1, s.y - 1) && !pl.tem(x + 1, s.y - 1)) livre.push(x);
    const pos = [s.x + s.l * .2, s.x + s.l * .8 - 1].map((q) => livre.slice().sort((a, b) => Math.abs(a - q) - Math.abs(b - q))[0]);
    for (const x of new Set(pos)) if (x !== undefined) l.push({ x, y: s.y, nx: 0, nz: -1, sala: s.id });
    if (pos.every((x) => x === undefined) || s.a > 6) for (const [x, nx] of [[s.x, -1], [s.x + s.l - 1, 1]]) { const y = s.y + (s.a >> 1); if (!pl.tem(x + nx, y) && !pl.tem(x + nx, y - 1) && !pl.tem(x + nx, y + 1) && (x < meio) === (nx < 0)) l.push({ x, y, nx, nz: 0, sala: s.id }); }
  }
  return l;
}

/**
 * A luz da masmorra: a sala onde o grupo está fica clara, as outras já vistas ficam na penumbra e a sala nova só acende
 * quando o grupo põe o pé nela. `vistas` atravessa as trocas de mapa (a planta cresce a cada sala).
 */
export function criarLuz(pl, vistas) {
  const { C, L } = pl, W = C + 2, H = L + 2, atual = new Float32Array(W * H), alvo = new Float32Array(W * H), d = new Uint8Array(W * H * 4), t = new THREE.DataTexture(d, W, H);
  t.magFilter = t.minFilter = THREE.LinearFilter; let onde = '', parada = false;
  for (let i = 3; i < d.length; i += 4) d[i] = 255;
  function mirar(x, y) {
    const q = pl.em(x, y), aqui = q ? (q.sala || (q.corredor || []).join('+') || q.saida) : ''; if (aqui && aqui === onde) return; if (aqui) onde = aqui; if (q && q.sala) vistas.add(q.sala);
    const salas = new Set(q && q.corredor ? q.corredor : [onde]), v = (i, j) => { const e = pl.em(i, j); if (!e) return 0; if (e.sala) return !vistas.has(e.sala) ? .05 : salas.has(e.sala) && !(q && q.corredor) ? 1 : salas.has(e.sala) ? .85 : .62;
      if (e.corredor) return q && q.corredor && e.corredor.join('+') === onde ? 1 : e.corredor.some((s) => s === onde) ? .85 : e.corredor.some((s) => vistas.has(s)) ? .62 : .05; return e.saida === onde ? [1, .6, .2][e.longe] ?? 0 : [.45, .2, .04][e.longe] ?? 0; };
    for (let j = -1; j <= L; j++) for (let i = -1; i <= C; i++) { let m = v(i, j); if (!m && !pl.em(i, j)) for (const [a, b] of SETE) m = Math.max(m, v(i + a, j + b)); alvo[(j + 1) * W + i + 1] = m; } parada = false;
  }
  function andar(dt, ja) {
    if (parada) return; const f = ja ? 1 : 1 - Math.exp(-dt * 2.6); let falta = 0;
    for (let i = 0; i < atual.length; i++) { const e = alvo[i] - atual[i]; atual[i] += e * f; falta = Math.max(falta, Math.abs(e) * (1 - f)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(atual[i] * 255); }
    parada = falta < .004; t.needsUpdate = true;
  }
  return { t, mirar, andar, em: (x, y) => atual[(y + 1) * W + x + 1] || 0, copiar(de) { if (de) { atual.set(de); parada = false; } }, dados: () => atual, tamanho: [W, H], get onde() { return onde; } };
}

/** O estado da TV no formato do mapa 3D. As posições são sempre as mesmas para a mesma sala e o mesmo grupo. */
export function estadoDaMasmorra(m, fichas) {
  const s = m.salas.find((x) => x.id === m.sala), pl = lerPlanta(m), cheia = new Set();
  for (const p of s.pecas) for (let y = p.y; y < p.y + p.a; y++) for (let x = p.x; x < p.x + p.l; x++) cheia.add(x + ',' + y);
  const cx = s.x + (s.l - 1) / 2, cy = s.y + (s.a - 1) / 2 + .6, casas = []; for (let y = s.y; y < s.y + s.a; y++) for (let x = s.x; x < s.x + s.l; x++) if (!cheia.has(x + ',' + y)) casas.push([x, y]);
  // de dois em dois, para os nomes não se cobrirem; se faltar lugar, valem as casas do meio
  const nota = ([x, y]) => Math.hypot(x - cx, (y - cy) * 1.15) + ((x + y) % 2 ? 2.4 : 0); casas.sort((a, b) => nota(a) - nota(b));
  return { chave: m.id + '|' + m.salas.map((x) => x.id).join() + '|' + m.corredores.length, base: m.id, passeio: true, sala: { id: s.id, x: s.x, y: s.y, l: s.l, a: s.a }, clima: 'escuro', superficies: [], rodada: 0, vez: '', pausado: false,
    mapa: { colunas: m.colunas, linhas: m.linhas, descricao: 'Masmorra', lugar: 'masmorra', terreno: m.salas.flatMap((x) => x.pecas), planta: pl },
    figuras: fichas.map((f, i) => { const c = casas[i % casas.length] || [Math.round(cx), Math.round(cy)]; return { id: f.uid, lado: 'pj', nome: f.nome, x: c[0], y: c[1], pv: Math.max(1, f.pv), pvMax: f.pvMax, status: [], imagem: f.imagem || '', figura: f.figura || null }; }) };
}
