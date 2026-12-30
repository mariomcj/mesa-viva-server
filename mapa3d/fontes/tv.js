// Mapa 3D da projeção na TV e do combate no app (app.html liga o toque e o modo leve): recebe o mesmo estado que a vista de cima e mostra a luta com personagens, cenário e ambiente.
// A página (projecao.html) diz o que aconteceu; aqui só se desenha. Nada neste arquivo muda regra.
import './antigos.js';
import * as THREE from 'three';
import { Personagem, carregar, imagensProntas, comArte, soltarArte, GOLPE_DA_ARMA } from './modelos.js';
import { CLIMAS, criarClima, U as UC } from './clima.js';
import { carregarCenario, cenarioPronto, montarMapa, vista3d } from './cenario.js';
import { criarEfeitos } from './efeitos.js';
import { criarChao } from './chao.js';
import { corpoDe, Retrato } from './figuras.js';
import { Criatura } from './criaturas.js';
import { criarToque } from './toque.js';
import { criarPrevia } from './previa.js';
import { Companheiro, temCompanheiro } from './companheiro.js';
import { LUZ, criarLuz, estadoDaMasmorra, criarDedo } from './masmorra.js';
import { andarAura, ligarAura, RARIDADE } from './aura.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TIPOS = ['obstaculo', 'cobertura', 'dificil', 'agua', 'abismo', 'alto'];
const CORPO = new Set(['lamina', 'pesada', 'estocada', 'chicote', 'punho', 'garra', 'mordida', 'giro', 'toque']), INCLINA = [.74, .82, .9, .98, 1.05];   // do mais deitado ao mais de cima: usa o que melhor enche o espaço livre
const PALETA = { fogo: ['#ff6a1a', '#ffc04a', '#fff3c8'], gelo: ['#5fb8f0', '#b8e6ff', '#ffffff'], raio: ['#ffd84a', '#fff3a8', '#ffffff'], veneno: ['#6fb83a', '#b6e86a', '#efffd0'], luz: ['#ffd98a', '#fff1c4', '#ffffff'], sombra: ['#7a4fc4', '#b48af0', '#eadcff'], '': ['#5aa6e0', '#a9dcff', '#ffffff'] };
let carga = null;
const jaChegaram = new Set();      // lutas cuja chegada já foi mostrada: abrir o 3D de novo não repete
const inteiro = (v, p = 0) => (Number.isFinite(+v) ? Math.round(+v) : p);

function pode() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch { return false; } }

function criar(caixa, { calmo = false, efeitos = true, aoPronto = () => {}, aoAndar = () => {}, aoFalhar = () => {}, leve = false, aoTocar = null, passeio = false } = {}) {
  const tela = document.createElement('canvas'), vinheta = document.createElement('div'), rotulos = document.createElement('div'); tela.className = 'm3Tela'; vinheta.className = 'm3Vinheta'; rotulos.className = 'm3Rotulos'; caixa.append(tela, vinheta, rotulos);
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
  render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.toneMapping = THREE.ACESFilmicToneMapping;
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .5, 160); camera.rotation.order = 'YXZ';
  const ambiente = new THREE.HemisphereLight('#cfe0ee', '#5a4636', 1.5), sol = new THREE.DirectionalLight('#ffe9cc', 3), contra = new THREE.DirectionalLight('#7fb6d8', .6), lanterna = new THREE.PointLight('#ffb067', 0, 7.5, 1.5), clarao = new THREE.PointLight('#ffb060', 0, 10, 1.5), doChao = [0, 1].map(() => new THREE.PointLight('#ff8a3c', 0, 8, 1.6));
  sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 1024 : 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .02; contra.position.set(6, 5, -7); cena.add(ambiente, sol, contra, lanterna, clarao, ...doChao);
  const clima = criarClima({ cena, render, luzes: { ambiente, sol, contra, grupo: lanterna }, mao: leve, aoVinheta: (v) => { v = (leve ? v * .6 : v).toFixed(2); if (v !== vinheta.style.opacity) vinheta.style.opacity = v; } });
  const fx = criarEfeitos(cena), chao = criarChao({ cena, luzes: doChao, fx });

  let mapa = null, qualMapa = '', ultimo = null, pronto = false, visivel = true, morto = false, gente = new Map(), vez = '', olhar = null, zoomQuer = 1, tremor = 0, comEfeitos = efeitos, nivel = 0, cantos = [], reserva = { t: 0, r: 0, b: 0, l: 0 }; const mao = { zoom: 1, c: V() };
  chao.efeitos(comEfeitos); ligarAura(comEfeitos);

  // ── marcas no chão ──
  const quad = new THREE.PlaneGeometry(.94, .94).rotateX(-PI / 2), marcas = [];
  function marcar(casas, cor, dur) {
    const l = casas.filter((c) => dentro(c.x, c.y) && mapa.tipo(c.x, c.y) !== 'obstaculo' && mapa.tipo(c.x, c.y) !== 'abismo').slice(0, 200); if (!l.length) return () => {};
    const o = new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -5 }), l.length), m = new THREE.Matrix4(); l.forEach((c, i) => { const p = mapa.centro(c.x, c.y); o.setMatrixAt(i, m.makeTranslation(p.x, p.y + .05, p.z)); }); o.frustumCulled = false; o.renderOrder = 4; cena.add(o);
    const k = { o, t: 0, dur }; marcas.push(k); return () => { k.dur = Math.min(k.dur, k.t + .35); };
  }
  const anel = (cor, r) => { const o = new THREE.Mesh(new THREE.RingGeometry(r, r + .08, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .95, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -6 })); o.visible = false; o.renderOrder = 4; cena.add(o); return o; }, anelVez = anel('#ffc552', .42), anelAlvo = anel('#ff6a55', .42); let alvo = null;

  // ── visual detalhado: completo na TV, leve no celular e em luta cheia; aparelho que não aguenta fica com o simples ──
  let cheio = false; const visual = () => (nivel >= (leve ? 2 : 3) ? null : leve || nivel || cheio ? 'leve' : 'completa');
  const detalhar = (e) => (e.p.detalhar ? (e.arte = e.p.detalhar(visual()).catch((x) => console.error(x))) : null);
  /** Troca o visual de todos, um de cada vez para não travar, e solta as imagens que ninguém mais usa. */
  let trocando = null; function revestir() { trocando = (trocando || Promise.resolve()).then(async () => { const v = visual(); for (const e of [...gente.values()]) { if (morto || visual() !== v) return; if (gente.has(e.id)) { await detalhar(e); await fx.espera(.12); vistos = 0; } } for (const n of ['completa', 'leve']) if (n !== v) soltarArte(n); }).catch((x) => console.error(x)); }

  // ── quem está no mapa ──
  const sombraGeo = new THREE.CircleGeometry(.36, 20).rotateX(-PI / 2), sombraMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false });
  const dentro = (x, y) => !!mapa && x >= 0 && y >= 0 && x < mapa.C && y < mapa.L, dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  function nascer(f) {
    const heroi = f.lado === 'pj', cfg = corpoDe(f.figura, f.id, heroi); let p, g = new THREE.Group();
    try { p = cfg?.criatura ? new Criatura(cfg, { nome: f.nome, url: f.imagem, heroi }) : cfg ? new Personagem(comArte(cfg, visual())) : new Retrato({ nome: f.nome, url: f.imagem, heroi, escala: f.figura?.escala || 1 }); } catch (e) { console.error(e); p = new Retrato({ nome: f.nome, url: f.imagem, heroi }); }
    const escala = cfg?.escala || 1; if (cfg && escala !== 1) p.raiz.scale.setScalar(escala); g.add(p.raiz);
    const s = new THREE.Mesh(sombraGeo, sombraMat); s.position.y = .01; s.scale.setScalar(p.p.larg * Math.min(1.4, Math.max(.8, p.p.alt * escala / 1.3))); g.add(s); g.position.copy(mapa.pes(f.x, f.y)); cena.add(g);
    const rot = document.createElement('div'), nome = document.createElement('span'), barra = document.createElement('i'), v = document.createElement('b'); rot.className = 'm3Rot ' + (heroi ? 'pj' : 'ini'); nome.textContent = f.nome; barra.append(v); rot.append(nome, barra); rotulos.append(rot);
    const e = { id: f.id, nome: f.nome, heroi, cfg, chave: JSON.stringify(f.figura || null), p, g, s, rot, barra: v, x: f.x, y: f.y, pv: f.pv, pvMax: f.pvMax, alt: p.p.alt * (cfg ? escala : 1), fila: Promise.resolve(), morto: 0, fogo: 0, opaco: 1 };
    p.virar(0, heroi && !passeia() ? -1 : 1); p.angulo = p.alvoAngulo; if (cfg && f.figura?.prefere === 'distancia' && cfg.longe) p.empunhar3(cfg.longe); p.caido = f.pv <= 0; if (p.caido) { p.tq = 9; if (!heroi) { e.morto = 9; g.visible = false; } } detalhar(e); return e;
  }
  /** Põe, troca ou tira o companheiro de quem joga, conforme a ficha. */
  function acompanhar(e, d) {
    const k = e.heroi && d && temCompanheiro(d.bicho) ? JSON.stringify(d) : ''; if (k === (e.cChave || '')) return; e.cChave = k; e.c?.soltar(); e.c = null;
    if (k) try { e.c = new Companheiro(d, e, fx); } catch (x) { console.error(x); }
  }
  function sumir(e) { gente.delete(e.id); e.c?.soltar(); cena.remove(e.g); e.p.soltar(); e.rot.remove(); }
  /** Caminho mais curto até a casa; sem caminho (empurrão, teletransporte), vai em linha reta. */
  function caminho(e, x, y, perto = 0) {
    const k = (a, b) => b * mapa.C + a, custo = new Map([[k(e.x, e.y), 0]]), de = new Map(), fila = [[0, e.x, e.y]], ocupada = new Set((passeia() ? [] : [...gente.values()]).filter((o) => o !== e && !o.p.caido).map((o) => k(o.x, o.y)));
    while (fila.length) { fila.sort((a, b) => b[0] - a[0]); const [c, a, b] = fila.pop(); if (c > custo.get(k(a, b))) continue; if (Math.max(Math.abs(a - x), Math.abs(b - y)) <= perto) { const l = []; let q = k(a, b); while (de.has(q)) { l.unshift([q % mapa.C, Math.floor(q / mapa.C)]); q = de.get(q); } return l; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = a + dx, n = b + dy; if (!dentro(m, n) || mapa.custo(m, n) === Infinity || (ocupada.has(k(m, n)) && !(m === x && n === y && !perto))) continue; if (dx && dy && (mapa.custo(m, b) === Infinity || mapa.custo(a, n) === Infinity)) continue; const s = c + mapa.custo(m, n) + (dx && dy ? .01 : 0); if (s < (custo.get(k(m, n)) ?? Infinity)) { custo.set(k(m, n), s); de.set(k(m, n), k(a, b)); fila.push([s, m, n]); } } }
    return null;
  }
  async function andar(e, x, y) {
    if ((e.x === x && e.y === y) || !dentro(x, y)) return; const l = e.p.caido ? null : caminho(e, x, y), passos = l && l.length ? l : [[x, y]], total = passos.length, pressa = Math.min(1, (passeia() ? 24 : 7) / Math.max(1, total)); e.p.andando = e.p.caido ? 0 : 1;
    for (const [a, b] of passos) { if (!dentro(a, b)) return; const de = e.g.position.clone(), ate = mapa.pes(a, b); if (!e.p.caido) e.p.virar(ate.x - de.x, ate.z - de.z); e.x = a; e.y = b; if (chao.tipoEm(a, b) === 'fogo' && comEfeitos) e.fogo = Math.max(e.fogo, .5); await fx.anima(Math.max(.05, Math.min(1.1, de.distanceTo(ate) * .26 * (mapa.custo(a, b) > 1 ? 1.25 : 1) * pressa)), (f) => e.g.position.lerpVectors(de, ate, f)); if (!gente.has(e.id)) return; }
    e.p.andando = 0;
  }
  let pressa = false;      // chegou um golpe com gente ainda entrando: quem falta entra correndo
  /** Entra andando pela passagem do seu lado: de fora até a casa da entrada; dali, `andar` leva à casa de verdade. */
  function chegar(e, atraso) {
    const q = mapa.entrada(e.heroi ? 'pj' : 'ini'); if (!q || calmo || e.p.caido) return; const qualquer = mapa, x = q.x + (e.x > q.x ? 1 : 0), l = q.fora(x);
    e.x = x; e.y = q.y; e.g.position.copy(l[0]); e.p.virar(0, -q.s); e.p.angulo = e.p.alvoAngulo; e.rot.style.visibility = 'hidden'; e.chegando = true;
    emFila(e, async () => {
      for (let t = 0; t < atraso && !pressa; t += .1) await fx.espera(.1); e.p.andando = 1; const passos = [...l.slice(1), mapa.pes(x, q.y)];
      for (const ate of passos) { if (!gente.has(e.id) || mapa !== qualquer) return; const de = e.g.position.clone(); await fx.anima(Math.max(.05, de.distanceTo(ate) * (pressa ? .07 : .32)), (f) => e.g.position.lerpVectors(de, ate, f)); }
      e.p.andando = 0; e.chegando = false; e.rot.style.visibility = '';
    });
  }
  const emFila = (e, f) => (e.fila = e.fila.then(f).catch((x) => console.error(x)));
  const encarar = (a, b) => a.p.virar(b.g.position.x - a.g.position.x, b.g.position.z - a.g.position.z);
  const alturaDe = (e, k) => { const v = e.g.position.clone(); v.y += e.p.caido ? .25 : e.alt * k; return v; }, peito = (e) => alturaDe(e, .62), topo = (e) => alturaDe(e, 1.06);

  // ── estado da mesa ──
  // ── masmorra fora do combate: a planta cresce a cada sala, mas o grupo e a câmera continuam de onde estavam ──
  let base = '', luz = null, vistas = new Set(), salaAlvo = null; const foco = V(), focoAlvo = V(), tochasVivas = [];
  function luzesDaMasmorra(liga) { if (liga && !tochasVivas.length) for (let i = 0; i < (leve ? 2 : 4); i++) { const l = new THREE.PointLight('#ff9242', 0, 7, 1.6); tochasVivas.push(l); cena.add(l); } for (const l of tochasVivas) l.visible = liga; }
  function vestirMasmorra(e, novo) {
    const de = !novo && luz ? luz.dados().slice() : null; luz?.t.dispose(); if (novo) { vistas = new Set(e.mapa.planta.salas.map((s) => s.id)); }
    luz = criarLuz(e.mapa.planta, vistas); luz.copiar(de); LUZ.uLuz.value = luz.t; LUZ.uLuzT.value.set(...luz.tamanho); luzesDaMasmorra(true);
    sol.shadow.camera.left = sol.shadow.camera.bottom = -13; sol.shadow.camera.right = sol.shadow.camera.top = 13; sol.shadow.camera.updateProjectionMatrix();
  }
  /** Fora do combate (salas da masmorra ou o cenário do lugar): a câmera segue o grupo e ninguém disputa casa. */
  const passeia = () => !!mapa && !!(mapa.planta || mapa.aberta);
  /** Ao ar livre e nos lugares sem salas: a câmera fica no meio do grupo. */
  function passearFora(dt, ja) {
    const l = [...gente.values()]; if (!l.length) return; focoAlvo.set(0, 0, 0); for (const e of l) focoAlvo.add(e.g.position); focoAlvo.multiplyScalar(1 / l.length); focoAlvo.y = 0; focoAlvo.z -= leve ? 2.4 : 1.5; foco.lerp(focoAlvo, ja || calmo ? 1 : 1 - Math.exp(-dt * 2.2));
    cam.inc = .8; cam.az = 0; const k = Math.tan(camera.fov * PI / 360); cam.d = Math.max(10.4 / (2 * k) * .92, (leve ? 10.5 : 13) / (2 * k * camera.aspect));
  }
  const meioDaSala = (s) => mapa.centro(s.x, s.y).add(V((s.l - 1) / 2, 0, (s.a - 1) / 2));
  /** A cada quadro: a câmera vai com quem está na frente, a luz acende onde o grupo pisa e as tochas perto dele iluminam de verdade. */
  function passear(dt, ja) {
    const l = [...gente.values()], guia = l[0]; if (!guia || !salaAlvo) return; const c = mapa.casa(guia.g.position); luz.mirar(c.x, c.y); luz.andar(dt, ja);
    const s = mapa.planta.salaEm(c.x, c.y); focoAlvo.copy(guia.g.position); if (s && s.id === salaAlvo.id) focoAlvo.lerp(meioDaSala(s), guia.p.andando ? .5 : .85); focoAlvo.y = mapa.chao(c.x, c.y); foco.lerp(focoAlvo, ja || calmo ? 1 : 1 - Math.exp(-dt * 2.2));
    const perto = mapa.chamas.map((f) => [f, f.p.distanceToSquared(foco)]).filter((x) => x[0].forca && x[1] < 130 && acesa(x[0]) > .5).sort((a, b) => a[1] - b[1]);
    tochasVivas.forEach((t, i) => { const f = perto[i]?.[0]; if (!f) { t.intensity *= .9; return; } if (t.dona !== f) { t.dona = f; t.intensity = 0; t.position.copy(f.p); t.position.y += .45; } const q = f.forca * .8 * mapa.fogo * (calmo ? 1 : 1 + Math.sin(tempo * 11 + f.s) * .1); t.intensity += (q - t.intensity) * Math.min(1, dt * 4 + (ja ? 1 : 0)); });
    cam.inc = .92; cam.az = 0; const h = 10.6, w = leve ? 11 : 14, k = Math.tan(camera.fov * PI / 360); cam.d = Math.max(h / (2 * k) * .92, w / (2 * k * camera.aspect));
  }
  const acesa = (f) => { const c = mapa.casa(f.p); return luz.em(c.x, c.y); };

  /** Ao chegar a outro lugar a tela escurece e só volta quando o chão e as peças de lá já carregaram. */
  let corte = 0;
  function cortina() { const n = ++corte; for (const o of [tela, rotulos]) { o.style.transition = 'none'; o.style.opacity = 0; } Promise.race([Promise.all([cenarioPronto(), new Promise((r) => setTimeout(r, 250))]), new Promise((r) => setTimeout(r, 6000))]).then(() => { if (morto || n !== corte) return; for (const o of [tela, rotulos]) { o.style.transition = calmo ? 'none' : 'opacity .7s ease'; o.style.opacity = 1; } }); }
  function limparMapa(d) { const l = (Array.isArray(d.terreno) ? d.terreno : []).filter((t) => t && TIPOS.includes(t.tipo)).map((t) => ({ tipo: t.tipo, nome: String(t.nome || t.tipo), x: inteiro(t.x), y: inteiro(t.y), l: Math.max(1, inteiro(t.l, 1)), a: Math.max(1, inteiro(t.a, 1)) })); return { colunas: Math.min(40, Math.max(3, inteiro(d.colunas, 10))), linhas: Math.min(40, Math.max(3, inteiro(d.linhas, 14))), descricao: String(d.descricao || ''), lugar: d.lugar, terreno: l, ...(d.aberta ? { aberta: d.aberta } : {}), ...(d.planta ? { planta: d.planta, colunas: d.planta.C, linhas: d.planta.L } : {}) }; }
  function estado(e) { ultimo = e; if (pronto && !morto) desenhar(e); }
  function desenhar(e) {
    if (!e) return; let mapaNovo = false, veio = false;      // veio: o grupo chega a um lugar novo andando
    if (e.chave !== qualMapa) {
      const antesDele = !!qualMapa, planta = e.mapa.planta, livre = planta || e.mapa.aberta, continua = !!livre && e.base === base; veio = !!qualMapa && !!e.mapa.aberta && !continua && !calmo; base = livre ? e.base : '';
      if (!continua) fx.limpar(); if (!continua) for (const f of [...gente.values()]) sumir(f); for (const k of marcas.splice(0)) { cena.remove(k.o); k.o.dispose(); k.o.material.dispose(); } if (mapa) mapa.soltar(); qualMapa = e.chave; cheio = e.figuras.length > 8; olhar = null; alvo = null; cam.zoom = mao.zoom = 1; mao.c.set(0, 0, 0); sol.target.position.set(0, 0, 0); sol.target.updateMatrixWorld();
      mapa = montarMapa(limparMapa(e.mapa), render); cena.add(mapa.raiz); cena.environment = mapa.env; cantos = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0, .8].map((y) => V(x * (mapa.W / 2 + .3), y, z * (mapa.H / 2 + .3))))); for (const l of ['pj', 'ini']) { const q = mapa.entrada(l); if (q) for (const dx of [-.6, 1.6]) cantos.push(V(mapa.centro(q.x, 0).x + dx, .3, q.s * (mapa.H / 2 + 1.3))); }
      const r = Math.hypot(mapa.W, mapa.H) / 2 + 1.5; Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .5, far: 40 }); sol.shadow.camera.updateProjectionMatrix(); if (planta) vestirMasmorra(e, !continua); else { luzesDaMasmorra(false); luz?.t.dispose(); luz = null; if (livre) { Object.assign(sol.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 }); sol.shadow.camera.updateProjectionMatrix(); } } chao.mapa(mapa); medir(); toque?.mapaNovo(); if (livre && !continua && antesDele) cortina(); primeira = !continua; mapaNovo = !livre;
    }
    if (mapa.planta && salaAlvo && salaAlvo.id !== e.sala.id) { mao.zoom = 1; mao.c.set(0, 0, 0); }      // o grupo mudou de sala: a câmera volta para ele
    salaAlvo = mapa.planta ? e.sala : null;
    const c = !comEfeitos ? 'limpo' : CLIMAS[mapa.lugar][e.clima] ? e.clima : Object.keys(CLIMAS[mapa.lugar])[0]; if (c !== mapa.usando) { mapa.usando = c; clima.usar(mapa, c); }
    chao.definir(e.superficies, e.rodada); vez = e.pausado ? '' : e.vez || '';
    const vistos = new Set(); let saem = 0;
    // no começo da luta os dois lados entram andando; depois, só quem chega de reforço (no vídeo, ninguém: ele começa no primeiro golpe)
    if (mapaNovo) pressa = false; const comeco = mapaNovo && e.rodada <= 1 && !jaChegaram.has(e.chave) && e.figuras.every((f) => f.pv >= f.pvMax || f.lado === 'pj'), entram = { pj: 0, ini: 0 }; if (mapaNovo) jaChegaram.add(e.chave);
    for (const f of e.figuras) {
      vistos.add(f.id); let q = gente.get(f.id); if (q && q.cfg && q.chave !== JSON.stringify(f.figura || null)) { const cfg = corpoDe(f.figura, f.id, q.heroi); q.chave = JSON.stringify(f.figura || null); if (cfg?.criatura !== q.cfg.criatura) { sumir(q); q = null; } else if (cfg) { q.cfg = cfg; const a = q.p.arma; q.p.trocar(comArte(cfg, visual())); if (a === cfg.longe) q.p.empunhar3(a); detalhar(q); } }
      if (!q) { q = nascer(veio && f.pv > 0 ? { ...f, y: Math.min(mapa.L - 1, f.y + 4) } : f); gente.set(f.id, q); if (!passeia() && (comeco || !mapaNovo) && e.chave !== 'filme') { { const l = f.lado === 'pj' ? 'pj' : 'ini', n = e.figuras.filter((x) => (x.lado === 'pj') === q.heroi).length; chegar(q, entram[l]++ * Math.min(.38, 1.6 / n)); } if (q.chegando) { q.irX = f.x; q.irY = f.y; emFila(q, () => andar(q, f.x, f.y).then(() => gente.has(q.id) && q.p.virar(0, q.heroi ? -1 : 1))); } } } acompanhar(q, f.figura && f.figura.companheiro); if (!q.cfg || q.cfg.criatura) q.p.imagem(f.imagem);
      if (f.salto && !q.p.caido && (f.x !== q.irX || f.y !== q.irY) && (f.x !== q.x || f.y !== q.y)) { const de = q.g.position.clone(); q.x = q.irX = f.x; q.y = q.irY = f.y; q.g.position.copy(mapa.pes(f.x, f.y)); for (const o of [de, q.g.position.clone()]) fx.sopro(o, 10, '#8fa8ff', { a: .5, tam: .7, sobe: 1.2, vida: 1 }); }   // teletransporte: some de um lado e aparece no outro
      if (f.x !== q.irX || f.y !== q.irY || (!q.ocupado && (f.x !== q.x || f.y !== q.y))) { q.irX = f.x; q.irY = f.y; const espera = passeia() ? saem++ * .34 : 0; emFila(q, async () => { if (espera) await fx.espera(espera); await andar(q, f.x, f.y); if (passeia() && gente.has(q.id)) { const o = f.olha, dx = o ? o[0] - f.x : 0, dz = o ? o[1] - f.y : 0; if (dx || dz) q.p.virar(dx, dz); else q.p.virar(((f.x * 7 + f.y * 3) % 5 - 2) * .25, 1); } }); }
      q.pv = f.pv; q.pvMax = f.pvMax; q.barra.style.width = Math.max(0, Math.min(100, f.pv / Math.max(1, f.pvMax) * 100)) + '%'; q.queima = (f.status || []).includes('em_chamas'); q.dorme = (f.status || []).includes('adormecido');
      const cai = f.pv <= 0; if (cai !== q.p.caido) { q.p.caido = cai; if (!cai) { q.morto = 0; q.g.visible = true; q.g.position.copy(mapa.pes(q.x, q.y)); } }
      q.rot.classList.toggle('vez', f.id === vez && !cai); toque?.vestir(q);
    }
    for (const q of [...gente.values()]) if (!vistos.has(q.id) && !q.saindo) { q.saindo = true; if (q.p.caido) { sumir(q); continue; } emFila(q, async () => { const porta = mapa.entrada?.(q.heroi ? 'pj' : 'ini'), rota = porta && !calmo && qualMapa !== 'filme' ? caminho(q, porta.x, porta.y) : null; if (rota && rota.length < 9) { await andar(q, porta.x, porta.y); q.p.virar(0, porta.s); q.p.andando = 1; for (const ate of porta.fora(porta.x).reverse()) { const de = q.g.position.clone(); await fx.anima(Math.max(.05, de.distanceTo(ate) * .22), (f) => q.g.position.lerpVectors(de, ate, f)); } return; }
      const s = mapa.pes(q.x, q.y), b = [[q.x + 1, V(-1, 0, 0)], [mapa.C - q.x, V(1, 0, 0)], [q.y + 1, V(0, 0, -1)], [mapa.L - q.y, V(0, 0, 1)]].sort((m, n) => m[0] - n[0])[0]; q.p.virar(b[1].x, b[1].z); q.p.andando = 1; await fx.anima(Math.min(2.2, b[0] * .22), (f) => q.g.position.copy(s).addScaledVector(b[1], b[0] * f)); }).then(() => gente.has(q.id) && sumir(q)); }
  }

  // ── golpes ──
  const ARCO = { flecha: .25, virote: .06, arremesso: .45, pedra: .5, bola: .9 };
  async function voar(forma, cor, elem, de, ate) {
    const o = new THREE.Group(), magia = !['flecha', 'virote', 'arremesso', 'pedra', 'tiro'].includes(forma), P = PALETA[elem] || PALETA[''], k = forma === 'bola' ? 1.6 : forma === 'misseis' ? .7 : 1, M = (c, m = 0) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: .5 });
    if (magia) { o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.13 * k, 1), fx.basico(forma === 'bola' ? P[0] : cor || P[0], .7, true)), new THREE.Mesh(new THREE.IcosahedronGeometry(.075 * k, 1), fx.basico(forma === 'bola' ? P[1] : P[2], 1))); clarao.color.set(cor || P[0]); }
    else if (forma === 'pedra') o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.06, 0), M('#8a8478')));
    else if (forma === 'tiro') o.add(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .5, 5).rotateX(PI / 2), fx.basico('#ffe9a8', 1, true)));
    else { const L = forma === 'flecha' ? .55 : .34, h = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, L, 5).rotateX(PI / 2), M('#c9a36a')), pt = new THREE.Mesh(new THREE.ConeGeometry(forma === 'arremesso' ? .045 : .03, forma === 'arremesso' ? .22 : .1, 4).rotateX(PI / 2), M('#d5dbe0', .5)); pt.position.z = L / 2 + .03; o.add(h, pt); if (forma !== 'arremesso') { const pena = new THREE.Mesh(new THREE.BoxGeometry(.06, .005, .1), M('#c94b3b')); pena.position.z = -L * .4; o.add(pena); } }
    cena.add(o); const L = de.distanceTo(ate), arco = ARCO[forma] ?? .08, desvio = forma === 'misseis' ? V((Math.random() - .5) * 1.4, .5 + Math.random() * .6, (Math.random() - .5) * 1.4) : null, ponto = (f) => { const v = de.clone().lerp(ate, f); v.y += Math.sin(f * PI) * arco; if (desvio) v.addScaledVector(desvio, Math.sin(f * PI)); return v; };
    await fx.anima(Math.max(.14, L / (forma === 'bola' ? 8 : forma === 'tiro' ? 26 : 13)), (f) => { const p = ponto(f); o.position.copy(p); o.lookAt(ponto(Math.min(1, f + .03)).addScaledVector(ate.clone().sub(de), .001)); if (forma === 'arremesso') o.rotateX(f * 16); if (magia) { clarao.position.copy(p); clarao.intensity = 9; if (!calmo) fx.fagulhas(p, forma === 'bola' ? 3 : 1, P, { vel: .4, sobe: .2, peso: .5, vida: .35, tam: .08 }); } });
    fx.some(o); if (magia) clarao.intensity = 0;
  }
  const luzQueSome = (pos, cor, forca, dur) => { clarao.color.set(cor); clarao.position.copy(pos); return fx.anima(dur, (f) => { clarao.intensity = forca * (1 - f); }); };
  /** A área explode a partir do centro; o fogo do chão nasce junto, espalhando do meio para a beirada. */
  async function estourar(o, centro, casas, elem, P) {
    const raio = Math.max(1, ...casas.map((c) => Math.hypot(c.x - centro.x, c.y - centro.y))) + .5, p = mapa.centro(centro.x, centro.y); p.y = Math.max(0, p.y) + .35; if (!calmo) tremor = .15;
    if (o.chao) chao.definir(o.chao.superficies, o.chao.rodada, centro);
    fx.fagulhas(p, 70, P, { vel: raio * 2.1, sobe: 3.4, peso: 6, tam: .17, vida: .8, raio: raio * .3, chao: .02 }); fx.sopro(p, 16, elem === 'fogo' ? '#4b423d' : elem === 'gelo' ? '#dff2ff' : P[1], { a: .32, tam: 1.3, sobe: 1.1, vel: raio * .55, vida: 1.7, raio: raio * .6 }); if (elem === 'raio') for (let i = 0; i < 4; i++) { const c = casas[Math.floor(Math.random() * casas.length)]; fx.eletrico(p.clone().setY(3.5), mapa.centro(c.x, c.y), P[0], .5); }
    luzQueSome(p.clone().setY(1.5), P[0], 60, .7); await fx.esfera(p, raio, P);
  }
  async function golpe(o) {
    if (!pronto || morto || !mapa) return; const a = gente.get(o.de), b = gente.get(o.para), forma = o.forma || '', elem = PALETA[o.elemento] ? o.elemento : forma === 'bola' ? 'fogo' : forma === 'relampago' ? 'raio' : '', P = PALETA[elem], casas = o.zona && Array.isArray(o.zona.casas) ? o.zona.casas.filter((c) => dentro(c.x, c.y)) : [];
    if (!a || a.p.caido) { if (b) impacto(o, null, b, P); else if (casas.length) await estourar(o, centroDe(casas, o), casas, elem, P); return; }
    if ([...gente.values()].some((e) => e.chegando)) pressa = true;
    await a.fila; if (b && b !== a) await b.fila; pressa = false; if (!gente.has(a.id)) return; const solta = [a, b].filter(Boolean); solta.forEach((e) => { e.ocupado = (e.ocupado || 0) + 1; });
    let apaga = () => {};
    try {
      if (o.destino && dentro(o.destino.x, o.destino.y) && (o.destino.x !== a.x || o.destino.y !== a.y)) { olhar = () => a.g.position.clone(); a.irX = o.destino.x; a.irY = o.destino.y; await andar(a, o.destino.x, o.destino.y); }
      const perto = b && (forma ? CORPO.has(forma) : dist(a, b) <= 1) && !(o.zona && forma !== 'giro' && forma !== 'toque');
      if (perto && dist(a, b) > 2) { const l = caminho(a, b.x, b.y, 1), f = l && l[l.length - 1]; if (f) await andar(a, f[0], f[1]); }
      const centro = casas.length ? centroDe(casas, o) : null, meta = centro && !b ? mapa.centro(centro.x, centro.y) : b ? b.g.position : null; if (meta) olhar = () => a.g.position.clone().lerp(centro ? mapa.centro(centro.x, centro.y) : b.g.position, .55);
      if (centro && forma !== 'giro') { const c = mapa.centro(centro.x, centro.y); a.p.virar(c.x - a.g.position.x, c.z - a.g.position.z); apaga = marcar(casas, P[0], 6); } else if (b && b !== a) { encarar(a, b); if (!b.p.caido && !b.dorme) encarar(b, a); alvo = b; }
      await fx.espera(calmo ? .05 : .28); if (!gente.has(a.id)) return;
      const arma = armaPara(a, forma), clipe = clipeDe(arma, forma); a.p.empunhar3(arma); const n = a.p.impactos(clipe), longe = !perto; let voo = null;
      const feito = a.p.tocar(clipe, (i) => {
        if (!gente.has(a.id)) return; const mao = peito(a), dir = V(Math.sin(a.p.angulo), 0, Math.cos(a.p.angulo)); mao.addScaledVector(dir, .3);
        if (casas.length && forma !== 'giro') { if (i) return; voo = area(o, a, mao, centro, casas, forma, elem, P).then(() => { apaga(); for (const id of new Set([o.para, ...(o.atingidos || [])])) { const q = gente.get(id); if (q) impacto(o, a, q, P, id !== o.para); } o.aoAcertar?.(); }); return; }
        if (!b) { fx.anel(mao, P[0], { ate: .8, dur: .5 }); return; }
        if (longe) { if (i) return; const fim = o.acertou ? peito(b) : peito(b).add(V((Math.random() - .5) * .9, .45, (Math.random() - .5) * .9)); voo = (['raio', 'relampago'].includes(forma) ? Promise.all([fx.eletrico(mao, fim, P[0], .45), luzQueSome(fim, P[0], 26, .45)]) : forma === 'queda' ? fx.coluna(b.g.position.clone(), .5, P[0], .7).then(() => luzQueSome(peito(b), P[1], 26, .3)) : forma === 'misseis' ? Promise.all([0, 1, 2].map((k) => fx.espera(k * .12).then(() => voar(forma, o.cor, elem, mao, fim)))) : voar(forma || 'flecha', o.cor, elem, mao, fim)).then(() => { impacto(o, a, b, P); o.aoAcertar?.(); }); return; }
        if (i === n - 1) { if (forma === 'giro') { fx.anel(a.g.position.clone().setY(a.g.position.y + .5), '#ffe0a0', { de: .5, ate: 1.7, dur: .45 }); for (const id of o.atingidos || []) { const q = gente.get(id); if (q && q !== b) impacto(o, a, q, P, true); } } impacto(o, a, b, P); o.aoAcertar?.(); }
        else if (o.acertou) { b.p.tocar('dano'); fx.fagulhas(peito(b), 5, ['#ffcf8a', '#fff1d0'], { tam: .07 }); } else b.p.tocar('esquiva');
      });
      o.aoSair?.(Math.round(ateOGolpe(a.p, longe || (casas.length > 0 && forma !== 'giro')) * 1000)); await feito;
      await voo; await fx.espera(.3);
    } finally { apaga(); solta.forEach((e) => { e.ocupado--; }); olhar = null; alvo = null; }
  }
  function centroDe(casas, o) { const p = o.zona?.centro || o.zona?.ponto; if (p && dentro(p.x, p.y)) return p; const s = casas.reduce((t, c) => [t[0] + c.x, t[1] + c.y], [0, 0]); return { x: Math.round(s[0] / casas.length), y: Math.round(s[1] / casas.length) }; }
  async function area(o, a, mao, centro, casas, forma, elem, P) {
    const c = mapa.centro(centro.x, centro.y), onde = c.clone().setY(Math.max(0, c.y) + .3), z = o.zona.forma;
    if (z === 'cone' || forma === 'cone') {
      const longe = Math.max(...casas.map((k) => mapa.centro(k.x, k.y).distanceTo(a.g.position))) + .4; luzQueSome(mao, P[0], 30, .9); if (o.chao) fx.espera(.3).then(() => chao.definir(o.chao.superficies, o.chao.rodada, a));
      await fx.anima(.75, (f) => { for (let i = 0; i < 9; i++) { const k = casas[Math.floor(Math.random() * casas.length)], d = mapa.centro(k.x, k.y).add(V(Math.random() - .5, .15, Math.random() - .5)).sub(mao), L = d.length(); d.normalize(); fx.fagulhas(mao, 1, P, { dir: d.clone().multiplyScalar(longe * 2.1), vel: .3, sobe: .2, peso: .4, vida: Math.min(.55, L / (longe * 2.1)), tam: .5 }); if (i < 4) fx.sopro(mao, 1, P[elem === 'fogo' ? 0 : 1], { a: .5, tam: .4, sobe: .1, vel: .1, dir: d.multiplyScalar(longe * 1.8), vida: .55, raio: .05, cresce: 2.6 }); } }); return;
    }
    if (z === 'linha' || forma === 'relampago' || forma === 'raio') { const f = casas.reduce((m, k) => (dist(k, a) > dist(m, a) ? k : m), casas[0]), fim = mapa.centro(f.x, f.y).setY(.7); await Promise.all([fx.eletrico(mao, fim, P[0], .6, .09), fx.eletrico(mao, fim, P[1], .6), luzQueSome(onde, P[0], 40, .6)]); return; }
    if (z === 'aura' || (centro.x === a.x && centro.y === a.y)) { await estourar(o, a, casas, elem, P); return; }
    if (forma === 'queda') { const r = Math.max(1, ...casas.map((k) => Math.hypot(k.x - centro.x, k.y - centro.y))) + .4; fx.espera(.3).then(() => o.chao && chao.definir(o.chao.superficies, o.chao.rodada, centro)); if (elem === 'gelo') { fx.anima(.8, () => { for (let i = 0; i < 4; i++) { const k = casas[Math.floor(Math.random() * casas.length)]; fx.fagulhas(mapa.centro(k.x, k.y).add(V(Math.random() - .5, 4, Math.random() - .5)), 1, P, { vel: .2, sobe: 0, peso: 9, dir: V(0, -7, 0), vida: .55, tam: .2, chao: .03 }); } }); } luzQueSome(c.clone().setY(1.6), P[0], 50, .9); await fx.coluna(c, r, P[0], .9); fx.fagulhas(onde, 40, P, { vel: r * 2, sobe: 2.6, tam: .15, raio: r * .5, chao: .02 }); return; }
    await voar('bola', o.cor, elem, mao.setY(mao.y + .3), onde); await estourar(o, centro, casas, elem, P);
  }
  function impacto(o, a, b, P, tabela) {
    if (o.acertou || tabela) { if (!b.p.caido) b.p.tocar('dano'); fx.fagulhas(peito(b), o.critico && !tabela ? 26 : 12, a && o.elemento ? P : ['#ffcf8a', '#fff1d0', '#e8573a'], { vel: 1.9, sobe: 1.7, tam: .08 }); if (o.elemento === 'fogo' && comEfeitos) b.fogo = Math.max(b.fogo, 1); if (o.critico && !calmo && !tabela) { tremor = .12; luzQueSome(peito(b), '#ffe0a0', 24, .4); } }
    else if (!b.p.caido) b.p.tocar('esquiva');
  }
  /** Segundos do começo do movimento até o golpe chegar (de perto) ou sair (de longe): o som do ataque se acerta por aqui. */
  function ateOGolpe(p, longe) { const q = p.ret || p, h = q.clipe?.c?.hits; return h ? (longe ? h[0] : h[h.length - 1]) || 0 : q.clipe?.hit ?? q.acao?.hit ?? 0; }
  function armaPara(a, forma) {
    const c = a.cfg; if (!c) return ''; const longe = c.longe && c.longe !== 'arremesso' ? c.longe : null;
    if (forma === 'flecha') return longe === 'arco' || !longe ? 'arco' : longe; if (forma === 'virote') return 'besta'; if (forma === 'tiro') return longe && longe !== 'arco' ? longe : 'pistola'; if (forma === 'punho' && c.base !== 'garras') return 'punhos';
    if (['orbe', 'misseis', 'bola', 'relampago', 'raio', 'queda', 'cone', 'espiritual'].includes(forma) && c.classe === 'mago') return 'cajado'; if (['arco', 'besta', 'pistola', 'mosquete'].includes(a.p.arma) && !CORPO.has(forma)) return a.p.arma; return c.base;
  }
  function clipeDe(arma, forma) {
    if (forma === 'giro') return 'giro'; if (forma === 'arremesso' || forma === 'pedra') return 'arremesso'; if (['orbe', 'misseis', 'bola', 'relampago', 'raio', 'queda', 'cone', 'espiritual', 'toque'].includes(forma)) return 'conjurar';
    return GOLPE_DA_ARMA[arma] || (forma === 'estocada' ? 'estocada' : 'golpe');
  }
  /** Magia sem ataque: cura, bênção, escudo, sono, teletransporte. */
  async function efeito(o) {
    if (!pronto || morto || !mapa) return; const a = gente.get(o.de), b = gente.get(o.para) || a; if (!b) return; await b.fila; if (a && a !== b) { await a.fila; if (!a.p.caido) encarar(a, b); }
    const cor = { cura: ['#7fe69a', '#e6ffd8'], bencao: ['#ffd98a', '#fff6d8'], escudo: ['#6fc0ff', '#dff1ff'], sono: ['#a98bf0', '#eadcff'], contramagica: ['#d58af0', '#f6e0ff'], teleporte: ['#8fa8ff', '#e6ecff'] }[o.tipo] || ['#86d0ff', '#e2f6ff']; olhar = () => (a || b).g.position.clone().lerp(b.g.position, .6);
    try {
      const faz = async () => { const p = b.g.position.clone(); luzQueSome(peito(b), cor[0], 14, 1); fx.anel(p, cor[0], { de: .35, ate: .55, sobe: b.alt * .95, dur: .9 }); fx.espera(.18).then(() => fx.anel(p, cor[1], { de: .35, ate: .5, sobe: b.alt * .95, dur: .9 }));
        if (o.tipo === 'escudo') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.85, 2), fx.basico(cor[0], 0, true)); m.material.wireframe = true; cena.add(m); fx.anima(1.1, (f) => { m.position.copy(peito(b)); m.scale.setScalar(.85 + f * .2); m.material.opacity = Math.sin(f * PI) * .5; }).then(() => fx.some(m)); }
        if (o.tipo === 'teleporte') { fx.sopro(p, 10, cor[0], { a: .5, tam: .7, sobe: 1.2, vida: 1 }); if (o.destino && dentro(o.destino.x, o.destino.y)) { await fx.anima(.3, (f) => b.p.raiz.scale.setScalar(Math.max(.01, 1 - f))); b.x = b.irX = o.destino.x; b.y = b.irY = o.destino.y; b.g.position.copy(mapa.pes(b.x, b.y)); fx.sopro(b.g.position.clone(), 10, cor[0], { a: .5, tam: .7, sobe: 1.2, vida: 1 }); await fx.anima(.3, (f) => b.p.raiz.scale.setScalar(Math.max(.01, f) * (b.cfg?.escala || 1))); return; } }
        await fx.anima(.9, () => { if (Math.random() < .6) fx.fagulhas(b.g.position.clone(), 1, cor, { vel: .3, sobe: o.tipo === 'sono' ? -.2 : 1.4, peso: -.4, raio: .45, vida: .8, tam: .09 }); }); };
      let fim = null; if (a && !a.p.caido) { await a.p.tocar(o.tipo === 'cura' || o.tipo === 'bencao' ? 'curar' : 'conjurar', () => { fim ||= faz(); }); await fim; } else await faz();
    } finally { olhar = null; }
  }
  function zona(z) { if (pronto && mapa && z && Array.isArray(z.casas)) marcar(z.casas, '#ff9a3d', 1.7); }
  /** Número que sobe em cima de quem levou o dano ou a cura. */
  function numero(id, texto, classe) {
    const e = gente.get(id); if (!e || !pronto) return false; const d = document.createElement('div'), s = document.createElement('span'); d.className = 'm3Num ' + classe; s.textContent = texto; d.append(s); rotulos.append(d); const q = naTela(topo(e)); d.style.transform = `translate(${q.x}px,${q.y}px)`; setTimeout(() => d.remove(), 1700);
    if (classe === 'dano') { const t = chao.tipoEm(e.x, e.y); if (t === 'fogo' && comEfeitos) { e.fogo = 1.1; fx.fagulhas(e.g.position.clone(), 14, PALETA.fogo, { vel: .8, sobe: 2.4, tam: .12 }); } if (!e.p.caido && !e.p.clipe) e.p.tocar('dano'); } if (classe === 'cura') fx.fagulhas(e.g.position.clone(), 14, ['#7fe69a', '#e6ffd8'], { vel: .4, sobe: 1.6, peso: -.4, raio: .4, vida: .9, tam: .09 }); return true;
  }

  // ── câmera: o tabuleiro inteiro cabe no espaço livre, sem ficar atrás dos painéis ──
  const cam = { az: 0, inc: INCLINA[1], zoom: 1, d: 26, c: V(), cx: 0, cy: 0 }, v3 = V(), zero = V(); let larg = 1, alt = 1, letra = 14, nitidez = Math.min(leve ? 2 : 1.5, window.devicePixelRatio || 1), medida = '';
  const naTela = (p) => { v3.copy(p).project(camera); return { x: (v3.x + 1) / 2 * larg, y: (1 - v3.y) / 2 * alt }; };
  function posicionar(d, c) { camera.rotation.set(-cam.inc, cam.az, 0); camera.position.set(Math.sin(cam.az) * Math.cos(cam.inc), Math.sin(cam.inc), Math.cos(cam.az) * Math.cos(cam.inc)).multiplyScalar(d).add(c); camera.updateMatrixWorld(); }
  function enquadrar() {
    camera.clearViewOffset(); camera.aspect = larg / alt; camera.updateProjectionMatrix(); const lw = Math.max(.2, 1 - (reserva.l + reserva.r) / larg) * 2 * .985, lh = Math.max(.2, 1 - (reserva.t + reserva.b) / alt) * 2 * .97, m = [0, 0, 0, 0];
    const caixaDe = (d) => { posicionar(d, zero); m[0] = m[2] = 9; m[1] = m[3] = -9; for (const k of cantos) { v3.copy(k).project(camera); m[0] = Math.min(m[0], v3.x); m[1] = Math.max(m[1], v3.x); m[2] = Math.min(m[2], v3.y); m[3] = Math.max(m[3], v3.y); } return m[1] - m[0] <= lw && m[3] - m[2] <= lh; };
    for (const inc of INCLINA) { cam.inc = inc; let a = 8, b = 140; for (let i = 0; i < 18; i++) { const q = (a + b) / 2; if (caixaDe(q)) b = q; else a = q; } caixaDe(b); cam.d = b; if (m[3] - m[2] > lh * .9) break; }
    // o meio do desenho vai para o meio do espaço livre
    const px = ((m[0] + m[1]) / 2 + 1) / 2 * larg, py = (1 - (m[2] + m[3]) / 2) / 2 * alt; cam.cx = px - (reserva.l + (larg - reserva.l - reserva.r) / 2); cam.cy = py - (reserva.t + (alt - reserva.t - reserva.b) / 2); camera.setViewOffset(larg, alt, cam.cx, cam.cy, larg, alt);
  }
  function medir() {
    const r = caixa.getBoundingClientRect(); if (r.width < 20 || r.height < 20) return; larg = caixa.clientWidth || r.width; alt = caixa.clientHeight || r.height; const n = Math.min(nitidez, Math.sqrt(2.4e6 / (larg * alt))), k = [larg, alt, n, qualMapa, JSON.stringify(reserva)].join(); if (k === medida) return; medida = k;
    render.setPixelRatio(n); render.setSize(larg, alt, false); render.getDrawingBufferSize(vista3d.uTela.value); const vao = (larg - reserva.l - reserva.r) / (alt - reserva.t - reserva.b); cam.az = mapa && (mapa.H >= mapa.W) === (vao > 1.05) && mapa.H !== mapa.W ? PI / 2 : 0;     // tela larga: o mapa em pé deita, como na vista de cima
    if (mapa) enquadrar(); letra = passeia() && !leve ? Math.max(11, Math.min(60, alt * .045, larg * .024)) : Math.max(11, Math.min(30, alt * .021, larg * .022)); rotulos.style.fontSize = letra + 'px';
  }

  const toque = aoTocar ? criarToque({ caixa, cena, camera, cam, mao, gente, mapa: () => mapa, medidas: () => ({ larg, alt }), aplicar: () => { cam.zoom = mao.zoom; cam.c.copy(mao.c); mirarCamera(mao.zoom, mao.c); }, aoTocar }) : null;

  const dedo = passeio ? criarDedo({ caixa, camera, cam, mao, foco, mapa: () => mapa, medidas: () => ({ larg, alt }) }) : null;      // masmorra no app: arrastar e pinça

  // ── aparelho lento: baixa a nitidez, depois as sombras e as partículas; se ainda travar, avisa a página ──
  let lentos = 0, vistos = 0, parou = 0;
  function aliviar() {
    nivel++; lentos = 0; vistos = 0; medida = '';
    if (nivel === 1) { nitidez = Math.min(nitidez, 1) * .8; sol.shadow.mapSize.set(1024, 1024); sol.shadow.map?.dispose(); sol.shadow.map = null; clima.aliviar(); chao.aliviar(); }
    else if (nivel === 2) { nitidez = .6; render.shadowMap.autoUpdate = false; if (mapa) for (const f of mapa.chamas) if (f.l) { f.l.visible = false; f.l = null; } }
    else if (nivel === 3) nitidez = .45; else { aoFalhar('lento'); return; } medir(); revestir();
  }
  let antes = 0, tempo = 0, pedido = 0, diretor = null;
  function quadro(agora) {
    pedido = 0; if (morto) return; if (!visivel || document.hidden || !pronto || !mapa) { antes = 0; if (visivel) pedido = requestAnimationFrame(quadro); return; }
    pedido = requestAnimationFrame(quadro); if (leve && !olhar && !toque?.mexendo && !dedo?.mexendo && antes && agora - antes < 26) return;      // no celular, 30 quadros por segundo bastam quando nada acontece (poupa bateria)
    const cru = antes ? (agora - antes) / 1000 : .016, dt = Math.min(.06, cru); antes = agora; tempo += dt;
    if (++vistos > 40 && cru < 1) { lentos = cru > (nivel > 2 ? .11 : .045) ? lentos + 1 : Math.max(0, lentos - 1.5); if (lentos > 50) aliviar(); }
    try { passo(dt); } catch (e) { console.error(e); if (++parou > 20) aoFalhar('erro'); }
  }
  const olhoAlvo = V(); let primeira = false;
  /** De perto, o centro da atenção vai para o meio do espaço livre. */
  function mirarCamera(zoom, c) { const k = Math.min(1, (zoom - 1) / .45), lx = (reserva.r - reserva.l) / 2, ly = (reserva.b - reserva.t) / 2; camera.setViewOffset(larg, alt, cam.cx + (lx - cam.cx) * k, cam.cy + (ly - cam.cy) * k, larg, alt); posicionar(cam.d / zoom, c); }
  function passo(dt) {
    fx.atualizar(dt); medir(); andarAura(tempo, calmo); if (passeia()) { (mapa.planta ? passear : passearFora)(dt, primeira); primeira = false; }
    const m = calmo && leve ? 1 : 1 - Math.exp(-dt * 4.5), mostra = olhar && !calmo; zoomQuer = mostra ? Math.max(1.45, Math.min(mao.zoom, 2.2)) : mao.zoom;
    if (toque?.mexendo && !mostra) { cam.zoom = mao.zoom; cam.c.copy(mao.c); } else { cam.zoom += (zoomQuer - cam.zoom) * m; if (mostra) { olhoAlvo.copy(olhar()); olhoAlvo.y = .4; } cam.c.lerp(mostra ? olhoAlvo.multiplyScalar(.85) : mao.c, m); }
    tremor = Math.max(0, tremor - dt * .35); const c = cam.c.clone(); if (tremor) c.add(V((Math.random() - .5) * tremor, 0, (Math.random() - .5) * tremor)); if (passeia()) { camera.clearViewOffset(); posicionar(cam.d / mao.zoom, foco.clone().add(mao.c)); } else mirarCamera(cam.zoom, c); if (diretor) diretor(camera);
    const daVez = gente.get(vez), guia = daVez?.heroi && !daVez.p.caido ? daVez : [...gente.values()].find((e) => e.heroi && !e.p.caido);
    clima.atualizar(dt, tempo, calmo, guia?.g.position, vista3d.uTela.value.y * camera.projectionMatrix.elements[5] / 2); UC.uPiso.value = mapa.planta ? foco.y : 0; mapa.atualizar(tempo, cam.az, false, calmo); if (mapa.aberta) { sol.position.add(foco); sol.target.position.copy(foco); sol.target.updateMatrixWorld(); } if (mapa.planta) { ambiente.intensity *= 2.1; UC.uAmb.value.x *= .3; lanterna.intensity *= .4; sol.position.add(foco); sol.target.position.copy(foco); sol.target.updateMatrixWorld(); for (const f of mapa.chamas) { const q = acesa(f); f.g.visible = q > .12; f.h.material.opacity *= Math.min(1, q * 1.3); } } chao.atualizar(dt, calmo);
    for (let i = marcas.length - 1; i >= 0; i--) { const q = marcas[i]; q.t += dt; q.o.material.opacity = Math.min(1, q.t / .15, Math.max(0, (q.dur - q.t) / .35)) * (.42 + (calmo ? 0 : Math.sin(q.t * 7) * .1)); if (q.t >= q.dur) { cena.remove(q.o); q.o.dispose(); q.o.material.dispose(); marcas.splice(i, 1); } }
    for (const e of gente.values()) {
      if (e.p.caido && !e.heroi) { e.morto += dt; if (e.morto > 2.4) e.g.position.y -= dt * .7; e.g.visible = e.morto < 4.6; }
      if (e.g.visible) e.p.atualizar(calmo && !e.p.clipe && !e.p.andando && !e.p.caido ? (Math.abs(e.p.alvoAngulo - e.p.angulo) > .01 ? dt : 0) : dt, cam.az); e.s.visible = !e.p.caido;
      const queima = Math.max(e.fogo, (e.queima || e.p.arde) && comEfeitos ? .55 : 0); e.fogo = Math.max(0, e.fogo - dt); if (queima > 0 && !calmo && !e.p.caido && Math.random() < queima * dt * 55) fx.fagulhas(e.g.position.clone().add(V(0, Math.random() * e.alt * .7, 0)), 1, PALETA.fogo, { vel: .25, sobe: 1.1, peso: -1.2, raio: .28, vida: .45, tam: .26 });
      if (e.c && e.g.visible) e.c.atualizar(dt, { mapa, gente, az: cam.az, calmo, efeitos: comEfeitos });
      // arma rara solta faíscas da cor dela
      if (e.heroi && comEfeitos && !calmo && !e.p.caido && e.p.p.armaD) { const r = e.cfg?.raridades, q = r && (e.p.arma === e.cfg.longe && e.p.arma !== e.cfg.base ? r.distancia : r.corpo), f = { raro: .8, epico: 2, lendario: 3.6 }[q]; if (f && Math.random() < f * dt) { const no = e.p.arma === 'arco' ? e.p.p.armaE : e.p.p.armaD; fx.fagulhas(no.localToWorld(V(0, 0, e.p.arma === 'arco' ? 0 : Math.random() * .8)), 1, [RARIDADE[q][0], '#ffffff'], { vel: .12, sobe: .35, peso: -.15, raio: .06, vida: .9, tam: .07 }); } }
      if (e.dorme && !calmo && Math.random() < dt * 2) fx.fagulhas(topo(e), 1, ['#b9a4ff'], { vel: .1, sobe: .5, peso: -.2, vida: 1.2, tam: .1 });
      const t = naTela(topo(e)); e.tx = t.x; e.ty = t.y; e.rot.style.opacity = e.p.caido ? (e.heroi ? .55 : 0) : 1;
    }
    // nomes que se encostam sobem um pouco, de baixo para cima, para não tapar uns aos outros
    const postos = []; for (const e of [...gente.values()].filter((q) => q.heroi || !q.p.caido).sort((x, y) => y.ty - x.ty)) { let y = e.ty; for (let v = 0; v < 4; v++) { const b = postos.find((o) => Math.abs(o.x - e.tx) < letra * 6.4 && Math.abs(o.y - y) < letra * 1.75); if (!b) break; y = b.y - letra * 1.8; } y = Math.max(y, e.ty - letra * 5); postos.push({ x: e.tx, y }); e.sobe = (e.sobe ?? 0) + (e.ty - y - (e.sobe ?? 0)) * m; e.rot.style.transform = `translate(${e.tx.toFixed(1)}px,${(e.ty - e.sobe).toFixed(1)}px)`; }
    const F = vista3d.uFig.value, meia = Math.tan(camera.fov * PI / 360), ordem = [...gente.values()].filter((e) => !e.p.caido).sort((x, y) => (y === alvo || y.id === vez) - (x === alvo || x.id === vez) || y.heroi - x.heroi); for (let i = 0; i < 8; i++) { const e = ordem[i]; if (!e) { F[i].w = 0; continue; } v3.copy(e.g.position); v3.y += e.alt * .55; const fundo = -v3.applyMatrix4(camera.matrixWorldInverse).z; v3.applyMatrix4(camera.projectionMatrix); F[i].set(v3.x, v3.y, fundo, (.5 + e.alt * .5) / (fundo * meia)); }
    for (const [o, e] of [[anelVez, daVez && !daVez.p.caido ? daVez : null], [anelAlvo, alvo]]) { o.visible = !!e; if (e) { o.position.copy(e.g.position); o.position.y += .045; o.scale.setScalar(Math.max(1, e.p.p.larg * .95) * (calmo ? 1 : 1 + Math.sin(tempo * 4) * .05)); } }
    render.render(cena, camera);
  }

  // ── começo e fim ──
  tela.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); if (!morto) aoFalhar('contexto'); });
  const obs = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { medida = ''; }) : null; obs?.observe(caixa);
  carga ||= Promise.all([carregarCenario(), carregar((f) => aoAndar(f))]);
  carga.then(async () => { if (morto) return; pronto = true; if (ultimo) desenhar(ultimo); await Promise.race([Promise.all([imagensProntas(), cenarioPronto(), ...[...gente.values()].map((e) => e.arte)]), new Promise((r) => setTimeout(r, 8000))]); if (morto) return; aoPronto(); pedido ||= requestAnimationFrame(quadro); }).catch((e) => { console.error(e); carga = null; if (!morto) aoFalhar('carga'); });

  return { estado, golpe, efeito, zona, numero, medir: () => { medida = ''; },
    pronto: () => pronto && !!mapa && !morto,
    efeitos(sim) { comEfeitos = !!sim; chao.efeitos(comEfeitos); ligarAura(comEfeitos); if (ultimo && pronto) desenhar(ultimo); },
    margens(r) { reserva = { t: r.t || 0, r: r.r || 0, b: r.b || 0, l: r.l || 0 }; },
    visivel(sim) { visivel = !!sim; antes = 0; vistos = 0; if (visivel && pronto && !pedido && !morto) pedido = requestAnimationFrame(quadro); if (!sim) fx.limpar(); },
    // só com o toque ligado (app)
    camera: (o) => { if (dedo) { mao.zoom = 1; mao.c.set(0, 0, 0); } else toque?.camera(o); }, marcas: (l, p) => toque?.marcas(l, p), destaques: (o) => toque?.destaques(o),
    soltar() { if (morto) return; morto = true; cancelAnimationFrame(pedido); fx.limpar(); toque?.soltar(); dedo?.soltar(); obs?.disconnect(); for (const e of [...gente.values()]) sumir(e); mapa?.soltar(); render.dispose(); render.forceContextLoss?.(); tela.remove(); vinheta.remove(); rotulos.remove(); },
    // só na gravação do vídeo (filme.html): a página dá cada quadro, com o tempo que quiser, e põe a câmera onde quiser
    gravar(dt) { tempo += dt; passo(dt); }, diretor(f) { diretor = f; }, cena: { gente, camera, get mapa() { return mapa; } },
    // para os testes
    teste: { toque, mao, gente, cena, camera, render, chao, fx, cam, passo, get mapa() { return mapa; }, get nivel() { return nivel; } } };
}
window.Mapa3D = { pode, criar, previa: criarPrevia, masmorra: estadoDaMasmorra };
