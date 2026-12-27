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
    ataqueCorpo: 'ataque_corpo.wav', ataqueDistancia: 'ataque_distancia.wav', ataqueMagia: 'ataque_magia.wav', ataqueTiro: 'ataque_tiro.wav',
    impacto: 'impacto.wav', impactoFogo: 'impacto_fogo.wav', impactoGelo: 'impacto_gelo.wav', impactoRaio: 'impacto_raio.wav',
    impactoPesado: 'impacto_pesado.wav', impactoVeneno: 'impacto_veneno.wav', esquiva: 'esquiva.wav',
    cura: 'cura.wav', bencao: 'bencao.wav', escudo: 'escudo.wav', teleporte: 'teleporte.wav',
  };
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
    if (!cache[nome]) { var a = new Audio('/sons/' + ARQUIVOS[nome]); a.preload = 'auto'; cache[nome] = a; }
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
  var MASCULINAS = /(daniel|felipe|ricardo|antonio|antônio|thiago|fabio|fábio|humberto|male|duarte|eduardo|francisco|nicolau|donato|julio|júlio|guy|davis|andrew|brian|christopher|eric|roger|steffan)/i;
  function vozPara(idioma) {
    if (!temVoz) return null;
    var lang = idioma === 'en' ? 'en' : 'pt', regiao = idioma === 'en' ? 'en-us' : 'pt-br';
    var nota = function (v) {
      var l = String(v.lang || '').toLowerCase().replace('_', '-'), n = String(v.name || '');
      if (l.indexOf(lang) !== 0) return -1;
      return (l === regiao ? 4 : 0) + (/natural|online|neural/i.test(n) ? 3 : /google/i.test(n) ? 2 : 0) + (MASCULINAS.test(n) ? 1 : 0);
    };
    var melhor = null, nm = -1;
    window.speechSynthesis.getVoices().forEach(function (v) { var x = nota(v); if (x > nm) { nm = x; melhor = v; } });
    return melhor;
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
  if (temVoz) { try { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = function () {}; } catch (e) {} }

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
    Object.keys(ARQUIVOS).forEach(audio);                                 // baixa os efeitos agora, para não atrasar o primeiro golpe
    ajustarMusica();
    avisar();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { document.addEventListener(t, ativar, { capture: true, passive: true }); });

  // ── Qual som para cada golpe (igual ao app: Sons.somDoAtaque, somDoImpacto, somDoEfeito) ──
  function somDoAtaque(tipo, forma) {
    if (forma === 'tiro') return 'ataqueTiro';
    return tipo === 'distancia' ? 'ataqueDistancia' : tipo === 'magia' ? 'ataqueMagia' : 'ataqueCorpo';
  }
  function somDoImpacto(acertou, elemento, forma) {
    if (!acertou) return 'esquiva';
    var porElemento = { fogo: 'impactoFogo', gelo: 'impactoGelo', raio: 'impactoRaio', veneno: 'impactoVeneno' }[elemento];
    if (porElemento) return porElemento;
    if (forma === 'relampago') return 'impactoRaio';
    if (forma === 'bola') return 'impactoFogo';
    if (forma === 'pesada' || forma === 'punho' || forma === 'mordida') return 'impactoPesado';
    return 'impacto';
  }
  function somDoEfeito(tipo) { return { cura: 'cura', bencao: 'bencao', escudo: 'escudo', teleporte: 'teleporte' }[tipo] || 'ataqueMagia'; }

  window.ProjecaoSom = {
    efeito: efeito, musica: musica, narrar: narrar, calar: calar, alternar: alternar,
    ligado: function (tipo) { return !!cfg[tipo] && (tipo !== 'narracao' || temVoz); },
    disponivel: function (tipo) { return tipo !== 'narracao' || temVoz; },
    ativado: function () { return ativado; },
    aoMudar: function (f) { ouvintes.push(f); },
    somDoAtaque: somDoAtaque, somDoImpacto: somDoImpacto, somDoEfeito: somDoEfeito, FAIXAS: FAIXAS,
    ARQUIVOS: ARQUIVOS, pedacos: pedacos,
  };
})();
