// Efeitos que nascem e somem: fagulhas, nuvens de fumaça e vapor, ondas, raios e explosões.
import * as THREE from 'three';
import { U } from './clima.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sorteio = (l) => l[Math.floor(Math.random() * l.length)];

/** Nuvem de pontos que o programa move um a um. Um só desenho para todos. */
function monte(max, soma) {
  const g = new THREE.BufferGeometry(), A = (n) => new THREE.BufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage), pos = A(3), cor = A(4), tam = A(1);
  g.setAttribute('position', pos); g.setAttribute('cor', cor); g.setAttribute('tam', tam); g.setDrawRange(0, 0);
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uEscala: U.uEscala },
    vertexShader: 'attribute vec4 cor; attribute float tam; uniform float uEscala; varying vec4 vC; void main() { vec4 o = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * o; gl_PointSize = max(1.5, tam * uEscala / -o.z); vC = cor; }',
    fragmentShader: `varying vec4 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; float k = ${soma ? 'smoothstep(1., .15, r)' : 'exp(-r * r * 3.) - .05'}; if (k <= 0.) discard; gl_FragColor = vec4(vC.rgb, vC.a * k); }` }));
  o.frustumCulled = false; o.renderOrder = soma ? 9 : 8;
  const vivos = [];
  return { o, por(p) { if (vivos.length < max) vivos.push(p); },
    atualizar(dt) {
      let n = 0; for (let i = vivos.length - 1; i >= 0; i--) { const p = vivos[i]; p.vida -= dt; if (p.vida <= 0) { vivos[i] = vivos[vivos.length - 1]; vivos.pop(); } }
      for (const p of vivos) { const f = p.vida / p.total; p.v.y -= p.peso * dt; if (p.freio) p.v.multiplyScalar(Math.exp(-p.freio * dt)); p.p.addScaledVector(p.v, dt); if (p.p.y < p.chao) { p.p.y = p.chao; p.v.multiplyScalar(.5); }
        pos.setXYZ(n, p.p.x, p.p.y, p.p.z); cor.setXYZW(n, p.c.r, p.c.g, p.c.b, p.a * (p.cresce ? Math.sin(PI * Math.min(1, (1 - f) * 1.1 + .05)) : Math.min(1, f * 2))); tam.setX(n, p.tam * (p.cresce ? 1 + (1 - f) * p.cresce : .3 + f * .7)); n++; }
      g.setDrawRange(0, n); o.visible = n > 0; if (n) pos.needsUpdate = cor.needsUpdate = tam.needsUpdate = true;
    } };
}
const cores = new Map(), corDe = (c) => { if (!cores.has(c)) cores.set(c, new THREE.Color(c).convertLinearToSRGB()); return cores.get(c); };

export function criarEfeitos(cena) {
  const luz = monte(520, true), nuvem = monte(160, false), tarefas = new Set(); cena.add(luz.o, nuvem.o);
  /** Anda pelo relógio da cena: f recebe de 0 a 1. */
  const anima = (dur, f = () => {}) => new Promise((ok) => { tarefas.add({ t: 0, dur, f, ok }); });
  function fagulhas(pos, n, lista, { vel = 2, sobe = 1.5, peso = 5, tam = .09, vida = .6, raio = .1, dir = null, chao = -9 } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, r = Math.random(), v = V(Math.cos(a) * vel * r, sobe * (.4 + Math.random()), Math.sin(a) * vel * r); if (dir) v.addScaledVector(dir, .7 + Math.random() * .6); const t = vida * (.6 + Math.random() * .7);
      luz.por({ p: pos.clone().add(V(Math.cos(a) * r * raio, Math.random() * raio, Math.sin(a) * r * raio)), v, c: corDe(sorteio(lista)), a: 1, tam: tam * (.6 + Math.random() * .9), vida: t, total: t, peso, chao }); }
  }
  /** Fumaça, vapor ou geada: bolas macias que crescem e somem. */
  function sopro(pos, n, cor, { a = .3, tam = .7, sobe = .8, vel = .3, vida = 1.6, raio = .3, cresce = 1.4, dir = null, freio = 0 } = {}) {
    for (let i = 0; i < n; i++) { const g = Math.random() * 2 * PI, r = Math.random(), v = V(Math.cos(g) * vel * r, sobe * (.5 + Math.random() * .7), Math.sin(g) * vel * r); if (dir) v.addScaledVector(dir, .75 + Math.random() * .4); const t = vida * (.7 + Math.random() * .6);
      nuvem.por({ p: pos.clone().add(V(Math.cos(g) * r * raio, Math.random() * raio * .5, Math.sin(g) * r * raio)), v, c: corDe(cor), a, tam: tam * (.7 + Math.random() * .6), vida: t, total: t, peso: 0, chao: -9, cresce, freio }); }
  }
  const basico = (cor, op = 1, soma = false) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending });
  const some = (o) => { cena.remove(o); o.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); };
  /** Anel que se abre no chão ou sobe pelo corpo. */
  function anel(pos, cor, { de = .3, ate = 1.2, sobe = 0, dur = .7, grossura = .06 } = {}) {
    const o = new THREE.Mesh(new THREE.TorusGeometry(1, grossura, 6, 40).rotateX(PI / 2), basico(cor, .9, true)); cena.add(o);
    return anima(dur, (f) => { const k = 1 - (1 - f) ** 2, r = de + (ate - de) * k; o.position.copy(pos); o.position.y += .06 + sobe * f; o.scale.set(r, r * .6, r); o.material.opacity = .9 * (1 - f); }).then(() => some(o));
  }
  function esfera(pos, raio, lista, dur = .6) {
    const esf = [[lista[0], 1, .5], [lista[1], .76, .6], [lista[2], .44, .85]].map(([cor, r, op]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), basico(cor, op, true)); m.position.copy(pos); cena.add(m); return { m, r: r * raio, op }; });
    return anima(dur, (f) => { const g = 1 - (1 - f) ** 3; for (const s of esf) { s.m.scale.set(s.r * g + .01, s.r * g * .62 + .01, s.r * g + .01); s.m.material.opacity = s.op * (1 - f); } }).then(() => esf.forEach((s) => some(s.m)));
  }
  /** Raio elétrico: linha quebrada que se refaz algumas vezes. */
  function eletrico(a, b, cor, dur = .4, larg = .05) {
    const g = new THREE.BufferGeometry(), n = 12, p = new Float32Array((n + 1) * 6), ix = []; for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); const grupo = new THREE.Group(), o = new THREE.Mesh(g, basico(cor, .95, true)), o2 = new THREE.Mesh(g, basico('#ffffff', .8, true)); o.frustumCulled = o2.frustumCulled = false; grupo.add(o, o2); cena.add(grupo);
    const L = a.distanceTo(b), lado = V().crossVectors(b.clone().sub(a), V(0, 1, 0)); if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0); lado.normalize(); let vez = -1;
    return anima(dur, (f) => { const v = Math.floor(f * dur / .06); if (v !== vez) { vez = v; for (let i = 0; i <= n; i++) { const k = i / n, d = Math.sin(k * PI) * L * .07, q = a.clone().lerp(b, k).addScaledVector(lado, (Math.random() - .5) * 2 * d); q.y += (Math.random() - .5) * 2 * d; const e = larg * (.6 + Math.random() * .8); p.set([q.x + lado.x * e, q.y + e * .5, q.z + lado.z * e, q.x - lado.x * e, q.y - e * .5, q.z - lado.z * e], i * 6); } g.attributes.position.needsUpdate = true; } o.material.opacity = (1 - f) * .95; o2.material.opacity = (1 - f) * .6; }).then(() => some(grupo));
  }
  /** Coluna que desce do alto. */
  function coluna(pos, raio, cor, dur = .8) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, 7, 28, 1, true), basico(cor, .5, true)), i = new THREE.Mesh(new THREE.CylinderGeometry(raio * .55, raio * .55, 7, 24, 1, true), basico('#ffffff', .35, true)); cena.add(o, i);
    return anima(dur, (f) => { const d = Math.min(1, f / .25), y = pos.y + 3.5 + (1 - d) * 6; for (const x of [o, i]) { x.position.set(pos.x, y, pos.z); x.scale.x = x.scale.z = f > .6 ? 1 - (f - .6) * 1.6 : 1; } o.material.opacity = .5 * Math.min(1, (1 - f) * 2.2); i.material.opacity = .35 * Math.min(1, (1 - f) * 2.2); }).then(() => { some(o); some(i); });
  }
  return { anima, espera: (s) => anima(s), fagulhas, sopro, anel, esfera, eletrico, coluna, some, basico,
    atualizar(dt) { for (const t of [...tarefas]) { t.t += dt; const f = Math.min(1, t.t / t.dur); try { t.f(f); } catch (e) { console.error(e); } if (f >= 1) { tarefas.delete(t); t.ok(); } } luz.atualizar(dt); nuvem.atualizar(dt); },
    /** Troca de luta: termina tudo de uma vez, para ninguém ficar esperando. */
    limpar() { for (const t of [...tarefas]) { tarefas.delete(t); try { t.f(1); } catch {} t.ok(); } } };
}
