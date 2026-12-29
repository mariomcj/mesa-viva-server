// Brilho do equipamento na cor da raridade: uma casca fina de luz por cima de cada peça, que acende na borda e pulsa.
// A roupa inteira usa uma malha só (cada vértice sabe a cor da sua peça); a arma ganha também um halo em volta.
import * as THREE from 'three';

/** Cor e força do brilho. As mesmas raridades (e a mesma ordem de cores) das telas do app; o que é comum não brilha. */
export const RARIDADE = { incomum: ['#35e06c', .62], raro: ['#3f9dff', .8], epico: ['#b04dff', 1], lendario: ['#ffa51f', 1.2] };
const tempo = { value: 0 }, pulso = { value: 1 }, LIGA = { sim: true }, todos = [];
/** O relógio do brilho; parado = sem pulsar (quem pede menos movimento vê a cor fixa). */
export function andarAura(t, parado) { tempo.value = t; pulso.value = parado ? 0 : 1; }
export function ligarAura(sim) { LIGA.sim = !!sim; for (const m of todos) m.visible = LIGA.sim; }
export const auraLigada = () => LIGA.sim;

const FRENTE = `varying vec3 vN, vO, vL;
#ifdef POR_VERTICE
  attribute vec3 brilho; varying vec3 vB;
#endif
uniform float uInfla;
#include <common>
#include <skinning_pars_vertex>
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_SKINNING
    transformed += objectNormal / max(length(objectNormal), 1e-4) * uInfla;
  #else
    transformed += normal / max(length(normal), 1e-4) * uInfla;
  #endif
  vec4 o = modelViewMatrix * vec4(transformed, 1.); vN = transformedNormal / max(length(transformedNormal), 1e-4); vO = -o.xyz; vL = (modelMatrix * vec4(transformed, 1.)).xyz;
  #ifdef POR_VERTICE
    vB = brilho;
  #endif
  gl_Position = projectionMatrix * o;
}`;
const FUNDO = `varying vec3 vN, vO, vL; uniform float uT, uPulso, uForca, uBase; uniform vec3 uCor;
#ifdef POR_VERTICE
  varying vec3 vB;
#endif
void main() {
  float tn = length(vN), de = tn > 1e-4 ? min(1., abs(dot(vN / tn, normalize(vO)))) : 1.;
  #ifdef POR_VERTICE
    vec3 cor = vB;
  #else
    vec3 cor = uCor * uForca;
  #endif
  float bate = 1. + uPulso * .22 * sin(uT * 2.4), faixa = uPulso * .3 * smoothstep(.8, 1., sin(vL.y * 3.6 + vL.x * 1.1 - uT * 1.9));
  #ifdef HALO
    float k = pow(de, 4.) * uBase * bate;
  #else
    float k = (uBase + pow(1. - de, 2.2) * 1.15 + faixa) * bate;
  #endif
  vec3 c = cor * k; gl_FragColor = vec4(c, min(.8, max(c.r, max(c.g, c.b)) * .6));
}`;
const feitos = new Map();
function material(k, { cor = '#fff', forca = 1, base = .16, infla = .006, defs = {} }) {
  if (!feitos.has(k)) {
    const m = new THREE.ShaderMaterial({ vertexShader: FRENTE, fragmentShader: FUNDO, defines: defs, transparent: true, depthWrite: false, side: defs.HALO === undefined ? THREE.DoubleSide : THREE.FrontSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: tempo, uPulso: pulso, uCor: { value: new THREE.Color(cor).convertLinearToSRGB() }, uForca: { value: forca }, uBase: { value: base }, uInfla: { value: infla } } });
    m.visible = LIGA.sim; todos.push(m); feitos.set(k, m);
  }
  return feitos.get(k);
}
const corDe = (r) => { const [cor, f] = RARIDADE[r], c = new THREE.Color(cor).convertLinearToSRGB(); return [c.r * f, c.g * f, c.b * f]; };
const casca = (o, m, ordem) => { o.material = m; o.castShadow = o.receiveShadow = false; o.renderOrder = ordem; o.userData.aura = true; return o; };

/**
 * A roupa: junta num só desenho tudo o que brilha. `malhas`: [SkinnedMesh, tipo]; `ondeFica(ossos, vértice, tipo)` diz a
 * peça de cada vértice; `raridades`: { cabeca, peito, maos, pernas, pes }.
 */
export function auraDaRoupa(malhas, esqueleto, raridades, ondeFica) {
  const cores = {}; for (const k of ['cabeca', 'peito', 'maos', 'pernas', 'pes']) if (RARIDADE[raridades[k]]) cores[k] = corDe(raridades[k]); if (!Object.keys(cores).length) return null;
  const pos = [], nor = [], ji = [], jw = [], bri = [], idx = [];
  for (const [o, tipo] of malhas) {
    const a = o.geometry.attributes, n = a.position.count, i = o.geometry.index, novo = new Int32Array(n).fill(-1), minha = new Array(n);
    for (let v = 0; v < n; v++) { let m = 0; for (let k = 1; k < 4; k++) if (a.skinWeight.getComponent(v, k) > a.skinWeight.getComponent(v, m)) m = k; minha[v] = cores[ondeFica(a.skinIndex.getComponent(v, m), a.position.getY(v), tipo)] || null; }
    const total = i ? i.count : n, q = (k) => (i ? i.getX(k) : k);
    for (let k = 0; k < total; k += 3) { const t = [q(k), q(k + 1), q(k + 2)]; if (!t.some((v) => minha[v])) continue;
      for (const v of t) { if (novo[v] < 0) { novo[v] = pos.length / 3; pos.push(a.position.getX(v), a.position.getY(v), a.position.getZ(v)); nor.push(a.normal.getX(v), a.normal.getY(v), a.normal.getZ(v)); for (let c = 0; c < 4; c++) { ji.push(a.skinIndex.getComponent(v, c)); jw.push(a.skinWeight.getComponent(v, c)); } bri.push(...(minha[v] || [0, 0, 0])); } idx.push(novo[v]); } }
  }
  if (!idx.length) return null; const g = new THREE.BufferGeometry(), F = (x, k) => new THREE.Float32BufferAttribute(x, k);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(ji, 4)); g.setAttribute('skinWeight', F(jw, 4)); g.setAttribute('brilho', F(bri, 3)); g.setIndex(idx);
  const s = casca(new THREE.SkinnedMesh(g, null), material('roupa', { base: .05, infla: .005, defs: { POR_VERTICE: '' } }), 5); s.bind(esqueleto, new THREE.Matrix4()); s.frustumCulled = false; return s;
}
/** Arma, escudo, capa ou elmo simples: a mesma malha de novo, acesa. `halo`: a luz macia em volta. */
export function auraRigida(no, raridade, { halo = true, base = .3, infla = .004 } = {}) {
  if (!RARIDADE[raridade]) return; const [cor, forca] = RARIDADE[raridade], l = []; no.traverse((o) => { if (o.isMesh && !o.userData.aura) l.push(o); });
  for (const o of l) {
    o.add(casca(new THREE.Mesh(o.geometry, null), material(['rigida', raridade, base, infla].join(), { cor, forca, base, infla }), 5)); if (!halo) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()); if (Math.max(t.x, t.y, t.z) < .12) continue;
    esfera ||= new THREE.SphereGeometry(1, 20, 14); const h = casca(new THREE.Mesh(esfera, null), material('halo' + raridade, { cor, forca, base: .42, infla: 0, defs: { HALO: '' } }), 6); h.position.copy(c); h.scale.set(t.x * .34 + .1, t.y * .34 + .1, t.z / 2 + .14); o.add(h);
  }
}
let esfera;
/** A mesma malha sem os olhos, para o brilho não passar por cima deles. */
function semOlhos(g) { const n = g.userData.semOlhos; if (!n) return g; if (!g.userData.luz) { const l = g.userData.luz = new THREE.BufferGeometry(); l.attributes = g.attributes; l.index = g.index; l.setDrawRange(0, n); } return g.userData.luz; }
/** Bicho com esqueleto próprio: a pele dele acesa na borda. */
export function auraDaPele(o, raridade, infla = .004) {
  if (!RARIDADE[raridade]) return null; o.updateWorldMatrix(true, false); infla = +(infla / (o.getWorldScale(new THREE.Vector3()).x || 1)).toPrecision(2);   // cada modelo tem a sua unidade
  const [cor, forca] = RARIDADE[raridade], s = casca(new THREE.SkinnedMesh(semOlhos(o.geometry), null), material(['pele', raridade, infla].join(), { cor, forca: forca * .85, base: .03, infla }), 5);
  s.bind(o.skeleton, o.bindMatrix); s.bindMode = o.bindMode; s.frustumCulled = false; o.parent.add(s); s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); return s;
}
