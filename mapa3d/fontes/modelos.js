// Personagens com os modelos animados do Quaternius (quaternius.com), compactados por demo-3d-preparo/.
// Medidas em metros na pose T; o tamanho final em casas do mapa sai de ALTURA. O personagem olha para +Z.
import * as THREE from 'three';
import { U } from './clima.js';
import { BASE, comVersao } from './base.js';
import { VERSOES } from './versoes.js';
import { RARIDADE, auraDaRoupa, auraRigida } from './aura.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), Q = THREE.Quaternion;
// A ordem dos tons de cada raça também está no app (lib/servicos/aparencia.dart): só acrescente no fim.
const PELES = ['#f3c3a0', '#dba077', '#b0754c', '#7a4c30', '#4f3020'];
// corpo: modelo de partida. prop: proporções (pernas, braços e tronco em comprimento; grosso; cabeça e mãos)
export const RACAS = {
  humano:    { nome: 'Humano', corpo: 'humano', alt: 1, peles: PELES },
  anao:      { nome: 'Anão', corpo: 'humano', alt: .78, peles: PELES, barba: 'longa', forte: 1, prop: { pernas: .66, bracos: .86, tronco: .92, grosso: 1.3, cabeca: 1.2, maos: 1.2 } },
  elfo:      { nome: 'Elfo', corpo: 'elfo', alt: 1.05, peles: ['#f8dcc2', '#e3b48e', '#b98560', '#8b88bb', '#5d5a86'], prop: { grosso: .94 } },
  halfling:  { nome: 'Halfling', corpo: 'humano', alt: .68, peles: PELES, prop: { pernas: .78, bracos: .88, tronco: .9, grosso: 1.08, cabeca: 1.38, maos: 1.15 } },
  meioorc:   { nome: 'Meio-orc', corpo: 'orc', alt: 1.07, forte: .5, peles: ['#a9ad7c', '#8f9f76', '#7a8466', '#b99c7a'], prop: { grosso: 1.05 } },
  orc:       { nome: 'Orc', corpo: 'orc', alt: 1.12, forte: 1, peles: ['#83a350', '#5f8046', '#96925a', '#4d6f55'], prop: { grosso: 1.15, maos: 1.12 } },
  draconato: { nome: 'Draconato', corpo: 'orc', cabeca: 'draconato', alt: 1.12, forte: .7, chifre: 'tras', cauda: .055, peles: ['#c04a32', '#3f74ae', '#4f9559', '#c9983c', '#cdd3d8', '#4a4e58'], prop: { grosso: 1.08, cabeca: 1.08 } },
  gnomo:     { nome: 'Gnomo', corpo: 'elfo', alt: .62, peles: PELES, prop: { pernas: .7, bracos: .84, tronco: .86, grosso: 1.08, cabeca: 1.55, maos: 1.2 } },
  infernal:  { nome: 'Infernal', corpo: 'elfo', alt: 1.03, chifre: 'curvo', cauda: .024, peles: ['#c2504f', '#94446c', '#7450a2', '#d98f7e', '#4f66a4'] },
  goblin:    { nome: 'Goblin', bicho: 'puglin', partes: ['puglin_body', 'puglin_tusks'], alt: .78, peles: [1, 2, 3] },
  diabrete:  { nome: 'Diabrete', bicho: 'imp', partes: ['imp_body', 'imp_chains', 'imp_shorts', 'imp_spikedcollar'], alt: .95, peles: [1, 2, 3] },
  minotauro: { nome: 'Minotauro', corpo: 'orc', alt: 1.4, forte: 1, chifre: 'touro', cauda: .024, peles: ['#6b4a34', '#54382a'], prop: { pernas: .9, bracos: 1.12, tronco: 1.04, grosso: 1.4, cabeca: 1.12, maos: 1.35 } },
  oni:       { nome: 'Oni', corpo: 'orc', alt: 1.36, forte: 1, chifre: 'oni', peles: ['#b23a30', '#3d5f8f'], prop: { pernas: .9, bracos: 1.12, tronco: 1.04, grosso: 1.35, cabeca: 1.08, maos: 1.3 } },
  esqueleto: { nome: 'Esqueleto', corpo: 'humano', alt: 1, ossos: true, peles: ['#d8cdb2', '#c2b594', '#e6dfcd'] },
  troll:     { nome: 'Troll', corpo: 'orc', alt: 1.42, forte: 1, peles: ['#5d8a8c'], prop: { pernas: .84, bracos: 1.2, tronco: 1.05, grosso: 1.45, cabeca: 1, maos: 1.45 } },
};
export const JOGAVEIS = ['humano', 'anao', 'elfo', 'halfling', 'meioorc', 'orc', 'draconato', 'gnomo', 'infernal'];
export const CLASSES = {
  guerreiro: { nome: 'Guerreiro', arma: 'espada', roupa: '#8c2f2b', adorno: 'Elmo' },
  ladino:    { nome: 'Ladino', arma: 'adagas', roupa: '#33363d', adorno: 'Capuz' },
  mago:      { nome: 'Mago', arma: 'cajado', roupa: '#35508f', adorno: 'Chapéu' },
  clerigo:   { nome: 'Clérigo', arma: 'maca', roupa: '#d9cfb4', adorno: 'Tiara' },
  artifice:  { nome: 'Artífice', arma: 'besta', roupa: '#c9772e', adorno: 'Óculos' },
  monge:     { nome: 'Monge', arma: 'punhos', roupa: '#c9772e', adorno: 'Faixa' },
};
export const ARMAS = {
  espada: { nome: 'Espada e escudo', clipe: 'golpe', dano: [1, 8, 3] },
  machado: { nome: 'Machado grande', clipe: 'pesada', dano: [1, 12, 3] },
  adagas: { nome: 'Duas adagas', clipe: 'estocadas', dano: [2, 4, 3] },
  maca: { nome: 'Maça e escudo', clipe: 'golpe', dano: [1, 6, 3] },
  punhos: { nome: 'Punhos', clipe: 'socos', dano: [2, 6, 3] },
  arco: { nome: 'Arco', clipe: 'arco', distancia: 'flecha', dano: [1, 8, 3] },
  besta: { nome: 'Besta', clipe: 'besta', distancia: 'virote', dano: [1, 10, 2] },
  cajado: { nome: 'Cajado', clipe: 'conjurar', distancia: 'orbe', dano: [1, 10, 3] },
  porrete: { nome: 'Porrete', clipe: 'pesada', dano: [2, 6, 4] },
  garras: { nome: 'Garras', clipe: 'garra', dano: [2, 4, 2] },
};
/** O movimento de cada arma no golpe de perto (o resto usa 'golpe'). */
export const GOLPE_DA_ARMA = { arco: 'arco', besta: 'besta', pistola: 'besta', mosquete: 'besta', espadona: 'pesada', machado: 'pesada', porrete: 'pesada', bordao: 'pesada', cajado: 'pesada', martelo: 'pesada', adaga: 'estocada', lanca: 'estocada', adagas: 'estocadas', espadas: 'estocadas', punhos: 'socos', garras: 'garra' };
export const SEXOS = { M: 'Masculino', F: 'Feminino' };
export const CABELOS = { careca: 'Careca', raspado: 'Raspado', curto: 'Curto', longo: 'Longo', coques: 'Coques', raca: 'Selvagem' };
export const BARBAS = { nenhuma: 'Sem barba', curta: 'Curta', longa: 'Longa' };
export const CORES_CABELO = ['#2a1d13', '#6a4022', '#a5672a', '#e0b964', '#b8401f', '#d3d6da', '#3f7f8c'];
export const CORES_ROUPA = ['#8c2f2b', '#35508f', '#3f6b46', '#6b3f7d', '#c9772e', '#d9cfb4', '#33363d'];

// ── carga ──
let D, ANIM; const aqui = BASE + 'modelos/', dasRacas = BASE + 'racas/';
// Os corpos de elfo, orc e goblin vêm de pacotes com licença própria e ficam numa pasta à parte (racas/).
// Sem ela, o mapa funciona igual: as raças usam o corpo humano, e goblin e diabrete viram a peça com o retrato.
let comRacas = false; export const temRacas = () => comRacas;
const TEX_RACAS = new Set(['pele_elfo_M', 'pele_elfo_F', 'pele_orc_M', 'pele_orc_F', 'pele_draconato', 'olho_verde', 'olho_orc', 'cabelo_3', 'puglin_1', 'puglin_2', 'puglin_3', 'imp_1', 'imp_2', 'imp_3']);
/** Carrega malhas e animações. aoAndar recebe de 0 a 1. */
export async function carregar(aoAndar = () => {}) {
  const total = 3.1e6; let lidos = 0;
  const pegar = async (n) => { const r = await fetch(n); if (!r.ok) throw new Error(n + ' ' + r.status); if (!r.body) return new Uint8Array(await r.arrayBuffer());
    const partes = [], l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); lidos += value.length; aoAndar(Math.min(1, lidos / total)); }
    const o = new Uint8Array(partes.reduce((a, b) => a + b.length, 0)); let k = 0; for (const p of partes) { o.set(p, k); k += p.length; } return o; };
  const ler = (j) => JSON.parse(new TextDecoder().decode(j));
  const [[j, b, a], extra] = await Promise.all([Promise.all(['pecas.json', comVersao('modelos/pecas.bin'), comVersao('modelos/anim.bin')].map((n) => pegar(aqui + n))), Promise.all(['pecas.json', 'pecas.bin'].map((n) => pegar(dasRacas + n))).catch(() => null)]);
  D = ler(j); ANIM = a.buffer; for (const k in D.pecas) D.pecas[k].b = b.buffer;
  if (extra) { const R = ler(extra[0]); for (const k in R.pecas) R.pecas[k].b = extra[1].buffer; Object.assign(D.pecas, R.pecas); Object.assign(D.esqueletos, R.esqueletos); comRacas = true; }
  else for (const k in RACAS) if (RACAS[k].corpo && RACAS[k].corpo !== 'humano') { RACAS[k].corpo = 'humano'; delete RACAS[k].cabeca; }
  for (const k in D.esqueletos) prepararEsqueleto(k);
}
const texs = new Map();
const cargas = [];
function textura(n) { if (!texs.has(n)) { let ok; const chegou = new Promise((r) => { ok = r; }); cargas.push(chegou); const t = new THREE.TextureLoader().load((TEX_RACAS.has(n) ? dasRacas : aqui) + n + '.webp', ok, undefined, ok); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.chegou = chegou; chegou.then(() => { t.pronta = true; }); texs.set(n, t); } return texs.get(n); }

/** Espera as imagens pedidas até agora. */
export const imagensProntas = () => Promise.all(cargas);
/** Adianta as imagens que ainda não foram usadas, para a troca de aparência ser imediata. */
export function adiantar() { for (const n of ['pele_humano_M', 'pele_humano_F', 'pele_elfo_M', 'pele_elfo_F', 'pele_orc_M', 'pele_orc_F', 'pele_draconato', 'cabelo_1', 'cabelo_2', 'cabelo_3', 'olho_castanho', 'olho_verde', 'olho_orc', 'couro', 'placas', 'simples']) textura(n); }

// ── visual detalhado: relevo, brilho e peças modeladas no Blender, em public/mapa3d/arte/ ──
// Dois tamanhos: 'completa' (ficha e TV) e 'leve' (combate no celular). O corpo nasce com o visual simples e troca quando as
// peças dele chegam; sem elas (rede ruim, aparelho lento), fica no simples, que continua inteiro neste arquivo.
const daArte = BASE + 'arte/', ARTE = { completa: {}, leve: {} }, pedidos = new Map(), texA = new Map(); let NV = 'completa';   // NV: o tamanho do corpo que está sendo montado
const noNivel = (nv, f) => { const antes = NV; NV = nv || antes; try { return f(); } finally { NV = antes; } };
/** Cada arma do catálogo: [folha, peça, modo]. O tipo de desenho e de golpe vem do servidor (figura3d.js). */
export const MODELOS = {
  'Espada longa': ['laminas', 'espada'], 'Espada curta': ['laminas', 'curta'], 'Cimitarra': ['laminas', 'cimitarra'], 'Rapieira': ['laminas', 'rapieira'], 'Espada grande': ['laminas', 'espadona'], 'Adaga': ['laminas', 'adaga'], 'Foice curta': ['laminas', 'foice'],
  'Machadinha': ['cabos', 'machadinha'], 'Machado de batalha': ['cabos', 'machado'], 'Machado grande': ['cabos', 'machadao'], 'Martelo leve': ['cabos', 'martelo_leve'], 'Martelo de guerra': ['cabos', 'martelo'], 'Malho': ['cabos', 'malho'], 'Picareta de guerra': ['cabos', 'picareta'],
  'Clava': ['macas', 'clava'], 'Clava grande': ['macas', 'porrete'], 'Maça': ['macas', 'maca'], 'Maça estrela': ['macas', 'estrela'], 'Mangual': ['macas', 'mangual'], 'Chicote': ['macas', 'chicote'], 'Bordão': ['macas', 'bordao'], 'Manoplas': ['macas', 'manopla', 'maos'],
  'Azagaia': ['hastes', 'azagaia'], 'Lança': ['hastes', 'lanca'], 'Tridente': ['hastes', 'tridente'], 'Alabarda': ['hastes', 'alabarda'], 'Glaive': ['hastes', 'glaive'], 'Pique': ['hastes', 'pique'],
  'Arco curto': ['tiro', 'arco_curto', 'arco'], 'Arco longo': ['tiro', 'arco_longo', 'arco'], 'Besta leve': ['tiro', 'besta_leve', 'mira'], 'Besta de mão': ['tiro', 'besta_mao', 'mira'], 'Besta pesada': ['tiro', 'besta_pesada', 'mira'], 'Pistola': ['tiro', 'pistola', 'mira'], 'Mosquete': ['tiro', 'mosquete', 'mira'], 'Funda': ['tiro', 'funda'], 'Dardo': ['tiro', 'dardo'], 'Shuriken': ['tiro', 'shuriken'],
  'Cajado': ['escudos', 'cajado'],
};
const PADRAO = { espada: 'Espada longa', espadona: 'Espada grande', espadas: 'Espada curta', adaga: 'Adaga', adagas: 'Adaga', lanca: 'Lança', bordao: 'Bordão', martelo: 'Martelo de guerra', pistola: 'Pistola', mosquete: 'Mosquete', maca: 'Maça', machado: 'Machado de batalha', porrete: 'Clava grande', cajado: 'Cajado', arco: 'Arco longo', besta: 'Besta leve' };
const ESCUDOS = { redondo: 'escudo', broquel: 'broquel', paves: 'paves' };
/** As peças do que está nas mãos: [direita, esquerda]. Vale o nome do catálogo que veio na figura; sem ele, a mais comum do tipo. */
function modelosDe(cfg, tipo) {
  const n = cfg.nomes || {}, meu = tipo === cfg.base ? n.corpo : tipo === cfg.longe ? n.distancia : null, um = MODELOS[meu] ? meu : tipo === 'machado' && cfg.classe === 'bruto' ? 'Machado grande' : PADRAO[tipo];
  return [MODELOS[um], tipo === 'adagas' || tipo === 'espadas' ? MODELOS[tipo === cfg.base && MODELOS[n.outra] ? n.outra : um] : null];
}
const folhaDo = (cfg) => (cfg.sexo === 'F' ? cfg.classe + '_F' : cfg.classe);
function precisa(cfg) {
  const R = RACAS[cfg.raca]; if (!R || R.bicho) return null; const armas = [cfg.base, cfg.longe, cfg.classe === 'mago' ? 'cajado' : null].filter(Boolean).flatMap((t) => modelosDe(cfg, t)).filter(Boolean).map((m) => m[0]), folhas = new Set([...(R.ossos ? [] : [folhaDo(cfg)]), ...armas, ...(cfg.escudo ? ['escudos'] : [])]);
  const trio = (n) => [n, n + '_n', n + '_o'], figs = [...new Set([...folhas].map((q) => q.replace('_F', '')))].flatMap(trio); if (R.ossos) figs.push('trama_n');
  else figs.push(...trio('couro'), ...trio('simples'), ...trio('bordado'), 'trama_n', 'cabelo_1', 'cabelo_1_n', 'cabelo_2', 'cabelo_2_n', ...(['guerreiro', 'clerigo'].includes(cfg.classe) ? trio('cota') : []), ...(R.corpo === 'humano' ? [...trio('pele_humano_' + (cfg.sexo === 'F' ? 'F' : 'M')), 'olho_castanho'] : []));
  const doPacote = R.ossos || R.corpo === 'humano' ? [] : [R.cabeca === 'draconato' ? 'pele_draconato' : `pele_${R.corpo}_${cfg.sexo === 'F' ? 'F' : 'M'}`, R.corpo === 'elfo' ? 'olho_verde' : 'olho_orc', ...(cfg.cabelo === 'raca' ? ['cabelo_3'] : [])];
  return { folhas: [...folhas], figs, doPacote };
}
/** Já dá para montar este corpo com o visual detalhado? */
const arteNaMao = (cfg, nv) => { const p = precisa(cfg); return !!p && p.folhas.every((q) => ARTE[nv][q]) && p.figs.every((n) => texA.get(nv + '/' + n)?.pronta) && p.doPacote.every((n) => texs.get(n)?.pronta); };
/** A mesma configuração, já com o visual detalhado se as peças estão aqui. */
export const comArte = (cfg, nv) => (nv && cfg && !cfg.criatura && arteNaMao(cfg, nv) ? { ...cfg, det: nv } : cfg);
/** Baixa (uma vez só) as peças e as imagens que este personagem usa. Falha se alguma não vier; a próxima vez tenta de novo. */
async function prepararArte(cfg, nv) {
  const p = precisa(cfg); if (!p) throw new Error('sem peças');
  await Promise.all([...p.folhas.map((q) => folha(nv, q)), ...p.figs.map((n) => noNivel(nv, () => arte(n)).chegou), ...p.doPacote.map((n) => textura(n).chegou)]);
}
function folha(nv, q) {
  const k = nv + '/' + q; if (!pedidos.has(k)) pedidos.set(k, (async () => { const r = await fetch(daArte + k + '.bin?v=' + VERSOES.arte); if (!r.ok) throw new Error(k + ' ' + r.status); ARTE[nv][q] = abrirFolha(await r.arrayBuffer()); })().catch((e) => { pedidos.delete(k); throw e; })); return pedidos.get(k);
}
/** Formato em mapa3d/preparo/arte/compactar.py. Peça com nome terminado em _l ganha a do outro lado, espelhada; "so_" marca a que não tem par. */
function abrirFolha(b) {
  const h = new DataView(b).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), z = 4 + h, o = [];
  for (const d of j.pecas) {
    const p = new Int16Array(b, z + d.p, d.v * 3), q = new Int16Array(b, z + d.q, d.v * 2), u = new Uint16Array(b, z + d.u, d.v * 2), pos = new Float32Array(d.v * 3), nor = new Float32Array(d.v * 3), uv = new Float32Array(d.v * 2), g = new THREE.BufferGeometry();
    for (let i = 0; i < d.v; i++) { pos[i * 3] = p[i * 3] * 1e-4; pos[i * 3 + 1] = p[i * 3 + 1] * 1e-4; pos[i * 3 + 2] = p[i * 3 + 2] * 1e-4; uv[i * 2] = u[i * 2] / 65535; uv[i * 2 + 1] = u[i * 2 + 1] / 65535;
      let x = q[i * 2] / 32767, y = q[i * 2 + 1] / 32767; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = w / l; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute((d.v < 65536 ? new Uint16Array(b, z + d.i, d.t * 3) : new Uint32Array(b, z + d.i, d.t * 3)).slice(), 1));
    const so = d.n.startsWith('so_'), n = so ? d.n.slice(3) : d.n; o.push([n, g]); if (!so && n.endsWith('_l')) o.push([n.slice(0, -1) + 'r', espelhar(g)]);
  }
  return o;
}
/** Solta da placa de vídeo as imagens de um tamanho que não se usa mais. */
export function soltarArte(nv) { for (const [k, x] of texA) if (k.startsWith(nv + '/')) x.dispose(); }
const peca = (folha, nome) => ARTE[NV][folha]?.find((x) => x[0] === nome)?.[1];
function espelhar(g) { const e = g.clone(), i = e.index.array; e.scale(-1, 1, 1); for (let k = 0; k < i.length; k += 3) { const x = i[k]; i[k] = i[k + 1]; i[k + 1] = x; } return e; }
const DE_COR = new Set(['guerreiro', 'ladino', 'mago', 'clerigo', 'artifice', 'monge', 'bruto', 'laminas', 'cabos', 'macas', 'hastes', 'tiro', 'escudos', 'couro', 'simples', 'bordado', 'cota', 'cabelo_1', 'cabelo_2', 'olho_castanho', 'pele_humano_M', 'pele_humano_F']);
function arte(n) {
  const k = NV + '/' + n; if (!texA.has(k)) { let x; const chegou = new Promise((sim, nao) => { x = new THREE.TextureLoader().load(daArte + k + '.webp?v=' + VERSOES.arte, () => { x.pronta = true; sim(); }, undefined, () => { texA.delete(k); nao(new Error('sem imagem ' + k)); }); }); chegou.catch(() => {}); x.chegou = chegou; x.flipY = false; if (DE_COR.has(n)) x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = NV === 'leve' ? 4 : 8; texA.set(k, x); } return texA.get(k);
}
/** No celular, o material comum: os extras (brilho do pano, verniz do olho) pesam e não aparecem daquele tamanho. */
const material = (o, extra) => (NV === 'leve' ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, ...extra }));
/** Material com cor, relevo, aspereza, metal e sombra de contato. pano: a cor da roupa entra onde o alfa marca. */
function rico(n, cor, { pano = false, orm = true, relevo = 1, claro = 1.2, rug = 1, fisico = null, lados = false } = {}) {
  return guardado(['rico', NV, n, cor, pano, relevo, lados].join(), () => {
    const m = material({ map: arte(n), normalMap: arte(n + '_n'), color: pano || !cor ? '#fff' : new THREE.Color(cor).multiplyScalar(claro), roughness: rug, metalness: orm ? 1 : 0, side: lados ? THREE.DoubleSide : THREE.FrontSide }, fisico);
    m.normalScale.set(relevo, -relevo); if (orm) { m.roughnessMap = m.metalnessMap = m.aoMap = arte(n + '_o'); m.aoMapIntensity = 1; }
    if (pano) { const u = { value: new THREE.Color(cor).multiplyScalar(pano === true ? 1.5 : pano) }; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.uniforms.uTecido = u; s.fragmentShader = 'uniform vec3 uTecido;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); float pano = clamp(tx.a * 2. - 1., 0., 1.); diffuseColor.rgb *= tx.rgb * mix(vec3(' + (n === 'couro' || n === 'simples' ? '.46' : '1.') + '), uTecido, pano);'); }; m.customProgramCacheKey = () => 'tecido-rico' + (n === 'couro' || n === 'simples'); }
    return m;
  });
}
const TECIDO = (cor, k = 1) => guardado(['trama', NV, cor, k].join(), () => { const m = material({ color: new THREE.Color(cor).multiplyScalar(k), roughness: .92, side: THREE.DoubleSide, vertexColors: true, normalMap: arte('trama_n') }, { sheen: .22, sheenRoughness: .5, sheenColor: new THREE.Color(cor).lerp(new THREE.Color('#fff'), .15) }); m.normalScale.set(.55, -.55); return m; });
const BORDADO = () => rico('bordado', null, { lados: true, relevo: .8 });
const CRISTAL = () => guardado('cristal' + NV, () => material({ color: '#58c4ff', emissive: '#1f8fe0', emissiveIntensity: 1.5, roughness: .06, metalness: 0, flatShading: true }, { clearcoat: 1 }));
const pregas = (a, f) => { const w = Math.sin(a * 10 + 1.5 * Math.sin(a * 2 + .7) + f * .9) + .45 * Math.sin(a * 17 + 2.1 + f * 1.7) + .3 * Math.sin(a * 5 - f * 2.2); return Math.sign(w) * Math.abs(w / 1.5) ** .8; };   // -1 (fundo) a 1 (crista)
/** Pano com pregas: ponto(f, a, prega) → [x, y, z]; o fundo da prega escurece. */
function drapear(E, voltas, lados, ponto, peso, { arco = PI * 2, ini = 0, rx = 9, ry = 9, fundo = .5 } = {}) {
  if (NV === 'leve') { voltas = Math.max(2, Math.round(voltas * .5)); lados = Math.round(lados * .5); }
  const pos = [], uv = [], cor = [], ji = [], jw = [], idx = [];
  for (let r = 0; r <= voltas; r++) for (let c = 0; c <= lados; c++) { const f = r / voltas, a = ini + c / lados * arco, p = pregas(a, f), s = 1 - fundo * Math.min(1, f * 1.6 + .15) * Math.max(0, .35 - p) / 1.35; pos.push(...ponto(f, a, p)); uv.push(c / lados * rx, f * ry); cor.push(s, s, s);
    const w = (peso ? peso(f, a) : [['root', 1]]).filter((x) => x[1] > .001).slice(0, 4), t = w.reduce((x, y) => x + y[1], 0); for (let k = 0; k < 4; k++) { ji.push(w[k] ? E.i[w[k][0]] : 0); jw.push(w[k] ? w[k][1] / t : 0); } if (r < voltas && c < lados) { const i = r * (lados + 1) + c; idx.push(i, i + 1, i + lados + 1, i + 1, i + lados + 2, i + lados + 1); } }
  const g = new THREE.BufferGeometry(), F = (x, n) => new THREE.Float32BufferAttribute(x, n); g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('color', F(cor, 3)); if (peso) { g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(ji, 4)); g.setAttribute('skinWeight', F(jw, 4)); } g.setIndex(idx); g.computeVertexNormals();
  if (Math.abs(arco - PI * 2) < 1e-6) { const n = g.attributes.normal; for (let r = 0; r <= voltas; r++) { const i = r * (lados + 1), j = i + lados, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); } }
  return g;
}

// ── esqueletos e animações ──
const ESQ = {};
function prepararEsqueleto(k) {
  const e = D.esqueletos[k], m = []; e.nomes.forEach((n, i) => { const l = new THREE.Matrix4().compose(V(...e.t[i]), new Q(...e.r[i]), V(1, 1, 1)); m[i] = e.pai[i] < 0 ? l : m[e.pai[i]].clone().multiply(l); });
  ESQ[k] = { ...e, i: Object.fromEntries(e.nomes.map((n, i) => [n, i])), pos: m.map((x) => V().setFromMatrixPosition(x)), q: m.map((x) => new Q().setFromRotationMatrix(x)), clipes: {} };
}
/** Leva uma animação para um esqueleto: cada osso gira, no espaço do personagem, o mesmo que girou no modelo original. */
function clipe(k, nome) {
  const E = ESQ[k]; if (E.clipes[nome]) return E.clipes[nome];
  const bicho = k !== 'M' && k !== 'F', c = D.clipes[nome], n = E.nomes.length, na = D.ossosAnim.length, cru = new Int16Array(ANIM, c.r, c.q * na * 4), pel = new Float32Array(ANIM, c.p, c.q * 3), rot = new Float32Array(c.q * n * 4), g = [], de = E.nomes.map((x) => D.ossosAnim.indexOf(x)), q = new Q();
  for (let f = 0; f < c.q; f++) for (let i = 0; i < n; i++) {
    const a = de[i], o = (f * na + a) * 4; g[i] ||= new Q();
    if (a < 0) g[i].copy(E.q[i]); else g[i].set(cru[o], cru[o + 1], cru[o + 2], cru[o + 3]).normalize().multiply(E.q[i]);
    if ((bicho || /^Zombie/.test(nome)) && /neck|Head/.test(E.nomes[i])) g[i].slerp(q.copy(E.q[i]), .75);   // corpo curvado, rosto para a frente
    if (E.pai[i] < 0) q.copy(g[i]); else q.copy(g[E.pai[i]]).invert().multiply(g[i]);
    q.toArray(rot, (f * n + i) * 4);
  }
  return E.clipes[nome] = { dur: c.dur, q: c.q, rot, pel };
}

// ── materiais ──
const mats = new Map();
const guardado = (k, f) => { if (!mats.has(k)) { const m = f(); if (m.isMeshStandardMaterial) m.defines.FIGURA = ''; mats.set(k, m); } return mats.get(k); };   // FIGURA: o ambiente trata quem luta com mais luz
/** Textura neutra que recebe a cor. Com máscara, só o tecido (alfa da imagem) muda de cor. */
function pintado(tex, cor, { mascara = false, metal = 0, rug = .8, claro = 1.2 } = {}) {
  return guardado([tex, cor, mascara, metal].join(), () => {
    const m = new THREE.MeshStandardMaterial({ map: textura(tex), roughness: rug, metalness: metal, color: mascara ? '#fff' : new THREE.Color(cor).multiplyScalar(claro) });
    if (mascara) {
      const u = { value: new THREE.Color(cor).multiplyScalar(1.5) };
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.uniforms.uTecido = u; s.fragmentShader = 'uniform vec3 uTecido;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); float pano = clamp(tx.a * 2. - 1., 0., 1.); diffuseColor.rgb *= mix(tx.rgb, tx.rgb * uTecido, pano);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1. - pano);'); };
      m.customProgramCacheKey = () => 'tecido';
    }
    return m;
  });
}
const liso = (cor, { metal = 0, rug = .8, brilho = 0, lados = false } = {}) => guardado(['liso', cor, metal, rug, brilho, lados].join(), () => new THREE.MeshStandardMaterial({ color: cor, metalness: metal, roughness: rug, emissive: brilho ? cor : '#000', emissiveIntensity: brilho, side: lados ? THREE.DoubleSide : THREE.FrontSide }));
const ACO = () => liso('#aeb6be', { metal: .55, rug: .36 }), OURO = () => liso('#d9a441', { metal: .6, rug: .35 }), COURO = () => liso('#5a3a22'), PAU = () => liso('#6d4726'), PANO = (c) => liso(c, { lados: true, rug: .9 });
const geos = new Map(), geo = (t, ...a) => { const k = t + a.join(); if (!geos.has(k)) geos.set(k, new THREE[t + 'Geometry'](...a)); return geos.get(k); };
function por(pai, g, m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.castShadow = o.receiveShadow = true; pai.add(o); return o; }
const grupo = (pai, p = [0, 0, 0], r = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); pai.add(g); return g; };

// ── armas: a lâmina e o cabo seguem +Z na pose T; o escudo olha para cima (+Y), sobre o antebraço ──
function armar(tipo, dir, esq, bracoE, costas, comEscudo) {
  const adaga = (m) => { por(m, geo('Cylinder', .016, .018, .13, 8), COURO(), [0, 0, 0], [PI / 2, 0, 0]); por(m, geo('Box', .12, .025, .025), OURO(), [0, 0, .075]); por(m, geo('Cone', .034, .33, 4), ACO(), [0, 0, .25], [PI / 2, 0, 0], [1, 1, .35]); };
  const escudo = () => { const e = grupo(bracoE, [.13, .075, 0]); por(e, geo('Cylinder', .3, .3, .035, 24), PAU()); por(e, geo('Torus', .3, .026, 8, 28), ACO(), [0, .01, 0], [PI / 2, 0, 0]); por(e, geo('Sphere', .085, 14, 8, 0, PI * 2, 0, PI / 2), OURO(), [0, .015, 0]); for (let i = 0; i < 4; i++) por(e, geo('Box', .035, .012, .5), ACO(), [0, .018, 0], [0, i * PI / 4, 0], [1, 1, i % 2 ? .001 : 1.08]); };
  if (comEscudo) escudo();
  const lamina = (m, k = 1, larg = 1) => { por(m, geo('Cylinder', .017, .019, .19 * (k > 1 ? 1.5 : 1), 8), COURO(), [0, 0, k > 1 ? -.05 : 0], [PI / 2, 0, 0]); por(m, geo('Sphere', .03, 10, 8), OURO(), [0, 0, k > 1 ? -.2 : -.11]); por(m, geo('Box', .24, .03, .035), OURO(), [0, 0, .11], [0, 0, 0], [larg, 1, 1]);
    por(m, geo('Box', .062, .016, .66), ACO(), [0, 0, .12 + .33 * k], [0, 0, 0], [larg, larg, k]); por(m, geo('Cone', .044, .12, 4), ACO(), [0, 0, .18 + .66 * k], [PI / 2, PI / 4, 0], [larg, 1, .27 * larg]); };
  if (tipo === 'espadona') lamina(dir, 1.5, 1.35);
  else if (tipo === 'espadas') { lamina(dir, .7); lamina(esq, .7); }
  else if (tipo === 'adaga') adaga(dir);
  else if (tipo === 'lanca') { por(dir, geo('Cylinder', .018, .02, 1.75, 8), PAU(), [0, 0, .25], [PI / 2, 0, 0]); por(dir, geo('Cone', .045, .24, 4), ACO(), [0, 0, 1.22], [PI / 2, 0, 0], [1, 1, .35]); por(dir, geo('Cylinder', .026, .026, .06, 8), OURO(), [0, 0, 1.1], [PI / 2, 0, 0]); }
  else if (tipo === 'bordao') { por(dir, geo('Cylinder', .022, .025, 1.6, 8), PAU(), [0, 0, .1], [PI / 2, 0, 0]); for (const z of [-.66, .86]) por(dir, geo('Cylinder', .03, .03, .1, 8), ACO(), [0, 0, z], [PI / 2, 0, 0]); }
  else if (tipo === 'martelo') { por(dir, geo('Cylinder', .02, .023, .95, 8), PAU(), [0, 0, .2], [PI / 2, 0, 0]); por(dir, geo('Box', .34, .15, .16), ACO(), [0, 0, .7]); por(dir, geo('Box', .06, .17, .18), OURO(), [0, 0, .7]); }
  else if (tipo === 'pistola') { const g = grupo(dir, [-.08, .02, 0], [0, -PI / 2, 0]); por(g, geo('Cylinder', .018, .02, .3, 8), ACO(), [0, .03, .16], [PI / 2, 0, 0]); por(g, geo('Box', .035, .05, .22), PAU(), [0, .01, .06]); por(g, geo('Box', .035, .13, .05), PAU(), [0, -.05, -.03], [.4, 0, 0]); }
  else if (tipo === 'mosquete') { const g = grupo(dir, [-.1, .03, .02], [0, -PI / 2, 0]); por(g, geo('Cylinder', .016, .019, .85, 8), ACO(), [0, .035, .38], [PI / 2, 0, 0]); por(g, geo('Box', .04, .055, .6), PAU(), [0, 0, .16]); por(g, geo('Box', .04, .1, .24), PAU(), [0, -.03, -.2], [-.15, 0, 0]); }
  else if (tipo === 'espada') {
    por(dir, geo('Cylinder', .017, .019, .19, 8), COURO(), [0, 0, 0], [PI / 2, 0, 0]); por(dir, geo('Sphere', .03, 10, 8), OURO(), [0, 0, -.11]); por(dir, geo('Box', .24, .03, .035), OURO(), [0, 0, .11]);
    por(dir, geo('Box', .062, .016, .66), ACO(), [0, 0, .45]); por(dir, geo('Cone', .044, .12, 4), ACO(), [0, 0, .84], [PI / 2, PI / 4, 0], [1, 1, .27]); por(dir, geo('Box', .016, .022, .56), liso('#838c95', { metal: .6, rug: .4 }), [0, 0, .42]);
  } else if (tipo === 'maca') {
    por(dir, geo('Cylinder', .017, .02, .56, 8), PAU(), [0, 0, .18], [PI / 2, 0, 0]); por(dir, geo('Sphere', .075, 12, 10), ACO(), [0, 0, .5]); for (let i = 0; i < 6; i++) por(dir, geo('Box', .022, .085, .15), OURO(), [Math.cos(i * PI / 3) * .075, Math.sin(i * PI / 3) * .075, .5], [0, 0, i * PI / 3 + PI / 2]);
  } else if (tipo === 'machado') {
    por(dir, geo('Cylinder', .02, .023, 1.15, 8), PAU(), [0, 0, .22], [PI / 2, 0, 0]); for (const s of [-1, 1]) por(dir, geo('Cylinder', .2, .07, .035, 16, 1, false, -PI / 3, PI * 2 / 3), ACO(), [s * .02, 0, .66], [0, s * PI / 2, 0]); por(dir, geo('Cone', .03, .12, 8), ACO(), [0, 0, .84], [PI / 2, 0, 0]);
  } else if (tipo === 'porrete') {
    por(dir, geo('Cylinder', .1, .035, .85, 10), PAU(), [0, 0, .28], [PI / 2, 0, 0]); for (let i = 0; i < 9; i++) { const a = i * 2.4; por(dir, geo('Cone', .025, .08, 6), ACO(), [Math.cos(a) * .1, Math.sin(a) * .1, .42 + (i % 3) * .1], [0, 0, a - PI / 2]); }
  } else if (tipo === 'adagas') { adaga(dir); adaga(esq); }
  else if (tipo === 'cajado') {
    por(dir, geo('Cylinder', .021, .026, 1.55, 8), PAU(), [0, 0, .12], [PI / 2, 0, 0]); por(dir, geo('Torus', .085, .02, 8, 16, 4.7), PAU(), [0, 0, .97], [0, PI / 2, .4]); por(dir, geo('Icosahedron', .062, 1), liso('#7fd0ff', { brilho: 1.4, rug: .3 }), [0, 0, .97]).name = 'joia';
  } else if (tipo === 'arco') {
    const a = grupo(esq); por(a, geo('Torus', .5, .017, 6, 26, 2.2), PAU(), [-.30, 0, 0], [PI / 2, 0, -1.1]); por(a, geo('Cylinder', .004, .004, .89, 4), liso('#e8e0cc'), [-.075, 0, 0], [PI / 2, 0, 0]);
    const al = grupo(costas, [-.05, .02, -.17], [0, 0, -.4]); por(al, geo('Cylinder', .065, .055, .46, 12), COURO()); for (const [x, z] of [[-.02, 0], [.025, .015], [0, -.025]]) { por(al, geo('Cylinder', .006, .006, .2, 5), PAU(), [x, .28, z]); por(al, geo('Cone', .022, .08, 4), liso('#c94b3b'), [x, .36, z]); }
  } else if (tipo === 'besta') {
    const b = grupo(dir, [-.1, .03, .02], [0, -PI / 2, 0]); por(b, geo('Box', .05, .065, .6), PAU(), [0, 0, .12]); por(b, geo('Torus', .25, .019, 6, 18, PI * .8), ACO(), [0, .02, .18], [PI / 2, 0, PI * .1]); por(b, geo('Cylinder', .005, .005, .47, 4), liso('#e8e0cc'), [0, .025, .255], [0, 0, PI / 2]); por(b, geo('Cylinder', .01, .01, .36, 6), ACO(), [0, .05, .28], [PI / 2, 0, 0]);
  } else if (tipo === 'punhos') { for (const [m, s] of [[dir, 1], [esq, -1]]) por(m, geo('Cylinder', .044, .047, .13, 12), liso('#e6dcc3'), [s * .1, .005, 0], [0, 0, PI / 2]); }
}

/** Põe nas mãos as armas detalhadas; sem as peças, o desenho simples. */
function empunhada(cfg, tipo, d, e, b, c) {
  const comEscudo = cfg.escudo && UMA_MAO.has(tipo), [um, dois] = cfg.det ? modelosDe(cfg, tipo) : [], M = (f) => rico(f, cfg.roupa, { pano: 1.55, lados: true }), F = cfg.sexo === 'F', esc = comEscudo && cfg.det ? peca('escudos', ESCUDOS[cfg.tipoEscudo] || 'escudo') : null;
  if (esc) por(b, esc, M('escudos'), [F ? .09 : .12, F ? .092 : .098, 0]); const g = um && peca(um[0], um[1]); if (!g || (dois && !peca(dois[0], dois[1]))) return tipo !== 'arremesso' && armar(tipo, d, e, b, c, comEscudo && !esc);
  const [folha, nome, modo] = um, mat = M(folha);
  if (modo === 'arco') { por(e, g, mat); if (cfg.classe !== 'artifice') por(c, peca('tiro', 'aljava'), mat, [-.05, .02, cfg.classe === 'guerreiro' || cfg.classe === 'clerigo' ? -.215 : -.19], [0, 0, -.4]); }
  else if (modo === 'mira') por(grupo(d, [-.1, .03, .02], [0, -PI / 2, 0]), g, mat);
  else if (modo === 'maos') { por(d, g, mat); por(e, espelhar(g), mat).userData.fundida = true; }
  else { por(d, g, mat); if (dois) por(e, peca(dois[0], dois[1]), M(dois[0])); }
  if (nome === 'cajado') por(d, peca(folha, 'cristal'), CRISTAL());
}

/** Liga o brilho da raridade no que está nas mãos: a arma de cada mão, o arco com a aljava e o escudo. */
function acender(cfg, tipo, [d, e, b, c]) {
  const r = cfg.raridades; if (!r) return; const minha = tipo === cfg.longe && tipo !== cfg.base ? r.distancia : tipo === cfg.base ? r.corpo : null, dupla = tipo === 'adagas' || tipo === 'espadas';
  auraRigida(d, minha); auraRigida(e, dupla ? r.outra : minha, { halo: tipo !== 'arco' }); auraRigida(c, minha, { halo: false, base: .08 }); auraRigida(b, r.maos, { halo: false, base: .14 });
}

// ── roupas por classe: peças do pacote + acessórios feitos por código ──
const ROUPAS = {
  guerreiro: { placas: ['body', 'arms', 'legs', 'boots', 'kneepads', 'pauldron', 'bracer', 'belts'], capa: true, corpo: ['cabeca', 'maos'] },
  ladino:    { couro: ['body', 'arms', 'legs', 'boots', 'bracer', 'belts'], corpo: ['cabeca', 'maos'] },
  mago:      { simples: ['body', 'arms', 'feet'], saia: { y: .1, abre: .27, barra: true }, capa: true, corpo: ['cabeca', 'maos', 'antebracos'], F: { corpo: ['cabeca', 'maos'] } },
  clerigo:   { placas: ['body', 'arms', 'boots', 'bracer', 'pauldron'], saia: { y: .3, abre: .23, barra: true }, tabardo: true, corpo: ['cabeca', 'maos'] },
  artifice:  { simples: ['body', 'arms', 'legs', 'feet'], couro: ['belts', 'bracer'], avental: true, corpo: ['cabeca', 'maos', 'antebracos'], F: { corpo: ['cabeca', 'maos'] } },
  monge:     { simples: ['legs'], corpo: ['cabeca', 'maos', 'bracos', 'antebracos', 'torso', 'canelas', 'pes'], faixa: true, F: { simples: ['legs', 'body', 'arms'], corpo: ['cabeca', 'maos', 'canelas', 'pes'] } },
  bruto:     { couro: ['legs', 'boots', 'bracer', 'belts'], corpo: ['cabeca', 'maos', 'bracos', 'antebracos', 'torso'] },
};

/** Proporções: cada osso ganha uma escala na pose T e os filhos acompanham. */
function proporcoes(E, p = {}) {
  const { pernas = 1, bracos = 1, tronco = 1, grosso = 1, cabeca = 1.1, maos = 1.12 } = p, esc = E.nomes.map((n) => /Head/.test(n) ? V(cabeca, cabeca, cabeca) : /hand|index|middle|ring|pinky|thumb/.test(n) ? V(maos, maos, maos) : /upperarm|lowerarm/.test(n) ? V(bracos, grosso, grosso) : /thigh|calf/.test(n) ? V(grosso, pernas, grosso) : /foot|ball/.test(n) ? V(grosso, 1, Math.sqrt(grosso)) : /spine|neck|clavicle|pelvis/.test(n) ? V(grosso, tronco, grosso) : V(1, 1, 1));
  const pos = []; E.nomes.forEach((n, i) => { const k = E.pai[i]; pos[i] = k < 0 ? E.pos[i].clone() : E.pos[i].clone().sub(E.pos[k]).multiply(esc[k]).add(pos[k]); });
  const pe = E.i.foot_l, sobe = pos[pe].y - E.pos[pe].y; pos.forEach((v, i) => { if (E.pai[i] >= 0) v.y -= sobe; });
  return { pos, esc };
}
/** Junta peças do mesmo material numa malha só, já com as proporções e a força aplicadas. */
function costurar(E, P, forca, lista, deforma) {
  const ds = lista.map((n) => { const d = D.pecas[n]; if (!d) console.warn('sem peça', n); return d; }).filter(Boolean), nv = ds.reduce((a, d) => a + d.v, 0), nt = ds.reduce((a, d) => a + d.t * 3, 0);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ji = new Uint8Array(nv * 4), jw = new Float32Array(nv * 4), idx = new Uint16Array(nt); let b = 0, bi = 0; const v = V(), a = V(), s = V(), n = V();
  for (const d of ds) {
    const p = new Int16Array(d.b, d.p, d.v * 3), no = new Int8Array(d.b, d.n, d.v * 3), u = new Uint16Array(d.b, d.u, d.v * 2), j = new Uint8Array(d.b, d.j, d.v * 4), w = new Uint8Array(d.b, d.w, d.v * 4), m = d.d !== undefined && forca ? new Int16Array(d.b, d.d, d.v * 3) : null, t = new Uint16Array(d.b, d.i, d.t * 3);
    for (let i = 0; i < d.v; i++) {
      v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); if (m) v.add(a.set(m[i * 3], m[i * 3 + 1], m[i * 3 + 2]).multiplyScalar(forca)); v.multiplyScalar(1e-4); deforma?.(v);
      s.set(0, 0, 0); n.set(0, 0, 0); for (let k = 0; k < 4; k++) { const x = w[i * 4 + k] / 255; if (!x) continue; const o = j[i * 4 + k]; s.addScaledVector(a.copy(v).sub(E.pos[o]).multiply(P.esc[o]).add(P.pos[o]), x); n.x += x / P.esc[o].x; n.y += x / P.esc[o].y; n.z += x / P.esc[o].z; }
      s.toArray(pos, (b + i) * 3); a.set(no[i * 3] * n.x, no[i * 3 + 1] * n.y, no[i * 3 + 2] * n.z).normalize().toArray(nor, (b + i) * 3);
      for (let k = 0; k < 4; k++) { ji[(b + i) * 4 + k] = j[i * 4 + k]; jw[(b + i) * 4 + k] = w[i * 4 + k] / 255; } uv[(b + i) * 2] = u[i * 2] / 65535; uv[(b + i) * 2 + 1] = u[i * 2 + 1] / 65535;
    }
    for (let i = 0; i < t.length; i++) idx[bi + i] = t[i] + b; b += d.v; bi += t.length;
  }
  return geometria(pos, nor, uv, ji, jw, idx);
}
function geometria(pos, nor, uv, ji, jw, idx) {
  const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(pos, 3)); if (nor) g.setAttribute('normal', new A(nor, 3)); if (uv) g.setAttribute('uv', new A(uv, 2)); g.setAttribute('skinIndex', new A(ji, 4)); g.setAttribute('skinWeight', new A(jw, 4)); g.setIndex(new A(idx, 1)); if (!nor) g.computeVertexNormals(); return g;
}
/** As peças rígidas da roupa numa malha só, cada vértice preso ao seu osso: um desenho por personagem em vez de um por peça. */
function presas(E, P, lista) {
  const nv = lista.reduce((a, [, g]) => a + g.attributes.position.count, 0), ni = lista.reduce((a, [, g]) => a + g.index.count, 0), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ji = new Uint8Array(nv * 4), jw = new Float32Array(nv * 4), idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let b = 0, bi = 0;
  for (const [osso, g] of lista) {
    const i = E.i[osso], o = E.pos[i], n = P.pos[i], e = P.esc[i], p = g.attributes.position.array, q = g.attributes.normal.array, t = g.index.array, c = p.length / 3; uv.set(g.attributes.uv.array, b * 2);
    for (let v = 0; v < c; v++) { const k = (b + v) * 3; pos[k] = (p[v * 3] - o.x) * e.x + n.x; pos[k + 1] = (p[v * 3 + 1] - o.y) * e.y + n.y; pos[k + 2] = (p[v * 3 + 2] - o.z) * e.z + n.z; const x = q[v * 3] / e.x, y = q[v * 3 + 1] / e.y, z = q[v * 3 + 2] / e.z, l = Math.hypot(x, y, z) || 1; nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l; ji[(b + v) * 4] = i; jw[(b + v) * 4] = 1; }
    for (let v = 0; v < t.length; v++) idx[bi + v] = t[v] + b; b += c; bi += t.length;
  }
  return geometria(pos, nor, uv, ji, jw, idx);
}
/** Tubo de pano ou cauda, já preso aos ossos. anel(f) → {y, z, rx, rz}; peso(f, ângulo) → [[osso, peso], …] */
function tubo(E, voltas, lados, ponto, peso, arco = PI * 2, ini = 0) {
  const pos = [], ji = [], jw = [], idx = []; for (let r = 0; r <= voltas; r++) for (let c = 0; c <= lados; c++) { const f = r / voltas, a = ini + c / lados * arco; pos.push(...ponto(f, a)); const w = peso(f, a).filter((x) => x[1] > .001).slice(0, 4), t = w.reduce((s, x) => s + x[1], 0); for (let k = 0; k < 4; k++) { ji.push(w[k] ? E.i[w[k][0]] : 0); jw.push(w[k] ? w[k][1] / t : 0); } if (r < voltas && c < lados) { const i = r * (lados + 1) + c, n = i + lados + 1; idx.push(i, n, i + 1, i + 1, n, n + 1); } }
  return geometria(new Float32Array(pos), null, null, new Uint8Array(ji), new Float32Array(jw), new Uint16Array(idx));
}

/** A pele encolhe por baixo da roupa, para não furar o pano. */
const entre = (x, a, b) => suave(Math.min(1, Math.max(0, (x - a) / (b - a)))), AFINAR = (F, capuz) => { const by = F ? 1.40 : 1.425, bz = F ? -.082 : -.06, tz = F ? -.05 : -.03, p = F ? .053 : 0, dedo = (v, k) => { v.y = by + (v.y - by) * k; v.z = bz + (v.z - bz) * k; }; return {
  torso: (v) => { const k = 1 - .11 * entre(1.535 - p - v.y, 0, .05); v.x *= k; v.z = tz + (v.z - tz) * k; },
  cabeca: (v) => { const f = entre((capuz ? 1.560 : 1.530) - p - v.y, 0, .035); v.x *= 1 - (capuz ? .24 : .10) * f; v.z = tz + (v.z - tz) * (1 - (capuz ? .30 : .16) * f); v.y -= .012 * f; if (capuz) { const g = entre(v.y, 1.69 - p, 1.78 - p), h = F ? -.066 : -.012; v.x *= 1 - .16 * g; v.z = h + (v.z - h) * (1 - .14 * g); v.y -= .020 * g; } },
  bracos: (v) => dedo(v, .80), antebracos: (v) => dedo(v, .66 + .34 * entre(Math.abs(v.x), F ? .41 : .505, F ? .455 : .555)), manga: (v) => dedo(v, 1 - .10 * entre((F ? .29 : .37) - Math.abs(v.x), 0, .04)),
  canelas: (v) => { const c = v.x > 0 ? .088 : -.088, z = F ? -.055 : -.035, k = 1 - .10 * entre(v.y, .10, .16); v.x = c + (v.x - c) * k; v.z = z + (v.z - z) * k; } }; };
/** Desdobra o pano em volta do corpo, em metros, para receber cota de malha ou trama do mesmo tamanho em toda parte. */
function enrolar(g, passo, braco) {
  const n = g.toNonIndexed(), p = n.attributes.position, u = new Float32Array(p.count * 2), volta = (r) => Math.max(1, Math.round(2 * PI * r / passo));
  for (let i = 0; i < p.count; i += 3) { const mx = (Math.abs(p.getX(i)) + Math.abs(p.getX(i + 1)) + Math.abs(p.getX(i + 2))) / 3, b = braco && mx > braco, q = b ? volta(.058) : volta(.155), a = []; for (let k = 0; k < 3; k++) { const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k); a.push(b ? Math.atan2(z + .06, y - 1.41) / (2 * PI) : Math.atan2(x, z + .02) / (2 * PI)); u[(i + k) * 2 + 1] = (b ? x : y) / passo; }
    const m = Math.max(...a); for (let k = 0; k < 3; k++) u[(i + k) * 2] = (m - a[k] > .5 ? a[k] + 1 : a[k]) * q; }
  n.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return n;
}
const COTA = () => rico('cota', null, { claro: 1, relevo: 1.1, lados: true }), VEU = (cor, k) => guardado(['veu', NV, cor, k].join(), () => { const m = TECIDO(cor, k).clone(); m.vertexColors = false; return m; });
/** Corta o cano da bota que fica por baixo da caneleira. */
function semCano(g) { const p = g.attributes.position, i = g.index.array, n = []; for (let k = 0; k < i.length; k += 3) { const y = Math.max(p.getY(i[k]), p.getY(i[k + 1]), p.getY(i[k + 2])), y2 = Math.min(p.getY(i[k]), p.getY(i[k + 1]), p.getY(i[k + 2])); if (y < .47 && y2 > .165 && Math.abs(p.getX(i[k])) < .25) continue; n.push(i[k], i[k + 1], i[k + 2]); } g.setIndex(n); return g; }
/** Junta as peças rígidas de cada osso por material: menos trabalho para o celular desenhar. */
function fundir(fig, fora, so = null) {
  fig.updateMatrixWorld(true); const raizes = so || []; if (!so) fig.traverse((o) => { if (o.isBone) for (const c of o.children) if (!c.isBone) raizes.push(c); });
  for (const r of raizes) {
    const por = new Map(), inv = r.matrixWorld.clone().invert(), ver = (o) => { if (fora.has(o)) return; if (o.isMesh) { if (!por.has(o.material)) por.set(o.material, []); por.get(o.material).push(o); } o.children.forEach(ver); }; ver(r);
    for (const [m, l] of por) { if (l.length < 2 || m.map) continue; const ps = [], ns = [];
      for (const o of l) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); ps.push(g.attributes.position.array); ns.push(g.attributes.normal.array); o.removeFromParent(); }
      const junta = (a) => { const s = new Float32Array(a.reduce((x, y) => x + y.length, 0)); let k = 0; for (const x of a) { s.set(x, k); k += x.length; } return new THREE.BufferAttribute(s, 3); }, g = new THREE.BufferGeometry(); g.setAttribute('position', junta(ps)); g.setAttribute('normal', junta(ns)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.fundida = true; r.add(o); }
  }
}

const UMA_MAO = new Set(['espada', 'maca', 'adaga', 'pistola']);
export const ALTURA = 1.58;   // altura do humano em casas
// corpo de fantasma (vê-se através), de sombra e de pedra: o mesmo personagem com outro material
const ENCANTOS = { fantasma: ['#cfe6ff', .5, '#7fb4e6', .55], sombra: ['#0c0a14', .8, '#2a1450', .5], pedra: ['#8b8a84', 1, '#000000', 0] };
function encantar(raiz, tipo) {
  const [cor, opaco, luz, forca] = ENCANTOS[tipo]; raiz.traverse((o) => { if (!o.isMesh || o.userData.encanto) return; const brilha = o.material.emissiveIntensity > 1; o.userData.encanto = true; if (brilha) return;
    o.material = guardado(['encanto', tipo, o.material.uuid].join(), () => new THREE.MeshStandardMaterial({ map: tipo === 'fantasma' ? o.material.map : null, color: cor, roughness: .85, emissive: luz, emissiveIntensity: forca, transparent: opaco < 1, opacity: opaco, side: o.material.side })); if (opaco < 1) o.castShadow = false; });
}
export const montar = (cfg) => noNivel(cfg.det, () => montarCorpo(cfg));
function montarCorpo(cfg) {
  const R = RACAS[cfg.raca], s = R.bicho || (cfg.sexo === 'F' ? 'F' : 'M'), E = ESQ[s], forca = R.forte || 0, P = proporcoes(E, R.bicho ? { cabeca: 1, maos: 1 } : R.prop), fig = new THREE.Group(), ossos = E.nomes.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
  E.nomes.forEach((n, i) => { const k = E.pai[i]; if (k < 0) { b0(ossos[i], P.pos[i], E.q[i]); fig.add(ossos[i]); } else { const iq = E.q[k].clone().invert(); b0(ossos[i], P.pos[i].clone().sub(P.pos[k]).applyQuaternion(iq), iq.multiply(E.q[i])); ossos[k].add(ossos[i]); } });
  function b0(b, p, q) { b.position.copy(p); b.quaternion.copy(q); }
  fig.updateMatrixWorld(true); const esq = new THREE.Skeleton(ossos), malhas = [];
  const vestir = (g, m, r = 'roupa') => { const o = new THREE.SkinnedMesh(g, m); o.userData.r = r; o.bind(esq, new THREE.Matrix4()); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; fig.add(o); malhas.push(o); return o; };
  /** Grupo preso a um osso, mas orientado como o personagem na pose T. */
  const preso = (n, dx = 0, dy = 0, dz = 0, escala = 1) => { const i = E.i[n], g = new THREE.Group(), q = E.q[i].clone().invert(); g.quaternion.copy(q); g.position.set(dx, dy, dz).applyQuaternion(q); g.scale.setScalar(escala); ossos[i].add(g); return g; };
  const olhar = (g, m) => vestir(g, m, 'nada'), drapar = (g, m) => vestir(g, m, 'saia');   // olhos, cabelo e barba não brilham; a saia da túnica conta como peito e pernas
  const O = (n) => P.pos[E.i[n]], cor = cfg.roupa, cab = P.esc[E.i.Head].x, gr = R.prop?.grosso || 1; let cauda = null, capa = null, topoSimples = null;
  if (R.bicho) vestir(costurar(E, P, 0, R.partes), guardado('bicho' + R.bicho + cfg.pele, () => new THREE.MeshStandardMaterial({ map: textura(R.bicho + '_' + cfg.pele), roughness: .75 })));
  else if (R.ossos) {   // só os ossos, com duas brasas nos olhos
    vestir(costurar(E, P, 0, ['M_ossos']), liso(cfg.pele, { rug: .7 })); const rosto = preso('Head', 0, 0, 0, cab);
    for (const x of [-1, 1]) por(rosto, geo('Sphere', .014, 8, 6), liso(cfg.olhos || '#7fd0ff', { brilho: 2.2 }), [x * .034, .108, .046]);
    if (cfg.coroa) { por(rosto, geo('Torus', .098, .01, 6, 24), OURO(), [0, .185, -.012], [PI / 2 - .12, 0, 0], [.88, 1.08, 1.6]); for (let i = 0; i < 8; i++) por(rosto, geo('Cone', .014, .06, 4), OURO(), [Math.cos(i * PI / 4) * .086, .22 + Math.sin(i * PI / 4) * .012, Math.sin(i * PI / 4) * .105 - .012]); }
    if (cfg.manto && cfg.det) { const cint = O('pelvis').y + .1; vestir(drapear(E, 30, 96, (f, a, p) => { const r = f ** .85, o = 1 + .05 * Math.sin(a * 3 + 1) * f, m = p * (.004 + .018 * f); return [Math.cos(a) * ((.16 + .15 * r) * o + m), cint - (cint - .16 - .05 * Math.sin(a * 11)) * f, Math.sin(a) * ((.13 + .15 * r) * o + m) + .01]; }, (f, a) => { const e = .5 + .5 * Math.max(-1, Math.min(1, Math.cos(a) * 1.6)), b = Math.max(0, f - .12); return [['pelvis', 1 - Math.min(.92, b)], ['thigh_l', b * e], ['thigh_r', b * (1 - e)]]; }, { rx: 12, ry: 8 }), TECIDO(cor, .8)); }
    else if (cfg.manto) { const cint = O('pelvis').y + .1; vestir(tubo(E, 7, 24, (f, a) => { const o = 1 + .07 * Math.sin(a * 7) * f, r = f ** .85; return [Math.cos(a) * (.16 + .15 * r) * o, cint - (cint - .16 - .05 * Math.sin(a * 11)) * f, Math.sin(a) * (.13 + .15 * r) * o + .01]; }, (f, a) => { const e = .5 + .5 * Math.max(-1, Math.min(1, Math.cos(a) * 1.6)), b = Math.max(0, f - .12); return [['pelvis', 1 - Math.min(.92, b)], ['thigh_l', b * e], ['thigh_r', b * (1 - e)]]; }), PANO(cor)); }
  } else {
    const T = { ...ROUPAS[cfg.classe], ...(s === 'F' && ROUPAS[cfg.classe].F) }, cabeca = R.cabeca || R.corpo, dragao = R.cabeca === 'draconato', capuz = cfg.classe === 'ladino' && cfg.cabeca, corCab = cfg.corCabelo, humano = R.corpo === 'humano', novas = cfg.det && ARTE[NV][folhaDo(cfg)], AFINA = AFINAR(s === 'F', capuz && novas), texPele = dragao ? 'pele_draconato' : `pele_${R.corpo}_${s}`, oco = cfg.oco ? liso('#07080c', { rug: 1 }) : null;
    const brilhoDaPele = { sheen: .35, sheenRoughness: .45, sheenColor: new THREE.Color('#ff7a55'), specularIntensity: .8 }, pele = !novas ? pintado(texPele, cfg.pele, { rug: dragao ? .55 : .7 }) : humano ? rico(texPele, cfg.pele, { rug: .92, relevo: 1.15, claro: 1.08, fisico: brilhoDaPele }) : guardado(['peleRica', NV, texPele, cfg.pele].join(), () => material({ map: textura(texPele), color: new THREE.Color(cfg.pele).multiplyScalar(1.12), roughness: dragao ? .5 : .62 }, brilhoDaPele)), pan = (n) => rico(n, cor, { pano: n === 'couro' ? 1.12 : 1.4 });
    if (novas) Object.assign(T, { guerreiro: { placas: 0, cota: ['body', 'arms'], couro: ['legs', 'boots'] }, clerigo: { placas: 0, cota: ['body', 'arms'], couro: ['legs', 'boots'] }, ladino: { couro: ['body', 'arms', 'legs', 'boots', 'bracer'], capa: true }, artifice: { simples: ['body', 'arms', 'legs'], couro: ['boots'] }, monge: { faixa: false }, bruto: { couro: ['legs', 'boots'] } }[cfg.classe]);
    const nu = T.corpo.includes('torso'), sob = novas ? T.corpo.filter((x) => AFINA[x] && (x === 'canelas' || !nu)) : [];
    const cq = O('pelvis').y + .1; if (T.saia && T.cota) T.saia = { ...T.saia, abre: .285 };
    if (T.cota) vestir(enrolar(costurar(E, P, forca, T.cota.map((x) => `${s}_couro_${x}`), T.saia ? (v) => { const k = 1 - .36 * entre(cq - v.y, -.02, .05); v.x *= k; v.z = -.02 + (v.z + .02) * k; } : null), .075, s === 'F' ? .15 : .20), COTA()); for (const x of sob) vestir(costurar(E, P, forca, [`${s}_${x === 'cabeca' ? cabeca : R.corpo}_${x}`], AFINA[x]), oco || pele, 'pele');
    vestir(costurar(E, P, forca, T.corpo.filter((x) => !sob.includes(x)).map((x) => `${s}_${x === 'cabeca' ? cabeca : R.corpo}_${x}`)), oco || pele, 'pele');
    olhar(costurar(E, P, 0, [`${s}_${R.corpo}_olhos`]), cfg.oco ? liso('#7fd0ff', { brilho: 2.5 }) : novas ? guardado(['olhoRico', NV, R.corpo].join(), () => material({ map: humano ? arte('olho_castanho') : textura(R.corpo === 'elfo' ? 'olho_verde' : 'olho_orc'), roughness: .18 }, { clearcoat: 1, clearcoatRoughness: .04 })) : guardado('olho' + R.corpo, () => new THREE.MeshStandardMaterial({ map: textura({ elfo: 'olho_verde', orc: 'olho_orc', humano: 'olho_castanho' }[R.corpo]), roughness: .25 })));
    if (novas && T.simples?.includes('arms')) vestir(costurar(E, P, forca, [`${s}_simples_arms`], cfg.classe === 'monge' ? (v) => { AFINA.manga(v); const k = 1 - .42 * entre(Math.abs(v.x), s === 'F' ? .385 : .47, s === 'F' ? .415 : .50); v.y = (s === 'F' ? 1.40 : 1.425) + (v.y - (s === 'F' ? 1.40 : 1.425)) * k; v.z = (s === 'F' ? -.082 : -.06) + (v.z - (s === 'F' ? -.082 : -.06)) * k; } : AFINA.manga), pan('simples'));
    // a coxa some por baixo da saia; o cós da calça entra atrás do cinto
    const calca = cfg.classe === 'clerigo' ? (v) => { const k = 1 - .42 * entre(v.y, .42, .58), c = (v.x > 0 ? .085 : -.085) * (1 - entre(v.y, .82, .95)); v.x = c + (v.x - c) * k; v.z = -.03 + (v.z + .03) * k; } : cfg.classe === 'bruto' ? (v) => { const k = 1 - .16 * entre(v.y, cq - .01, cq + .03); v.x *= k; v.z = -.02 + (v.z + .02) * k; } : null;
    if (novas) for (const tipo of ['couro', 'simples']) { if (!T[tipo]) continue; const l = T[tipo].filter((x) => !(tipo === 'simples' && x === 'arms')).map((x) => `${s}_${tipo}_${x}`); if (capuz && tipo === 'couro') vestir(enrolar(costurar(E, P, forca, [`${s}_couro_hood`]), .06), VEU(cor, 1.5)); if (l.length) vestir(cfg.classe === 'guerreiro' ? semCano(costurar(E, P, forca, l)) : costurar(E, P, forca, l, calca), pan(tipo)); }
    else for (const tipo of ['placas', 'couro', 'simples']) { if (!T[tipo]) continue; const l = T[tipo].map((x) => `${s}_${tipo === 'simples' ? 'simples' : 'couro'}_${x}`); if (capuz && tipo === 'couro') l.push(`${s}_couro_hood`); vestir(costurar(E, P, forca, l), pintado(tipo, cor, { mascara: true, metal: tipo === 'placas' ? .45 : 0, rug: tipo === 'placas' ? .45 : .85 })); }
    const fio = (n) => novas ? rico(n, corCab, { orm: false, rug: n === 'cabelo_2' ? .66 : .52, claro: 1.45, relevo: n === 'cabelo_2' ? 1 : 1.4, fisico: { specularIntensity: n === 'cabelo_2' ? .45 : .9, sheen: .4, sheenRoughness: .4, sheenColor: new THREE.Color(corCab).multiplyScalar(1.6) } }) : pintado(n, corCab, { claro: 1.3 });
    // cabelo, sobrancelha e barba
    const H = E.pos[E.i.Head], um = [], dois = [], tres = [];
    if (R.corpo === 'humano' && !cfg.oco) (s === 'M' ? um : dois).push(`${s}_humano_sobrancelha`);
    if (!dragao && !capuz && !cfg.oco) { const c = cfg.cabelo, chapeu = cfg.cabeca && ['mago', 'guerreiro'].includes(cfg.classe) && c !== 'careca' ? (c === 'longo' || c === 'raca' ? c : 'raspado') : c; if (chapeu === 'raspado' || chapeu === 'curto') um.push(`${s}_cab_${chapeu}`); else if (chapeu === 'longo' || chapeu === 'coques') dois.push(`${s}_cab_${chapeu}`); else if (chapeu === 'raca') tres.push(`${s}_${R.corpo === 'orc' ? 'orc' : 'elfo'}_cabelo`); }
    if (um.length) olhar(costurar(E, P, 0, um), fio('cabelo_1')); if (dois.length) olhar(costurar(E, P, 0, dois, novas && cfg.cabeca ? (v) => { const f = s === 'F', k = 1 - (['mago', 'guerreiro'].includes(cfg.classe) ? .20 : 0) * entre(v.y, f ? 1.634 : 1.70, f ? 1.684 : 1.75); v.x *= k; v.z = (f ? -.066 : -.02) + (v.z + (f ? .066 : .02)) * k; } : null), fio('cabelo_2')); if (tres.length) olhar(costurar(E, P, 0, tres), pintado('cabelo_3', corCab, { claro: 1.5 }));
    if (cfg.barba !== 'nenhuma' && !dragao) olhar(costurar(E, P, 0, [`${s}_cab_barba`], cfg.barba === 'longa' ? (v) => { const y = H.y + .005 - v.y; if (y > 0) { v.y -= y * 2.3; v.z += y * .35; v.x *= 1 - Math.min(.5, y * 2.2); } } : null), fio('cabelo_1'));
    // pano solto: túnica, tabardo, avental e faixa
    const cint = O('pelvis').y + .1, qx = .165 * gr, qz = .135 * gr, pesoSaia = (f, a) => { const e = .5 + .5 * Math.max(-1, Math.min(1, Math.cos(a) * 1.6)), b = T.saia && T.cota ? Math.min(.96, Math.max(0, f - .04) * 2.1) : Math.max(0, f - .12) * 1.05; const c = Math.max(0, f - .55) * 1.1; return [['pelvis', 1 - Math.min(.92, b)], ['thigh_l', b * e * (1 - c)], ['thigh_r', b * (1 - e) * (1 - c)], [e > .5 ? 'calf_l' : 'calf_r', b * c * Math.max(e, 1 - e)]]; };
    const saia = (y, abre, arco, ini, folga = 0, voltas = 9, lados = 26) => tubo(E, voltas, lados, (f, a) => { const o = 1 + .05 * Math.sin(a * 7) * f, r = folga + f ** .85; return [Math.cos(a) * (qx + folga + (abre * gr - qx * .55) * r) * o, cint + (y - cint) * f, Math.sin(a) * (qz + folga + (abre * gr * .9 - qz * .5) * r) * o + .01]; }, pesoSaia, arco, ini);
    if (T.saia && novas) { const sr = (fx, dx = 0) => (f, a, p) => { const g = fx(f), r = g ** .85, amp = .020 * g ** 1.15 + .003, o = 1 + .035 * Math.sin(a * 3 + 1) * g; return [Math.cos(a) * ((qx + (T.saia.abre * gr - qx * .55) * r) * o + p * amp + dx), cint + (T.saia.y - cint) * g + .008 * Math.sin(a * 4) * g, Math.sin(a) * ((qz + (T.saia.abre * gr * .9 - qz * .5) * r) * o + p * amp + dx) + .01]; };
      drapar(drapear(E, 34, 132, sr((f) => f), pesoSaia, { rx: 14, ry: 9 }), TECIDO(cor, .80)); if (T.saia.barra) { const de = (f) => 1 - .085 * (1 - f); const g = drapear(E, 4, 132, (f, a) => sr(de, .004)(f, a, pregas(a, de(f))), (f, a) => pesoSaia(de(f), a), { rx: 3, ry: 1, fundo: .2 }); drapar(g, BORDADO()); } }
    else if (T.saia) { drapar(saia(T.saia.y, T.saia.abre), PANO(cor)); if (T.saia.barra) { const d = (T.saia.y - cint); drapar(tubo(E, 1, 26, (f, a) => { const g = 1 - .07 * (1 - f), o = 1.012 + .05 * Math.sin(a * 7) * g, r = g ** .85; return [Math.cos(a) * (qx + (T.saia.abre * gr - qx * .55) * r) * o, cint + d * g, Math.sin(a) * (qz + (T.saia.abre * gr * .9 - qz * .5) * r) * o + .01]; }, (f, a) => pesoSaia(1 - .07 * (1 - f), a)), OURO()); } }
    if (T.tabardo && novas) for (const [m, r, y0, g0] of [[TECIDO('#8c2f2b', .85), 0, 0, 1], [BORDADO(), .003, .93, .07]]) drapar(drapear(E, m === BORDADO() ? 3 : 26, 34, (f0, a, p0) => { const f = y0 + g0 * f0, g = f ** .85, p = pregas(a, f), k = .010 * g; return [Math.cos(a) * (qx + .020 + ((T.saia.abre + .006) * gr - qx * .55) * g + p * k + r), cint + (.25 - cint) * f, Math.sin(a) * (qz + .022 + ((T.saia.abre + .006) * gr * .9 - qz * .5) * g + p * k + r) + .01]; }, (f, a) => pesoSaia(y0 + g0 * f, a), { arco: .95, ini: PI / 2 - .475, rx: m === BORDADO() ? 1.2 : 2, ry: m === BORDADO() ? 1 : 9, fundo: .3 }), m);
    else if (T.tabardo) { drapar(saia(.26, .235, 1.1, PI / 2 - .55, .014), PANO('#8c2f2b')); const p = preso('spine_03', 0, .02, .155 * gr); por(p, geo('Torus', .055, .013, 8, 20), OURO()); for (let i = 0; i < 8; i++) por(p, geo('Cone', .013, .05, 4), OURO(), [Math.cos(i * PI / 4) * .085, Math.sin(i * PI / 4) * .085, 0], [0, 0, i * PI / 4 - PI / 2]); }
    if (T.avental && novas) drapar(drapear(E, 14, 30, (f, a, p) => { const g = f ** .85, k = .006 * g; return [Math.cos(a) * (qx + .020 + .036 * g + p * k), cint - .03 + (.50 - cint) * f, Math.sin(a) * (qz + .022 + .042 * g + p * k) + .01]; }, pesoSaia, { arco: 2.0, ini: PI / 2 - 1.0, rx: 4, ry: 5, fundo: .25 }), TECIDO('#5a3a22', .8));
    else if (T.avental) drapar(saia(.48, .19, 2.2, PI / 2 - 1.1, .018, 6, 14), PANO('#5a3a22'));
    if (T.faixa) { vestir(tubo(E, 2, 22, (f, a) => [Math.cos(a) * qx * 1.02, cint - .02 - f * .09, Math.sin(a) * qz * 1.06 + .008], () => [['pelvis', 1]]), PANO(cor)); vestir(saia(.52, .17, .5, PI / 2 + .15, .02, 5, 3), PANO(cor)); const p = preso('spine_03', 0, 0, 0); por(p, geo('Torus', .19, .035, 6, 22), PANO(cor), [0, -.02, .012], [PI / 2 - .12, .62, 0], [1 * gr, .82 * gr, 1]); }
    if (T.capa && novas) { const lad = cfg.classe === 'ladino', g = preso('spine_03', 0, lad ? (s === 'F' ? .165 : .205) : s === 'F' ? .085 : .13, (s === 'F' && !lad ? -.090 : -.118) * gr), w = (lad ? .20 : .215) * gr, h = O('spine_03').y - (cfg.classe === 'mago' ? .30 : cfg.classe === 'ladino' ? .70 : .36); capa = grupo(g); const alto = (cfg.classe === 'guerreiro' ? -.062 : lad ? -.040 : -.034), pt = (de) => (f0, a, p0, fora = 0) => { const f = de(f0), x = a, p = pregas(a * 2.1 + .4, f), amp = .006 + .026 * f; return [x * w * (1 + f * .46), -h * f - (lad ? .075 * x * x * (1 - f) : 0) + .010 * Math.cos(x * PI * 1.5) * f, alto + (lad ? .030 * Math.max(0, 1 - f * 5) : 0) - .035 - f * .11 + x * x * .055 * (1 - f * .4) + p * amp - fora]; };
      const cg = drapear(E, 36, 72, pt((f) => f), null, { arco: 2, ini: -1, rx: 7, ry: 12, fundo: .55 }), q = pt((f) => .925 + .075 * f), bg = drapear(E, 3, 72, (f, a, p) => q(f, a, p, .003), null, { arco: 2, ini: -1, rx: 1.4, ry: 1, fundo: .2 }), dg = drapear(E, 3, 72, (f, a, p) => q(f, a, p, -.003), null, { arco: 2, ini: -1, rx: 1.4, ry: 1, fundo: .2 }); por(capa, cg, TECIDO(cor, lad ? 1.15 : .62)); if (cfg.classe !== 'ladino') { por(capa, bg, BORDADO()); por(capa, dg, BORDADO()); } }
    else if (T.capa) { const g = preso('spine_03', 0, .13, -.115 * gr); capa = grupo(g); const w = .21 * gr, h = O('spine_03').y - (cfg.classe === 'mago' ? .32 : .42), ps = [], ix = []; for (let r = 0; r <= 8; r++) for (let c = 0; c <= 8; c++) { const f = r / 8, x = c / 4 - 1; ps.push(x * w * (1 + f * .42), -h * f, -.035 - f * .1 + x * x * .07 * (1 - f * .4) + Math.sin(c * 2.2) * .014 * f); if (r < 8 && c < 8) { const i = r * 9 + c; ix.push(i, i + 1, i + 9, i + 1, i + 10, i + 9); } } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); cg.setIndex(ix); cg.computeVertexNormals(); por(capa, cg, PANO('#' + new THREE.Color(cor).multiplyScalar(.75).getHexString())); }
    // cabeça: chifres e acessório
    const topo = preso('Head', 0, 0, 0, cab), chifre = '#e9dfc6';
    if (R.chifre === 'tras') for (const x of [-1, 1]) { por(topo, geo('Cone', .026, .2, 8), liso(chifre), [x * .068, .2, -.06], [-1.05, 0, x * -.22]); por(topo, geo('Cone', .016, .1, 6), liso(chifre), [x * .1, .12, -.03], [-1.2, 0, x * -.7]); }
    if (R.chifre === 'curvo') for (const x of [-1, 1]) { const c = grupo(topo, [x * .055, .175, .055], [0, x * -.5, 0]); por(c, geo('Torus', .085, .017, 7, 12, 2.1), liso('#40302e'), [0, .02, -.085], [0, PI / 2, .4]); }
    if (R.chifre === 'touro') for (const x of [-1, 1]) { por(topo, geo('Cylinder', .026, .034, .13, 8), liso(chifre), [x * .13, .175, .01], [0, 0, x * -1.35]); por(topo, geo('Cone', .026, .2, 8), liso(chifre), [x * .205, .275, .02], [.1, 0, x * -.16]); }
    if (R.chifre === 'oni') for (const x of [-1, 1]) por(topo, geo('Cone', .024, .16, 8), liso(chifre), [x * .055, .27, .075], [.35, 0, x * -.2]);
    if (novas) { const l = novas.filter(([osso]) => E.i[osso] !== undefined && (osso !== 'Head' || cfg.cabeca)); if (l.length) vestir(presas(E, P, l), rico(cfg.classe, cor, { pano: 1.55, lados: true })); }
    if (cfg.cabeca && !novas) {
      if (!R.chifre) topoSimples = topo;
      if (cfg.classe === 'guerreiro') { por(topo, geo('Sphere', .128, 20, 12, 0, PI * 2, 0, PI * .55), ACO(), [0, .105, .005], [-.1, 0, 0], [.93, 1.08, 1.06]); por(topo, geo('Torus', .121, .013, 8, 26), OURO(), [0, .092, .008], [PI / 2 - .1, 0, 0], [.95, 1.08, 1]); por(topo, geo('Box', .02, .1, .014), ACO(), [0, .06, .138]); for (let i = 0; i < 7; i++) por(topo, geo('Sphere', .035, 8, 6), PANO(cor), [0, .235 - Math.abs(i - 2) * .013, .075 - i * .036], [0, 0, 0], [.55, 1.5, 1]); }
      if (cfg.classe === 'mago') { const c = grupo(topo, [0, .155, -.016], [-.27, 0, 0]), m = PANO(cor); por(c, geo('Cylinder', .12, .205, .03, 28, 1), m, [0, .02, 0]); por(c, geo('Cylinder', .068, .127, .19, 20), m, [0, .115, 0]); por(c, geo('Cylinder', .03, .069, .15, 16), m, [0, .275, -.018], [-.25, 0, 0]); por(c, geo('Cone', .031, .15, 12), m, [0, .4, -.075], [-.8, 0, 0]); por(c, geo('Cylinder', .118, .13, .035, 24), OURO(), [0, .045, 0]); }
      if (cfg.classe === 'clerigo') { por(topo, geo('Torus', .113, .009, 8, 28), OURO(), [0, .125, .006], [PI / 2 - .16, 0, 0], [.95, 1.12, 1]); por(topo, geo('Octahedron', .022, 0), liso('#6fc0e8', { brilho: .5, rug: .2 }), [0, .145, .13]); }
      if (cfg.classe === 'artifice') for (const x of [-1, 1]) { por(topo, geo('Torus', .034, .011, 8, 18), OURO(), [x * .042, .142, .112], [-.45, x * .25, 0]); por(topo, geo('Sphere', .031, 12, 8), liso('#7fc6d8', { rug: .12, metal: .3 }), [x * .042, .14, .106], [0, 0, 0], [1, 1, .5]); if (x > 0) por(topo, geo('Torus', .112, .011, 6, 26), COURO(), [0, .132, .004], [PI / 2 - .2, 0, 0], [.95, 1.1, 1]); }
      if (cfg.classe === 'monge') { por(topo, geo('Torus', .112, .014, 6, 26), PANO(cor), [0, .125, .004], [PI / 2 - .12, 0, 0], [.95, 1.12, 1.3]); for (const x of [-1, 1]) por(topo, geo('Box', .025, .17, .006), PANO(cor), [x * .02, .05, -.135], [.25, 0, x * .2]); }
    }
    if (R.cauda) { const o = O('pelvis'), g = grupo(preso('pelvis', 0, .02, -.1)); cauda = []; let p = g; const c = R.cauda, m = R.cabeca ? pele : liso(cfg.pele, { rug: .7 }); for (let i = 0; i < 9; i++) { const q = grupo(p, i ? [0, 0, -.095] : [0, 0, 0], [i < 5 ? -.2 : .18, 0, 0]); por(q, geo('Sphere', 1, 10, 8), m, [0, 0, -.045], [0, 0, 0], [c * (1 - i * .09), c * (1 - i * .09), .075]); cauda.push(q); p = q; } if (!R.cabeca) por(p, geo('Cone', .045, .1, 4), m, [0, 0, -.12], [-PI / 2, 0, 0], [1, 1, .4]); cauda[0].rotation.x = -.75; void o; }
  }
  fundir(fig, new Set([capa, cauda?.[0]])); if (cfg.efeito) encantar(fig, cfg.efeito);
  // o brilho da raridade: cada pedaço do corpo mostra a peça que a pessoa veste ali
  const bri = cfg.raridades || {};
  if (Object.keys(bri).length) {
    const dono = E.nomes.map((n) => (/neck|Head/.test(n) ? 'cabeca' : /spine|clavicle|upperarm/.test(n) ? 'peito' : /lowerarm|hand|index|middle|ring|pinky|thumb/.test(n) ? 'maos' : /foot|ball/.test(n) ? 'pes' : /calf/.test(n) ? 'canela' : 'pernas')), saiaY = (O('pelvis').y + .1) * .55, canelaY = (O('calf_l').y + O('foot_l').y) / 2;
    const luz = auraDaRoupa(malhas.filter((o) => o.userData.r !== 'nada').map((o) => [o, o.userData.r]), esq, bri, (osso, y, tipo) => { const d = dono[osso]; if (tipo === 'saia') return y < saiaY && bri.pernas ? 'pernas' : 'peito'; if (d === 'canela') return y < canelaY ? 'pes' : 'pernas'; return d === 'cabeca' && tipo !== 'roupa' ? '' : d; }); if (luz) { fig.add(luz); malhas.push(luz); }
    if (capa) auraRigida(capa, bri.peito, { halo: false, base: .04 }); if (topoSimples) auraRigida(topoSimples, bri.cabeca, { halo: false, base: .16 });
    if (RARIDADE[bri.amuleto]) { const p = preso('spine_03', 0, s === 'F' ? .02 : .05, (s === 'F' ? .125 : .15) * gr); por(p, geo('Torus', .03, .008, 8, 18), OURO()); auraRigida(por(p, geo('Octahedron', .021, 0), liso(RARIDADE[bri.amuleto][0], { brilho: 1.6, rug: .2 }), [0, 0, .008]), bri.amuleto, { halo: false }); }
  }
  /** As armas de um tipo nas mãos, prontas para mostrar e esconder (quem tem arco e espada troca na hora). */
  const m = P.esc[E.i.hand_r].x, armas = new Map(), porArma = (tipo) => noNivel(cfg.det, () => { if (!armas.has(tipo)) { const d = preso('hand_r', -.085 * m, -.028 * m, .012, Math.sqrt(m)), e = preso('hand_l', .085 * m, -.028 * m, .012, Math.sqrt(m)), b = preso('lowerarm_l'), c = preso('spine_03'), nos = [d, e, b, c]; empunhada(cfg, tipo, d, e, b, c); fundir(fig, new Set(), nos); acender(cfg, tipo, nos); if (cfg.efeito) nos.forEach((n) => encantar(n, cfg.efeito)); armas.set(tipo, { nos, d, e, giroD: d.quaternion.clone(), giroE: e.quaternion.clone() }); } return armas.get(tipo); });
  const bruta = O('Head').y + .22 * cab, alt = R.alt * ALTURA; fig.scale.setScalar(alt / bruta);
  return { fig, ossos, E, k: s, porArma, armas, P, alt, capa, cauda, malhas, esq, larg: gr };
}

// ── movimentos ──
// cada um: pedaços [animação, do segundo, ao segundo, velocidade] e o instante de cada impacto
const CLIPES = {
  golpe: { p: [['Sword_Attack', 0, 1.35, 1]], hits: [.37] },
  pesada: { p: [['Sword_Heavy_Combo', 0, 1.05, .95]], hits: [.42] },
  estocadas: { p: [['Sword_Regular_A', 0, .43, .9], ['Sword_Regular_B', 0, .53, .9]], hits: [.27, .74] },
  socos: { p: [['Punch_Jab', 0, .45, 1], ['Punch_Cross', 0, .8, 1]], hits: [.17, .64] },
  garra: { p: [['Zombie_Scratch', .25, 1.5, 1.15]], hits: [.31] },
  estocada: { p: [['Sword_Regular_B', 0, .53, .85]], hits: [.33] },
  arremesso: { p: [['Sword_Attack', 0, 1.1, 1.05]], hits: [.34] },
  giro: { p: [['Sword_Heavy_Combo', 0, 1.05, .95]], hits: [.42], roda: true },
  besta: { p: [['Pistol_Aim_Neutral', 0, .16, .3], ['Pistol_Shoot', 0, .6, 1]], hits: [.56] },
  conjurar: { p: [['Spell_Simple_Enter', 0, .53, 1], ['Spell_Simple_Shoot', 0, .5, .8]], hits: [.58] },
  arco: { p: [['Idle_Loop', 0, 1.3, 1]], hits: [.8], braco: 'arco' },
  curar: { p: [['Idle_Loop', 0, 1.5, 1]], hits: [.75], braco: 'ceu' },
  dano: { p: [['Hit_Chest', 0, .33, .8]], hits: [] },
  esquiva: { p: [['Idle_Loop', 0, .6, 1]], hits: [], desvia: .3 },
  mostrar: { p: [['Sword_Regular_A', 0, .43, .8]], hits: [] },
};
const PARADO = { espadona: 'Sword_Idle', espadas: 'Sword_Idle', adaga: 'Sword_Idle', lanca: 'Idle_Torch_Loop', bordao: 'Idle_Torch_Loop', martelo: 'Sword_Idle', espada: 'Sword_Idle', maca: 'Sword_Idle', machado: 'Sword_Idle', porrete: 'Zombie_Idle_Loop', adagas: 'Sword_Idle', cajado: 'Idle_Torch_Loop', punhos: 'Sword_Idle', garras: 'Zombie_Idle_Loop' };
const suave = (t) => t * t * (3 - 2 * t), qa = new Q(), qb = new Q(), qc = new Q(), va = V(), vb = V();

const largar = (p) => { p.malhas.forEach((m) => m.geometry.dispose()); p.fig.traverse((o) => { if (o.userData.fundida) o.geometry.dispose(); }); p.esq.dispose(); };

export class Personagem {
  constructor(cfg) {
    this.raiz = new THREE.Group(); this.giro = new THREE.Group(); this.raiz.add(this.giro);
    this.t = Math.random() * 9; this.angulo = this.alvoAngulo = 0; this.andando = 0; this.clipe = null; this.caido = this.descanso = false; this.pose = { x: 0, z: 0 };
    this.trocar(cfg);
  }
  trocar(cfg) {
    this.cfg = cfg; this.pedido = (this.pedido || 0) + 1; const antes = this.p; this.p = montar(cfg); if (antes) { this.giro.remove(antes.fig); largar(antes); }
    this.giro.add(this.p.fig); this.arma = null; this.empunhar3(cfg.arma); this.atual = null; this.de = null; this.mistura = 1; this.atualizar(0);
  }
  /** Passa para o visual detalhado ('completa' ou 'leve') assim que as peças dele chegarem; null volta ao simples. Se não vierem, fica como está. */
  async detalhar(nv) {
    const cfg = this.cfg, vez = this.pedido; if ((cfg.det || null) === (nv || null) || RACAS[cfg.raca].bicho) return;
    if (nv) try { await prepararArte(cfg, nv); } catch (e) { console.warn('visual simples:', e.message); return; }
    if (this.pedido !== vez) return; const arma = this.arma; this.trocar({ ...cfg, det: nv || undefined }); this.empunhar3(arma);
  }
  /** Troca o que está nas mãos (as peças de cada arma são feitas uma vez só). */
  empunhar3(tipo) { if (tipo === this.arma) return; if (this.arma) this.p.porArma(this.arma).nos.forEach((n) => { n.visible = false; }); this.arma = tipo; const a = this.p.porArma(tipo); a.nos.forEach((n) => { n.visible = true; }); this.p.armaD = a.d; this.p.armaE = a.e; this.p.giroD = a.giroD; this.p.giroE = a.giroE; }
  soltar() { this.clipe?.fim(); this.clipe = null; this.pedido++; largar(this.p); }
  virar(dx, dz) { if (dx || dz) this.alvoAngulo = Math.atan2(dx, dz); }
  /** Toca um movimento; resolve quando ele acaba. aoAcertar(i) é chamado em cada impacto. */
  tocar(nome, aoAcertar) {
    const c = CLIPES[nome]; let dur = 0; const partes = c.p.map(([n, a, b, v]) => { const x = { n, a, v, ini: dur, fim: dur + (b - a) / v }; dur = x.fim; return x; });
    return new Promise((fim) => { this.clipe?.fim(); this.clipe = { c, partes, dur, t: 0, fim, aoAcertar, n: 0 }; });
  }
  impactos(nome) { return CLIPES[nome].hits.length || 1; }
  /** O que tocar agora: [animação, instante, repete, chave] */
  agora() {
    const k = this.clipe; if (this.caido) { this.tq ??= 0; return ['Death01', Math.min(2.39, this.tq), false, 'morte']; }
    if (k) { const p = k.partes.find((x) => k.t < x.fim) || k.partes.at(-1); return [p.n, p.a + (Math.min(k.t, p.fim) - p.ini) * p.v, false, p.n + p.ini + k.c.hits]; }
    if (this.andando && this.cfg.efeito === 'fantasma') return ['Idle_Loop', this.t, true, 'desliza'];
    if (this.andando) { const z = this.cfg.raca === 'troll'; return z ? ['Walk_Loop', this.t * 1.5, true, 'anda'] : ['Jog_Fwd_Loop', this.t * (this.p.alt < 1.1 ? 1.25 : 1.05), true, 'anda']; }
    if (this.descanso) return ['Idle_Loop', this.t, true, 'descanso'];   // luta ganha: baixa a guarda
    const n = PARADO[this.arma] || 'Idle_Loop'; return [n, this.t, true, n];
  }
  atualizar(dt) {
    this.t += dt; const { E, k, ossos, P } = this.p, n = ossos.length;
    if (this.clipe) { const c = this.clipe; c.t += dt; while (c.n < c.c.hits.length && c.t >= c.c.hits[c.n]) { c.aoAcertar?.(c.n); c.n++; } if (!c.c.hits.length && !c.n) { c.n = 1; c.aoAcertar?.(0); } if (c.t >= c.dur && this.clipe === c) { this.clipe = null; c.fim(); } }
    if (this.caido) this.tq = (this.tq || 0) + dt * 1.15; else this.tq = 0;
    const [nome, T, volta, chave] = this.agora(), c = clipe(k, nome);
    if (this.atual !== chave) { if (this.atual) { this.de = { q: ossos.map((b) => b.quaternion.clone()), p: ossos[E.i.pelvis].position.clone() }; this.mistura = 0; } this.atual = chave; }
    this.mistura = Math.min(1, this.mistura + dt / (this.clipe ? .11 : .2));
    const f = (volta ? (T % c.dur) / c.dur : Math.min(1, Math.max(0, T / c.dur))) * (c.q - 1), i0 = Math.min(c.q - 1, Math.floor(f)), i1 = Math.min(c.q - 1, i0 + 1), u = f - i0, mm = suave(this.mistura);
    for (let i = 0; i < n; i++) { if (E.pai[i] < 0) continue; const o = ossos[i].quaternion.fromArray(c.rot, (i0 * n + i) * 4).slerp(qa.fromArray(c.rot, (i1 * n + i) * 4), u); if (mm < 1 && this.de) o.copy(qa.copy(this.de.q[i]).slerp(qb.copy(o), mm)); }
    const h = P.pos[E.i.pelvis].y, pe = ossos[E.i.pelvis], pr = ossos[E.pai[E.i.pelvis]]; va.fromArray(c.pel, i0 * 3).lerp(vb.fromArray(c.pel, i1 * 3), u).multiplyScalar(h).add(P.pos[E.i.pelvis]); va.applyQuaternion(qa.copy(pr.quaternion).invert()); pe.position.copy(va); if (mm < 1 && this.de) pe.position.copy(this.de.p).lerp(va, mm);
    this.bracos(); this.empunhar(dt);
    let d = this.alvoAngulo - this.angulo; d = Math.atan2(Math.sin(d), Math.cos(d)); this.angulo += d * (1 - Math.exp(-dt * 11)); this.giro.rotation.y = this.angulo + (this.clipe?.c.roda ? suave(Math.min(1, Math.max(0, (this.clipe.t - .15) / .55))) * PI * 2 : 0);
    // passo à frente no golpe de perto e desvio para o lado
    const q = this.clipe, g = q ? Math.sin(PI * Math.min(1, q.t / q.dur)) : 0, perto = q && ['golpe', 'pesada', 'estocadas', 'estocada', 'socos', 'garra', 'giro'].some((x) => CLIPES[x] === q.c); this.pose.z += ((perto ? g * .2 : 0) - this.pose.z) * Math.min(1, dt * 14); this.pose.x += ((q?.c.desvia ? g * q.c.desvia : 0) - this.pose.x) * Math.min(1, dt * 14); this.p.fig.position.set(this.pose.x, this.cfg.efeito === 'fantasma' && !this.caido ? .16 + Math.sin(this.t * 1.8) * .05 : 0, this.pose.z); this.p.fig.rotation.z = -this.pose.x * .8;
    this.p.cauda?.forEach((x, i) => { x.rotation.y = Math.sin(this.t * 1.9 - i * .55) * .13; });
  }
  /** Para onde o tronco aponta, visto de cima: a capa acompanha o giro no golpe. */
  rumo(q) { const f = V(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); }
  /** Cajado em pé, arco na vertical ao atirar e capa que pende para baixo mesmo com o corpo inclinado. */
  empunhar(dt) {
    const { fig, armaD, armaE, giroD, giroE, capa } = this.p, a = this.arma, k = this.clipe, no = (o) => { o.updateWorldMatrix(true, false); fig.getWorldQuaternion(qa).invert(); return o.parent.getWorldQuaternion(new Q()).premultiply(qa).invert(); };
    if (a === 'cajado' || a === 'lanca' || a === 'bordao') { const bate = k && k.c !== CLIPES.conjurar && k.c !== CLIPES.curar && k.c !== CLIPES.dano && k.c !== CLIPES.esquiva; armaD.quaternion.copy(giroD); if (!this.caido && !bate) { const magia = k?.c === CLIPES.conjurar ? Math.sin(PI * Math.min(1, k.t / k.dur)) : 0; armaD.quaternion.slerp(no(armaD).multiply(qb.setFromUnitVectors(va.set(0, 0, 1), vb.set(-.08, 1, .12 + magia * .9).normalize())), .92); } }
    if (a === 'arco') { armaE.quaternion.copy(giroE); if (k?.c === CLIPES.arco) { const f = suave(Math.min(1, k.t / .3, Math.max(0, (k.dur - k.t) / .3))); armaE.quaternion.slerp(no(armaE).multiply(qb.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)))), f); } }
    if (capa) { this.vento = (this.vento || 0) + ((this.andando ? .75 : k ? .28 : .1) - (this.vento || 0)) * Math.min(1, dt * 7); const alvo = this.caido ? qb.identity() : no(capa).multiply(qc.setFromAxisAngle(vb.set(0, 1, 0), this.rumo(no(capa).invert()))).multiply(qb.setFromAxisAngle(va.set(1, 0, 0), this.vento + Math.sin(this.t * 2.2) * .03)); capa.quaternion.slerp(alvo, dt ? Math.min(1, dt * 14) : 1); }
  }
  /** Braços que as animações grátis não têm: puxar o arco e erguer as mãos para curar. */
  bracos() {
    const b = this.clipe?.c.braco; let alvo = 0; if (b) { const t = this.clipe.t, d = this.clipe.dur; alvo = suave(Math.min(1, t / .3, Math.max(0, (d - t) / .3))); }
    if (!alvo) return; const t = this.clipe.t, solto = this.clipe.t > this.clipe.c.hits[0];
    if (b === 'ceu') { const s = Math.sin(t * 6) * .04; this.mirar('upperarm_l', .55, .8 + s, .3, alvo); this.mirar('lowerarm_l', .1, 1, .25, alvo); this.mirar('upperarm_r', -.55, .8 + s, .3, alvo); this.mirar('lowerarm_r', -.1, 1, .25, alvo); this.mirar('neck_01', 0, .93, -.3, alvo * .7); return; }
    // de lado para o alvo: braço esquerdo estica o arco, o direito puxa até o rosto
    const puxa = solto ? 0 : suave(Math.min(1, Math.max(0, (t - .25) / .4))); this.mirar('upperarm_l', .22, .02, .97, alvo); this.mirar('lowerarm_l', .06, .02, 1, alvo); this.mirar('hand_l', 0, 0, 1, alvo); this.mirar('upperarm_r', -.75, .05, .75 - puxa * .95, alvo); this.mirar('lowerarm_r', .35 + puxa * .25, .1, .9 - puxa * .1, alvo);
  }
  /** Aponta o osso para uma direção (no espaço do personagem). */
  mirar(nome, x, y, z, forca) {
    const { E, ossos, fig } = this.p, i = E.i[nome], o = ossos[i]; fig.updateWorldMatrix(true, false); o.updateWorldMatrix(true, false); fig.getWorldQuaternion(qa).invert(); o.getWorldQuaternion(qb).premultiply(qa);
    va.set(0, 1, 0).applyQuaternion(qb); vb.set(x, y, z).normalize(); const giro = new Q().setFromUnitVectors(va, vb), novo = giro.multiply(qb), pai = o.parent.getWorldQuaternion(new Q()).premultiply(qa).invert(); o.quaternion.slerp(pai.multiply(novo), forca);
  }
}
