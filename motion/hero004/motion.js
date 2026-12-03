/* LTBA motion set · hero004 신밧드 (rig is mirrored so he faces the opponent; +x = forward) */
LTBAMotion.defineSet('hero004', function () {
  var k = LTBAMotion.kit, K = k.K, E = k.E, pulse = k.pulse, hash = k.hash, TAU = k.TAU, star = k.star;
  function idle(P, T, a) {
    if (a <= 0) return;
    var br = Math.sin(T * TAU / 3.2);
    P.sy('chest', 0.012 * br * a); P.y('chest', -2 * br * a);
    P.r('head', (1.6 * Math.sin(T * TAU / 4.9) + 0.5 * br) * a);
    P.r('scarf', (3 * Math.sin(T * TAU / 2.6)) * a); P.r('scarf2', 5 * Math.sin(T * TAU / 2.6 - 1.0) * a);
    P.r('pony', 3 * Math.sin(T * TAU / 3.1 + 0.6) * a);
    P.r('cape', 1.4 * Math.sin(T * TAU / 3.8) * a); P.r('cape2', 2.6 * Math.sin(T * TAU / 3.8 - 1.0) * a);
    P.r('sash', 1.8 * Math.sin(T * TAU / 3.5 + 0.8) * a); P.r('sash2', 3.2 * Math.sin(T * TAU / 3.5 - 0.2) * a);
    P.r('tassel', 4 * Math.sin(T * TAU / 2.2) * a);
    P.r('armR', -2.0 * Math.sin(T * TAU / 3.2 + 1.0) * a); P.r('armL', 2.6 * Math.sin(T * TAU / 3.4 + 0.2) * a);
    var period = 3.7, c = Math.floor(T / period), t0 = c * period + 0.5 + hash(c + 3) * 2.2, dt = T - t0;
    P.e.blink = Math.max(P.e.blink, (dt > 0 && dt < 0.15 ? 1 : 0) * a);
  }
  function cloth(P, f) {
    P.r('scarf', f * 0.9); P.r('scarf2', f * 1.4); P.r('pony', f * 0.8);
    P.r('cape', f * 0.7); P.r('cape2', f * 1.2); P.r('sash', f * 0.7); P.r('sash2', f * 1.2); P.r('tassel', f * 1.5);
  }
  function water(g, x, y, r, a) {
    g.save(); g.globalAlpha *= a; g.fillStyle = '#bff0ff'; g.beginPath(); g.ellipse(x, y, r * 0.7, r, 0, 0, TAU); g.fill(); g.restore();
  }
  function slashArc(g, t, api, t0, t1) {
    var u = (t - t0) / (t1 - t0); if (u <= 0 || u >= 1) return;
    var h = api.anchor('hilt'), tp = api.anchor('tip'), R = Math.hypot(tp.x - h.x, tp.y - h.y), ang = Math.atan2(tp.y - h.y, tp.x - h.x);
    var sweep = 1.9 * Math.min(1, u * 3), fade = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      g.strokeStyle = ['rgba(120,220,255,', 'rgba(200,245,255,', 'rgba(255,255,255,'][i] + (0.55 * fade) + ')';
      g.lineWidth = [70, 34, 10][i];
      g.beginPath(); g.arc(h.x, h.y, R * (0.92 - i * 0.03), ang - sweep, ang, false); g.stroke();
    }
    g.restore();
    for (var d = 0; d < 9; d++) {
      var s = hash(d + 2), an = ang - 0.3 + (s - 0.5) * 1.6, dd = R * (0.6 + 0.6 * u * (0.5 + s));
      water(g, h.x + Math.cos(an) * dd, h.y + Math.sin(an) * dd + 120 * u * u, 10 + 8 * s, fade);
    }
  }
  var M = {
    attack: { dur: 1.15, idleAmp: 0.25, events: { impact: 0.48 },
      tr: { rx: K([[0, 0], [0.18, -30, 'out'], [0.42, 280], [0.78, 280], [1.02, -8], [1.15, 0, 'out']]),
        ry: K([[0, 0], [0.18, 0], [0.30, -60, 'out'], [0.42, 0, 'in'], [0.80, 0], [0.92, -30, 'out'], [1.02, 0, 'in']]),
        rs: K([[0, 0], [0.16, -0.05, 'out'], [0.26, 0.04], [0.42, -0.045, 'out'], [0.56, 0], [1.0, -0.02], [1.15, 0]]),
        chest: K([[0, 0], [0.18, -8, 'out'], [0.38, -4], [0.48, 10, 'out'], [0.66, 7], [1.02, 0]]),
        head: K([[0, 0], [0.18, -4], [0.48, 4], [1.02, 0]]),
        armR: K([[0, 0], [0.18, -50, 'out'], [0.38, -56], [0.47, 26, 'in'], [0.60, 22], [0.80, 10], [1.08, 0]]),
        armL: K([[0, 0], [0.18, 14, 'out'], [0.40, 8], [0.48, -14, 'out'], [0.70, -6], [1.10, 0]]),
        trail: K([[0, 0], [0.18, -3], [0.34, 9, 'out'], [0.48, -5], [0.66, 3], [0.86, 0], [0.98, -7, 'out'], [1.10, 3], [1.15, 0]]) },
      update: function (P, t) { var m = this.tr, s = m.rs(t);
        P.x('root', m.rx(t)); P.y('root', m.ry(t)); P.sy('root', s); P.sx('root', -0.5 * s);
        P.r('chest', m.chest(t)); P.r('head', m.head(t)); P.r('armR', m.armR(t)); P.r('armL', m.armL(t)); cloth(P, m.trail(t)); },
      fx: function (g, t, api) {
        var w = pulse(t, 0.2, 0.46);
        if (w > 0.02) { var c = api.anchor('center'); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(150,225,255,' + 0.5 * w + ')'; g.lineCap = 'round';
          for (var q = 0; q < 4; q++) { g.lineWidth = 7 - q; var y = c.y - 820 + q * 150; g.beginPath(); g.moveTo(c.x - 420 - q * 30, y); g.lineTo(c.x - 420 + 280 * w - q * 30, y); g.stroke(); } g.restore(); }
        slashArc(g, t, api, 0.42, 0.72);
      } },
    hit: { dur: 0.6, idleAmp: 0.4,
      tr: { rx: K([[0, 0], [0.06, -55, 'out'], [0.30, -35], [0.60, 0]]), rs: K([[0, 0], [0.05, -0.03, 'out'], [0.18, 0.01], [0.36, 0]]),
        chest: K([[0, 0], [0.06, -8, 'out'], [0.24, -4], [0.60, 0]]), head: K([[0, 0], [0.05, -9, 'out'], [0.26, -4], [0.60, 0]]),
        armR: K([[0, 0], [0.06, 14, 'out'], [0.30, 5], [0.60, 0]]), armL: K([[0, 0], [0.06, 16, 'out'], [0.30, 4], [0.60, 0]]),
        flut: K([[0, 0], [0.08, -7, 'out'], [0.26, 5], [0.46, -1], [0.60, 0]]), flash: K([[0, 0], [0.03, 0.3, 'out'], [0.15, 0, 'out']]) },
      update: function (P, t) { var m = this.tr, s = m.rs(t);
        P.x('root', m.rx(t)); P.sy('root', s); P.r('chest', m.chest(t)); P.r('head', m.head(t)); P.r('armR', m.armR(t)); P.r('armL', m.armL(t)); cloth(P, m.flut(t));
        P.e.hurt = t > 0.02 && t < 0.42 ? 1 : 0; P.e.flash = Math.max(P.e.flash, m.flash(t)); } },
    guard: { dur: 0.7, idleAmp: 0.4, events: { block: 0.16 },
      tr: { armR: K([[0, 0], [0.12, -34, 'out'], [0.46, -30], [0.70, 0]]), armL: K([[0, 0], [0.12, -8, 'out'], [0.46, -6], [0.70, 0]]),
        chest: K([[0, 0], [0.12, -3], [0.20, -6, 'out'], [0.46, -2], [0.70, 0]]), head: K([[0, 0], [0.12, -2], [0.20, -5], [0.70, 0]]),
        rx: K([[0, 0], [0.16, 0], [0.22, -24, 'out'], [0.46, -10], [0.70, 0]]), flut: K([[0, 0], [0.16, 0], [0.22, -6, 'out'], [0.38, 3], [0.56, -1], [0.70, 0]]),
        shield: K([[0, 0], [0.12, 1, 'out3'], [0.44, 1], [0.68, 0, 'in']]) },
      update: function (P, t) { var m = this.tr;
        P.r('armR', m.armR(t)); P.r('armL', m.armL(t)); P.r('chest', m.chest(t)); P.r('head', m.head(t)); P.x('root', m.rx(t)); cloth(P, m.flut(t));
        P.e.blink = Math.max(P.e.blink, t > 0.15 && t < 0.32 ? 1 : 0); },
      fx: function (g, t, api) {
        var kk = this.tr.shield(t); if (kk < 0.01) return;
        var b = api.anchor('blade'), x = b.x + 40, y = b.y, hitU = (t - 0.16) / 0.3, hf = hitU > 0 && hitU < 1 ? 1 - hitU : 0;
        g.save(); g.globalCompositeOperation = 'lighter';
        for (var i = 0; i < 3; i++) { var r = 230 + i * 70 + 90 * (1 - hf) * (hitU > 0 ? 1 : 0) * i * 0.4;
          g.strokeStyle = 'rgba(140,225,255,' + (0.75 - i * 0.2) * kk + ')'; g.lineWidth = 12 - i * 3 + 8 * hf; g.beginPath(); g.ellipse(x, y, r * 0.55, r, 0, 0, TAU); g.stroke(); }
        var gr = g.createRadialGradient(x, y, 40, x, y, 300); gr.addColorStop(0, 'rgba(150,230,255,' + (0.05 * kk + 0.2 * hf) + ')'); gr.addColorStop(1, 'rgba(150,230,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 170, 310, 0, 0, TAU); g.fill();
        g.fillStyle = '#e8fbff'; for (var s = 0; s < 6; s++) { var a2 = s * 1.7 + t * 3; star(g, x + Math.cos(a2) * 150, y + Math.sin(a2) * 280, 13, kk * (0.5 + 0.5 * Math.sin(t * 20 + s))); }
        g.restore(); } },
    victory: { dur: 1.4, idleAmp: 0, hold: true,
      tr: { ry: K([[0, 0], [0.14, 0], [0.31, -110, 'out'], [0.48, 0, 'in'], [1.4, 0]]),
        rs: K([[0, 0], [0.13, -0.05, 'out'], [0.21, 0.05], [0.33, 0], [0.48, 0], [0.53, -0.04, 'out'], [0.68, 0, 'out']]),
        armR: K([[0, 0], [0.14, 8], [0.34, -62, 'out'], [0.70, -54], [1.4, -56]]), armL: K([[0, 0], [0.14, -6], [0.34, 32, 'out'], [0.70, 26], [1.4, 28]]),
        chest: K([[0, 0], [0.30, -4], [0.62, 1], [1.4, -1]]), head: K([[0, 0], [0.30, -5], [0.72, 3], [1.4, 2]]),
        flut: K([[0, 0], [0.30, -6], [0.52, 7, 'out'], [0.80, -2], [1.10, 0]]) },
      update: function (P, t, T) { var m = this.tr, s = m.rs(t), h = t >= this.dur ? 1 : k.clamp((t - 1.0) / 0.4, 0, 1), sw = Math.sin(T * TAU / 1.6) * h;
        P.y('root', m.ry(t)); P.sy('root', s); P.sx('root', -0.5 * s);
        P.r('armR', m.armR(t) - 6 * sw); P.r('armL', m.armL(t) + 4 * Math.sin(T * TAU / 1.6 + 0.8) * h);
        P.r('chest', m.chest(t) + 1.5 * sw); P.r('head', m.head(t) + 2 * sw); cloth(P, m.flut(t) + 3 * Math.sin(T * TAU / 2.4) * h);
        if (t > 0.12) P.e.happy = 1; },
      fx: function (g, t, api) {
        var tp = api.anchor('tip'), u = k.clamp((t - 0.3) / 0.9, 0, 1);
        if (u > 0 && u < 1) for (var d = 0; d < 12; d++) { var s = hash(d + 9), an = -Math.PI / 2 + (s - 0.5) * 2.4, dd = 80 + 380 * E.out(u) * (0.5 + s * 0.5);
          water(g, tp.x + Math.cos(an) * dd, tp.y + Math.sin(an) * dd + 500 * u * u, 10 + 9 * s, 1 - u); }
        var c = api.anchor('center'), tw = t > 1.4 ? 1 : k.clamp((t - 0.3) / 0.3, 0, 1);
        g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#e8fbff';
        for (var q = 0; q < 8; q++) { var ph = (t * 0.8 + hash(q + 70)) % 1, sd = q % 2 ? 1 : -1; star(g, c.x + sd * (300 + 260 * hash(q + 90)), c.y - 1050 + 800 * hash(q + 120), 14 + 12 * hash(q), tw * Math.sin(Math.PI * ph)); }
        g.restore(); } },
    defeat: { dur: 1.5, idleAmp: 0, hold: true,
      tr: { flash: K([[0, 0], [0.03, 0.3, 'out'], [0.16, 0, 'out']]), rx: K([[0, 0], [0.08, -55, 'out'], [0.5, -42], [1.5, -38]]),
        ry: K([[0, 0], [0.5, 0], [0.95, 26, 'in'], [1.5, 26]]), rs: K([[0, 0], [0.5, 0], [0.95, -0.06, 'in'], [1.1, -0.05], [1.5, -0.05]]),
        chest: K([[0, 0], [0.10, -8, 'out'], [0.5, -6], [0.98, 10], [1.5, 9]]), head: K([[0, 0], [0.08, -10, 'out'], [0.5, -6], [1.02, 14], [1.5, 13]]),
        armR: K([[0, 0], [0.10, 10, 'out'], [0.6, 8], [1.02, 30], [1.5, 28]]), armL: K([[0, 0], [0.10, 10, 'out'], [0.6, 0], [1.02, -22], [1.5, -20]]),
        flut: K([[0, 0], [0.08, -6, 'out'], [0.3, 3], [0.6, 0], [1.0, 3], [1.5, 2]]), gray: K([[0, 0], [0.6, 0], [1.3, 0.42]]), alpha: K([[0, 1], [0.9, 1], [1.5, 0.8]]) },
      update: function (P, t) { var m = this.tr, s = m.rs(t);
        P.e.flash = Math.max(P.e.flash, m.flash(t)); P.x('root', m.rx(t)); P.y('root', m.ry(t)); P.sy('root', s); P.sx('root', -0.3 * s);
        P.r('chest', m.chest(t)); P.r('head', m.head(t)); P.r('armR', m.armR(t)); P.r('armL', m.armL(t)); cloth(P, m.flut(t));
        if (t > 0.02 && t < 0.62) P.e.hurt = 1; else if (t >= 0.62) P.e.blink = 1;
        P.e.gray = m.gray(t); P.e.alpha = m.alpha(t); } }
  };
  return { idle: idle, motions: M };
});
