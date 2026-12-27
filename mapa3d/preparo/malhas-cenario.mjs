// Cenário realista (Poly Haven, CC0) em versão leve: ../demo-3d/cenario/pecas.json + pecas.bin.
// Uso: node malhas-cenario.mjs   (as imagens saem de texturas-cenario.py)
import fs from 'node:fs'; import { abrir } from './gltf.mjs';
import { MeshoptSimplifier as S } from '../site-landing/node_modules/meshoptimizer/index.js';
import { Quaternion, Vector3, Matrix4 } from '../demo-3d/vendor/three.module.js';
await S.ready;
const R = '../cenario-3d-originais/modelos/', SAIDA = '../demo-3d/cenario/'; fs.mkdirSync(SAIDA, { recursive: true });
const blocos = []; let tam = 0; const gravar = (a) => { const o = tam, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); blocos.push(b); tam += b.length; const f = (4 - tam % 4) % 4; if (f) { blocos.push(Buffer.alloc(f)); tam += f; } return [o, a.length]; };
const pecas = {}, usadas = new Set(), abertos = new Map();
let sem = 7; const acaso = () => ((sem = (sem * 16807) % 2147483647) - 1) / 2147483646;

/** Junta os pedaços do modelo por material, já na posição final. */
function juntar(modelo, quais, noLugar) {
  if (!abertos.has(modelo)) abertos.set(modelo, abrir(`${R}${modelo}/${fs.readdirSync(R + modelo).find((f) => f.endsWith('.gltf'))}`));
  const { g, ler } = abertos.get(modelo), grupos = new Map();
  for (const n of g.nodes) {
    if (!('mesh' in n) || !quais.test(n.name)) continue;
    const m = new Matrix4().compose(new Vector3(...(noLugar ? n.translation || [0, 0, 0] : [0, 0, 0])), new Quaternion(...(n.rotation || [0, 0, 0, 1])), new Vector3(...(n.scale || [1, 1, 1]))), v = new Vector3();
    for (const p of g.meshes[n.mesh].primitives) {
      const mat = g.materials[p.material]; if (/flame|glass|branches_dead/.test(mat.name)) continue;
      const img = g.images[g.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source].uri.match(/([^/]+)_diff_1k/)[1], G = grupos.get(p.material) || grupos.set(p.material, { img: modelo + '/' + img, folha: !!mat.alphaMode && mat.alphaMode !== 'OPAQUE', P: [], N: [], U: [], I: [] }).get(p.material);
      const P = ler(p.attributes.POSITION), N = ler(p.attributes.NORMAL), U = ler(p.attributes.TEXCOORD_0), I = ler(p.indices), base = G.P.length / 3;
      for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m); G.P.push(v.x, v.y, v.z); v.set(N[i], N[i + 1], N[i + 2]).transformDirection(m); G.N.push(v.x, v.y, v.z); }
      for (const x of U) G.U.push(x); for (const x of I) G.I.push(x + base);
    }
  }
  return [...grupos.values()];
}
function reduzir(G, alvo, solto) {
  let idx = Uint32Array.from(G.I); const pos = Float32Array.from(G.P), nv = pos.length / 3, at = new Float32Array(nv * 5);
  for (let i = 0; i < nv; i++) { at.set([G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2], G.U[i * 2], G.U[i * 2 + 1]], i * 5); }
  if (idx.length / 3 > alvo) [idx] = S.simplifyWithAttributes(idx, pos, 3, at, 5, [.3, .3, .3, .5, .5], null, alvo * 3, .08, solto ? ['Prune'] : []);
  if (idx.length / 3 > alvo * 1.25) [idx] = S.simplify(idx, pos, 3, alvo * 3, .12, ['Prune']);
  if (idx.length / 3 > alvo * 1.5) [idx] = S.simplifySloppy(idx, pos, 3, null, alvo * 3, .5);
  return { ...G, I: idx };
}
/** Folhagem com milhões de triângulos: cada folha ou ramo vira um cartão com a mesma imagem; ficam alguns, maiores. */
function cartoes(G, quantos) {
  const P = G.P, U = G.U, I = G.I, nv = P.length / 3, pai = Uint32Array.from({ length: nv }, (_, i) => i), raiz = (a) => { while (pai[a] !== a) a = pai[a] = pai[pai[a]]; return a; };
  const igual = new Map(); for (let i = 0; i < nv; i++) { const k = `${P[i * 3].toFixed(5)},${P[i * 3 + 1].toFixed(5)},${P[i * 3 + 2].toFixed(5)}`; if (igual.has(k)) pai[raiz(i)] = raiz(igual.get(k)); else igual.set(k, i); }
  for (let t = 0; t < I.length; t += 3) { const a = raiz(I[t]); pai[raiz(I[t + 1])] = a; pai[raiz(I[t + 2])] = a; }
  const ilhas = new Map(); for (let i = 0; i < nv; i++) { const r = raiz(i); if (!ilhas.has(r)) ilhas.set(r, []); ilhas.get(r).push(i); }
  const l = [...ilhas.values()].filter((x) => x.length > 5), saida = { ...G, P: [], N: [], U: [], I: [] };
  let area = 0, areaFica = 0; const cands = [];
  for (const v of l) {
    // ajuste afim: posição = C + A·u + B·v
    let u0 = 0, w0 = 0; const c = [0, 0, 0]; for (const i of v) { u0 += U[i * 2]; w0 += U[i * 2 + 1]; for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k]; } u0 /= v.length; w0 /= v.length; c.forEach((_, k) => c[k] /= v.length);
    let uu = 0, uw = 0, ww = 0; const pu = [0, 0, 0], pw = [0, 0, 0]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const i of v) { const du = U[i * 2] - u0, dw = U[i * 2 + 1] - w0; uu += du * du; uw += du * dw; ww += dw * dw; for (let k = 0; k < 3; k++) { const d = P[i * 3 + k] - c[k]; pu[k] += d * du; pw[k] += d * dw; } a0 = Math.min(a0, du); a1 = Math.max(a1, du); b0 = Math.min(b0, dw); b1 = Math.max(b1, dw); }
    const det = uu * ww - uw * uw; if (det < 1e-14) continue; const A = new Vector3(...pu.map((x, k) => (x * ww - pw[k] * uw) / det)), B = new Vector3(...pu.map((x, k) => (pw[k] * uu - x * uw) / det)), ar = A.length() * (a1 - a0) * B.length() * (b1 - b0);
    if (!(ar > 0) || ar > 4) continue; area += ar; cands.push({ c: new Vector3(...c), A, B, u0, w0, a0, a1, b0, b1, ar });
  }
  const meio = new Vector3(); cands.forEach((x) => meio.add(x.c)); meio.multiplyScalar(1 / cands.length);
  cands.sort(() => acaso() - .5); const fica = cands.slice(0, quantos); fica.forEach((x) => areaFica += x.ar); const k = Math.min(3.2, Math.sqrt(area / areaFica) * .8);
  for (const x of fica) { const b = saida.P.length / 3, n = x.c.clone().sub(meio).setY(x.c.y - meio.y + .6).normalize(); for (const [s, t] of [[x.a0, x.b0], [x.a1, x.b0], [x.a1, x.b1], [x.a0, x.b1]]) { const p = x.c.clone().addScaledVector(x.A, s * k).addScaledVector(x.B, t * k); saida.P.push(p.x, p.y, p.z); saida.N.push(n.x, n.y, n.z); saida.U.push(x.u0 + s, x.w0 + t); } saida.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  console.log('   ', G.img, l.length, 'folhas →', fica.length, 'cartões, escala', k.toFixed(2)); return saida;
}
/** alvo: triângulos no total, ou um por material. */
function peca(nome, modelo, quais, alvo, { noLugar = true, folhas = 0, solto = false, pronta = null } = {}) {
  const gs = pronta || juntar(modelo, quais, noLugar), soma = gs.reduce((s, G) => s + (G.folha && folhas ? 0 : G.I.length), 0) / 3, partes = [], cx = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; let antes = 0;
  gs.forEach((G) => {
    antes += G.I.length / 3; const f = G.folha && folhas ? cartoes(G, folhas) : pronta ? G : reduzir(G, Math.ceil(alvo * G.I.length / 3 / soma ** 1), solto), mapa = new Map(), novo = [];
    for (const x of f.I) { if (!mapa.has(x)) mapa.set(x, mapa.size); novo.push(mapa.get(x)); }
    const vs = [...mapa.keys()], q = (a, n, k) => vs.flatMap((i) => { const o = []; for (let j = 0; j < n; j++) o.push(k(a[i * n + j])); return o; });
    const pm = vs.reduce((m, i) => Math.max(m, Math.abs(f.P[i * 3]), Math.abs(f.P[i * 3 + 1]), Math.abs(f.P[i * 3 + 2])), 1e-6), um = vs.reduce((m, i) => Math.max(m, Math.abs(f.U[i * 2]), Math.abs(f.U[i * 2 + 1])), 1e-6);
    for (const i of vs) for (let k = 0; k < 3; k++) { cx[0][k] = Math.min(cx[0][k], f.P[i * 3 + k]); cx[1][k] = Math.max(cx[1][k], f.P[i * 3 + k]); }
    if (!f.img.startsWith('texturas/')) usadas.add(f.img); partes.push({ img: f.img.split('/')[1], folha: f.folha || undefined, ep: pm, eu: um, p: gravar(Int16Array.from(q(f.P, 3, (x) => Math.round(x / pm * 32767)))), n: gravar(Int8Array.from(q(f.N, 3, (x) => Math.round(x * 127)))), u: gravar(Int16Array.from(q(f.U, 2, (x) => Math.round(x / um * 32767)))), i: gravar(Uint16Array.from(novo)) });
    if (vs.length > 65535) throw new Error('vértices demais');
  });
  pecas[nome] = { cx: cx.map((c) => c.map((x) => +x.toFixed(3))), partes }; console.log(nome.padEnd(16), String(antes).padStart(8), '→', partes.map((p) => p.i[1] / 3).join('+'), ' ', cx.map((c) => c.map((x) => x.toFixed(2)).join(',')).join(' .. '));
}
const so = { noLugar: false };
peca('rocha_a', 'rock_moss_set_01', /rock02$/, 900, so); peca('rocha_b', 'rock_moss_set_01', /rock04$/, 900, so); peca('rocha_c', 'rock_moss_set_01', /rock03$/, 600, so); peca('rocha_d', 'rock_moss_set_01', /rock06$/, 800, so);
peca('pedregulho', 'boulder_01', /./, 1300); peca('tronco', 'dead_tree_trunk_02', /./, 1900); peca('toco', 'tree_stump_01', /./, 1100);
peca('samambaia_a', 'fern_02', /_a$/, 420, so); peca('samambaia_b', 'fern_02', /_b$/, 700, so); peca('samambaia_c', 'fern_02', /_c$/, 650, so);
peca('folhagem_a', 'weed_plant_02', /_a_/, 300, so); peca('folhagem_b', 'weed_plant_02', /_c_/, 220, so);
peca('arvore', 'tree_small_02', /./, 2600, { folhas: 1700, solto: true });

// Pinheiro e tufo de mato: montados com os ramos desenhados na imagem do próprio modelo (os originais têm até 670 mil triângulos)
const RAMOS = [[160, 205, 328, 398, 247], [328, 233, 490, 425, 404], [335, 20, 480, 188, 414], [97, 25, 218, 160, 156]], up = new Vector3(0, 1, 0);   // x0 y0 x1 y1 e o x do talo, em 512
function cartao(G, base, dir, lado, comp, [x0, y0, x1, y1, xt], n) {
  const k = comp / (y1 - y0), b = G.P.length / 3; for (const [x, y] of [[x0, y1], [x1, y1], [x1, y0], [x0, y0]]) { const p = base.clone().addScaledVector(lado, (x - xt) * k).addScaledVector(dir, (y1 - y) * k); G.P.push(p.x, p.y, p.z); G.N.push(n.x, n.y, n.z); G.U.push(x / 512, y / 512); } G.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
function pinheiro(nome, H, R, niveis) {
  const F = { img: 'fir_sapling_medium/fir_sapling_medium_twigs', folha: true, P: [], N: [], U: [], I: [] }, T = { img: 'texturas/bark_brown_02', P: [], N: [], U: [], I: [] };
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI * 2, h = j / 4, r = .13 * H / 5 * (1 - h * .92) * (j ? 1 : 1.5); T.P.push(Math.cos(a) * r, h * H * .96, Math.sin(a) * r); T.N.push(Math.cos(a), 0, Math.sin(a)); T.U.push(i / 9, h * 5); if (i < 9 && j < 4) { const o = j * 10 + i; T.I.push(o, o + 10, o + 1, o + 1, o + 10, o + 11); } }
  for (let j = 0; j < niveis; j++) {
    const h = .1 + .86 * (j / (niveis - 1)), r = R * (1 - h) ** .8 * (.9 + acaso() * .25) + .16, q = Math.max(4, Math.round(10 * (1 - h) + 4));
    for (let i = 0; i < q; i++) for (let d = 0; d < 2; d++) {
      const a = (i + d * .5 + acaso() * .6) / q * Math.PI * 2 + j * 2.4, cai = -.28 + h * .75 + (acaso() - .5) * .3 + d * .16, dir = new Vector3(Math.cos(a) * Math.cos(cai), Math.sin(cai), Math.sin(a) * Math.cos(cai)), lado = new Vector3().crossVectors(dir, up).normalize().applyAxisAngle(dir, (acaso() - .5) * 1.1 + d * .5);
      cartao(F, new Vector3(Math.cos(a) * .03, h * H + d * .05, Math.sin(a) * .03), dir, lado, r * (d ? .72 : 1), RAMOS[Math.floor(acaso() * 3.99)], new Vector3(Math.cos(a), .75, Math.sin(a)).normalize());
    }
  }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; cartao(F, new Vector3(0, H * .86, 0), up, new Vector3(Math.cos(a), 0, Math.sin(a)), H * .15, RAMOS[2], new Vector3(0, 1, 0)); }
  peca(nome, '', /./, 1, { pronta: [T, F] });
}
pinheiro('pinheiro_a', 6, 1.75, 17); pinheiro('pinheiro_b', 4.6, 1.6, 14);
{ const G = { img: 'grass_medium_01/grass_medium_01', folha: true, P: [], N: [], U: [], I: [] };   // tufo de 60 cm
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + acaso(), t = [[105, 384, 245, 460, 175], [128, 456, 250, 502, 190], [298, 448, 400, 510, 349], [300, 388, 400, 438, 350]][i % 4], n = new Vector3(acaso() - .5, 1.6, acaso() - .5).normalize(); cartao(G, new Vector3((acaso() - .5) * .5, -.02, (acaso() - .5) * .5), new Vector3((acaso() - .5) * .5, 1, (acaso() - .5) * .5).normalize(), new Vector3(Math.cos(a), 0, Math.sin(a)), (t[3] - t[1]) / 76 * (.42 + acaso() * .22), t, n); }
  peca('tufo', '', /./, 1, { pronta: [G] });
  const P = { img: G.img, folha: true, P: [], N: [], U: [], I: [] }; for (let i = 0; i < 3; i++) { const a = i * 1.05, t = [[298, 448, 400, 510, 349], [300, 388, 400, 438, 350], [128, 456, 250, 502, 190]][i]; cartao(P, new Vector3((i - 1) * .04, -.01, 0), up, new Vector3(Math.cos(a), 0, Math.sin(a)), .15, t, new Vector3(0, 1, 0)); }
  peca('capim', '', /./, 1, { pronta: [P] }); }
peca('barril', 'wine_barrel_01', /./, 1100); peca('caixote_a', 'wooden_crate_01', /./, 1000); peca('caixote_b', 'wooden_crate_02', /./, 900);
peca('mesa_redonda', 'round_wooden_table_01', /./, 1200); peca('mesa', 'wooden_table_02', /./, 196); peca('banco', 'painted_wooden_bench', /./, 630); peca('banqueta', 'wooden_stool_01', /./, 800);
peca('estante', 'wooden_bookshelf_worn', /./, 1500); peca('armario', 'GothicCabinet_01', /./, 2200); peca('bau', 'treasure_chest', /./, 2200); peca('lanterna', 'wooden_lantern_01', /./, 900);
peca('porta', 'large_castle_door', /./, 2400); peca('grade', 'large_iron_gate', /./, 2200, { solto: true }); peca('estatua', 'gothic_statue', /./, 3600); peca('candelabro', 'brass_candleholders', /_03$/, 1900, so); peca('castical', 'brass_candleholders', /_01$/, 500, so); peca('fogueira', 'stone_fire_pit', /./, 1700);
fs.writeFileSync(SAIDA + 'pecas.bin', Buffer.concat(blocos)); fs.writeFileSync(SAIDA + 'pecas.json', JSON.stringify(pecas)); fs.writeFileSync('imagens-usadas.json', JSON.stringify([...usadas]));
console.log('pecas.bin', (tam / 1e6).toFixed(2), 'MB,', usadas.size, 'imagens');
