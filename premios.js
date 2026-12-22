/**
 * Prêmios da batalha: no fim de cada combate, cada jogador ganha um título ("Ceifador", "Anjo da Guarda"...) pelo que
 * fez na luta, e o servidor monta um cartão (PNG em pé, 1080×1350) com os retratos da mesa. Sem IA e sem créditos:
 * os números vêm do próprio jogo e a imagem sai do ffmpeg, o mesmo do vídeo do combate.
 *
 * Como conta (placar por combate, na tabela premios_placar):
 *   - a vida dos inimigos, a cada vez que o combate é gravado: o que caiu na vez de um jogador é dele (dano, quedas,
 *     maior golpe, quantos de uma vez, condições novas). O que muda no turno dos inimigos não tem dono;
 *   - a vida dos personagens, a cada ficha gravada no combate: dano recebido, quedas, quem voltou e a cura que um
 *     jogador deu a outro na vez dele;
 *   - os dados rolados (20 e 1 naturais, acertos) e os ataques de oportunidade do turno dos inimigos.
 * No fim, os títulos saem em ordem de importância, um por jogador, sem repetir; o primeiro é o Herói da Batalha (MVP).
 *
 * A linha "Prêmios da batalha: ..." entra no diário (o app antigo mostra o texto; o novo mostra o cartão), a TV mostra o
 * cartão por alguns segundos e o app guarda os últimos em Ajustes → Vídeos. PREMIOS_COMBATE=0 desliga tudo.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");

const MAX_CARTOES_POR_MESA = 30;
const W = 1080, H = 1350;
const OURO = "0xf2c14e", CLARO = "0xf7eedd", APAGADO = "0xa89a84", PERGAMINHO = "0xe2cfa8";

// ── O placar (puro) ──

const ZERO = { dano: 0, maiorGolpe: 0, abates: 0, area: 0, condicoes: 0, cura: 0, curaPropria: 0, recebido: 0, quedas: 0, levantou: 0,
  rolagens: 0, n20: 0, n1: 0, ataques: 0, acertos: 0, oportunidades: 0, assustou: 0 };

function novoPlacar() { return { semAutor: false, ultimaQueda: null, p: {}, porInimigo: {} }; }
function doJogador(pl, uid) { if (!pl.p[uid]) pl.p[uid] = { ...ZERO }; return pl.p[uid]; }
const vivo = (x) => (Number(x?.pv) || 0) > 0;
const tiposDe = (i) => new Set((Array.isArray(i?.status) ? i.status : []).map((s) => s?.tipo).filter(Boolean));

/** Quem age agora no combate: o uid do jogador da vez, ou null (vez de um inimigo). */
function autorDa(c) {
  if (!c?.ordem?.length) return null;
  const v = c.ordem[(Number(c.vez) || 0) % c.ordem.length];
  return v && v.tipo === "pj" ? v.id : null;
}

/** O combate foi gravado: o que mudou nos inimigos entre `antes` e `depois` vai para `autor` (ou para ninguém). */
function contarCombate(pl, antes, depois, autor) {
  const velhos = new Map((antes?.inimigos || []).map((i) => [i.id, i]));
  let atingidos = 0;
  for (const i of depois?.inimigos || []) {
    const a = velhos.get(i.id);
    if (!a) continue;                                         // reforço que acabou de chegar
    const perdeu = Math.max(0, (Number(a.pv) || 0) - Math.max(0, Number(i.pv) || 0));
    const caiu = vivo(a) && !vivo(i) && !i.fugiu;
    if (perdeu > 0 && !i.fugiu && autor) {
      const p = doJogador(pl, autor);
      p.dano += perdeu;
      p.maiorGolpe = Math.max(p.maiorGolpe, perdeu);
      const pi = (pl.porInimigo[i.id] ||= {});
      pi[autor] = (pi[autor] || 0) + perdeu;
      atingidos++;
    }
    if (caiu) {
      if (autor) doJogador(pl, autor).abates++;
      pl.ultimaQueda = autor || null;
    }
    if (autor && vivo(i)) {
      const antesT = tiposDe(a);
      const novas = [...tiposDe(i)].filter((t) => !antesT.has(t)).length;
      if (novas) doJogador(pl, autor).condicoes += novas;
    }
  }
  if (autor && atingidos > 1) { const p = doJogador(pl, autor); p.area = Math.max(p.area, atingidos); }
}

/** A ficha de `uid` foi gravada em combate: a vida foi de `pvAntes` a `pvDepois`. `autor`: quem estava na vez. */
function contarFicha(pl, uid, pvAntes, pvDepois, autor) {
  const a = Number(pvAntes) || 0, b = Number(pvDepois) || 0;
  if (a === b) return;
  const p = doJogador(pl, uid);
  if (b < a) {
    p.recebido += a - b;
    if (a > 0 && b <= 0) p.quedas++;
    return;
  }
  if (a <= 0 && b > 0) p.levantou++;
  if (autor && autor !== uid) doJogador(pl, autor).cura += b - a;
  else if (autor === uid) p.curaPropria += b - a;
}

/** Um dado rolado por `uid` na luta (testes e ataques). */
function contarRolagem(pl, uid, rol, r2) {
  const p = doJogador(pl, uid);
  p.rolagens++;
  if (r2?.natural === 20) p.n20++;
  if (r2?.natural === 1) p.n1++;
  if (rol?.tipo === "ataque") { p.ataques++; if (r2?.sucesso) p.acertos++; }
}

/** Ataques de oportunidade dos jogadores no turno dos inimigos (a vida que eles tiram não tem outro dono). */
function contarOcorrido(pl, linhas, uidPorNome) {
  for (const l of linhas || []) {
    const m = String(l || "").match(/^Ataque de oportunidade! (.+?) golpeia (.+?), que se afasta.*?→ (.*)$/);
    const uid = m && uidPorNome(m[1]);
    if (!uid) continue;
    const p = doJogador(pl, uid);
    p.oportunidades++;
    const dano = Number((m[3].match(/acertou, (\d+) de dano/) || [])[1]) || 0;
    if (dano) { p.dano += dano; p.maiorGolpe = Math.max(p.maiorGolpe, dano); }
    if (/ cai$/.test(m[3])) p.abates++;
  }
}

// ── Os títulos ──

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/** Os prêmios, na ordem em que são dados. `v(p, x)`: o número que decide (maior ganha; 0 ou menos = não concorre). */
const PREMIOS = [
  { id: "ceifador", pt: "Ceifador", en: "Reaper", v: (p) => p.abates,
    linha: (p) => [plural(p.abates, "inimigo derrubado", "inimigos derrubados"), plural(p.abates, "enemy downed", "enemies downed")] },
  { id: "anjo", pt: "Anjo da Guarda", en: "Guardian Angel", v: (p) => p.cura,
    linha: (p) => [`${p.cura} de cura nos aliados`, `${p.cura} healing on allies`] },
  { id: "mao_pesada", pt: "Mão Pesada", en: "Heavy Hand", v: (p) => p.dano,
    linha: (p) => [`${p.dano} de dano`, `${p.dano} damage`] },
  { id: "misericordia", pt: "Golpe de Misericórdia", en: "Final Blow", v: (p, x) => (x.final === p.uid ? 1 : 0),
    linha: () => ["derrubou o último inimigo", "downed the last enemy"] },
  { id: "golpe_do_dia", pt: "Golpe do Dia", en: "Blow of the Day", v: (p) => (p.maiorGolpe >= 8 ? p.maiorGolpe : 0),
    linha: (p) => [`um golpe de ${p.maiorGolpe}`, `a ${p.maiorGolpe}-damage blow`] },
  { id: "muralha", pt: "Muralha", en: "The Wall", v: (p) => (p.quedas ? 0 : p.recebido),
    linha: (p) => [`aguentou ${p.recebido} de dano de pé`, `took ${p.recebido} damage and stood`] },
  { id: "tempestade", pt: "Tempestade", en: "Storm", v: (p) => (p.area >= 2 ? p.area : 0),
    linha: (p) => [`${p.area} inimigos num golpe só`, `${p.area} enemies in one blow`] },
  { id: "amarras", pt: "Mestre das Amarras", en: "Binder", v: (p) => p.condicoes,
    linha: (p) => [plural(p.condicoes, "condição nos inimigos", "condições nos inimigos"), plural(p.condicoes, "condition on enemies", "conditions on enemies")] },
  { id: "sentinela", pt: "Sentinela", en: "Sentinel", v: (p) => p.oportunidades,
    linha: (p) => [plural(p.oportunidades, "ataque de oportunidade", "ataques de oportunidade"), plural(p.oportunidades, "opportunity attack", "opportunity attacks")] },
  { id: "terror", pt: "Terror do Campo", en: "Terror of the Field", v: (p) => p.assustou,
    linha: (p) => [p.assustou === 1 ? "um inimigo fugiu ou se rendeu" : `${p.assustou} inimigos fugiram ou se renderam`,
      p.assustou === 1 ? "an enemy fled or surrendered" : `${p.assustou} enemies fled or surrendered`] },
  { id: "fenix", pt: "Fênix", en: "Phoenix", v: (p) => p.levantou,
    linha: () => ["caiu e voltou à luta", "fell and rose again"] },
  { id: "abencoado", pt: "Abençoado pelos Dados", en: "Blessed by the Dice", v: (p) => p.n20,
    linha: (p) => [p.n20 === 1 ? "um 20 natural" : `${p.n20} vintes naturais`, p.n20 === 1 ? "a natural 20" : `${p.n20} natural 20s`] },
  { id: "olho_de_aguia", pt: "Olho de Águia", en: "Eagle Eye", v: (p) => (p.acertos >= 2 && p.acertos / p.ataques >= 0.75 ? p.acertos / p.ataques + p.acertos / 100 : 0),
    linha: (p) => [`acertou ${p.acertos} de ${p.ataques} ataques`, `hit ${p.acertos} of ${p.ataques} attacks`] },
  { id: "por_um_fio", pt: "Por um Fio", en: "By a Thread", v: (p) => (p.pvFinal > 0 && p.pvFinal <= p.pvMax / 4 ? 1 + 1 / p.pvFinal : 0),
    linha: (p) => [`terminou com ${plural(p.pvFinal, "PV", "PV")}`, `ended with ${p.pvFinal} HP`] },
  { id: "intocavel", pt: "Intocável", en: "Untouchable", v: (p) => (p.recebido === 0 && (p.rolagens || p.dano || p.cura) ? 1 : 0),
    linha: () => ["não levou nenhum golpe", "took no hits at all"] },
  { id: "amaldicoado", pt: "Amaldiçoado pelos Dados", en: "Cursed by the Dice", v: (p) => p.n1,
    linha: (p) => [p.n1 === 1 ? "um 1 natural" : `${p.n1} uns naturais`, p.n1 === 1 ? "a natural 1" : `${p.n1} natural 1s`] },
  { id: "pacifista", pt: "Pacifista", en: "Pacifist", v: (p) => (p.dano === 0 && p.cura === 0 ? 1 : 0),
    linha: () => ["não feriu ninguém", "hurt no one"] },
];
const CONSOLACAO = { id: "escudeiro", pt: "Escudeiro Fiel", en: "Loyal Squire", linha: () => ["esteve na luta do começo ao fim", "was in the fight from start to finish"] };

/** Pontos do Herói da Batalha. */
function pontos(p, x) {
  return p.dano + 8 * p.abates + p.cura + 0.4 * (p.quedas ? 0 : p.recebido) + (x.final === p.uid ? 6 : 0) + 3 * p.oportunidades + 3 * p.condicoes + 3 * p.assustou + 2 * p.n20;
}
/** A linha do Herói: os dois números que mais pesaram. */
function linhaDoHeroi(p, x) {
  const itens = [];
  if (p.abates) itens.push([8 * p.abates, plural(p.abates, "derrubado", "derrubados"), plural(p.abates, "downed", "downed")]);
  if (p.dano) itens.push([p.dano, `${p.dano} de dano`, `${p.dano} damage`]);
  if (p.cura) itens.push([p.cura, `${p.cura} de cura`, `${p.cura} healing`]);
  if (!p.quedas && p.recebido) itens.push([0.4 * p.recebido, `${p.recebido} aguentados`, `${p.recebido} taken`]);
  if (x.final === p.uid) itens.push([6, "golpe final", "final blow"]);
  const top = itens.sort((a, b) => b[0] - a[0]).slice(0, 2);
  return top.length ? [top.map((t) => t[1]).join(" · "), top.map((t) => t[2]).join(" · ")] : ["o melhor da luta", "the best of the fight"];
}

/**
 * Os títulos da luta. `jogadores`: [{ uid, nome, pvFinal, pvMax }] na ordem da iniciativa; `pl`: o placar;
 * `x`: { final: uid do golpe final ou null }. Devolve [{ uid, nome, id, titulo, tituloEn, linha, linhaEn, mvp }], o Herói primeiro.
 */
function premiar(pl, jogadores, x = {}) {
  const ps = jogadores.map((j, ordem) => ({ ...ZERO, ...(pl?.p?.[j.uid] || {}), uid: j.uid, nome: j.nome, ordem,
    pvFinal: Math.max(0, Number(j.pvFinal) || 0), pvMax: Math.max(1, Number(j.pvMax) || 1) }));
  if (!ps.length) return [];
  for (const p of ps) p.pts = pontos(p, x);
  const melhor = (lista, v) => lista.filter((p) => v(p) > 0).sort((a, b) => v(b) - v(a) || b.pts - a.pts || a.ordem - b.ordem)[0];
  const dados = new Map();
  const dar = (p, prem, linha, mvp = false) => dados.set(p.uid, { uid: p.uid, nome: p.nome, id: prem.id, titulo: prem.pt, tituloEn: prem.en,
    linha: linha[0], linhaEn: linha[1], mvp });
  const heroi = melhor(ps, (p) => p.pts);
  if (heroi) dar(heroi, { id: "heroi", pt: "Herói da Batalha", en: "Hero of the Battle" }, linhaDoHeroi(heroi, x), true);
  for (const prem of PREMIOS) {
    const p = melhor(ps.filter((q) => !dados.has(q.uid)), (q) => prem.v(q, x));
    if (p) dar(p, prem, prem.linha(p, x));
  }
  for (const p of ps) if (!dados.has(p.uid)) dar(p, CONSOLACAO, CONSOLACAO.linha(p));
  return [...dados.values()].sort((a, b) => (b.mvp ? 1 : 0) - (a.mvp ? 1 : 0) || ps.find((p) => p.uid === a.uid).ordem - ps.find((p) => p.uid === b.uid).ordem);
}

/** A linha do diário, em português e em inglês. */
function linhaDoDiario(lista) {
  const pt = lista.map((x) => `${x.nome}, ${x.titulo} (${x.linha})`).join("; ");
  const en = lista.map((x) => `${x.nome}, ${x.tituloEn} (${x.linhaEn})`).join("; ");
  return { pt: `Prêmios da batalha: ${pt}.`, en: `Battle awards: ${en}.` };
}

// ── O cartão (ffmpeg) ──

const limpo = (s) => String(s ?? "").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
/** O texto cabe em `max` letras (com reticências). */
const caber = (s, max) => { const t = limpo(s); return t.length <= max ? t : `${t.slice(0, Math.max(1, max - 1)).trim()}…`; };
const iniciais = (nome) => limpo(nome).split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "?";

function rodar(bin, args, cwd) {
  return new Promise((ok, falha) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd });
    let erro = "";
    p.stderr.on("data", (b) => { erro += b; });
    p.on("error", falha);
    p.on("close", (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com ${c}: ${erro.trim().slice(-400)}`))));
  });
}

/** O texto e o tamanho da letra para caber em `largura` px: encolhe até 72% e, se ainda não couber, corta. */
function ajustar(texto, fs, largura, fator = 0.56, minimo = 0.72) {
  const t = limpo(texto);
  const tam = Math.max(Math.round(fs * minimo), Math.min(fs, Math.floor(largura / Math.max(1, t.length * fator))));
  return { t: caber(t, Math.floor(largura / (tam * fator))), fs: tam };
}

/** A arte fixa do cartão (coroa, louros, moldura, faixa, letreiros e emblemas), desenhada por arte-cartao/desenhar.py. */
const ARTE = path.join(__dirname, "arte-cartao");
const arte = (nome) => path.join(ARTE, nome);
const ICONE = path.join(__dirname, "public", "icon-192.png");
/** A letra com serifa dos nomes e títulos (a DejaVu Serif vem no mesmo pacote da DejaVu Sans do vídeo). */
function procurarSerifa() {
  const lista = [process.env.PREMIOS_FONTE_SERIFA, "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/TTF/DejaVuSerif-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", "C:/Windows/Fonts/georgiab.ttf",
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"];
  return lista.find((f) => f && fs.existsSync(f)) || null;
}

/**
 * Onde vai cada coisa no cartão. `n`: quantos jogadores além do Herói. Até 6, cada um num painel em coluna (retrato
 * em cima); com mais, duas colunas de painéis com o retrato à esquerda e o texto ao lado.
 */
function layout(n) {
  const mvpD = n > 8 ? 170 : n > 6 ? 196 : n > 3 ? 232 : n ? 272 : 340;
  const yTopo = n ? 318 : 396;                         // onde começa a coroa (sozinho, o Herói fica no meio do cartão)
  const coroaL = Math.round(mvpD * 0.8), coroaA = Math.round(coroaL * 236 / 320);
  const yP = yTopo + Math.round(coroaA * 0.7);         // o retrato do Herói (a coroa encosta nele)
  const louro = mvpD / 290;                            // os louros foram desenhados para um retrato de 290
  const faixaL = Math.round(mvpD * 2.15), faixaA = Math.round(faixaL * 120 / 700);
  const yFaixa = yP + mvpD - Math.round(faixaA * 0.32);
  const yNome = yFaixa + faixaA + 6, fsNome = n > 8 ? 40 : n > 6 ? 44 : n > 3 ? 48 : 54;
  const yLinha = yNome + Math.round(fsNome * 1.22);
  const y0 = n ? yLinha + 50 : 0, yFim = H - 128;
  const lado = n > 6;
  const cols = lado ? 2 : n <= 3 ? Math.max(1, n) : n === 4 ? 2 : 3;
  const linhas = Math.ceil(n / cols) || 0;
  const alt = linhas ? (yFim - y0) / linhas : 0;
  const largura = Math.min((W - 120) / cols, n <= 2 ? 420 : Infinity);   // com um ou dois, o painel não fica vazio
  const celulas = [];
  for (let i = 0; i < n; i++) {
    const lin = Math.floor(i / cols), col = i % cols;
    const naLinha = Math.min(cols, n - lin * cols);    // a última linha fica centrada
    const x0 = 60 + (W - 120 - naLinha * largura) / 2 + col * largura;
    const painel = { x: Math.round(x0 + 8), y: Math.round(y0 + lin * alt + 6), w: Math.round(largura - 16), h: Math.round(alt - 12) };
    if (lado) {
      const retrato = Math.round(Math.min(104, painel.h - 18));
      const fs1 = painel.h >= 100 ? 28 : painel.h >= 88 ? 24 : 22, fs3 = painel.h >= 100 ? 21 : painel.h >= 88 ? 18 : 17;
      const x = painel.x + 14, yc = painel.y + painel.h / 2;
      celulas.push({ lado: true, painel, x, y: Math.round(yc - retrato / 2), retrato, fs1, fs3, tx: x + retrato + 20,
        largura: Math.round(painel.x + painel.w - (x + retrato + 20) - 14), ty: Math.round(yc - (fs1 * 2.5 + fs3 * 1.2) / 2) });
    } else {
      const grande = painel.h >= 250;
      const fs1 = grande ? 31 : 26, fs3 = grande ? 23 : 20;
      const texto = fs1 * 2 * 1.28 + fs3 * 1.3 + 18;
      const retrato = Math.max(56, Math.min(150, Math.round(painel.h - texto - 34)));
      celulas.push({ painel, cx: Math.round(x0 + largura / 2), y: painel.y + 16, retrato, fs1, fs3, largura: Math.round(painel.w - 36) });
    }
  }
  return { mvpD, yTopo, coroaL, coroaA, yP, louro, faixaL, faixaA, yFaixa, yNome, fsNome, yLinha, celulas };
}

/**
 * Monta o PNG. `p`: { bin, fonte, serifa?, pasta (de trabalho, vazia), saida, en, vitoria?, titulo, subtitulo, fundo? (a
 * imagem da cena), lista: [{ id, nome, titulo, linha, mvp, img|null, caido }] (o Herói primeiro) }.
 */
async function renderizarCartao(p) {
  const { bin, pasta } = p;
  fs.copyFileSync(p.fonte, path.join(pasta, "fonte.ttf"));
  fs.copyFileSync(p.serifa || procurarSerifa() || p.fonte, path.join(pasta, "serifa.ttf"));
  let nTxt = 0;
  const txt = (t) => { const nome = `t${nTxt++}.txt`; fs.writeFileSync(path.join(pasta, nome), t, "utf8"); return nome; };
  const texto = (t, tam, x, y, cor, extra = "", f = "fonte") => `drawtext=fontfile=${f}.ttf:textfile=${txt(t)}:fontsize=${tam}:fontcolor=${cor}:x=${x}:y=${y}${extra}`;
  const centrado = (t, tam, cx, y, cor, extra, f) => texto(t, tam, `${cx}-tw/2`, y, cor, extra, f);
  const sombra = ":shadowcolor=black@0.75:shadowx=2:shadowy=3";
  const png = (args, nome) => rodar(bin, [...args, "-frames:v", "1", nome], pasta);
  const circulo = (lado) => `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*clip(${lado / 2}-hypot(X-${(lado - 1) / 2},Y-${(lado - 1) / 2}),0,1)'`;
  const L = layout(p.lista.length - 1);
  const temArte = fs.existsSync(arte("coroa.png"));

  // fundo: a imagem da cena, borrada e escura; sem ela, o couro escuro com grão. Por cima, a luz quente atrás do Herói.
  const cy = L.yP + L.mvpD / 2;
  const luz = `geq=r='255*0.55*max(0,1-hypot(X-${W / 4},Y-${cy / 2})/300)':g='170*0.55*max(0,1-hypot(X-${W / 4},Y-${cy / 2})/300)':b='70*0.55*max(0,1-hypot(X-${W / 4},Y-${cy / 2})/300)'`;
  await png(["-f", "lavfi", "-i", `color=c=black:s=${W / 2}x${H / 2}`, "-vf", `format=rgb24,${luz},scale=${W}:${H}`], "luz.png");
  let cena = null;
  if (p.fundo && fs.existsSync(p.fundo)) {
    try {
      fs.copyFileSync(p.fundo, path.join(pasta, "cena"));
      await png(["-i", "cena", "-vf", `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=9,eq=brightness=-0.2:saturation=0.7,format=rgb24`], "cena.png");
      cena = "cena.png";
    } catch { cena = null; }
  }
  const couro = `format=rgb24,geq=r='20+10*sin(X/37+Y/91)':g='15+7*sin(X/37+Y/91)':b='11+4*sin(X/37+Y/91)',noise=alls=14:allf=u`;
  await png([...(cena ? ["-i", cena] : ["-f", "lavfi", "-i", `color=c=black:s=${W}x${H}`]), "-i", "luz.png", "-filter_complex",
    `[0]${cena ? "format=rgb24" : couro},format=gbrp[b];[1]format=gbrp[l];[b][l]blend=all_mode=screen,format=rgb24,vignette=angle=PI/3.2,` +
    // escurece em cima e embaixo, onde vão os textos
    `format=rgba,geq=r='r(X,Y)*(1-0.55*pow(abs(Y-${cy})/${H},1.2))':g='g(X,Y)*(1-0.55*pow(abs(Y-${cy})/${H},1.2))':b='b(X,Y)*(1-0.55*pow(abs(Y-${cy})/${H},1.2))':a=255,` +
    `drawbox=x=21:y=21:w=${W - 42}:h=${H - 42}:color=${OURO}@0.9:t=6,drawbox=x=39:y=39:w=${W - 78}:h=${H - 78}:color=${OURO}@0.55:t=3`], "fundo.png");

  // painéis dos outros jogadores: retângulo arredondado escuro com a borda dourada
  const pc = L.celulas[0]?.painel;
  if (pc) {
    const r = 18, cx2 = (pc.w - 1) / 2, cy2 = (pc.h - 1) / 2;
    const dist = `hypot(max(abs(X-${cx2})-${cx2 - r},0),max(abs(Y-${cy2})-${cy2 - r},0))`;
    await png(["-f", "lavfi", "-i", `color=c=black:s=${pc.w}x${pc.h}`, "-vf",
      `format=rgba,geq=r='if(gt(${dist},${r - 2.5}),205,22)':g='if(gt(${dist},${r - 2.5}),150,16)':b='if(gt(${dist},${r - 2.5}),60,12)':` +
      `a='if(gt(${dist},${r - 2.5}),215,168)*clip(${r}-${dist},0,1)'`], "painel.png");
  }

  // retratos: círculo com o anel dourado (mais grosso no Herói); quem terminou caído fica em cinza
  const retratos = [];
  for (const [i, x] of p.lista.entries()) {
    const lado = i === 0 ? L.mvpD : L.celulas[i - 1].retrato;
    const anel = i === 0 ? 11 : Math.max(4, Math.round(lado / 24));
    const cinza = x.caido ? ",hue=s=0,eq=brightness=-0.1" : "";
    const nome = `r${i}.png`, base = lado - 2 * anel, borda = lado - 4;
    const aro = `color=c=0x3a2008:s=${lado}x${lado}`, ouroC = `color=c=${x.caido ? "0x8d8a84" : i === 0 ? OURO : "0xd7a54a"}:s=${borda}x${borda}`;
    const miolo = x.img ? ["-i", `img${i}`] : ["-f", "lavfi", "-i", `color=c=0x2a1f17:s=${base}x${base}`];
    if (x.img) fs.copyFileSync(x.img, path.join(pasta, `img${i}`));
    const dentro = x.img
      ? `[2]scale=${base}:${base}:force_original_aspect_ratio=increase,crop=${base}:${base}${cinza},${circulo(base)}[r]`
      : `[2]${centrado(iniciais(x.nome), Math.round(base * 0.4), `${base / 2}`, `(h-th)/2`, CLARO, "", "serifa")}${cinza},${circulo(base)}[r]`;
    await png(["-f", "lavfi", "-i", aro, "-f", "lavfi", "-i", ouroC, ...miolo, "-filter_complex",
      `[0]${circulo(lado)}[a];[1]${circulo(borda)}[o];[a][o]overlay=2:2[ao];${dentro};[ao][r]overlay=${anel}:${anel}`], nome);
    retratos.push({ nome, lado });
  }

  // a composição: tudo numa passada só
  const ins = [];
  const entrada = (arq) => { ins.push("-i", arq); return ins.length / 2 - 1; };
  const partes = [];
  let atual = `[${entrada("fundo.png")}]`, k = 0;
  const por = (idx, x, y, filtro = "") => {
    let fonte = `[${idx}]`;
    if (filtro) { const f = `[f${k}]`; partes.push(`${fonte}${filtro}${f}`); fonte = f; }
    const s = `[v${k++}]`; partes.push(`${atual}${fonte}overlay=${Math.round(x)}:${Math.round(y)}${s}`); atual = s;
  };
  if (temArte) {
    const canto = entrada(arte("canto.png"));
    partes.push(`[${canto}]split=4[c0][c1][c2][c3]`, "[c1]hflip[c1h]", "[c2]vflip[c2v]", "[c3]hflip,vflip[c3hv]");
    for (const [nome, x, y] of [["c0", 8, 8], ["c1h", W - 198, 8], ["c2v", 8, H - 198], ["c3hv", W - 198, H - 198]]) {
      const s = `[v${k++}]`; partes.push(`${atual}[${nome}]overlay=${x}:${y}${s}`); atual = s;
    }
  }
  // o letreiro do topo (em ouro, desenhado); sem a arte, o texto
  const letreiro = arte(`titulo-${p.vitoria === false || /ACABOU|OVER/.test(p.titulo || "") ? "fim" : "vitoria"}-${p.en ? "en" : "pt"}.png`);
  if (temArte && fs.existsSync(letreiro)) {
    const idx = entrada(letreiro);
    partes.push(`[${idx}]scale='min(iw,860)':-1[tit]`);
    const s = `[v${k++}]`; partes.push(`${atual}[tit]overlay=(W-w)/2:${p.en && /OVER/.test(p.titulo || "") ? 104 : 92}${s}`); atual = s;
  }
  if (temArte) { const dv = entrada(arte("divisor.png")); partes.push(`[${dv}]split=2[d0][d1]`); }
  if (temArte) {
    let s = `[v${k++}]`; partes.push(`${atual}[d0]overlay=(W-w)/2:${282}${s}`); atual = s;
    s = `[v${k++}]`; partes.push(`${atual}[d1]overlay=(W-w)/2:${H - 124}${s}`); atual = s;
  }
  // o Herói: louros, retrato, coroa e a faixa
  const cxH = W / 2;
  if (temArte) por(entrada(arte("louros.png")), cxH - 260 * L.louro, cy - 196 * L.louro, `scale=${Math.round(520 * L.louro)}:-1`);
  por(entrada(retratos[0].nome), cxH - L.mvpD / 2, L.yP);
  if (temArte) por(entrada(arte("coroa.png")), cxH - L.coroaL / 2, L.yTopo, `scale=${L.coroaL}:${L.coroaA}`);
  if (temArte) por(entrada(arte("faixa.png")), cxH - L.faixaL / 2, L.yFaixa, `scale=${L.faixaL}:${L.faixaA}`);
  // os outros: painel, retrato e o emblema do título
  if (L.celulas.length) {
    const pIdx = entrada("painel.png");
    partes.push(`[${pIdx}]split=${L.celulas.length}${L.celulas.map((_, i) => `[p${i}]`).join("")}`);
    L.celulas.forEach((c, i) => { const s = `[v${k++}]`; partes.push(`${atual}[p${i}]overlay=${c.painel.x}:${c.painel.y}${s}`); atual = s; });
  }
  p.lista.slice(1).forEach((x, i) => {
    const c = L.celulas[i], r = retratos[i + 1];
    const rx = c.lado ? c.x : c.cx - r.lado / 2;
    por(entrada(r.nome), rx, c.y);
    const em = arte(path.join("emblemas", `${x.id}.png`));
    if (temArte && x.id && fs.existsSync(em)) {
      const t = Math.round(r.lado * 0.44);
      por(entrada(em), rx + r.lado - t * 0.72, c.y + r.lado - t * 0.78, `scale=${t}:${t}`);
    }
  });
  if (fs.existsSync(ICONE)) por(entrada(ICONE), W / 2 - 200, H - 96, "scale=44:44");

  const textos = [];
  textos.push(centrado("M E S A   V I V A", 26, W / 2, 58, OURO, sombra, "serifa"));
  if (!temArte || !fs.existsSync(letreiro)) textos.push(centrado(p.titulo, 88, W / 2, 104, OURO, ":borderw=3:bordercolor=0x2a1a0c", "serifa"));
  if (p.subtitulo) { const a = ajustar(p.subtitulo, 30, W - 220); textos.push(centrado(a.t, a.fs, W / 2, 242, PERGAMINHO, sombra, "serifa")); }
  const h = p.lista[0];
  const linhaTexto = (t, fs, largura, poe) => { const a = ajustar(t, fs, largura, 0.56, 0.6); poe(a.t, a.fs); };
  // na faixa, o título do Herói em maiúsculas
  linhaTexto(h.titulo.toLocaleUpperCase(p.en ? "en" : "pt-BR"), Math.round(L.faixaA * 0.3), Math.round(L.faixaL * 0.62),
    (t, fs) => textos.push(centrado(t, fs, cxH, Math.round(L.yFaixa + L.faixaA * 0.385 - fs / 2), "0xfff1d0", ":borderw=2:bordercolor=0x3a0608", "serifa")));
  linhaTexto(h.nome, L.fsNome, W - 200, (t, fs) => textos.push(centrado(t, fs, cxH, L.yNome, CLARO, `:borderw=2:bordercolor=black${sombra}`, "serifa")));
  linhaTexto(h.linha, 29, W - 200, (t, fs) => textos.push(centrado(t, fs, cxH, L.yLinha, PERGAMINHO, sombra)));
  p.lista.slice(1).forEach((x, i) => {
    const c = L.celulas[i];
    const cor1 = x.caido ? APAGADO : CLARO;
    if (c.lado) {
      const y2 = c.ty + Math.round(c.fs1 * 1.22), y3 = y2 + Math.round(c.fs1 * 1.26);
      linhaTexto(x.nome, c.fs1, c.largura, (t, fs) => textos.push(texto(t, fs, c.tx, c.ty, cor1, sombra, "serifa")));
      linhaTexto(x.titulo, c.fs1, c.largura, (t, fs) => textos.push(texto(t, fs, c.tx, y2, OURO, sombra, "serifa")));
      linhaTexto(x.linha, c.fs3, c.largura, (t, fs) => textos.push(texto(t, fs, c.tx, y3, PERGAMINHO)));
      return;
    }
    const y1 = c.y + c.retrato + 14, y2 = y1 + Math.round(c.fs1 * 1.28), y3 = y2 + Math.round(c.fs1 * 1.32);
    linhaTexto(x.nome, c.fs1, c.largura, (t, fs) => textos.push(centrado(t, fs, c.cx, y1, cor1, sombra, "serifa")));
    linhaTexto(x.titulo, c.fs1, c.largura, (t, fs) => textos.push(centrado(t, fs, c.cx, y2, OURO, sombra, "serifa")));
    linhaTexto(x.linha, c.fs3, c.largura, (t, fs) => textos.push(centrado(t, fs, c.cx, y3, PERGAMINHO)));
  });
  textos.push(texto("mesa-viva.proflow.online", 27, W / 2 - 144, H - 86, PERGAMINHO, sombra, "serifa"));
  partes.push(`${atual}${textos.join(",")}[fim]`);
  await rodar(bin, [...ins, "-filter_complex", partes.join(";"), "-map", "[fim]", "-frames:v", "1", "-q:v", "3", "cartao.jpg"], pasta);
  fs.copyFileSync(path.join(pasta, "cartao.jpg"), p.saida);
}

// ── Instalação ──

/**
 * `d`: { app, db, json, agora, registrar, broadcast, baseUrl(), pastaCartoes, imagemLocal(url, pasta, nome), procurarFfmpeg, procurarFonte }.
 */
function instalar(d) {
  const { app, db, json, agora, registrar, broadcast } = d;
  db.exec(`
    CREATE TABLE IF NOT EXISTS premios_placar (codigo TEXT NOT NULL, combate TEXT NOT NULL, dados TEXT NOT NULL, PRIMARY KEY (codigo, combate));
    CREATE TABLE IF NOT EXISTS premios_cartoes (id TEXT PRIMARY KEY, codigo TEXT NOT NULL, combate TEXT NOT NULL, criadoEm INTEGER NOT NULL,
      chave TEXT NOT NULL, estado TEXT NOT NULL, dados TEXT NOT NULL, arquivo TEXT);
    CREATE INDEX IF NOT EXISTS premios_cartoes_mesa ON premios_cartoes (codigo, criadoEm);`);
  db.prepare("UPDATE premios_cartoes SET estado = 'erro' WHERE estado = 'gerando'").run();
  const desligado = process.env.PREMIOS_COMBATE === "0";
  let bin = desligado ? null : d.procurarFfmpeg();
  let fonte = d.procurarFonte();
  let render = renderizarCartao;
  const imagemLigada = () => !desligado && !!bin && !!fonte;
  const pasta = d.pastaCartoes;

  const ler = (codigo, combate) => {
    const r = db.prepare("SELECT dados FROM premios_placar WHERE codigo = ? AND combate = ?").get(codigo, combate);
    return { ...novoPlacar(), ...(json(r?.dados) || {}) };
  };
  const gravar = (codigo, combate, pl) => db.prepare("INSERT INTO premios_placar (codigo, combate, dados) VALUES (?, ?, ?) ON CONFLICT (codigo, combate) DO UPDATE SET dados = excluded.dados")
    .run(codigo, combate, JSON.stringify(pl));
  const seguro = (rotulo, fn) => { if (desligado) return undefined; try { return fn(); } catch (e) { console.error(`[premios] ${rotulo}: ${e.message}`); return undefined; } };
  const combateDe = (codigo) => json(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate);

  /** salvarMesa gravou o combate: `antes` é o que estava no banco. */
  function aoGravarCombate(codigo, antes, c) {
    seguro("combate", () => {
      if (!c || typeof c !== "object" || !c.id || !antes || antes.id !== c.id) return;
      const pl = ler(codigo, c.id);
      contarCombate(pl, antes, c, pl.semAutor ? null : autorDa(antes));
      pl.semAutor = false;
      gravar(codigo, c.id, pl);
    });
  }
  /** A vida da ficha antes de gravar (só em combate). */
  function pvAntes(codigo, uid) {
    return seguro("ficha", () => {
      const c = db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo)?.combate;
      if (!c) return undefined;
      const f = json(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid)?.dados);
      return f ? Number(f.pv) || 0 : undefined;
    });
  }
  function aoSalvarFicha(codigo, antes, f) {
    if (antes === undefined || !f) return;
    seguro("ficha", () => {
      const c = combateDe(codigo);
      if (!c?.id || Number(f.pv) === antes) return;
      const pl = ler(codigo, c.id);
      contarFicha(pl, f.uid, antes, Number(f.pv) || 0, pl.semAutor ? null : autorDa(c));
      gravar(codigo, c.id, pl);
    });
  }
  function aoRolar(codigo, f, rol, r2, combate) {
    seguro("rolagem", () => {
      if (!combate?.id || !f?.uid) return;
      const pl = ler(codigo, combate.id);
      contarRolagem(pl, f.uid, rol, r2);
      gravar(codigo, combate.id, pl);
    });
  }
  /** O turno dos inimigos acabou de ser resolvido: o que mudar até a próxima gravação do combate não tem dono. */
  function turnoDosInimigos(codigo, combate, linhas, fichas) {
    seguro("turno", () => {
      if (!combate?.id) return;
      const pl = ler(codigo, combate.id);
      pl.semAutor = true;
      const porNome = new Map(Object.values(fichas || {}).map((f) => [limpo(f.nome).toLowerCase(), f.uid]));
      contarOcorrido(pl, linhas, (nome) => porNome.get(limpo(nome).toLowerCase()));
      gravar(codigo, combate.id, pl);
    });
  }

  const urlDe = (c) => `${d.baseUrl()}/cartoes/${c.id}-${c.chave}.jpg`;
  let fila = Promise.resolve();
  const ativos = new Set();

  /** O combate acabou: dá os títulos, escreve a linha do diário e monta o cartão. */
  function aoFimDoCombate(ctx, c, vitoria) {
    return seguro("fim", () => {
      if (!c?.id) return null;
      const codigo = ctx.codigo;
      const pl = ler(codigo, c.id);
      db.prepare("DELETE FROM premios_placar WHERE codigo = ? AND combate = ?").run(codigo, c.id);
      // quem fez o inimigo desistir: quem mais bateu nele
      for (const i of c.inimigos || []) {
        if (!i.fugiu) continue;
        const pi = Object.entries(pl.porInimigo[i.id] || {}).sort((a, b) => b[1] - a[1])[0];
        if (pi) doJogador(pl, pi[0]).assustou++;
      }
      const fichas = ctx.fichas || {};
      const uids = [...new Set([...(c.ordem || []).filter((o) => o.tipo === "pj").map((o) => o.id), ...Object.keys(pl.p)])].filter((u) => fichas[u]);
      const houveLuta = uids.some((u) => { const p = pl.p[u]; return p && (p.rolagens || p.dano || p.recebido || p.cura); });
      if (!uids.length || !houveLuta) return null;
      const jogadores = uids.map((u) => ({ uid: u, nome: fichas[u].nome, pvFinal: fichas[u].pv, pvMax: fichas[u].pvMax }));
      const lista = premiar(pl, jogadores, { final: vitoria ? pl.ultimaQueda : null });
      const mesa = ctx.mesa || {};
      const en = mesa.idioma === "en";
      const dia = Math.max(1, Number(mesa.dia) || 1);
      const lugar = limpo(mesa.cena || "");
      const dados = {
        vitoria: !!vitoria, en, lista,
        titulo: vitoria ? (en ? "VICTORY!" : "VITÓRIA!") : (en ? "THE FIGHT IS OVER" : "A LUTA ACABOU"),
        subtitulo: [en ? "Battle awards" : "Prêmios da batalha", lugar, en ? `Day ${dia}` : `Dia ${dia}`].filter(Boolean).join(" · "),
        fundo: typeof mesa.fundo === "string" ? mesa.fundo : "",
        retratos: Object.fromEntries(uids.map((u) => [u, { imagem: fichas[u].imagem || "", caido: (Number(fichas[u].pv) || 0) <= 0 }])),
      };
      const cartao = { id: crypto.randomUUID(), chave: crypto.randomBytes(12).toString("hex"), codigo, combate: c.id, criadoEm: agora() };
      const linha = linhaDoDiario(lista);
      const escrever = (comImagem) => {
        const premios = { id: cartao.id, titulo: dados.titulo, lista: lista.map(({ uid, ...x }) => x), textoEn: linha.en, ...(comImagem ? { url: urlDe(cartao) } : {}) };
        registrar(codigo, { tipo: "sys", texto: linha.pt, dados: { premios } });
        broadcast(codigo, "atualizar", {});
      };
      if (!imagemLigada()) { escrever(false); return lista; }
      db.prepare("INSERT INTO premios_cartoes (id, codigo, combate, criadoEm, chave, estado, dados) VALUES (?, ?, ?, ?, ?, 'gerando', ?)")
        .run(cartao.id, codigo, c.id, cartao.criadoEm, cartao.chave, JSON.stringify(dados));
      const tarefa = fila.then(() => montar(cartao, dados)).then((ok) => escrever(ok)).catch((e) => { console.error(`[premios] cartão: ${e.message}`); try { escrever(false); } catch {} });
      fila = tarefa.catch(() => {});
      ativos.add(tarefa);
      tarefa.finally(() => ativos.delete(tarefa));
      return lista;
    });
  }

  /** Monta o PNG de um cartão; devolve true se ficou pronto. */
  async function montar(cartao, dados) {
    const trabalho = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-cartao-"));
    try {
      const lista = [];
      for (const [i, x] of dados.lista.entries()) {
        const r = dados.retratos[x.uid] || {};
        let img = null;
        try { img = r.imagem ? await d.imagemLocal(r.imagem, trabalho, `orig${i}`) : null; } catch { img = null; }
        lista.push({ id: x.id, nome: x.nome, titulo: dados.en ? x.tituloEn : x.titulo, linha: dados.en ? x.linhaEn : x.linha, mvp: x.mvp, img, caido: !!r.caido });
      }
      fs.mkdirSync(pasta, { recursive: true });
      const arquivo = `${cartao.id}.jpg`;   // JPEG: a foto da cena e os retratos pesam 4x menos que em PNG
      // o fundo é a imagem da cena que a mesa já tem (sem gerar nada); sem ela, o cartão usa o couro escuro
      let fundo = null;
      try { fundo = dados.fundo ? await d.imagemLocal(dados.fundo, trabalho, "fundo-orig") : null; } catch { fundo = null; }
      await render({ bin, fonte, pasta: trabalho, saida: path.join(pasta, arquivo), en: dados.en, vitoria: dados.vitoria, titulo: dados.titulo,
        subtitulo: dados.subtitulo, fundo, lista });
      db.prepare("UPDATE premios_cartoes SET estado = 'pronto', arquivo = ? WHERE id = ?").run(arquivo, cartao.id);
      limparAntigos(cartao.codigo);
      return true;
    } catch (e) {
      console.error(`[premios] cartão: ${e.message}`);
      db.prepare("UPDATE premios_cartoes SET estado = 'erro' WHERE id = ?").run(cartao.id);
      return false;
    } finally {
      try { fs.rmSync(trabalho, { recursive: true, force: true }); } catch {}
    }
  }

  function limparAntigos(codigo) {
    const velhos = db.prepare("SELECT id, arquivo FROM premios_cartoes WHERE codigo = ? AND estado != 'gerando' ORDER BY criadoEm DESC LIMIT -1 OFFSET ?").all(codigo, MAX_CARTOES_POR_MESA);
    for (const v of velhos) {
      if (v.arquivo) { try { fs.unlinkSync(path.join(pasta, v.arquivo)); } catch {} }
      db.prepare("DELETE FROM premios_cartoes WHERE id = ?").run(v.id);
    }
  }

  app.get("/cartoes/:nome", (req, res) => {
    const m = String(req.params.nome || "").match(/^([0-9a-f-]{36})-([0-9a-f]{24})\.jpg$/);
    const c = m && db.prepare("SELECT * FROM premios_cartoes WHERE id = ? AND chave = ? AND estado = 'pronto'").get(m[1], m[2]);
    const arq = c && path.join(pasta, c.arquivo || "");
    if (!c || !fs.existsSync(arq)) return res.status(404).send("Cartão não encontrado.");
    if (req.query.baixar) res.attachment(`mesa-viva-premios-${new Date(c.criadoEm).toISOString().slice(0, 10)}.jpg`);
    res.sendFile(arq, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
  });

  const publico = (c) => {
    const dd = json(c.dados) || {};
    return { id: c.id, criadoEm: c.criadoEm, titulo: dd.titulo || "", subtitulo: dd.subtitulo || "", url: urlDe(c),
      lista: (dd.lista || []).map(({ uid, ...x }) => x) };
  };
  /** Os cartões prontos da mesa, para o app (Ajustes → Vídeos), o mais novo primeiro. */
  function paraMesa(codigo) {
    if (desligado) return [];
    return db.prepare("SELECT * FROM premios_cartoes WHERE codigo = ? AND estado = 'pronto' ORDER BY criadoEm DESC LIMIT ?").all(codigo, MAX_CARTOES_POR_MESA).map(publico);
  }
  /** O último cartão pronto, para a TV (ou null). */
  function paraTv(codigo) {
    if (desligado) return null;
    const c = db.prepare("SELECT * FROM premios_cartoes WHERE codigo = ? AND estado = 'pronto' ORDER BY criadoEm DESC LIMIT 1").get(codigo);
    return c ? { id: c.id, url: urlDe(c), criadoEm: c.criadoEm } : null;
  }
  function aoReiniciar(codigo) {
    seguro("reiniciar", () => db.prepare("DELETE FROM premios_placar WHERE codigo = ?").run(codigo));
  }

  return {
    aoGravarCombate, pvAntes, aoSalvarFicha, aoRolar, turnoDosInimigos, aoFimDoCombate, paraMesa, paraTv, aoReiniciar,
    ligado: () => !desligado, imagemLigada,
    /** Testes: troca o montador do cartão (sem ffmpeg) e liga a imagem. */
    usarRenderizador(fn) { render = fn; bin = bin || "ffmpeg"; fonte = fonte || __filename; },
    esperar: async () => { while (ativos.size) await Promise.all([...ativos]); await fila; },
  };
}

module.exports = { instalar, novoPlacar, contarCombate, contarFicha, contarRolagem, contarOcorrido, premiar, linhaDoDiario, autorDa, layout, renderizarCartao, PREMIOS };
