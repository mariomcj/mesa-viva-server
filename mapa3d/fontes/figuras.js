// De quem está na luta para o corpo no mapa: a aparência de cada um e a peça com o retrato, para as criaturas sem modelo.
import * as THREE from 'three';
import { CRIATURAS } from './criaturas.js';
import { RACAS, CLASSES, CORES_CABELO, CORES_ROUPA, temRacas } from './modelos.js';

const PI = Math.PI;
/** Número fixo tirado do id: a mesma pessoa tem sempre a mesma aparência. */
export function sorteDe(id) { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (n) => { h = Math.imul(h ^ (h >>> 13), 1274126177) + 1 | 0; return Math.abs(h ^ (h >>> 16)) % n; }; }

/** Configuração do corpo, ou null quando a criatura vira a peça com o retrato. */
export function corpoDe(f, id, heroi) {
  if (f && f.criatura && CRIATURAS[f.criatura]) return { criatura: f.criatura, base: 'garras', cor: f.cor, brilho: f.brilho, vidro: !!f.vidro, arde: !!f.arde, grupo: f.grupo, semCabeca: !!f.semCabeca, lento: !!f.lento, escala: f.escala || 1 };
  if (!f || !RACAS[f.raca]) return null; const R = RACAS[f.raca], s = sorteDe(id); if (R.bicho && !temRacas()) return null;
  const classe = CLASSES[f.classe] || f.classe === 'bruto' ? f.classe : 'guerreiro', sexo = f.sexo === 'F' && classe !== 'bruto' ? 'F' : 'M', de = (l, i) => l[Math.min(l.length - 1, i)];
  if (R.bicho) return { raca: f.raca, sexo: 'M', classe, arma: f.corpo || 'garras', pele: de(R.peles, s(R.peles.length)), base: f.corpo || 'garras', longe: f.distancia, efeito: f.efeito, escala: f.escala || 1 };
  const peles = R.peles, iPele = f.linhagem ? { fogo: 0, raio: 1, veneno: 2, luz: 3, gelo: 4, sombra: 5 }[f.linhagem] ?? 0 : f.pele ?? (heroi ? s(Math.min(3, peles.length)) : s(peles.length));
  const barba = sexo === 'F' ? 'nenhuma' : f.barba || R.barba || ['nenhuma', 'curta', 'nenhuma', 'curta', 'longa'][s(5)], cabelo = f.cabelo || (f.raca === 'orc' ? 'raca' : sexo === 'F' ? ['longo', 'coques', 'longo'][s(3)] : ['curto', 'raspado', 'curto', 'longo'][s(4)]);
  const roupa = heroi || !CLASSES[classe] ? CORES_ROUPA[s(CORES_ROUPA.length)] : ['#33363d', '#5b2f2a', '#3b4636', '#4a3b2c', '#3d2f4d'][s(5)];
  const c = { raca: f.raca, sexo, classe, pele: f.mumia ? '#c9b78c' : f.zumbi ? '#8d9b7a' : f.palido ? '#d9d3cf' : de(peles, iPele), cabelo, corCabelo: f.corCabelo || (f.zumbi ? '#3a352c' : CORES_CABELO[s(f.raca === 'elfo' ? 7 : 6)]), barba, roupa: heroi && s(2) ? CLASSES[classe].roupa : roupa, cabeca: classe === 'guerreiro' ? !!f.elmo : classe !== 'bruto' && (heroi || s(3) > 0), escudo: !!f.escudo, efeito: f.efeito, oco: !!f.oco, manto: !!f.manto, coroa: !!f.coroa, olhos: f.olhos,
    arma: f.corpo || 'espada', base: f.corpo || 'espada', longe: f.distancia, nomes: f.nomes, tipoEscudo: f.tipoEscudo, raridades: heroi ? f.raridades : undefined, escala: f.escala || 1 };
  // o que o jogador escolheu na ficha entra por cima: o automático dos outros itens não muda (o sorteio é em sequência)
  const e = f.escolhas; if (e && heroi) { for (const k of ['cabelo', 'corCabelo', 'barba', 'roupa']) if (e[k]) c[k] = e[k]; if (Number.isInteger(e.pele) && !f.linhagem) c.pele = de(peles, e.pele); if (e.adorno === false) c.cabeca = false; }
  return c;
}

// ── peça com o retrato: um medalhão em pé numa base, como as miniaturas de papel ──
const materiais = new Map();
const mat = (cor, o = {}) => { const k = cor + JSON.stringify(o); if (!materiais.has(k)) { const m = new THREE.MeshStandardMaterial({ color: cor, roughness: .6, ...o }); m.defines.FIGURA = ''; materiais.set(k, m); } return materiais.get(k); };
let gBase, gAro, gDisco;
function pintar(c, nome, img, heroi) {
  const g = c.getContext('2d'), n = c.width; g.clearRect(0, 0, n, n); g.fillStyle = heroi ? '#22323b' : '#3a1d1a'; g.fillRect(0, 0, n, n);
  if (img) { const k = Math.max(n / img.width, n / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (n - w) / 2, (n - h) * .3, w, h); return; }
  const p = String(nome || '?').trim().split(/\s+/), t = ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); g.fillStyle = '#f3ead8'; g.font = `800 ${n * .42}px "Alegreya Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, n / 2, n * .53);
}
export class Retrato {
  constructor({ nome, url, heroi, escala = 1 }) {
    gBase ||= new THREE.CylinderGeometry(.34, .4, .09, 24); gAro ||= new THREE.TorusGeometry(.44, .045, 8, 36); gDisco ||= new THREE.CircleGeometry(.43, 36);
    this.raiz = new THREE.Group(); this.giro = new THREE.Group(); this.raiz.add(this.giro); this.raiz.scale.setScalar(escala); this.nome = nome; this.heroi = heroi;
    this.c = document.createElement('canvas'); this.c.width = this.c.height = 256; pintar(this.c, nome, null, heroi); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const cor = heroi ? '#4f8fae' : '#a8433a', b = new THREE.Mesh(gBase, mat('#2b2320')); b.position.y = .045; this.corpo = new THREE.Group(); this.corpo.position.y = .09;
    this.face = new THREE.MeshStandardMaterial({ map: this.tex, roughness: .7, emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: .22 }); this.face.defines.FIGURA = '';
    const a = new THREE.Mesh(gAro, mat(cor, { metalness: .5, roughness: .35 })), d = new THREE.Mesh(gDisco, this.face), v = new THREE.Mesh(gDisco, mat('#2b2320')); v.rotation.y = PI; v.position.z = -.012; a.position.y = d.position.y = v.position.y = .5; this.corpo.add(a, d, v); for (const o of [b, a, d]) o.castShadow = o.receiveShadow = true; d.receiveShadow = false;
    this.giro.add(b, this.corpo); this.p = { alt: 1.05 * escala, larg: 1 }; this.pose = { x: 0, z: 0 }; this.angulo = this.alvoAngulo = 0; this.andando = 0; this.caido = false; this.queda = 0; this.t = Math.random() * 9; this.acao = null; this.salto = 0; this.imagem(url);
  }
  imagem(url) {
    if (!url || url === this.url) return; this.url = url; const i = new Image(); if (/^https?:/.test(url)) i.crossOrigin = 'anonymous';
    i.onload = () => { if (this.url !== url) return; try { pintar(this.c, this.nome, i, this.heroi); this.c.getContext('2d').getImageData(0, 0, 1, 1); this.tex.needsUpdate = true; } catch { pintar(this.c, this.nome, null, this.heroi); } }; i.src = url;
  }
  virar(dx, dz) { if (dx || dz) this.alvoAngulo = Math.atan2(dx, dz); }
  empunhar3() {}
  impactos() { return 1; }
  tocar(nome, ao) { return new Promise((fim) => { this.acao?.fim(); this.acao = { nome, t: 0, dur: nome === 'dano' || nome === 'esquiva' ? .5 : .8, hit: nome === 'conjurar' ? .45 : .36, ao, fim, feito: false }; }); }
  atualizar(dt, az = 0) {
    this.t += dt; const a = this.acao; let z = 0, x = 0, inc = 0;
    if (a) { a.t += dt; const f = Math.min(1, a.t / a.dur), s = Math.sin(PI * f); if (a.nome === 'dano') { x = Math.sin(a.t * 45) * .07 * (1 - f); inc = -.25 * s; } else if (a.nome === 'esquiva') x = .32 * s; else if (a.nome === 'conjurar' || a.nome === 'curar') inc = .1 * s; else { z = .5 * s; inc = .35 * s; } if (!a.feito && a.t >= a.hit) { a.feito = true; a.ao?.(0); } if (f >= 1) { this.acao = null; a.fim(); } }
    this.queda += ((this.caido ? 1 : 0) - this.queda) * Math.min(1, dt * 7); this.salto = this.andando ? Math.abs(Math.sin(this.t * 9)) * .16 : this.salto * Math.exp(-dt * 12);
    this.pose.x = x; this.pose.z = z; let d = this.alvoAngulo - this.angulo; d = Math.atan2(Math.sin(d), Math.cos(d)); this.angulo += d * (1 - Math.exp(-dt * 11));
    // o medalhão olha para a câmera; o avanço vai na direção do alvo
    this.giro.position.set(Math.sin(this.angulo) * z + Math.cos(this.angulo) * x, this.salto, Math.cos(this.angulo) * z - Math.sin(this.angulo) * x); this.giro.rotation.y = az; this.corpo.rotation.x = -.22 - this.queda * 1.25 + inc * .5; this.corpo.rotation.z = Math.sin(this.t * 1.7) * .015;
  }
  soltar() { this.acao?.fim(); this.acao = null; this.tex.dispose(); this.face.dispose(); }
}
