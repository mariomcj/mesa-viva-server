// Monta o mapa em 3D a partir do mesmo formato que o servidor do jogo usa: colunas, linhas e a lista "terreno".
// O nome da peça escolhe o modelo ("Barris" vira barril); sem nome conhecido, vale o tipo e o lugar.
import * as THREE from 'three';
import { U, MOLHADO } from './clima.js';

import { BASE, comVersao } from './base.js';
import { LUZ, paredes, tochas } from './masmorra.js';
import { ABERTOS, areiaTex, formasAbertas } from './lugares.js';
import { acharEntradas, fazerPassagem, degrausDoAlto, caminhoDeFora } from './entradas.js';
const PI = Math.PI, aqui = BASE + 'cenario/';
const T = (tipo, nome, x, y, l = 1, a = 1) => ({ tipo, nome, x, y, l, a });

export const MAPAS = {
  floresta: {
    nome: 'Floresta', descricao: 'Trilha estreita na mata, cortada por um riacho raso, com rochas de musgo e um tronco caído', colunas: 10, linhas: 14,
    terreno: [T('agua', 'Riacho raso', 0, 6, 10, 1), T('agua', 'Riacho raso', 6, 7, 4, 1), T('obstaculo', 'Rocha com musgo', 2, 4, 2, 1), T('cobertura', 'Tronco caído', 5, 9, 2, 1), T('dificil', 'Mato alto', 7, 3, 2, 2),
      T('alto', 'Barranco', 0, 1, 3, 2), T('obstaculo', 'Pinheiro alto', 9, 1), T('obstaculo', 'Carvalho antigo', 0, 9), T('obstaculo', 'Pinheiro', 9, 11), T('cobertura', 'Samambaias', 2, 11, 2, 1), T('cobertura', 'Toco de árvore', 5, 3)],
    herois: [[4, 12], [6, 13], [3, 13]], inimigos: [[5, 5], [4, 2], [7, 1]],
  },
  taverna: {
    nome: 'Taverna', descricao: 'Salão de uma taverna de madeira, com lareira acesa, balcão comprido e mesas espalhadas', colunas: 10, linhas: 12,
    terreno: [T('obstaculo', 'Lareira de pedra', 4, 0, 2, 1), T('obstaculo', 'Balcão', 1, 3, 1, 4), T('cobertura', 'Barris', 0, 1, 1, 2), T('cobertura', 'Mesa comprida', 4, 4, 2, 1), T('cobertura', 'Mesa redonda', 8, 5), T('cobertura', 'Mesa redonda', 6, 8),
      T('cobertura', 'Mesa comprida', 2, 8, 2, 1), T('obstaculo', 'Estante de livros', 9, 6, 1, 2), T('dificil', 'Bancos virados', 4, 6, 2, 1), T('cobertura', 'Caixotes', 9, 9, 1, 2), T('alto', 'Palco de madeira', 7, 0, 3, 2), T('obstaculo', 'Pilar de madeira', 3, 6), T('obstaculo', 'Pilar de madeira', 7, 6)],
    herois: [[4, 10], [6, 11], [3, 11]], inimigos: [[5, 5], [3, 2], [7, 2]],
  },
  masmorra: {
    nome: 'Masmorra', descricao: 'Câmara antiga de pedra com colunas, um fosso no meio e a estátua de um rei esquecido', colunas: 10, linhas: 14,
    terreno: [T('alto', 'Estrado de pedra', 3, 0, 4, 2), T('obstaculo', 'Estátua do rei', 4, 0, 2, 1), T('obstaculo', 'Coluna de pedra', 2, 3), T('obstaculo', 'Coluna de pedra', 7, 3), T('obstaculo', 'Coluna de pedra', 2, 10), T('obstaculo', 'Coluna de pedra', 7, 10),
      T('abismo', 'Fosso', 4, 6, 2, 2), T('cobertura', 'Sarcófago', 0, 5, 1, 2), T('obstaculo', 'Parede caída', 8, 6, 2, 1), T('dificil', 'Escombros', 7, 7, 2, 1), T('cobertura', 'Baú', 9, 1), T('cobertura', 'Barris e caixotes', 0, 10, 1, 2), T('obstaculo', 'Braseiro', 0, 2), T('obstaculo', 'Braseiro', 9, 9), T('agua', 'Poça rasa', 5, 9, 2, 1)],
    herois: [[4, 12], [6, 13], [3, 13]], inimigos: [[4, 4], [3, 2], [6, 3]],
  },
};
const PRIORIDADE = { abismo: 6, obstaculo: 5, cobertura: 4, agua: 3, dificil: 2, alto: 1 };
const simples = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** O lugar sai da descrição, como já acontece com a música de combate. */
function lugarDe(m) {
  if (AMBIENTE[m.lugar]) return m.lugar;      // o jogo já diz o lugar (figuras.mjs)
  const t = simples(m.descricao + ' ' + m.terreno.map((p) => p.nome).join(' '));
  if (/taverna|estalagem|salao de madeira|cozinha|casa|armazem/.test(t)) return 'taverna';
  if (/masmorra|cripta|camara|caverna|tumba|templo|castelo|corredor/.test(t)) return 'masmorra';
  return 'floresta';
}
const AMBIENTE = {
  floresta: { macio: true, piso: 'forrest_ground_01', piso2: 'brown_mud_leaves_01', tomPiso: '#8f9c70', parede: 'mossy_rock', ceu: ['#b9d2e6', '#7c8a5c', '#33402a'], envolve: .5, hemi: ['#d6e6f2', '#4d5a35', 1.15], sol: ['#fff0d2', 3, [-6, 11, 5]], agua: '#22413b' },
  taverna: { piso: 'old_wood_floor', tomPiso: '#d9d3c8', parede: 'plastered_stone_wall', ceu: ['#c79a66', '#6b4a2e', '#2b1c12'], envolve: .42, hemi: ['#ffe6c6', '#5b4230', 1.3], sol: ['#ffd9a6', 1.9, [4, 11, 5]], agua: '#3b5560' },
  masmorra: { piso: 'rock_tile_floor', tomPiso: '#a39c92', parede: 'medieval_blocks_03', ceu: ['#7f93a6', '#4c5058', '#1b1c20'], envolve: .42, hemi: ['#b8cbdc', '#4a4038', 1.1], sol: ['#dfe9f5', 1.6, [-5, 11, 4]], agua: '#2f4c50' },
};
AMBIENTE.cidade = { piso: 'rock_tile_floor', tomPiso: '#c2b6a2', parede: 'plastered_stone_wall', ceu: ['#b9d2e6', '#8a8272', '#3f3a32'], envolve: .5, hemi: ['#d6e6f2', '#5a5142', 1.15], sol: ['#fff0d2', 3, [-6, 11, 5]], agua: '#2f4c50' };
Object.assign(AMBIENTE, ABERTOS);
export const TONS = AMBIENTE;

// ── carga ──
let D, BIN; const tex = new Map(), cargas = [], mats = new Map(), pecasGeo = new Map();
export async function carregarCenario() {
  const [j, b] = await Promise.all(['pecas.json', comVersao('cenario/pecas.bin')].map((n) => fetch(aqui + n).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return n.endsWith('json') ? r.json() : r.arrayBuffer(); })));
  D = j; BIN = b;
}
function textura(n, cor = true) {
  if (!tex.has(n) && n.startsWith('areia')) tex.set(n, areiaTex(n !== 'areia'));      // feita aqui, sem arquivo
  if (!tex.has(n)) { let ok; cargas.push(new Promise((r) => { ok = r; })); const t = new THREE.TextureLoader().load(aqui + n + '.webp', ok, undefined, ok); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 6; tex.set(n, t); }
  return tex.get(n);
}
export const cenarioPronto = () => Promise.all(cargas);

// ── materiais ──
// Peça alta na frente de um personagem fica furadinha em volta dele, para nunca esconder quem está no mapa.
export const vista3d = { uFig: { value: Array.from({ length: 8 }, () => new THREE.Vector4(9, 9, 0, 0)) }, uTela: { value: new THREE.Vector2(1, 1) }, uTempo: { value: 0 }, uGrade: { value: new THREE.Vector4() } };
const FURA_INI = 'uniform vec4 uFig[8]; uniform vec2 uTela;\n', FURA = `
  { vec2 q = gl_FragCoord.xy / uTela * 2. - 1.; float fica = 1.; for (int i = 0; i < 8; i++) { vec4 f = uFig[i]; if (f.w > 0. && vViewPosition.z < f.z - .35) { vec2 d = q - f.xy; d.x *= uTela.x / uTela.y; fica = min(fica, smoothstep(.55, 1.15, length(d * vec2(1.25, 1.)) / f.w)); } }
    if (fica < 1. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > fica * .9 + .1) discard; }`;
const RELEVO = new Set(['bark_brown_02', 'rock_moss_set_01', 'boulder_01', 'dead_tree_trunk_02', 'gothic_statue', 'large_castle_door', 'wine_barrel_01', 'treasure_chest', 'stone_fire_pit']);
const PISOS = new Set(['forrest_ground_01', 'brown_mud_leaves_01', 'rock_tile_floor', 'japanese_stone_wall', 'weathered_planks', 'old_wood_floor', 'plastered_stone_wall', 'mossy_rock', 'medieval_blocks_03', 'areia']);
let comLuz = false;   // masmorra: o material lê a luz de cada casa (LUZ)
function material(img, { folha = false, fura = true, cor = '#fff', rug = .88, metal = 0, piso2 = null, grade = false, tinta = false, balanca = 0, brasa = false } = {}) {
  const luz = comLuz, k = [img, folha, fura, cor?.getHexString ? cor.getHexString() + cor.r : cor, rug, metal, piso2, grade, tinta, balanca, luz, brasa].join(); if (mats.has(k)) return mats.get(k);
  const m = new THREE.MeshStandardMaterial({ map: textura(img), color: cor, roughness: rug, metalness: metal, vertexColors: tinta });
  if (RELEVO.has(img) || PISOS.has(img)) { m.normalMap = textura(img + '_r', false); m.normalScale.set(1.1, -1.1); }
  if (folha) { m.alphaTest = /grass|fir/.test(img) ? .16 : .32; m.side = THREE.DoubleSide; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, vista3d, U); if (piso2) s.uniforms.uPiso2 = { value: textura(piso2) };
    let v = s.vertexShader, f = s.fragmentShader;
    if (fura) { f = FURA_INI + f.replace('void main() {', 'void main() {' + FURA); }
    if (folha) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    if (balanca) v = 'uniform float uTempo;\n' + v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = instanceMatrix[3].xyz; float h = max(0., position.y) * ${balanca.toFixed(3)}; transformed.x += sin(uTempo * 1.3 + o.x * 1.7 + o.z + position.x * 1.5) * h; transformed.z += cos(uTempo * 1.1 + o.z * 1.3 + position.z * 1.5) * h; }`);
    if (piso2 || grade) {
      v = 'varying vec3 vChao; varying float vNy;' + (piso2 ? 'attribute float mistura; varying float vMis;' : '') + '\n' + v.replace('#include <begin_vertex>', '#include <begin_vertex>\n vChao = position; vNy = normal.y;' + (piso2 ? 'vMis = mistura;' : ''));
      f = 'varying vec3 vChao; varying float vNy; uniform vec4 uGrade;' + (piso2 ? 'uniform sampler2D uPiso2; varying float vMis;' : '') + '\n' + f.replace('#include <map_fragment>', `
        vec4 cb = texture2D(map, vMapUv); ${piso2 ? 'vec4 cs = texture2D(uPiso2, vMapUv * 1.13 + .37); float dif = dot(cs.rgb - cb.rgb, vec3(.6)); cb = mix(cb, cs, smoothstep(.35, .65, vMis + dif * .5));' : ''}
        diffuseColor *= cb;`).replace('#include <color_fragment>', `#include <color_fragment>
        if (vNy > .5 && abs(vChao.x) < uGrade.x && abs(vChao.z) < uGrade.y) { vec2 g = vChao.xz - uGrade.zw; g = abs(g - floor(g + .5)); vec2 w = fwidth(vChao.xz); vec2 l = 1. - smoothstep(vec2(.012) , vec2(.012) + w, g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .87, .72), max(l.x, l.y) * .09); }`);
    }
    // claridade pintada na peça (cor por canto): faz as vezes de uma luz sem o preço de uma
    if (brasa) { v = 'attribute vec3 brasa; varying vec3 vBrasa;\n' + v.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBrasa = brasa;'); f = 'varying vec3 vBrasa;\n' + f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vBrasa;'); }
    if (grade) f = f.replace('#include <roughnessmap_fragment>', MOLHADO);
    if (luz) {
      Object.assign(s.uniforms, LUZ);
      v = 'varying vec2 vLuz;\n' + v.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 lp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        lp = instanceMatrix * lp;
      #endif
      vLuz = (modelMatrix * lp).xz; }`);
      f = 'varying vec2 vLuz; uniform sampler2D uLuz; uniform vec2 uLuzT;\n' + f.replace('#include <fog_fragment>', '#include <fog_fragment>\n gl_FragColor.rgb *= texture2D(uLuz, vLuz / uLuzT + .5).r;');
    }
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => ['cen', folha, fura, !!piso2, grade, balanca, luz, brasa].join();
  mats.set(k, m); return m;
}
function geoPeca(nome) {
  if (pecasGeo.has(nome)) return pecasGeo.get(nome);
  const l = D[nome].partes.map((p) => {
    const g = new THREE.BufferGeometry(), P = new Int16Array(BIN, ...p.p), U = new Int16Array(BIN, ...p.u);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (x) => x / 32767 * p.ep), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(U, (x) => x / 32767 * p.eu), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(BIN, ...p.n), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(BIN, ...p.i), 1)); return { g, p };
  });
  pecasGeo.set(nome, l); return l;
}
const ruido = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function onda(x, y) { const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j); return (ruido(i, j) * (1 - u) + ruido(i + 1, j) * u) * (1 - v) + (ruido(i, j + 1) * (1 - u) + ruido(i + 1, j + 1) * u) * v; }

// imagens feitas aqui: ondas da água e chama
function relevoAgua() {
  const n = 128, h = new Float32Array(n * n), W = [[1, 2, .9], [3, -1, .6], [-2, 4, .5], [5, 3, .3], [-6, 5, .22], [7, -8, .16]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = W.reduce((s, [a, b, k], i) => s + Math.sin((a * x + b * y) / n * 2 * PI + i * 1.7) * k, 0);
  const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], i = (y * n + x) * 4; d[i] = 128 - dx * 120; d[i + 1] = 128 - dy * 120; d[i + 2] = 235; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let texAgua, texChama;
function chamaTex() {
  if (texChama) return texChama; const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  for (const [r, cor, y] of [[30, 'rgba(255,90,10,.5)', 88], [21, 'rgba(255,160,40,.8)', 96], [12, 'rgba(255,240,190,1)', 104]]) { g.save(); g.translate(32, y); g.beginPath(); g.moveTo(0, -r * 2.9); g.bezierCurveTo(r * .5, -r * 1.4, r, -r * .6, r * .8, r * .1); g.bezierCurveTo(r * .5, r * .75, -r * .5, r * .75, -r * .8, r * .1); g.bezierCurveTo(-r, -r * .6, -r * .5, -r * 1.4, 0, -r * 2.9); g.filter = 'blur(4px)'; g.fillStyle = cor; g.fill(); g.restore(); }
  texChama = new THREE.CanvasTexture(c); texChama.colorSpace = THREE.SRGBColorSpace; return texChama;
}

let texHalo;
function haloTex() {
  if (texHalo) return texHalo; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [p, a] of [[0, .55], [.12, .34], [.3, .14], [.6, .035], [1, 0]]) r.addColorStop(p, `rgba(255,150,64,${a})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); texHalo = new THREE.CanvasTexture(c); texHalo.colorSpace = THREE.SRGBColorSpace; return texHalo;
}

/** Caixa com a imagem no tamanho certo em cada face (uma repetição a cada `rep` casas). */
function caixa(w, h, d, rep, desl = 0, fino = 0) {
  const seg = (t) => (fino ? Math.max(1, Math.ceil(t / fino)) : 1), g = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(n.getY(i)) > .5) u.setXY(i, x / rep + desl, z / rep); else if (Math.abs(n.getX(i)) > .5) u.setXY(i, z / rep + desl, -y / rep); else u.setXY(i, x / rep + desl, -y / rep); }
  return g;
}
const vertical = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); return g; };   // veio da madeira em pé

/** Monta o mapa e devolve as funções que o combate usa. */
export function montarMapa(dados, render) {
  const C = dados.colunas, L = dados.linhas, lugar = lugarDe(dados), A = AMBIENTE[lugar], raiz = new THREE.Group(), B = .55;     // B: beirada em volta das casas
  const ab = dados.aberta || null, verde = lugar === 'floresta' ? 1 : A.verde || 0, ceuAberto = !!ab && lugar !== 'taverna' && lugar !== 'masmorra';      // fora do combate: o lugar onde o grupo está (lugares.js)
  const pl = dados.planta || null; comLuz = !!pl;                        // masmorra: salas e corredores no lugar de um salão só (masmorra.js)
  const grade = new Array(C * L).fill(null), noAlto = new Uint8Array(C * L), dono = new Array(C * L).fill(null);
  for (const t of dados.terreno) for (let y = t.y; y < t.y + t.a; y++) for (let x = t.x; x < t.x + t.l; x++) { if (x < 0 || y < 0 || x >= C || y >= L) continue; const i = y * C + x; if (t.tipo === 'alto') noAlto[i] = 1; if (!grade[i] || PRIORIDADE[t.tipo] > PRIORIDADE[grade[i]]) { grade[i] = t.tipo; dono[i] = t; } }
  if (pl) for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) if (!pl.tem(x, y)) grade[y * C + x] = 'obstaculo';
  const tipo = (x, y) => (x < 0 || y < 0 || x >= C || y >= L ? 'abismo' : grade[y * C + x]);
  const X = (x) => x - (C - 1) / 2, Z = (y) => y - (L - 1) / 2, ALTO = A.macio ? .85 : .54, FUNDO = A.macio ? -.26 : -.2;
  const chao = (x, y) => (pl && x >= 0 && y >= 0 && x < C && y < L ? pl.nivel(x, y) : 0) + (noAlto[y * C + x] && tipo(x, y) !== 'agua' ? ALTO : 0) + (tipo(x, y) === 'agua' ? FUNDO : 0);
  const vidro = new THREE.MeshBasicMaterial({ color: '#ffdf9f', fog: false }), janelas = [], chamas = [], lados = [], soltas = new Map();
  const alto = (x, y) => !!noAlto[y * C + x], entradas = pl || ab ? {} : acharEntradas({ C, L, tipo, noAlto: alto }), aberta = (l) => (l === 0 ? entradas.ini : l === 2 ? entradas.pj : null), vaoDe = (l) => { const e = aberta(l); return e ? X(e.x) + .5 : null; };
  let sem = C * 131 + L * 17 + dados.descricao.length; const ac = (a = 0, b = 1) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };

  // ── colocar peças (as iguais são desenhadas de uma vez só) ──
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler();
  function por(nome, x, z, { e = .9, ey = e, ez = e, r = 0, y = 0, rx = 0, rz = 0, lado = -1, tom = 1 } = {}) {
    const k = nome + '|' + lado; if (!soltas.has(k)) soltas.set(k, []); soltas.get(k).push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q4.setFromEuler(eu.set(rx, r, rz, 'YXZ')).clone(), new THREE.Vector3(e, ey, ez)), tom });
  }
  const pai = (lado) => (lado < 0 ? raiz : lados[lado].g);
  function solido(g, mat, x, y, z, { r = 0, lado = -1, rx = 0, rz = 0 } = {}) { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.rotation.set(rx, r, rz, 'YXZ'); o.castShadow = o.receiveShadow = true; pai(lado).add(o); return o; }
  function fogo(x, y, z, tam = 1, luz = 6, alcance = 6, lado = -1) {
    const g = new THREE.Group(); g.position.set(x, y, z); pai(lado).add(g);
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: chamaTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.center.set(.5, .14); s.position.set((i - 1) * .1 * tam, 0, (i % 2) * .07 * tam); s.scale.set(.42 * tam, .8 * tam, 1); g.add(s); }
    if (ab && luz && chamas.filter((f) => f.l).length > 2) luz = 0;       // muitas luzes pesam no celular
    let l = null; if (luz && !pl) { l = new THREE.PointLight('#ff9242', luz, alcance, 1.7); const q = lado < 0 ? 0 : .3; l.position.set(x - (lado < 0 ? 0 : lados[lado].nx * q), y + .55, z - (lado < 0 ? 0 : lados[lado].nz * q)); raiz.add(l); }   // a luz fica mesmo quando a parede some
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); h.scale.setScalar(3 * tam ** .8); h.position.y = .25 * tam; g.add(h);
    chamas.push({ g, l, luz, tam, h, forca: luz, p: new THREE.Vector3(x, y, z), s: x * 3 + z });
  }
  for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const g = new THREE.Group(); raiz.add(g); lados.push({ g, nx, nz }); }
  // na vista deitada da TV, as paredes das pontas (0 e 2) dão lugar a estas, baixas, para a passagem aparecer
  for (const [l, nz] of [[0, -1], [2, 1]]) { const g = new THREE.Group(); raiz.add(g); lados.push({ g, nx: 0, nz, baixa: true }); if (vaoDe(l) !== null) lados[l].troca = true; }

  // ── chão ──
  const W = C + 2 * B, H = L + 2 * B, chaoMat = material(A.piso, { fura: false, cor: A.tomPiso, piso2: A.piso2, grade: true, tinta: true, rug: lugar === 'masmorra' ? .72 : .9 });
  const mascara = (qual) => (wx, wz) => {      // 0 a 1, suave entre casas; a beirada repete a casa vizinha
    const px = wx + (C - 1) / 2 + (onda(wx * 1.3 + 9, wz * 1.3) - .5) * .5, pz = wz + (L - 1) / 2 + (onda(wx * 1.3, wz * 1.3 + 5) - .5) * .5, i = Math.floor(px), j = Math.floor(pz), u = px - i, v = pz - j, c = (x, y) => (qual(Math.min(C - 1, Math.max(0, x)), Math.min(L - 1, Math.max(0, y))) ? 1 : 0);
    return (c(i, j) * (1 - u) + c(i + 1, j) * u) * (1 - v) + (c(i, j + 1) * (1 - u) + c(i + 1, j + 1) * u) * v;
  };
  let altura = () => 0;
  /** Distância até o caminho batido (só fora do combate). */
  const naTrilha = (x, z) => { let m = 99; const l = ab.trilha; for (let i = 1; i < l.length; i++) { const ax = X(l[i - 1][0]), az = Z(l[i - 1][1]), bx = X(l[i][0]) - ax, bz = Z(l[i][1]) - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))); m = Math.min(m, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return m; };
  if (A.macio) {
    const mA = mascara((x, y) => tipo(x, y) === 'agua'), mH = mascara((x, y) => noAlto[y * C + x]), mB = mascara((x, y) => tipo(x, y) === 'abismo'), mM = mascara((x, y) => ['dificil', 'obstaculo'].includes(tipo(x, y)));
    const dunas = ab ? dados.terreno.filter((t) => t.nome === 'Duna').map((t) => [X(t.x) + (t.l - 1) / 2, Z(t.y) + (t.a - 1) / 2, t.l * .5, t.a * .62, .55 + ruido(t.x, t.y) * .6]) : [];
    const relevo = (x, z) => dunas.reduce((s, [cx, cz, a, b, h]) => { const u = (x - cx) / a, v = (z - cz) / b; return s + h * Math.exp(-(u * u + v * v) * (v > 0 ? 1.5 : 1)); }, ab ? (onda(x * .28 + 11, z * .28) - .5) * .22 : 0);
    altura = (x, z) => relevo(x, z) + ALTO * suave(.25, .7, mH(x, z)) - .36 * suave(.22, .85, mA(x, z)) - 2.4 * suave(.4, .65, mB(x, z)) + (onda(x * 2.2, z * 2.2) - .5) * .07;
    const nx = Math.round(W * 7), nz = Math.round(H * 7), P = [], U = [], K = [], M = [], I = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = -W / 2 + W * i / nx, z = -H / 2 + H * j / nz, a = mA(x, z), y = altura(x, z), molhado = 1 - .5 * suave(.12, .5, a), k = (.86 + onda(x * .6 + 3, z * .6) * .3) * molhado; P.push(x, y, z); U.push(x / 3.2, z / 3.2);
      K.push(k, k, k); const trilho = [entradas.pj, entradas.ini].reduce((m, e) => (e ? Math.max(m, suave(1.15, .5, Math.abs(x - X(e.x) - .5 + (onda(z * .7, 3) - .5) * .8)) * suave(4.2, 1.2, e.s * (e.s * H / 2 - z))) : m), 0);
      const pisado = ab && ab.trilha ? suave(1.25, .45, naTrilha(x, z) + (onda(x * .9, z * .9 + 7) - .5) * .7) : 0;
      M.push(Math.min(1, 1.15 * pisado + 1.1 * trilho + .75 * suave(.42, .68, onda(x * .55, z * .55 + 20)) + .9 * suave(.1, .5, a) + .5 * mM(x, z) + 1.2 * mB(x, z)));
      if (i < nx && j < nz) { const o = j * (nx + 1) + i; I.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('mistura', new THREE.Float32BufferAttribute(M, 1)); g.setIndex(I); g.computeVertexNormals();
    const o = new THREE.Mesh(g, chaoMat); o.receiveShadow = o.castShadow = true; raiz.add(o);
  } else {
    // piso reto: cada casa na sua altura, com laterais de pedra (ou madeira, no palco)
    const P = [], U = [], K = [], Nn = [], I = [], P2 = [], U2 = [], K2 = [], N2 = [], I2 = [], rep = lugar === 'taverna' ? 2.6 : 3;
    const nivel = (x, y) => (x < 0 || y < 0 || x >= C || y >= L ? 0 : tipo(x, y) === 'abismo' ? (pl ? pl.nivel(x, y) : 0) - 3 : chao(x, y));
    const face = (a, uv, k, n, lat) => { const [p, u, c, nn, id] = lat ? [P2, U2, K2, N2, I2] : [P, U, K, Nn, I], b = p.length / 3; a.forEach((v, i) => { p.push(...v); u.push(...uv[i]); c.push(k[i], k[i], k[i]); nn.push(...n); }); id.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const quadro = (x0, z0, x1, z1, y, k) => face([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], [[x0 / rep, z0 / rep], [x0 / rep, z1 / rep], [x1 / rep, z1 / rep], [x1 / rep, z0 / rep]], [k, k, k, k], [0, 1, 0]);
    /** Uma casa de escada: três degraus de h0 a h1 ao longo do eixo. A quina clara deixa ler a escada de cima. */
    const escada = (x, y, h0, h1, eixo) => {
      const n = Math.max(2, Math.round(Math.abs(h1 - h0) / .18)), a = X(x) - .5, b = Z(y) - .5, d = (h1 - h0) / n, sobe = h1 > h0;
      for (let i = 0; i < n; i++) {
        const h = h0 + d * (i + 1), p0 = i / n, p1 = (i + 1) / n, k = 1.35 + ruido(x * 3 + i, y) * .2, bico = Math.min(.06, .2 / n), c0 = sobe ? p0 : p1 - bico, c1 = sobe ? p0 + bico : p1, f0 = sobe ? c1 : p0, f1 = sobe ? p1 : c0;
        const chapa = (u0, u1, l) => (eixo === 'x' ? quadro(a + u0, b, a + u1, b + 1, h, l) : quadro(a, b + u0, a + 1, b + u1, h, l)); chapa(f0, f1, k); chapa(c0, c1, k * 1.9);
        const e = p0, alto = Math.max(h, h - d), baixo = Math.min(h, h - d), cor = [.5, .3, .3, .5], uv = [[0, 0], [0, .1], [.45, .1], [.45, 0]];
        if (eixo === 'x') { const px = a + e; face(sobe ? [[px, alto, b], [px, baixo, b], [px, baixo, b + 1], [px, alto, b + 1]] : [[px, alto, b + 1], [px, baixo, b + 1], [px, baixo, b], [px, alto, b]], uv, cor, [sobe ? -1 : 1, 0, 0], true); }
        else { const pz = b + e; face(sobe ? [[a + 1, alto, pz], [a + 1, baixo, pz], [a, baixo, pz], [a, alto, pz]] : [[a, alto, pz], [a, baixo, pz], [a + 1, baixo, pz], [a + 1, alto, pz]], uv, cor, [0, 0, sobe ? -1 : 1], true); }
      }
    };
    for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) {
      if (pl && !pl.tem(x, y)) continue;
      if (pl && pl.degrau(x, y)) { escada(x, y, ...pl.degrau(x, y)); continue; }
      const h = nivel(x, y), a = X(x) - .5, b = Z(y) - .5, k = tipo(x, y) === 'abismo' ? .02 : (tipo(x, y) === 'agua' ? .55 : 1) * (.9 + ruido(x, y) * .18); quadro(a, b, a + 1, b + 1, h, k);
      for (const [dx, dy, p0, p1] of [[1, 0, [a + 1, b + 1], [a + 1, b]], [-1, 0, [a, b], [a, b + 1]], [0, 1, [a, b + 1], [a + 1, b + 1]], [0, -1, [a + 1, b], [a, b]]]) {
        if (pl && x + dx >= 0 && y + dy >= 0 && x + dx < C && y + dy < L && (!pl.tem(x + dx, y + dy) || pl.degrau(x + dx, y + dy))) continue;      // ali quem faz a face é a parede ou o degrau
        const v = nivel(x + dx, y + dy); if (v >= h) continue; const luz = v < -1 ? .12 : .8, q = (p, yy) => [(p[0] + p[1]) / 2.2, -yy / 2.2];
        face([[p0[0], h, p0[1]], [p0[0], v, p0[1]], [p1[0], v, p1[1]], [p1[0], h, p1[1]]], [q(p0, h), q(p0, v), q(p1, v), q(p1, h)], [.95, luz, luz, .95], [dx, 0, dy], true);
      }
    }
    if (!pl) { quadro(-W / 2, -H / 2, W / 2, -L / 2, 0, .8); quadro(-W / 2, L / 2, W / 2, H / 2, 0, .8); quadro(-W / 2, -L / 2, -C / 2, L / 2, 0, .8); quadro(C / 2, -L / 2, W / 2, L / 2, 0, .8); }
    const fazer = (p, u, c, n, i, mat) => { if (!p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; raiz.add(o); };
    fazer(P, U, K, Nn, I, chaoMat); fazer(P2, U2, K2, N2, I2, material(lugar === 'taverna' ? 'weathered_planks' : A.parede, { fura: false, tinta: true, rug: .9 }));
  }
  // ── água ──
  const casasAgua = new Set(); for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) if (tipo(x, y) === 'agua') for (const [dx, dy] of A.macio ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) { const a = x + dx, b = y + dy; if (A.macio || (a >= 0 && b >= 0 && a < C && b < L)) casasAgua.add(a + ',' + b); }
  let aguaMat = null;
  if (casasAgua.size) {
    texAgua ||= relevoAgua(); aguaMat = new THREE.MeshStandardMaterial({ color: A.agua, roughness: .1, metalness: .15, transparent: true, opacity: .62, normalMap: texAgua, normalScale: new THREE.Vector2(.3, .3), envMapIntensity: 2.2 });
    const P = [], U = [], I = [], lim = (v, m) => Math.max(-m, Math.min(m, v)); for (const k of casasAgua) { const [x, y] = k.split(',').map(Number), a = lim(X(x) - .5, W / 2), b = lim(Z(y) - .5, H / 2), c = lim(X(x) + .5, W / 2), d = lim(Z(y) + .5, H / 2), o = P.length / 3, h = pl ? pl.nivel(x, y) : 0; P.push(a, h, b, a, h, d, c, h, d, c, h, b); U.push(a / 2, b / 2, a / 2, d / 2, c / 2, d / 2, c / 2, b / 2); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); const o = new THREE.Mesh(g, aguaMat); o.position.y = A.macio ? -.12 : -.06; o.receiveShadow = true; raiz.add(o);
  }
  // ── moldura da mesa ──
  const tabua = material('weathered_planks', { fura: false, cor: '#a5744b', rug: .7 });
  if (!pl && !ceuAberto) for (const s of [-1, 1]) { const v = vaoDe(s < 0 ? 0 : 2), m = W / 2 + .3; for (const [a, b] of v === null ? [[-m, m]] : [[-m, v - 1.2], [v + 1.2, m]]) solido(caixa(b - a, .5, .3, 2), tabua, (a + b) / 2, -.2, s * (H / 2 + .15)); solido(vertical(caixa(.3, .5, H, 2)), tabua, s * (W / 2 + .15), -.2, 0); }

  // ── peças do terreno, pelo nome ──
  const pedra = material(A.macio && !ab ? 'mossy_rock' : 'japanese_stone_wall', { rug: .92 }), lavrada = material('medieval_blocks_03', { rug: .9 }), madeira = material('weathered_planks', { rug: .8, cor: '#b98a63' }), viga = material('weathered_planks', { rug: .85, cor: '#7d5a40' });
  const casas = (t) => { const l = []; for (let y = t.y; y < t.y + t.a; y++) for (let x = t.x; x < t.x + t.l; x++) if (x >= 0 && y >= 0 && x < C && y < L && dono[y * C + x] === t) l.push({ x: X(x), z: Z(y), y: chao(x, y), i: x, j: y }); return l; };
  const meio = (t) => ({ x: X(t.x) + (t.l - 1) / 2, z: Z(t.y) + (t.a - 1) / 2, y: chao(t.x, t.y), deitado: t.l >= t.a, comp: Math.max(t.l, t.a), larg: Math.min(t.l, t.a) });
  /** Para que lado a peça olha: de costas para a beirada mais próxima. */
  const frente = (c) => { const s = pl && pl.salaEm(Math.round(c.x + (C - 1) / 2), Math.round(c.z + (L - 1) / 2)); if (s) return [[c.z - Z(s.y), 0], [X(s.x + s.l - 1) - c.x, -PI / 2], [c.x - X(s.x), PI / 2]].sort((a, b) => a[0] - b[0])[0][1]; const d = [[c.z + L / 2, 0], [C / 2 - c.x, -PI / 2], [L / 2 - c.z, PI], [c.x + C / 2, PI / 2]].sort((a, b) => a[0] - b[0]); return d[0][1]; };
  const pedrinhas = (c, n, e = .13) => { for (let i = 0; i < n; i++) por(['rocha_a', 'rocha_c', 'rocha_d'][i % 3], c.x + ac(-.42, .42), c.z + ac(-.42, .42), { e: e * ac(.6, 1.3), r: ac(0, 6), y: c.y + .01, tom: A.macio ? 1 : .7 }); };
  const grama = (c, n, e = 1.5, r = .46) => { if (A.macio && !verde) return; for (let i = 0; i < n; i++) { const x = c.x + ac(-r, r), z = c.z + ac(-r, r); por('capim', x, z, { e: e * ac(.8, 1.5), r: ac(0, 6), y: A.macio ? altura(x, z) - .01 : c.y }); } };
  const coluna = (c, h = 1.75) => { solido(caixa(.84, .2, .84, 2), lavrada, c.x, c.y + .1, c.z); const g = new THREE.CylinderGeometry(.29, .33, h, 18), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1, u.getY(i) * h / 2.1); solido(g, lavrada, c.x, c.y + .2 + h / 2, c.z); solido(caixa(.76, .16, .76, 2), lavrada, c.x, c.y + .28 + h, c.z); };
  const FORMAS = [
    [/pinheir|abeto|cipreste|cedro/, (t) => casas(t).forEach((c, i) => { por(i % 2 ? 'pinheiro_a' : 'pinheiro_b', c.x, c.z, { e: ac(.6, .68), ey: ac(.72, .8), r: ac(0, 6), y: c.y - .05 }); grama(c, 3, 1.1); pedrinhas(c, 1, .16); })],
    [/tronco|tora/, (t) => { const m = meio(t), e = Math.min(1, m.comp * .96 / 4.05); por('tronco', m.x, m.z, { e, ey: Math.max(.72, e), ez: Math.max(.8, e), r: m.deitado ? .08 : PI / 2, y: m.y + .13 }); casas(t).forEach((c) => { grama(c, 2, 1.1); por('samambaia_a', c.x + ac(-.4, .4), c.z + .3, { e: .8, r: ac(0, 6), y: c.y }); }); }],
    [/toco/, (t) => casas(t).forEach((c) => { por('toco', c.x, c.z - .08, { e: .6, ey: .95, r: ac(0, 6), y: c.y + .08 }); grama(c, 3, 1); })],
    [/arvore|carvalho|salgueiro|figueira/, (t) => casas(t).forEach((c) => { por('arvore', c.x + .05, c.z - .05, { e: .68, r: ac(0, 6), y: c.y - .04 }); pedrinhas(c, 2, .15); por('samambaia_b', c.x + .3, c.z + .3, { e: .7, r: ac(0, 6), y: c.y }); })],
    [/samambai|arbusto|moita|folhag/, (t) => casas(t).forEach((c) => { for (const [n, dx, dz, e] of [['samambaia_b', -.18, -.2, 1.15], ['samambaia_c', .22, -.08, 1.1], ['samambaia_a', -.1, .3, 1]]) por(n, c.x + dx, c.z + dz, { e, ey: e * 1.35, r: ac(0, 6), y: c.y }); })],
    [/mato|capim|relva|raiz|vegeta|espinh/, (t) => casas(t).forEach((c) => { for (let i = 0; i < 7; i++) { const x = c.x + ac(-.42, .42), z = c.z + ac(-.42, .42); por('tufo', x, z, { e: ac(.75, 1), ey: ac(.8, 1.25), r: ac(0, 6), y: A.macio ? altura(x, z) - .01 : c.y }); } por('folhagem_a', c.x + ac(-.3, .3), c.z + ac(-.3, .3), { e: 2, r: ac(0, 6), y: c.y + .02 }); })],
    [/barri(l|s)/, (t) => casas(t).forEach((c, i) => { const cx = /caix/.test(simples(t.nome)) && i % 2; if (cx) { caixotes(c); return; } por('barril', c.x - .17, c.z - .2, { e: .62, r: ac(0, 6), y: c.y }); por('barril', c.x + .26, c.z - .1, { e: .6, r: ac(0, 6), y: c.y }); if (i % 2) por('barril', c.x + .04, c.z - .16, { e: .56, r: ac(0, 6), y: c.y + .54 }); })],
    [/caix|engrad|carga|bagag/, (t) => casas(t).forEach((c) => caixotes(c))],
    [/redonda/, (t) => casas(t).forEach((c) => { por('mesa_redonda', c.x, c.z - .1, { e: .62, r: ac(0, 1), y: c.y }); por('castical', c.x + .06, c.z - .14, { e: .75, y: c.y + .61 }); fogo(c.x + .06, c.y + .86, c.z - .14, .13, 0); for (const a of [2.6, 4.4]) por('banqueta', c.x + Math.cos(a) * .47, c.z - .1 + Math.sin(a) * .42, { e: .75, r: a, y: c.y }); })],
    [/mesa/, (t) => { const m = meio(t), r = m.deitado ? 0 : PI / 2, k = m.comp * .82 / 1.14; por('mesa', m.x, m.z - (m.deitado ? .12 : 0), { e: k, ey: .76, ez: .85, r, y: m.y }); por('castical', m.x - .2, m.z - .12, { e: .75, y: m.y + .6 }); fogo(m.x - .2, m.y + .85, m.z - .12, .13, 0); for (let i = 0; i < m.comp; i++) { const p = i - (m.comp - 1) / 2 + .1; por('banqueta', m.x + (m.deitado ? p : -.47), m.z + (m.deitado ? -.52 : p), { e: .75, r: ac(0, 6), y: m.y }); } }],
    [/balcao/, (t) => { const m = meio(t), w = m.deitado ? m.comp : .62, d = m.deitado ? .62 : m.comp; solido(m.deitado ? vertical(caixa(w - .06, .62, d - .1, 1.4)) : vertical(caixa(w - .1, .62, d - .06, 1.4)), viga, m.x, m.y + .31, m.z); solido(m.deitado ? caixa(w + .04, .07, d + .1, 1.4) : vertical(caixa(w + .1, .07, d + .04, 1.4)), madeira, m.x, m.y + .655, m.z); casas(t).forEach((c, i) => { if (i % 2 === 0) { por('castical', c.x + .05, c.z, { e: .75, y: c.y + .69 }); fogo(c.x + .05, c.y + .94, c.z, .13, 0); } else por('barril', c.x, c.z + .1, { e: .3, r: ac(0, 6), y: c.y + .69 }); }); }],
    [/banco|cadeira|virad|quebrad/, (t) => casas(t).forEach((c, i) => { if (i % 2) por('banco', c.x, c.z - .1, { e: .74, r: .5, y: c.y + .2, rx: -PI / 2 }); else { por('banqueta', c.x - .2, c.z - .15, { e: .8, r: 1, rx: PI / 2, y: c.y + .15 }); por('banqueta', c.x + .22, c.z + .2, { e: .8, r: 4, rz: PI / 2, y: c.y + .15 }); } })],
    [/estante|pratelei|livro/, (t) => casas(t).forEach((c) => { const r = frente(c); por('estante', c.x - Math.sin(r) * .22, c.z - Math.cos(r) * .22, { e: .7, ey: .8, ez: .8, r, y: c.y, tom: .42 }); })],
    [/armario|guarda.?roupa/, (t) => casas(t).forEach((c) => por('armario', c.x, c.z, { e: .55, ey: .72, r: frente(c), y: c.y }))],
    [/lareira|forno|forja/, (t) => { const m = meio(t), r = frente(m), w = m.comp, g = new THREE.Group(); g.position.set(m.x, m.y, m.z); g.rotation.y = r; raiz.add(g); const b = (geo, x, y, z) => { const o = new THREE.Mesh(geo, pedra); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
      b(caixa(.42, .95, .86, 1.8), -w / 2 + .24, .475, -.05); b(caixa(.42, .95, .86, 1.8, .4), w / 2 - .24, .475, -.05); b(caixa(w, .26, .96, 1.8), 0, 1.06, -.03); b(caixa(w * .62, .85, .6, 1.8, .2), 0, 1.6, -.18); b(caixa(w - .8, .95, .1, 1.8), 0, .475, -.42); b(caixa(w - .2, .08, 1, 1.8), 0, .04, 0);
      const f = new THREE.Vector3(0, 0, .02).applyAxisAngle(new THREE.Vector3(0, 1, 0), r); for (const [a, s] of [[.5, -.12], [-.4, .1], [1.5, 0]]) por('tronco', m.x + f.x + s, m.z + f.z, { e: .15, ey: .2, ez: .2, r: a, y: m.y + .13 }); fogo(m.x + f.x, m.y + .14, m.z + f.z, .95, 9, 8); chamas.at(-1).l.position.addScaledVector(f, 38); }],
    [/bau|tesouro|arca/, (t) => casas(t).forEach((c) => por('bau', c.x, c.z - .12, { e: .84, r: frente(c) * .5, y: c.y }))],
    [/estatua|idolo|rei|gargula/, (t) => { const m = meio(t), r = frente(m); solido(caixa(m.deitado ? m.comp * .84 : .86, .32, m.deitado ? .86 : m.comp * .84, 2), lavrada, m.x, m.y + .16, m.z); por('estatua', m.x - Math.sin(r) * .02, m.z + Math.cos(r) * .3, { e: .86, ey: 1, r, y: m.y + .32, tom: 2.2 }); }],
    [/pilar de madeira|viga|poste|mastro/, (t) => casas(t).forEach((c) => { solido(vertical(caixa(.26, 1.95, .26, 1.4)), viga, c.x, c.y + .975, c.z); solido(vertical(caixa(.4, .2, .4, 1.4)), viga, c.x, c.y + .1, c.z); for (const s of [-1, 1]) solido(caixa(.09, .5, .09, 1.4), viga, c.x + s * .2, c.y + 1.66, c.z, { rz: -s * .8 }); por('lanterna', c.x + .2, c.z + .16, { e: .7, y: c.y + 1.1 }); fogo(c.x + .2, c.y + 1.16, c.z + .16, .16, 0); })],
    [/coluna|pilar|obelisco|menir|totem/, (t) => casas(t).forEach((c) => coluna(c, lugar === 'floresta' && !ab ? 1.2 : 1.7))],
    [/parede|muro|muralha|ruina/, (t) => casas(t).forEach((c, i, l) => { const cai = /caid|ruina|quebr|desab/.test(simples(t.nome)), h = cai ? [1.35, .8, .5][(i + 0) % 3] : 1.5, dir = t.l >= t.a; solido(caixa(dir ? 1 : .7, h, dir ? .7 : 1, 2, i * .5), pedra, c.x, c.y + h / 2, c.z); if (cai) { solido(caixa(.36, .28, .3, 2), pedra, c.x + ac(-.2, .2), c.y + h + .1, c.z, { r: .5 }); solido(caixa(.34, .26, .3, 2), pedra, c.x + ac(-.3, .3), c.y + .13, c.z + .42, { r: ac(0, 2) }); } })],
    [/porta(?!o)/, (t) => { const m = meio(t); por('porta', m.x, m.z, { e: m.comp * .95 / 2, ey: .62, r: m.deitado ? 0 : PI / 2, y: m.y }); }],
    [/grade|portao|cela|jaula/, (t) => { const m = meio(t); por('grade', m.x, m.z, { e: m.comp / 3, ey: .55, r: m.deitado ? 0 : PI / 2, y: m.y }); }],
    [/candelab|vela/, (t) => casas(t).forEach((c) => { por('candelabro', c.x, c.z, { e: 1.35, y: c.y }); fogo(c.x, c.y + 1.02, c.z, .3, 4, 4.5); })],
    [/fogueira|braseir|tocha|fogo/, (t) => casas(t).forEach((c) => { const chaoFogo = /fogueira/.test(simples(t.nome)); if (!chaoFogo) solido(new THREE.CylinderGeometry(.34, .2, .5, 10), pedra, c.x, c.y + .25, c.z); por('fogueira', c.x, c.z, { e: chaoFogo ? .66 : .52, ey: .7, y: c.y + (chaoFogo ? .1 : .55) }); fogo(c.x, c.y + (chaoFogo ? .08 : .5), c.z, .8, 7, 6.5); })],
    [/escombr|entulh|cascalh|destroc|osso|pedregulh/, (t) => casas(t).forEach((c) => { pedrinhas(c, 7, .19); for (let i = 0; i < 3; i++) solido(caixa(ac(.2, .34), .18, ac(.18, .28), 2, ac()), pedra, c.x + ac(-.35, .35), c.y + .08, c.z + ac(-.35, .35), { r: ac(0, 3), rz: ac(-.25, .25) }); })],
    [/sarcofag|tumulo|altar|caixao/, (t) => { const m = meio(t), w = m.deitado ? m.comp * .86 : .62, d = m.deitado ? .62 : m.comp * .86, x = m.x - (m.deitado ? 0 : .08); solido(caixa(w + .12, .1, d + .12, 2), pedra, x, m.y + .05, m.z); solido(caixa(w, .44, d, 2), lavrada, x, m.y + .32, m.z); solido(caixa(w + .1, .12, d + .1, 2), pedra, x + .04, m.y + .6, m.z, { r: .05 }); }],
    [/roch|pedra|penhasc|bloco|estalag/, (t) => rochas(t)],
  ];
  function caixotes(c) { por('caixote_b', c.x + .02, c.z - .16, { e: .78, ey: .92, r: PI / 2 + .1, y: c.y }); por('caixote_a', c.x - .06, c.z - .18, { e: .84, ey: 1, r: .18, y: c.y + .4 }); }
  function rochas(t) { casas(t).forEach((c, i) => { const alta = t.tipo === 'obstaculo'; if (i % 2) por('rocha_b', c.x - .04, c.z, { e: alta ? .56 : .42, ey: alta ? 1.05 : .55, r: ac(0, 6), y: c.y + .2 }); else por('pedregulho', c.x + .08, c.z, { e: alta ? .74 : .5, ey: alta ? 1.3 : .6, r: PI / 2 + ac(-.2, .2), y: c.y - .02 }); pedrinhas(c, 2, .16); if (lugar === 'floresta') { grama({ ...c, z: c.z + .4 }, 3, 1.1, .3); por('samambaia_a', c.x + .35, c.z + .38, { e: .8, r: ac(0, 6), y: c.y }); } }); }
  const POR_TIPO = { obstaculo: rochas, cobertura: (t) => (verde ? FORMAS[4][1](t) : casas(t).forEach((c) => caixotes(c))), dificil: (t) => (verde ? FORMAS[5][1](t) : FORMAS.find((f) => f[0].test('escombros'))[1](t)) };
  const proprias = ab ? formasAbertas({ solido, por, fogo, caixa, vertical, material, madeira, viga, lavrada, pedra, X, Z, ac, casas, meio, grama, pedrinhas, vidro, raiz, altura, era: ab.era, texto: ab.texto || '', lugar, A, ALTO }) : [];
  for (const t of dados.terreno) { if (['agua', 'abismo', 'alto'].includes(t.tipo)) continue; const n = simples(t.nome); (proprias.find(([r]) => r.test(n))?.[1] || FORMAS.find(([r]) => r.test(n))?.[1] || POR_TIPO[t.tipo])(t); }

  const kit = { C, L, H, X, Z, A, ALTO, lugar, tipo, noAlto: alto, chaoY: chao, altura, material, solido, por, fogo, caixa, vertical, madeira, viga, lavrada, onda, ac, raiz };
  degrausDoAlto(kit); for (const l of ['pj', 'ini']) if (entradas[l]) fazerPassagem(kit, l, entradas[l]);

  // ── em volta: some o lado que fica na frente da câmera ──
  const borda = (lado, p) => { const { nx, nz } = lados[lado]; return nx ? { x: nx * (C / 2 + B * .5), z: p } : { x: p, z: nz * (L / 2 + B * .5) }; };
  if (pl) {
    // masmorra: paredes em volta de cada sala e corredor, batentes nas passagens, portas fechadas e tochas
    const w = paredes(pl, X, Z), a = new THREE.Mesh(w.lados, material('japanese_stone_wall', { rug: .92, tinta: true })), b = new THREE.Mesh(w.topos, material('medieval_blocks_03', { rug: .95, tinta: true })); for (const o of [a, b]) { o.castShadow = o.receiveShadow = true; raiz.add(o); }
    const batente = (x, z, h, y) => { solido(caixa(.3, h, .3, 2), lavrada, x, y + h / 2, z); solido(caixa(.4, .14, .4, 2), lavrada, x, y + h + .04, z); };
    for (const s of pl.salas) for (const [nx, nz] of [[1, 0], [-1, 0], [0, -1]]) {      // na frente a parede é baixa: sem batente
      const n = nx ? s.a : s.l, fora = (i) => (nx ? [nx > 0 ? s.x + s.l : s.x - 1, s.y + i] : [s.x + i, s.y - 1]);
      for (let i = 0; i < n; i++) if (pl.tem(...fora(i))) {
        let f = i; while (f + 1 < n && pl.tem(...fora(f + 1))) f++;
        const [x0, y0] = fora(i), [x1, y1] = fora(f), q = pl.em(x0, y0), alt = 2.05, hs = s.h || 0;
        for (const [px, pz] of nx ? [[X(x0) - nx * .32, Z(y0) - .5], [X(x1) - nx * .32, Z(y1) + .5]] : [[X(x0) - .5, Z(y0) + .32], [X(x1) + .5, Z(y1) + .32]]) batente(px, pz, alt, hs);
        if (nz) solido(caixa(f - i + 1.3, .26, .34, 2), lavrada, (X(x0) + X(x1)) / 2, hs + alt + .2, Z(y0) + .32);
        if (q.fecho) por(q.fecho, (X(x0) + X(x1)) / 2, Z(y0) + .2, { e: q.fecho === 'grade' ? (f - i + 1) / 3 : (f - i + 1) * .95 / 2, ey: q.fecho === 'grade' ? .72 : .7, y: hs });
        i = f;
      }
    }
    for (const q of tochas(pl)) { const x = X(q.x) + q.nx * .42, z = Z(q.y) + q.nz * .42, hs = pl.nivel(q.x, q.y); solido(new THREE.CylinderGeometry(.035, .02, .42, 6), viga, x, hs + 1.16, z); fogo(x - q.nx * .03, hs + 1.32, z - q.nz * .03, .42, 5, 6); }
  } else if (A.macio) {
    if (verde > .5) lados.slice(0, 4).forEach(({ nx }, l) => { const n = nx ? L : C, molhado = (p) => nx && tipo(l === 1 ? C - 1 : 0, Math.round(p + (L - 1) / 2)) === 'agua';
      for (let i = 0; i < n + 1; i++) { const p = -n / 2 + i + ac(-.25, .25), c = { ...borda(l, p), y: 0 }; if (molhado(p) || Math.abs(p) > n / 2 + .3 || (vaoDe(l) !== null && Math.abs(p - vaoDe(l)) < 1.35)) continue; const h = altura(c.x, c.z), q = ac();
        if (q < .28 && l !== 2) por(q < .16 ? 'pinheiro_b' : 'pinheiro_a', c.x, c.z, { e: ac(.36, .46), ey: ac(.42, .52), r: ac(0, 6), y: h - .04, lado: l }); else if (q < .6) por(['samambaia_a', 'samambaia_b', 'samambaia_c'][i % 3], c.x, c.z, { e: ac(.7, .95), r: ac(0, 6), y: h }); else if (q < .8) por(['rocha_a', 'rocha_c', 'rocha_d'][i % 3], c.x, c.z, { e: ac(.18, .28), r: ac(0, 6), y: h }); grama({ ...c }, 3, 1.1, .3); } });
    // miudezas rasteiras, que não atrapalham andar
    for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) { if (tipo(x, y) && tipo(x, y) !== 'alto') continue; const q = ruido(x + 40, y + 7) / (ab ? Math.max(.01, verde) : 1), px = X(x) + ac(-.42, .42), pz = Z(y) + ac(-.42, .42); if (q < .5) grama({ x: px, z: pz, y: 0 }, 2, .85, .12); else if (q < .66) por('folhagem_b', px, pz, { e: 1.7, r: ac(0, 6), y: altura(px, pz) + .01 }); else if (q < .8) por('rocha_c', px, pz, { e: .07, r: ac(0, 6), y: altura(px, pz) }); }
    for (let i = 0; i < 9; i++) { const l = dados.terreno.filter((t) => t.tipo === 'agua'); if (!l.length) break; const t = l[i % l.length], x = X(t.x) + ac(-.4, t.l - .6), z = Z(t.y) + (i % 2 ? -.5 : t.a - .5) + ac(-.1, .1); por(['rocha_a', 'rocha_d'][i % 2], x, z, { e: ac(.1, .2), r: ac(0, 6), y: -.12, tom: .7 }); }
  } else if (!ceuAberto) {
    const casario = lugar === 'taverna' || lugar === 'cidade', alt = casario ? 1.9 : 2, matP = casario ? material(A.parede, { cor: new THREE.Color('#ffdfb0').multiplyScalar(lugar === 'cidade' ? 1.25 : 2.1), rug: .95 }) : material('japanese_stone_wall', { rug: .92 }), E = .24;
    for (const [l, i] of [[0, 4], [2, 5]]) if (vaoDe(l) !== null) {
      const nz = lados[l].nz, z = nz * (L / 2 + B - E / 2), vao = vaoDe(l), h = casario ? .78 : .7, m = C / 2 + B;
      for (const [a, b] of [[-m, vao - 1.05], [vao + 1.05, m]]) { solido(casario ? vertical(caixa(b - a, h, E, 1.4)) : caixa(b - a, h, E, 2.6), casario ? madeira : matP, (a + b) / 2, h / 2, z, { lado: i }); solido(caixa(b - a, .12, E + .12, casario ? 1.4 : 2), casario ? viga : lavrada, (a + b) / 2, h + .03, z, { lado: i }); }
    }
    lados.slice(0, 4).forEach(({ nx, nz }, l) => {
      const n = (nx ? L : C) + 2 * B, d = nx ? C / 2 + B - E / 2 : L / 2 + B - E / 2, x = nx * d, z = nz * d, vao = vaoDe(l), pedacos = vao === null ? [[-n / 2, n / 2]] : [[-n / 2, vao - 1.05], [vao + 1.05, n / 2]];
      for (const [a, b] of pedacos) solido(nx ? caixa(E, alt, b - a, 2.6) : caixa(b - a, alt, E, 2.6), matP, nx ? x : (a + b) / 2, alt / 2, nx ? (a + b) / 2 : z, { lado: l }); if (vao !== null) solido(caixa(2.1, alt - 1.6, E, 2.6), matP, vao, (alt + 1.6) / 2, z, { lado: l });
      if (casario) { solido(nx ? vertical(caixa(E + .1, .16, n, 1.4)) : caixa(n, .16, E + .1, 1.4), viga, x, alt - .04, z, { lado: l }); for (const [a, b] of pedacos) solido(nx ? vertical(caixa(E + .08, .5, b - a, 1.4)) : vertical(caixa(b - a, .5, E + .08, 1.4)), madeira, nx ? x : (a + b) / 2, .25, nx ? (a + b) / 2 : z, { lado: l }); for (let p = -n / 2 + .15; p <= n / 2; p += (n - .3) / Math.round(n / 2.4)) if (vao === null || Math.abs(p - vao) > 1.2) solido(vertical(caixa(.2, alt, .2, 1.4)), viga, nx ? x - nx * .1 : p, alt / 2, nx ? p : z - nz * .1, { lado: l }); }
      else solido(nx ? caixa(E + .1, .14, n, 2) : caixa(n, .14, E + .1, 2), lavrada, x, alt, z, { lado: l });
      // enfeites na parede, longe das peças
      const dentro = E / 2 + .08; for (const f of casario ? [-.36, .3] : [-.34, .34]) { const p = f * n; if (vao !== null && Math.abs(p - vao) < 1.35) continue; const px = nx ? x - nx * dentro : p, pz = nx ? p : z - nz * dentro; if (casario) { por('lanterna', px - nx * .1, pz - nz * .1, { e: .8, y: 1.05, lado: l }); fogo(px - nx * .1, 1.12, pz - nz * .1, .18, l % 2 ? 3 : 0, 4.5, l); } else { solido(new THREE.CylinderGeometry(.035, .02, .42, 6), viga, px - nx * .08, 1.02, pz - nz * .08, { lado: l }); fogo(px - nx * .08, 1.18, pz - nz * .08, .42, l % 2 ? 4 : 0, 5, l); } }
      if (casario && nx) { const xs = [-.08, .12].map((f) => ({ x: x - nx * (E / 2 + .02), y: 1.12, z: f * n, nx })); janelas.push([lados[l], xs]); for (const j of xs) { const v = new THREE.Mesh(new THREE.PlaneGeometry(.62, .7), vidro); v.position.set(j.x, j.y, j.z); v.rotation.y = -nx * PI / 2; lados[l].g.add(v); for (const [w, h, dz, dy] of [[.06, .82, -.33, 0], [.06, .82, .33, 0], [.72, .06, 0, .38], [.76, .08, 0, -.38], [.035, .7, 0, 0], [.62, .035, 0, .05]]) solido(caixa(.09, h, w, 1.4), viga, j.x - nx * .02, j.y + dy, j.z + dz, { lado: l }); } }
    });
  }

  // ── juntar tudo o que é igual ──
  const cor = new THREE.Color();
  for (const [k, l] of soltas) {
    const [nome, lado] = k.split('|'), grande = D[nome].cx[1][1] > .3;
    for (const { g, p } of geoPeca(nome)) {
      const i = new THREE.InstancedMesh(g, material(p.img, { folha: !!p.folha, fura: grande, rug: p.folha ? .75 : /brass|iron/.test(p.img) ? .45 : .86, metal: /brass/.test(p.img) ? .7 : /iron_gate/.test(p.img) ? .3 : 0, balanca: p.folha ? (/tree|fir/.test(p.img) ? .006 : .06) : 0, cor: p.folha ? (/tree/.test(p.img) ? '#cfe0a4' : /fir/.test(p.img) ? '#dcf0b8' : /grass/.test(p.img) ? '#f4ffc0' : '#e6f0c8') : '#ffffff' }), l.length);
      l.forEach((q, n) => { i.setMatrixAt(n, q.m); i.setColorAt(n, cor.setScalar(q.tom)); }); i.castShadow = grande; i.receiveShadow = true; pai(+lado).add(i); i.computeBoundingSphere();
    }
  }
  // peças feitas aqui, do mesmo material: uma malha só
  for (const onde of [raiz, ...lados.map((l) => l.g)]) {
    const g = new Map(); for (const o of onde.children) if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.geometry.index && !o.geometry.attributes.mistura) { if (!g.has(o.material)) g.set(o.material, []); g.get(o.material).push(o); }
    for (const [mat, l] of g) { if (l.length < 2) continue; const P = [], N = [], U = [], Q = [], R = [], I = []; for (const o of l) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix), b = P.length / 3; for (const x of q.attributes.position.array) P.push(x); for (const x of q.attributes.normal.array) N.push(x); for (const x of q.attributes.uv.array) U.push(x); if (q.attributes.color) for (const x of q.attributes.color.array) Q.push(x); if (q.attributes.brasa) for (const x of q.attributes.brasa.array) R.push(x); for (const x of q.index.array) I.push(x + b); onde.remove(o); o.geometry.dispose(); } const u = new THREE.BufferGeometry(); u.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); u.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); u.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (Q.length) u.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); if (R.length) u.setAttribute('brasa', new THREE.Float32BufferAttribute(R, 3)); u.setIndex(I); const o = new THREE.Mesh(u, mat); o.castShadow = o.receiveShadow = true; onde.add(o); }
  }

  comLuz = false;
  // ── céu para os reflexos ──
  const pm = new THREE.PMREMGenerator(render), ceu = new THREE.Scene(), esf = new THREE.SphereGeometry(10, 24, 16), ck = [], [c1, c2, c3] = A.ceu.map((c) => new THREE.Color(c)); for (let i = 0; i < esf.attributes.position.count; i++) { const h = esf.attributes.position.getY(i) / 10; cor.copy(c2).lerp(h > 0 ? c1 : c3, Math.min(1, Math.abs(h) * 1.6)); ck.push(cor.r, cor.g, cor.b); }
  esf.setAttribute('color', new THREE.Float32BufferAttribute(ck, 3)); ceu.add(new THREE.Mesh(esf, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const env = pm.fromScene(ceu, .04).texture;

  const cobre = (x, y) => tipo(x, y) === 'cobertura';
  return {
    raiz, C, L, W, H, A, lugar, env, dados, chamas, janelas, vidro, fogo: 1, halo: .6, tipo, noAlto: alto,
    /** Por onde cada lado chega: { x, y, casas, fora(x) } ou null (parede fechada). */
    entrada: (lado) => { const e = entradas[lado]; return e ? { ...e, fora: (x) => caminhoDeFora(kit, lado, e, x) } : null; },
    planta: pl, aberta: ab, custo: (x, y) => { if (pl && !pl.anda(x, y)) return Infinity; const t = tipo(x, y); return t === 'obstaculo' || t === 'abismo' ? Infinity : t === 'dificil' || t === 'agua' || t === 'cobertura' ? 2 : 1; },
    /** Onde ficam os pés de quem está na casa. Na cobertura, a pessoa fica atrás da peça. */
    pes: (x, y) => { const px = X(x), pz = Z(y) + (cobre(x, y) ? .3 : 0); return new THREE.Vector3(px, x < 0 || y < 0 || x >= C || y >= L ? 0 : A.macio ? altura(px, pz) : chao(x, y), pz); },
    /** Altura do chão em qualquer ponto (para o fogo e o gelo acompanharem o terreno). */
    alturaEm: (px, pz) => (A.macio ? altura(px, pz) : (() => { const x = Math.round(px + (C - 1) / 2), y = Math.round(pz + (L - 1) / 2); return x < 0 || y < 0 || x >= C || y >= L ? 0 : chao(x, y); })()),
    /** Tira da memória o que é só deste mapa (as peças e as imagens ficam para o próximo). */
    soltar() { raiz.removeFromParent(); const pecas = new Set([...pecasGeo.values()].flatMap((l) => l.map((p) => p.g))); raiz.traverse((o) => { if (o.geometry && !pecas.has(o.geometry) && !o.isSprite) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight) o.dispose?.(); if (o.isSprite) o.material.dispose(); }); env.dispose(); vidro.dispose(); aguaMat?.dispose(); this.clima?.ocl.t.dispose(); pm.dispose(); },
    casa: (v) => ({ x: Math.round(v.x + (C - 1) / 2), y: Math.round(v.z + (L - 1) / 2) }),
    chao: (x, y) => (A.macio ? altura(X(x), Z(y)) : chao(x, y)), centro: (x, y) => new THREE.Vector3(X(x), A.macio ? altura(X(x), Z(y)) : chao(x, y), Z(y)),
    atualizar(tempo, az, deCima, parado) {
      if (pl) vista3d.uGrade.value.set(0, 0, 0, 0); else vista3d.uGrade.value.set(C / 2 + .02, L / 2 + .02, C % 2 ? .5 : 0, L % 2 ? .5 : 0);
      if (ab) vista3d.uGrade.value.set(0, 0, 0, 0);
      const deitado = Math.abs(Math.sin(az)) > .7; for (const l of lados) l.g.visible = l.baixa || l.troca ? !!l.baixa === deitado && (deitado || deCima || Math.cos(az) * l.nz < .35) : deCima || Math.sin(az) * l.nx + Math.cos(az) * l.nz < .35;
      if (parado) { for (const f of chamas) { f.h.material.opacity = Math.min(1, this.halo); if (f.l) f.l.intensity = f.luz * this.fogo; } return; } vista3d.uTempo.value = tempo;
      if (aguaMat) { texAgua.offset.set(tempo * .035, tempo * .02); }
      for (const f of chamas) { const k = 1 + Math.sin(tempo * 11 + f.s) * .1 + Math.sin(tempo * 17 + f.s * 2) * .07; f.h.material.opacity = Math.min(1, this.halo * k); f.g.children.forEach((s, i) => { if (i > 2) return; s.scale.y = .8 * f.tam * (k + Math.sin(tempo * 13 + i * 2 + f.s) * .13); s.scale.x = .42 * f.tam * (1 + Math.sin(tempo * 9 + i * 3) * .08); }); if (f.l) f.l.intensity = f.luz * k * this.fogo; }
    },
  };
}
