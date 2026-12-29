// O companheiro do jogador: anda ao lado do dono, escolhe um canto livre perto dele e espera quando a pessoa para.
// É só para ver: não ocupa casa, não entra na luta e não recebe toque. Brilha na cor da raridade dele.
import * as THREE from 'three';
import { Criatura, CRIATURAS } from './criaturas.js';
import { Bicho, temBicho } from './bichos.js';
import { RARIDADE, auraDaPele } from './aura.js';

const PI = Math.PI;
// bichos que já têm modelo entre as criaturas, em tamanho de companhia. sobe: altura extra de quem voa.
const DE_MODELO = { cao: { tam: .72 }, lobo: { tam: .66 }, raposa: { tam: .85 }, rato: { tam: .72 }, sapo: { tam: .5 }, cobra: { tam: .5 }, cavalo: { tam: .62 }, morcego: { tam: .6, sobe: .3 }, robo: { tam: .6 }, drone: { tam: .5, sobe: .55 } };
const LUZ = { fatuo: { alt: .95, cor: '#8fd8ff' }, fada: { alt: .72 } };
export const temCompanheiro = (n) => !!DE_MODELO[n] || n === 'fatuo' || temBicho(n);

let texLuz;
function brilhoRedondo() {
  if (texLuz) return texLuz; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.55)'); d.addColorStop(.6, 'rgba(255,255,255,.13)'); d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64); texLuz = new THREE.CanvasTexture(c); texLuz.colorSpace = THREE.SRGBColorSpace; return texLuz;
}
const luz = (cor, tam, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoRedondo(), color: cor, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(tam); return s; };
/** Fogo-fátuo: uma chama solta no ar, com o miolo claro. */
class Fatuo {
  constructor(cor) { this.raiz = new THREE.Group(); this.l = [luz(cor, .8, .2), luz(cor, .36, .6), luz('#ffffff', .13, .5), luz(cor, .2, .4), luz(cor, .13, .3)]; this.raiz.add(...this.l); this.t = Math.random() * 9; this.alt = .3; }
  pose({ dt }) { this.t += dt; const t = this.t, [a, b, c, d, e] = this.l; a.scale.setScalar(.8 + Math.sin(t * 3) * .06); b.scale.set(.34 + Math.sin(t * 9) * .02, .44 + Math.sin(t * 11) * .05, 1); b.position.y = .03; c.position.y = -.01; d.position.set(Math.sin(t * 5) * .03, .17 + Math.sin(t * 7) * .02, 0); e.position.set(Math.sin(t * 4 + 1) * .05, .27 + Math.sin(t * 6) * .03, 0); }
  soltar() { for (const s of this.l) s.material.dispose(); }
}

const LADOS = Array.from({ length: 8 }, (_, i) => [Math.sin(i * PI / 4), Math.cos(i * PI / 4)]);
export class Companheiro {
  /** dados: { bicho, cor?, raridade? }; dono: a entrada de quem ele acompanha (posição, giro e se está caído). */
  constructor(dados, dono, fx) {
    this.d = dados; this.dono = dono; this.fx = fx; this.raiz = new THREE.Group(); this.pos = new THREE.Vector3(); this.vai = new THREE.Vector3(); this.lado = -1; this.prox = 0; this.angulo = dono.p.alvoAngulo || 0; this.voo = this.anda = this.triste = 0; this.t = Math.random() * 9;
    const { bicho, cor, raridade } = dados, M = DE_MODELO[bicho]; this.voa = LUZ[bicho]?.alt || 0; this.ave = false;
    if (M) { this.c = new Criatura({ criatura: bicho, cor, companhia: true }, { nome: '', heroi: true, aoMontar: (l) => { for (const o of l) auraDaPele(o, raridade, .006); } }); this.c.raiz.scale.setScalar(M.tam); this.c.raiz.position.y = M.sobe || 0; this.raiz.add(this.c.raiz); this.paira = !!CRIATURAS[bicho].voo; }
    else if (bicho === 'fatuo') { this.b = new Fatuo(RARIDADE[raridade]?.[0] || cor || LUZ.fatuo.cor); this.raiz.add(this.b.raiz); this.paira = true; }
    else { this.b = new Bicho(bicho, cor); this.ave = this.b.m.tipo === 'ave'; this.paira = !!this.voa; this.raiz.add(this.b.raiz); auraDaPele(this.b.malha, raridade, .005); if (bicho === 'fada') { this.brilho = luz(RARIDADE[raridade]?.[0] || '#bfe9ff', .8, .3); this.brilho.position.y = .24; this.raiz.add(this.brilho); } }
    dono.g.add(this.raiz);
  }
  /** Escolhe, entre os oito cantos em volta do dono, o mais livre; o atual tem preferência, para ele não ficar trocando. */
  escolher(mapa, gente, az) {
    const g = this.dono.g.position, longe = this.dono.p.caido ? .72 : .54, an = this.dono.p.alvoAngulo; let melhor = 1e9, qual = this.lado;
    LADOS.forEach(([x, z], i) => { const px = g.x + x * longe, pz = g.z + z * longe, c = mapa.casa({ x: g.x + x * .75, z: g.z + z * .75 }), fora = c.x < 0 || c.y < 0 || c.x >= mapa.C || c.y >= mapa.L; let nota = i === this.lado ? -.7 : 0;
      if (fora || mapa.custo(c.x, c.y) === Infinity) nota += 3; else if (Math.abs(mapa.alturaEm(px, pz) - g.y) > .3) nota += 2.5; if (!fora && mapa.tipo(c.x, c.y) === 'cobertura') nota += 1;
      for (const o of gente.values()) if (o !== this.dono && o.g.visible) { const d = Math.hypot(o.g.position.x - px, o.g.position.z - pz); if (d < .75) nota += (.75 - d) * 5; if (o.c) { const q = Math.hypot(o.c.pos.x - px, o.c.pos.z - pz); if (q < .5) nota += (.5 - q) * 4; } }
      const frente = Math.sin(an) * x + Math.cos(an) * z, atras = -(Math.sin(az) * x + Math.cos(az) * z); nota += Math.max(0, frente) * 1.5 + Math.max(0, -frente - .4) * .5 + Math.max(0, atras) * .8; if (nota < melhor) { melhor = nota; qual = i; } });   // nem na frente do golpe, nem escondido atrás do dono
    this.lado = qual;
  }
  atualizar(dt, { mapa, gente, az = 0, calmo = false, efeitos = true }) {
    const D = this.dono, g = D.g.position; this.t += dt; if ((this.prox -= dt) <= 0) { this.prox = .45; this.escolher(mapa, gente, az); }
    const [lx, lz] = LADOS[this.lado], longe = D.p.caido ? .72 : .54; this.vai.set(g.x + lx * longe, 0, g.z + lz * longe);
    const dx = this.vai.x - this.pos.x, dz = this.vai.z - this.pos.z, d = Math.hypot(dx, dz); let vel = 0;
    if (!this.nasceu || d > 2.6) { this.pos.set(this.vai.x, 0, this.vai.z); this.nasceu = true; this.angulo = D.p.alvoAngulo; }     // chegou agora ou o dono se teletransportou
    else if (d > .02) { vel = Math.min(d / Math.max(dt, .001), Math.min(5.2, .5 + d * 4.6)); this.pos.x += dx / d * vel * dt; this.pos.z += dz / d * vel * dt; }
    const corre = vel > .35 ? 1 : 0, m = (k) => 1 - Math.exp(-dt * k); this.anda += (corre - this.anda) * m(9); this.voo += ((this.ave && (vel > .9 || d > .5) ? 1 : 0) - this.voo) * m(this.ave && corre ? 7 : 3.2); this.triste += ((D.p.caido ? 1 : 0) - this.triste) * m(3);
    const quer = corre ? Math.atan2(dx, dz) : D.p.caido ? Math.atan2(g.x - this.pos.x, g.z - this.pos.z) : D.p.alvoAngulo; let v = quer - this.angulo; v = Math.atan2(Math.sin(v), Math.cos(v)); this.angulo += v * m(8);
    const chao = mapa.alturaEm(this.pos.x, this.pos.z), y = this.voa ? this.voa * (1 - this.triste * .5) + (calmo ? 0 : Math.sin(this.t * 2.1) * .05) : this.voo * .62; this.pos.y = Math.abs(chao - g.y) > .6 ? g.y : chao;
    this.raiz.position.set(this.pos.x - g.x, this.pos.y - g.y + y, this.pos.z - g.z);
    const parado = calmo && !corre && this.anda < .02 && this.voo < .02 && Math.abs(v) < .01 && (this.triste < .02 || this.triste > .98) && this.jaPosou;
    if (this.c) { this.c.andando = corre; this.c.alvoAngulo = this.angulo; this.c.atualizar(parado ? 0 : dt, az); this.c.angulo = this.angulo; }
    else { this.b.raiz.rotation.y = this.angulo; if (!parado) this.b.pose({ dt, anda: this.anda, voo: this.voo, triste: this.triste, calmo }); this.jaPosou = true; }
    if (this.brilho) this.brilho.visible = efeitos;
    if (efeitos && !calmo && (this.d.bicho === 'fatuo' || this.d.bicho === 'fada') && Math.random() < dt * 5) this.fx.fagulhas(new THREE.Vector3(this.pos.x, this.pos.y + y + .1, this.pos.z), 1, [RARIDADE[this.d.raridade]?.[0] || LUZ.fatuo.cor, '#ffffff'], { vel: .1, sobe: -.05, peso: .15, raio: .1, vida: 1, tam: .06 });
  }
  soltar() { this.raiz.removeFromParent(); this.c?.soltar(); this.b?.soltar(); this.brilho?.material.dispose(); }
}
