// O chão que ficou perigoso: casas em chamas e casas congeladas.
// O fogo aparece enquanto a regra vale; na última rodada fica baixo e tremido, e depois sobra só a mancha queimada.
// A linha na beirada mostra o limite exato e continua com os efeitos desligados, porque ali a regra vale.
import * as THREE from 'three';
import { U } from './clima.js';

const PI = Math.PI, NUNCA = 1e6, N = 4;      // N: cada casa vira N x N quadradinhos, para acompanhar o relevo
const chave = (x, y) => x + ',' + y;
const FORCA = `float forca(vec3 v) { return smoothstep(v.x, v.x + .55, uT) * (1. - smoothstep(v.y, v.y + 1.1, uT)); }
 float fraco(vec3 v) { return smoothstep(v.z, v.z + .8, uT); }`;

export function criarChao({ cena, luzes, fx }) {
  const uT = { value: 0 }, uA = { value: 0 }, uLiso = { value: 0 }, raiz = new THREE.Group(); cena.add(raiz);
  let mapa = null, casas = new Map(), manchas = new Map(), efeitos = true, leve = false, partes = [], cristais = null, assina = '';
  const comum = { uT, uA, uLiso, uRuido: U.uRuido, uEscala: U.uEscala };

  // ── desenho ──
  const queimado = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: comum,
    vertexShader: `attribute vec3 vida; attribute vec2 casa; attribute vec4 viz; uniform float uT; varying vec3 vP; varying vec2 vC; varying vec4 vV; varying float vF, vM; ${FORCA} void main() { vP = position; vC = casa; vV = viz; vF = forca(vida) * (1. - .5 * fraco(vida)); vM = smoothstep(vida.x, vida.x + .8, uT); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D uRuido; uniform float uA, uLiso; varying vec3 vP; varying vec2 vC; varying vec4 vV; varying float vF, vM;
      void main() { float n = texture2D(uRuido, vP.xz * .31).r, m = texture2D(uRuido, vP.xz * .93 + .3).r;
        vec4 d = vec4(vC.x, 1. - vC.x, vC.y, 1. - vC.y) + vV * 9.; float beira = min(min(d.x, d.y), min(d.z, d.w));          // distância até o limite da área
        float dentro = smoothstep(.0, .3, beira + (m - .5) * .22), mancha = dentro * vM * (.52 + .4 * n);
        float veia = smoothstep(.09, .0, abs(n * .6 + m * .4 - .5)) , pulsa = .6 + .4 * sin(uA * 2.3 + n * 22.);
        vec3 brasa = mix(vec3(.75, .13, .02), vec3(1., .55, .14), veia) * vF * (veia * pulsa * 1.1 + .22 * dentro);
        vec4 rico = vec4(mix(vec3(.035, .026, .022), brasa, clamp(vF * (veia * pulsa + .25), 0., .92)), mancha + vF * veia * .35);
        vec4 liso = vec4(1., .42, .1, .34 * vF);
        gl_FragColor = mix(rico, liso, uLiso); if (gl_FragColor.a < .01) discard; }` });
  const gelo = new THREE.MeshStandardMaterial({ color: '#d4ecfb', roughness: .14, metalness: .08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, envMapIntensity: 1.7, emissive: '#2c5d80', emissiveIntensity: .22 });
  gelo.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, comum);
    s.vertexShader = `attribute vec3 vida; attribute vec2 casa; attribute vec4 viz; uniform float uT; varying vec3 vP; varying vec2 vC; varying vec4 vV; varying float vF; ${FORCA}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vC = casa; vV = viz; vF = forca(vida) * (1. - .3 * fraco(vida));');
    s.fragmentShader = 'varying vec3 vP; varying vec2 vC; varying vec4 vV; varying float vF; uniform float uLiso;\n' + (s.fragmentShader.includes('uniform sampler2D uRuido') ? '' : '#ifndef USE_FOG\nuniform sampler2D uRuido;\n#endif\n') + s.fragmentShader.replace('#include <map_fragment>', `
      { float n = texture2D(uRuido, vP.xz * .23 + .1).r, m = texture2D(uRuido, vP.xz * .71 + .6).r, q = texture2D(uRuido, vP.xz * .47 + .33).r;
        vec4 d = vec4(vC.x, 1. - vC.x, vC.y, 1. - vC.y) + vV * 9.; float beira = min(min(d.x, d.y), min(d.z, d.w));
        float trinca = smoothstep(.022, .0, abs(n - m * .5 - .25)) + smoothstep(.016, .0, abs(q - .5)) * .7, neve = smoothstep(.5, .75, m) * .55 + smoothstep(.34, .02, beira) * .6;
        diffuseColor.rgb = mix(vec3(.42, .68, .84), vec3(.94, .98, 1.), clamp(trinca + neve, 0., 1.));
        diffuseColor.a = vF * mix(clamp(.6 + neve * .4 + trinca * .3, 0., .95) * smoothstep(.0, .1, beira + (m - .4) * .08), .5, uLiso); }`);
  };
  gelo.customProgramCacheKey = () => 'gelo';
  const linha = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide, uniforms: comum,
    vertexShader: `attribute vec3 vida; attribute float tipo; uniform float uT; varying float vF, vG, vFr; ${FORCA} void main() { vF = forca(vida); vFr = fraco(vida); vG = tipo; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uA; varying float vF, vG, vFr; void main() { vec3 c = mix(vec3(1., .56, .16), vec3(.62, .88, 1.), vG); float pisca = 1. - vFr * (.35 + .35 * sin(uA * 5.)); gl_FragColor = vec4(c, .92 * vF * pisca); }` });
  const chama = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: comum,
    vertexShader: `attribute vec3 vida, onde; attribute vec2 jeito; uniform float uT, uA; varying vec2 vQ; varying float vS, vF; ${FORCA}
      void main() { float w = fraco(vida), pisca = 1. - w * (.42 + .3 * sin(uA * 7. + jeito.x * 40.) * sin(uA * 3.1 + jeito.x * 9.)); vF = forca(vida); vS = jeito.x; vQ = position.xy;
        vec3 lado = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); float alt = jeito.y * vF * pisca * (.82 + .3 * sin(uA * 6. + jeito.x * 60.)), larg = jeito.y * .95 * (.6 + .4 * vF);
        vec3 cima = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1] + .9, viewMatrix[2][1])); vec3 p = onde + lado * position.x * larg + cima * position.y * alt;   // meio em pé, meio virada para a câmera
         p.x += sin(uA * 2.2 + jeito.x * 30.) * .07 * position.y * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (vF < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform sampler2D uRuido; uniform float uA; varying vec2 vQ; varying float vS, vF;
      void main() { float y = vQ.y, x = vQ.x * 2.; float n = texture2D(uRuido, vec2(vQ.x * .32 + vS * 7., y * .3 - uA * .55 - vS)).r, m = texture2D(uRuido, vec2(vQ.x * .7 - vS * 3., y * .62 - uA * .95)).r;
        float corpo = 1. - abs(x + (n - .5) * 1.5 * y) / (.86 * (1. - y * .6) + .02), k = corpo * 1.15 - y * .95 + (n * .55 + m * .45 - .5) * 2.4; k *= smoothstep(0., .28, y) * smoothstep(1., .7, y) * smoothstep(1., .7, abs(x));
        float a = smoothstep(.02, .6, k); if (a < .01) discard; vec3 c = mix(vec3(.72, .09, .01), vec3(1., .4, .05), smoothstep(.08, .5, k)); c = mix(c, vec3(1., .72, .24), smoothstep(.5, 1.05, k)); c = mix(c, vec3(1., .93, .68), smoothstep(1.05, 1.6, k));
        gl_FragColor = vec4(c * a * .95, a * .3) * vF; }` });
  /** Brasas, fumaça do fogo e vapor do gelo: andam sozinhos na placa de vídeo. */
  const solto = (cor, soma, mov) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...comum, uCor: { value: new THREE.Color(cor).convertLinearToSRGB() } },
    vertexShader: `attribute vec3 vida; attribute float semente; uniform float uT, uA, uEscala; varying float vA; ${FORCA} void main() { vec3 p = position; float t = uA, s = semente, a = 1., tam = .05, w = fraco(vida); ${mov} vec4 o = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * o; vA = a * forca(vida) * (1. - .45 * w); gl_PointSize = max(1.5, tam * uEscala / -o.z); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'uniform vec3 uCor; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; float k = exp(-r * r * 3.2) - .04; if (k <= 0.) discard; gl_FragColor = vec4(uCor, k * vA); }' });
  const brasas = solto('#ffb255', true, 'float v = fract(t * (.3 + s * .25) + s * 7.); p.y += .1 + v * 1.5; p.x += sin(v * 7. + s * 50.) * .2 * v; p.z += cos(v * 6. + s * 30.) * .2 * v; a = (1. - v) * smoothstep(0., .1, v); tam = .055 * (1. - v * .6);'),
    fumo = solto('#4a4542', false, 'float v = fract(t * .16 + s); p.y += .4 + v * 1.8; p.x += sin(v * 3. + s * 20.) * .25 + v * .35; p.z += cos(v * 2.4 + s * 33.) * .2; a = .2 * sin(v * 3.14159); tam = .45 + v * .7;'),
    vapor = solto('#e4f4ff', false, 'float v = fract(t * .1 + s); p.y += .06 + v * .32; p.x += sin(t * .3 + s * 30.) * .35; p.z += cos(t * .26 + s * 47.) * .35; a = .16 * sin(v * 3.14159); tam = .7 + v * .6;');
  const cristalMat = new THREE.MeshStandardMaterial({ color: '#cfeeff', roughness: .12, metalness: .1, flatShading: true, emissive: '#3f8fc0', emissiveIntensity: .35, envMapIntensity: 1.8 }), cristalGeo = new THREE.ConeGeometry(.055, .34, 5).translate(0, .15, 0);

  // ── montar tudo a partir das casas ──
  const atr = (g, n, a, k, T = THREE.Float32BufferAttribute) => g.setAttribute(n, new T(a, k));
  const acaso = (a, b) => a + Math.random() * (b - a);
  function piso(lista, mat, ordem, sobe) {
    if (!lista.length) return; const P = [], C = [], Vz = [], Vd = [], Nn = [], I = [], uv = [];
    for (const q of lista) { const c = mapa.centro(q.x, q.y), b = P.length / 3, viz = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => (q.viz.has(chave(q.x + dx, q.y + dy)) ? 1 : 0));
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N, x = c.x - .5 + u, z = c.z - .5 + v; P.push(x, alturaNa(q, x, z) + sobe, z); C.push(u, v); uv.push(x, z); Vz.push(...viz); Vd.push(q.ini, q.fim, q.fraco); Nn.push(0, 1, 0); if (i < N && j < N) { const o = b + j * (N + 1) + i; I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } } }
    const g = new THREE.BufferGeometry(); atr(g, 'position', P, 3); atr(g, 'normal', Nn, 3); atr(g, 'uv', uv, 2); atr(g, 'casa', C, 2); atr(g, 'viz', Vz, 4); atr(g, 'vida', Vd, 3); g.setIndex(I); const o = new THREE.Mesh(g, mat); o.receiveShadow = mat === gelo; por(o, ordem);
  }
  // o canto de uma casa não sobe para a vizinha: a altura vem de um ponto logo dentro da casa
  function alturaNa(q, x, z) { const c = mapa.centro(q.x, q.y), a = mapa.alturaEm(c.x + (x - c.x) * .98, c.z + (z - c.z) * .98); return mapa.tipo(q.x, q.y) === 'agua' ? Math.max(a, mapa.A.macio ? -.1 : -.05) : a; }
  function por(o, ordem) { o.frustumCulled = false; o.renderOrder = ordem; raiz.add(o); partes.push(o); return o; }
  function pontos(lista, porCasa, mat, ordem) {
    const P = [], S = [], Vd = []; for (const q of lista) { const c = mapa.centro(q.x, q.y); for (let i = 0; i < porCasa || (i === 0 && Math.random() < porCasa); i++) { P.push(c.x + acaso(-.48, .48), alturaNa(q, c.x, c.z), c.z + acaso(-.48, .48)); S.push(Math.random()); Vd.push(q.ini, q.fim, q.fraco); } }
    if (!S.length) return; const g = new THREE.BufferGeometry(); atr(g, 'position', P, 3); atr(g, 'semente', S, 1); atr(g, 'vida', Vd, 3); por(new THREE.Points(g, mat), ordem);
  }
  function montar() {
    for (const o of partes) { raiz.remove(o); o.geometry !== cristalGeo && o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } partes = []; cristais = null; if (!mapa) return;
    const todas = [...casas.values()], fogo = todas.filter((q) => q.tipo === 'fogo'), frio = todas.filter((q) => q.tipo === 'gelo'), chaves = (l) => new Set(l.map((q) => chave(q.x, q.y))), kf = chaves(fogo), kg = chaves(frio);
    fogo.forEach((q) => { q.viz = kf; }); frio.forEach((q) => { q.viz = kg; });
    // as manchas antigas somam com as de agora
    const velhas = [...manchas.values()].filter((q) => !kf.has(chave(q.x, q.y))), km = new Set([...kf, ...velhas.map((q) => chave(q.x, q.y))]); velhas.forEach((q) => { q.viz = km; });
    if (velhas.length && efeitos) piso(velhas, queimado, 1, .018); piso(fogo, queimado, 1, .02); piso(frio, gelo, 1, .024);
    // linha do limite
    const P = [], Vd = [], T = [], I = [], e = .075; for (const q of todas) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (q.viz.has(chave(q.x + dx, q.y + dy))) continue; const c = mapa.centro(q.x, q.y), b = P.length / 3;
      for (let i = 0; i <= N; i++) for (const f of [.5, .5 - e]) { const t = i / N - .5, x = c.x + (dx ? dx * f : t), z = c.z + (dy ? dy * f : t); P.push(x, alturaNa(q, x, z) + .034, z); Vd.push(q.ini, q.fim, q.fraco); T.push(q.tipo === 'gelo' ? 1 : 0); if (i < N && f === .5) { const o = b + i * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } }
    if (I.length) { const g = new THREE.BufferGeometry(); atr(g, 'position', P, 3); atr(g, 'vida', Vd, 3); atr(g, 'tipo', T, 1); g.setIndex(I); por(new THREE.Mesh(g, linha), 3); }
    if (!efeitos) return;
    if (fogo.length) {
      const q0 = Math.max(4, Math.min(leve ? 5 : 9, Math.floor((leve ? 260 : 760) / fogo.length))), O = [], J = [], Fv = []; for (const q of fogo) { const c = mapa.centro(q.x, q.y); for (let i = 0; i < q0; i++) { const x = c.x + acaso(-.46, .46), z = c.z + acaso(-.46, .46); O.push(x, alturaNa(q, x, z) - .02, z); J.push(Math.random(), acaso(.55, 1.1)); Fv.push(q.ini + Math.random() * .15, q.fim + Math.random() * .3, q.fraco); } }
      const g = new THREE.InstancedBufferGeometry(); atr(g, 'position', [-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3); g.setIndex([0, 1, 2, 0, 2, 3]); atr(g, 'onde', O, 3, InstF); atr(g, 'jeito', J, 2, InstF); atr(g, 'vida', Fv, 3, InstF); g.instanceCount = J.length / 2; por(new THREE.Mesh(g, chama), 6);
      pontos(fogo, leve ? 2 : 5, brasas, 7); pontos(fogo, leve ? .3 : .8, fumo, 7);
    }
    if (frio.length) {
      pontos(frio, leve ? .6 : 1.6, vapor, 5); const l = []; for (const q of frio) { const c = mapa.centro(q.x, q.y); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (kg.has(chave(q.x + dx, q.y + dy))) continue; for (let i = 0; i < 4; i++) { const t = acaso(-.46, .46), f = acaso(.38, .5), x = c.x + (dx ? dx * f : t), z = c.z + (dy ? dy * f : t); l.push({ q, x, z, y: alturaNa(q, x, z) - .02, e: acaso(.45, 1.15), r: [dy * acaso(0, .5) + acaso(-.2, .2), acaso(0, 6), -dx * acaso(0, .5) + acaso(-.2, .2)] }); } } }
      if (l.length) { cristais = por(new THREE.InstancedMesh(cristalGeo, cristalMat, l.length), 0); cristais.castShadow = !leve; cristais.lista = l; crescer(); }
    }
  }
  const InstF = function (a, k) { return new THREE.InstancedBufferAttribute(new Float32Array(a), k); };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), liso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const forca = (q, t = uT.value) => liso(q.ini, q.ini + .55, t) * (1 - liso(q.fim, q.fim + 1.1, t));
  function crescer() { cristais.lista.forEach((c, i) => { const k = Math.max(.001, forca(c.q)); cristais.setMatrixAt(i, m4.compose(v1.set(c.x, c.y, c.z), q4.setFromEuler(eu.set(...c.r)), v2.set(c.e * k, c.e * k, c.e * k))); }); cristais.instanceMatrix.needsUpdate = true; }

  return {
    mapa(m) { mapa = m; casas.clear(); manchas.clear(); assina = ''; montar(); for (const l of luzes) l.intensity = 0; },
    efeitos(sim) { efeitos = sim; uLiso.value = sim ? 0 : 1; montar(); },
    aliviar() { leve = true; montar(); },
    tipoEm(x, y) { const q = casas.get(chave(x, y)); return q && q.fim === NUNCA ? q.tipo : null; },
    /** As superfícies que valem agora: [{ tipo, casas: [[x, y]], ate }]. `origem` {x, y}: de onde o fogo se espalha. */
    definir(lista, rodada, origem) {
      if (!mapa) return; lista = (Array.isArray(lista) ? lista : []).filter((s) => s && (s.tipo === 'fogo' || s.tipo === 'gelo') && Array.isArray(s.casas));
      const nova = JSON.stringify([lista.map((s) => [s.tipo, s.ate <= rodada, s.casas]), rodada > 0]); if (nova === assina) return; assina = nova;
      const t = uT.value, quer = new Map(); for (const s of lista) for (const [x, y] of s.casas) if (x >= 0 && y >= 0 && x < mapa.C && y < mapa.L) quer.set(chave(x, y), { tipo: s.tipo, ultima: s.ate <= rodada, x, y });
      let vapor = [];
      for (const [k, q] of casas) { const n = quer.get(k); if (n && n.tipo === q.tipo) continue; if (q.fim === NUNCA) { q.fim = t; if (q.tipo === 'fogo') manchas.set(k, { x: q.x, y: q.y, ini: q.ini, fim: q.fim, fraco: NUNCA }); if (n) vapor.push(q); } if (n || t > q.fim + 1.5) casas.delete(k); }
      for (const [k, n] of quer) {
        const q = casas.get(k); if (q) { if (n.ultima && q.fraco === NUNCA) q.fraco = t; else if (!n.ultima) q.fraco = NUNCA; if (q.fim !== NUNCA) { q.fim = NUNCA; q.ini = t; } continue; }
        if (n.tipo === 'gelo') manchas.delete(k); casas.set(k, { ...n, ini: t + (origem ? Math.hypot(n.x - origem.x, n.y - origem.y) * .11 : Math.random() * .25), fim: NUNCA, fraco: n.ultima ? t : NUNCA });
      }
      if (efeitos) for (const q of vapor.slice(0, 40)) fx.sopro(mapa.centro(q.x, q.y).setY(mapa.chao(q.x, q.y) + .15), 2, '#e9f1f5', { a: .5, tam: .9, sobe: 1.1, vida: 1.9, raio: .45, cresce: 1.6 });
      montar();
    },
    atualizar(dt, parado) {
      uT.value += dt; if (!parado) uA.value += dt; const t = uT.value;
      if (cristais && cristais.lista.some((c) => t < c.q.ini + .7 || (c.q.fim !== NUNCA && t < c.q.fim + 1.3))) crescer();
      let morreu = false; for (const [k, q] of casas) if (q.fim !== NUNCA && t > q.fim + 1.6) { casas.delete(k); morreu = true; } if (morreu) montar();
      // até dois focos de luz: a área toda, ou as duas metades mais afastadas
      const f = [...casas.values()].filter((q) => q.tipo === 'fogo'), grupos = [[], []]; if (f.length) { const a = f[0], longe = f.reduce((m, q) => (Math.hypot(q.x - a.x, q.y - a.y) > Math.hypot(m.x - a.x, m.y - a.y) ? q : m), a), sep = Math.hypot(longe.x - a.x, longe.y - a.y) > 4; for (const q of f) grupos[sep && Math.hypot(q.x - longe.x, q.y - longe.y) < Math.hypot(q.x - a.x, q.y - a.y) ? 1 : 0].push(q); }
      luzes.forEach((l, i) => { const g = grupos[i]; if (!g.length || !efeitos) { l.intensity = 0; return; } let x = 0, y = 0, z = 0, s = 0; for (const q of g) { const c = mapa.centro(q.x, q.y); x += c.x; y += c.y; z += c.z; s += forca(q) * (q.fraco < NUNCA ? .5 : 1); } l.position.set(x / g.length, y / g.length + .95, z / g.length); l.intensity = Math.min(16, 3.4 * Math.sqrt(s)) * (parado ? 1 : 1 + Math.sin(t * 11 + i) * .1 + Math.sin(t * 17.3 + i * 3) * .08); });
    },
  };
}
