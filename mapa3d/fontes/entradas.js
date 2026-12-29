// Por onde cada lado chegou à luta (escada, porta, beco ou trilha) e os degraus do terreno alto.
// Só desenho: ninguém ocupa casa ali e nenhuma regra muda. `k` traz de cenario.js as medidas e as funções que põem peças.
import * as THREE from 'three';

const PI = Math.PI, FORA = 2.7;                     // quanto a passagem sai para fora do mapa, em casas
const some = (v) => Math.max(0, 1 - v / FORA) ** .8;  // a passagem some no escuro

/**
 * O vão de duas casas de cada lado, o mais perto do meio que estiver livre: os jogadores largam embaixo (linha L − 1) e
 * os inimigos em cima (linha 0). Sai só do terreno, então não muda no meio da luta. Sem lugar livre, o lado fica fechado.
 */
export function acharEntradas({ C, L, tipo, noAlto }) {
  const livre = (x, y) => [null, 'alto', 'dificil'].includes(tipo(x, y)), achar = (y, dentro) => {
    let melhor = null, nota = Infinity;
    for (let x = 1; x + 2 < C; x++) { if (!livre(x, y) || !livre(x + 1, y) || noAlto(x, y) !== noAlto(x + 1, y)) continue; const n = Math.abs(x + .5 - (C - 1) / 2) + (livre(x, y + dentro) && livre(x + 1, y + dentro) ? 0 : 2) + (noAlto(x, y) ? 2.5 : 0); if (n < nota) { nota = n; melhor = x; } }
    return melhor === null ? null : { x: melhor, y, s: dentro < 0 ? 1 : -1 };
  };
  return { pj: achar(L - 1, -1), ini: achar(0, 1) };
}

/** Subida (+) ou descida (−) da passagem a `v` casas da beirada. Quem joga vem de baixo; os inimigos, de cima. */
const RUMO = { masmorra: { pj: [.3, -.18], ini: [.3, .18] }, taverna: { pj: [.62, -.12], ini: [.27, .18] }, cidade: { pj: [.9, -.1], ini: [.68, .14] }, floresta: { pj: [0, -.32], ini: [0, .34] } };
export function alturaDaPassagem(lugar, lado, v) { const [fundo, sobe] = RUMO[lugar][lado]; if (v <= 0) return 0; return fundo ? Math.min(Math.ceil(v / fundo), Math.ceil(FORA / fundo)) * sobe : sobe * v * Math.min(1, v); }

/** Caixa com a cor de cada canto, para escurecer com a distância, e com a claridade da tocha `t` ({ p, cor, forca }) pintada nela. */
function bloco(k, w, h, d, claro, x, y, z, t) {
  const g = k.caixa(w, h, d, 2, 0, .32), P = g.attributes.position, N = g.attributes.normal, n = P.count, B = new Float32Array(n * 3), v = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.copy(t.p).sub(m.set(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z)); const l = Math.max(.25, v.length()), cai = Math.max(0, 1 - (l / 5) ** 4) ** 2 / l ** 1.4, q = t.forca / PI * cai * Math.max(.06, m.set(N.getX(i), N.getY(i), N.getZ(i)).dot(v) / l);
    B[i * 3] = t.cor.r * q; B[i * 3 + 1] = t.cor.g * q; B[i * 3 + 2] = t.cor.b * q;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(claro), 3)); g.setAttribute('brasa', new THREE.Float32BufferAttribute(B, 3)); return g;
}

/** A passagem do lado `lado` ('pj' ou 'ini'), da beirada do mapa para fora. */
export function fazerPassagem(k, lado, e) {
  const { lugar, X, H, material, solido, por, fogo, viga, chaoY } = k, s = e.s, xm = X(e.x) + .5, z0 = H / 2, base = chaoY(e.x, e.y), z = (v) => s * (z0 + v);
  if (lugar === 'floresta') return trilha(k, lado, e, xm, z);
  const [fundo, sobe] = RUMO[lugar][lado], n = Math.ceil(FORA / fundo), casario = lugar !== 'masmorra', rua = lugar === 'cidade' || (lugar === 'taverna' && lado === 'pj');
  const piso = rua ? material('rock_tile_floor', { fura: false, cor: '#a9b3bd', tinta: true, brasa: true, rug: .85 }) : lugar === 'taverna' ? material('weathered_planks', { fura: false, cor: '#c79a6e', tinta: true, brasa: true, rug: .8 }) : material('medieval_blocks_03', { fura: false, cor: '#c9c0b4', tinta: true, brasa: true, rug: .9 });
  const parede = casario ? material('plastered_stone_wall', { cor: '#ffdfb0', rug: .95, tinta: true, brasa: true }) : material('japanese_stone_wall', { rug: .92, tinta: true, brasa: true }), pedra = material('medieval_blocks_03', { rug: .9, tinta: true, brasa: true });
  // a luz lá de fora: quem chega não vem do nada
  const tocha = { p: new THREE.Vector3(xm - .7, base + alturaDaPassagem(lugar, lado, 1.1) + 1.25, z(1.1)), cor: new THREE.Color(rua ? '#a9c4e8' : '#ff9a4a'), forca: rua ? 5 : lugar === 'masmorra' ? 9 : 6 };
  const peca = (w, h, d, claro, mat, x, y, zz, o) => solido(bloco(k, w, h, d, claro, x, y, zz, tocha), mat, x, y, zz, o);
  if (base > 0) peca(2, base, .55, 1, piso, xm, base / 2, s * (z0 - .275));                       // largada em cima do alto: o piso da beirada sobe junto
  for (let i = 0; i < n; i++) {
    const topo = base + sobe * (i + 1), grosso = sobe > 0 ? topo + .25 : .5, v = (i + .5) * fundo, q = some(v);
    peca(2, grosso, fundo, q * 1.5, piso, xm, topo - grosso / 2, z(v));
    if (!rua || i < 2) peca(2, .035, .05, q * 2.8, piso, xm, topo + .012, z(sobe > 0 ? i * fundo + .03 : (i + 1) * fundo - .03));     // quina clara do degrau
  }
  // paredes dos lados: a de perto da câmera some, como as do mapa; a mureta baixa fica sempre
  const trechos = 3, passo = FORA / trechos;
  for (const l of [-1, 1]) for (let i = 0; i < trechos; i++) {
    const v = (i + .5) * passo, y = base + alturaDaPassagem(lugar, lado, v), q = some(v - passo * .3), alt = sobe > 0 ? 1.95 : casario ? 1.6 : 1.5, pe = Math.min(0, y) - .5, x = xm + l * 1.12;
    peca(.24, y + alt - pe, passo, q, parede, x, (y + alt + pe) / 2, z(v), { lado: l > 0 ? 1 : 3 });
    peca(.3, .1, passo, q * .8, pedra, x, y + alt + .03, z(v), { lado: l > 0 ? 1 : 3 });
    peca(.2, y + .08 - pe, passo, q * .7, pedra, x, (y + .08 + pe) / 2, z(v));
  }
  // os batentes: com verga na parede alta (0 e 2); sem ela e mais baixos na parede baixa da vista deitada (4 e 5)
  const zp = s * (z0 - .12), alta = s < 0 ? 0 : 2;
  for (const [g, h] of [[alta, 1.62], [s < 0 ? 4 : 5, 1.15]]) {
    for (const l of [-1, 1]) {
      const x = xm + l * 1.12; if (casario) { solido(k.vertical(k.caixa(.24, h, .38, 1.4)), viga, x, base + h / 2, zp, { lado: g }); solido(k.caixa(.34, .1, .48, 1.4), viga, x, base + h + .03, zp, { lado: g }); }
      else { solido(k.caixa(.36, h, .44, 2), k.lavrada, x, base + h / 2, zp, { lado: g }); solido(k.caixa(.46, .14, .54, 2), k.lavrada, x, base + h + .05, zp, { lado: g }); }
      if (g > 3) { if (casario) { por('lanterna', x, zp, { e: .7, y: base + h + .08, lado: g }); fogo(x, base + h + .15, zp, .2, 0, 0, g); } else fogo(x, base + h + .1, zp, .5, 0, 0, g); }
    }
    if (g === alta) solido(casario ? k.caixa(2.5, .2, .4, 1.4) : k.caixa(2.7, .3, .42, 2), casario ? viga : k.lavrada, xm, base + h + (casario ? .12 : .26), zp, { lado: g });
  }
  if (lugar === 'taverna' && lado === 'pj') for (const l of [-1, 1]) {        // as duas folhas abertas para fora
    const r = s * l * 1.75, cx = xm + l * .96 - l * Math.cos(1.75) * .46, cz = s * (z0 + .04 + Math.sin(1.75) * .46), g = l > 0 ? 1 : 3;
    solido(k.vertical(k.caixa(.92, 1.5, .07, 1.2)), k.madeira, cx, base + .72, cz, { r, lado: g }); for (const y of [.35, 1.15]) solido(k.caixa(.94, .1, .1, 1.4), viga, cx, base + y, cz, { r, lado: g });
  }
  if (!rua) { const y = tocha.p.y - .2; solido(new THREE.CylinderGeometry(.035, .02, .42, 6), viga, xm - .92, y - .16, z(1.1), { lado: 3 }); fogo(xm - .9, y, z(1.1), .42, 0, 0, 3); }
}

/** Floresta: a trilha de terra continua para fora, entre moitas e pinheiros, e some na mata. */
function trilha(k, lado, e, xm, z) {
  const { material, altura, H, por, onda, ac, A, raiz } = k, s = e.s, P = [], U = [], K = [], M = [], I = [], nu = 22, nv = 18, larg = 2.3;
  const alt = (u, v) => altura(xm + u, s * H / 2) * Math.max(0, 1 - v) + alturaDaPassagem('floresta', lado, v) + (onda((xm + u) * 2.1, v * 2.1 + 40) - .5) * .12 * Math.min(1, v) + (Math.abs(u) > .9 ? Math.min(.32, (Math.abs(u) - .9) * .5) * Math.min(1, v * 2) : 0);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = FORA * j / nv, u = (i / nu * 2 - 1) * larg * (1 - .16 * v / FORA), q = some(v) * (.9 + onda(u * 1.6 + 3, v * 1.6) * .25) * Math.min(1, (larg * (1 - .16 * v / FORA) - Math.abs(u)) * 2.2 + .25);
    P.push(xm + u, alt(u, v), z(v)); U.push((xm + u) / 3.2, z(v) / 3.2); K.push(q, q, q); M.push(Math.max(0, Math.min(1, 1.25 - Math.abs(u) * 1.1 + (onda(u * 2, v * 2) - .5) * .5)));
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; if (s > 0) I.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); else I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('mistura', new THREE.Float32BufferAttribute(M, 1)); g.setIndex(I); g.computeVertexNormals();
  const o = new THREE.Mesh(g, material(A.piso, { fura: false, cor: A.tomPiso, piso2: A.piso2, tinta: true })); o.receiveShadow = true; raiz.add(o);
  for (const l of [-1, 1]) for (const [u, v, nome, t] of [[1.35, .45, 'samambaia_b', 1.15], [1.7, 1, 'pinheiro_b', .4], [1.3, 1.35, 'rocha_a', .26], [1.45, 1.9, 'samambaia_a', 1.1], [1.75, 2.2, 'pinheiro_a', .38]]) {
    const uu = l * (u + ac(-.12, .12)), pinho = /pinh/.test(nome); por(nome, xm + uu, z(v), { e: t * ac(.9, 1.1), ey: pinho ? t * 1.25 : t, r: ac(0, 6), y: alt(uu, v) - .03, lado: pinho ? (l > 0 ? 1 : 3) : -1, tom: .35 + .65 * some(v) });
  }
}

/**
 * Degraus no terreno alto: em cada lado por onde dá para subir, um lance de até três casas; o resto fica a prumo.
 * Encostam na casa de baixo sem ocupar o lugar de quem está nela.
 */
export function degrausDoAlto(k) {
  const { C, L, tipo, noAlto, X, Z, chaoY, solido, caixa, lugar, ALTO, madeira, viga, lavrada, por, ac } = k, macio = k.A.macio, pisa = (x, y) => [null, 'alto', 'dificil'].includes(tipo(x, y));
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const n = dx ? L : C, m = dx ? C : L;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const em = (q) => (dx ? [j, q] : [q, j]), serve = (q) => { if (q >= n) return false; const [x, y] = em(q), a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < C && b < L && noAlto(x, y) && !noAlto(a, b) && pisa(x, y) && pisa(a, b) && Math.abs(chaoY(x, y) - chaoY(a, b) - ALTO) < .01; };
      if (!serve(i)) continue; let f = i; while (serve(f + 1)) f++;
      const tudo = f - i + 1, w = Math.min(tudo, 3), c0 = i + (tudo - w) / 2, meio = c0 + (w - 1) / 2, [cx, cy] = em(meio), px = X(cx) + dx * .5, pz = Z(cy) + dy * .5, [bx, by] = em(i), y0 = chaoY(bx + dx, by + dy);
      if (macio) { for (const l of [-1, 1]) { const q = meio + l * (w / 2 + .05), [rx, ry] = em(q); por(['rocha_a', 'rocha_d'][l > 0 ? 1 : 0], X(rx) + dx * .55, Z(ry) + dy * .55, { e: ac(.2, .28), r: ac(0, 6), y: y0 + .06 }); } }
      else {
        const mat = lugar === 'taverna' ? madeira : lavrada, nq = 2, d = .19;
        for (let t = 0; t < nq; t++) { const h = ALTO * (nq - t) / (nq + 1), p = d * (t + .5), wd = w - .12; solido(dx ? caixa(d, h, wd, 2) : caixa(wd, h, d, 2), mat, px + dx * p, y0 + h / 2, pz + dy * p); }
      }
      // quina clara na beirada: deixa ver de cima onde o piso muda de altura
      if (!macio) { const [mx, my] = em((i + f) / 2); solido(dx ? caixa(.12, .06, tudo, 2) : caixa(tudo, .06, .12, 2), lugar === 'taverna' ? viga : lavrada, X(mx) + dx * .47, y0 + ALTO + .012, Z(my) + dy * .47); }
      i = f;
    }
  }
}
/** Caminho de quem chega: de fora até a casa da entrada (pontos no mundo). */
export function caminhoDeFora(k, lado, e, x) {
  const base = k.chaoY(e.x, e.y); return [FORA - .3, 1.7, .9, .1].map((v) => new THREE.Vector3(k.X(x), base + alturaDaPassagem(k.lugar, lado, v), e.s * (k.H / 2 + v)));
}
