// Criaturas com modelo próprio (lobo, aranha, dragão, robô...): um arquivo por bicho em criaturas/, baixado só quando ele entra na luta.
// Enquanto baixa, ou se falhar, fica a peça com o retrato. Tem a mesma interface de Personagem e Retrato.
import * as THREE from 'three';
import { GLTFLoader } from '../../site-landing/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from '../../site-landing/node_modules/three/examples/jsm/utils/SkeletonUtils.js';
import { BASE } from './base.js';
import { MEDIDAS } from './medidas.js';
import { Retrato } from './figuras.js';

const PI = Math.PI;
// alt: altura em casas. gira: volta para olhar para +Z. voo: altura do chão. hit: em que parte do ataque ele acerta. ritmo: velocidade dos movimentos.
export const CRIATURAS = {
  lobo: { cor: '#83827f', alt: .98, hit: .42 }, cao: { alt: .84, hit: .42 }, raposa: { alt: .62, hit: .42 }, touro: { alt: 1.15, hit: .5 }, cavalo: { alt: 1.6, hit: .45 },
  rato: { alt: .38, hit: .4 }, aranha: { alt: .58, hit: .45 }, cobra: { cor: '#6c7a4e', alt: 1, hit: .45 }, sapo: { cor: '#66803f', alt: .58, hit: .45 }, trex: { alt: 1.6, hit: .45 }, raptor: { alt: .98, hit: .45 },
  vespa: { alt: .75, voo: .55, hit: .5 }, morcego: { alt: .17, voo: 1, hit: .5 }, tubarao: { alt: .62, voo: .12 }, tentaculo: { cor: '#7d6472', alt: 1.7, hit: .5, preso: true },
  caranguejo: { cor: '#a86a50', alt: .46 }, inseto: { alt: .8, hit: .5 }, dragao: { alt: 1.5, hit: .45 }, golem: { alt: 1.9, hit: .5 }, arvore: { alt: 2.2, hit: .5 },
  robo: { alt: .85, hit: .5 }, drone: { alt: .8, voo: .6, hit: .5 }, torreta: { alt: .7, preso: true }, combate: { alt: 1.75, hit: .5 }, mech: { alt: 1.9, hit: .5 }, gosma: { cor: '#7e9a52', alt: .8, hit: .46 },
};
// vários corpos na mesma casa: [x, z, giro, tamanho]
const GRUPOS = {
  enxame: [[-.24, .12, .3, .5], [.24, .16, -.2, .46], [.02, -.24, .1, .54], [.3, -.2, .5, .4], [-.3, -.22, -.4, .42]],
  cabecas: [[0, .12, 0, 1], [-.3, -.02, -.4, .9], [.3, -.02, .4, .9]],
  bracos: [[0, -.16, 0, 1], [-.36, .08, -.5, .8], [.36, .1, .5, .84], [-.18, .34, -.2, .58], [.2, .36, .3, .62]],
};
const modelos = new Map();
/** Baixa a criatura uma vez; as próximas iguais usam a mesma malha. */
function baixar(n) {
  if (!modelos.has(n)) modelos.set(n, new GLTFLoader().loadAsync(BASE + 'criaturas/' + n + '.glb').then((g) => ({ cena: g.scene, clipes: Object.fromEntries(g.animations.map((a) => [a.name, a])) })).catch((e) => { modelos.delete(n); throw e; }));
  return modelos.get(n);
}
const mats = new Map();
/** Material da criatura com a cor pedida, guardado para as próximas. */
function vestida(m, cfg) {
  const cor = cfg.cor || CRIATURAS[cfg.criatura].cor, k = [m.uuid, cor, cfg.brilho, cfg.vidro].join(); if (mats.has(k)) return mats.get(k);
  const n = m.clone(); n.defines = { ...n.defines, FIGURA: '' }; if (cor) n.color.multiply(new THREE.Color(cor).multiplyScalar(1.6)); if (cfg.brilho) { n.emissive.set(cfg.brilho); n.emissiveIntensity = .5; }
  if (cfg.criatura === 'gosma' && /gosma/.test(m.name)) { n.transparent = true; n.opacity = .74; n.roughness = .15; }
  if (cfg.vidro) { n.transparent = true; n.opacity = .55; } mats.set(k, n); return n;
}
const aneis = (n) => (MEDIDAS[n] ? MEDIDAS[n][1].map((x, i) => x - MEDIDAS[n][0][i]) : [1, 1, 1]);

export class Criatura {
  constructor(cfg, { nome, url, heroi, aoMontar } = {}) {
    this.cfg = cfg; this.aoMontar = aoMontar; this.def = CRIATURAS[cfg.criatura]; this.raiz = new THREE.Group(); this.giro = new THREE.Group(); this.fig = new THREE.Group(); this.giro.add(this.fig); this.raiz.add(this.giro);
    this.t = Math.random() * 9; this.angulo = this.alvoAngulo = 0; this.andando = 0; this.caido = this.descanso = false; this.pose = { x: 0, z: 0 }; this.clipe = null; this.queda = 0; this.corpos = []; this.arma = null;
    const [x, y, z] = aneis(cfg.criatura), k = this.def.alt / y; this.p = { alt: this.def.alt + (this.def.voo || 0), larg: Math.min(2.2, Math.max(.8, x * k * .9, z * k * .7)) }; this.arde = !!cfg.arde;
    this.ret = new Retrato({ nome, url, heroi }); if (!cfg.companhia) this.raiz.add(this.ret.raiz);   // o companheiro só aparece quando o modelo chega
    baixar(cfg.criatura).then((m) => { if (!this.solto) this.montar(m); }).catch((e) => console.error(e));
  }
  montar(m) {
    const C = this.cfg, d = this.def, M = MEDIDAS[C.criatura], k = d.alt / (M[1][1] - M[0][1]);
    const peles = []; for (const [x, z, giro, tam] of GRUPOS[C.grupo] || [[0, 0, 0, 1]]) {
      const o = clone(m.cena), g = new THREE.Group(), misto = new THREE.AnimationMixer(o); g.add(o); g.position.set(x, 0, z); g.rotation.y = (d.gira || 0) + giro; g.scale.setScalar(k * tam); o.position.set(-(M[0][0] + M[1][0]) / 2, -M[0][1], -(M[0][2] + M[1][2]) / 2);
      o.traverse((q) => { if (q.isMesh) { if (q.isSkinnedMesh) peles.push(q); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.material = Array.isArray(q.material) ? q.material.map((a) => vestida(a, C)) : vestida(q.material, C); } if (C.semCabeca && q.isBone && /^(head|neck_?2)$/i.test(q.name)) this.degolado = q; });
      this.fig.add(g); this.corpos.push({ misto, m, atual: null, acao: null, desloca: this.corpos.length * .37, no: g });
    }
    this.aoMontar?.(peles); this.raiz.remove(this.ret.raiz); this.ret.soltar(); this.ret = null; if (this.caido) { this.queda = 1; this.passar('morrer', true); } this.atualizar(0);
  }
  trocar(cfg) { this.cfg = { ...cfg, criatura: this.cfg.criatura }; }
  imagem(u) { this.ret?.imagem(u); }
  empunhar3(a) { this.arma = a; }
  virar(dx, dz) { if (dx || dz) this.alvoAngulo = Math.atan2(dx, dz); }
  impactos() { return 1; }
  soltar() { this.solto = true; this.clipe?.fim(); this.clipe = null; this.ret?.soltar(); for (const c of this.corpos) { c.misto.stopAllAction(); c.no.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); } this.corpos = []; }
  tem(n) { return !!this.corpos[0]?.m.clipes[n]; }
  /** Passa para outro movimento, misturando com o anterior. */
  passar(n, fim = false) {
    for (const c of this.corpos) { if (c.atual === n) continue; const clip = c.m.clipes[n]; if (!clip) continue; const a = c.misto.clipAction(clip), uma = n === 'morrer' || n === 'dano' || /^at/.test(n); a.reset(); a.setLoop(uma ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.time = fim ? clip.duration : uma ? 0 : (this.t + c.desloca) % clip.duration; a.play(); if (c.acao && c.acao !== a) c.acao.crossFadeTo(a, fim ? 0 : uma ? .1 : .2, false); c.acao = a; c.atual = n; }
  }
  tocar(nome, aoAcertar) {
    if (this.ret) return this.ret.tocar(nome, aoAcertar);
    const tipo = nome === 'dano' || nome === 'esquiva' ? nome : nome === 'curar' ? 'curar' : ['arco', 'besta', 'conjurar', 'arremesso'].includes(nome) ? 'longe' : 'ataque';
    const op = tipo === 'ataque' ? (this.tem('atacar2') && Math.random() < .35 ? 'atacar2' : 'atacar') : tipo === 'longe' ? (this.tem('atirar') ? 'atirar' : 'atacar') : tipo === 'dano' ? 'dano' : null, tem = op && this.tem(op), bruto = tem ? this.corpos[0].m.clipes[op].duration : 0;
    const dur = tem ? Math.min(1.15, Math.max(tipo === 'dano' ? .4 : .6, bruto)) : tipo === 'curar' ? 1.1 : tipo === 'dano' || tipo === 'esquiva' ? .5 : .75;
    return new Promise((fim) => { this.clipe?.fim(); this.clipe = { tipo, op: tem ? op : null, t: 0, dur, vel: tem ? bruto / dur : 1, hit: tipo === 'dano' || tipo === 'esquiva' ? 0 : dur * (tem ? this.def.hit || .45 : .45), ao: aoAcertar, feito: false, fim }; if (tem) { for (const c of this.corpos) if (c.atual === op) c.atual = null; this.passar(op); } });
  }
  atualizar(dt, az = 0) {
    this.t += dt; if (this.ret) { const r = this.ret; r.andando = this.andando; r.caido = this.caido; r.alvoAngulo = this.alvoAngulo; r.atualizar(dt, az); this.angulo = r.angulo; return; }
    const q = this.clipe, d = this.def; let x = 0, z = 0, y = 0, inc = 0, lado = 0, cor = 1, alta = 1;
    if (q) {
      q.t += dt; const f = Math.min(1, q.t / q.dur), s = Math.sin(PI * f), no = q.hit / q.dur, bote = f < no ? (f / no) ** 2 : 1 - (f - no) / (1 - no);
      if (q.tipo === 'ataque') { z = d.preso ? 0 : bote * (q.op ? .32 : .5); if (!q.op) { inc = d.preso ? 0 : .3 * bote - .18 * Math.sin(PI * Math.min(1, f * 2.2)) * (1 - bote); y = bote * .1; } }
      else if (q.tipo === 'longe') { z = -.08 * bote; if (!q.op) inc = -.14 * s; } else if (q.tipo === 'dano') { x = Math.sin(q.t * 42) * .05 * (1 - f); z = -.1 * s; if (!q.op) inc = -.2 * s; } else if (q.tipo === 'esquiva') { x = .32 * s; lado = -.2 * s; y = .12 * s; } else alta = 1 + .06 * s;
      if (!q.feito && q.t >= q.hit) { q.feito = true; q.ao?.(0); } if (f >= 1 && this.clipe === q) { this.clipe = null; q.fim(); }
    }
    // o que a malha toca agora
    let n = 'parado', vel = 1; if (this.caido) { n = 'morrer'; vel = 1; } else if (this.clipe?.op) { n = this.clipe.op; vel = this.clipe.vel; } else if (this.andando) { n = this.tem('correr') && !this.cfg.lento ? 'correr' : this.tem('andar') ? 'andar' : 'parado'; vel = n === 'parado' ? 1.8 : 1.15; }
    if (this.tem(n)) this.passar(n); else if (this.caido) vel = Math.max(0, 1 - this.queda * 1.4);
    this.queda = this.caido ? Math.min(1, this.queda + dt * 2.2) : Math.max(0, this.queda - dt * 3);
    if (!this.caido || this.queda < 1 || this.tem('morrer')) for (const c of this.corpos) c.misto.update(dt * vel);
    if (this.degolado) this.degolado.scale.setScalar(.001);
    const cai = this.queda * this.queda, voa = d.voo ? d.voo * (1 - cai) + Math.sin(this.t * 2.6) * .05 * (1 - cai) : 0;
    if (this.andando && !this.tem('andar') && !d.voo) y += Math.abs(Math.sin(this.t * 9)) * .08;
    if (!this.tem('morrer') && cai) { if (d.preso) alta *= 1 - cai * .9; else { lado = cai * PI * .48; y += cai * d.alt * .28; } }   // sem animação de morte, tomba de lado
    let g = this.alvoAngulo - this.angulo; g = Math.atan2(Math.sin(g), Math.cos(g)); this.angulo += g * (1 - Math.exp(-dt * 10)); this.giro.rotation.y = this.angulo;
    const m = dt ? Math.min(1, dt * 18) : 1; this.pose.x += (x - this.pose.x) * m; this.pose.z += (z - this.pose.z) * m; this.fig.position.set(this.pose.x, y + voa, this.pose.z); this.fig.rotation.set(inc, 0, lado); this.fig.scale.set(1, alta, 1);
  }
}
