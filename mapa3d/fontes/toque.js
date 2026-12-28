// Mapa 3D no app: o dedo (tocar, arrastar, pinça), as casas marcadas e quem está em destaque.
// Só diz ao app o que foi tocado; mover, mirar e atacar continuam sendo decididos lá, com as mesmas regras da vista de cima.
import * as THREE from 'three';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ZOOM_MAX = 5;

/**
 * `c`: { caixa, cena, camera, cam, mao, gente, mapa(), medidas(), aplicar(), aoTocar(alvo) }.
 * `mao` é a câmera que a pessoa escolheu ({ zoom, c }); a do golpe passa por cima dela e depois volta.
 */
export function criarToque(c) {
  const { caixa, cena, camera, mao, gente } = c, dir = V(), p3 = V();

  // ── da tela para o mapa ──
  const naTela = (p) => { const m = c.medidas(); p3.copy(p).project(camera); return { x: (p3.x + 1) / 2 * m.larg, y: (1 - p3.y) / 2 * m.alt }; };
  function raio(x, y) { const m = c.medidas(); return dir.set(x / m.larg * 2 - 1, 1 - y / m.alt * 2, .5).unproject(camera).sub(camera.position).normalize(); }
  function noChao(x, y, h = 0) { const d = raio(x, y); if (d.y > -.01) return null; const t = (h - camera.position.y) / d.y; return camera.position.clone().addScaledVector(d, t); }
  /** A casa sob o dedo: a mais perto da câmera, porque o terreno alto tapa o de trás. */
  function casaEm(x, y) {
    const mapa = c.mapa(), d = raio(x, y).clone(), o = camera.position; if (!mapa || d.y > -.01) return null; let melhor = null, perto = Infinity;
    for (let b = 0; b < mapa.L; b++) for (let a = 0; a < mapa.C; a++) { const k = mapa.centro(a, b), t = (k.y - o.y) / d.y; if (t >= perto || Math.abs(o.x + d.x * t - k.x) > .5 || Math.abs(o.z + d.z * t - k.z) > .5) continue; perto = t; melhor = { x: a, y: b }; }
    return melhor;
  }
  /** Tamanho de uma casa na tela, em pixels (abaixo de um dedo, o app abre a lista de casas próximas). */
  function tamanhoDaCasa(x, y) {
    const k = c.mapa().centro(x, y), a = naTela(V(k.x - .5, k.y, k.z)), b = naTela(V(k.x + .5, k.y, k.z)), d = naTela(V(k.x, k.y, k.z - .5)), e = naTela(V(k.x, k.y, k.z + .5));
    return Math.sqrt(Math.hypot(a.x - b.x, a.y - b.y) * Math.hypot(d.x - e.x, d.y - e.y));
  }
  /** Quem está sob o dedo: o corpo inteiro conta, dos pés à cabeça. */
  function figuraEm(x, y) {
    let melhor = null, nota = 1;
    for (const e of gente.values()) {
      if (e.saindo || (e.p.caido && !e.heroi)) continue;
      const casa = tamanhoDaCasa(e.x, e.y), pe = naTela(e.g.position), topo = naTela(e.g.position.clone().setY(e.g.position.y + (e.p.caido ? .3 : e.alt))), dx = topo.x - pe.x, dy = topo.y - pe.y, L2 = dx * dx + dy * dy || 1, f = Math.max(0, Math.min(1, ((x - pe.x) * dx + (y - pe.y) * dy) / L2));
      const n = Math.hypot(x - pe.x - dx * f, y - pe.y - dy * f) / Math.max(12, casa * .42 * Math.max(1, e.p.p.larg)); if (n < nota) { nota = n; melhor = e; }
    }
    return melhor;
  }
  function tocar(x, y) {
    if (!c.mapa()) return; const f = figuraEm(x, y); if (f) { c.aoTocar({ tipo: 'peca', id: f.id, x: f.x, y: f.y }); return; }
    const k = casaEm(x, y); if (k) c.aoTocar({ tipo: 'casa', x: k.x, y: k.y, tamanho: Math.round(tamanhoDaCasa(k.x, k.y)) });
  }

  // ── câmera da pessoa ──
  function segurar() { const m = c.mapa(); mao.zoom = Math.min(ZOOM_MAX, Math.max(1, mao.zoom)); if (!m) return; const f = 1 - 1 / mao.zoom, lx = m.W / 2 * f, lz = m.H / 2 * f; mao.c.set(Math.max(-lx, Math.min(lx, mao.c.x)), 0, Math.max(-lz, Math.min(lz, mao.c.z))); }
  const dedos = new Map(); let inicio = null, andou = false, pinca = null;
  const lugar = (ev) => { const r = caixa.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  /** Move o mapa para o ponto que estava sob o dedo continuar sob o dedo. */
  function puxar(antes, x, y) { c.aplicar(); const agora = noChao(x, y); if (!antes || !agora) return; mao.c.add(antes).sub(agora); segurar(); c.aplicar(); }
  function desce(ev) {
    if (!c.mapa()) return; try { caixa.setPointerCapture(ev.pointerId); } catch {} dedos.set(ev.pointerId, lugar(ev));
    if (dedos.size === 1) { inicio = { ...lugar(ev), t: performance.now() }; andou = false; } else { andou = true; const [a, b] = [...dedos.values()]; pinca = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), zoom: mao.zoom }; }
  }
  function move(ev) {
    const de = dedos.get(ev.pointerId); if (!de) return; const ate = lugar(ev);
    if (dedos.size === 1) { if (!andou && Math.hypot(ate.x - inicio.x, ate.y - inicio.y) < 9) return; andou = true; if (mao.zoom > 1.01) puxar(noChao(de.x, de.y), ate.x, ate.y); dedos.set(ev.pointerId, ate); return; }
    const antes = [...dedos.values()], meio = noChao((antes[0].x + antes[1].x) / 2, (antes[0].y + antes[1].y) / 2); dedos.set(ev.pointerId, ate); const [a, b] = [...dedos.values()];
    if (pinca) { mao.zoom = pinca.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinca.d; segurar(); puxar(meio, (a.x + b.x) / 2, (a.y + b.y) / 2); }
  }
  function sobe(ev) {
    if (!dedos.delete(ev.pointerId)) return; pinca = null; if (dedos.size) return;
    if (ev.type === 'pointerup' && !andou && inicio && performance.now() - inicio.t < 700) tocar(inicio.x, inicio.y); inicio = null;
  }
  const ouve = [['pointerdown', desce], ['pointermove', move], ['pointerup', sobe], ['pointercancel', sobe]]; for (const [n, f] of ouve) caixa.addEventListener(n, f);

  /** `{ tudo: true }` mostra o mapa inteiro; `{ x, y, casa }` centraliza na casa, com ela do tamanho pedido em pixels (sem afastar). */
  function camera3(o) {
    const m = c.mapa(); if (!m || !o) return; if (o.tudo) { mao.zoom = 1; mao.c.set(0, 0, 0); return; }
    const k = m.centro(Math.max(0, Math.min(m.C - 1, o.x | 0)), Math.max(0, Math.min(m.L - 1, o.y | 0))), base = tamanhoDaCasa(Math.floor(m.C / 2), Math.floor(m.L / 2)) / c.cam.zoom; if (o.casa && base > 1) mao.zoom = Math.max(mao.zoom, o.casa / base); mao.c.set(k.x, 0, k.z); segurar();
  }

  // ── casas marcadas (andar, área da magia, casa escolhida) ──
  const cheio = new THREE.PlaneGeometry(.92, .92).rotateX(-PI / 2), forma = new THREE.Shape([[-.47, -.47], [.47, -.47], [.47, .47], [-.47, .47]].map(([x, y]) => new THREE.Vector2(x, y))); forma.holes.push(new THREE.Path([[-.41, -.41], [-.41, .41], [.41, .41], [.41, -.41]].map(([x, y]) => new THREE.Vector2(x, y))));
  const borda = new THREE.ShapeGeometry(forma).rotateX(-PI / 2), aroGeo = new THREE.RingGeometry(.3, .4, 32).rotateX(-PI / 2), aroPe = new THREE.RingGeometry(.44, .54, 36).rotateX(-PI / 2), miolo = new THREE.CircleGeometry(.08, 16).rotateX(-PI / 2);
  const tinta = (cor, opacity) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -5 });
  let postas = [], chave = '', pedidas = null;
  function limpar() { for (const o of postas) { cena.remove(o); o.dispose?.(); o.material.dispose(); } postas = []; }
  function por(geo, casas, cor, opaco, ordem) { const m = new THREE.Matrix4(), o = new THREE.InstancedMesh(geo, tinta(cor, opaco), casas.length); casas.forEach((k, i) => o.setMatrixAt(i, m.makeTranslation(k.x, k.y + .05, k.z))); o.frustumCulled = false; o.renderOrder = ordem; cena.add(o); postas.push(o); }
  /** `lista`: [{ casas: [[x,y]], cor, forte }]; `ponto`: { x, y, cor } (onde a magia cai). */
  function marcas(lista, ponto) {
    pedidas = [lista, ponto]; const m = c.mapa(); if (!m) return; const k = JSON.stringify(pedidas); if (k === chave) return; chave = k; limpar(); const cabe = (x, y) => x >= 0 && y >= 0 && x < m.C && y < m.L;
    for (const l of Array.isArray(lista) ? lista : []) { const casas = (l.casas || []).filter((q) => cabe(q[0], q[1]) && !['obstaculo', 'abismo'].includes(m.tipo(q[0], q[1]))).slice(0, 1600).map((q) => m.centro(q[0], q[1])); if (casas.length) { por(cheio, casas, l.cor, l.forte ? .34 : .24, 4); por(borda, casas, l.cor, .85, 5); } }
    if (ponto && cabe(ponto.x, ponto.y)) { const q = [m.centro(ponto.x, ponto.y)]; por(aroGeo, q, ponto.cor, 1, 6); por(miolo, q, ponto.cor, 1, 6); }
  }
  /** Mapa novo: as marcas são refeitas na altura do chão dele. */
  function mapaNovo() { chave = ''; limpar(); if (pedidas) marcas(...pedidas); }

  // ── quem serve de alvo, quem leva fogo amigo, quem apaga ──
  const TIPOS = ['alvo', 'amigo', 'fora', 'escolhida'], CORES = { alvo: '#e39a4a', amigo: '#ec7f6f', escolhida: '#f3ead8' }; let quem = {};
  function destaques(o) { quem = o || {}; for (const e of gente.values()) vestir(e); }
  function vestir(e) {
    const t = quem[e.id] || ''; if (e.destaque === t) return; e.destaque = t; for (const n of TIPOS) e.rot.classList.toggle(n, n === t); if (!CORES[t]) { if (e.aro) e.aro.visible = false; return; }
    if (!e.aro) { e.aro = new THREE.Mesh(aroPe, tinta(CORES[t], .95)); e.aro.position.y = .05; e.aro.renderOrder = 5; e.g.add(e.aro); } e.aro.material.color.set(CORES[t]); e.aro.visible = true; e.aro.scale.setScalar(Math.max(1, e.p.p.larg * .95));
  }
  return { camera: camera3, marcas, destaques, mapaNovo, vestir, get mexendo() { return dedos.size > 0; }, tocar, casaEm, figuraEm, naTela, tamanhoDaCasa,
    soltar() { for (const [n, f] of ouve) caixa.removeEventListener(n, f); limpar(); for (const g of [cheio, borda, aroGeo, aroPe, miolo]) g.dispose(); } };
}
