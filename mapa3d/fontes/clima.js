// Ambiente do mapa: névoa rente ao chão, penumbra, sombra nos cantos, raios de luz, fumaça, poeira, vaga-lumes e chuva.
// É só visual: nada aqui muda regra, alcance ou mira.
import * as THREE from 'three';
import { ABERTOS } from './lugares.js';

const PI = Math.PI;
const BASE = { amb: 1, env: 1, contra: .5, nev: 0, k: 2.4, copa: 0, treva: 0, ao: .55, feixe: 0, poeira: 0, vaga: 0, chuva: 0, fogo: 1, fumaca: .5, heroi: 0, expo: 1.2, vin: .35, halo: .6, molhado: 0, janela: 1 };
const c = (nome, o) => ({ nome, ...BASE, ...o });
export const CLIMAS = {
  floresta: {
    dia: c('Dia', { sol: ['#fff0d2', 3.1, [-6, 11, 5]], nev: .012, cor: '#cfd9cf', copa: .3, feixe: .3, poeira: .6, vin: .25 }),
    nevoa: c('Névoa', { amb: .8, env: .8, hemi: ['#cfdce0', '#4a553c'], sol: ['#ffe2b4', 2.7, [-9, 8, 5]], nev: .085, k: 2.1, cor: '#aebdb9', copa: .4, treva: .35, feixe: .7, poeira: 1, molhado: .35, expo: 1.15 }),
    noite: c('Noite', { amb: .42, env: .3, hemi: ['#7d9cd0', '#26303a'], sol: ['#93b4ee', 1.15, [6, 11, -3]], contra: .5, nev: .06, k: 2.2, cor: '#2b4058', copa: .45, treva: .6, feixe: .35, vaga: 1, heroi: 7, expo: 1.2, vin: .6, molhado: .3 }),
    chuva: c('Chuva', { amb: .85, env: 1, hemi: ['#a9bccb', '#3c4639'], sol: ['#c3d2dd', .9, [-4, 12, 3]], nev: .055, k: 1.4, cor: '#74858b', treva: .4, chuva: 1, molhado: 1, expo: 1.1, vin: .5 }),
    chuvanoite: c('Chuva à noite', { amb: .4, env: .35, hemi: ['#7089ad', '#232b30'], sol: ['#8aa4cc', .75, [6, 12, -3]], contra: .4, nev: .055, k: 1.6, cor: '#26364a', copa: .3, treva: .62, chuva: 1, heroi: 7, molhado: 1, expo: 1.2, vin: .62 }),
  },
  taverna: {
    claro: c('Claro', { sol: ['#ffd9a6', 1.7, [7, 10, 3]], nev: .004, cor: '#d9b98c', feixe: .8, poeira: .8, heroi: 0, vin: .3 }),
    penumbra: c('Penumbra', { amb: .55, env: .55, sol: ['#ffb877', .7, [7, 10, 3]], contra: .25, nev: .012, k: 1.2, cor: '#6b4a2c', treva: .55, ao: .8, feixe: 0, janela: .12, poeira: .5, fogo: 1.7, heroi: 3, halo: 1, expo: 1.25, vin: .6 }),
    fumaca: c('Fumaça', { amb: .6, env: .6, sol: ['#ffc98f', 1, [7, 10, 3]], contra: .3, nev: .05, k: .75, cor: '#8d7254', treva: .35, ao: .7, feixe: 1.2, janela: .8, poeira: 1, fogo: 1.3, fumaca: 1.6, halo: .9, vin: .45 }),
  },
  masmorra: {
    claro: c('Claro', { sol: ['#dfe9f5', 1.6, [-5, 11, 4]], nev: .006, cor: '#8c99a3', feixe: .5, poeira: .5, molhado: .4 }),
    nevoa: c('Névoa', { amb: .6, env: .6, hemi: ['#a9c4c8', '#39403c'], sol: ['#c4dbe4', .9, [-5, 11, 4]], contra: .4, nev: .1, k: 2.6, cor: '#7f9a96', treva: .45, ao: .75, feixe: 1, poeira: .7, fogo: 1.2, heroi: 0, molhado: .8, halo: .9, vin: .5 }),
    escuro: c('Escuridão', { amb: .36, env: .36, hemi: ['#8fb0d0', '#2a2622'], sol: ['#9db8d8', .22, [-5, 11, 4]], contra: .22, nev: .035, k: 2.6, cor: '#26323a', treva: .8, ao: .9, feixe: .55, poeira: .5, fogo: 1.9, heroi: 9, molhado: .8, halo: 1.2, expo: 1.25, vin: .75 }),
  },
};
// na rua, as mesmas horas do dia da mata, sem copas nem vaga-lumes
CLIMAS.cidade = Object.fromEntries(Object.entries(CLIMAS.floresta).map(([k, v]) => [k, { ...v, copa: 0, feixe: 0, vaga: 0, nev: v.nev * .8 }]));
// os lugares de fora do combate seguem a luz da rua, da mata ou da caverna; as janelas só acendem quando escurece
for (const [k, a] of Object.entries(ABERTOS)) CLIMAS[k] = Object.fromEntries(Object.entries(CLIMAS[a.clima === 'aberto' ? 'cidade' : a.clima]).map(([h, v]) => [h, { ...v, sol: h === 'dia' ? [a.sol[0], a.sol[1], a.sol[2]] : v.sol, poeira: a.clima === 'aberto' ? .3 : v.poeira }]));
const familia = (m) => ({ aberto: 'cidade' }[m.A.clima] || m.A.clima || m.lugar);
// efeitos desligados no menu: o mesmo mapa, claro e limpo
for (const k in CLIMAS) { const b = CLIMAS[k].dia || CLIMAS[k].claro; CLIMAS[k].limpo = { ...b, nome: 'Sem efeitos', amb: 1.1, nev: 0, treva: 0, ao: 0, copa: 0, feixe: 0, poeira: 0, vaga: 0, chuva: 0, fumaca: 0, heroi: 0, molhado: 0, vin: 0 }; }
export const CLIMA_INICIAL = { floresta: 'nevoa', taverna: 'penumbra', masmorra: 'escuro' };

// ── ruído que se repete, base da névoa e das sombras das copas ──
function ruidoTex() {
  const n = 128, d = new Uint8Array(n * n * 4), v = (s) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); }, liso = (t) => t * t * (3 - 2 * t);
  const oit = (x, y, f, o) => { const a = x / n * f, b = y / n * f, i = Math.floor(a), j = Math.floor(b), u = liso(a - i), w = liso(b - j), g = (p, q) => v((p % f) + (q % f) * 57 + o * 131 + 1); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = oit(x, y, 4, 1) * .5 + oit(x, y, 8, 2) * .27 + oit(x, y, 16, 3) * .15 + oit(x, y, 32, 4) * .08, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = k * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const vazio = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vazio.needsUpdate = true;
export const U = {
  uRuido: { value: ruidoTex() }, uOcl: { value: vazio }, uNev: { value: new THREE.Vector4(0, 2.4, 0, 0) },       // densidade, altura, tempo, copas
  uNevCor: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector4() },                                      // penumbra, cantos, molhado, força dos feixes
  uMapa: { value: new THREE.Vector4(1, 1, 1, 1) }, uEscala: { value: 500 }, uPiso: { value: 0 },                 // uPiso: altura do andar em que se está (masmorra)
};

// Todo material com "fog" passa por este trecho; assim a névoa também cobre os pés dos personagens.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vNevoa;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vNevoa = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vNevoa; uniform sampler2D uRuido, uOcl; uniform vec4 uNev, uAmb, uMapa; uniform vec3 uNevCor; uniform float uPiso;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  { vec3 p = vNevoa; float alto = p.y - uPiso; vec2 q = p.xz * .1; float t = uNev.z; vec4 oc = texture2D(uOcl, p.xz * uMapa.xy + .5);
    vec3 cor = gl_FragColor.rgb; float claro = dot(cor, vec3(.3, .59, .11));
    float n1 = texture2D(uRuido, q + vec2(t * .010, t * .006)).r, n2 = texture2D(uRuido, q * 2.7 + vec2(-t * .016, t * .009) + p.y * .12).r, n = smoothstep(.26, .8, n1 * .62 + n2 * .38);
    cor *= 1. - uAmb.y * oc.r * exp(-max(alto, 0.) * 3.2) * (1. - smoothstep(.5, .95, claro) * .6);                    // sombra de contato junto às peças
    float copa = smoothstep(.4, .62, texture2D(uRuido, p.xz * .075 + vec2(t * .006, sin(t * .35) * .006)).r); 
    #ifdef FIGURA
      cor *= 1. - uNev.w * copa * .5; cor *= 1. + uAmb.x * 1.1;                                                      // quem luta nunca some no escuro
    #else
      cor *= 1. - uNev.w * copa;
    #endif
   
    vec2 b = abs(p.xz) * uMapa.zw; float longe = smoothstep(.5, 1.2, length(b) * .88 + (n1 - .5) * .35); 
    #ifndef FIGURA
      cor *= 1. - uAmb.x * longe * (1. - smoothstep(.3, .75, claro));
    #endif
    vec3 olho = normalize(cameraPosition - p); float coluna = exp(-max(alto + .08, 0.) * uNev.y) / max(.42, olho.y);
    float f = 1. - exp(-uNev.x * coluna * (.45 + 1.7 * n * n) * (1. + oc.g * 1.6 + longe * 1.1) * 3.);
    gl_FragColor.rgb = mix(cor, uNevCor * (.82 + .3 * n), clamp(f, 0., .74)); }
#endif`;
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U); };
/** Piso molhado: manchas mais escuras e brilhantes. Entra no shader do chão. */
export const MOLHADO = `#include <roughnessmap_fragment>
  { float m = uAmb.z * smoothstep(.42, .66, texture2D(uRuido, vNevoa.xz * .23 + .4).r + uAmb.z * .12); roughnessFactor = mix(roughnessFactor, .16, m); diffuseColor.rgb *= 1. - .42 * m; }`;

/** Mapa de sombra nos cantos (vermelho) e de água (verde), borrado, uma vez por mapa. */
function oclusao(m) {
  const e = 8, mg = 1, w = (m.C + 2 * mg) * e, h = (m.L + 2 * mg) * e, A = new Float32Array(w * h), G = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = Math.floor(x / e) - mg, j = Math.floor(y / e) - mg, fora = i < 0 || j < 0 || i >= m.C || j >= m.L, t = fora ? null : m.tipo(i, j);
    if (fora) A[y * w + x] = m.lugar === 'floresta' ? .35 : 1; else { A[y * w + x] = t === 'obstaculo' ? 1 : t === 'cobertura' ? .62 : t === 'dificil' ? .3 : 0; G[y * w + x] = t === 'agua' || t === 'abismo' ? 1 : 0; }
  }
  const borra = (a, r) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = a.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += o[Math.min(h - 1, Math.max(0, y + dy * k)) * w + Math.min(w - 1, Math.max(0, x + dx * k))]; a[y * w + x] = s / (2 * r + 1); } } };
  borra(A, 3); borra(A, 3); borra(G, 5); borra(G, 5);
  const d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = G[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { t, uv: new THREE.Vector4(1 / (m.C + 2 * mg), 1 / (m.L + 2 * mg), 2 / m.W, 2 / m.H) };
}

// ── partículas que andam sozinhas na placa de vídeo ──
const PONTOS = {
  poeira: { cor: '#ffe9c4', tam: .035, soma: true, mov: `p.x += sin(t * .21 + s * 40.) * .5; p.z += cos(t * .17 + s * 60.) * .5; p.y = mod(p.y + t * .05 * (s + .4), 2.6) + .1; a = .75 * (.35 + .65 * sin(t * .9 + s * 90.) * sin(t * .9 + s * 90.)) * smoothstep(2.7, 1.6, p.y);` },
  vaga: { cor: '#d9ff7d', tam: .17, soma: true, mov: `p.x += sin(t * .5 + s * 40.) * .7 + sin(t * 1.1 + s * 9.) * .2; p.z += cos(t * .43 + s * 70.) * .7; p.y += .3 + sin(t * .7 + s * 30.) * .28; a = pow(max(0., sin(t * 1.1 + s * 80.)), 2.5);` },
  brasa: { cor: '#ffab4d', tam: .045, soma: true, mov: `float v = fract(t * (.28 + s * .2) + s * 7.); p.y += v * 1.7; p.x += sin(v * 7. + s * 50.) * .16 * v + v * .15; p.z += cos(v * 6. + s * 30.) * .16 * v; a = (1. - v) * smoothstep(0., .1, v); tam *= 1. - v * .6;` },
  fumaca: { cor: '#8b8681', tam: .95, soma: false, mov: `float v = fract(t * .11 + s); p.y += .35 + v * 2.1; p.x += sin(v * 3. + s * 20.) * .22 + v * .4; p.z += cos(v * 2.4 + s * 33.) * .2; a = .17 * sin(v * 3.14159) * (1. - v * .4); tam *= .35 + v;` },
};
function pontos(tipo, bases, forca) {
  const P = PONTOS[tipo], g = new THREE.BufferGeometry(), s = new Float32Array(bases.length); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bases.flat(), 3)); g.setAttribute('semente', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: P.soma ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uNev: U.uNev, uEscala: U.uEscala, uForca: forca, uCor: { value: new THREE.Color(P.cor).convertLinearToSRGB() } },
    vertexShader: `attribute float semente; uniform vec4 uNev; uniform float uEscala, uForca; varying float vA; void main() { vec3 p = position; float t = uNev.z, s = semente, a = 1., tam = ${P.tam.toFixed(3)}; ${P.mov} vec4 olho = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * olho; gl_PointSize = max(1.5, tam * uEscala / -olho.z); vA = a * uForca; if (uForca < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform vec3 uCor; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; float k = exp(-r * r * 3.2) - .04; if (k <= 0.) discard; gl_FragColor = vec4(uCor, k * vA); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = P.soma ? 6 : 5; return o;
}
/** Feixe de luz: uma faixa que gira em torno do próprio eixo para ficar de frente para a câmera. */
const feixeMat = (cor, forca) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNev: U.uNev, uRuido: U.uRuido, uForca: forca, uCor: { value: new THREE.Color(cor).convertLinearToSRGB() } },
  vertexShader: `attribute vec3 de, ate; attribute float larg, semente; varying vec2 vQ; varying float vS; void main() { vec3 p = mix(de, ate, position.y), eixo = normalize(ate - de), lado = normalize(cross(eixo, cameraPosition - p)); vQ = vec2(position.x, position.y); vS = semente; p += lado * position.x * larg * (.55 + .45 * position.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: `uniform vec4 uNev; uniform float uForca; uniform vec3 uCor; uniform sampler2D uRuido; varying vec2 vQ; varying float vS; void main() { float b = 1. - vQ.x * vQ.x * 4.; float n = texture2D(uRuido, vec2(vQ.x * .45 + vS + uNev.z * .006, vS * 3.)).r, m = texture2D(uRuido, vec2(vS, vQ.y * .5 - uNev.z * .012)).r; float a = b * b * smoothstep(0., .5, vQ.y) * smoothstep(1., .72, vQ.y) * smoothstep(.25, .7, n) * (.55 + .7 * m) * (.75 + .25 * sin(uNev.z * .4 + vS * 20.)); gl_FragColor = vec4(uCor, a * .42 * uForca); }` });
function feixes(l, cor, forca) {
  const P = [], D = [], T = [], W = [], S = [], I = []; for (const { de, ate, larg } of l) { const b = P.length / 3, s = Math.random(); for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { P.push(x, y, 0); D.push(...de); T.push(...ate); W.push(larg); S.push(s); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['de', D, 3], ['ate', T, 3], ['larg', W, 1], ['semente', S, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(I);
  const o = new THREE.Mesh(g, feixeMat(cor, forca)); o.frustumCulled = false; o.renderOrder = 7; return o;
}
function chuva(m, forca) {
  const g = new THREE.Group(), n = 620, P = [], F = [], alt = 6; for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * m.W * 1.05, z = (Math.random() - .5) * m.H * 1.05, s = Math.random(); P.push(x, 0, z, x, 1, z); F.push(s, s); }
  const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); a.setAttribute('semente', new THREE.Float32BufferAttribute(F, 1));
  const r = new THREE.LineSegments(a, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNev: U.uNev, uForca: forca }, vertexShader: `attribute float semente; uniform vec4 uNev; varying float vA; void main() { float y = ${alt}. - mod(uNev.z * (8.5 + semente * 3.) + semente * 97., ${alt}.); vec3 p = vec3(position.x - y * .1, y + position.y * .42, position.z); vA = 1. - position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, fragmentShader: `uniform float uForca; varying float vA; void main() { gl_FragColor = vec4(.78, .86, .92, (.12 + .3 * vA) * uForca); }` }));
  // respingos no chão e na água
  const Q = [], O = [], S = [], I = [], q = 190; for (let i = 0; i < q; i++) { const p = m.centro(Math.floor(Math.random() * m.C), Math.floor(Math.random() * m.L)), x = p.x + Math.random() - .5, z = p.z + Math.random() - .5, c2 = m.casa({ x, z }), y = m.tipo(c2.x, c2.y) === 'agua' ? -.1 : m.chao(c2.x, c2.y) + .05, s = Math.random(), b = Q.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Q.push(u, 0, v); O.push(x, y, z); S.push(s); } I.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); e.setAttribute('onde', new THREE.Float32BufferAttribute(O, 3)); e.setAttribute('semente', new THREE.Float32BufferAttribute(S, 1)); e.setIndex(I);
  const w = new THREE.Mesh(e, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNev: U.uNev, uForca: forca }, vertexShader: `attribute vec3 onde; attribute float semente; uniform vec4 uNev; varying vec2 vQ; varying float vV; void main() { vV = fract(uNev.z * (1.1 + semente) + semente * 13.); vQ = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(onde + position * .15, 1.); }`, fragmentShader: `uniform float uForca; varying vec2 vQ; varying float vV; void main() { float r = length(vQ), k = smoothstep(.16, 0., abs(r - vV * .85)); gl_FragColor = vec4(.85, .92, .96, k * (1. - vV) * .55 * uForca); }` }));
  r.frustumCulled = w.frustumCulled = false; r.renderOrder = 8; w.renderOrder = 4; g.add(r, w); return g;
}

/** Névoa que transborda a mesa, em volta da moldura. */
function saia(m) {
  const g = new THREE.PlaneGeometry(m.W + 7, m.H + 7).rotateX(-PI / 2), o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNev: U.uNev, uRuido: U.uRuido, uNevCor: U.uNevCor, uMeia: { value: new THREE.Vector2(m.W / 2, m.H / 2) } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec4 uNev; uniform sampler2D uRuido; uniform vec3 uNevCor; uniform vec2 uMeia; void main() { vec2 d = max(abs(vP.xz) - uMeia, 0.); float r = length(d) / 3.4, n = texture2D(uRuido, vP.xz * .07 + uNev.z * vec2(.008, .005)).r * .6 + texture2D(uRuido, vP.xz * .19 - uNev.z * vec2(.01, .004)).r * .4; gl_FragColor = vec4(uNevCor, smoothstep(1., 0., r) * smoothstep(.28, .75, n) * min(1., uNev.x * 7.) * .75); }` }));
  o.position.y = -.44; o.renderOrder = -1; return o;
}

const NUM = Object.keys(BASE);
/** Liga o ambiente a um mapa. `luzes`: { ambiente, sol, contra, grupo }. */
// `mao`: tela pequena, na mão e com o brilho baixo — as cenas escuras clareiam para dar para ler o terreno (de dia nada muda)
export function criarClima({ cena, render, luzes, aoVinheta, mao = false }) {
  let mapa = null, alvo = null, atual = null, corNev = new THREE.Color(), raioEm = 9, clarao = 0, leve = false; const forcas = { feixe: { value: 0 }, poeira: { value: 0 }, vaga: { value: 0 }, brasa: { value: 0 }, fumaca: { value: 0 }, chuva: { value: 0 } };
  cena.fog = new THREE.Fog('#000', 1, 100);
  const vec = (cfg) => ({ n: Object.fromEntries(NUM.map((k) => [k, cfg[k]])), sol: new THREE.Color(cfg.sol[0]), solI: cfg.sol[1], solP: new THREE.Vector3(...cfg.sol[2]), h0: new THREE.Color((cfg.hemi || mapa.A.hemi)[0]), h1: new THREE.Color((cfg.hemi || mapa.A.hemi)[1]), cor: new THREE.Color(cfg.cor) });
  function preparar(m) {
    if (m.clima) return; const fam = familia(m); const o = oclusao(m), g = new THREE.Group(), acaso = (a) => (Math.random() - .5) * a; m.raiz.add(g); m.clima = { ocl: o, g };
    const solta = (n, y0, y1) => Array.from({ length: n }, () => [acaso(m.W), y0 + Math.random() * (y1 - y0), acaso(m.H)]);
    if (m.planta) m.clima.ocl.uv.z = m.clima.ocl.uv.w = 0;      // masmorra: o escuro vem da luz de cada casa, não da distância ao meio
    else g.add(pontos('poeira', solta(150, .1, 2.6), forcas.poeira), saia(m));
    const fogos = m.chamas.filter((f) => f.tam > .3); if (fogos.length) { g.add(pontos('brasa', fogos.flatMap((f) => Array.from({ length: Math.round(16 * f.tam) + 2 }, () => [f.p.x + acaso(.2 * f.tam), f.p.y + .1, f.p.z + acaso(.2 * f.tam)])), forcas.brasa)); if (!m.planta) g.add(pontos('fumaca', fogos.flatMap((f) => Array.from({ length: Math.round(7 * f.tam) + 1 }, () => [f.p.x, f.p.y + .25 * f.tam, f.p.z])), forcas.fumaca)); }
    if (fam === 'floresta') {
      g.add(pontos('vaga', solta(46, .1, .7), forcas.vaga), chuva(m, forcas.chuva)); const l = [], d = new THREE.Vector3(-9, 8, 5).normalize();
      for (let i = 0; i < 9; i++) { const x = -m.W * .42 + m.W * .84 * ((i * .618) % 1), z = -m.H * .44 + m.H * .88 * (i + .5) / 9; l.push({ de: [x + d.x * 6.2, d.y * 6.2, z + d.z * 6.2], ate: [x, -.2, z], larg: .8 + (i % 3) * .45 }); }
      g.add(feixes(l, '#ffe7ba', forcas.feixe));
    } else if (m.planta) { /* sem raio de luz: nada entra de cima */ } else if (fam === 'cidade') g.add(chuva(m, forcas.chuva));
    else if (fam === 'masmorra') {
      const f = m.dados.terreno.find((t) => t.tipo === 'abismo') || m.dados.terreno[0] || { x: m.C >> 1, y: m.L >> 1, l: 1, a: 1 }, p = m.centro(f.x, f.y).add(new THREE.Vector3((f.l - 1) / 2, 0, (f.a - 1) / 2)); p.y = -1.2;
      g.add(feixes([0, 1, 2].map((i) => ({ de: [p.x - 1.3 + i * .16, 5.6, p.z - .7], ate: [p.x + (i - 1) * .4, p.y, p.z + (i - 1) * .25], larg: 1.9 - i * .4 })), '#b4d3ee', forcas.feixe));
    } else for (const [l, xs] of m.janelas) l.g.add(feixes(xs.flatMap(({ x, y, z, nx }) => [0, 1].map((i) => ({ de: [x, y + .15, z + (i - .5) * .22], ate: [x - nx * 3.4, -.05, z + (i - .5) * .5 - .5], larg: .62 }))), '#ffdca6', forcas.feixe));
    // uma tocha de cada lugar fechado projeta a sombra de quem passa
    if (fam !== 'floresta' && fam !== 'cidade' && !leve) { const f = m.chamas.filter((x) => x.l).sort((a, b) => b.luz - a.luz)[0]; if (f) { f.l.castShadow = true; f.l.shadow.mapSize.set(512, 512); f.l.shadow.camera.near = .15; f.l.shadow.bias = -.012; f.l.shadow.normalBias = .05; f.l.shadow.radius = 3; f.l.shadow.autoUpdate = false; m.clima.tocha = f.l; } }
  }
  let quadros = 0;
  return {
    /** Troca o ambiente; de um mapa para outro muda na hora, no mesmo mapa a luz passa aos poucos. */
    usar(m, id) { const novo = m !== mapa; mapa = m; preparar(m); alvo = vec(CLIMAS[m.lugar][id]); if (novo || !atual) atual = vec(CLIMAS[m.lugar][id]); U.uOcl.value = m.clima.ocl.t; U.uMapa.value.copy(m.clima.ocl.uv); raioEm = 5; clarao = 0; },
    /** Aparelho lento: sem sombra de tocha e com menos partículas. */
    aliviar() { leve = true; for (const m of [mapa]) if (m?.clima.tocha) { m.clima.tocha.castShadow = false; m.clima.tocha = null; } },
    atualizar(dt, tempo, parado, heroi, altTela) {
      if (!alvo) return; const f = 1 - Math.exp(-dt * 3.2), a = atual, b = alvo; for (const k of NUM) a.n[k] += (b.n[k] - a.n[k]) * f; for (const k of ['sol', 'h0', 'h1', 'cor']) a[k].lerp(b[k], f); a.solI += (b.solI - a.solI) * f; a.solP.lerp(b.solP, f);
      const n = a.n, H = mapa.A.hemi[2], { ambiente, sol, contra, grupo } = luzes;
      // relâmpago raro e suave, nunca com movimento reduzido
      if (n.chuva > .5 && !parado) { raioEm -= dt; if (raioEm < 0) { raioEm = 9 + Math.random() * 9; clarao = 1; } } clarao = Math.max(0, clarao - dt * 1.6);
      ambiente.color.copy(a.h0); ambiente.groundColor.copy(a.h1); ambiente.intensity = H * n.amb + clarao * .9; cena.environmentIntensity = mapa.A.envolve * n.env; sol.color.copy(a.sol); sol.intensity = a.solI + clarao * 1.3; sol.position.copy(a.solP); contra.intensity = n.contra; render.toneMappingExposure = n.expo * (mao ? 1 + n.treva * 1.3 : 1);
      grupo.intensity = n.heroi * (parado ? 1 : 1 + Math.sin(tempo * 9) * .05 + Math.sin(tempo * 14.3) * .04); if (heroi) grupo.position.set(heroi.x + .35, heroi.y + 1.5, heroi.z + .35);
      U.uNev.value.set(n.nev, n.k, parado ? 40 : tempo, n.copa); U.uAmb.value.set(mao ? n.treva * .7 : n.treva, n.ao, n.molhado, n.feixe); corNev.copy(a.cor).convertLinearToSRGB(); U.uNevCor.value.set(corNev.r, corNev.g, corNev.b).multiplyScalar(1 + clarao * .25); U.uEscala.value = altTela;
      forcas.feixe.value = n.feixe; forcas.poeira.value = leve ? n.poeira * .6 : n.poeira; forcas.vaga.value = n.vaga; forcas.brasa.value = parado ? 0 : n.fogo; forcas.fumaca.value = n.fumaca; forcas.chuva.value = parado ? 0 : n.chuva;
      for (const o of mapa.clima.g.children) if (o.isGroup) o.visible = forcas.chuva.value > .02;
      mapa.fogo = n.fogo; mapa.halo = n.halo; if (mapa.vidro) mapa.vidro.color.set('#ffdf9f').multiplyScalar(n.janela * 1.4 + .03);
      if (mapa.clima.tocha && quadros++ % 3 === 0) mapa.clima.tocha.shadow.needsUpdate = true;
      aoVinheta(n.vin);
    },
  };
}
