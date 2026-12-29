/**
 * Mapa do mundo na TV, fora do combate: o desenho do tema, a névoa no que o grupo não conhece, a trilha e a marca do grupo.
 * Usa os dados de `mesa.viagem` (mapa-mundo.js). Quando o grupo chega a outro lugar, a marca anda pela estrada.
 */
(function () {
  'use strict';
  var CAMINHADA_MS = 3200, PAPEL = '#fff6e0', TINTA = '#2a1d14', BRASA = '#e39a4a', VERMELHO = '#e8452c';

  function MundoTV(caixa) {
    var tela = document.createElement('canvas'), ctx = tela.getContext('2d'), nevoa = document.createElement('canvas');
    var titulo = document.createElement('div'); titulo.className = 'mundoNome';
    caixa.appendChild(tela); caixa.appendChild(titulo);
    var img = new Image(), url = '', pronta = false, v = null, L = 0, A = 0, dpr = 1, desde = 0, quadro = 0, ultimo = 0, ligado = false;
    var parado = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    img.onload = function () { pronta = true; pedir(); };
    img.onerror = function () { url = ''; caixa.classList.add('semImagem'); };          // tenta de novo no próximo estado

    function aqui() { for (var i = 0; i < v.lugares.length; i++) if (v.lugares[i].estado === 'aqui') return v.lugares[i]; return null; }
    function noTrecho(p, t) {
      var total = 0, i, d; for (i = 1; i < p.length; i++) total += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      var falta = total * t;
      for (i = 1; i < p.length; i++) { d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (falta <= d) { var k = d ? falta / d : 1; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]; } falta -= d; }
      return p[p.length - 1] || [0, 0];
    }
    /** Quanto da caminhada já foi (0 a 1), suave no começo e no fim. */
    function andado(t) { var x = parado || !desde ? 1 : Math.min(1, (t - desde) / CAMINHADA_MS); return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

    /** A névoa só muda quando os lugares mudam: fica pronta numa tela à parte. */
    function fazerNevoa() {
      var e = 0.25, c = nevoa.getContext('2d'); nevoa.width = v.largura * e; nevoa.height = v.altura * e;
      c.fillStyle = 'rgba(27,33,38,.66)'; c.fillRect(0, 0, nevoa.width, nevoa.height); c.globalCompositeOperation = 'destination-out';
      v.lugares.forEach(function (l) {
        var r = (l.estado === 'perto' ? 120 : 270) * e, x = l.x * e, y = l.y * e, f = l.estado === 'perto' ? .7 : 1, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,' + f + ')'); g.addColorStop(.45, 'rgba(0,0,0,' + f + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      });
      c.lineCap = c.lineJoin = 'round';
      [[170, .3], [130, .45], [90, .8]].forEach(function (x) { c.strokeStyle = 'rgba(0,0,0,' + x[1] + ')'; c.lineWidth = x[0] * e; v.trilha.forEach(function (t) { risco(c, t.pontos, e); }); });
    }
    function risco(c, p, e) { c.beginPath(); p.forEach(function (q, i) { if (i) c.lineTo(q[0] * e, q[1] * e); else c.moveTo(q[0] * e, q[1] * e); }); c.stroke(); }

    function pedir() { if (!quadro && ligado) quadro = requestAnimationFrame(desenhar); }
    function desenhar(t) {
      quadro = 0;
      if (!ligado || !v || !L || !A) return;
      var andando = desde && andado(t) < 1;
      if (!andando && t - ultimo < 90) { pedir(); return; }                               // parado, a marca só pulsa: 11 quadros por segundo bastam para a TV
      ultimo = t;
      var a = andado(t), g = v.trilha.length && a < 1 ? noTrecho(v.trilha[v.trilha.length - 1].pontos, a) : (function (l) { return l ? [l.x, l.y] : [v.largura / 2, v.altura / 2]; })(aqui());
      var u = Math.max(8, Math.min(44, innerWidth * 0.0105, innerHeight * 0.019)) * dpr;
      var e = Math.max(L / v.largura, A / v.altura, L / 1500);                            // a janela mostra uns 1500 pontos do mapa de largura
      var ox = Math.min(0, Math.max(L - v.largura * e, L / 2 - g[0] * e)), oy = Math.min(0, Math.max(A - v.altura * e, A / 2 - g[1] * e));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#20343c'; ctx.fillRect(0, 0, L, A);
      if (pronta) ctx.drawImage(img, ox, oy, v.largura * e, v.altura * e);
      ctx.drawImage(nevoa, ox, oy, v.largura * e, v.altura * e);
      ctx.setTransform(1, 0, 0, 1, ox, oy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      var n = v.trilha.length;
      v.trilha.forEach(function (tr, i) {
        var p = tr.pontos;
        if (i === n - 1 && a < 1) { var fim = noTrecho(p, a), q = [p[0]], soma = 0, total = 0, k; for (k = 1; k < p.length; k++) total += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
          for (k = 1; k < p.length; k++) { soma += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (soma > total * a) break; q.push(p[k]); } q.push(fim); p = q; }
        ctx.globalAlpha = n - i <= 4 ? 1 : .6; ctx.setLineDash([u * .75, u * .85]);
        ctx.strokeStyle = 'rgba(42,29,20,.8)'; ctx.lineWidth = u * .62; risco(ctx, p, e);
        ctx.strokeStyle = VERMELHO; ctx.lineWidth = u * .34; risco(ctx, p, e);
      });
      ctx.globalAlpha = 1; ctx.setLineDash([]);
      lugares(e, u, [g[0] * e, g[1] * e], ox, oy); marca(g[0] * e, g[1] * e, u, parado ? 0 : (t % 1800) / 1800);
      pedir();
    }
    function lugares(e, u, g, ox, oy) {
      var peso = { aqui: 2, visitado: 1, perto: 0 }, ocupado = [[g[0] - u * 1.6, g[1] - u * 4.2, u * 3.2, u * 4.2]];
      var lista = v.lugares.slice().sort(function (a, b) { return peso[b.estado] - peso[a.estado]; });
      lista.forEach(function (l) { if (l.estado !== 'aqui') ocupado.push([l.x * e - u * .6, l.y * e - u * .6, u * 1.2, u * 1.2]); });
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      lista.forEach(function (l) {
        var x = l.x * e, y = l.y * e, eu = l.estado === 'aqui', visto = l.estado !== 'perto';
        if (!eu) { ctx.fillStyle = TINTA; ctx.beginPath(); ctx.arc(x, y, u * .52, 0, 7); ctx.fill(); ctx.fillStyle = visto ? BRASA : '#d9d2c2'; ctx.beginPath(); ctx.arc(x, y, u * .35, 0, 7); ctx.fill(); }
        ctx.font = (visto ? '700 ' : '600 ') + u * (eu ? 1.7 : 1.5) + 'px "Alegreya Sans", "Segoe UI", sans-serif';
        var w = ctx.measureText(l.nome).width, h = u * 1.7;
        [[-w / 2, u * 1.75], [u * 1, 0], [-w - u, 0], [-w / 2, eu ? -u * 5.2 : -u * 1.7]].some(function (d) {
          var r = [x + d[0], y + d[1] - h / 2, w, h];
          if (r[0] + ox < u * .5 || r[0] + ox + w > L - u * .5 || r[1] + oy < 0 || r[1] + oy + h > A) return false;
          if (ocupado.some(function (o) { return r[0] < o[0] + o[2] && r[0] + r[2] > o[0] && r[1] < o[1] + o[3] && r[1] + r[3] > o[1]; })) return false;
          ocupado.push(r); ctx.strokeStyle = 'rgba(42,29,20,.92)'; ctx.lineWidth = u * .42; ctx.strokeText(l.nome, r[0], y + d[1]); ctx.fillStyle = visto ? PAPEL : '#d9d2c2'; ctx.fillText(l.nome, r[0], y + d[1]);
          return true;
        });
      });
    }
    function marca(x, y, u, t) {
      ctx.strokeStyle = 'rgba(227,154,74,' + (1 - t) * .9 + ')'; ctx.lineWidth = u * .26; ctx.beginPath(); ctx.ellipse(x, y, u * (1 + 1.5 * t), u * (1 + 1.5 * t) * .5, 0, 0, 7); ctx.stroke();
      var cy = y - u * 2.5, r = u * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - r, cy + r, x - r, cy); ctx.arc(x, cy, r, Math.PI, 0); ctx.quadraticCurveTo(x + r, cy + r, x, y); ctx.closePath();
      ctx.fillStyle = VERMELHO; ctx.fill(); ctx.strokeStyle = PAPEL; ctx.lineWidth = u * .24; ctx.stroke();
      var k = r / 13; ctx.beginPath(); ctx.moveTo(x, cy - 8 * k); ctx.bezierCurveTo(x + 7 * k, cy - k, x + 6 * k, cy + 7 * k, x, cy + 7 * k); ctx.bezierCurveTo(x - 6 * k, cy + 7 * k, x - 6 * k, cy + k, x - 2.5 * k, cy - 1.5 * k);
      ctx.bezierCurveTo(x - 1.5 * k, cy + .5 * k, x + .5 * k, cy - 3 * k, x, cy - 8 * k); ctx.closePath(); ctx.fillStyle = PAPEL; ctx.fill();
    }
    function medir() {
      dpr = Math.min(2, window.devicePixelRatio || 1); var l = Math.round(caixa.clientWidth * dpr), a = Math.round(caixa.clientHeight * dpr);
      if (l !== L || a !== A) { L = tela.width = l; A = tela.height = a; ultimo = 0; pedir(); }
    }
    if (window.ResizeObserver) new ResizeObserver(medir).observe(caixa); else addEventListener('resize', medir);

    return {
      /** Mostra a viagem nova. Devolve true se o grupo mudou de lugar desde a última vez. */
      estado: function (nova) {
        var andou = !!(v && nova && v.aqui !== nova.aqui && v.mapa === nova.mapa);
        var igual = v && nova && JSON.stringify(v) === JSON.stringify(nova);
        if (igual && url) return false;
        v = nova; if (!v) return false;
        if (url !== v.mapa) { url = v.mapa; pronta = false; caixa.classList.remove('semImagem'); img.src = url; }
        titulo.textContent = v.nome; caixa.setAttribute('aria-label', v.nome + (aqui() ? ': ' + aqui().nome : ''));
        if (andou && v.trilha.length) desde = performance.now();
        fazerNevoa(); ultimo = 0; pedir();
        return andou;
      },
      visivel: function (sim) { ligado = !!sim; if (ligado) { medir(); ultimo = 0; pedir(); } else if (quadro) { cancelAnimationFrame(quadro); quadro = 0; } },
    };
  }
  window.MundoTV = MundoTV;
})();
