/* Effect layer for the creature duel: particles, projectiles, beams, rings, lightning, statuses, numbers. */
(function (G) {
  'use strict';
  var FX = { list: [], under: [], shakeA: 0, flashA: 0, flashC: '#fff', dim: 0 };
  var TAU = Math.PI * 2;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  FX.rnd = rnd; FX.lerp = lerp; FX.ease = ease;
  FX.add = function (e, under) { e.t = 0; (under ? FX.under : FX.list).push(e); return e; };
  FX.clear = function () { FX.list.length = 0; FX.under.length = 0; };
  FX.shake = function (a) { FX.shakeA = Math.max(FX.shakeA, a); };
  FX.flash = function (c, a) { FX.flashC = c || '#fff'; FX.flashA = Math.max(FX.flashA, a || .6); };
  FX.update = function (dt) {
    [FX.list, FX.under].forEach(function (L) {
      for (var i = L.length - 1; i >= 0; i--) { var e = L[i]; e.t += dt; if (e.up) e.up(dt, e); if (e.t >= e.dur) { if (e.end) e.end(e); L.splice(i, 1); } }
    });
    FX.shakeA *= Math.pow(0.002, dt); FX.flashA *= Math.pow(0.01, dt); if (FX.dim > 0) FX.dim = Math.max(0, FX.dim - dt * .8);
  };
  FX.draw = function (ctx, under) {
    var L = under ? FX.under : FX.list;
    for (var i = 0; i < L.length; i++) { var e = L[i]; ctx.save(); e.draw(ctx, Math.min(1, e.t / e.dur), e); ctx.restore(); }
  };

  /* ---------- shapes ---------- */
  function glow(ctx, x, y, r, col, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a == null ? 1 : a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  FX.glow = glow;
  function shape(ctx, k, s, col, col2) {
    col2 = col2 || '#fff';
    ctx.fillStyle = col; ctx.strokeStyle = col2; ctx.lineWidth = Math.max(1.5, s * .12); ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (k) {
      case 'orb': glow(ctx, 0, 0, s * 1.6, col, .8); ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(0, 0, s * .45, 0, TAU); ctx.fill(); return;
      case 'crescent': glow(ctx, 0, 0, s * 1.7, col, .55); ctx.beginPath(); ctx.arc(0, 0, s, -1.9, 1.9); ctx.arc(s * .45, 0, s * .8, 1.6, -1.6, true); ctx.closePath(); ctx.fillStyle = col2; ctx.fill(); return;
      case 'petal': ctx.ellipse(0, 0, s, s * .45, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = .6; ctx.strokeStyle = col2; ctx.stroke(); return;
      case 'leaf': ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * .7, s, 0); ctx.quadraticCurveTo(0, s * .7, -s, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * .9, 0); ctx.lineTo(s * .8, 0); ctx.strokeStyle = col2; ctx.lineWidth = 1.5; ctx.stroke(); return;
      case 'feather': ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * .2, -s * .5, s, -s * .05); ctx.quadraticCurveTo(-s * .2, s * .5, -s, 0); ctx.fill(); glow(ctx, s * .5, 0, s * .9, col, .5); return;
      case 'shard': ctx.moveTo(s, 0); ctx.lineTo(-s * .2, -s * .4); ctx.lineTo(-s, 0); ctx.lineTo(-s * .2, s * .4); ctx.closePath(); ctx.fill(); ctx.stroke(); return;
      case 'rock': for (var i = 0; i < 7; i++) { var a = i / 7 * TAU, rr = s * (.75 + .25 * Math.sin(i * 2.3)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke(); return;
      case 'bubble': ctx.arc(0, 0, s, 0, TAU); ctx.fillStyle = 'rgba(180,240,255,.25)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * .1); ctx.stroke(); ctx.beginPath(); ctx.arc(-s * .35, -s * .35, s * .22, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); return;
      case 'flame': glow(ctx, 0, 0, s * 1.8, col, .7); ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(s, 0); ctx.quadraticCurveTo(0, -s * .7, -s * .8, 0); ctx.quadraticCurveTo(0, s * .7, s, 0); ctx.fill(); return;
      case 'star': glow(ctx, 0, 0, s * 1.6, col, .5); ctx.beginPath(); for (i = 0; i < 10; i++) { a = i / 10 * TAU - Math.PI / 2; rr = i % 2 ? s * .45 : s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = col2; ctx.fill(); return;
      case 'berry': ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-s * .3, -s * .3, s * .25, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill(); ctx.fillStyle = '#5fbf4a'; ctx.beginPath(); ctx.ellipse(s * .2, -s * 1.05, s * .45, s * .2, -.5, 0, TAU); ctx.fill(); return;
      case 'pearl': glow(ctx, 0, 0, s * 2, col, .6); ctx.fillStyle = '#fbf7ee'; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(-s * .35, -s * .35, s * .3, 0, TAU); ctx.fill(); return;
      case 'snow': ctx.arc(0, 0, s, 0, TAU); ctx.fillStyle = '#fafdff'; ctx.fill(); ctx.strokeStyle = '#9fd0f0'; ctx.stroke(); return;
      case 'flake': ctx.strokeStyle = col2; ctx.lineWidth = Math.max(1.5, s * .15); for (i = 0; i < 6; i++) { a = i / 6 * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); } ctx.stroke(); glow(ctx, 0, 0, s * 1.4, col, .45); return;
      case 'spore': glow(ctx, 0, 0, s * 1.5, col, .6); ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(0, 0, s * .35, 0, TAU); ctx.fill(); return;
      case 'z': glow(ctx, 0, 0, s * 1.6, col, .5); ctx.font = 'bold ' + Math.round(s * 1.8) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col2; ctx.fillText('Z', 0, 0); return;
      case 'wisp': glow(ctx, 0, 0, s * 2.2, col, .9); ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(s * .9, 0); ctx.quadraticCurveTo(0, -s * .9, -s * 1.3, 0); ctx.quadraticCurveTo(0, s * .9, s * .9, 0); ctx.fill(); return;
      case 'seed': ctx.ellipse(0, 0, s, s * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); return;
      case 'ring': ctx.arc(0, 0, s, 0, TAU); ctx.lineWidth = Math.max(2, s * .18); ctx.strokeStyle = col; ctx.stroke(); return;
      case 'cloud': for (i = 0; i < 5; i++) { ctx.moveTo(s * (-.8 + i * .4) + s * .45, 0); ctx.arc(s * (-.8 + i * .4), -Math.sin(i / 4 * Math.PI) * s * .35, s * .45, 0, TAU); } ctx.fill(); return;
      case 'drop': ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .8, s * .2, 0, s * .8); ctx.quadraticCurveTo(-s * .8, s * .2, 0, -s); ctx.fill(); ctx.stroke(); return;
      case 'acorn': ctx.ellipse(0, s * .2, s * .7, s * .85, 0, 0, TAU); ctx.fillStyle = '#c9853b'; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -s * .45, s * .8, s * .38, 0, 0, TAU); ctx.fillStyle = '#7a4a22'; ctx.fill(); return;
      default: ctx.arc(0, 0, s, 0, TAU); ctx.fill();
    }
  }
  FX.shape = shape;

  /* ---------- emitters ---------- */
  FX.burst = function (x, y, o) {
    o = o || {}; var n = o.n || 14;
    for (var i = 0; i < n; i++) (function () {
      var a = o.dir != null ? o.dir + rnd(-(o.spread || 1), o.spread || 1) : rnd(0, TAU), v = rnd(o.v0 || 120, o.v1 || 380);
      var p = { x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), r: rnd(0, TAU), vr: rnd(-8, 8), s: rnd(o.s0 || 5, o.s1 || 11) };
      FX.add({ dur: rnd(o.l0 || .4, o.l1 || .9), up: function (dt) { p.vy += (o.g || 0) * dt; p.vx *= Math.pow(o.drag || .25, dt); p.vy *= Math.pow(o.drag || .25, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; },
        draw: function (ctx, u) { ctx.globalCompositeOperation = o.add === false ? 'source-over' : 'lighter'; ctx.globalAlpha = 1 - u * u; ctx.translate(p.x, p.y); ctx.rotate(p.r); shape(ctx, o.k || 'spore', p.s * (1 - .5 * u), o.c || '#fff', o.c2); } }, o.under);
    })();
  };
  FX.ring = function (x, y, o) {
    o = o || {};
    FX.add({ dur: o.dur || .5, draw: function (ctx, u) {
      ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, o.sq || 1);
      var r = lerp(o.r0 || 10, o.r1 || 160, ease(u)); ctx.globalAlpha = (1 - u) * (o.a || 1); ctx.lineWidth = (o.w || 10) * (1 - u * .6);
      ctx.strokeStyle = o.c || '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      if (o.fill) { glow(ctx, 0, 0, r, o.c, .35 * (1 - u)); }
    } }, o.under);
  };
  FX.glowAt = function (x, y, o) {
    o = o || {};
    FX.add({ dur: o.dur || .4, draw: function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, typeof x === 'function' ? x()[0] : x, typeof x === 'function' ? x()[1] : y, (o.r || 80) * (o.grow ? .4 + u : 1), o.c || '#fff', (o.a || 1) * Math.sin(u * Math.PI)); } });
  };
  /* projectile: from/to may be functions; onHit fires at arrival */

  /* ---------- "hero" projectiles (v61): thrown objects drawn like the character art — ink outline, shading, highlight —
     never smaller than a readable size, squashed and stretched along their flight. Particles keep the light shapes above. ---------- */
  var INK = '#2b2233', HERO = { rock: 30, lava: 38, acorn: 32, berry: 32, feather: 42, seed: 22, snow: 26, wisp: 30, pearl: 16 };
  function inkPath(ctx, w) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); }
  function shadeFill(ctx, s, light, dark) { var g = ctx.createLinearGradient(-s * .6, -s * .8, s * .5, s * .9); g.addColorStop(0, light); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.fill(); }
  function shadeCol(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; function f(v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); } return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; }
  function lumps(ctx, s, seed) { ctx.beginPath(); for (var i = 0; i < 9; i++) { var a = i / 9 * TAU, rr = s * (.82 + .18 * Math.sin(i * 2.7 + seed)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * .9) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * .9); } ctx.closePath(); }
  function heroShape(ctx, k, s, col, col2, o, t) {
    var w = Math.max(2.5, s * .13);
    switch (k) {
      case 'rock': lumps(ctx, s, o.seed || 1); shadeFill(ctx, s, shadeCol(col, .35), shadeCol(col, -.35)); inkPath(ctx, w);
        ctx.beginPath(); ctx.moveTo(-s * .2, -s * .1); ctx.lineTo(s * .15, s * .2); ctx.lineTo(s * .05, s * .45); ctx.strokeStyle = 'rgba(43,34,51,.55)'; ctx.lineWidth = w * .55; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-s * .35, -s * .38, s * .22, s * .12, -.5, 0, TAU); ctx.fill(); return;
      case 'lava': glow(ctx, 0, 0, s * 2.1, '#ff6a1a', .55 + .2 * Math.sin(t * 30));
        lumps(ctx, s, o.seed || 2); shadeFill(ctx, s, '#6a4a48', '#241818'); inkPath(ctx, w);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffb030'; ctx.lineWidth = w * .9; ctx.lineCap = 'round';
        var sd = o.seed || 2; ctx.save(); lumps(ctx, s * .96, sd); ctx.clip();
        var eg = ctx.createRadialGradient(s * .15, s * .2, 0, s * .15, s * .2, s * .9); eg.addColorStop(0, 'rgba(255,120,30,.75)'); eg.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = eg; ctx.fillRect(-s, -s, 2 * s, 2 * s);
        ctx.beginPath(); for (var c2 = 0; c2 < 3; c2++) { var a0 = sd * 1.7 + c2 * 2.1, x = Math.cos(a0) * s * .9, y = Math.sin(a0) * s * .9; ctx.moveTo(x, y);
          for (var j2 = 1; j2 <= 3; j2++) { var f2 = 1 - j2 / 3.4; ctx.lineTo(Math.cos(a0 + Math.sin(sd * 3 + j2 * 1.3 + c2) * .5) * s * .9 * f2, Math.sin(a0 + Math.sin(sd * 3 + j2 * 1.3 + c2) * .5) * s * .9 * f2); } }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = w * .35; ctx.stroke(); ctx.restore(); return;
      case 'acorn': ctx.beginPath(); ctx.ellipse(0, s * .18, s * .66, s * .8, 0, 0, TAU); shadeFill(ctx, s, '#e7a95a', '#a05e22'); inkPath(ctx, w);
        ctx.beginPath(); ctx.moveTo(0, s * .95); ctx.lineTo(0, s * 1.08); inkPath(ctx, w);
        ctx.beginPath(); ctx.ellipse(0, -s * .42, s * .84, s * .42, 0, 0, TAU); shadeFill(ctx, s, '#8b5a30', '#5a3418'); inkPath(ctx, w);
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(43,34,51,.35)'; ctx.lineWidth = w * .45; for (var i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s * .25 - s * .4, -s * .9); ctx.lineTo(i * s * .25 + s * .4, 0); ctx.stroke(); } ctx.restore();
        ctx.beginPath(); ctx.moveTo(0, -s * .82); ctx.quadraticCurveTo(s * .12, -s * 1.15, s * .3, -s * 1.2); inkPath(ctx, w * .9);
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-s * .28, s * .05, s * .12, s * .26, .2, 0, TAU); ctx.fill(); return;
      case 'berry': // a little bunch: three grapes
        [[-.42, .22], [.42, .22], [0, -.3]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0] * s, q[1] * s, s * .58, 0, TAU); shadeFill(ctx, s, shadeCol(col, .35), shadeCol(col, -.4)); inkPath(ctx, w);
          ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(q[0] * s - s * .2, q[1] * s - s * .2, s * .14, 0, TAU); ctx.fill(); });
        ctx.beginPath(); ctx.ellipse(s * .3, -s * .95, s * .42, s * .2, -.5, 0, TAU); ctx.fillStyle = '#6cc44e'; ctx.fill(); inkPath(ctx, w * .8); return;
      case 'feather': glow(ctx, s * .2, 0, s * 1.6, col, .55);
        ctx.beginPath(); ctx.moveTo(-s * 1.1, 0); ctx.bezierCurveTo(-s * .3, -s * .62, s * .6, -s * .4, s * 1.1, 0); ctx.bezierCurveTo(s * .6, s * .4, -s * .3, s * .62, -s * 1.1, 0); ctx.closePath();
        var g = ctx.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, col); g.addColorStop(.6, col2); g.addColorStop(1, '#fff8e0'); ctx.fillStyle = g; ctx.fill(); inkPath(ctx, w * .9);
        ctx.beginPath(); ctx.moveTo(-s * 1.3, 0); ctx.lineTo(s * .9, 0); ctx.strokeStyle = shadeCol(col, -.45); ctx.lineWidth = w * .6; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffd060'; for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(-s * (1.2 + j * .35) + Math.sin(t * 40 + j) * 3, Math.cos(t * 50 + j) * s * .2, s * (.28 - j * .07), 0, TAU); ctx.fill(); } ctx.restore(); return;
      case 'seed': ctx.beginPath(); ctx.ellipse(0, 0, s, s * .62, 0, 0, TAU); shadeFill(ctx, s, shadeCol(col, .3), shadeCol(col, -.35)); inkPath(ctx, w);
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-s * .35, -s * .2, s * .25, s * .12, -.3, 0, TAU); ctx.fill(); return;
      case 'snow': ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); shadeFill(ctx, s, '#ffffff', '#bfe0f6'); inkPath(ctx, w * .7);
        ctx.fillStyle = 'rgba(160,205,240,.6)'; ctx.beginPath(); ctx.arc(s * .25, s * .3, s * .3, 0, TAU); ctx.fill(); return;
      case 'wisp': glow(ctx, 0, 0, s * 2.6, col, .85);
        ctx.beginPath(); ctx.moveTo(s * .9, 0); ctx.bezierCurveTo(s * .9, -s * .9, -s * .5, -s * .9, -s * 1.6, Math.sin(t * 20) * s * .3); ctx.bezierCurveTo(-s * .5, s * .9, s * .9, s * .9, s * .9, 0); ctx.closePath();
        var gw = ctx.createRadialGradient(s * .3, 0, 0, s * .3, 0, s * 1.4); gw.addColorStop(0, '#ffffff'); gw.addColorStop(.5, col2); gw.addColorStop(1, col); ctx.fillStyle = gw; ctx.fill();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(s * .25, -s * .18, s * .1, 0, TAU); ctx.arc(s * .55, -s * .18, s * .1, 0, TAU); ctx.fill(); return;   // a tiny face: it's a dokkaebi fire
    }
    shape(ctx, k, s, col, col2);
  }
  FX.heroShape = heroShape;
  FX.proj = function (from, to, o) {
    o = o || {}; if (o.seed == null) o.seed = Math.random() * 10; var f = typeof from === 'function' ? from() : from, trail = [];
    var e = FX.add({ dur: o.dur || .45, up: function () {
      var u = Math.min(1, e.t / e.dur), tt = typeof to === 'function' ? to() : to, k = o.ease ? o.ease(u) : u;
      var x = lerp(f[0], tt[0], k), y = lerp(f[1], tt[1], k) - Math.sin(u * Math.PI) * (o.arc || 0);
      if (o.wave) y += Math.sin(u * Math.PI * (o.waveN || 3)) * o.wave;
      e.vx = x - (e.x == null ? x : e.x); e.vy = y - (e.y == null ? y : e.y); e.x = x; e.y = y; trail.push([x, y]); if (trail.length > (o.trail || 8)) trail.shift();
      if (o.every && Math.random() < o.every) FX.burst(x, y, { n: 1, k: o.pk || 'spore', c: o.c, v0: 10, v1: 60, l0: .25, l1: .5, s0: 3, s1: 6 });
    }, draw: function (ctx, u) {
      if (e.x == null) return;
      var hk = o.k === 'rock' && o.pk === 'flame' ? 'lava' : o.k, hero = HERO[hk] && !o.plain, S0 = o.s || 14, S = hero ? Math.max(S0 * 1.5, HERO[hk]) : S0;
      if (hero && hk !== 'feather' && hk !== 'wisp' && hk !== 'lava') {
        // solid object: a soft speed smear instead of an additive glow
        ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round';
        for (var i = 1; i < trail.length; i++) { var q0 = trail[i - 1], q1 = trail[i], a = i / trail.length; ctx.globalAlpha = a * .28; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = S * 1.3 * a; ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke(); }
        ctx.globalAlpha = 1;
      } else {
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < trail.length; i++) { var q = trail[i], a = i / trail.length; glow(ctx, q[0], q[1], S * (0.6 + a), o.tc || o.c || '#fff', a * (hk === 'lava' ? .5 : .35)); }
      }
      ctx.globalCompositeOperation = hero ? 'source-over' : (o.add === false ? 'source-over' : 'lighter');
      var dir = Math.atan2(e.vy || 0, e.vx || 1), sc = o.grow ? lerp(1, o.grow, u) : 1;
      ctx.translate(e.x, e.y);
      if (hero) { var sp = Math.min(1, Math.hypot(e.vx || 0, e.vy || 0) / (S * .9)), st = .22 * sp; ctx.rotate(dir); ctx.scale(1 + st, 1 - st * .6); ctx.rotate((o.spin ? e.t * o.spin : 0) - (o.spin ? dir : 0)); heroShape(ctx, hk, S * sc, o.c || '#fff', o.c2 || '#fff', o, e.t); }
      else { ctx.rotate(o.spin ? e.t * o.spin : dir); shape(ctx, o.k || 'orb', S * sc, o.c || '#fff', o.c2); }
    }, end: function () { if (o.onHit) o.onHit(e); } });
    return e;
  };
  FX.beam = function (from, to, o) {
    o = o || {};
    FX.add({ dur: o.dur || .6, draw: function (ctx, u) {
      var a = typeof from === 'function' ? from() : from, b = typeof to === 'function' ? to() : to;
      var grow = Math.min(1, u / (o.inT || .15)), fade = u > .75 ? 1 - (u - .75) / .25 : 1;
      var ex = lerp(a[0], b[0], grow), ey = lerp(a[1], b[1], grow), w = (o.w || 22) * fade * (1 + .15 * Math.sin(u * 60));
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      [[w * 2.4, o.c, .25], [w, o.c, .8], [w * .4, '#fff', 1]].forEach(function (L) {
        ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2] * fade; ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        if (o.wave) { for (var i = 1; i <= 20; i++) { var t = i / 20, px = lerp(a[0], ex, t), py = lerp(a[1], ey, t) + Math.sin(t * 12 + u * 30) * o.wave * (1 - t * .3); ctx.lineTo(px, py); } }
        else ctx.lineTo(ex, ey);
        ctx.stroke();
      });
      glow(ctx, a[0], a[1], w * 2.5, o.c, .7 * fade);
    } });
  };
  FX.bolt = function (a, b, o) {
    o = o || {};
    FX.add({ dur: o.dur || .35, draw: function (ctx, u) {
      var A = typeof a === 'function' ? a() : a, Bp = typeof b === 'function' ? b() : b;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
      var segs = o.n || 10, pts = [A];
      for (var i = 1; i < segs; i++) { var t = i / segs; pts.push([lerp(A[0], Bp[0], t) + rnd(-1, 1) * (o.j || 26), lerp(A[1], Bp[1], t) + rnd(-1, 1) * (o.j || 26)]); }
      pts.push(Bp);
      [[o.w ? o.w * 3 : 14, o.c || '#7fd8ff', .35], [o.w || 5, '#fff', 1]].forEach(function (L) {
        ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2] * (1 - u); ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (var k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke();
      });
    } });
  };
  FX.text = function (x, y, s, o) {
    o = o || {};
    FX.add({ dur: o.dur || .9, draw: function (ctx, u) {
      ctx.translate(x, y - 60 * ease(Math.min(1, u * 1.6))); var sc = u < .12 ? 1.6 - u * 5 : 1; ctx.scale(sc, sc);
      ctx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; ctx.font = '900 ' + (o.size || 40) + 'px "Pretendard","Apple SD Gothic Neo",sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,10,30,.85)'; ctx.strokeText(s, 0, 0); ctx.fillStyle = o.c || '#fff'; ctx.fillText(s, 0, 0);
    } });
  };
  /* generic: custom draw for the given time */
  FX.custom = function (dur, draw, under, up) { return FX.add({ dur: dur, draw: draw, up: up }, under); };
  G.FX = FX;
})(window);
