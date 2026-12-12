/*
 * Mesa Viva — cena do golpe e das magias sem ataque na projeção da mesa (TV).
 * É o mesmo desenho do app (lib/widgets/golpe_animado.dart), em canvas: a forma de cada arma e magia,
 * as partículas do elemento, a pausa no acerto, o crítico em câmera lenta e as imagens de cada um.
 * As contas usam a altura de 118 do app; o canvas só amplia.
 */
(function () {
  'use strict';

  var ALTURA = 118, RAIO = 26;
  var IMP = 0.5, PAUSA = 0.57;
  var FORMAS = ['lamina', 'pesada', 'estocada', 'chicote', 'punho', 'garra', 'mordida', 'giro',
    'flecha', 'virote', 'arremesso', 'pedra', 'tiro',
    'orbe', 'misseis', 'bola', 'relampago', 'raio', 'toque', 'queda', 'cone', 'espiritual'];
  var CORPO = ['lamina', 'pesada', 'estocada', 'chicote', 'punho', 'garra', 'mordida', 'giro', 'toque'];
  var FLUTUA = ['orbe', 'misseis', 'bola', 'relampago', 'raio', 'queda', 'cone', 'espiritual'];
  var TIPOS_EFEITO = ['cura', 'bencao', 'escudo', 'sono', 'contramagica', 'teleporte', 'magia'];

  // ── cores ──
  function hex(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  var C = {
    brasa: hex('#e39a4a'), ruim: hex('#ec7f6f'), arcano: hex('#86bcd3'), texto: hex('#e6e1d5'),
    sup: hex('#192025'), sup2: hex('#1f272d'), branco: [255, 255, 255], preto: [0, 0, 0],
  };
  function rgba(c, a) { a = a < 0 ? 0 : a > 1 ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  function mistura(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }

  // ── curvas (as mesmas do Flutter) ──
  function cubica(x1, y1, x2, y2) {
    var f = function (a, b, s) { var m = 1 - s; return 3 * m * m * s * a + 3 * m * s * s * b + s * s * s; };
    return function (t) {
      if (t <= 0) return 0; if (t >= 1) return 1;
      var lo = 0, hi = 1, s = t;
      for (var i = 0; i < 22; i++) { s = (lo + hi) / 2; if (f(x1, x2, s) < t) lo = s; else hi = s; }
      return f(y1, y2, s);
    };
  }
  var easeIn = cubica(0.42, 0, 1, 1), easeOut = cubica(0, 0, 0.58, 1), easeInOut = cubica(0.42, 0, 0.58, 1);
  var easeOutCubic = cubica(0.215, 0.61, 0.355, 1), easeOutBack = cubica(0.175, 0.885, 0.32, 1.275);

  function fase(t, ini, fim) { var v = (t - ini) / (fim - ini); return v < 0 ? 0 : v > 1 ? 1 : v; }
  function limita(v, a, b) { return v < a ? a : v > b ? b : v; }
  /** Número "aleatório" fixo de 0 a 1: partículas sem guardar estado. */
  function h(i, s) { var v = Math.sin(i * 12.9898 + (s || 0) * 78.233) * 43758.5453; return v - Math.floor(v); }
  function P(x, y) { return { x: x, y: y }; }
  function mais(p, dx, dy) { return P(p.x + dx, p.y + dy); }
  function lerpP(a, b, t) { return P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }

  // ── regras do desenho ──
  var AM = {
    DURACAO: 1050, DURACAO_CRITICO: 1450, DURACAO_EFEITO: 1150, ALTURA: ALTURA,
    formaDe: function (g) { if (g && FORMAS.indexOf(g.forma) >= 0) return g.forma; var t = g && g.tipo; return t === 'magia' ? 'orbe' : t === 'distancia' ? 'flecha' : 'lamina'; },
    corpoACorpo: function (forma) { return CORPO.indexOf(forma) >= 0; },
    elementoDe: function (g) { if (g && g.elemento) return g.elemento; var f = AM.formaDe(g); return f === 'bola' ? 'fogo' : f === 'relampago' ? 'raio' : ''; },
    cor: function (g) {
      switch (g && g.elemento) {
        case 'fogo': return hex('#ff8a3d'); case 'gelo': return hex('#8fdcff'); case 'raio': return hex('#ffe45c');
        case 'veneno': return hex('#93d45a'); case 'luz': return hex('#fff1bf'); case 'sombra': return hex('#b083f0');
      }
      switch (AM.formaDe(g)) {
        case 'bola': return hex('#ff8a3d'); case 'relampago': return hex('#ffe45c');
        case 'garra': case 'mordida': return hex('#ffd9d2'); case 'tiro': return hex('#ffe6a8');
      }
      return g && g.tipo === 'magia' ? C.arcano : C.texto;
    },
    corCss: function (g) { return rgba(AM.cor(g), 1); },
    corDoEfeito: function (tipo) {
      return { cura: hex('#6fd08c'), bencao: hex('#f2c14e'), escudo: hex('#7fc8ff'), sono: hex('#b79cff'), contramagica: hex('#e07bff'), teleporte: hex('#cfd8e8') }[tipo] || C.arcano;
    },
    tipoDoEfeito: function (t) { return TIPOS_EFEITO.indexOf(t) >= 0 ? t : 'magia'; },
    /** Tremor do palco no acerto (mais forte no crítico e nos golpes pesados). */
    tremor: function (t, acertou, critico, forma) {
      if (!acertou || t < IMP || t > 0.85) return P(0, 0);
      var k = limita((t - IMP) / (0.85 - IMP), 0, 1);
      var forca = (critico ? 7 : ['pesada', 'bola', 'relampago', 'queda'].indexOf(forma) >= 0 ? 5 : 3) * (1 - k);
      return P(Math.sin(k * Math.PI * 14) * forca, Math.cos(k * Math.PI * 11) * forca * 0.45);
    },
    /** "Ana · Machado vs Goblin" → [Ana, Goblin]; "Goblin ataca Ana" → [Goblin, Ana]. */
    nomes: function (titulo) {
      var m = /^(.+?)\s+(ataca|attacks)\s+(.+)$/.exec(titulo || '');
      if (m) return [m[1].trim(), m[3].trim()];
      var ponto = titulo.indexOf(' · '), vs = titulo.lastIndexOf(' vs ');
      return [ponto > 0 ? titulo.slice(0, ponto).trim() : '', vs > 0 ? titulo.slice(vs + 4).replace(/\s*\(.*\)$/, '').trim() : ''];
    },
  };

  // ── imagens (carregadas uma vez) ──
  var imagens = {};
  function imagem(url) {
    if (!url) return null;
    var x = imagens[url];
    if (!x) {
      x = imagens[url] = { img: new Image(), ok: false };
      x.img.onload = function () { x.ok = true; };
      x.img.src = url;
    }
    return x.ok ? x.img : null;
  }
  AM.carregar = function (url) { imagem(url); };

  /** Uma ficha no quadro: posição, escala e transparência. */
  function F(p, escala, alfa) { return { p: p, escala: escala === undefined ? 1 : escala, alfa: alfa === undefined ? 1 : alfa }; }
  function cy(s) { return s.h * 0.56; }
  function chao(s) { return cy(s) + RAIO + 6; }

  // ── a cena: fundo, fichas, imagens, efeitos ──
  function Palco(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.fundoPronto = null; }
  Palco.prototype.medir = function () {
    var r = this.canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    var cssW = Math.max(10, r.width), cssH = Math.max(10, r.height);
    var w = Math.round(cssW * dpr), hh = Math.round(cssH * dpr);
    if (this.canvas.width !== w || this.canvas.height !== hh) { this.canvas.width = w; this.canvas.height = hh; this.fundoPronto = null; }
    this.k = (cssH / ALTURA) * dpr;
    this.s = { w: cssW / (cssH / ALTURA), h: ALTURA };
  };
  /** Fundo da cena: gradiente, a imagem da cena desfocada (feita uma vez) e as bordas escurecidas. */
  Palco.prototype.fundo = function (url) {
    var c = this.ctx, s = this.s;
    var g = c.createLinearGradient(0, 0, 0, s.h);
    g.addColorStop(0, rgba(mistura(C.sup2, C.preto, 0.35), 1)); g.addColorStop(1, rgba(C.sup2, 1));
    c.fillStyle = g; c.fillRect(0, 0, s.w, s.h);
    var img = imagem(url);
    if (img && !this.fundoPronto) {
      var off = document.createElement('canvas');
      off.width = this.canvas.width; off.height = this.canvas.height;
      var o = off.getContext('2d');
      try { o.filter = 'blur(' + Math.round(4 * this.k) + 'px)'; } catch (e) {}
      var esc = Math.max(off.width / img.naturalWidth, off.height / img.naturalHeight);
      var dw = img.naturalWidth * esc, dh = img.naturalHeight * esc;
      o.drawImage(img, (off.width - dw) / 2, (off.height - dh) / 2, dw, dh);
      this.fundoPronto = off;
    }
    if (this.fundoPronto) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.42; c.drawImage(this.fundoPronto, 0, 0); c.restore();
    }
    var v = c.createRadialGradient(s.w / 2, s.h / 2, 0, s.w / 2, s.h / 2, Math.max(s.w, s.h) * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.4)');
    c.fillStyle = v; c.fillRect(0, 0, s.w, s.h);
  };
  Palco.prototype.traco = function (cor, largura, alfa) {
    var c = this.ctx; c.strokeStyle = rgba(cor, alfa); c.lineWidth = largura; c.lineCap = 'round'; c.lineJoin = 'round';
  };
  Palco.prototype.brilho = function (p, raio, cor, alfa) {
    if (alfa <= 0 || raio <= 0) return;
    var c = this.ctx, r = raio * 2.2, g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, rgba(cor, alfa * 0.9)); g.addColorStop(0.45, rgba(cor, alfa * 0.55)); g.addColorStop(1, rgba(cor, 0));
    c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
  };
  Palco.prototype.brilhoEm = function (px) { var c = this.ctx; c.shadowBlur = px * this.k; };
  Palco.prototype.semBrilho = function () { var c = this.ctx; c.shadowBlur = 0; c.shadowColor = 'transparent'; };
  Palco.prototype.circulo = function (p, r, cheio) { var c = this.ctx; c.beginPath(); c.arc(p.x, p.y, Math.max(0, r), 0, Math.PI * 2); if (cheio) c.fill(); else c.stroke(); };
  Palco.prototype.linha = function (a, b) { var c = this.ctx; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); };
  Palco.prototype.estrela = function (ce, r1, r2, pontas, cor, giro) {
    var c = this.ctx; c.beginPath();
    for (var i = 0; i < pontas * 2; i++) {
      var r = i % 2 === 0 ? r1 : r2, a = (giro || 0) + i * Math.PI / pontas - Math.PI / 2;
      var x = ce.x + Math.cos(a) * r, y = ce.y + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fillStyle = cor; c.fill();
  };
  Palco.prototype.texto = function (s, ce, tam, cor, giro, escala, contorno) {
    var c = this.ctx; c.save(); c.translate(ce.x, ce.y); c.rotate(giro || 0); c.scale(escala || 1, escala || 1);
    c.font = '900 ' + tam + 'px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (contorno) { c.lineWidth = 4; c.strokeStyle = contorno; c.lineJoin = 'round'; c.strokeText(s, 0, 0); }
    c.fillStyle = cor; c.fillText(s, 0, 0); c.restore();
  };
  /** Fundo da ficha: sombra no chão, círculo, borda e inicial (a imagem, quando chega, fica por cima). */
  Palco.prototype.ficha = function (f, nome, corBorda, ferido) {
    var c = this.ctx, s = this.s, r = RAIO * f.escala, alfa = limita(f.alfa, 0, 1);
    var altura = limita(chao(s) - (f.p.y + r), 0, 60), perto = 1 - altura / 70;
    c.save(); c.translate(f.p.x, chao(s)); c.scale(1, (8 * perto) / Math.max(1, r * 1.7 * perto));
    var rs = r * 0.85 * perto + 3, g = c.createRadialGradient(0, 0, 0, 0, 0, rs);
    g.addColorStop(0, 'rgba(0,0,0,' + (0.42 * alfa).toFixed(3) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rs, 0, Math.PI * 2); c.fill(); c.restore();
    if (alfa <= 0) return;
    c.fillStyle = rgba(mistura(C.sup, hex('#b3261e'), (ferido || 0) * 0.7), alfa); this.circulo(f.p, r, true);
    this.traco(corBorda, 2.2, alfa); this.circulo(f.p, r, false);
    var letra = (String(nome || '?').trim().charAt(0) || '?').toUpperCase();
    c.font = '800 ' + (20 * f.escala) + 'px "Segoe UI", Roboto, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = rgba(C.texto, alfa); c.fillText(letra, f.p.x, f.p.y + 1);
  };
  /** A imagem de quem é (retrato do jogador ou ícone do inimigo), recortada em círculo; o rosto fica na parte de cima. */
  Palco.prototype.retrato = function (f, url) {
    var img = imagem(url); if (!img || f.alfa <= 0) return false;
    var c = this.ctx, r = (RAIO - 1.5) * f.escala, lado = r * 2;
    var esc = lado / Math.min(img.naturalWidth, img.naturalHeight), dw = img.naturalWidth * esc, dh = img.naturalHeight * esc;
    c.save(); c.globalAlpha = limita(f.alfa, 0, 1);
    c.beginPath(); c.arc(f.p.x, f.p.y, r, 0, Math.PI * 2); c.clip();
    c.drawImage(img, f.p.x - dw / 2, f.p.y - r - (dh - lado) * 0.325, dw, dh);
    c.restore();
    return true;
  };
  Palco.prototype.bordaPorCima = function (f, cor) { if (f.alfa <= 0) return; this.traco(cor, 2.2, limita(f.alfa, 0, 1)); this.circulo(f.p, RAIO * f.escala, false); };

  // ── o golpe ──
  function tm(t, acertou) { if (!acertou || t <= IMP) return t; if (t <= PAUSA) return IMP; return IMP + (t - PAUSA) * (1 - IMP) / (1 - PAUSA); }
  function esquiva(t, base) { var d = Math.sin(Math.PI * fase(t, IMP - 0.1, 0.92)); return mais(base, 9 * d, -24 * d); }

  /** Onde estão o atacante e o alvo no instante t. */
  function quadro(t, s, forma, acertou, critico) {
    var y = cy(s), xa = RAIO + 14, xb = s.w - RAIO - 26, m = tm(t, acertou);
    var impulso = Math.sin(Math.PI * fase(m, 0, 0.16));
    var pa = P(xa - 7 * impulso, y), ea = 1 - 0.06 * impulso;
    if (AM.corpoACorpo(forma)) {
      var ida = easeIn(fase(m, 0.16, IMP)), volta = easeInOut(fase(m, 0.64, 0.96));
      var dist = (xb - xa - RAIO * (forma === 'giro' ? 2.9 : 2.3)) * (forma === 'chicote' ? 0.42 : 1);
      pa = P(xa + dist * (ida - volta) - 7 * impulso, y);
      if (forma === 'pesada') pa = mais(pa, 0, -16 * Math.sin(Math.PI * fase(m, 0.16, IMP)));
    } else {
      pa = mais(pa, -5 * Math.sin(Math.PI * fase(m, 0.3, 0.46)), 0);
      if (FLUTUA.indexOf(forma) >= 0) pa = mais(pa, 0, -4 * Math.sin(Math.PI * fase(m, 0, IMP + 0.1)));
    }
    if (critico && t >= IMP) ea *= 1 + 0.1 * (1 - fase(t, IMP, 0.8));
    var base = P(xb, y), pb = base, eb = 1, rastros = [];
    if (acertou && t >= IMP) {
      var k = fase(t, PAUSA, 1);
      var empurrao = easeOut(fase(t, PAUSA, 0.74)) - easeInOut(fase(t, 0.74, 0.99));
      pb = mais(base, (critico ? 13 : 8) * empurrao + Math.sin(k * Math.PI * 12) * (1 - k) * (critico ? 5 : 3), 0);
      eb = 1 - 0.07 * Math.sin(Math.PI * fase(t, IMP, 0.7));
      if (critico) eb *= 1 + 0.08 * (1 - fase(t, IMP, 0.85));
    }
    if (!acertou) {
      pb = esquiva(t, base);
      [0.05, 0.1, 0.15].forEach(function (atras) { if (t - atras > IMP - 0.1) rastros.push(esquiva(t - atras, base)); });
    }
    return { a: F(pa, ea), b: F(pb, eb), rastros: rastros, alvoBase: base };
  }

  function PintorGolpe(o) {
    this.o = o; this.forma = AM.formaDe(o.golpe); this.elemento = AM.elementoDe(o.golpe);
    this.cor = AM.cor(o.golpe); this.magia = o.golpe.tipo === 'magia';
    this.corAtacante = o.doInimigo ? C.ruim : C.brasa; this.corAlvo = o.doInimigo ? C.brasa : C.ruim;
  }
  PintorGolpe.prototype.pintar = function (pl, t) {
    var o = this.o, s = pl.s, c = pl.ctx, forma = this.forma, q = quadro(t, s, forma, o.acertou, o.critico);
    this.pl = pl; this.q = q; this.t = t; this.s = s;
    var ferido = o.acertou && t >= IMP ? 1 - fase(t, PAUSA, 1) : 0;
    // camada de baixo: rastros, onda, fichas
    q.rastros.forEach(function (r, i) { pl.traco(this.corAlvo, 2, 0.28 - i * 0.08); pl.circulo(r, RAIO, false); }, this);
    if (forma === 'pesada' && o.acertou) this.ondaNoChao(q.b.p.x);
    pl.ficha(q.a, o.atacante, this.corAtacante, 0);
    var temA = !!imagem(o.imagemAtacante), temB = !!imagem(o.imagemAlvo);
    pl.ficha(q.b, o.alvo, this.corAlvo, temB ? 0 : ferido);
    // imagens
    pl.retrato(q.a, o.imagemAtacante); pl.retrato(q.b, o.imagemAlvo);
    // camada de cima
    if (temA) pl.bordaPorCima(q.a, this.corAtacante);
    if (temB) pl.bordaPorCima(q.b, this.corAlvo);
    if (ferido > 0) {
      var tinta = this.elemento === 'gelo' ? hex('#8fdcff') : this.elemento === 'veneno' ? hex('#7bc74d') : hex('#b3261e');
      c.fillStyle = rgba(tinta, (temB ? 0.5 : 0.25) * ferido); pl.circulo(q.b.p, RAIO * q.b.escala - 1, true);
    }
    this.carga();
    this.golpe();
    if (o.acertou && t >= IMP) {
      var branco = 1 - fase(t, IMP, PAUSA + 0.04);
      if (branco > 0) { c.fillStyle = rgba(C.branco, 0.65 * branco); pl.circulo(q.b.p, RAIO * 1.05, true); }
      this.impacto();
      this.particulas(q.b.p, fase(t, IMP, 1));
    }
    if (o.critico && o.acertou && t >= IMP) {
      var k = fase(t, IMP, 0.78);
      c.fillStyle = rgba(hex('#f2b544'), 0.36 * (1 - k)); c.fillRect(0, 0, s.w, s.h);
      var entra = easeOutBack(fase(t, IMP, IMP + 0.14)), sai = 1 - fase(t, 0.86, 1);
      pl.texto(o.textoCritico || 'CRÍTICO!', P(s.w / 2, 22), 19, '#ffd36b', -0.1, (1.5 - 0.5 * entra) * (0.4 + 0.6 * sai), 'rgba(58,29,0,0.8)');
    }
  };
  PintorGolpe.prototype.mao = function () { var q = this.q; return mais(q.a.p, RAIO * q.a.escala, 0); };
  PintorGolpe.prototype.alvoDoCorte = function () { return this.o.acertou ? this.q.b.p : this.q.alvoBase; };
  PintorGolpe.prototype.carga = function () {
    if (!this.magia && this.forma !== 'toque') return;
    var k = fase(this.t, 0.02, 0.34); if (k <= 0 || k >= 1) return;
    var pl = this.pl, mao = mais(this.q.a.p, RAIO * 0.95, -RAIO * 0.2);
    for (var i = 0; i < 8; i++) {
      var a = h(i, 3) * Math.PI * 2, d = (1 - k) * (18 + 14 * h(i, 4));
      pl.ctx.fillStyle = rgba(this.cor, 0.4 + 0.6 * k); pl.circulo(mais(mao, Math.cos(a) * d, Math.sin(a) * d), 1.6 + 1.4 * k, true);
    }
    pl.brilho(mao, 5 + 6 * k, this.cor, 0.55 * k);
  };
  PintorGolpe.prototype.golpe = function () {
    switch (this.forma) {
      case 'lamina': return this.corte();
      case 'giro': return this.giro();
      case 'pesada': return this.pancada();
      case 'estocada': return this.estocada();
      case 'chicote': return this.chicote();
      case 'punho': return;
      case 'garra': return this.garra();
      case 'mordida': return this.mordida();
      case 'flecha': case 'virote': case 'arremesso': case 'pedra': return this.projetil();
      case 'tiro': return this.tiro();
      case 'misseis': return this.misseis();
      case 'bola': return this.bola();
      case 'relampago': return this.relampago();
      case 'raio': return this.raioMagico();
      case 'toque': return this.pl.brilho(this.mao(), 9, this.cor, 0.7 * (1 - fase(this.t, IMP + 0.08, 0.7)));
      case 'queda': return this.queda();
      case 'cone': return this.cone();
      case 'espiritual': return this.espiritual();
      default: return this.orbe();
    }
  };
  PintorGolpe.prototype.arco = function (ce, r, ini, varrida) { var c = this.pl.ctx; c.beginPath(); c.arc(ce.x, ce.y, r, ini, ini + varrida); c.stroke(); };
  PintorGolpe.prototype.corte = function () {
    var t = this.t, o = this.o, k = fase(t, IMP - 0.1, IMP + 0.16); if (k <= 0 || k >= 1) return;
    var ce = mais(this.alvoDoCorte(), -6, o.acertou ? 0 : 14);
    for (var i = 2; i >= 0; i--) {
      var kk = limita(k - i * 0.07, 0, 1);
      this.pl.traco(i === 0 ? mistura(this.cor, C.branco, 0.5) : this.cor, (o.critico ? 5.5 : 4) - i * 1.2, (1 - k) * (o.acertou ? 0.95 : 0.5) * (1 - i * 0.3));
      this.arco(ce, RAIO + 13 - i * 3, -Math.PI * 0.85, Math.PI * 1.15 * easeOut(kk));
    }
  };
  PintorGolpe.prototype.giro = function () {
    var k = fase(this.t, IMP - 0.16, IMP + 0.14); if (k <= 0 || k >= 1) return;
    var ini = -Math.PI / 2 + easeInOut(k) * Math.PI * 2;
    this.pl.traco(mistura(this.cor, C.branco, 0.4), 4.5, (1 - k) * 0.95); this.arco(this.q.a.p, RAIO + 16, ini - 2.4, 2.4);
    this.pl.traco(this.cor, 2, (1 - k) * 0.5); this.arco(this.q.a.p, RAIO + 21, ini - 1.6, 1.6);
  };
  PintorGolpe.prototype.pancada = function () {
    var k = fase(this.t, IMP - 0.12, IMP + 0.06); if (k <= 0 || k >= 1) return;
    this.pl.traco(mistura(this.cor, C.branco, 0.3), this.o.critico ? 8 : 6.5, 1 - k * 0.6);
    this.arco(mais(this.alvoDoCorte(), -10, -6), RAIO + 16, -Math.PI * 0.95, Math.PI * 0.8 * easeIn(k));
  };
  PintorGolpe.prototype.ondaNoChao = function (x) {
    var t = this.t, k = fase(t, IMP, 0.9); if (k <= 0 || k >= 1) return;
    var pl = this.pl, c = pl.ctx, ch = chao(this.s);
    pl.traco(hex('#e9d9b8'), 2.5, (1 - k) * 0.8);
    c.beginPath(); c.ellipse(x, ch, (RAIO * 2 + 70 * easeOut(k)) / 2, (8 + 10 * k) / 2, 0, 0, Math.PI * 2); c.stroke();
    for (var i = 0; i < 8; i++) {
      var lado = i % 2 === 0 ? -1 : 1, d = (14 + 40 * h(i, 7)) * easeOut(k);
      c.fillStyle = rgba(hex('#bfa98a'), (1 - k) * 0.8);
      pl.circulo(P(x + lado * (RAIO * 0.6 + d), ch - 14 * Math.sin(Math.PI * k) * (0.5 + h(i, 8))), 2.6 * (1 - k) + 0.6, true);
    }
  };
  PintorGolpe.prototype.estocada = function () {
    var t = this.t, o = this.o, k = fase(t, IMP - 0.16, IMP + 0.08); if (k <= 0 || k >= 1) return;
    var pl = this.pl, c = pl.ctx, de = mais(this.mao(), -6, 0);
    var alvo = mais(this.alvoDoCorte(), o.acertou ? -RAIO * 0.3 : 6, o.acertou ? 0 : 10);
    var ponta = lerpP(de, alvo, easeOutCubic(fase(k, 0, 0.75))), alfa = 1 - fase(k, 0.8, 1);
    pl.traco(hex('#b08b5a'), 3.2, alfa); pl.linha(de, ponta);
    var dx = ponta.x - de.x, dy = ponta.y - de.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
    c.beginPath(); c.moveTo(ponta.x + ux * 10, ponta.y + uy * 10); c.lineTo(ponta.x + nx * 5, ponta.y + ny * 5); c.lineTo(ponta.x - nx * 5, ponta.y - ny * 5); c.closePath();
    c.fillStyle = rgba(mistura(this.cor, C.branco, 0.4), alfa); c.fill();
    for (var i = 0; i < 3; i++) { var y = (i - 1) * 7; pl.traco(this.cor, 1.2, 0.35 * (1 - k)); pl.linha(mais(de, -8, y), mais(lerpP(de, ponta, 0.5), 0, y)); }
  };
  PintorGolpe.prototype.chicote = function () {
    var t = this.t, o = this.o, k = fase(t, IMP - 0.2, IMP + 0.12); if (k <= 0 || k >= 1) return;
    var pl = this.pl, c = pl.ctx, de = this.mao(), alvo = mais(this.alvoDoCorte(), o.acertou ? -RAIO * 0.5 : 0, o.acertou ? 0 : 12);
    var fim = lerpP(de, alvo, easeOut(fase(k, 0, 0.6))), onda = Math.sin(k * Math.PI * 3) * 22 * (1 - k);
    pl.traco(hex('#9c6b3f'), 2.6, 1 - fase(k, 0.75, 1));
    c.beginPath(); c.moveTo(de.x, de.y);
    c.bezierCurveTo(lerpP(de, fim, 0.3).x, de.y - 26 + onda, lerpP(de, fim, 0.7).x, fim.y + 18 - onda, fim.x, fim.y); c.stroke();
    if (k > 0.55 && k < 0.75) pl.estrela(fim, 9, 3, 6, 'rgba(255,255,255,0.9)');
  };
  PintorGolpe.prototype.garra = function () {
    var t = this.t, o = this.o, some = 1 - fase(t, 0.7, 0.95); if (some <= 0) return;
    var pl = this.pl, ce = mais(this.alvoDoCorte(), 0, o.acertou ? 0 : 14);
    for (var i = 0; i < 3; i++) {
      var k = fase(t, IMP - 0.08 + i * 0.03, IMP + 0.06 + i * 0.03); if (k <= 0) continue;
      var dx = (i - 1) * 10, a = mais(ce, -14 + dx, -22), b = mais(ce, 10 + dx, 22), fim = lerpP(a, b, easeOut(k));
      pl.traco(hex('#ff6b5a'), 4.2, some * (o.acertou ? 1 : 0.5)); pl.linha(a, fim);
      pl.traco(C.branco, 1.4, some * 0.9); pl.linha(a, fim);
    }
  };
  PintorGolpe.prototype.mordida = function () {
    var t = this.t, o = this.o, k = fase(t, IMP - 0.14, IMP + 0.02), some = 1 - fase(t, IMP + 0.02, 0.78);
    if (k <= 0 || some <= 0) return;
    var pl = this.pl, c = pl.ctx, c0 = mais(this.alvoDoCorte(), 0, o.acertou ? 0 : 14), abre = (1 - easeIn(k)) * 20 + 2;
    [-1, 1].forEach(function (lado) {
      var y = c0.y + lado * (abre + 6);
      pl.traco(hex('#e9e2d6'), 2.4, some);
      c.beginPath(); c.ellipse(c0.x, y, RAIO * 1.1, 9, 0, lado < 0 ? 0 : Math.PI, lado < 0 ? Math.PI : Math.PI * 2); c.stroke();
      c.fillStyle = rgba(hex('#f3eee4'), some);
      for (var i = 0; i < 5; i++) {
        var x = c0.x - RAIO * 0.8 + i * RAIO * 0.4;
        c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.lineTo(x, y - lado * 9); c.closePath(); c.fill();
      }
    });
  };
  /** Posição de algo que voa de `de` a `para`; no erro, passa por baixo e some. null antes de sair ou depois de chegar. */
  PintorGolpe.prototype.voo = function (de, para, op) {
    var t = this.t, s = this.s, ini = op.ini === undefined ? 0.22 : op.ini, fim = op.chegada === undefined ? IMP : op.chegada, arco = op.arco === undefined ? 8 : op.arco;
    if (t < ini) return null;
    if (t <= fim) { var k = (op.reto ? function (x) { return x; } : easeIn)(fase(t, ini, fim)); return [P(de.x + (para.x - de.x) * k, de.y + (para.y - de.y) * k - Math.sin(k * Math.PI) * arco), 1]; }
    if (!this.o.acertou) { var kk = fase(t, fim, 1); return [P(para.x + (s.w + 30 - para.x) * kk, para.y + 8 + 12 * kk), 1 - kk]; }
    return null;
  };
  PintorGolpe.prototype.projetil = function () {
    var t = this.t, forma = this.forma, pl = this.pl, c = pl.ctx, cor = this.cor;
    var ini = forma === 'virote' ? 0.3 : 0.22, arco = { virote: 0, flecha: 16, arremesso: 18 }[forma];
    var v = this.voo(this.mao(), mais(this.q.alvoBase, -RAIO, 0), { ini: ini, arco: arco === undefined ? 20 : arco, reto: forma === 'virote' });
    if (!v) return;
    var p = v[0], alfa = v[1], rastro = this.elemento ? cor : hex('#e8e2d6');
    for (var i = 1; i <= 4; i++) { c.fillStyle = rgba(rastro, alfa * (0.4 - i * 0.08)); pl.circulo(mais(p, -i * 7, i * 0.5), 2.2 - i * 0.4, true); }
    if (forma === 'pedra') { c.fillStyle = rgba(hex('#b9ae9c'), alfa); pl.circulo(p, 4.2, true); }
    else if (forma === 'arremesso') {
      c.save(); c.translate(p.x, p.y); c.rotate(t * 34);
      pl.traco(hex('#dde3ea'), 2.6, alfa); pl.linha(P(-9, 0), P(9, 0));
      pl.traco(hex('#9c6b3f'), 2.2, alfa); pl.linha(P(-3, -4), P(-3, 4)); c.restore();
    } else if (forma === 'virote') {
      pl.traco(cor, 3.4, alfa); pl.linha(mais(p, -18, 0), p);
      c.beginPath(); c.moveTo(p.x + 7, p.y); c.lineTo(p.x - 1, p.y - 4.5); c.lineTo(p.x - 1, p.y + 4.5); c.closePath(); c.fillStyle = rgba(cor, alfa); c.fill();
    } else {
      var inclina = t <= IMP ? -Math.cos(fase(t, ini, IMP) * Math.PI) * 0.45 : 0.25;
      c.save(); c.translate(p.x, p.y); c.rotate(inclina);
      pl.traco(cor, 2.4, alfa); pl.linha(P(-26, 0), P(0, 0));
      c.beginPath(); c.moveTo(7, 0); c.lineTo(-2, -5); c.lineTo(-2, 5); c.closePath(); c.fillStyle = rgba(cor, alfa); c.fill();
      pl.traco(cor, 1.6, alfa); pl.linha(P(-26, 0), P(-31, -5)); pl.linha(P(-26, 0), P(-31, 5));
      c.restore();
    }
    this.particulasDoVoo(p, alfa);
  };
  PintorGolpe.prototype.tiro = function () {
    var t = this.t, o = this.o, pl = this.pl, s = this.s, q = this.q, boca = mais(this.mao(), 4, -2), flash = 1 - fase(t, 0.4, 0.5);
    if (t >= 0.4 && flash > 0) { pl.estrela(boca, 11 * flash + 4, 4, 7, rgba(hex('#ffe08a'), flash)); pl.brilho(boca, 12, hex('#ffc14d'), 0.6 * flash); }
    var ini = 0.42; if (t < ini) return;
    var chega = o.acertou ? IMP : 0.62, para = o.acertou ? mais(q.b.p, -RAIO * 0.6, 0) : P(s.w + 20, q.alvoBase.y + 14);
    var k = fase(t, ini, chega), cabeca = lerpP(boca, para, k), cauda = lerpP(boca, para, limita(k - 0.35, 0, 1)), some = 1 - fase(t, chega, chega + 0.08);
    if (some <= 0) return;
    pl.traco(this.cor, 2.6, some); pl.linha(cauda, cabeca);
    pl.traco(C.branco, 1, some); pl.linha(cauda, cabeca);
  };
  PintorGolpe.prototype.orbe = function () {
    var v = this.voo(this.mao(), mais(this.q.alvoBase, -RAIO, 0), { arco: 6, ini: 0.28 }); if (!v) return;
    var p = v[0], alfa = v[1], pl = this.pl, c = pl.ctx;
    for (var i = 5; i >= 1; i--) { c.fillStyle = rgba(this.cor, alfa * limita(0.5 - i * 0.08, 0, 1)); pl.circulo(mais(p, -i * 7, 0), 6.5 - i, true); }
    pl.brilho(p, 13, this.cor, alfa * 0.5);
    c.fillStyle = rgba(mistura(this.cor, C.branco, 0.45), alfa); pl.circulo(p, 6.5, true);
    this.particulasDoVoo(p, alfa);
  };
  PintorGolpe.prototype.particulasDoVoo = function (p, alfa) {
    if (!this.elemento) return;
    var c = this.pl.ctx, t = this.t;
    for (var i = 0; i < 5; i++) {
      var idade = (t * 9 + h(i, 11)) % 1;
      c.fillStyle = rgba(this.cor, alfa * (1 - idade));
      this.pl.circulo(mais(p, -idade * 24 - 4, (h(i, 12) - 0.5) * 14 + (this.elemento === 'fogo' ? -idade * 8 : idade * 4)), 2.2 * (1 - idade), true);
    }
  };
  PintorGolpe.prototype.misseis = function () {
    var t = this.t, o = this.o, q = this.q, pl = this.pl, c = pl.ctx, de = this.mao();
    for (var i = 0; i < 3; i++) {
      var para = mais(q.alvoBase, -RAIO * 0.8, (i - 1) * 9), chegada = IMP - 0.05 + i * 0.05;
      var v = this.voo(de, para, { ini: 0.22 + i * 0.05, chegada: chegada, arco: (i - 1) * 26 });
      if (v) {
        var p = v[0], alfa = v[1];
        for (var j = 3; j >= 1; j--) { c.fillStyle = rgba(this.cor, alfa * (0.45 - j * 0.1)); pl.circulo(mais(p, -j * 6, 0), 4 - j * 0.8, true); }
        pl.brilho(p, 8, this.cor, alfa * 0.55);
        pl.estrela(p, 5, 2, 4, rgba(mistura(this.cor, C.branco, 0.5), alfa), t * 12);
      } else if (o.acertou && t > chegada && t < chegada + 0.14) {
        var k = fase(t, chegada, chegada + 0.14);
        pl.traco(this.cor, 2, 1 - k); pl.circulo(mais(q.b.p, -RAIO * 0.6, (i - 1) * 9), 4 + 12 * k, false);
      }
    }
  };
  PintorGolpe.prototype.bola = function () {
    var v = this.voo(this.mao(), mais(this.q.alvoBase, -RAIO * 0.4, 0), { ini: 0.24, arco: 10 }); if (!v) return;
    var p = v[0], alfa = v[1], pl = this.pl, r = 4 + 6 * fase(this.t, 0.24, IMP);
    pl.brilho(p, r * 2.2, hex('#ff7a2a'), 0.55 * alfa);
    pl.ctx.fillStyle = rgba(hex('#ffc56b'), alfa); pl.circulo(p, r, true);
    this.particulasDoVoo(p, alfa);
  };
  PintorGolpe.prototype.relampago = function () {
    var t = this.t, o = this.o, q = this.q, s = this.s, pl = this.pl, c = pl.ctx, k = fase(t, IMP - 0.07, IMP + 0.16);
    if (k <= 0 || k >= 1) return;
    var pisca = Math.floor(t * 40) % 3 !== 0 ? 1 : 0.35, de = this.mao(), para = o.acertou ? q.b.p : mais(q.alvoBase, 0, 26), semente = Math.floor(t * 30);
    var pontos = [de];
    for (var i = 1; i < 9; i++) { var p = lerpP(de, para, i / 9); pontos.push(P(p.x, p.y + (h(i, semente) - 0.5) * 26)); }
    pontos.push(para);
    var caminho = function () { c.beginPath(); c.moveTo(pontos[0].x, pontos[0].y); for (var j = 1; j < pontos.length; j++) c.lineTo(pontos[j].x, pontos[j].y); c.stroke(); };
    var alfa = (1 - k) * pisca;
    pl.traco(this.cor, 7, alfa * 0.35); c.shadowColor = rgba(this.cor, alfa); pl.brilhoEm(6); caminho(); pl.semBrilho();
    pl.traco(mistura(this.cor, C.branco, 0.6), 2.4, alfa); caminho();
    if (k < 0.25) { c.fillStyle = rgba(C.branco, 0.3 * (1 - k / 0.25)); c.fillRect(0, 0, s.w, s.h); }
  };
  PintorGolpe.prototype.raioMagico = function () {
    var t = this.t, o = this.o, q = this.q, s = this.s, pl = this.pl, c = pl.ctx;
    var cresce = easeOut(fase(t, 0.28, IMP)), some = 1 - fase(t, IMP + 0.1, IMP + 0.26);
    if (cresce <= 0 || some <= 0) return;
    var de = this.mao(), alvo = o.acertou ? mais(q.b.p, -RAIO * 0.5, 0) : P(s.w + 10, q.alvoBase.y + 18), fim = lerpP(de, alvo, cresce);
    var pulso = 1 + 0.25 * Math.sin(t * 60);
    pl.traco(this.cor, 9 * pulso, 0.35 * some); c.shadowColor = rgba(this.cor, some); pl.brilhoEm(7); pl.linha(de, fim); pl.semBrilho();
    pl.traco(this.cor, 4.5 * pulso, 0.85 * some); pl.linha(de, fim);
    pl.traco(C.branco, 1.6, some); pl.linha(de, fim);
    pl.brilho(de, 9, this.cor, 0.6 * some);
  };
  PintorGolpe.prototype.queda = function () {
    var t = this.t, o = this.o, q = this.q, s = this.s, pl = this.pl, c = pl.ctx;
    var k = fase(t, IMP - 0.14, IMP), some = 1 - fase(t, IMP + 0.06, IMP + 0.3);
    if (k <= 0 || some <= 0) return;
    var x = (o.acertou ? q.b.p : q.alvoBase).x, fundoY = (o.acertou ? q.b.p.y : q.alvoBase.y + 20) * easeIn(k);
    if (this.elemento === 'gelo') {
      for (var i = 0; i < 9; i++) {
        var y = limita(fundoY - h(i, 21) * 50, -10, s.h), p = P(x + (h(i, 22) - 0.5) * 40, y);
        pl.traco(this.cor, 3, some); pl.linha(mais(p, 0, -8), p);
      }
      return;
    }
    var fundo = Math.max(-9, fundoY);
    pl.brilho(P(x, fundo / 2), 14, this.cor, 0.3 * some);
    var g = c.createLinearGradient(0, -10, 0, fundo);
    g.addColorStop(0, rgba(this.cor, 0)); g.addColorStop(0.5, rgba(this.cor, 0.85 * some)); g.addColorStop(1, rgba(C.branco, some));
    c.fillStyle = g; c.fillRect(x - 11, -10, 22, fundo + 10);
  };
  PintorGolpe.prototype.cone = function () {
    var t = this.t, q = this.q, pl = this.pl, c = pl.ctx, cresce = easeOut(fase(t, 0.3, IMP)), some = 1 - fase(t, IMP + 0.04, IMP + 0.26);
    if (cresce <= 0 || some <= 0) return;
    var de = this.mao(), dist = Math.max(1, (q.alvoBase.x + RAIO - de.x) * cresce), abre = Math.tan(0.36);
    var g = c.createLinearGradient(de.x, 0, de.x + dist + 10, 0);
    g.addColorStop(0, rgba(C.branco, 0.8 * some)); g.addColorStop(0.5, rgba(this.cor, 0.65 * some)); g.addColorStop(1, rgba(this.cor, 0.05));
    c.beginPath(); c.moveTo(de.x, de.y); c.lineTo(de.x + dist, de.y - abre * dist); c.quadraticCurveTo(de.x + dist + 10, de.y, de.x + dist, de.y + abre * dist); c.closePath();
    c.fillStyle = g; c.fill();
    for (var i = 0; i < 10; i++) {
      var kk = ((h(i, 31) + t * 3) % 1) * cresce;
      c.fillStyle = rgba(mistura(this.cor, C.branco, 0.5), some * (1 - kk));
      pl.circulo(P(de.x + dist * kk, de.y + (h(i, 32) - 0.5) * 2 * abre * dist * kk), 2.2, true);
    }
  };
  PintorGolpe.prototype.espiritual = function () {
    var t = this.t, o = this.o, q = this.q, pl = this.pl, aparece = fase(t, 0.2, 0.36), some = 1 - fase(t, IMP + 0.08, IMP + 0.3);
    if (aparece <= 0 || some <= 0) return;
    var base = o.acertou ? q.b.p : q.alvoBase, desce = easeIn(fase(t, IMP - 0.1, IMP));
    var ponta = mais(base, 0, -RAIO - 6 + desce * (RAIO + 2)), cabo = mais(ponta, 0, -34), alfa = aparece * some;
    pl.brilho(lerpP(ponta, cabo, 0.5), 16, this.cor, 0.45 * alfa);
    pl.traco(mistura(this.cor, C.branco, 0.5), 5, alfa); pl.linha(cabo, ponta);
    pl.traco(this.cor, 3, alfa); pl.linha(mais(cabo, -8, 8), mais(cabo, 8, 8));
  };
  /** O impacto de cada forma, na hora do acerto. */
  PintorGolpe.prototype.impacto = function () {
    var t = this.t, o = this.o, q = this.q, pl = this.pl, c = pl.ctx, forma = this.forma, k = fase(t, IMP, 1), ce = q.b.p;
    if (forma === 'punho' || forma === 'toque') {
      var kk = fase(t, IMP, IMP + 0.3);
      if (kk < 1) pl.estrela(mais(ce, -RAIO * 0.5, -4), RAIO * (0.7 + 0.5 * kk), RAIO * 0.35, 9, rgba(forma === 'toque' ? this.cor : hex('#ffe9a8'), 1 - kk), 0.3);
    } else if (forma === 'bola') {
      var kb = easeOut(fase(t, IMP, 0.9)), r = 14 + 44 * kb, g = c.createRadialGradient(ce.x, ce.y, 0, ce.x, ce.y, r);
      g.addColorStop(0, rgba(C.branco, 1 - kb)); g.addColorStop(0.3, rgba(hex('#ffc56b'), 0.9 * (1 - kb)));
      g.addColorStop(0.65, rgba(hex('#ff6a1f'), 0.6 * (1 - kb))); g.addColorStop(1, 'rgba(255,61,0,0)');
      c.fillStyle = g; pl.circulo(ce, r, true);
    }
    if (k >= 1 || forma === 'bola' || forma === 'garra' || forma === 'mordida') return;
    var corExp = o.critico ? hex('#f2b544') : (!this.elemento && !this.magia ? hex('#ffe2b0') : this.cor);
    var alcance = (o.critico ? 38 : 28) * easeOut(k);
    pl.traco(corExp, 2.5, (1 - k) * 0.55); pl.circulo(ce, RAIO + alcance * 0.6, false);
    var n = o.critico ? 14 : 9;
    pl.traco(corExp, 2, 1 - k);
    for (var i = 0; i < n; i++) {
      var ang = i / n * Math.PI * 2 + 0.3 + h(i, 5) * 0.4, ux = Math.cos(ang), uy = Math.sin(ang);
      var d1 = RAIO * 0.7 + alcance * 0.45, d2 = RAIO * 0.7 + alcance * (0.8 + h(i, 6) * 0.4);
      pl.linha(mais(ce, ux * d1, uy * d1), mais(ce, ux * d2, uy * d2));
    }
  };
  /** Partículas do elemento sobre o alvo depois do acerto (k de 0 a 1). */
  PintorGolpe.prototype.particulas = function (alvo, k) {
    if (k >= 1) return;
    var pl = this.pl, c = pl.ctx, i, p;
    switch (this.elemento) {
      case 'fogo':
        for (i = 0; i < 16; i++) {
          var idade = limita(k * 1.3 + h(i, 41) * 0.4, 0, 1);
          p = mais(alvo, (h(i, 42) - 0.5) * RAIO * 2.2 + Math.sin(idade * 6 + i) * 4, RAIO * 0.3 - idade * (34 + 26 * h(i, 43)));
          c.fillStyle = rgba(mistura(hex('#ffe08a'), hex('#e0401c'), idade), 1 - idade); pl.circulo(p, 3.2 * (1 - idade) + 0.5, true);
        }
        pl.brilho(alvo, RAIO * 1.2, hex('#ff7a2a'), 0.45 * (1 - k));
        break;
      case 'gelo':
        for (i = 0; i < 10; i++) {
          var ang = i / 10 * Math.PI * 2 + h(i, 51), d = RAIO * 0.5 + 38 * easeOut(k) * (0.6 + 0.4 * h(i, 52));
          p = mais(alvo, Math.cos(ang) * d, Math.sin(ang) * d);
          c.save(); c.translate(p.x, p.y); c.rotate(ang + k * 4);
          c.beginPath(); c.moveTo(0, -6); c.lineTo(3, 0); c.lineTo(0, 6); c.lineTo(-3, 0); c.closePath();
          c.fillStyle = rgba(hex('#d9f4ff'), 1 - k); c.fill(); c.restore();
        }
        break;
      case 'raio':
        if (Math.floor(k * 30) % 2 === 0) {
          pl.traco(hex('#fff3a0'), 1.8, 1 - k);
          for (i = 0; i < 5; i++) {
            var a = h(i, Math.floor(k * 20)) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
            p = mais(alvo, ux * RAIO * 0.8, uy * RAIO * 0.8);
            c.beginPath(); c.moveTo(p.x, p.y);
            for (var j = 0; j < 3; j++) { p = mais(p, ux * 7 + (h(j, i * 7) - 0.5) * 9, uy * 7 + (h(j, i * 9) - 0.5) * 9); c.lineTo(p.x, p.y); }
            c.stroke();
          }
        }
        break;
      case 'veneno':
        pl.brilho(mais(alvo, 0, -4), RAIO * 1.3, hex('#6dbb3e'), 0.4 * (1 - k));
        for (i = 0; i < 10; i++) {
          var id2 = (k + h(i, 61) * 0.5) % 1;
          pl.traco(hex('#b4f08a'), 1.5, (1 - id2) * (1 - k * 0.5));
          pl.circulo(mais(alvo, (h(i, 62) - 0.5) * RAIO * 2, RAIO * 0.4 - id2 * 40), 2 + 3 * h(i, 63), false);
        }
        break;
      case 'luz':
        c.shadowColor = rgba(hex('#fff4c9'), 1 - k); pl.brilhoEm(4);
        pl.traco(hex('#fff4c9'), 5, (1 - k) * 0.55);
        for (i = 0; i < 4; i++) { var x = alvo.x + (i - 1.5) * 11; pl.linha(P(x, -5), P(x, alvo.y)); }
        pl.semBrilho();
        pl.brilho(alvo, RAIO * 1.3, hex('#fff1bf'), 0.55 * (1 - k));
        break;
      case 'sombra':
        for (i = 0; i < 8; i++) {
          var an = i / 8 * Math.PI * 2 + k * Math.PI * 2.5, rr = RAIO + 4 + 6 * Math.sin(k * 6 + i);
          pl.brilho(mais(alvo, Math.cos(an) * rr, Math.sin(an) * 0.6 * rr), 7, hex('#6b3fa8'), 0.55 * (1 - k));
        }
        break;
    }
  };

  // ── magias sem ataque ──
  function chegaEfeito(e) { return e.emSi ? 0.08 : 0.4; }
  function fichasEfeito(t, s, e) {
    var y = cy(s), pulso = e.tipo === 'cura' ? 1 + 0.06 * Math.sin(Math.PI * fase(t, chegaEfeito(e), 0.8)) : 1, alfa = 1, escala = pulso;
    if (e.tipo === 'teleporte') { var k = e.chegada ? 1 - fase(t, 0.3, 0.72) : fase(t, 0.3, 0.72); alfa = 1 - k; escala = 1 - 0.35 * k; }
    if (e.emSi) return [F(P(s.w / 2, y), escala, alfa)];
    return [F(P(RAIO + 14, y - 3 * Math.sin(Math.PI * fase(t, 0, 0.45)))), F(P(s.w - RAIO - 14, y), escala, alfa)];
  }
  function PintorEfeito(o) { this.o = o; this.e = o.efeito; this.cor = AM.corDoEfeito(o.efeito.tipo); }
  PintorEfeito.prototype.pintar = function (pl, t) {
    var e = this.e, o = this.o, s = pl.s, l = fichasEfeito(t, s, e), alvo = l[l.length - 1];
    this.pl = pl; this.t = t;
    if (e.tipo === 'teleporte') this.nevoa(alvo, t, true);
    var urls = e.emSi ? [o.imagemDe] : [o.imagemDe, o.imagemPara];
    l.forEach(function (f, i) { pl.ficha(f, i === 0 ? e.quem : e.emQuem, C.brasa, 0); });
    l.forEach(function (f, i) { if (pl.retrato(f, urls[i])) pl.bordaPorCima(f, C.brasa); });
    if (!e.emSi) this.caminho(mais(l[0].p, RAIO, -4), alvo.p, t);
    var k = fase(t, chegaEfeito(e), 1); if (k <= 0) return;
    switch (e.tipo) {
      case 'cura': return this.cura(alvo.p, k);
      case 'bencao': return this.bencao(alvo.p, k);
      case 'escudo': return this.escudo(alvo.p, k);
      case 'sono': return this.sono(alvo.p, k);
      case 'contramagica': return this.contramagica(alvo.p, k);
      case 'teleporte': return this.nevoa(alvo, t, false);
      default: return this.brilhos(alvo.p, k);
    }
  };
  PintorEfeito.prototype.caminho = function (de, para, t) {
    var k = fase(t, 0.06, 0.44); if (k <= 0 || k >= 1) return;
    var pl = this.pl;
    for (var i = 0; i < 7; i++) {
      var kk = limita(k - i * 0.05, 0, 1); if (kk <= 0) continue;
      var p = mais(lerpP(de, mais(para, -RAIO, 0), kk), 0, -Math.sin(kk * Math.PI) * (14 + i * 2));
      pl.brilho(p, 6, this.cor, 0.5 * (1 - i / 7));
      pl.ctx.fillStyle = rgba(mistura(this.cor, C.branco, 0.5), 1 - i / 8); pl.circulo(p, 2.4 - i * 0.25, true);
    }
  };
  PintorEfeito.prototype.cura = function (alvo, k) {
    var pl = this.pl, c = pl.ctx;
    pl.brilho(alvo, RAIO * 1.35, this.cor, 0.5 * Math.sin(Math.PI * k));
    pl.traco(this.cor, 2, 0.7 * (1 - k)); pl.circulo(alvo, RAIO + 4 + 10 * k, false);
    c.lineWidth = 2.6; c.lineCap = 'round';
    for (var i = 0; i < 12; i++) {
      var idade = limita(k * 1.2 - h(i, 71) * 0.4, 0, 1); if (idade <= 0) continue;
      var p = mais(alvo, (h(i, 72) - 0.5) * RAIO * 2.4 + Math.sin(idade * 5 + i) * 5, RAIO * 0.6 - idade * (40 + 20 * h(i, 73)));
      var tam = 3.5 + 2 * h(i, 74);
      c.strokeStyle = rgba(i % 2 === 0 ? this.cor : hex('#fff1bf'), Math.sin(Math.PI * idade));
      pl.linha(mais(p, -tam, 0), mais(p, tam, 0)); pl.linha(mais(p, 0, -tam), mais(p, 0, tam));
    }
  };
  PintorEfeito.prototype.bencao = function (alvo, k) {
    var pl = this.pl, c = pl.ctx, desce = easeOut(fase(k, 0, 0.5)), halo = mais(alvo, 0, -RAIO - 22 + 12 * desce);
    var alfa = Math.min(1, k * 4) * (1 - fase(k, 0.8, 1));
    pl.brilho(halo, 14, this.cor, 0.5 * alfa);
    pl.traco(this.cor, 3, alfa); c.beginPath(); c.ellipse(halo.x, halo.y, RAIO * 0.75, 4.5, 0, 0, Math.PI * 2); c.stroke();
    c.shadowColor = rgba(hex('#fff1bf'), 0.5 * alfa); pl.brilhoEm(4); pl.traco(hex('#fff1bf'), 6, 0.3 * alfa);
    for (var i = 0; i < 3; i++) { var x = alvo.x + (i - 1) * 14; pl.linha(P(x, -5), P(x + (i - 1) * 6, alvo.y - RAIO)); }
    pl.semBrilho();
    this.brilhos(alvo, k, RAIO + 14, 7);
  };
  PintorEfeito.prototype.escudo = function (alvo, k) {
    var pl = this.pl, c = pl.ctx, fecha = easeOut(fase(k, 0, 0.45)), alfa = 1 - fase(k, 0.75, 1) * 0.7, r = RAIO + 12;
    c.fillStyle = rgba(this.cor, 0.14 * fecha * alfa); pl.circulo(alvo, r, true);
    pl.traco(this.cor, 2.6, 0.95 * alfa); c.beginPath(); c.arc(alvo.x, alvo.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fecha); c.stroke();
    if (fecha < 1) return;
    var brilho = 1 - fase(k, 0.45, 0.8);
    pl.traco(this.cor, 1.2, 0.6 * brilho * alfa);
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2, p = mais(alvo, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      c.beginPath();
      for (var j = 0; j < 6; j++) { var b = j / 6 * Math.PI * 2, x = p.x + Math.cos(b) * 7, y = p.y + Math.sin(b) * 7; if (j === 0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.closePath(); c.stroke();
    }
    var xx = alvo.x - r + 2 * r * fase(k, 0.5, 0.85);
    c.save(); c.beginPath(); c.arc(alvo.x, alvo.y, r, 0, Math.PI * 2); c.clip();
    pl.traco(C.branco, 6, 0.35 * alfa); pl.linha(P(xx - 8, alvo.y - r), P(xx + 8, alvo.y + r)); c.restore();
  };
  PintorEfeito.prototype.sono = function (alvo, k) {
    var pl = this.pl, i;
    for (i = 0; i < 5; i++) pl.brilho(mais(alvo, (h(i, 81) - 0.5) * RAIO * 2.6 + Math.sin(k * 3 + i) * 6, -RAIO * 0.3 + (h(i, 82) - 0.5) * 20), 12, this.cor, 0.35 * Math.sin(Math.PI * k));
    for (i = 0; i < 3; i++) {
      var idade = limita(k * 1.4 - i * 0.22, 0, 1); if (idade <= 0) continue;
      pl.texto('z', mais(alvo, RAIO * 0.5 + idade * 14 + i * 4, -RAIO * 0.5 - idade * 22), 13 + i * 3, rgba(C.branco, Math.sin(Math.PI * idade)), -0.2, 1);
    }
  };
  PintorEfeito.prototype.contramagica = function (alvo, k) {
    var pl = this.pl, c = pl.ctx;
    if (k < 0.5) { pl.traco(this.cor, 3, 0.9); pl.circulo(alvo, 8 + (RAIO + 6) * easeOut(fase(k, 0, 0.45)), false); return; }
    var kk = fase(k, 0.5, 1), r = RAIO + 14 + 14 * kk;
    pl.traco(this.cor, 3, 1 - kk);
    for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2; c.beginPath(); c.arc(alvo.x, alvo.y, r, a - 0.15, a + 0.15); c.stroke(); }
  };
  PintorEfeito.prototype.nevoa = function (f, t, atras) {
    var k = fase(t, 0.12, 0.95); if (k <= 0 || k >= 1) return;
    var e = this.e, abre = e.chegada ? 1 - k : k;
    for (var i = 0; i < 12; i++) {
      if (atras !== (i % 2 === 0)) continue;
      var a = i / 12 * Math.PI * 2 + k * Math.PI * 3 * (e.chegada ? -1 : 1), r = RAIO * (0.5 + 0.9 * abre) + 6 * h(i, 91);
      this.pl.brilho(mais(f.p, Math.cos(a) * r, Math.sin(a) * 0.7 * r), 9 + 5 * h(i, 92), this.cor, 0.5 * Math.sin(Math.PI * k));
    }
  };
  PintorEfeito.prototype.brilhos = function (alvo, k, raio, quantos) {
    raio = raio || RAIO + 10; quantos = quantos || 9;
    for (var i = 0; i < quantos; i++) {
      var a = i / quantos * Math.PI * 2 + h(i, 101), d = raio * (0.5 + 0.7 * easeOut(k)) * (0.8 + 0.4 * h(i, 102));
      var pisca = Math.sin(Math.PI * ((k * 1.5 + h(i, 103)) % 1));
      this.pl.estrela(mais(alvo, Math.cos(a) * d, Math.sin(a) * d), 5.5 * pisca + 1, 1.6, 4, rgba(mistura(this.cor, C.branco, 0.5), pisca * (1 - fase(k, 0.8, 1))));
    }
  };

  // ── tocar uma cena ──
  /**
   * Cria o canvas de uma cena. `o.tipo`: 'golpe' ({golpe, acertou, critico, atacante, alvo, doInimigo, imagemAtacante, imagemAlvo})
   * ou 'efeito' ({efeito: {tipo, quem, emQuem, chegada, emSi}, imagemDe, imagemPara}); `o.fundo`: imagem da cena.
   * Devolve { canvas, tocar(duracao, aoQuadro(t), fim), parar() }.
   */
  AM.cena = function (o) {
    var canvas = document.createElement('canvas');
    canvas.className = 'cenaGolpe';
    canvas.setAttribute('aria-hidden', 'true');
    var pl = new Palco(canvas), pintor = o.tipo === 'efeito' ? new PintorEfeito(o) : new PintorGolpe(o), quadroId = 0, parado = false;
    [o.fundo, o.imagemAtacante, o.imagemAlvo, o.imagemDe, o.imagemPara].forEach(function (u) { if (u) imagem(u); });
    var desenhar = function (t) {
      pl.medir();
      var c = pl.ctx;
      c.setTransform(pl.k, 0, 0, pl.k, 0, 0);
      c.clearRect(0, 0, pl.s.w, pl.s.h);
      pl.fundo(o.fundo);
      pl.semBrilho();
      try { pintor.pintar(pl, t); } catch (e) { if (window.console) console.error(e); }
      pl.semBrilho();
    };
    return {
      canvas: canvas,
      desenhar: desenhar,
      tocar: function (duracao, aoQuadro, fim) {
        var inicio = 0;
        var passo = function (agora) {
          if (parado) return;
          if (!inicio) inicio = agora;
          var t = Math.min(1, (agora - inicio) / duracao);
          desenhar(t);
          if (aoQuadro) aoQuadro(t);
          if (t < 1) quadroId = requestAnimationFrame(passo); else if (fim) fim();
        };
        quadroId = requestAnimationFrame(passo);
      },
      parar: function () { parado = true; cancelAnimationFrame(quadroId); },
    };
  };
  AM.FORMAS = FORMAS;
  AM.TIPOS_EFEITO = TIPOS_EFEITO;
  window.AnimacaoMesa = AM;
})();
