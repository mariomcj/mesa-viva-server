// Bichos de companhia sem modelo pronto (corvo, coruja, gato, furão, tartaruga...), feitos aqui por código: cada corpo é uma
// soma de formas redondas que se fundem numa pele só, presa a um esqueleto pequeno; penas, bico, olhos e orelhas entram na mesma malha.
// Medidas em casas do mapa; todos olham para +Z.
import * as THREE from 'three';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), misto = (a, b, f) => a + (b - a) * f, aperta = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cor3 = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const chuvisco = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Obra: junta tudo o que o bicho tem numa geometria só. */
class Obra {
  constructor(ossos) { this.nomes = Object.keys(ossos); this.ossos = ossos; this.pos = []; this.nor = []; this.cor = []; this.ji = []; this.jw = []; this.idx = []; this.vista = []; }
  i(n) { return this.nomes.indexOf(n); }
  /** Pele: formas [osso, de, até, raio de, raio até, cor, { k: fusão, amassa: [x, y, z] }] viram uma superfície contínua. */
  pele(formas, passo, tinta) {
    const F = formas.map(([osso, a, b, ra, rb, cor, o = {}]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { o: this.i(osso), a, d, dd: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, ra, rb, cor: cor3(cor), k: o.k ?? .03, m: o.amassa, mm: o.amassa ? Math.min(...o.amassa) : 1, c: a.map((x, i) => (x + b[i]) / 2) }; });
    const um = (f, x, y, z) => { if (f.m) { x = (x - f.c[0]) / f.m[0] + f.c[0]; y = (y - f.c[1]) / f.m[1] + f.c[1]; z = (z - f.c[2]) / f.m[2] + f.c[2]; } const px = x - f.a[0], py = y - f.a[1], pz = z - f.a[2], h = aperta((px * f.d[0] + py * f.d[1] + pz * f.d[2]) / f.dd); return (Math.hypot(px - f.d[0] * h, py - f.d[1] * h, pz - f.d[2] * h) - misto(f.ra, f.rb, h)) * f.mm; };
    const campo = (x, y, z) => { let d = 9; for (const f of F) { const e = um(f, x, y, z), h = Math.max(f.k - Math.abs(d - e), 0) / f.k; d = Math.min(d, e) - h * h * f.k * .25; } return d; };
    const mi = [9, 9, 9], ma = [-9, -9, -9]; for (const f of F) for (let i = 0; i < 3; i++) for (const [p, r] of [[f.a[i], f.ra], [f.a[i] + f.d[i], f.rb]]) { const e = r * (f.m ? Math.max(1, f.m[i]) * 1.3 : 1) + passo * 2.5; mi[i] = Math.min(mi[i], p - e); ma[i] = Math.max(ma[i], p + e); }
    const n = mi.map((x, i) => Math.ceil((ma[i] - x) / passo) + 1), G = new Float32Array(n[0] * n[1] * n[2]), K = (x, y, z) => x + n[0] * (y + n[1] * z), quem = new Int32Array(G.length).fill(-1), base = this.pos.length / 3; let q = base;
    for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) G[K(x, y, z)] = campo(mi[0] + x * passo, mi[1] + y * passo, mi[2] + z * passo);
    for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
      let sx = 0, sy = 0, sz = 0, c = 0; const v = (a, b, e) => G[K(x + a, y + b, z + e)];
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const t = [[v(0, a, b), v(1, a, b)], [v(a, 0, b), v(a, 1, b)], [v(a, b, 0), v(a, b, 1)]]; t.forEach(([p, r], e) => { if ((p < 0) === (r < 0)) return; const h = p / (p - r); c++; if (e === 0) { sx += h; sy += a; sz += b; } else if (e === 1) { sx += a; sy += h; sz += b; } else { sx += a; sy += b; sz += h; } }); }
      if (!c) continue; let p = [mi[0] + (x + sx / c) * passo, mi[1] + (y + sy / c) * passo, mi[2] + (z + sz / c) * passo], g; const e = passo * .5;
      for (let k = 0; k < 2; k++) { g = [campo(p[0] + e, p[1], p[2]) - campo(p[0] - e, p[1], p[2]), campo(p[0], p[1] + e, p[2]) - campo(p[0], p[1] - e, p[2]), campo(p[0], p[1], p[2] + e) - campo(p[0], p[1], p[2] - e)]; const l = Math.hypot(...g) || 1; g = g.map((w) => w / l); if (!k) { const d = campo(...p); p = p.map((w, i) => w - g[i] * d); } }
      const ds = F.map((f) => um(f, ...p)), m = Math.min(...ds), peso = {}, C = [0, 0, 0]; let tc = 0; ds.forEach((d, i) => { const w = Math.exp(-(d - m) / .012), wc = Math.exp(-(d - m) / .007); peso[F[i].o] = (peso[F[i].o] || 0) + w; tc += wc; for (let j = 0; j < 3; j++) C[j] += F[i].cor[j] * wc; });
      const lp = Object.entries(peso).sort((a, b) => b[1] - a[1]).slice(0, 4), tp = lp.reduce((a, b) => a + b[1], 0); let cor = C.map((w) => w / tc); if (tinta) cor = tinta(p, cor, g) || cor; const r = .88 + .24 * chuvisco(...p.map((w) => Math.round(w * 90)));
      this.pos.push(...p); this.nor.push(...g); this.cor.push(...cor.map((w) => w * r)); for (let k = 0; k < 4; k++) { this.ji.push(lp[k] ? +lp[k][0] : 0); this.jw.push(lp[k] ? lp[k][1] / tp : 0); } quem[K(x, y, z)] = q++;
    }
    const quad = (a, b, c, d, vira) => { const l = [a, b, c, d]; if (l.some((x) => x < 0)) return; this.idx.push(...(vira ? [a, c, b, a, d, c] : [a, b, c, a, c, d])); };
    for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) { const o = G[K(x, y, z)] < 0;
      if (o !== G[K(x + 1, y, z)] < 0) quad(quem[K(x, y - 1, z - 1)], quem[K(x, y, z - 1)], quem[K(x, y, z)], quem[K(x, y - 1, z)], !o);
      if (o !== G[K(x, y + 1, z)] < 0) quad(quem[K(x - 1, y, z - 1)], quem[K(x - 1, y, z)], quem[K(x, y, z)], quem[K(x, y, z - 1)], !o);
      if (o !== G[K(x, y, z + 1)] < 0) quad(quem[K(x - 1, y - 1, z)], quem[K(x, y - 1, z)], quem[K(x, y, z)], quem[K(x - 1, y, z)], !o); }
    return this;
  }
  /** Peça dura presa a um osso: olho, bico, garra. */
  cola(osso, g, cor, p = [0, 0, 0], r = [0, 0, 0], e = [1, 1, 1], fim = null, idx = this.idx) {
    g = g.clone().applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...e))); const a = g.attributes, b = this.pos.length / 3, i = this.i(osso), c = cor3(cor), f = fim ? cor3(fim) : c, y = a.uv;
    for (let v = 0; v < a.position.count; v++) { this.pos.push(a.position.getX(v), a.position.getY(v), a.position.getZ(v)); this.nor.push(a.normal.getX(v), a.normal.getY(v), a.normal.getZ(v)); const h = fim ? y.getY(v) : 0; this.cor.push(misto(c[0], f[0], h), misto(c[1], f[1], h), misto(c[2], f[2], h)); this.ji.push(i, 0, 0, 0); this.jw.push(1, 0, 0, 0); }
    const t = g.index; for (let v = 0; v < (t ? t.count : a.position.count); v++) idx.push(b + (t ? t.getX(v) : v)); return this;
  }
  pronta() { const g = new THREE.BufferGeometry(), F = (x, k) => new THREE.Float32BufferAttribute(x, k); g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('color', F(this.cor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.ji, 4)); g.setAttribute('skinWeight', F(this.jw, 4)); g.setIndex(this.idx.concat(this.vista)); g.userData.semOlhos = this.idx.length; return { g, ossos: this.ossos }; }
}
/** Uma pena: lâmina comprida, de ponta redonda, um pouco arqueada. Sai da origem para -Z. */
function pena(comp, larg, arco = .12) {
  const p = [], uv = [], ix = []; for (let r = 0; r <= 6; r++) { const f = r / 6, w = larg * (.45 + .55 * Math.sin(PI * Math.min(1, .25 + f * .55))) * (f > .82 ? Math.sqrt(Math.max(0, 1 - ((f - .82) / .18) ** 2)) : 1); for (const x of [-1, 0, 1]) { p.push(x * w, (x ? 0 : larg * .16) - arco * comp * f * f, -comp * f); uv.push(0, f); } if (r < 6) { const i = r * 3; for (const k of [0, 1]) ix.push(i + k, i + k + 1, i + k + 3, i + k + 1, i + k + 4, i + k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const bola = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 12);
const olho = (O, osso, p, r, iris, lado) => { O.cola(osso, bola, iris, p, [0, 0, 0], [r, r, r], null, O.vista); const n = V(lado * .72, .12, .68).normalize(); O.cola(osso, bola, '#07070a', [p[0] + n.x * r * .42, p[1] + n.y * r * .42, p[2] + n.z * r * .42], [0, 0, 0], [r * .74, r * .74, r * .74], null, O.vista); O.cola(osso, bola, '#ffffff', [p[0] + n.x * r * 1.02 - lado * r * .1, p[1] + r * .42, p[2] + n.z * r * 1.0], [0, 0, 0], [r * .2, r * .2, r * .2], null, O.vista); };

// ── aves ──
const AVES = {
  corvo:    { dorso: '#1c1f2b', peito: '#23242f', asa: '#141824', ponta: '#39466e', bico: '#17181c', bicoC: .085, bicoR: .021, cabeca: .062, olho: '#4a3320', pe: '#1a1a1d', cauda: .17, incl: .62, tam: 1 },
  falcao:   { dorso: '#4c5a70', peito: '#e6d8bd', asa: '#3f4b60', ponta: '#1f2634', bico: '#2b2f38', cera: '#e0b13a', bicoC: .042, bicoR: .02, gancho: true, cabeca: .06, olho: '#e3a92c', pe: '#d9a436', cauda: .18, incl: .82, barras: '#5b4a3c', capuz: '#2f3848', tam: 1.05 },
  coruja:   { dorso: '#7a5a3b', peito: '#d8bf98', asa: '#6d4f33', ponta: '#3e2c1d', bico: '#c7a354', bicoC: .032, bicoR: .013, gancho: true, cabeca: .098, olho: '#ffb21e', olhoR: .026, pe: '#b98f55', cauda: .11, incl: 1.2, barras: '#6b4d31', disco: '#ecdcbd', tufos: true, gordo: 1.22, tam: 1.05 },
  papagaio: { dorso: '#2f9a3e', peito: '#58b947', asa: '#237f38', ponta: '#2a56b8', bico: '#e8dcc0', bicoC: .046, bicoR: .026, gancho: true, cabeca: .066, olho: '#f0c84a', pe: '#6d6a66', cauda: .24, incl: .85, capuz: '#e3c332', caudaC: '#c4342c', tam: .95 },
  pombo:    { dorso: '#8d96a4', peito: '#a48f9c', asa: '#9aa3b0', ponta: '#454c58', bico: '#55565c', bicoC: .04, bicoR: .012, cabeca: .05, olho: '#d8632a', pe: '#c4574f', cauda: .13, incl: .6, capuz: '#5d7a78', gordo: 1.08, tam: .92 },
};
function ave(nome, corFixa) {
  const a = { ...AVES[nome] }; if (corFixa) { a.dorso = a.asa = corFixa; a.capuz = a.capuz && corFixa; a.ponta = '#' + new THREE.Color(corFixa).multiplyScalar(.5).getHexString(); a.peito = '#' + new THREE.Color(corFixa).lerp(new THREE.Color('#fff'), .25).getHexString(); }
  const g = a.gordo || 1, si = Math.sin(a.incl), co = Math.cos(a.incl), T = [0, .17, 0], no = (d, y = 0, z = 0) => [0, T[1] + d * si + y, T[2] + d * co + z];   // no(d): ponto ao longo do corpo, da cauda (-) ao pescoço (+)
  const ca = no(.135, .055 + (a.tufos ? .015 : 0), .012), O = new Obra({ corpo: [null, T], cabeca: ['corpo', no(.1, .02)], cauda: ['corpo', no(-.12)], asaE1: ['corpo', [.052 * g, no(.06)[1] - .005, no(.06)[2]]], asaE2: ['asaE1', [.052 * g + .15, no(.06)[1] - .005, no(.06)[2]]], asaD1: ['corpo', [-.052 * g, no(.06)[1] - .005, no(.06)[2]]], asaD2: ['asaD1', [-.052 * g - .15, no(.06)[1] - .005, no(.06)[2]]], pernaE: ['corpo', [.032, .11, no(-.03)[2]]], pernaD: ['corpo', [-.032, .11, no(-.03)[2]]] });
  const formas = [['corpo', no(-.09), no(.05), .045, .078 * g, a.dorso], ['corpo', no(.0, -.012, .012), no(.06, -.008, .016), .064 * g, .07 * g, a.peito], ['corpo', no(.06), no(.12, .025), .062 * g, .05 * g, a.dorso, { k: .04 }], ['cabeca', ca, ca, a.cabeca, a.cabeca, a.capuz || a.dorso, { k: .035 }], ['cauda', no(-.09), no(-.15), .036, .016, a.dorso], ['pernaE', [.032, .115, no(-.03)[2]], [.034, .065, no(-.03)[2] + .006], .026, .011, a.peito], ['pernaD', [-.032, .115, no(-.03)[2]], [-.034, .065, no(-.03)[2] + .006], .026, .011, a.peito]];
  if (a.disco) for (const x of [-1, 1]) formas.push(['cabeca', [x * .036, ca[1] - .004, ca[2] + .066], [x * .036, ca[1] - .004, ca[2] + .066], .04, .04, a.disco, { k: .015, amassa: [1, 1.1, .7] }]);
  const barra = a.barras && cor3(a.barras), peito = cor3(a.peito), lim = cor3(a.dorso);
  O.pele(formas, .0125, (p, c, n) => { if (p[1] > ca[1] - .045 && !a.disco && Math.abs(p[2] - ca[2]) < .09) return c; const frente = n[2] * si - n[1] * co * .6; if (barra && frente > .15 && p[1] > .09 && p[1] < ca[1] - .05) { const f = Math.sin(p[1] * 210 + Math.sin(p[0] * 60) * .9) > .35 ? .7 : 0; return peito.map((w, i) => misto(w, barra[i], f)); } if (a.disco && n[2] < .1) { const f = chuvisco(Math.round(p[0] * 45), Math.round(p[1] * 45), Math.round(p[2] * 45)) > .74 ? .55 : 0; return c.map((w, i) => misto(w, i < 9 ? .75 : lim[i], f)); } return c; });
  // bico, olhos, pés e penas
  const bz = ca[2] + a.cabeca * (a.disco ? .9 : .86), by = ca[1] - a.cabeca * (a.disco ? .16 : .1);
  O.cola('cabeca', cone, a.bico, [0, by, bz + a.bicoC * .4], [PI / 2 + (a.gancho ? .35 : .06), 0, 0], [a.bicoR, a.bicoC * 1.25, a.bicoR * 1.15]); if (a.gancho) O.cola('cabeca', cone, a.bico, [0, by - a.bicoC * .42, bz + a.bicoC * .72], [PI - .25, 0, 0], [a.bicoR * .6, a.bicoC * .8, a.bicoR * .6]); else O.cola('cabeca', cone, a.bico, [0, by - a.bicoR * .7, bz + a.bicoC * .3], [PI / 2 + .1, 0, 0], [a.bicoR * .75, a.bicoC, a.bicoR * .55]);
  if (a.cera) O.cola('cabeca', bola, a.cera, [0, by + .004, bz + .004], [0, 0, 0], [a.bicoR * .95, a.bicoR * .7, .014]);
  for (const x of [-1, 1]) { const r = a.olhoR || .0125; olho(O, 'cabeca', a.disco ? [x * .037, ca[1] + .008, ca[2] + a.cabeca * .79] : [x * a.cabeca * .74, ca[1] + a.cabeca * .22, ca[2] + a.cabeca * .56], r, a.olho, a.disco ? x * .16 : x); if (a.tufos) O.cola('cabeca', cone, a.dorso, [x * .056, ca[1] + .094, ca[2] + .012], [-.1, 0, x * -.42], [.02, .072, .013]);
    const P = x > 0 ? 'pernaE' : 'pernaD', pz = no(-.03)[2] + .008; O.cola(P, new THREE.CylinderGeometry(.006, .0065, .062, 6), a.pe, [x * .034, .038, pz]); for (const [d, l] of [[-.5, .05], [0, .058], [.5, .05], [PI, .036]]) O.cola(P, cone, a.pe, [x * .034 + Math.sin(d) * l * .5, .007, pz + Math.cos(d) * l * .5], [PI / 2, 0, -d], [.0065, l, .0065]);
    const L = x > 0 ? 'asaE' : 'asaD', o = O.ossos[L + '1'][1], y = o[1];     // aberta: o braço segue x, as penas vão para trás
    const braco = (osso, x0, x1, r0, r1) => O.cola(osso, new THREE.CapsuleGeometry(1, 1.2, 4, 10), a.asa, [o[0] + x * (x0 + x1) / 2, y, o[2] + .004], [0, 0, PI / 2], [(r0 + r1) / 2, (x1 - x0) / 3.2 + .008, (r0 + r1) / 2 * 1.5]); braco(L + '1', -.01, .15, .02, .017); braco(L + '2', .15, .27, .016, .011);
    for (let i = 0; i < 7; i++) { const f = i / 6; O.cola(L + '1', pena(.12 + .02 * f, .017), a.asa, [o[0] + x * (.0 + f * .145), y - .002 + i * .0008, o[2] + .004], [0, x * -.04 * f, 0], [1, 1, 1], a.ponta); O.cola(L + '1', pena(.066, .016), a.dorso, [o[0] + x * (.0 + f * .145), y + .011, o[2] + .014], [.05, 0, 0]); }
    for (let i = 0; i < 8; i++) { const f = i / 7; O.cola(L + '2', pena(.145 + .075 * Math.sin(f * PI * .75), .0155), a.asa, [o[0] + x * (.15 + f * .115), y - .003 + i * .001, o[2] + .004], [0, x * -(.08 + f * 1.15), 0], [1, 1, 1], a.ponta); if (i < 6) O.cola(L + '2', pena(.062, .015), a.dorso, [o[0] + x * (.15 + f * .12), y + .01, o[2] + .012], [.05, x * -f * .7, 0]); } }
  const cz = no(-.125); for (let i = 0; i < 7; i++) { const f = i / 3 - 1; O.cola('cauda', pena(a.cauda * (1 - .14 * f * f), .019, .02), a.caudaC || a.asa, [cz[0] + f * .017, cz[1] + .006 - Math.abs(f) * .004, cz[2] + .01], [-.5 - (a.incl > 1 ? .45 : 0) + .12, f * -.26, f * .12], [1, 1, 1], a.ponta); }
  return { ...O.pronta(), tipo: 'ave', alt: ca[1] + a.cabeca, tam: a.tam, dobra: a.incl, ombro: .052 * g, asaY: O.ossos.asaE1[1][1] - T[1], asaZ: O.ossos.asaE1[1][2] };
}

// ── quadrúpedes ── c: meio comprimento do corpo; h: altura das costas; r: grossura; perna: raio da pata
const FERAS = {
  gato:      { cor: '#2b282d', barriga: '#363238', c: .115, h: .185, r: .054, cab: .058, foc: .012, senta: .72, focR: .024, orelha: 'ponta', olho: '#b9e04a', nariz: '#4a3a40', cauda: [.24, .017, 1.15], perna: .019, pesc: .045, tam: 1.18, bigode: true },
  furao:     { cor: '#8a6844', barriga: '#e4d3b3', c: .15, h: .115, r: .041, cab: .043, foc: .03, focR: .018, orelha: 'redonda', olho: '#241712', nariz: '#d08a86', cauda: [.15, .023, .35], perna: .015, pesc: .045, mascara: '#3d2a1e', patas: '#3a2a20', tam: 1.18, coleira: '#a8322b' },
  esquilo:   { cor: '#a9572a', barriga: '#efdcc0', c: .075, h: .115, r: .044, cab: .045, foc: .018, focR: .017, senta: 1, orelha: 'ponta', olho: '#17100c', nariz: '#4a2c22', cauda: [.25, .046, 1.45], perna: .014, pesc: .035, tam: 1.12 },
  macaco:    { cor: '#6f4c30', barriga: '#c9a57c', c: .08, h: .2, r: .043, cab: .06, foc: .006, focR: .034, senta: 1.05, orelha: 'lado', olho: '#2a1a10', nariz: '#5a3a28', cauda: [.3, .011, 1.2], perna: .017, pesc: .058, rosto: '#d9b48c', tam: 1.15 },
  tartaruga: { cor: '#7d8b4b', barriga: '#c9bd80', c: .1, h: .1, r: .04, cab: .034, foc: .014, focR: .02, orelha: '', olho: '#1a1610', nariz: '#59642f', cauda: [.05, .012, .1], perna: .021, pesc: .06, aberto: .03, casco: ['#5a4a2a', '#8c7440'], lento: true, tam: 1.3 },
  tatu:      { cor: '#846e58', barriga: '#c7ae92', c: .115, h: .105, r: .048, cab: .034, foc: .042, focR: .014, orelha: 'alta', olho: '#15100c', nariz: '#6a5546', cauda: [.15, .015, .05], perna: .016, pesc: .035, casco: ['#6f5f50', '#a4917c'], faixas: true, tam: 1.2 },
  lagarto:   { cor: '#5f8a3c', barriga: '#c3cf8a', c: .125, h: .07, r: .034, cab: .033, foc: .035, focR: .02, orelha: '', olho: '#e0a32a', nariz: '#3f5c28', cauda: [.27, .02, .02], perna: .013, pesc: .04, aberto: .055, listra: '#2f4a22', tam: 1.25 },
};
function fera(nome, corFixa) {
  const a = { ...FERAS[nome] }; if (corFixa) { a.cor = corFixa; a.barriga = '#' + new THREE.Color(corFixa).lerp(new THREE.Color('#fff'), .28).getHexString(); }
  const { c, h, r } = a, ab = a.aberto || 0, y = h - r, ossos = { corpo: [null, [0, y, 0]], peito: ['corpo', [0, y, c * .35]], cabeca: ['peito', [0, y + r * .3, c + a.pesc * .3]] }, formas = [];
  const cb = [0, y + a.pesc + (ab ? -.015 : .012), c + a.pesc * (a.casco ? 1.1 : .75)], pat = a.patas || a.cor;
  formas.push(['corpo', [0, y, -c * .7], [0, y - .003, 0], r * 1.02, r * .92, a.cor, { k: .04 }], ['peito', [0, y - .003, 0], [0, y, c * .72], r * .92, r * 1.04, a.cor, { k: .04 }], ['corpo', [0, y - r * .32, -c * .5], [0, y - r * .32, c * .5], r * .72, r * .76, a.barriga, { k: .02 }]);
  formas.push(['cabeca', [0, y + r * .25, c * .8], [cb[0], cb[1] - .01, cb[2] - .012], r * .78, a.cab * .74, a.cor, { k: .035 }], ['cabeca', cb, cb, a.cab, a.cab, a.cor, { k: .03, amassa: [1, .92, 1] }], ['cabeca', [0, cb[1] - a.cab * .24, cb[2] + a.cab * .62], [0, cb[1] - a.cab * .3, cb[2] + a.cab * .74 + a.foc], a.focR * 1.15, a.focR * .8, a.rosto || a.barriga, { k: .025 }]);
  if (a.rosto) formas.push(['cabeca', [0, cb[1] + .004, cb[2] + a.cab * .5], [0, cb[1] - .012, cb[2] + a.cab * .52], a.cab * .7, a.cab * .66, a.rosto, { k: .012 }]);
  // patas: coxa e canela
  for (const [n, x, z] of [['fe', 1, c * .66], ['fd', -1, c * .66], ['te', 1, -c * .68], ['td', -1, -c * .68]]) { const tras = n[0] === 't', X = x * r * .72, X2 = X + x * ab, m = [X2, y * .52, z + (tras ? -.012 : .004)], p = [X2 + x * ab * .25, a.perna * .75, z + (tras ? .004 : .01)]; ossos[n + '1'] = [tras ? 'corpo' : 'peito', [X, y - .005, z]]; ossos[n + '2'] = [n + '1', m]; formas.push([n + '1', [X, y - .004, z], m, a.perna * (tras ? 2 : 1.6), a.perna * 1.05, a.cor, { k: .022 }], [n + '2', m, p, a.perna * 1.02, a.perna * .85, pat, { k: .016 }], [n + '2', p, [p[0], a.perna * .6, p[2] + a.perna * 1.1], a.perna * .92, a.perna * .85, pat, { k: .012 }]); }
  // cauda em quatro ossos, subindo ou não
  let p = [0, y + r * .2, -c * .9], pai = 'corpo'; const [L, g, sobe] = a.cauda; for (let i = 0; i < 4; i++) { const ang = sobe * (.45 + i * .3), q = [0, p[1] + Math.sin(ang) * L / 4, p[2] - Math.cos(ang) * L / 4]; ossos['c' + i] = [pai, p]; const f = nome === 'esquilo' ? [.55, 1, 1.15, .95, .5] : a.casco || nome === 'lagarto' ? [1, .8, .6, .4, .15] : [1, .95, .92, .9, .8]; formas.push(['c' + i, p, q, g * f[i], g * f[i + 1], a.mascara && i > 2 ? a.mascara : a.cor, { k: .02 }]); pai = 'c' + i; p = q; }
  const O = new Obra(ossos), masc = a.mascara && cor3(a.mascara), lis = a.listra && cor3(a.listra);
  O.pele(formas, nome === 'gato' || nome === 'macaco' ? .0125 : .0115, (q, k) => { if (masc && q[2] > cb[2] + .012 && Math.abs(q[1] - cb[1] - .004) < .013 && Math.abs(q[0]) > .008) return masc; if (lis && q[1] > y && Math.sin(q[2] * 95) > .25) return k.map((w, i) => misto(w, lis[i], .75)); return null; });
  for (const x of [-1, 1]) {
    const po = a.cab < .036 ? 1.28 : 1; olho(O, 'cabeca', [x * a.cab * .5 * po, cb[1] + a.cab * .2 * po, cb[2] + a.cab * .74 * (po > 1 ? 1.05 : 1)], a.cab * (po > 1 ? .24 : .2), a.olho, x * .5);
    if (a.orelha === 'ponta') { O.cola('cabeca', cone, a.cor, [x * a.cab * .56, cb[1] + a.cab * .98, cb[2] - .004], [-.08, 0, x * -.2], [a.cab * .4, a.cab * .82, a.cab * .2]); O.cola('cabeca', cone, '#b98684', [x * a.cab * .56, cb[1] + a.cab * .92, cb[2] + a.cab * .1], [-.08, 0, x * -.2], [a.cab * .25, a.cab * .58, a.cab * .14]); }
    else if (a.orelha === 'alta') O.cola('cabeca', cone, a.cor, [x * a.cab * .45, cb[1] + a.cab * 1.1, cb[2] - a.cab * .4], [-.35, 0, x * -.16], [a.cab * .34, a.cab * 1.2, a.cab * .16]);
    else if (a.orelha) O.cola('cabeca', bola, a.orelha === 'lado' ? a.rosto : a.cor, [x * a.cab * (a.orelha === 'lado' ? 1.08 : .68), cb[1] + a.cab * (a.orelha === 'lado' ? .05 : .62), cb[2] - a.cab * .1], [0, 0, 0], [a.cab * (a.orelha === 'lado' ? .4 : .3), a.cab * (a.orelha === 'lado' ? .42 : .34), a.cab * .14]);
    if (a.bigode) for (const k of [-1, 0, 1]) O.cola('cabeca', new THREE.CylinderGeometry(.0008, .0008, .06, 3), '#cfc9c4', [x * .042, cb[1] - a.cab * .3 + k * .006, cb[2] + a.cab * .86], [0, 0, PI / 2 + k * .16 * x]);
  }
  O.cola('cabeca', bola, a.nariz, [0, cb[1] - a.cab * .22, cb[2] + a.cab * .74 + a.foc + a.focR * .72], [0, 0, 0], [a.focR * .42, a.focR * .32, a.focR * .3]);
  if (a.coleira) { O.cola('cabeca', new THREE.TorusGeometry(1, .16, 8, 22), a.coleira, [0, y + r * .55, c * .98], [-.75, 0, 0], [r * .92, r * .92, r * .92]); O.cola('cabeca', bola, '#e0b040', [0, y - r * .12, c * 1.0 + r * .72], [0, 0, 0], [.009, .009, .009]); }
  if (a.casco) { const [esc, cla] = a.casco.map(cor3), g2 = new THREE.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI * .56), P = g2.attributes.position, b = O.pos.length / 3; const sx = r * (a.faixas ? 1.42 : 2.45), sy = r * (a.faixas ? 1.4 : 1.85), sz = c * (a.faixas ? 1.14 : 1.38);
    for (let v = 0; v < P.count; v++) { const x = P.getX(v), yy = P.getY(v), z = P.getZ(v), an = Math.atan2(x, z), f = a.faixas ? Math.pow(Math.abs(Math.sin(z * 9)), .5) : Math.min(1, Math.min(Math.abs(Math.sin(an * 4)), 1) * 1.6 * (yy < .82 ? 1 : 1) + (yy > .8 ? 1 : 0)) * (Math.abs(yy - .78) < .05 || Math.abs(yy - .3) < .04 ? .15 : 1), k = 1 + (f - .5) * .05; O.pos.push(x * sx * k, y - r * .12 + yy * sy * k, z * sz * k - c * .04); const n = V(x / sx, yy / sy, z / sz).normalize(); O.nor.push(n.x, n.y, n.z); O.cor.push(...esc.map((w, i) => misto(w * .6, cla[i], f))); O.ji.push(0, 0, 0, 0); O.jw.push(1, 0, 0, 0); } const t = g2.index; for (let v = 0; v < t.count; v++) O.idx.push(b + t.getX(v)); }
  return { ...O.pronta(), tipo: 'fera', alt: cb[1] + a.cab, tam: a.tam, lento: !!a.lento, sobe, senta: a.senta || 0, c, y };
}

// ── luzes ── fogo-fátuo: chama viva; fada: gente miúda com asas
function fada() {
  const O = new Obra({ corpo: [null, [0, .2, 0]], cabeca: ['corpo', [0, .29, 0]], asaE1: ['corpo', [.012, .24, -.02]], asaD1: ['corpo', [-.012, .24, -.02]] }), pe = '#f1c9a5', ro = '#7fd08a', ca = '#e8b13c';
  O.pele([['corpo', [0, .2, 0], [0, .255, 0], .02, .026, ro], ['corpo', [0, .2, 0], [0, .15, 0], .024, .044, ro, { k: .02 }], ['cabeca', [0, .318, 0], [0, .318, 0], .036, .036, pe, { k: .01 }], ['cabeca', [0, .332, -.012], [0, .3, -.026], .036, .026, ca, { k: .01 }], ...[-1, 1].flatMap((x) => [['corpo', [x * .024, .255, 0], [x * .062, .215, .018], .0095, .008, pe], ['corpo', [x * .013, .15, 0], [x * .012, .07, -.012], .0125, .008, pe]])], .0095);
  for (const x of [-1, 1]) { olho(O, 'cabeca', [x * .014, .32, .032], .0065, '#3a7fc0', x * .4); const L = x > 0 ? 'asaE1' : 'asaD1'; for (const [a, l, w] of [[.95, .19, .042], [.1, .15, .035], [-.6, .11, .026]]) O.cola(L, pena(l, w, .02), '#d8f6ff', [x * .012, .24, -.02], [PI / 2, 0, -x * (PI / 2 - a), 'ZYX'], [1, 1, 1], '#9be0ff'); }
  return { ...O.pronta(), tipo: 'fada', alt: .36, tam: 1.05 };
}

const prontos = new Map(), daCasa = (n) => AVES[n] || FERAS[n] || n === 'fada';
export const temBicho = (n) => !!daCasa(n);
const molde = (n, cor) => { const k = n + (cor || ''); if (!prontos.has(k)) prontos.set(k, AVES[n] ? ave(n, cor) : FERAS[n] ? fera(n, cor) : fada()); return prontos.get(k); };
let pelagem;
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), m4 = new THREE.Matrix4(), ex = V(), ey = V(), ez = V();
/** Um bicho com esqueleto. `pose({ dt, anda, voo, triste })`: anda e voo vão de 0 a 1. */
export class Bicho {
  constructor(nome, cor) {
    const M = this.m = molde(nome, cor); pelagem ||= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), {}); pelagem.defines.FIGURA = '';
    this.o = {}; this.raiz = new THREE.Group(); const l = []; for (const n in M.ossos) { const [pai, p] = M.ossos[n], b = new THREE.Bone(), a = pai ? M.ossos[pai][1] : [0, 0, 0]; b.position.set(p[0] - a[0], p[1] - a[1], p[2] - a[2]); this.o[n] = b; l.push(b); (pai ? this.o[pai] : this.raiz).add(b); }
    this.raiz.updateMatrixWorld(true); this.malha = new THREE.SkinnedMesh(M.g, pelagem); this.malha.bind(this.esq = new THREE.Skeleton(l), new THREE.Matrix4()); this.malha.castShadow = this.malha.receiveShadow = true; this.malha.frustumCulled = false; this.raiz.add(this.malha); this.raiz.scale.setScalar(M.tam);
    this.t = Math.random() * 9; this.passo = 0; this.alt = M.alt * M.tam; this.y0 = this.o.corpo.position.y; this.olha = 0; this.quer = 0; this.prox = 1;
  }
  pose({ dt, anda = 0, voo = 0, triste = 0, calmo = false }) {
    const { o, m } = this; this.t += dt; const t = this.t; this.passo += dt * (7 + 6 * anda) * (m.lento ? .5 : 1); if ((this.prox -= dt) < 0) { this.prox = 1.2 + Math.random() * 2.6; this.quer = calmo ? 0 : (Math.random() - .5) * 1.5; } this.olha += (this.quer * (1 - anda) * (1 - triste) - this.olha) * Math.min(1, dt * 7);
    const s = this.passo, gira = (b, x, y = 0, z = 0) => b && b.quaternion.setFromEuler(eu.set(x, y, z));
    if (m.tipo === 'ave') {
      const bate = Math.sin(t * 13), lerdo = 1 - voo, abre = voo; gira(o.corpo, voo * (m.dobra - .28) * .8 + triste * .25); o.corpo.position.y = this.y0 + (anda * lerdo ? Math.abs(Math.sin(s)) * .035 : 0) - voo * bate * .012; gira(o.cabeca, -voo * (m.dobra - .28) * .7 + triste * .6 + lerdo * anda * Math.sin(s * 2) * .12, this.olha * lerdo, 0); gira(o.cauda, -voo * .15 + Math.sin(t * 1.7) * .04); gira(o.pernaE, voo * .9 + anda * lerdo * Math.sin(s) * .5); gira(o.pernaD, voo * .9 - anda * lerdo * Math.sin(s) * .5);
      for (const x of [1, -1]) { const L = x > 0 ? 'asaE' : 'asaD', a = o[L + '1'], b = o[L + '2']; ez.set(x * -.02, Math.sin(m.dobra + .06), Math.cos(m.dobra + .06)).normalize(); ey.set(x, 0, 0).addScaledVector(ez, -x * ez.x).normalize(); ex.crossVectors(ey, ez); qa.setFromRotationMatrix(m4.makeBasis(ex, ey, ez)); /* fechada: as penas correm pelo lado do corpo até a cauda */ qb.setFromEuler(eu.set(-.12, 0, x * (.12 + bate * .72))); a.quaternion.copy(qa).slerp(qb, abre); a.position.set(x * m.ombro * misto(1.34, 1, abre), m.asaY + (1 - abre) * .034 * Math.cos(m.dobra), m.asaZ - (1 - abre) * .034 * Math.sin(m.dobra)); a.scale.set(misto(.56, 1.12, abre), 1, misto(1.3, 1.12, abre)); b.quaternion.setFromEuler(eu.set(0, 0, x * abre * (Math.sin(t * 13 - 1) * .5))); b.scale.set(misto(.2, 1, abre), 1, 1); b.position.set(x * misto(.05, .15, abre), misto(-.006, 0, abre), misto(-.02, 0, abre)); }
    } else if (m.tipo === 'fera') {
      const k = anda, amp = m.lento ? .35 : .62, se = m.senta * (1 - Math.min(1, k * 1.6)) * (1 - triste); o.corpo.position.y = this.y0 * (1 - triste * .42) + Math.abs(Math.sin(s)) * .012 * k - Math.sin(se) * m.c * .55; gira(o.corpo, Math.sin(s * 2) * .05 * k - se); gira(o.peito, -Math.sin(s * 2) * .07 * k + Math.sin(t * 2.2) * .012); gira(o.cabeca, triste * .5 + Math.sin(t * 2.2) * .02 - k * .05 + se * .92, this.olha * .8, this.olha * .1);
      [['fe', 0], ['td', .35], ['fd', PI], ['te', PI + .35]].forEach(([n, f]) => { const w = Math.sin(s + f) * amp * k, tras = n[0] === 't'; gira(o[n + '1'], -w + triste * (tras ? -.9 : .95) + (tras ? se * 1 - Math.min(1, se * 1.4) * 1.25 : se * .96)); gira(o[n + '2'], Math.max(0, Math.cos(s + f)) * .85 * k + triste * (tras ? 1.5 : -1.6) + (tras ? Math.min(1, se * 1.4) * 1.25 : 0)); });
      for (let i = 0; i < 4; i++) gira(o['c' + i], triste * .3 * (m.sobe > .3 ? -1 : 0) + (i ? 0 : se * .9) + Math.sin(t * 1.6 - i * .8) * .05, Math.sin(t * (2 + k * 4) - i * .7) * (.13 + .05 * k));
    } else { gira(o.corpo, .15 + anda * .35); gira(o.cabeca, -anda * .25, this.olha); const b = Math.sin(t * 34) * .55; gira(o.asaE1, 0, b); gira(o.asaD1, 0, -b); }
  }
  soltar() { this.esq.dispose(); }
}
