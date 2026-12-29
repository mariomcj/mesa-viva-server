/**
 * Vídeo 3D do combate: o celular do dono grava a própria animação do mapa 3D, sem IA.
 *
 * - `roteiro3d`: do que ficou gravado da luta (quadros e diário) ao que a página public/mapa3d/filme.html desenha:
 *   quem está onde, cada golpe com a forma da arma, o que merece destaque (crítico, queda, área, golpe final) e a
 *   velocidade do resto, para o vídeo caber em cerca de um minuto.
 * - `lerFilme`: confere o que o celular mandou (as imagens já comprimidas, sem som, e a lista de sons).
 * - `finalizarFilme`: o ffmpeg junta a música da luta e os sons dos golpes e grava o MP4.
 *
 * Luta de antes desta versão não guardou o terreno nem as armas: o cenário sai do nome do lugar e as armas, da ficha.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const FPS = 30, LARGURA = 720, ALTURA = 1280;
const ALVO_S = 58;                     // o vídeo inteiro, em segundos (o que passar disso acelera e depois pula)
const MAX_DESTAQUES = 6;
const VEL_MIN = 1.5, VEL_MAX = 3;
// segundos no relógio do jogo: um golpe comum, uma magia sem ataque e um passo só de andar; e, já no vídeo, um destaque
const T_GOLPE = 2.9, T_EFEITO = 2, T_ANDAR = 0.9, S_DESTAQUE = 5.2, S_ABERTURA = 2.6, S_FIM = 3.2;
const MAX_QUADROS = 100 * FPS, MIN_QUADROS = 3 * FPS;
const MAX_FILME = 64 * 1024 * 1024;    // o vídeo inteiro, somando as partes (o codificador de alguns celulares gasta bem mais do que se pede)
const MAX_PARTES = 10;                 // cada uma cabe com folga no limite de quem está na frente do servidor
const MAX_SONS = 160;

const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const limpo = (s) => String(s ?? "").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
const r2 = (n) => Math.round(n * 100) / 100;
const lerDados = (d) => { if (!d) return null; if (typeof d === "object") return d; try { return JSON.parse(d); } catch { return null; } };

/** Nome curto do lugar para a abertura: "Cripta antiga, com pilares" vira "Cripta antiga". */
function tituloDoLugar(descricao, en) {
  let t = limpo(descricao).split(/[,.;:(—–]| - /)[0].trim();
  if (t.length > 34) { t = t.slice(0, 35).replace(/\s+\S*$/, "").replace(/\s+(de|da|do|das|dos|e|com|em|na|no|a|o|of|the|and|with|in)$/i, ""); }
  if (t.length < 3) return en ? "The battle" : "A batalha";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const juntar = (l, en) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} ${en ? "and" : "e"} ${l.at(-1)}` : l[0] || "");

/**
 * Os golpes e as magias das linhas do diário, na ordem. `idDe(texto)`: de quem é o nome com que o texto começa.
 * Golpe: { tipo: "golpe", de, para, acertou, critico, golpe, zona, danos: { id: n } }. Magia sem ataque: { tipo: "efeito", efeito, de, para, cura }.
 */
function eventosDasLinhas(linhas, idDe) {
  const eventos = [];
  for (const l of linhas || []) {
    const t = String(l.texto || ""), res = String(l.res || ""), d = lerDados(l.dados);
    if (l.tipo === "roll") {
      let g = null, m = t.match(/^(.+?) ataca (.+?): .*?→ (.*)$/);
      if (m) g = { de: idDe(m[1]), para: idDe(m[2]), acertou: /acertou/.test(m[3]), critico: /crítico/i.test(m[3]), dano: Number((m[3].match(/(\d+) de dano/) || [])[1]) || 0 };
      else if ((m = t.match(/^(.+?) · (.+?) vs (.+?)(?: \(.*?\))?: (\d+)[+-]\d+ = \d+ vs CA \d+/))) {
        const dano = Number((res.match(/(\d+) de dano/) || [])[1]) || 0;
        g = { de: idDe(m[1]), para: idDe(m[3]), acertou: l.ok === true || dano > 0, critico: Number(m[4]) === 20, dano };
      } else if (d?.golpe && Array.isArray(d.area)) g = { de: idDe(t), para: d.area[0]?.id || null, acertou: true, critico: false, dano: Number(d.area[0]?.dano) || 0 };   // sopro: sem d20
      if (g) {
        const danos = {};
        if (g.para && g.acertou) danos[g.para] = g.dano;
        for (const a of Array.isArray(d?.area) ? d.area : []) if (a?.id) danos[a.id] = Number(a.dano) || 0;
        const zona = d?.zona && Array.isArray(d.zona.casas) ? { forma: String(d.zona.forma || ""), casas: d.zona.casas.slice(0, 200).map((c) => ({ x: c.x, y: c.y })) } : null;
        if (g.para || zona) eventos.push({ tipo: "golpe", de: g.de, para: g.para, acertou: g.acertou, critico: g.critico && g.acertou, golpe: d?.golpe || null, ...(zona ? { zona } : {}), danos });
        continue;
      }
    }
    const area = l.tipo === "sys" && t.match(/^(.+?) (?:também é atingido pela área|se esquiva em parte da área): (\d+) de dano/);
    if (area) {
      const ultimo = eventos.at(-1), id = idDe(area[1]);
      if (ultimo?.tipo === "golpe" && id) ultimo.danos[id] = Number(area[2]) || 0;
      continue;
    }
    if (d?.efeito?.tipo) {
      const de = idDe(d.efeito.de), para = idDe(d.efeito.para) || de;
      if (para) eventos.push({ tipo: "efeito", efeito: String(d.efeito.tipo), de, para, ...(d.cura ? { cura: Number(d.dano?.total) || 0 } : {}) });
    }
  }
  return eventos;
}

/** Quem é o nome com que o texto começa: o nome inteiro primeiro; senão, o mais longo ("Goblin 1, Goblin 2" é o Goblin 1). */
function quemE(dados) {
  const nomes = [...(dados?.pjs || []), ...(dados?.inimigos || [])].map((p) => ({ id: p.id, k: chave(p.nome) })).filter((p) => p.k).sort((a, b) => b.k.length - a.k.length);
  return (texto) => { const k = chave(texto); return (nomes.find((n) => n.k === k) || nomes.find((n) => k.startsWith(n.k) && !/[\p{L}\p{N}]/u.test(k.charAt(n.k.length))))?.id || null; };
}
const entre = (logs, a, b) => (logs || []).filter((l) => l.id > (a.logAte || 0) && l.id <= (b.logAte || 0));

/**
 * O golpe entra no diário um pouco antes ou um pouco depois de a vida ser gravada, e o quadro do meio fica com um sem o
 * outro. Aqui a mudança da vida vai para o quadro do golpe. Devolve quadros novos; os que não precisam ficam iguais.
 */
function acertarVida(quadros, logs, idDe) {
  const qs = (quadros || []).map((q) => ({ ...q, pv: { ...q.pv } }));
  const porQuadro = qs.map((q, i) => (i ? eventosDasLinhas(entre(logs, qs[i - 1], q), idDe) : []));
  const toca = (i, id) => porQuadro[i].some((e) => (e.tipo === "golpe" ? id in e.danos : e.cura && e.para === id));
  for (let i = 1; i < qs.length; i++) {
    const ids = new Set(porQuadro[i].flatMap((e) => (e.tipo === "golpe" ? Object.keys(e.danos).filter((id) => e.danos[id] > 0) : e.cura ? [e.para] : [])));
    for (const id of ids) {
      if (qs[i].pv[id] == null || qs[i].pv[id] !== qs[i - 1].pv[id]) continue;             // a vida já mudou neste quadro
      const agora = qs[i].pv[id], dano = porQuadro[i].reduce((s, e) => s + (e.tipo === "golpe" ? e.danos[id] || 0 : e.para === id ? -(e.cura || 0) : 0), 0);
      let depois = 0, antes = 0;                                                           // o quadro em que a vida mudou
      for (let j = i + 1; j < qs.length && j <= i + 3 && !toca(j, id) && qs[j].pv[id] != null; j++) if (qs[j].pv[id] !== agora) { depois = j; break; }
      for (let j = i - 1; j > 0 && j >= i - 3 && !toca(j, id) && qs[j - 1].pv[id] != null; j--) if (qs[j - 1].pv[id] !== agora) { antes = j; break; }
      const certo = (de, para) => (de - para) * dano > 0 && (de - para === dano || para <= 0);
      if (antes && certo(qs[antes - 1].pv[id], agora) && !(depois && certo(agora, qs[depois].pv[id]))) { const v = qs[antes - 1].pv[id]; for (let k = antes; k < i; k++) qs[k].pv[id] = v; }
      else if (depois) { const v = qs[depois].pv[id]; for (let k = i; k < depois; k++) qs[k].pv[id] = v; }
    }
  }
  return qs;
}

/**
 * O roteiro do vídeo. `dados`: o que ficou guardado da luta (videos_combate.dados); `quadros`: [{ pos, pv, logAte, cena }];
 * `logs`: as linhas do diário, com `dados`. `ajuda`: { figuraDoHeroi(id), figuraDoInimigo({ nome }), cenario(mapa, ambiente) }.
 */
function roteiro3d(dados, quadros, logs, ajuda = {}) {
  const en = dados?.idioma === "en", cena = dados?.cena3d || null;
  const pessoas = [...(dados?.pjs || []).map((p) => ({ ...p, pj: true })), ...(dados?.inimigos || [])];
  const idDe = quemE(dados);
  const nomeDe = (id) => pessoas.find((p) => p.id === id)?.nome || "";
  const pjs = new Set((dados?.pjs || []).map((p) => p.id));

  const passos = [], fugidos = new Set();
  const qs = acertarVida(quadros, logs, idDe);
  for (let i = 1; i < qs.length; i++) {
    const a = qs[i - 1], b = qs[i];
    const linhas = entre(logs, a, b), eventos = eventosDasLinhas(linhas, idDe);
    const pvA = a.pv || {}, pvB = b.pv || {};
    // quem foge ou se rende sai do mapa de pé, em vez de cair
    const saem = linhas.filter((l) => l.tipo !== "narr" && /foge do combate|larga as armas e se rende/.test(l.texto || "")).map((l) => ({ id: idDe(l.texto), rende: /se rende/.test(l.texto) })).filter((x) => x.id && !fugidos.has(x.id));
    for (const x of saem) fugidos.add(x.id);
    const caem = Object.keys(pvB).filter((id) => (pvA[id] ?? 1) > 0 && pvB[id] <= 0 && !fugidos.has(id));
    const moveu = Object.keys(b.pos || {}).some((id) => !a.pos?.[id] || a.pos[id][0] !== b.pos[id][0] || a.pos[id][1] !== b.pos[id][1]) || Object.keys(a.pos || {}).some((id) => !b.pos?.[id]);
    if (!moveu && !eventos.length && !caem.length && !saem.length) continue;
    // a vida depois de cada golpe: o último que toca em alguém deixa a vida que o jogo gravou
    const corrente = { ...pvA };
    eventos.forEach((e, k) => {
      const mexe = e.tipo === "golpe" ? Object.entries(e.danos).map(([id, n]) => [id, -n]) : e.cura ? [[e.para, e.cura]] : [];
      e.pv = {};
      for (const [id, n] of mexe) {
        const volta = eventos.slice(k + 1).some((o) => (o.tipo === "golpe" ? id in o.danos : o.cura && o.para === id));
        corrente[id] = !volta && pvB[id] != null ? pvB[id] : Math.max(caem.includes(id) && !volta ? 0 : 1, (corrente[id] ?? 1) + n);
        e.pv[id] = corrente[id];
      }
      e.derruba = Object.keys(e.pv).filter((id) => caem.includes(id) && e.pv[id] <= 0);
    });
    for (const x of saem) eventos.push({ tipo: "saida", de: x.id, rende: x.rende });
    const pos = Object.fromEntries(Object.entries(b.pos || {}).filter(([id]) => !fugidos.has(id) || saem.some((x) => x.id === id)));
    passos.push({ pos, pv: pvB, ...(b.cena?.s?.length ? { sup: b.cena.s } : {}), rod: b.cena?.r || 0, moveu, eventos });
  }

  // ── o que merece a câmera de perto ──
  const golpes = passos.flatMap((p) => p.eventos).filter((e) => e.tipo === "golpe");
  const total = (e) => Object.values(e.danos).reduce((s, n) => s + n, 0);
  const maior = golpes.reduce((m, e) => Math.max(m, total(e)), 0);
  // o golpe final é o último que derrubou alguém do lado que perdeu
  const final = golpes.filter((e) => e.derruba.some((id) => pjs.has(id) !== !!dados?.vitoria)).at(-1);
  for (const e of golpes) {
    let nota = 0;
    if (e === final) nota += 100;
    if (e.critico) nota += 50;
    if (e.derruba.length) nota += 34 + 6 * e.derruba.length + (e.derruba.some((id) => pjs.has(id)) ? 10 : 0);
    if (Object.keys(e.danos).length >= 2) nota += 28;
    if (maior > 0 && total(e) === maior) nota += 26;
    e.nota = nota ? nota + total(e) / 10 : 0;
  }
  const destaques = new Set(golpes.filter((e) => e.nota >= 26 && e.de && (e.para || e.zona)).sort((a, b) => b.nota - a.nota).slice(0, MAX_DESTAQUES));

  // ── o ritmo do resto: acelera até caber; se nem assim couber, pula o que menos importa (erros e golpes fracos) ──
  const sobra = Math.max(12, ALVO_S - S_ABERTURA - S_FIM - destaques.size * S_DESTAQUE);
  // passos só de andar seguidos viram um só
  for (let i = 0; i < passos.length - 1;) {
    if (!passos[i].eventos.length && !passos[i + 1].eventos.length) passos.splice(i, 1); else i++;
  }
  const custo = () => passos.reduce((s, p) => s + (p.eventos.length ? 0 : T_ANDAR) + p.eventos.reduce((x, e) => x + (destaques.has(e) ? 0 : e.tipo === "golpe" ? T_GOLPE : T_EFEITO), 0), 0);
  let vel = Math.min(VEL_MAX, Math.max(VEL_MIN, custo() / sobra)), pulados = 0;
  if (custo() / VEL_MAX > sobra) {
    const fracos = passos.flatMap((p) => p.eventos.map((e) => ({ p, e }))).filter((x) => x.e.tipo !== "saida" && !destaques.has(x.e) && !(x.e.derruba || []).length)
      .sort((a, b) => (a.e.tipo === "golpe" ? (a.e.acertou ? 1 + total(a.e) : 0) : 0.5) - (b.e.tipo === "golpe" ? (b.e.acertou ? 1 + total(b.e) : 0) : 0.5));
    // primeiro os passos só de andar se juntam ao seguinte; depois saem os golpes, e o passo que ficou vazio também se junta
    const juntarPasso = (i) => { if (i < 0 || i >= passos.length - 1 || passos[i].eventos.length) return false; passos[i + 1].moveu = true; passos.splice(i, 1); return true; };
    for (let i = 0; i < passos.length - 1 && custo() / VEL_MAX > sobra;) if (!juntarPasso(i)) i++;
    while (fracos.length && custo() / VEL_MAX > sobra) { const { p, e } = fracos.shift(); p.eventos.splice(p.eventos.indexOf(e), 1); pulados++; juntarPasso(passos.indexOf(p)); }
    vel = VEL_MAX;
  }

  // ── legendas ──
  for (const e of passos.flatMap((p) => p.eventos)) {
    const de = nomeDe(e.de), alvo = nomeDe(e.para);
    if (e.tipo === "saida") { e.legenda = e.rende ? (en ? `${de} surrenders!` : `${de} se rende!`) : en ? `${de} flees!` : `${de} foge!`; continue; }
    if (e.tipo === "efeito") {
      e.legenda = e.cura ? (en ? `${de} heals ${alvo}: ${e.cura}` : `${de} cura ${alvo}: ${e.cura}`) : e.efeito === "teleporte" ? (en ? `${de} teleports` : `${de} se teleporta`) : (en ? `${de} casts a spell` : `${de} usa magia`);
      continue;
    }
    const n = Object.keys(e.danos).length, caidos = juntar(e.derruba.map(nomeDe), en);
    if (e.derruba.length) e.legenda = de ? (en ? `${de} takes down ${caidos}!` : `${de} derruba ${caidos}!`) : en ? `${caidos} ${e.derruba.length > 1 ? "fall" : "falls"}!` : `${caidos} ${e.derruba.length > 1 ? "caem" : "cai"}!`;
    else if (!e.acertou && !n) e.legenda = en ? `${de} misses ${alvo}` : `${de} erra ${alvo}`;
    else if (n >= 2) e.legenda = en ? `${de} hits ${n} at once!` : `${de} acerta ${n} de uma vez!`;
    else e.legenda = en ? `${de} hits ${alvo}: ${total(e)}` : `${de} acerta ${alvo}: ${total(e)}`;
    if (destaques.has(e)) e.destaque = e === final ? "final" : e.critico ? "critico" : "forte";
    delete e.nota;
  }

  // ── o cenário e quem luta ──
  const pvMax = (id) => { let m = Number(cena?.pvMax?.[id]) || 0; if (!m) for (const q of qs) m = Math.max(m, Number(q.pv?.[id]) || 0); return m || 1; };
  const mapa = { colunas: dados?.mapa?.colunas, linhas: dados?.mapa?.linhas, descricao: dados?.mapa?.descricao || "", terreno: cena?.terreno || [] };
  const lugar = cena?.lugar ? { lugar: cena.lugar, clima: cena.clima } : ajuda.cenario ? ajuda.cenario(mapa, dados?.ambiente) : {};
  const gente = pessoas.map((p) => ({ id: p.id, nome: p.nome, lado: p.pj ? "pj" : "ini", imagem: (p.pj ? p.imagem : p.icone) || "", pvMax: pvMax(p.id),
    figura: cena?.figuras?.[p.id] || (p.pj ? ajuda.figuraDoHeroi?.(p.id) : ajuda.figuraDoInimigo?.({ nome: p.nome })) || null }));
  const rodadas = qs.reduce((m, q) => Math.max(m, Number(q.cena?.r) || 0), 0), vencidos = (dados?.inimigos || []).filter((i) => (qs.at(-1)?.pv?.[i.id] ?? 0) <= 0 && !fugidos.has(i.id)).length;
  const partes = [rodadas ? (en ? `${rodadas} ${rodadas > 1 ? "rounds" : "round"}` : `${rodadas} ${rodadas > 1 ? "rodadas" : "rodada"}`) : "",
    vencidos ? (en ? `${vencidos} ${vencidos > 1 ? "enemies" : "enemy"} down` : `${vencidos} ${vencidos > 1 ? "inimigos derrotados" : "inimigo derrotado"}`) : ""].filter(Boolean);
  const custoFinal = custo();
  return {
    v: 1, idioma: en ? "en" : "pt", titulo: tituloDoLugar(dados?.mapa?.descricao, en), subtitulo: juntar((dados?.pjs || []).map((p) => p.nome).slice(0, 6), en),
    vitoria: !!dados?.vitoria, fim: dados?.vitoria ? (en ? "VICTORY!" : "VITÓRIA!") : (en ? "DEFEAT" : "DERROTA"), resumo: partes.join(" · "), aproximado: !cena,
    mapa: { ...mapa, lugar: lugar.lugar }, clima: lugar.clima, gente,
    inicio: { pos: qs[0]?.pos || {}, pv: qs[0]?.pv || {}, sup: qs[0]?.cena?.s || [], rod: qs[0]?.cena?.r || 0 },
    passos, velocidade: r2(vel), pulados, segundos: Math.round(S_ABERTURA + S_FIM + destaques.size * S_DESTAQUE + custoFinal / vel),
    golpes: passos.reduce((s, p) => s + p.eventos.filter((e) => e.tipo === "golpe").length, 0),
  };
}

// ── O que o celular manda ──
// "MV3D", o tamanho do texto (4 bytes, o menor primeiro), o texto em JSON { v, formato, quadros, sons: [[s, nome, volume]] } e as imagens

const SONS_SOLTOS = new Set(["combate_entrada", "queda", "vitoria", "derrota"]);
/** Lê e confere o envio. Devolve { formato, quadros, sons, video } ou { erro }. */
function lerFilme(buf) {
  const ruim = { erro: "O vídeo não chegou inteiro. Grave de novo." };
  if (!Buffer.isBuffer(buf) || buf.length < 2048 || buf.toString("latin1", 0, 4) !== "MV3D") return ruim;
  const n = buf.readUInt32LE(4);
  if (n < 2 || n > 64 * 1024 || 8 + n >= buf.length) return ruim;
  let c; try { c = JSON.parse(buf.toString("utf8", 8, 8 + n)); } catch { return ruim; }
  const video = buf.subarray(8 + n), quadros = Number(c?.quadros);
  if (c?.v !== 1 || !Number.isInteger(quadros) || quadros < MIN_QUADROS || quadros > MAX_QUADROS) return ruim;
  // cada formato começa do seu jeito, e o ffmpeg só abre como aquele formato
  const ok = c.formato === "h264" ? video[0] === 0 && video[1] === 0 && (video[2] === 1 || (video[2] === 0 && video[3] === 1)) : c.formato === "ivf" ? video.toString("latin1", 0, 4) === "DKIF" : false;
  if (!ok) return ruim;
  const sons = (Array.isArray(c.sons) ? c.sons : []).slice(0, MAX_SONS).map((s) => (Array.isArray(s) ? { t: Number(s[0]), nome: String(s[1]), vol: Number(s[2]) } : {}))
    .filter((s) => Number.isFinite(s.t) && s.t >= 0 && s.t <= quadros / FPS && Number.isFinite(s.vol) && (SONS_SOLTOS.has(s.nome) || /^[a-z]+(_[a-z]+)?_[123]$/.test(s.nome)))
    .map((s) => ({ ...s, vol: Math.max(0, Math.min(1.5, s.vol)) }));
  return { formato: c.formato, quadros, sons, video };
}

/** O som do vídeo: a música em laço e cada golpe na sua hora. Devolve { entradas, filtro } (o filtro termina em [som]). */
function mixagemDoFilme(musica, sons, total, volume = 0.45) {
  const fmt = "aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo", entradas = [], partes = [], rotulos = [];
  let n = 1;
  if (musica) {
    entradas.push("-stream_loop", "-1", "-i", musica);
    partes.push(`[${n}:a]${fmt},atrim=0:${r2(total)},volume=${volume},afade=t=in:d=0.6,afade=t=out:st=${r2(Math.max(0, total - 1.6))}:d=1.5[mus]`);
    rotulos.push("[mus]"); n++;
  }
  sons.forEach((s, k) => {
    entradas.push("-i", s.arq);
    partes.push(`[${n}:a]${fmt},volume=${r2(s.vol)},adelay=${Math.round(s.t * 1000)}:all=1[s${k}]`);
    rotulos.push(`[s${k}]`); n++;
  });
  if (!rotulos.length) return { entradas, filtro: null };
  return { entradas, filtro: `${partes.join(";")};${rotulos.join("")}amix=inputs=${rotulos.length}:normalize=0:duration=longest,alimiter=limit=0.95,apad[som]` };
}

/** Junta tudo num MP4. `p`: { bin, pasta, filme (de lerFilme), musica, pastaSons, saida }. Devolve a duração em segundos. */
async function finalizarFilme(p) {
  const { filme } = p, bruto = path.join(p.pasta, `filme.${filme.formato}`), total = filme.quadros / FPS;
  fs.writeFileSync(bruto, filme.video);
  const abrir = filme.formato === "h264" ? ["-f", "h264", "-framerate", String(FPS), "-i", bruto] : ["-f", "ivf", "-i", bruto];
  const olha = String(spawnSync(p.bin, ["-hide_banner", ...abrir], { timeout: 20000 }).stderr || "");
  const faixa = olha.match(/Stream #0:0.*Video: (\w+).*?[ ,](\d{2,5})x(\d{2,5})/);
  if (!faixa || !["h264", "vp8"].includes(faixa[1]) || Number(faixa[2]) !== LARGURA || Number(faixa[3]) !== ALTURA) throw new Error("o vídeo que chegou não abre");
  const sons = filme.sons.map((s) => ({ ...s, arq: SONS_SOLTOS.has(s.nome) ? path.join(p.pastaSons, `${s.nome}.wav`) : path.join(p.pastaSons, "golpes", `${s.nome}.mp3`) })).filter((s) => fs.existsSync(s.arq));
  const { entradas, filtro } = mixagemDoFilme(p.musica && fs.existsSync(p.musica) ? p.musica : null, sons, total);
  const pronto = path.join(p.pasta, "pronto.mp4");
  await new Promise((ok, falha) => {
    const f = spawn(p.bin, ["-hide_banner", "-loglevel", "error", "-y", ...abrir, ...entradas, "-map", "0:v:0", ...(filtro ? ["-filter_complex", filtro, "-map", "[som]", "-c:a", "aac", "-b:a", "128k"] : []),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-r", String(FPS), "-t", String(r2(total)), "-movflags", "+faststart", pronto], { cwd: p.pasta });
    let erro = ""; const relogio = setTimeout(() => { f.kill("SIGKILL"); erro += " demorou demais"; }, 6 * 60_000);
    f.stderr.on("data", (d) => { erro = (erro + d).slice(-2000); });
    f.on("error", (e) => { clearTimeout(relogio); falha(e); });
    f.on("close", (c) => { clearTimeout(relogio); c === 0 ? ok() : falha(new Error(`ffmpeg saiu com ${c}: ${erro.trim().slice(-400)}`)); });
  });
  fs.copyFileSync(pronto, p.saida);     // a pasta dos vídeos pode ficar em outro disco
  return r2(total);
}

module.exports = { roteiro3d, acertarVida, quemE, eventosDasLinhas, tituloDoLugar, lerFilme, mixagemDoFilme, finalizarFilme, FPS, MAX_FILME, MAX_PARTES, MAX_QUADROS, MIN_QUADROS, MAX_DESTAQUES, ALVO_S };
