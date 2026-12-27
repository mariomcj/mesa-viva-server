// Junta os pacotes do Quaternius em um arquivo leve: modelos/pecas.json + pecas.bin (malhas) e anim.bin (animações).
// Uso: node malhas.mjs   (as texturas saem de texturas.py)
import fs from 'node:fs'; import { abrir } from './gltf.mjs';
import { MeshoptSimplifier as S } from '../site-landing/node_modules/meshoptimizer/index.js';
import { Quaternion, Vector3, Matrix4 } from '../demo-3d/vendor/three.module.js';
await S.ready;
const R = '../modelos-3d-originais/', SAIDA = '../demo-3d/modelos/'; fs.mkdirSync(SAIDA, { recursive: true });
const RACAS = R + 'characters-fantasy-races/Characters - Fantasy Races Kit[Standard]/Exports/GLB (Godot-Unreal)/';
const ROUPA = R + 'modular-character-outfits-fantasy/Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/';
const BASE = R + 'universal-base-characters/Universal Base Characters[Standard]/';
const BICHO = R + 'bestiary-dungeon-monsters-kit/Bestiary - Dungeon Monsters Kit[Standard]/Exports/GLB (Godot-Unreal)/';
const UAL = [R + 'universal-animation-library/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb', R + 'universal-animation-library-2/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb'];

// ── esqueletos: ordem fixa dos ossos, sem as pontas ──
const esqueletos = {};
function esqueletoDe(g) {
  const pai = {}; g.nodes.forEach((n, i) => n.children?.forEach((c) => pai[c] = i));
  const js = g.skins[0].joints.filter((j) => !/leaf/.test(g.nodes[j].name)), nomes = js.map((j) => g.nodes[j].name);
  return { nomes, pai: js.map((j) => nomes.indexOf(g.nodes[pai[j]]?.name)), t: js.map((j) => g.nodes[j].translation || [0, 0, 0]), r: js.map((j) => g.nodes[j].rotation || [0, 0, 0, 1]) };
}
function mundoDe(e) {
  const l = []; e.nomes.forEach((_, i) => { const m = new Matrix4().compose(new Vector3(...e.t[i]), new Quaternion(...e.r[i]), new Vector3(1, 1, 1)); l[i] = e.pai[i] < 0 ? m : l[e.pai[i]].clone().multiply(m); }); return l;
}
// os ossos precisam vir depois dos pais
function ordenar(e) {
  const ord = [], v = (i) => { if (ord.includes(i)) return; if (e.pai[i] >= 0) v(e.pai[i]); ord.push(i); }; e.nomes.forEach((_, i) => v(i));
  return { nomes: ord.map((i) => e.nomes[i]), pai: ord.map((i) => e.pai[i] < 0 ? -1 : ord.indexOf(e.pai[i])), t: ord.map((i) => e.t[i]), r: ord.map((i) => e.r[i]) };
}
const REF = { M: RACAS + 'Orc_Male.glb', F: RACAS + 'Elf_Female.glb', imp: BICHO + 'Imp.glb', puglin: BICHO + 'Puglin.glb' };
for (const k in REF) { const e = ordenar(esqueletoDe(abrir(REF[k]).g)); esqueletos[k] = { ...e, mundo: mundoDe(e) }; }

// ── malhas ──
const blocos = []; let tamanho = 0; const pecas = {};
function gravar(arr) { while (tamanho % 4) { blocos.push(Buffer.alloc(1)); tamanho++; } const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), o = tamanho; blocos.push(b); tamanho += b.length; return o; }
const regiao = (n) => /Head/.test(n) ? 'cabeca' : /neck/.test(n) ? 'cabeca' : /hand|index|middle|ring|pinky|thumb/.test(n) ? 'maos' : /upperarm/.test(n) ? 'bracos' : /lowerarm/.test(n) ? 'antebracos' : /thigh/.test(n) ? 'coxas' : /calf/.test(n) ? 'canelas' : /foot|ball/.test(n) ? 'pes' : 'torso';
function peca(nome, arq, no, esq, { fator = .5, corta = null, so = null, ajuste = null } = {}) {
  const { g, ler } = abrir(arq), n = g.nodes.find((x) => 'mesh' in x && no.test(x.name)); if (!n) throw new Error('sem ' + no + ' em ' + arq);
  const E = esqueletos[esq], sk = g.skins[n.skin ?? 0], ib = ler(sk.inverseBindMatrices), nomes = sk.joints.map((j) => g.nodes[j].name);
  const paiN = {}; g.nodes.forEach((x, i) => x.children?.forEach((c) => paiN[c] = i));
  const destino = sk.joints.map((j) => { let k = j; while (k !== undefined && E.nomes.indexOf(g.nodes[k].name) < 0) k = paiN[k]; return Math.max(0, E.nomes.indexOf(g.nodes[k]?.name)); });
  const mat = sk.joints.map((_, i) => E.mundo[destino[i]].clone().multiply(new Matrix4().fromArray(ib, i * 16)));   // da pose original para a do nosso esqueleto
  nomes.forEach((x, i) => { if (/leaf/.test(x)) mat[i] = mat[sk.joints.findIndex((j) => g.nodes[j].name === E.nomes[destino[i]])]; });
  let P = [], Nn = [], U = [], J = [], W = [], D = [], I = [];
  for (const q of g.meshes[n.mesh].primitives) {
    const b = P.length / 3, p = ler(q.attributes.POSITION), nr = ler(q.attributes.NORMAL), u = ler(q.attributes.TEXCOORD_0), j = ler(q.attributes.JOINTS_0), w = ler(q.attributes.WEIGHTS_0), d = q.targets ? ler(q.targets[0].POSITION) : null;
    for (let i = 0; i < p.length / 3; i++) {
      const v = new Vector3(), m = new Vector3(), z = new Vector3(), pv = new Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), nv = new Vector3(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]), dv = d ? new Vector3(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) : null;
      let s = 0; for (let k = 0; k < 4; k++) s += w[i * 4 + k];
      for (let k = 0; k < 4; k++) { const wk = w[i * 4 + k] / s; if (!wk) continue; const M = mat[j[i * 4 + k]]; v.addScaledVector(pv.clone().applyMatrix4(M), wk); m.addScaledVector(nv.clone().transformDirection(M), wk); if (dv) z.addScaledVector(dv.clone().transformDirection(M).multiplyScalar(dv.length()), wk); J.push(destino[j[i * 4 + k]]); W.push(wk); }
      while (J.length < (b + i + 1) * 4) { J.push(0); W.push(0); }
      m.normalize(); if (ajuste) ajuste(v, m); P.push(v.x, v.y, v.z); Nn.push(m.x, m.y, m.z); U.push(u[i * 2], u[i * 2 + 1]); D.push(z.x, z.y, z.z);
    }
    for (const x of ler(q.indices)) I.push(x + b);
  }
  const grupos = { '': I };
  if (corta) {
    delete grupos['']; const rv = []; for (let i = 0; i < P.length / 3; i++) { let k = 0; for (let c = 1; c < 4; c++) if (W[i * 4 + c] > W[i * 4 + k]) k = c; rv.push(regiao(E.nomes[J[i * 4 + k]])); }
    for (let t = 0; t < I.length; t += 3) { const c = [0, 1, 2].map((k) => rv[I[t + k]]), r = c[0] === c[1] || c[0] === c[2] ? c[0] : c[1]; (grupos['_' + r] ||= []).push(I[t], I[t + 1], I[t + 2]);
      // a gola da roupa é aberta: a cabeça leva também o alto do peito
      if (r === 'torso' && [0, 1, 2].every((k) => P[I[t + k] * 3 + 1] > E.mundo[E.nomes.indexOf('neck_01')].elements[13] - (esq === 'F' ? .05 : .1) && Math.abs(P[I[t + k] * 3]) < .13)) (grupos._cabeca ||= []).push(I[t], I[t + 1], I[t + 2]); }
  }
  for (const suf in grupos) {
    if (so && suf !== so) continue;
    let idx = Uint32Array.from(grupos[suf]); const pos = Float32Array.from(P), antes = idx.length / 3;
    const f = typeof fator === 'number' ? fator : fator[suf.slice(1)] ?? .4;
    if (f < 1) { const at = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) { at.set(Nn.slice(i * 3, i * 3 + 3), i * 5); at.set(U.slice(i * 2, i * 2 + 2), i * 5 + 3); }
      [idx] = S.simplifyWithAttributes(idx, pos, 3, at, 5, [.4, .4, .4, .6, .6], null, Math.floor(antes * f) * 3, .02, []); }
    const mapa = new Map(), novo = []; for (const x of idx) { if (!mapa.has(x)) mapa.set(x, mapa.size); novo.push(mapa.get(x)); }
    const vs = [...mapa.keys()], q = (a, n, k) => vs.flatMap((i) => Array.from(a.slice(i * n, i * n + n), k)), temD = D.some((x) => Math.abs(x) > 1e-5);
    const pesos = vs.flatMap((i) => { const w = W.slice(i * 4, i * 4 + 4).map((x) => Math.round(x * 255)); let m = w.indexOf(Math.max(...w)); w[m] += 255 - w.reduce((a, b) => a + b, 0); return w; });
    if (U.some((x) => x < -.001 || x > 1.001)) console.log('  uv fora de 0..1 em', nome);
    pecas[nome + suf] = { esq, v: vs.length, t: novo.length / 3, p: gravar(Int16Array.from(q(P, 3, (x) => Math.round(x * 10000)))), n: gravar(Int8Array.from(q(Nn, 3, (x) => Math.round(x * 127)))), u: gravar(Uint16Array.from(q(U, 2, (x) => Math.round((x - Math.floor(x) ) * 65535)))),
      j: gravar(Uint8Array.from(q(J, 4, (x) => x))), w: gravar(Uint8Array.from(pesos)), i: gravar(Uint16Array.from(novo)), ...(temD ? { d: gravar(Int16Array.from(q(D, 3, (x) => Math.round(x * 10000)))) } : {}) };
    console.log((nome + suf).padEnd(26), antes, '→', novo.length / 3, 'tri', vs.length, 'v');
  }
}
// focinho do draconato: puxa a frente do rosto do orc
const focinho = (E) => (v) => { const H = E.mundo[E.nomes.indexOf('Head')].elements, y = v.y - H[13], z = v.z - H[14]; if (y < -.03 || y > .2 || z < .02) return;
  const k = Math.max(0, 1 - Math.abs(y - .055) / .075) ** .8 * Math.min(1, Math.max(0, (z - .03) / .07)) * Math.max(0, 1 - Math.abs(v.x) / .085) ** .5; v.z += k * .13; v.y -= k * .012; v.x *= 1 - k * .12; };
// o pescoço da humana é mais largo que a gola das roupas: recolhe um pouco para não atravessar
const gola = (v, n) => { const y = esqueletos.F.mundo[esqueletos.F.nomes.indexOf('neck_01')].elements[13] + .05; if (v.y > y || v.y < y - .3) return; const k = Math.min(1, (y - v.y) / .04) * .016; if (Math.abs(v.x) < .2) v.addScaledVector(n, -k); };
const estufa = (v, n) => v.addScaledVector(n, .005);
const F1 = { cabeca: .75, maos: .3, bracos: .5, antebracos: .5, torso: .45, coxas: .4, canelas: .5, pes: .3 };
for (const [s, x] of [['M', 'Male'], ['F', 'Female']]) {
  for (const r of ['Elf', 'Orc']) { const a = `${RACAS}${r}_${x}.glb`, n = { Elf: 'elfo', Orc: 'orc' }[r]; peca(`${s}_${n}`, a, /_Body$/, s, { fator: F1, corta: true }); peca(`${s}_${n}_olhos`, a, /_Eyes$/, s, { fator: .4 }); peca(`${s}_${n}_cabelo`, a, /_Hair$/, s, { fator: .7 }); }
  const b = `${BASE}Base Characters/Godot - UE/Superhero_${x}_FullBody.gltf`, g = abrir(b).g, nos = g.nodes.filter((n) => 'mesh' in n).map((n) => n.name); console.log(nos.join(' '));
  for (const n of nos) { const o = new RegExp('^' + n + '$'); /eye(?!brow)/i.test(n) ? peca(`${s}_humano_olhos`, b, o, s, { fator: .4 }) : /brow/i.test(n) ? peca(`${s}_humano_sobrancelha`, b, o, s, { fator: .3 }) : peca(`${s}_humano`, b, o, s, { fator: F1, corta: true, ajuste: s === 'F' ? gola : null }); }
  for (const r of ['Peasant', 'Ranger']) { const a = `${ROUPA}${x}_${r}.gltf`; for (const n of abrir(a).g.nodes.filter((n) => 'mesh' in n)) { const p = n.name.replace(`${x}_${r}_`, '').toLowerCase().replace(/^acc_|^feet_|^body_(?=b)|^arms_(?=b)|^head_/, '').replace('pauldrons', 'pauldron'); peca(`${s}_${r === 'Peasant' ? 'simples' : 'couro'}_${p}`, a, new RegExp('^' + n.name + '$'), s, { fator: .4 }); } }
}
for (const [s, x] of [['M', 'Male'], ['F', 'Female']]) peca(`${s}_draconato`, `${RACAS}Orc_${x}.glb`, /_Body$/, s, { fator: { cabeca: 1 }, corta: true, ajuste: focinho(esqueletos[s]), so: '_cabeca' });
const CAB = BASE + 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/';
for (const [a, n] of [['Hair_Buzzed', 'raspado'], ['Hair_SimpleParted', 'curto'], ['Hair_Long', 'longo'], ['Hair_Buns', 'coques'], ['Hair_Beard', 'barba']]) for (const s of ['M', 'F']) peca(`${s}_cab_${n}`, CAB + (n === 'raspado' && s === 'F' ? 'Hair_BuzzedFemale' : a) + '.gltf', /./, s, n === 'raspado' ? { fator: .95, ajuste: estufa } : { fator: .6 });
for (const b of ['Imp', 'Puglin']) { const g = abrir(BICHO + b + '.glb').g; console.log(g.nodes.filter((n) => 'mesh' in n).map((n) => n.name).join(' ')); for (const n of g.nodes.filter((n) => 'mesh' in n)) if (n.skin !== undefined) peca(n.name.toLowerCase(), BICHO + b + '.glb', new RegExp('^' + n.name + '$'), b.toLowerCase(), { fator: .45 }); }

// ── animações: giro de cada osso em relação à pose T, no espaço do personagem ──
const QUERO = 'Idle_Loop Sword_Idle Walk_Loop Jog_Fwd_Loop Sword_Attack Punch_Cross Punch_Jab Spell_Simple_Idle_Loop Spell_Simple_Shoot Spell_Simple_Enter Hit_Chest Hit_Head Death01 Pistol_Aim_Neutral Pistol_Shoot Idle_Torch_Loop Hit_Knockback Idle_Shield_Loop Melee_Hook OverhandThrow Sword_Block Sword_Regular_A Sword_Regular_B Sword_Regular_C Sword_Heavy_Combo TreeChopping_Loop Yes Zombie_Idle_Loop Zombie_Scratch Zombie_Walk_Fwd_Loop'.split(' ');
const FPS = 15, ossosAnim = esqueletos.M.nomes.slice(1), clipes = {}, ab = []; let at = 0;
for (const arq of UAL) {
  const { g, ler } = abrir(arq), E = ordenar(esqueletoDe(g)), W0 = mundoDe(E), Q0 = W0.map((m) => new Quaternion().setFromRotationMatrix(m)), alt = W0[E.nomes.indexOf('pelvis')].elements[13];
  for (const a of g.animations) {
    if (!QUERO.includes(a.name)) continue;
    const trilha = {}; a.channels.forEach((c) => { (trilha[g.nodes[c.target.node].name] ||= {})[c.target.path] = { t: ler(a.samplers[c.sampler].input), v: ler(a.samplers[c.sampler].output), passo: a.samplers[c.sampler].interpolation === 'STEP' }; });
    const dur = Math.max(...Object.values(trilha).map((x) => x.rotation.t.at(-1))), nq = Math.max(2, Math.round(dur * FPS) + 1), rot = new Int16Array(nq * ossosAnim.length * 4), pel = new Float32Array(nq * 3), vel = []; let ant = null;
    const em = (tr, n, T) => { let i = 1; while (i < tr.t.length - 1 && tr.t[i] < T) i++; const t0 = tr.t[i - 1], t1 = tr.t[i] ?? t0, f = t1 > t0 ? Math.min(1, Math.max(0, (T - t0) / (t1 - t0))) : 0, A = [...tr.v.slice((i - 1) * n, i * n)], B = [...tr.v.slice(Math.min(i, tr.t.length - 1) * n, (Math.min(i, tr.t.length - 1) + 1) * n)]; return n === 4 ? new Quaternion(...A).slerp(new Quaternion(...B), f) : new Vector3(...A).lerp(new Vector3(...B), f); };
    for (let q = 0; q < nq; q++) {
      const T = q / (nq - 1) * dur, W = [];
      E.nomes.forEach((n, i) => { const m = new Matrix4().compose(em(trilha[n].translation, 3, T), em(trilha[n].rotation, 4, T), new Vector3(1, 1, 1)); W[i] = E.pai[i] < 0 ? m : W[E.pai[i]].clone().multiply(m); });
      ossosAnim.forEach((n, k) => { const i = E.nomes.indexOf(n), d = new Quaternion().setFromRotationMatrix(W[i]).multiply(Q0[i].clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); rot.set([d.x, d.y, d.z, d.w].map((x) => Math.round(x * 32767)), (q * ossosAnim.length + k) * 4); });
      const p = W[E.nomes.indexOf('pelvis')].elements, p0 = W0[E.nomes.indexOf('pelvis')].elements; pel.set([(p[12] - p0[12]) / alt, (p[13] - p0[13]) / alt, (p[14] - p0[14]) / alt], q * 3);
      const m = new Vector3().setFromMatrixPosition(W[E.nomes.indexOf('hand_r')]); if (ant) vel.push(+(m.distanceTo(ant) * FPS).toFixed(1)); ant = m;
    }
    const g1 = (arr) => { const o = at; const b = Buffer.from(arr.buffer); ab.push(b); at += b.length; if (at % 4) { ab.push(Buffer.alloc(4 - at % 4)); at += 4 - at % 4; } return o; };
    clipes[a.name] = { dur: +dur.toFixed(3), q: nq, r: g1(rot), p: g1(pel) }; console.log(a.name.padEnd(24), dur.toFixed(2), 'mão:', vel.join(' ').slice(0, 170));
  }
}
fs.writeFileSync(SAIDA + 'pecas.bin', Buffer.concat(blocos)); fs.writeFileSync(SAIDA + 'anim.bin', Buffer.concat(ab));
const arred = (l) => l.map((v) => v.map((x) => +x.toFixed(5)));
fs.writeFileSync(SAIDA + 'pecas.json', JSON.stringify({ esqueletos: Object.fromEntries(Object.entries(esqueletos).map(([k, e]) => [k, { nomes: e.nomes, pai: e.pai, t: arred(e.t), r: arred(e.r) }])), ossosAnim, clipes, pecas }));
console.log('pecas.bin', (tamanho / 1e6).toFixed(2), 'MB; anim.bin', (at / 1e6).toFixed(2), 'MB');
