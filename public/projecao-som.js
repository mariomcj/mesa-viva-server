/**
 * Som da projeção na TV: os efeitos do jogo, a música de combate e a narração do Mestre em voz alta.
 *
 * - Os sons são os mesmos do app (public/sons/, cópia de app/assets/sons/), com a mesma mixagem.
 * - A narração usa a voz do navegador (speechSynthesis), no idioma da mesa. Navegador sem voz: o botão avisa.
 * - Enquanto a voz fala, a música e os efeitos abaixam, como no app.
 * - Cada um liga e desliga sozinho (botões ocultos da projeção, teclas E, S e N); a escolha fica guardada neste navegador.
 * - Navegadores só tocam som depois de um clique ou tecla na página: até lá, nada toca e a projeção mostra um aviso.
 */
(function () {
  'use strict';
  var CHAVE = 'mesaviva.projecao.som';
  var ARQUIVOS = {
    rolagem: 'rolagem.wav', sucesso: 'sucesso.wav', falha: 'falha.wav', critico: 'critico.wav', falhaCritica: 'falha_critica.wav',
    combate: 'combate_entrada.wav', golpe: 'golpe.wav', queda: 'queda.wav', vitoria: 'vitoria.wav', derrota: 'derrota.wav', nivel: 'nivel.wav',
    esquiva: 'esquiva.wav',
  };
  // Os golpes (0.2.33): gravações, três versões de cada (sons/golpes/<nome>_1.mp3 a _3), sorteadas sem repetir a última.
  // O número é quanto o som começa antes de o golpe chegar (ms); 0 começa no acerto. Igual ao app (sons_golpe.dart).
  var GOLPES = {
    golpe_lamina: 220, golpe_pesada: 300, golpe_estocada: 150, golpe_chicote: 270, golpe_punho: 140, golpe_garra: 300, golpe_mordida: 360,
    golpe_flecha: 260, golpe_virote: 220, golpe_arremesso: 300, golpe_tiro: 130,
    magia_arcana: 450, magia_fogo: 480, magia_gelo: 460, magia_raio: 420, magia_veneno: 400,
    acerto_corte: 0, acerto_pesado: 0, acerto_perfura: 0, acerto_punho: 0, acerto_mordida: 0, acerto_metal: 0, acerto_osso: 0, acerto_tiro: 0,
    acerto_arcano: 0, acerto_fogo: 0, acerto_gelo: 0, acerto_raio: 0, acerto_veneno: 0, errou: 0, critico: 0,
    cura: 0, bencao: 0, escudo: 0, teleporte: 0,
  };
  var VERSOES = 3, ultima = {};
  // a mesma mixagem do app (Sons: _baseMusica, _baseCombate, _baseDado, _baseResultado; fatorAbafado)
  var DO_DADO = { rolagem: 1 }, DO_RESULTADO = { sucesso: 1, falha: 1, critico: 1, falhaCritica: 1 };
  var BASE_MUSICA = 0.22, BASE_COMBATE = 0.8, BASE_DADO = 0.85, BASE_RESULTADO = 0.9, ABAFADO = 0.3;

  var cfg = { efeitos: true, musica: true, narracao: true };
  try { var g = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (g && typeof g === 'object') ['efeitos', 'musica', 'narracao'].forEach(function (k) { if (typeof g[k] === 'boolean') cfg[k] = g[k]; }); } catch (e) {}
  var guardar = function () { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch (e) {} };

  var ativado = false, ouvintes = [], cache = {}, musicaEl = null, musicaQuer = false, falando = false, vigia = null;
  var temVoz = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
  var avisar = function () { ouvintes.forEach(function (f) { try { f(); } catch (e) {} }); };

  // ── Efeitos ──
  function audio(nome) {
    if (!cache[nome]) { var a = new Audio('/sons/' + (ARQUIVOS[nome] || nome + '.mp3')); a.preload = 'auto'; cache[nome] = a; }
    return cache[nome];
  }
  function volumeDe(nome) {
    var base = DO_DADO[nome] ? BASE_DADO : DO_RESULTADO[nome] ? BASE_RESULTADO : BASE_COMBATE;
    return Math.max(0, Math.min(1, base * (falando ? ABAFADO : 1)));
  }
  function efeito(nome) {
    if (!cfg.efeitos || !ativado || !ARQUIVOS[nome]) return;
    try {
      var a = audio(nome).cloneNode(true);
      a.volume = volumeDe(nome);
      var p = a.play(); if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  /** Toca um som de golpe (GOLPES), uma das três versões. */
  function golpe(nome) {
    if (!cfg.efeitos || !ativado || !(nome in GOLPES)) return;
    var v = 1 + Math.floor(Math.random() * VERSOES);
    if (v === ultima[nome]) v = v % VERSOES + 1;
    ultima[nome] = v;
    try {
      var a = audio('golpes/' + nome + '_' + v).cloneNode(true);
      a.volume = volumeDe(nome);
      var p = a.play(); if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  // ── Música de combate: uma faixa por lugar da luta (combate.ambiente, do servidor) ──
  var FAIXAS = { geral: 'combate_geral.ogg', floresta: 'combate_floresta.ogg', taverna: 'combate_taverna.ogg', masmorra: 'combate_masmorra.ogg' };
  var faixaQuer = 'geral', faixaEl = '';
  function ajustarMusica() {
    var tocar = musicaQuer && cfg.musica && ativado;
    if (!tocar) { if (musicaEl && !musicaEl.paused) { musicaEl.pause(); musicaEl.currentTime = 0; } return; }
    if (musicaEl && faixaEl !== faixaQuer) { musicaEl.pause(); musicaEl = null; }   // outro lugar: outra faixa, do começo
    if (!musicaEl) { musicaEl = new Audio('/sons/' + FAIXAS[faixaQuer]); musicaEl.loop = true; musicaEl.preload = 'auto'; faixaEl = faixaQuer; }
    musicaEl.volume = BASE_MUSICA * (falando ? ABAFADO : 1);
    if (musicaEl.paused) { var p = musicaEl.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function musica(ligar, ambiente) {
    musicaQuer = !!ligar;
    if (ligar) faixaQuer = FAIXAS[ambiente] ? ambiente : 'geral';
    ajustarMusica();
  }

  // ── Narração ──
  // vozes de homem pelo nome (Windows, Edge, Chrome, Android e Mac); "female" não conta como "male"
  var MASCULINAS = /(daniel|felipe|ricardo|antonio|antônio|thiago|fabio|fábio|humberto|\bmale|#male|mascul|duarte|eduardo|francisco|nicolau|donato|julio|júlio|valerio|valério|cristiano|joaquim|-ptd-|-pte-|-ptc-|\bguy\b|\bdavid\b|\bmark\b|davis|andrew|brian|christopher|\beric\b|roger|steffan|\balex\b|\bfred\b|\baaron\b)/i;
  var CHAVE_VOZ = 'mesaviva.projecao.voz', escolhida = {};               // a voz escolhida no menu, uma por idioma
  try { var gv = JSON.parse(localStorage.getItem(CHAVE_VOZ) || 'null'); if (gv && typeof gv === 'object') ['pt', 'en'].forEach(function (k) { if (typeof gv[k] === 'string') escolhida[k] = gv[k]; }); } catch (e) {}
  var linguaDe = function (v) { return String(v.lang || '').toLowerCase().replace('_', '-'); };
  /** As vozes do navegador no idioma da mesa, da melhor para a pior: sotaque daqui, depois voz de homem, depois a mais natural. */
  function vozes(idioma) {
    if (!temVoz) return [];
    var lang = idioma === 'en' ? 'en' : 'pt', regiao = idioma === 'en' ? 'en-us' : 'pt-br', vistas = {};
    var nota = function (v) {
      var n = String(v.name || '');
      return (linguaDe(v) === regiao ? 20 : 0) + (MASCULINAS.test(n) ? 10 : 0) + (/natural|online|neural/i.test(n) ? 3 : /google/i.test(n) ? 2 : 0);
    };
    return window.speechSynthesis.getVoices().filter(function (v) { var n = String(v.name || ''); if (linguaDe(v).indexOf(lang) !== 0 || vistas[n]) return false; vistas[n] = 1; return true; })
      .map(function (v, i) { return { v: v, n: nota(v), i: i }; }).sort(function (a, b) { return b.n - a.n || a.i - b.i; }).map(function (x) { return x.v; });
  }
  function vozPara(idioma) {
    var l = vozes(idioma), quer = escolhida[idioma === 'en' ? 'en' : 'pt'];
    return l.filter(function (v) { return v.name === quer; })[0] || l[0] || null;
  }
  /** Nome curto para o botão: "Microsoft Daniel - Portuguese (Brazil)" vira "Daniel". */
  function nomeDaVoz(idioma) {
    var v = vozPara(idioma); if (!v) return '';
    var n = String(v.name).replace(/^(Microsoft|Google|Apple)\s+/i, '').replace(/\s+-\s+.*$/, '').replace(/\s*(Online|Desktop|\(Natural\))/gi, '').trim();
    return (/^google/i.test(v.name) ? 'Google' : n || String(v.name)).slice(0, 22);
  }
  /** Passa para a próxima voz do navegador, guarda a escolha e diz uma frase com ela. */
  function trocarVoz(idioma) {
    var l = vozes(idioma); if (l.length < 2) return;
    var prox = l[(l.indexOf(vozPara(idioma)) + 1) % l.length];
    escolhida[idioma === 'en' ? 'en' : 'pt'] = prox.name;
    try { localStorage.setItem(CHAVE_VOZ, JSON.stringify(escolhida)); } catch (e) {}
    narrar(idioma === 'en' ? 'The torch goes out, and something breathes in the dark.' : 'A tocha se apaga, e alguma coisa respira no escuro.', idioma);
    avisar();
  }
  /** Divide em frases curtas: o Chrome corta falas longas no meio. */
  function pedacos(texto) {
    var frases = texto.match(/[^.!?…]+[.!?…]*["»”']?\s*/g) || [texto], out = [], atual = '';
    frases.forEach(function (f) {
      if ((atual + f).length > 220 && atual) { out.push(atual.trim()); atual = ''; }
      atual += f;
    });
    if (atual.trim()) out.push(atual.trim());
    return out;
  }
  /**
   * A voz está falando: abaixa a música e os próximos efeitos. Quem decide é o próprio navegador
   * (speechSynthesis.speaking), conferido a cada meio segundo: o fim da fala nem sempre avisa.
   */
  function abafar(sim) {
    falando = !!sim;
    if (musicaEl && !musicaEl.paused) musicaEl.volume = BASE_MUSICA * (falando ? ABAFADO : 1);
    clearInterval(vigia); vigia = null;
    if (falando) vigia = setInterval(function () { if (!window.speechSynthesis.speaking) abafar(false); }, 500);
  }
  function calar() {
    if (!temVoz) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    abafar(false);
  }
  function narrar(texto, idioma) {
    if (!temVoz || !cfg.narracao || !ativado) return;
    var limpo = String(texto || '').replace(/[*_#`~>]/g, '').replace(/\s+/g, ' ').trim();
    if (!limpo) return;
    calar();                                                              // a narração nova toma o lugar da anterior
    var voz = vozPara(idioma);
    pedacos(limpo).forEach(function (p) {
      var u = new window.SpeechSynthesisUtterance(p);
      u.lang = idioma === 'en' ? 'en-US' : 'pt-BR';
      if (voz) u.voice = voz;
      u.rate = 1; u.pitch = 0.9; u.volume = 1;
      u.onstart = function () { abafar(true); };
      try { window.speechSynthesis.speak(u); } catch (e) {}
    });
  }
  if (temVoz) { try { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = avisar; } catch (e) {} }

  // ── Liga e desliga ──
  function alternar(tipo) {
    if (!(tipo in cfg)) return false;
    if (tipo === 'narracao' && !temVoz) return false;
    cfg[tipo] = !cfg[tipo];
    guardar();
    if (tipo === 'musica') ajustarMusica();
    if (tipo === 'narracao' && !cfg.narracao) calar();
    avisar();
    return cfg[tipo];
  }

  /** O primeiro clique ou tecla libera o som (regra dos navegadores). */
  function ativar() {
    if (ativado) return;
    ativado = true;
    Object.keys(GOLPES).forEach(function (n) { for (var v = 1; v <= VERSOES; v++) audio('golpes/' + n + '_' + v); });
    Object.keys(ARQUIVOS).forEach(audio);                                 // baixa os efeitos agora, para não atrasar o primeiro golpe
    ajustarMusica();
    avisar();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { document.addEventListener(t, ativar, { capture: true, passive: true }); });

  // ── Qual som para cada golpe (igual ao app: sons_golpe.dart) ──
  var ELEMENTO = { fogo: 'fogo', gelo: 'gelo', raio: 'raio', veneno: 'veneno' };
  function elementoDe(g, forma) { return ELEMENTO[g.elemento] || (forma === 'bola' ? 'fogo' : forma === 'relampago' ? 'raio' : ''); }
  var SAIDA = { lamina: 'lamina', giro: 'lamina', pesada: 'pesada', estocada: 'estocada', chicote: 'chicote', punho: 'punho', garra: 'garra', mordida: 'mordida',
    flecha: 'flecha', virote: 'virote', arremesso: 'arremesso', pedra: 'arremesso', tiro: 'tiro' };
  /** O golpe saindo. */
  function saida(g, forma) {
    if (g.tipo !== 'magia' && SAIDA[forma]) return 'golpe_' + SAIDA[forma];
    if (g.tipo !== 'magia' && !forma) return g.tipo === 'distancia' ? 'golpe_flecha' : 'golpe_lamina';
    return 'magia_' + (elementoDe(g, forma) || 'arcana');
  }
  /** Quanto o som da saída começa antes de `ms` (o tempo até o golpe chegar; no mapa 3D, de longe, até ele sair da mão). */
  function atraso(nome, forma, ms, aoSairDaMao) {
    var solta = aoSairDaMao && /^golpe_(flecha|virote|arremesso|tiro)$/.test(nome);   // a corda ou o tiro soam quando a flecha parte
    return Math.max(0, ms - (solta ? 0 : GOLPES[nome] || 0));
  }
  var CORTE = { lamina: 1, giro: 1, garra: 1, chicote: 1 }, PONTA = { estocada: 1, flecha: 1, virote: 1, arremesso: 1 };
  /** O golpe chegando: um som, e mais o peso do crítico. */
  function chegada(g, forma, acertou, critico) {
    if (!acertou) return ['errou'];
    var f = forma || (g.tipo === 'distancia' ? 'flecha' : g.tipo === 'magia' ? '' : 'lamina'), e = elementoDe(g, f), nome;
    if (e) nome = 'acerto_' + e;
    else if (g.tipo === 'magia') nome = 'acerto_arcano';
    else if (f === 'tiro') nome = 'acerto_tiro';
    else if (f === 'pesada') nome = 'acerto_pesado';
    else if (f === 'punho' || f === 'pedra') nome = 'acerto_punho';
    else if (f === 'mordida') nome = 'acerto_mordida';
    else if ((CORTE[f] || PONTA[f]) && (g.material === 'metal' || g.material === 'osso')) nome = 'acerto_' + g.material;
    else if (CORTE[f]) nome = 'acerto_corte';
    else if (PONTA[f]) nome = 'acerto_perfura';
    else nome = 'acerto_arcano';
    return critico ? [nome, 'critico'] : [nome];
  }
  function doEfeito(tipo) { return { cura: 'cura', bencao: 'bencao', escudo: 'escudo', teleporte: 'teleporte' }[tipo] || 'magia_arcana'; }

  window.ProjecaoSom = {
    efeito: efeito, musica: musica, narrar: narrar, calar: calar, alternar: alternar,
    ligado: function (tipo) { return !!cfg[tipo] && (tipo !== 'narracao' || temVoz); },
    disponivel: function (tipo) { return tipo !== 'narracao' || temVoz; },
    ativado: function () { return ativado; },
    aoMudar: function (f) { ouvintes.push(f); },
    golpe: golpe, saida: saida, atraso: atraso, chegada: chegada, doEfeito: doEfeito, GOLPES: GOLPES, VERSOES: VERSOES, FAIXAS: FAIXAS,
    ARQUIVOS: ARQUIVOS, pedacos: pedacos,
    vozes: vozes, nomeDaVoz: nomeDaVoz, trocarVoz: trocarVoz,
  };
})();
