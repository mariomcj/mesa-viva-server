// Prévia do personagem na ficha (public/mapa3d/previa.html): um só corpo num pedestal, com as mesmas peças do mapa.
// Arrastar para o lado gira; tocar mostra o golpe da arma. Baixa só os personagens, sem o cenário.
import * as THREE from 'three';
import { carregar, imagensProntas, comArte, Personagem, GOLPE_DA_ARMA } from './modelos.js';
import { corpoDe } from './figuras.js';
import { andarAura } from './aura.js';

const PI = Math.PI;
export function criarPrevia(caixa, { calmo = false, aoPronto = () => {}, aoAndar = () => {}, aoFalhar = () => {} } = {}) {
  const tela = document.createElement('canvas'); tela.className = 'm3Tela'; caixa.append(tela);
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true }); render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.toneMapping = THREE.ACESFilmicToneMapping; render.toneMappingExposure = 1.12;
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .5, 40), palco = new THREE.Group(); cena.add(palco);
  const sol = new THREE.DirectionalLight('#ffe9d0', 3.5), contra = new THREE.DirectionalLight('#8cb8f0', 3.2), quente = new THREE.DirectionalLight('#ffdcc0', 1); sol.position.set(2.6, 4.4, 3.2); contra.position.set(-3, 3, -4); quente.position.set(3.6, 1.6, -2.6); sol.castShadow = true; sol.shadow.mapSize.setScalar(2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .012; Object.assign(sol.shadow.camera, { left: -1.8, right: 1.8, top: 2.8, bottom: -1, near: .5, far: 14 });
  cena.add(new THREE.HemisphereLight('#d3e0ea', '#6a5442', .75), sol, contra, quente);
  // estúdio: painéis de luz que aparecem refletidos no metal
  const pm = new THREE.PMREMGenerator(render), ceu = new THREE.Scene(), bola = new THREE.SphereGeometry(10, 32, 20), cores = [], cor = new THREE.Color(), alto = new THREE.Color('#5d6f86'), meio = new THREE.Color('#4a4b50'), baixo = new THREE.Color('#2a2829'); for (let i = 0; i < bola.attributes.position.count; i++) { const y = bola.attributes.position.getY(i) / 10; cor.copy(meio).lerp(y > 0 ? alto : baixo, Math.abs(y) ** .7); cores.push(cor.r, cor.g, cor.b); }
  bola.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3)); ceu.add(new THREE.Mesh(bola, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, l, a, c, f] of [[5, 5, 5, 3.4, 4.5, '#fff0dc', 8.5], [-7, 2.5, 3, 1.4, 6, '#a9cdf5', 5], [-4, 4, -7, 4, 3, '#8fbcf0', 7], [6, 1, -5, 1.2, 6, '#ffcfa0', 4], [0, 9, 0, 5, 5, '#e6eefb', 3], [1, -1, 8, 7, 1, '#b8bcc6', 1.2], [2.6, 2.2, 8, 2.4, 6, '#dfe7f2', 2.4], [-3.6, 1.2, 8, 1.2, 6, '#c9d6e8', 1.6]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); ceu.add(o); }
  const env = pm.fromScene(ceu, .015).texture; cena.environment = env; cena.environmentIntensity = 1.45;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.72, .8, .12, 48), new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: .85 })), aro = new THREE.Mesh(new THREE.TorusGeometry(.72, .022, 8, 56).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .6, roughness: .35 })); base.position.y = -.06; base.receiveShadow = true; palco.add(base, aro);

  let p = null, arte = null, ultimo = null, chave = '', pronto = false, morto = false, visivel = true, pedido = 0, antes = 0, larg = 0, alt = 0, giro = -.45, quer = -.45, mexeu = false, cima = 1.6, cimaQuer = 1.6, tempo = 0;
  function vestir(o) {
    ultimo = o; if (!pronto || morto) return; const k = JSON.stringify([o.id, o.figura]); if (k === chave) return;
    const cfg = corpoDe(o.figura, o.id, true); if (!cfg || cfg.criatura) return; chave = k; const c = comArte(cfg, 'completa'); if (p) p.trocar(c); else { p = new Personagem(c); palco.add(p.raiz); } p.descanso = true;   // em pé e à vontade: dá para ver o rosto
    if (o.figura.prefere === 'distancia' && cfg.longe) p.empunhar3(cfg.longe); arte = p.detalhar('completa').catch((e) => console.error(e)); cimaQuer = p.p.alt; if (!mexeu && antes === 0) cima = cimaQuer; p.atualizar(0);
  }
  function medir() { const l = caixa.clientWidth, a = caixa.clientHeight; if (l < 20 || a < 20 || (l === larg && a === alt)) return; larg = l; alt = a; render.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); render.setSize(l, a, false); camera.aspect = l / a; camera.updateProjectionMatrix(); }
  function passo(dt) {
    medir(); andarAura(tempo += dt, calmo); if (!mexeu && !calmo) quer += dt * .35; const m = 1 - Math.exp(-dt * 10); giro += (quer - giro) * m; cima += (cimaQuer - cima) * m; palco.rotation.y = giro;
    if (p) p.atualizar(calmo && !p.clipe ? 0 : dt, 0);
    // enche a altura do quadro com o personagem (os baixinhos também), com folga para o chapéu e a arma
    const k = cima / 1.58, meia = Math.max(cima * .75, .8 * k / Math.max(.3, camera.aspect)), d = meia / Math.tan(camera.fov * PI / 360), y = cima * .575; base.scale.set(k, 1, k); aro.scale.set(k, 1, k); camera.position.set(0, y + d * .1, d); camera.lookAt(0, y, 0); render.render(cena, camera);
  }
  function quadro(agora) { pedido = 0; if (morto || !visivel || !pronto) return; pedido = requestAnimationFrame(quadro); if (document.hidden) { antes = 0; return; } if (antes && agora - antes < 26 && !dedo) return; const dt = antes ? Math.min(.06, (agora - antes) / 1000) : .016; antes = agora; try { passo(dt); } catch (e) { console.error(e); aoFalhar('erro'); } }
  const golpear = () => { if (p && !p.clipe) p.tocar(GOLPE_DA_ARMA[p.arma] || 'golpe'); };

  let dedo = null; const baixa = (e) => { dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, andou: 0, t: performance.now() }; try { caixa.setPointerCapture(e.pointerId); } catch {} }, move = (e) => { if (!dedo || e.pointerId !== dedo.id) return; const dx = e.clientX - dedo.x; dedo.x = e.clientX; dedo.andou += Math.abs(dx); if (dedo.andou > 8) { mexeu = true; quer += dx * .012; } }, solta = (e) => { if (!dedo || e.pointerId !== dedo.id) return; const toque = dedo.andou <= 8 && e.type === 'pointerup' && performance.now() - dedo.t < 500; dedo = null; if (toque) golpear(); };
  caixa.addEventListener('pointerdown', baixa); caixa.addEventListener('pointermove', move); caixa.addEventListener('pointerup', solta); caixa.addEventListener('pointercancel', solta);
  tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!morto) aoFalhar('contexto'); });
  carregar(aoAndar).then(async () => { if (morto) return; pronto = true; if (ultimo) vestir(ultimo); await Promise.race([Promise.all([imagensProntas(), arte]), new Promise((r) => setTimeout(r, 6000))]); if (morto) return; aoPronto(); pedido ||= requestAnimationFrame(quadro); }).catch((e) => { console.error(e); if (!morto) aoFalhar('carga'); });
  return { vestir, golpear, visivel(sim) { visivel = !!sim; antes = 0; if (visivel && pronto && !pedido && !morto) pedido = requestAnimationFrame(quadro); },
    soltar() { if (morto) return; morto = true; cancelAnimationFrame(pedido); p?.soltar(); env.dispose(); pm.dispose(); render.dispose(); render.forceContextLoss?.(); tela.remove(); },
    teste: { passo, girar: (g) => { mexeu = true; quer = giro = g; }, get p() { return p; } } };
}
