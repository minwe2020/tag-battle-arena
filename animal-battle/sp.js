/* 40 special moves (필살기): shared cut-in + charge, then each creature's own finisher. */
(function (G) {
  'use strict';
  var FX = G.FX, A = G.ATK, RX = G.RX, U = RX.U, PI = Math.PI, EL = RX.EL;
  var cl = U.cl, win = U.win, sm = U.sm, bell = U.bell, up = U.up, hold = U.hold;
  var W = 1280, H = 720, GR = 625, I = .9;
  var hit = RX.hit, later = RX.later, every = RX.every, ghost = RX.ghost, status = RX.status, lerp = FX.lerp, rnd = FX.rnd;
  function T(c) { return c.foe; }
  function dist(c) { return Math.abs(T(c).x - c.x); }
  function gap(c) { var t = T(c); return Math.abs(t.x - c.x) - (t.width() + c.width()) * .32; }
  function vic(t, dur, pose) { if (t.ko == null) t.play({ dur: dur, idle: .2, pose: pose }); }
  /* run fn once when a custom effect passes u0 */
  function at(u0, fn) { var done = false; return function (u) { if (!done && u >= u0) { done = true; fn(); } }; }
  function fx(dur, draw, under, ticks) { var e = FX.custom(dur, draw || function () {}, under, function () { var u = Math.min(1, e.t / dur); if (ticks) for (var i = 0; i < ticks.length; i++) ticks[i](u); }); return e; }
  function sky(dur, c0, c1, a) { fx(dur, function (ctx, u) { var f = Math.min(1, u / .12, (1 - u) / .15); ctx.save(); ctx.setTransform(1,0,0,1,0,0); var g = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.globalAlpha = (a || .85) * f; ctx.fillStyle = g; ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height); ctx.restore(); }, true); }
  function boom(x, y, col, s, k) { s = s || 1; FX.burst(x, y, { n: 26 * s | 0, k: k || 'spore', c: col, v0: 200, v1: 600 * s, s0: 6, s1: 14 }); FX.ring(x, y, { c: col, r1: 200 * s, w: 18, dur: .45 }); FX.glowAt(x, y, { r: 160 * s, c: col, dur: .4 }); }
  /* screen point -> root offset that puts the creature's middle there */
  function toRoot(c, x, y) { return [(x - c.x) * c.dir, y - c.y + c.height() * .5]; }
  function moveTo(c, x, y, k) { var q = toRoot(c, x, y); c.root.x += q[0] * k; c.root.y += q[1] * k; }

  /* ---------- the shared opening: charge + darken + cut-in banner ---------- */
  function charge(c, k) {
    var col = RX.rgb(EL[c.el]); c.root.sy *= 1 - .08 * sm(k * 2); c.root.sx *= 1 + .05 * sm(k * 2);
    if (k > .35) c.root.x += Math.sin(c.t * 90) * 2.5; c.tint = [col[0], col[1], col[2], .4 * bell(k, .15, 1.1)];
    c.p('head').r -= 8 * sm(k * 2); c.flap(20 * sm(k * 2));
  }
  function opening(c, name, D) {
    var col = EL[c.el];
    fx(I, function (ctx, u) { var f = Math.min(1, u / .12, (1 - u) / .18); ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = .3 * f; ctx.fillStyle = '#06040e'; ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height); ctx.restore(); }, true);
    fx(D * .95, function (ctx, u) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1], 200 + 30 * Math.sin(u * 40), col, .45 * Math.min(1, u / .05, (1 - u) / .1)); }, true, [function () { if (Math.random() < .5) { var p = c.center(), w = c.width(); FX.burst(p[0] + rnd(-w * .4, w * .4), c.y - 10, { n: 1, k: 'spore', c: col, dir: -PI / 2, spread: .2, v0: 120, v1: 260, l0: .5, l1: .9, under: true }); } }]);
    fx(I * .8, function (ctx, u) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < 14; i++) { var a = i / 14 * PI * 2 + u * 3, r = 260 * (1 - ((u * 2 + i / 14) % 1)); FX.glow(ctx, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * .6, 12, col, .9); } });
    FX.flash(col, .3); if (G.SFX) G.SFX.cutin(); if (G.CAM) G.CAM.focus(function () { var p = c.center(), q = c.foe.center(); return [lerp(p[0], q[0], .25), p[1] - 30]; }, 1.16, I, 1, 5);
    var rig = c.rig;
    fx(I + .1, function (ctx, u) {
      ctx.setTransform(FX.bannerK || FX.k || 1, 0, 0, FX.bannerK || FX.k || 1, FX.bannerX || 0, FX.bannerY || 0);
      var sl = sm(u / .22), out = sm((u - .8) / .2), y0 = 230, y1 = 470, sk = 50;
      ctx.globalAlpha = 1 - out;
      ctx.save(); ctx.beginPath(); ctx.moveTo(-60, y0 + sk); ctx.lineTo(W + 60, y0 - sk); ctx.lineTo(W + 60, y1 - sk); ctx.lineTo(-60, y1 + sk); ctx.closePath();
      var g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(10,6,20,.95)'); g.addColorStop(.45, col); g.addColorStop(1, 'rgba(10,6,20,.95)');
      ctx.fillStyle = g; ctx.globalAlpha = (1 - out) * sl; ctx.fill(); ctx.clip();
      ctx.globalAlpha = (1 - out) * .25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; for (var i = 0; i < 18; i++) { var x = ((i * 90 + u * 900) % (W + 200)) - 100; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + 120, y0 - 60); ctx.stroke(); }
      ctx.globalAlpha = 1 - out;
      var s = 1.55, hx = rig.head[0], hy = rig.head[1], k = c.s * s;
      var px = lerp(-250, 330, sl) + u * 50 - (hx - rig.gx) * k * rig.fs, py = 350 - (hy - rig.gy) * k;
      ghost(ctx, c, px, py, { s: s, dir: 1 });
      ctx.restore();
      ctx.globalAlpha = (1 - out) * sl; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-60, y0 + sk); ctx.lineTo(W + 60, y0 - sk); ctx.moveTo(-60, y1 + sk); ctx.lineTo(W + 60, y1 - sk); ctx.stroke();
      var tx = lerp(W + 300, 800, sl) - u * 40;
      ctx.font = '900 26px "Pretendard","Apple SD Gothic Neo",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText('필 살 기', tx, 300);
      ctx.font = '900 76px "Pretendard","Apple SD Gothic Neo",sans-serif'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(12,6,24,.9)'; ctx.strokeText(name, tx, 385); ctx.fillStyle = '#fff'; ctx.fillText(name, tx, 385);
    });
  }
  /* body acting while the special's effect plays (beats are in this special's own 0..1 time) */
  var CAST = {
    a03: { b: [.336, .538, .739], amt: .7 }, a05: { b: [.15, .27, .39, .51, .63, .75], amt: .8, kick: -1 }, a09: { b: [.12], f: .85, amt: .7, sway: 2 },
    a13: { b: [.2], f: .74, amt: 1, lift: .6 }, a16: { b: [.352, .44, .529], f: .75, amt: .8 }, a19: { b: [.182, .353, .455, .557, .659, .761], amt: .7 },
    a21: { b: [.32, .47, .62], f: .82, amt: .6 }, a23: { b: [.2, .638, .695, .752, .809, .866], amt: .7 }, a24: { b: [.1], f: .85, amt: .8, sway: 3 },
    a27: { b: [.398, .487, .576], f: .7, amt: .8 }, a32: { b: [.33, .42, .54, .66], f: .8, amt: .8 }, a36: { b: [.18], f: .8, amt: .9, sway: 3 },
    a37: { b: [.156], f: .78, amt: .5, sway: 4 }, a38: { b: [.232], f: .82, amt: 1.1, lift: .4 }, a40: { b: [.347, .443, .539, .655], f: .693, amt: .8 }
  };
  function sp(id, name, desc, dur, pose, ev) {
    var D = I + dur;
    A[id].sp = { name: name, desc: desc, dur: D, idle: .3, special: true, face: 'attack',
      pose: function (c, u, S) { var t = S.t; if (t < I) charge(c, t / I); else { var q = cl((t - I) / dur); pose(c, q, S); if (CAST[id] && G.ATK && G.ATK.U.cast) G.ATK.U.cast(c, q, CAST[id]); } },
      ev: [[0, function (c) { opening(c, name, D); }]].concat(ev.map(function (e) { return [(I + e[0] * dur) / D, e[1]]; })) };
  }

  /* Venus flytrap: stalk + leaf blades, two glossy lobes hinged at the bottom with red insides and lashes on the rims */
  function flytrap(ctx, a, rx, ry, u) {
    // stalk and the flat leaf blades on the ground
    ctx.save(); ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) { ctx.save(); ctx.scale(s, 1); ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(rx * .6, -30, rx * 1.3, -10, rx * 1.6, 18); ctx.bezierCurveTo(rx * 1.1, 26, rx * .5, 26, 0, 14); ctx.closePath();
      var g0 = ctx.createLinearGradient(0, 0, rx * 1.6, 0); g0.addColorStop(0, '#3f8f34'); g0.addColorStop(1, '#7ccf52'); ctx.fillStyle = g0; ctx.fill(); ctx.strokeStyle = '#255a1c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(200,255,160,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, 10); ctx.quadraticCurveTo(rx * .8, 0, rx * 1.4, 14); ctx.stroke(); ctx.restore(); });
    var sg = ctx.createLinearGradient(-16, 0, 16, 0); sg.addColorStop(0, '#2d6a22'); sg.addColorStop(.5, '#5cae40'); sg.addColorStop(1, '#2d6a22');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(-14, 30); ctx.quadraticCurveTo(-20, -ry * .1, -9, -ry * .16); ctx.lineTo(9, -ry * .16); ctx.quadraticCurveTo(20, -ry * .1, 14, 30); ctx.fill();
    ctx.restore();
    ctx.translate(0, -ry * .14);
    var open = Math.min(1, a / .9);
    [-1, 1].forEach(function (s) {
      ctx.save(); ctx.rotate(s * a); ctx.scale(s, 1);
      // lobe outline: hinge at (0,0), rim along x≈0 up to the tip, plump back bulging outward
      function lobe(k) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(rx * 1.25 * k, -ry * .12, rx * 1.3 * k, -ry * 1.9 * k, 0, -ry * 2 * k); ctx.bezierCurveTo(rx * .16 * k, -ry * 1.4 * k, rx * .16 * k, -ry * .5 * k, 0, 0); ctx.closePath(); }
      // red inside (visible when open)
      if (open > .05) { ctx.save(); ctx.translate(rx * .08, -ry * .1); ctx.scale(.86, .9); lobe(1); ctx.restore(); var gi = ctx.createRadialGradient(rx * .35, -ry, 4, rx * .35, -ry, ry * 1.1); gi.addColorStop(0, '#ff9aa8'); gi.addColorStop(.6, '#e8475e'); gi.addColorStop(1, '#a8203a'); ctx.fillStyle = gi; ctx.globalAlpha *= 1; ctx.fill();
        ctx.fillStyle = 'rgba(255,220,225,.55)'; for (var k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc(rx * (.22 + .3 * ((k * 37) % 10) / 10), -ry * (.4 + 1.2 * ((k * 53) % 10) / 10), 3, 0, 7); ctx.fill(); }
        ctx.strokeStyle = 'rgba(90,10,30,.6)'; ctx.lineWidth = 2; [[.3, .8], [.45, 1.2], [.3, 1.5]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(rx * q[0], -ry * q[1]); ctx.lineTo(rx * q[0] + 8, -ry * q[1] - 12); ctx.stroke(); }); }
      // green back of the lobe, drawn over the inside as it closes
      ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - 1.3 * open); lobe(1); var go = ctx.createRadialGradient(rx * .6, -ry * 1.1, 6, rx * .5, -ry, ry * 1.2); go.addColorStop(0, '#a6e86e'); go.addColorStop(.7, '#4f9e36'); go.addColorStop(1, '#2f6e24'); ctx.fillStyle = go; ctx.fill(); ctx.restore();
      lobe(1); ctx.lineWidth = 12; ctx.strokeStyle = '#4f9e36'; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#21521a'; ctx.stroke();
      // red rim band + lashes (cilia) along the rim, pointing across the gap
      ctx.strokeStyle = '#c8344c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -4); ctx.bezierCurveTo(rx * .16, -ry * .5, rx * .16, -ry * 1.4, 0, -ry * 2); ctx.stroke();
      for (var i = 1; i < 14; i++) { var t = i / 14, y = -ry * 2 * t, x = rx * .12 * Math.sin(t * PI), L = (18 + 22 * Math.sin(t * PI)), wv = Math.sin(u * 30 + i) * 3;
        ctx.strokeStyle = '#2f7a22'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - L * .5, y - 6 + wv, x - L, y - 14 + wv); ctx.stroke();
        ctx.strokeStyle = '#d8f27a'; ctx.lineWidth = 3; ctx.stroke(); }
      // gloss
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(rx * .72, -ry * 1.25, rx * .14, ry * .32, -.25, 0, 7); ctx.fill();
      ctx.restore();
    });
  }

  /* a proper snowman: lumpy shaded snowballs, coal face, carrot, knit beanie with pom-pom, striped scarf, twig arms */
  function snowman(ctx, fx0, fy, size, B, u, look) {
    var R = [size * .42, size * .32, size * .25], Y = [fy - R[0] * .92], i;
    Y.push(Y[0] - R[0] * .82 - R[1] * .8); Y.push(Y[1] - R[1] * .78 - R[2] * .82);
    function ball(k, x, y, r) { var p = up(u, .27 + k * .07, .3 + k * .07) * B[k]; if (p <= 0) return 0; var sq = 1 + .18 * bell(u, .27 + k * .07, .33 + k * .07);
      ctx.save(); ctx.translate(x, y + r * (1 - p)); ctx.scale(p * sq, p / sq);
      ctx.beginPath(); for (var a = 0; a <= 24; a++) { var an = a / 24 * PI * 2, rr = r * (1 + .035 * Math.sin(an * 5 + k * 2) + .02 * Math.sin(an * 9)); ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } ctx.closePath();
      var g = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r * 1.05); g.addColorStop(0, '#ffffff'); g.addColorStop(.65, '#eef7ff'); g.addColorStop(1, '#b8d6ee'); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#8fb4d4'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.fillStyle = 'rgba(140,180,215,.35)'; ctx.beginPath(); ctx.ellipse(r * .25, r * .45, r * .6, r * .28, -.2, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(-r * .38, -r * .45, r * .16, r * .09, -.6, 0, 7); ctx.fill();
      ctx.restore(); return p; }
    ball(0, fx0, Y[0], R[0]);
    var p1 = ball(1, fx0, Y[1], R[1]);
    if (p1 > .95) { // twig arms + coal buttons + scarf tail
      [-1, 1].forEach(function (s) { ctx.save(); ctx.translate(fx0 + s * R[1] * .85, Y[1] - R[1] * .1); ctx.rotate(s * (-.5 + .12 * Math.sin(u * 18))); ctx.strokeStyle = '#6b4a2a'; ctx.lineCap = 'round'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * R[1] * .9, 0); ctx.moveTo(s * R[1] * .55, 0); ctx.lineTo(s * R[1] * .8, -R[1] * .25); ctx.moveTo(s * R[1] * .7, 0); ctx.lineTo(s * R[1] * .95, R[1] * .12); ctx.stroke(); ctx.restore(); });
      ctx.fillStyle = '#2a2a33'; for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(fx0, Y[1] - R[1] * .35 + i * R[1] * .33, R[1] * .085, 0, 7); ctx.fill(); }
    }
    var p2 = ball(2, fx0, Y[2], R[2]);
    if (p2 > .95) {
      var x = fx0, y = Y[2], r = R[2];
      // scarf
      ctx.fillStyle = '#e0485a'; ctx.beginPath(); ctx.ellipse(x, y + r * .82, r * .95, r * .2, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(x - look * r * .45, y + r * .9); ctx.rotate(look * (.15 + .1 * Math.sin(u * 20))); ctx.fillRect(-r * .14, 0, r * .28, r * .85);
      ctx.fillStyle = '#fff'; ctx.fillRect(-r * .14, r * .25, r * .28, r * .1); ctx.fillRect(-r * .14, r * .55, r * .28, r * .1); ctx.restore();
      ctx.fillStyle = '#fff'; for (i = -2; i <= 2; i++) ctx.fillRect(x + i * r * .35 - r * .06, y + r * .72, r * .12, r * .2);
      // face
      var ex = look * r * .15; ctx.fillStyle = '#23232c';
      [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(x + ex + s * r * .3, y - r * .12, r * .1, r * .13, 0, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#fff'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(x + ex + s * r * .3 - r * .03, y - r * .17, r * .035, 0, 7); ctx.fill(); });
      ctx.fillStyle = 'rgba(255,140,160,.45)'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(x + ex + s * r * .5, y + r * .12, r * .13, r * .08, 0, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#23232c'; for (i = 0; i < 5; i++) { var an = PI * (.2 + .6 * i / 4); ctx.beginPath(); ctx.arc(x + ex + Math.cos(an) * r * .32, y + r * .05 + Math.sin(an) * r * .25, r * .04, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(x + ex, y - r * .04); ctx.lineTo(x + ex + look * r * .75, y + r * .06); ctx.lineTo(x + ex, y + r * .16); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#c85a10'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + ex + look * r * .25, y + r * .01); ctx.lineTo(x + ex + look * r * .25, y + r * .12); ctx.moveTo(x + ex + look * r * .45, y + r * .04); ctx.lineTo(x + ex + look * r * .45, y + r * .09); ctx.stroke();
      // knit beanie + pom-pom
      ctx.fillStyle = '#7fc8f0'; ctx.beginPath(); ctx.moveTo(x - r * .88, y - r * .45); ctx.quadraticCurveTo(x - r * .8, y - r * 1.25, x, y - r * 1.3); ctx.quadraticCurveTo(x + r * .8, y - r * 1.25, x + r * .88, y - r * .45); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,110,170,.45)'; ctx.lineWidth = 2; for (i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * r * .22, y - r * .5); ctx.lineTo(x + i * r * .18, y - r * 1.15); ctx.stroke(); }
      ctx.fillStyle = '#4aa0d8'; ctx.fillRect(x - r * .92, y - r * .58, r * 1.84, r * .2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y - r * 1.36, r * .2, 0, 7); ctx.fill(); ctx.strokeStyle = '#cfe6f6'; ctx.stroke();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (i = 0; i < 6; i++) { var a2 = u * 6 + i; FX.glow(ctx, fx0 + Math.cos(a2) * size * .5, Y[1] + Math.sin(a2 * 1.3) * size * .5, 10, '#ffffff', .6); } ctx.restore();
  }

  /* a cute moss mushroom: curved cream stem with a skirt, glossy dome cap with spots and gills, a sprout on top, sleepy face */
  function mushroom(ctx, x, y, g, k, a) {
    var caps = [['#8fe06a', '#3f9a3a'], ['#6fd6b0', '#2e8a72'], ['#b6e36a', '#5c9a2a']], cc = caps[k % 3], sw = Math.sin(a * 8 + k) * .06 * (1 - Math.min(1, a));
    ctx.save(); ctx.translate(x, y); ctx.scale(g, g); ctx.rotate(sw + (k % 2 ? .06 : -.06));
    // stem
    var sg = ctx.createLinearGradient(-14, 0, 14, 0); sg.addColorStop(0, '#e8dcc0'); sg.addColorStop(.5, '#fffaf0'); sg.addColorStop(1, '#d8c8a8');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(-19, -22, -10, -44); ctx.lineTo(10, -44); ctx.quadraticCurveTo(19, -22, 15, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#a89470'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.ellipse(0, -30, 15, 5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4a3a'; ctx.beginPath(); ctx.arc(-5, -16, 1.8, 0, 7); ctx.arc(5, -16, 1.8, 0, 7); ctx.fill(); ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -13, 2.5, .2, PI - .2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,150,.5)'; ctx.beginPath(); ctx.ellipse(-9, -12, 3, 2, 0, 0, 7); ctx.ellipse(9, -12, 3, 2, 0, 0, 7); ctx.fill();
    // gills
    ctx.fillStyle = '#d6c4a0'; ctx.beginPath(); ctx.ellipse(0, -44, 34, 7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(120,100,70,.5)'; ctx.lineWidth = 1; for (var i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(i * 6, -40); ctx.stroke(); }
    // cap
    var cg = ctx.createRadialGradient(-10, -70, 4, 0, -56, 40); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.15, cc[0]); cg.addColorStop(1, cc[1]);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-38, -44); ctx.bezierCurveTo(-40, -76, -16, -88, 0, -88); ctx.bezierCurveTo(16, -88, 40, -76, 38, -44); ctx.quadraticCurveTo(0, -38, -38, -44); ctx.fill(); ctx.strokeStyle = '#2a5a24'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,235,.92)'; [[-20, -60, 6], [2, -74, 5], [20, -58, 7], [-6, -54, 3.5], [28, -70, 3], [-28, -70, 3.5]].forEach(function (d) { ctx.beginPath(); ctx.ellipse(d[0], d[1], d[2], d[2] * .8, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-14, -76, 10, 4, -.5, 0, 7); ctx.fill();
    // sprout
    ctx.strokeStyle = '#3f8a2e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -98); ctx.stroke(); ctx.fillStyle = '#7fd45a';
    [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.ellipse(s * 6, -100, 6, 3, s * .5, 0, 7); ctx.fill(); });
    ctx.restore();
  }

  /* =================== 풀 =================== */
  // 01 새싹코 — 혀를 땅에 꽂으면 적 발밑에서 거대한 파리지옥이 솟아 덥석
  sp('a01', '식충꽃 덥석', '긴 코를 땅에 쿡 꽂으면 적 발밑에서 거대한 파리지옥이 솟아 덥석 문다', 2.3, function (c, u) {
    c.p('head').r += 24 * hold(u, 0, .1, .3, .4); c.root.r += 14 * hold(u, 0, .1, .3, .4); c.root.x += 20 * hold(u, 0, .1, .3, .4); c.root.y += 8 * Math.sin(u * 50) * hold(u, .12, .15, .3, .35);
  }, [[.04, function (c) {
    var t = T(c), gx = c.at('head', 40, 430)[0];
    FX.shake(8); FX.ring(gx, GR, { c: '#b8f08a', sq: .3, r1: 120, w: 8 });
    FX.burst(gx, GR, { n: 12, k: 'rock', c: '#6a5a3a', add: false, dir: -PI / 2, spread: .8, g: 900 });
    every(.35, 8, function (i) { FX.burst(lerp(gx, t.x, i / 7), GR, { n: 3, k: 'leaf', c: '#6fbf4a', dir: -PI / 2, spread: .6, g: 700, v0: 120, v1: 260 }); FX.shake(3); });
  }], [.17, function (c) {
    var t = T(c);
    fx(1.85, function (ctx, u) {
      var hx = t.x, hy = GR + 6, rx = t.width() * .46, ry = t.height() * .52, rise = up(u, 0, .14), sink = up(u, .88, 1);
      var a = 1.35 * up(u, .06, .2) * (1 - up(u, .27, .31)) + .06 + .1 * Math.abs(Math.sin(u * 40)) * hold(u, .32, .36, .7, .74) + 1.5 * up(u, .74, .8);
      ctx.translate(hx, hy + ry * 2.1 * (1 - rise) + ry * 2 * sink); ctx.globalAlpha = 1 - sink;
      flytrap(ctx, a, rx, ry, u);
    }, false, [at(.3, function () { hit(c, { re: 'none', dmg: 70, k: 'leaf', st: 'root', stDur: 1.1, shake: 14 }); }), at(.52, function () { hit(c, { re: 'none', dmg: 75, k: 'leaf', shake: 12 }); }),
      at(.77, function () { hit(c, { re: 'launch', dmg: 95, crit: true, k: 'leaf', flash: '#d8ffb0' }); })]);
  }]]);

  // Shield follows 파도밤's original fan-shaped blue shell, golden rim and pearl bow.
  function waterCopy(c) {
    var ci = c.rig.cutImg, im = ci && ci.part; if (!im || !c.drawPart) return null; if (ci.water) return ci.water;
    var cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; var x = cv.getContext('2d');
    x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop';
    var g = x.createLinearGradient(0, 0, 0, im.height); g.addColorStop(0, 'rgba(190,240,255,.62)'); g.addColorStop(1, 'rgba(40,150,230,.62)'); x.fillStyle = g; x.fillRect(0, 0, im.width, im.height);
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = .88; x.drawImage(im, 0, 0);
    return (ci.water = cv);
  }
  function waveShell(ctx) {
    ctx.save(); ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,26);
    ctx.bezierCurveTo(-14,26,-34,20,-38,7);ctx.bezierCurveTo(-42,-4,-37,-12,-31,-15);
    ctx.bezierCurveTo(-33,-27,-25,-34,-17,-34);ctx.bezierCurveTo(-10,-45,0,-42,4,-37);
    ctx.bezierCurveTo(12,-43,23,-38,25,-28);ctx.bezierCurveTo(36,-27,40,-18,37,-9);
    ctx.bezierCurveTo(46,-1,42,13,32,19);ctx.bezierCurveTo(23,25,10,27,0,26);ctx.closePath();
    var edge=ctx.createLinearGradient(0,-44,0,28);edge.addColorStop(0,'#fff0bc');edge.addColorStop(.5,'#ffd387');edge.addColorStop(1,'#b97741');ctx.fillStyle=edge;ctx.fill();ctx.strokeStyle='#69463b';ctx.lineWidth=3.5;ctx.stroke();
    ctx.save();ctx.translate(0,0);ctx.scale(.86,.86);ctx.beginPath();ctx.moveTo(0,23);ctx.bezierCurveTo(-16,25,-35,14,-34,2);ctx.bezierCurveTo(-39,-8,-31,-16,-26,-16);ctx.bezierCurveTo(-26,-28,-19,-33,-12,-32);ctx.bezierCurveTo(-6,-40,2,-38,6,-34);ctx.bezierCurveTo(15,-40,24,-34,24,-24);ctx.bezierCurveTo(34,-23,36,-13,33,-8);ctx.bezierCurveTo(41,2,35,12,27,17);ctx.quadraticCurveTo(13,23,0,23);ctx.closePath();
    var blue=ctx.createLinearGradient(0,-38,0,25);blue.addColorStop(0,'#7baee7');blue.addColorStop(.5,'#c4e3f6');blue.addColorStop(1,'#fff6e8');ctx.fillStyle=blue;ctx.fill();ctx.strokeStyle='#739bd0';ctx.lineWidth=1.7;ctx.stroke();
    [[-29,-6],[-20,-27],[-5,-35],[13,-31],[27,-19],[32,2]].forEach(function(q){ctx.beginPath();ctx.moveTo(0,22);ctx.quadraticCurveTo(q[0]*.5,-3,q[0],q[1]);ctx.stroke();});
    ctx.globalAlpha=.55;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(-13,-13,7,14,-.5,0,PI*2);ctx.fill();ctx.restore();
    // Blue ribbons remain readable while the shell spins.
    ctx.fillStyle='#268bd1';ctx.strokeStyle='#205a94';ctx.lineWidth=2.5;
    [-1,1].forEach(function(d){ctx.save();ctx.scale(d,1);ctx.beginPath();ctx.moveTo(4,22);ctx.bezierCurveTo(15,13,28,17,29,24);ctx.quadraticCurveTo(25,31,8,29);ctx.lineTo(21,40);ctx.lineTo(9,37);ctx.lineTo(4,33);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();});
    ctx.beginPath();ctx.arc(0,24,9,0,PI*2);ctx.fillStyle='#ffd77d';ctx.fill();ctx.strokeStyle='#9e622e';ctx.stroke();
    var gem=ctx.createRadialGradient(-2,21,1,0,24,7);gem.addColorStop(0,'#f4ffff');gem.addColorStop(.4,'#71dfff');gem.addColorStop(1,'#168dca');ctx.beginPath();ctx.arc(0,24,6,0,PI*2);ctx.fillStyle=gem;ctx.fill();ctx.restore();
  }

  // Organic tree rather than a triangular pole: bark, roots, branches and layered leaves.
  function ancientTree(ctx,L,g) {
    if(L<2||g<.02)return;
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    var trunk=ctx.createLinearGradient(-34,0,34,0);trunk.addColorStop(0,'#3f291f');trunk.addColorStop(.22,'#714a2c');trunk.addColorStop(.5,'#a57545');trunk.addColorStop(.78,'#78502d');trunk.addColorStop(1,'#493022');
    ctx.beginPath();ctx.moveTo(-35,3);ctx.bezierCurveTo(-21,-L*.2,-30,-L*.48,-19,-L*.72);ctx.lineTo(-13,-L);ctx.lineTo(15,-L);ctx.bezierCurveTo(24,-L*.7,20,-L*.3,35,3);ctx.closePath();ctx.fillStyle=trunk;ctx.fill();ctx.strokeStyle='#442c20';ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle='#654027';ctx.lineWidth=3;for(var i=0;i<7;i++){var x=-20+i*7;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x+6,-L*.24,x-5,-L*.48,x*.6,-L*.82);ctx.stroke();}
    ctx.strokeStyle='rgba(255,211,149,.35)';ctx.lineWidth=1.5;for(i=0;i<5;i++){ctx.beginPath();ctx.moveTo(-18+i*9,-L*.1);ctx.quadraticCurveTo(-12+i*8,-L*.37,-15+i*7,-L*.6);ctx.stroke();}
    ctx.strokeStyle='#694529';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(-3,-L*.60);ctx.quadraticCurveTo(-42*g,-L*.72,-88*g,-L*.79);ctx.moveTo(4,-L*.68);ctx.quadraticCurveTo(45*g,-L*.76,86*g,-L*.88);ctx.stroke();
    ctx.strokeStyle='#9a6d3d';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-5,-L*.6);ctx.quadraticCurveTo(-38*g,-L*.73,-80*g,-L*.79);ctx.moveTo(5,-L*.68);ctx.quadraticCurveTo(38*g,-L*.77,80*g,-L*.88);ctx.stroke();
    var groups=[[-84,-.80,.68],[-50,-.92,.75],[0,-1,.95],[52,-.94,.8],[88,-.84,.7],[-24,-1.07,.68],[38,-1.08,.66]];
    groups.forEach(function(q,j){var x=q[0]*g,y=L*q[1],r=60*q[2]*g;if(r<=0)return;var leaf=ctx.createRadialGradient(x-r*.28,y-r*.38,Math.max(.1,r*.05),x,y,r);leaf.addColorStop(0,['#9edc65','#8bd153','#aedf70'][j%3]);leaf.addColorStop(.55,['#5ba942','#4f9b3b','#67b049'][j%3]);leaf.addColorStop(1,'#2d6b35');ctx.fillStyle=leaf;ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();ctx.strokeStyle='rgba(35,85,38,.6)';ctx.lineWidth=2;ctx.stroke();
      for(var n=0;n<5;n++){var a=n*PI*2/5+j,xx=x+Math.cos(a)*r*.62,yy=y+Math.sin(a)*r*.6;ctx.beginPath();ctx.ellipse(xx,yy,r*.22,r*.11,a,0,PI*2);ctx.fillStyle=n%2?'#7bc75a':'#a5dc79';ctx.globalAlpha=.65;ctx.fill();ctx.globalAlpha=1;}});
    // Small curling roots at the pivot make the trunk feel planted.
    ctx.strokeStyle='#67432b';ctx.lineWidth=7;[-1,1].forEach(function(d){ctx.beginPath();ctx.moveTo(d*14,0);ctx.quadraticCurveTo(d*38,4,d*55,10);ctx.stroke();});ctx.restore();
  }

  // 02 이끼뿔 — 땅을 구르면 등 뒤에서 거목이 자라 망치처럼 내리찍는다
  sp('a02', '거목 망치', '땅을 구르면 등 뒤에서 거목이 솟아 망치처럼 적을 내리찍는다', 2.4, function (c, u) {
    var r = hold(u, 0, .08, .1, .14); c.root.r -= 16 * r; c.root.y -= 34 * r; c.legs(function (q, i, n) { if (i >= n / 2) q.r -= 30 * r; });
    c.root.sy *= 1 - .12 * bell(u, .12, .22); c.p('head').r += 14 * hold(u, .45, .6, .8, .95);
  }, [[.12, function (c) {
    var f = c.feet(), t = T(c); FX.shake(14); FX.burst(f[0], f[1], { n: 16, k: 'rock', c: '#7a5a3a', add: false, dir: -PI / 2, spread: 1.1, g: 900 });
    var bx = c.x - 80 * c.dir, aim = t.center(), dx = aim[0] - bx, dy = GR - aim[1], L = Math.hypot(dx, dy), fa = Math.atan2(dx, dy);
    fx(2.05, function (ctx, u) {
      var g = up(u, 0, .32), sw = win(u, .52, .63), ang = fa * sw * sw, fade = 1 - up(u, .85, 1);
      ctx.globalAlpha = fade; ctx.translate(bx, GR + 4); ctx.rotate(ang); var Lg = L * g;
      ancientTree(ctx,Lg,g);
    }, true, [at(.63, function () { var q = t.center(); FX.burst(q[0], q[1], { n: 30, k: 'leaf', c: '#7fd45a', v0: 200, v1: 600 }); FX.flash('#e8ffd0', .35); hit(c, { re: 'crush', dmg: 210, crit: true, k: 'leaf', shake: 26 }); })]);
  }]]);

  // 03 꽃집이 — 적을 거대한 꽃봉오리에 가뒀다가 만개시켜 터뜨린다
  sp('a03', '꽃봉오리 감옥', '적 발밑에서 거대한 꽃잎이 솟아 봉오리로 가둔 뒤 활짝 피며 터진다', 2.4, function (c, u) {
    var x = c.p('x_flower'), k = hold(u, 0, .15, .7, .8); x.sx *= 1 + .25 * k; x.sy *= 1 + .25 * k; x.r += 8 * Math.sin(u * 20) * k;
    c.root.sy *= 1 - .03 * k; c.p('head').r -= 10 * bell(u, .7, .9);
  }, [[.1, function (c) {
    var t = T(c), N = 7;
    fx(2.1, function (ctx, u) {
      var px = t.x, py = GR + 8, L = t.height() * .78, wd = t.width() * .32, rise = up(u, 0, .12), close = up(u, .14, .26), bloom = up(u, .72, .82), fade = 1 - up(u, .82, 1);
      ctx.globalAlpha = fade;
      for (var i = 0; i < N; i++) {
        var o = (i - (N - 1) / 2) / ((N - 1) / 2), a = o * (lerp(1.35, .28, close) + 1.1 * bloom), s = rise * (1 + .5 * bloom) * (1 + .04 * Math.sin(u * 30 + i) * close * (1 - bloom));
        ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.scale(s, s);
        var g = ctx.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, '#d0407a'); g.addColorStop(1, '#ffc0e0');
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-wd, -L * .3, -wd * .9, -L * .9, 0, -L); ctx.bezierCurveTo(wd * .9, -L * .9, wd, -L * .3, 0, 0); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(120,20,60,.5)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }
      if (close > .9 && bloom < .1) { ctx.globalCompositeOperation = 'lighter'; for (var k = 0; k < 6; k++) FX.glow(ctx, px + Math.sin(u * 13 + k * 2) * 70, py - L * (.3 + .5 * ((u * 2 + k / 6) % 1)), 14, '#fff6a8', .7); }
      ctx.fillStyle = '#4a9e3a'; ctx.globalCompositeOperation = 'source-over'; ctx.fillRect(px - 10, py - 10, 20, 40);
    }, false, [at(.27, function () { hit(c, { re: 'none', dmg: 45, k: 'petal', c: '#ff9ccc', st: 'sleep', stDur: 1.2 }); }), at(.5, function () { hit(c, { re: 'none', dmg: 45, k: 'petal', c: '#ff9ccc' }); }),
      at(.73, function () { var q = t.center(); FX.burst(q[0], q[1], { n: 50, k: 'petal', c: '#ff9ccc', v0: 250, v1: 700, l0: .6, l1: 1.2 }); FX.flash('#ffe0f0', .4); hit(c, { re: 'launch', dmg: 140, crit: true, k: 'petal', c: '#ff9ccc' }); })]);
  }]]);

  // 04 도토담 — 잎을 우산 삼아 높이 뛰어올라 거대해진 잎으로 내리찍는다
  sp('a04', '거대잎 내려찍기', '잎을 우산 삼아 높이 뛰어오른 뒤, 거대해진 잎으로 적을 덮어 누른다', 2.2, function (c, u) {
    var j = hold(u, .05, .3, .62, .8); c.root.y -= Math.min(380, c.height() * .95) * j; c.root.x += gap(c) * .45 * j; c.root.sy *= 1 - .12 * bell(u, 0, .08) - .12 * bell(u, .8, .9); // jump peak follows body size so it stays under the HUD
    c.p('x_arm').r -= 60 * hold(u, .05, .2, .3, .45); c.p('x_arm').r += 40 * bell(u, .35, .55); if (u > .34) c.hide.x_leaf = up(u, .83, .89); // the leaf grows back after the slam
  }, [[.34, function (c) {
    var t = T(c), rig = c.rig, bb = [8, 86, 330, 572], w = bb[2] - bb[0], h = bb[3] - bb[1], p0 = c.partPose && c.partPose();
    fx(1.2, function (ctx, u) {
      var tc = t.center(), tp = t.top(), s0 = p0 ? [p0.x, p0.y] : c.bp('x_leaf'), sc = lerp(1, 3.2, up(u, 0, .3)), y = lerp(s0[1], tp[1] - 260, up(u, 0, .3));
      var x = lerp(s0[0], tc[0], up(u, 0, .3)), drop = up(u, .35, .45); y = lerp(y, tc[1] - 40, drop * drop); var sq = 1 - .3 * bell(u, .45, .55);
      var rot = (p0 ? p0.r : 0) * (1 - up(u, 0, .3)) + c.dir * (PI / 2) * up(u, 0, .3);
      ctx.globalAlpha = 1 - up(u, .82, 1); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sq, 1 / sq);
      if (!c.drawPart || !c.drawPart(ctx, 0, 0, 0, sc)) { ctx.scale(c.s * sc * rig.fs * c.dir, c.s * sc); ctx.drawImage(rig.img, bb[0], bb[1], w, h, -w / 2, -h / 2, w, h); }
    }, false, [at(.45, function () { FX.burst(t.x, GR, { n: 30, k: 'leaf', c: '#7fd45a', dir: -PI / 2, spread: 1.5, v0: 200, v1: 500 }); hit(c, { re: 'crush', dmg: 200, crit: true, k: 'leaf', shake: 24 }); })]);
  }], [.82, function (c) { var q = c.partPose && c.partPose(); if (q) FX.burst(q.x, q.y, { n: 12, k: 'leaf', c: '#86e05a', v0: 60, v1: 180 }); }]]);

  // 05 이끼게 — 껍데기 박격포 일제사격, 떨어진 자리에서 버섯이 자라 한꺼번에 포자 폭발
  sp('a05', '포자 박격포', '껍데기에서 포자탄을 연달아 쏘아 올리고, 자라난 버섯들이 한꺼번에 터진다', 2.6, function (c, u) {
    c.root.sy *= 1 - .1 * hold(u, 0, .05, .6, .7); var sh = Math.max(0, Math.sin(u * PI * 12)) * hold(u, .05, .1, .55, .6); c.p('x_shell').r -= 10 * sh; c.root.x -= 6 * sh;
    c.p('x_clawA').r -= 20 * bell(u, .7, .85); c.p('x_clawB').r += 20 * bell(u, .7, .85);
  }, [[.06, function (c) {
    var t = T(c), mush = [];
    fx(2.4, function (ctx) { mush.forEach(function (m, k) { var a = m.t, g = (up(a, 0, .25) + .25 * bell(a, .2, .45)) * (1.5 + (k % 3) * .25); mushroom(ctx, m.x, GR + 4, g, k, a); }); }, false, [function () { mush.forEach(function (m) { m.t += 1 / 60 / .6; }); }]);
    every(.9, 6, function (i) {
      var p = c.bp('x_shell'), x = t.x + (i - 2.5) * 78; FX.burst(p[0], p[1] - 40, { n: 8, k: 'cloud', c: 'rgba(160,220,130,.7)', add: false, dir: -PI / 2, spread: .5, v0: 60, v1: 160 });
      FX.proj([p[0], p[1] - 40], [x, GR - 10], { dur: .55, k: 'spore', s: 18, c: '#8fe06a', arc: 380, every: .7, onHit: function () { mush.push({ x: x, t: 0 }); FX.burst(x, GR - 10, { n: 10, k: 'spore', c: '#9fe06a' }); hit(c, { dmg: 22, kb: .3, k: 'spore', c: '#9fe06a', shake: 5 }); } });
    });
    later(function () { mush.forEach(function (m) { FX.burst(m.x, GR - 90, { n: 22, k: 'cloud', c: 'rgba(170,240,120,.85)', add: false, dir: -PI / 2, spread: 1.4, v0: 140, v1: 420, s0: 18, s1: 34, l0: .9, l1: 1.4 }); FX.ring(m.x, GR - 60, { c: '#b8f08a', r1: 140, w: 10 }); }); mush.length = 0; FX.flash('#d8ffb0', .3); hit(c, { re: 'heavy', dmg: 90, crit: true, k: 'spore', st: 'dizzy', stDur: 1.4 }); }, 1900);
  }]]);

  /* =================== 물 =================== */
  // 06 물방울이 — 거품 감옥에 가둬 띄우고, 물방울로 저글링 후 내리꽂는다
  sp('a06', '거품 감옥 저글링', '거대한 거품에 적을 가둬 띄워 올리고, 물방울로 저글링한 뒤 내리꽂는다', 2.6, function (c, u) {
    c.p('head').r -= 24 * bell(u, 0, .15) + 20 * bell(u, .3, .42) + 20 * bell(u, .48, .6); c.root.y -= 40 * bell(u, .3, .42) + 40 * bell(u, .48, .6);
    c.curl(40 * bell(u, .62, .78)); c.root.r += 20 * bell(u, .62, .8);
  }, [[.04, function (c) {
    var t = T(c), B = { y: 0, on: 0 };
    FX.proj(c.mouth(), function () { return t.center(); }, { dur: .3, k: 'bubble', s: 30, c: '#4cc8ff', onHit: function () {
      B.on = 1; vic(t, 1.9, function (tc, u) { tc.root.y -= B.y; tc.root.r += 10 * Math.sin(u * 9) * (B.y > 5 ? 1 : 0); tc.root.spin += 40 * Math.sin(u * 6); });
      fx(1.9, function (ctx, u) { if (!B.on) return; var p = t.center(), r = Math.max(t.width(), t.height()) * .62; ctx.globalAlpha = .9; ctx.translate(p[0], p[1]); ctx.scale(1 + .05 * Math.sin(u * 30), 1 - .05 * Math.sin(u * 30));
        var g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.8, 'rgba(120,210,255,.18)'); g.addColorStop(1, 'rgba(160,230,255,.7)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(230,250,255,.9)'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-r * .4, -r * .45, r * .18, r * .09, -.6, 0, 7); ctx.fill();
      }, false, [function (u) { B.y = 260 * up(u, 0, .3) + 70 * bell(u, .3, .42) + 70 * bell(u, .47, .59) - 260 * up(u, .7, .76); }, at(.7, function () { B.on = 0; var p = t.center(); FX.burst(p[0], p[1], { n: 30, k: 'drop', c: '#9fe4ff', v0: 200, v1: 500 }); })]);
    } });
  }], [.31, function (c) { var t = T(c); FX.proj(c.mouth(), function () { var q = t.center(); return [q[0], q[1] + 120]; }, { dur: .25, k: 'drop', s: 16, c: '#4cc8ff', arc: 120, onHit: function () { hit(c, { re: 'none', dmg: 40, k: 'drop' }); } }); }],
    [.5, function (c) { var t = T(c); FX.proj(c.mouth(), function () { var q = t.center(); return [q[0], q[1] + 120]; }, { dur: .25, k: 'drop', s: 16, c: '#4cc8ff', arc: 120, onHit: function () { hit(c, { re: 'none', dmg: 40, k: 'drop' }); } }); }],
    [.68, function (c) { var t = T(c); FX.proj(function () { var q = t.top(); return [q[0] + 40, -80]; }, function () { return t.center(); }, { dur: .18, k: 'drop', s: 46, c: '#4cc8ff', trail: 16, onHit: function () { hit(c, { re: 'crush', dmg: 150, crit: true, k: 'drop', st: 'wet', flash: '#d0f4ff' }); } }); }]]);

  // 07 파도밤 — 소용돌이를 만들고 조개 원반이 회오리 속 적을 연달아 친다
  sp('a07', '소용돌이 조개 원반', '조개방패에서 물의 원반을 떠 던져 소용돌이를 만들고, 빙글빙글 도는 적을 연달아 친다', 2.6, function (c, u) {
    c.root.sx *= .7 + .3 * Math.cos(up(u, 0, .18) * PI * 4);
    c.p('x_arm').r -= 60 * bell(u, .05, .22); c.p('head').r -= 8 * Math.sin(u * 30) * hold(u, .3, .35, .8, .85);
    c.tint = [.55, .85, 1, .18 * bell(u, .08, .26)];   // the shield (and otter) glow as the water disc is drawn out of it
  }, [[.18, function (c) {
    var t = T(c);
    fx(2, function (ctx, u) { var f = t.feet(), g = up(u, 0, .15) * (1 - up(u, .85, 1)); ctx.translate(f[0], f[1] + 4); ctx.scale(1, .28); ctx.globalAlpha = .9 * g;
      for (var i = 0; i < 6; i++) { ctx.strokeStyle = i % 2 ? '#3aa8e0' : '#bfefff'; ctx.lineWidth = 10 - i; ctx.beginPath(); var r = 60 + i * 38; ctx.arc(0, 0, r * g, u * 14 + i, u * 14 + i + 4.2); ctx.stroke(); } }, true);
    vic(t, 1.9, function (tc, u) { tc.root.spin += 1080 * up(u, .05, .85); tc.root.y += 25 * hold(u, .05, .2, .8, .95); });
    var p0 = c.partPose && c.partPose(), s0 = p0 ? [p0.x, p0.y] : c.bp('x_shield'), wv = waterCopy(c);
    FX.burst(s0[0], s0[1], { n: 14, k: 'drop', c: '#7fdcff', v0: 80, v1: 240 });
    fx(1.8, function (ctx, u) { var p = t.center(), a = up(u, .05, .85) * PI * 6, r = 150 * up(u, 0, .12), x = lerp(s0[0], p[0] + Math.cos(a) * r, up(u, 0, .12)), y = lerp(s0[1], p[1] + Math.sin(a) * r * .45, up(u, 0, .12));
      if (u > .92) return; var al = 1 - up(u, .84, .92);
      if (wv) { FX.glow(ctx, x, y, 70 * c.s / .45, 'rgba(150,225,255,.9)', .35 * al); c.drawPart(ctx, x, y, u * PI * 8 * c.dir, 1, al, wv); }
      else { ctx.translate(x, y); ctx.rotate(u * PI * 8 * c.dir); waveShell(ctx); }
    }, false, [at(.3, function () { hit(c, { re: 'none', dmg: 35, k: 'drop' }); }), at(.45, function () { hit(c, { re: 'none', dmg: 35, k: 'drop' }); }), at(.6, function () { hit(c, { re: 'none', dmg: 40, k: 'drop' }); }),
      at(.82, function () { var f = t.feet(); FX.burst(f[0], f[1], { n: 40, k: 'drop', c: '#7fdcff', dir: -PI / 2, spread: .5, v0: 400, v1: 900, g: 900 }); hit(c, { re: 'launch', dmg: 110, crit: true, k: 'drop', st: 'wet' }); })]);
  }]]);

  // 08 빗방울 — 개굴! 장대비로 무대를 물에 잠기게 한다
  sp('a08', '대홍수 개굴', '목을 부풀려 개굴! 장대비로 무대를 물바다로 만들고 둥둥 떠다니며 휩쓴다', 2.9, function (c, u) {
    c.p('head').r -= 20 * hold(u, 0, .06, .1, .16); c.root.sy *= 1 + .12 * hold(u, 0, .06, .1, .16);
    c.root.y -= (c.lv || 0) * .85; c.legs(function (q, i) { q.r += 25 * Math.sin(u * 30 + i) * (c.lv > 20 ? 1 : 0); }); c.root.r += 6 * Math.sin(u * 8) * (c.lv > 20 ? 1 : 0);
  }, [[.05, function (c) {
    var t = T(c); sky(2.8, '#1c2638', '#2a3c56', .8);
    fx(2.7, function (ctx, u) { var f = Math.min(1, u / .08, (1 - u) / .1); ctx.globalAlpha = .7 * f; ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2; ctx.beginPath();
      for (var i = 0; i < 90; i++) { var x = (i * 97 % 1330) - 25, y = ((i * 53 + u * 4000) % 800) - 60; ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 34); } ctx.stroke(); });
    var LV = { v: 0 };
    fx(2.55, function (ctx, u) { var top = GR + 40 - LV.v; ctx.globalAlpha = .58; var g = ctx.createLinearGradient(0, top, 0, H); g.addColorStop(0, '#5ac8ff'); g.addColorStop(1, '#1a5a9a'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-40, H + 40); for (var x = -40; x <= W + 40; x += 20) ctx.lineTo(x, top + Math.sin(x / 60 + u * 14) * 10); ctx.lineTo(W + 40, H + 40); ctx.fill();
      ctx.globalAlpha = .9; ctx.strokeStyle = '#e0f6ff'; ctx.lineWidth = 4; ctx.beginPath(); for (x = -40; x <= W + 40; x += 20) ctx.lineTo(x, top + Math.sin(x / 60 + u * 14) * 10); ctx.stroke();
    }, false, [function (u) { LV.v = Math.min(300, c.height() * 1.15) * up(u, .1, .45) * (1 - up(u, .8, 1)); c.lv = LV.v; }, at(.45, function () { hit(c, { re: 'none', dmg: 50, k: 'drop', st: 'wet', stDur: 2 }); }), at(.62, function () { hit(c, { re: 'none', dmg: 55, k: 'drop' }); }),
      at(.85, function () { FX.flash('#cfefff', .3); hit(c, { re: 'heavy', dmg: 120, crit: true, k: 'drop', kb: 1.6 }); }), at(.99, function () { c.lv = 0; })]);
    vic(t, 2.3, function (tc, u) { tc.root.y -= LV.v * .7; tc.root.r += 14 * Math.sin(u * 10) * (LV.v > 20 ? 1 : 0); tc.root.x -= 30 * Math.sin(u * 6) * (LV.v > 20 ? 1 : 0); });
  }]]);

  // 09 물비단 — 거대 진주에 햇빛을 모아 무지개 광선을 쏟는다
  sp('a09', '무지개 진주 프리즘', '거대한 진주를 띄워 햇빛을 모으고, 일곱 빛깔 광선으로 쏟아낸다', 2.5, function (c, u) {
    c.p('head').r += 12 * hold(u, 0, .1, .85, 1); c.root.y -= 20 * hold(u, 0, .1, .85, 1); c.curl(10 * Math.sin(u * 10));
  }, [[.03, function (c) {
    var t = T(c), P = [c.x + 160 * c.dir, 210], cols = ['#ff5a5a', '#ffa64a', '#ffe14a', '#6aff7a', '#4cc8ff', '#5a7aff', '#c07aff'];
    fx(2.35, function (ctx, u) { var tp = c.top(), k = up(u, 0, .15), x = lerp(tp[0], P[0], k), y = lerp(tp[1], P[1], k), r = lerp(14, 52, k) * (1 - up(u, .9, 1));
      ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, x, y, r * 3, '#bfefff', .5 + .3 * Math.sin(u * 30)); ctx.globalCompositeOperation = 'source-over';
      var g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#e8f4ff'); g.addColorStop(1, '#a8c8e8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
    later(function () { FX.beam([-40, -40], P, { c: '#fff6c0', w: 30, dur: 1.3 }); }, 700);
    every(.5, 7, function (i) { later(function () { FX.beam(P, function () { var q = t.center(); return [q[0] + (i - 3) * 14, q[1] + (i - 3) * 16]; }, { c: cols[i], w: 14, dur: .5 }); hit(c, { re: i % 3 === 2 ? 'light' : 'none', dmg: 22, kb: .3, k: 'star', c: cols[i], shake: 5 }); }, 1000); });
    later(function () { FX.beam(P, function () { return t.center(); }, { c: '#ffffff', w: 46, dur: .55 }); FX.flash('#ffffff', .5); hit(c, { re: 'launch', dmg: 110, crit: true, k: 'star', c: '#fff' }); }, 1950);
  }]]);

  // 10 푸른해마 — 물로 된 해마 기마대가 적을 관통하며 돌격
  sp('a10', '물해마 기마대', '물로 된 해마 기마대를 불러 적을 꿰뚫으며 연달아 돌격시킨다', 2.5, function (c, u) {
    c.root.y -= 40 * hold(u, 0, .1, .85, 1); c.p('head').r -= 16 * hold(u, 0, .1, .85, 1); c.curl(20 * Math.sin(u * 20));
  }, [[.08, function (c) {
    var t = T(c), N = 6, hitn = 0, HD = {};
    fx(1.9, function (ctx, u) {
      for (var i = 0; i < N; i++) {
        var k = win(u, i * .1, i * .1 + .42), x = lerp(-200, W + 250, k) * (c.dir > 0 ? 1 : -1) + (c.dir > 0 ? 0 : W), y = t.feet()[1] - 40 + ((i * 47) % 120) - 60 + Math.sin(u * 20 + i) * 15;
        if (k <= 0 || k >= 1) continue;
        ghost(ctx, c, x, y, { c: '#4cc8ff', k: .55, a: .72, s: .85 + (i % 3) * .1, add: true });
        if (Math.random() < .5) FX.burst(x - 40 * c.dir, y - 120, { n: 1, k: 'drop', c: '#9fe4ff', v0: 30, v1: 90, l0: .3, l1: .5 });
      }
    }, false, [function (u) {   // hits run on game time (not only when a frame is drawn)
      for (var i = 0; i < N; i++) { var k = win(u, i * .1, i * .1 + .42); if (k <= 0 || k >= 1 || HD[i]) continue;
        var x = lerp(-200, W + 250, k) * (c.dir > 0 ? 1 : -1) + (c.dir > 0 ? 0 : W);
        if ((x - t.x) * c.dir > 0) { HD[i] = 1; hitn++; hit(c, i === N - 1 ? { re: 'launch', dmg: 95, crit: true, k: 'drop', st: 'wet' } : { dmg: 26, kb: .5, k: 'drop' }); } }
    }]);
  }]]);

  /* =================== 불 =================== */
  // 11 불씨갑옷 — 하늘 높이 튀어 올라, 표적이 찍힌 자리로 불타는 운석이 되어 떨어진다
  sp('a11', '화염 운석 다이브', '몸을 말아 하늘 끝까지 튀어 오른 뒤, 표적이 찍힌 자리로 불타는 운석이 되어 내리꽂힌다', 2.4, function (c, u) {
    var d = dist(c), cu = hold(u, 0, .06, .85, .95); c.root.sx *= 1 - .2 * cu; c.root.sy *= 1 - .1 * cu; c.p('head').r += 30 * cu;
    c.root.spin = 1440 * up(u, .04, .46) + 360 * up(u, .62, .9);
    var hgt = u < .3 ? 950 * up(u, .04, .18) : 950 * (1 - Math.pow(win(u, .3, .46), 2)); c.root.y -= hgt + 60 * bell(u, .46, .58);
    c.root.x += d * .92 * up(u, .18, .3) * (1 - up(u, .62, .9));
  }, [[.03, function () { if (G.SFX) G.SFX.whoosh(); }], [.16, function (c) {
    var t = T(c);
    fx(.3 * 2.4, function (ctx, u) { var f = t.feet(), r = lerp(40, 150, u), a = .5 + .5 * Math.sin(u * 40); ctx.translate(f[0], GR + 6); ctx.scale(1, .28); ctx.strokeStyle = 'rgba(255,90,40,' + (.5 + .5 * a) + ')'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(r * 1.2, 0); ctx.moveTo(0, -r * 1.2); ctx.lineTo(0, r * 1.2); ctx.lineWidth = 5; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, 0, 0, r, '#ff5a1a', .4 * a); }, true);
    if (G.CAM) G.CAM.focus(function () { var q = t.center(); return [q[0], q[1] - 120]; }, 1.12, .75, 1, 4);
  }], [.3, function (c) {
    if (G.SFX) G.SFX.whoosh();
    fx(.16 * 2.4, function (ctx, u) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1], 190, '#ff7a2a', .85); ctx.strokeStyle = 'rgba(255,170,80,.6)'; ctx.lineCap = 'round'; ctx.lineWidth = 90; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - 60 * c.dir, p[1] - 420); ctx.stroke(); ctx.strokeStyle = 'rgba(255,240,200,.8)'; ctx.lineWidth = 30; ctx.stroke(); },
      false, [function () { var p = c.center(); FX.burst(p[0], p[1], { n: 4, k: 'flame', c: '#ff7a2a', c2: '#ffe0a0', v0: 60, v1: 220 }); }]);
  }], [.46, function (c) {
    var t = T(c), f = t.feet(); FX.flash('#ffd0a0', .5);
    fx(1.2, function (ctx, u) { ctx.translate(f[0], GR + 6); ctx.scale(1, .25); ctx.globalAlpha = 1 - u; var g = ctx.createRadialGradient(0, 0, 10, 0, 0, 260); g.addColorStop(0, '#ffb060'); g.addColorStop(.5, '#a03a10'); g.addColorStop(1, 'rgba(60,20,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 260, 0, 7); ctx.fill(); }, true);
    FX.burst(f[0], GR - 20, { n: 40, k: 'flame', c: '#ff5a1a', c2: '#ffd080', dir: -PI / 2, spread: 1.4, v0: 300, v1: 800, g: 500 }); FX.burst(f[0], GR - 10, { n: 16, k: 'rock', c: '#3a2a2a', add: false, dir: -PI / 2, spread: 1.2, v0: 300, v1: 700, g: 1200 });
    hit(c, { re: 'launch', dmg: 230, crit: true, k: 'flame', st: 'burn', shake: 30 });
  }]]);

  // 12 잿불뿔 — 땅을 갈라 적 주변을 용암지대로 만든다
  sp('a12', '용암 균열', '두 번 땅을 찍어 갈라진 틈으로 용암을 보내, 적 발밑을 용암 웅덩이로 만든다', 2.5, function (c, u) {
    var a = hold(u, 0, .06, .08, .12), b = hold(u, .14, .2, .22, .26); c.root.r -= 14 * (a + b); c.root.y -= 30 * (a + b); c.root.sy *= 1 - .12 * (bell(u, .1, .16) + bell(u, .24, .3));
    c.p('head').r += 16 * hold(u, .3, .4, .85, .95); c.root.x += 3 * Math.sin(u * 80) * hold(u, .3, .35, .8, .85);
  }, [[.1, function () { FX.shake(10); }], [.24, function (c) {
    var t = T(c), f0 = c.feet()[0] + 60 * c.dir, pts = [], n = 14; FX.shake(14);
    for (var i = 0; i <= n; i++) pts.push([lerp(f0, t.x, i / n), GR + 6 + (i % 2 ? -6 : 6) * (i > 0 && i < n ? 1 : 0)]);
    fx(1.85, function (ctx, u) { var g = up(u, 0, .2), fade = 1 - up(u, .85, 1), m = Math.max(1, Math.round(n * g)); ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [[16, '#4a1a08'], [8, '#ff5a1a'], [3, '#ffe0a0']].forEach(function (L) { ctx.strokeStyle = L[1]; ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var j = 1; j <= m; j++) ctx.lineTo(pts[j][0], pts[j][1]); ctx.stroke(); });
      var pk = up(u, .2, .32); ctx.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 4; k++) { var x = t.x + (k - 1.5) * 70; ctx.save(); ctx.translate(x, GR + 8); ctx.scale(1, .3); FX.glow(ctx, 0, 0, 110 * pk, '#ff6a1a', .9); ctx.restore();
        var ph = (u * 3 + k * .27) % 1, br = 30 * Math.sin(ph * PI) * pk; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ff7a2a'; ctx.beginPath(); ctx.arc(x, GR + 4 - br * .5, br, PI, 0); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; }
    }, true, [at(.32, function () { hit(c, { re: 'none', dmg: 50, k: 'flame', st: 'burn', stDur: 1.6 }); }), at(.48, function () { FX.burst(t.x, GR, { n: 20, k: 'flame', c: '#ff5a1a', c2: '#ffd080', dir: -PI / 2, spread: .9, v0: 300, v1: 700, g: 600 }); hit(c, { re: 'light', dmg: 55, k: 'flame' }); }),
      at(.64, function () { FX.burst(t.x, GR, { n: 20, k: 'rock', c: '#5a2010', add: false, dir: -PI / 2, spread: .9, v0: 300, v1: 800, g: 1100 }); hit(c, { re: 'light', dmg: 55, k: 'flame' }); }),
      at(.78, function () { FX.burst(t.x, GR, { n: 50, k: 'flame', c: '#ff5a1a', c2: '#ffe0a0', dir: -PI / 2, spread: .6, v0: 500, v1: 1100, g: 500 }); FX.flash('#ffb070', .4); hit(c, { re: 'launch', dmg: 110, crit: true, k: 'flame' }); })]);
  }]]);

  // 13 홍염깃 — 불꽃으로 된 불새를 불러 하늘을 한 바퀴 돌아 내리꽂게 한다
  sp('a13', '불새 소환', '볏에서 불꽃 불새를 불러내, 하늘을 크게 한 바퀴 돌아 적에게 내리꽂게 한다', 2.6, function (c, u) {
    c.p('head').r -= 20 * hold(u, 0, .1, .3, .4); c.flap(40 * hold(u, 0, .1, .3, .4)); c.root.y -= 20 * hold(u, 0, .1, .3, .4); c.p('head').r += 8 * Math.sin(u * 12) * hold(u, .4, .5, .8, .9);
  }, [[.05, function (c) {
    var t = T(c), s0 = c.top();
    fx(2.3, function (ctx, u) {
      var tc = t.center(), x, y, a;
      if (u < .3) { var k = sm(u / .3); x = lerp(s0[0], W / 2, k); y = lerp(s0[1], 160, k); a = -.6 * c.dir; }
      else if (u < .62) { var k2 = (u - .3) / .32, an = -PI / 2 + k2 * PI * 2 * c.dir; x = W / 2 + Math.cos(an) * 220; y = 230 + Math.sin(an) * 110; a = an + PI / 2 * c.dir; }
      else { var k3 = sm(win(u, .62, .78)); x = lerp(W / 2, tc[0], k3) + (u > .78 ? (u - .78) * 1500 * c.dir : 0); y = lerp(120, tc[1], k3) - (u > .78 ? (u - .78) * 1200 : 0); a = .9 * c.dir; }
      if (x == null) return; var fl = Math.sin(u * 40), fade = 1 - up(u, .9, 1);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade; ctx.translate(x, y); ctx.rotate(a * .4); ctx.scale(c.dir, 1);
      FX.glow(ctx, 0, 0, 160, '#ff7a2a', .7);
      [-1, 1].forEach(function (s) { ctx.save(); ctx.scale(1, s); ctx.rotate(-.3 - .5 * fl * s * s); var g = ctx.createLinearGradient(0, 0, -40, -170); g.addColorStop(0, '#ffe0a0'); g.addColorStop(1, 'rgba(255,60,20,0)'); ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(60, -120, -60, -190); ctx.quadraticCurveTo(-40, -90, -80, -60); ctx.quadraticCurveTo(-30, -40, -20, 0); ctx.fill(); ctx.restore(); });
      ctx.fillStyle = '#fff2c0'; ctx.beginPath(); ctx.ellipse(10, 0, 46, 22, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(52, -4); ctx.lineTo(80, 4); ctx.lineTo(52, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,140,60,.8)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(-110, (i - 1) * 40 + 20 * fl, -200, (i - 1) * 60); ctx.stroke(); }
    }, false, [at(.78, function () { FX.flash('#ffd090', .5); hit(c, { re: 'launch', dmg: 220, crit: true, k: 'flame', st: 'burn', shake: 26, big: 1.3 }); })]);
  }]]);

  // 14 노을발 — 석양 속에서 한순간에 꿰뚫고, 뒤늦게 베인 자리가 터진다
  sp('a14', '석양 일섬', '노을이 깔리면 한순간에 적을 지나쳐 베고, 뒤늦게 베인 자리가 불꽃으로 터진다', 2.5, function (c, u) {
    var d = dist(c) + 170; c.root.sy *= 1 - .1 * hold(u, .05, .25, .3, .32); c.p('head').r += 10 * hold(u, .05, .25, .3, .32); c.curl(-30 * hold(u, .05, .25, .3, .35));
    c.root.x += d * up(u, .32, .34) * (1 - up(u, .82, .9)); c.alpha = u > .31 && u < .35 ? .15 : u > .82 && u < .9 ? 1 - bell(u, .82, .9) : 1;
    c.p('head').r -= 10 * hold(u, .35, .4, .6, .7); c.wag(18 * hold(u, .35, .4, .7, .8), u * 30);
  }, [[0, function () { sky(2.5, '#ff9a4a', '#5a2050', .82); fx(2.4, function (ctx, u) { var f = Math.min(1, u / .1, (1 - u) / .15); ctx.globalAlpha = f; ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, W / 2, GR - 40, 300, '#ffd080', .7); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffe0a0'; ctx.globalAlpha = .9 * f; ctx.beginPath(); ctx.arc(W / 2, GR - 30, 120, PI, 0); ctx.fill(); }, true); }],
    [.32, function (c) { var t = T(c), y = t.center()[1], x0 = c.x, x1 = t.x + 260 * c.dir; FX.flash('#fff', .55); FX.slowT = .5; FX.slowK = .25;
      fx(.9, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * (1 - u) + 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y - 20); ctx.stroke(); ctx.strokeStyle = '#ffb060'; ctx.lineWidth = 30 * (1 - u); ctx.globalAlpha = .4 * (1 - u); ctx.stroke(); });
      for (var i = 0; i < 4; i++) (function (i) { fx(.5, function (ctx, u) { ghost(ctx, c, lerp(x0, x1, i / 4), GR, { c: '#ffb060', k: .7, a: .5 * (1 - u), add: true }); }); })(i); }],
    [.62, function (c) { var t = T(c), p = t.center(); fx(.6, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; var k = up(u, 0, .2); ctx.lineWidth = 12 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] - 150 * k, p[1] - 120 * k); ctx.lineTo(p[0] + 150 * k, p[1] + 120 * k); ctx.moveTo(p[0] + 150 * k, p[1] - 120 * k); ctx.lineTo(p[0] - 150 * k, p[1] + 120 * k); ctx.stroke(); });
      boom(p[0], p[1], '#ff8a3a', 1.6, 'flame'); FX.flash('#ffe0b0', .5); hit(c, { re: 'launch', dmg: 240, crit: true, k: 'flame', st: 'burn', shake: 26 }); }]]);

  // 15 노을나비 — 인분 폭죽을 쏘아 올려 적 머리 위에서 불꽃놀이
  sp('a15', '인분 불꽃놀이', '빛나는 인분 폭죽을 쏘아 올려 적 머리 위에서 불꽃놀이를 터뜨린다', 2.7, function (c, u) {
    c.flap(35 * Math.sin(u * PI * 14) * hold(u, 0, .05, .7, .8)); c.root.y -= 60 * hold(u, 0, .1, .85, 1); c.root.r -= 6 * Math.sin(u * 8);
  }, [[.05, function (c) {
    var t = T(c), cols = ['#ff7a2a', '#ffd24a', '#ff5a8a', '#ffa0ff', '#ffe0a0'];
    every(1.1, 5, function (i) { var p = c.center(), q = t.center(), tx = q[0] + (i - 2) * 80, ty = 150 + (i % 2) * 90;
      FX.proj(p, [tx, ty], { dur: .5, k: 'orb', s: 8, c: cols[i], arc: 60, trail: 14, every: 1, pk: 'spore', onHit: function () {
        FX.burst(tx, ty, { n: 36, k: 'star', c: cols[i], c2: '#fff', v0: 220, v1: 330, drag: .5, g: 160, s0: 5, s1: 9, l0: .9, l1: 1.3 }); FX.ring(tx, ty, { c: cols[i], r1: 150, w: 6 });
        later(function () { hit(c, { re: 'light', dmg: 28, kb: .3, k: 'star', c: cols[i], st: i === 4 ? 'burn' : null }); }, 250); } }); });
    later(function () { var q = t.center(); fx(.8, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; for (var k = 0; k < 24; k++) { var a = k / 24 * PI * 2, r = 280 * Math.sqrt(u); FX.glow(ctx, q[0] + Math.cos(a) * r, q[1] - 60 + Math.sin(a) * r + 120 * u * u, 22 * (1 - u), cols[k % 5], 1); } });
      FX.flash('#fff0c0', .5); hit(c, { re: 'launch', dmg: 120, crit: true, k: 'star', st: 'burn' }); }, 1900);
  }]]);

  /* =================== 얼음 =================== */
  // 16 수정깃 — 수정 거울로 적을 둘러싸고 빛을 반사시켜 가둔다
  sp('a16', '수정 거울 감옥', '수정 거울 여섯 장으로 적을 둘러싸고, 눈빛을 거울 사이로 튕겨 가둬 버린다', 2.6, function (c, u) {
    c.flap(40 * hold(u, 0, .1, .2, .3)); c.p('head').r -= 10 * hold(u, .25, .3, .7, .8); c.root.y -= 30 * hold(u, 0, .1, .85, 1);
  }, [[.06, function (c) {
    var t = T(c), N = 6, M = function (i) { var p = t.center(), a = i / N * PI * 2 - PI / 2; return [p[0] + Math.cos(a) * 200, p[1] + Math.sin(a) * 170]; }, ord = [0, 2, 4, 1, 3, 5, 0];
    fx(2.3, function (ctx, u) {
      var g = up(u, 0, .15), sh = up(u, .78, .82), fade = 1 - sh;
      for (var i = 0; i < N; i++) { var m = M(i); ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(i / N * PI * 2); ctx.scale(g, g); ctx.globalAlpha = fade;
        ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(18, 0); ctx.lineTo(0, 46); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fillStyle = 'rgba(210,190,255,.7)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
      var bk = win(u, .25, .62) * (ord.length - 1); if (u < .25 || u > .8) return;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; var e = c.bp('head', 'end');
      [[18, '#c9b8ff', .5], [6, '#fff', 1]].forEach(function (L) { ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2]; ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(e[0], e[1]); var m0 = M(0); ctx.lineTo(m0[0], m0[1]);
        for (var j = 1; j <= Math.floor(bk); j++) { var mm = M(ord[j]); ctx.lineTo(mm[0], mm[1]); } var fr = bk - Math.floor(bk), a0 = M(ord[Math.floor(bk)]), a1 = M(ord[Math.min(ord.length - 1, Math.floor(bk) + 1)]); ctx.lineTo(lerp(a0[0], a1[0], fr), lerp(a0[1], a1[1], fr)); ctx.stroke(); });
    }, false, [at(.33, function () { hit(c, { re: 'none', dmg: 28, k: 'shard', c: '#c9b8ff' }); }), at(.43, function () { hit(c, { re: 'none', dmg: 28, k: 'shard', c: '#c9b8ff' }); }), at(.53, function () { hit(c, { re: 'none', dmg: 30, k: 'shard', c: '#c9b8ff', st: 'freeze', stDur: 1.1 }); }),
      at(.78, function () { for (var i = 0; i < N; i++) { var m = M(i); FX.burst(m[0], m[1], { n: 10, k: 'shard', c: '#d9c8ff', c2: '#fff', v0: 200, v1: 500 }); } FX.flash('#efe8ff', .45); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'shard', c: '#e0d8ff' }); })]);
  }]]);

  // 17 눈송실 — 눈보라로 적을 눈사람으로 만들고 뒷발로 머리를 날린다
  sp('a17', '눈사람 만들기', '눈보라로 적을 눈사람 속에 가두고, 달려가 뒷발차기로 눈사람을 터뜨린다', 2.7, function (c, u) {
    var g = gap(c) - 40, run = up(u, .5, .62) * (1 - up(u, .82, .95)); c.root.x += g * run; c.root.y -= 50 * Math.abs(Math.sin(u * PI * 10)) * (bell(u, .5, .62) + bell(u, .82, .95));
    c.root.r -= 20 * hold(u, .63, .68, .72, .78); c.legs(function (q, i, n) { if (i < n / 2 + .5) q.r -= 70 * hold(u, .64, .69, .72, .78); }); c.wag(14, u * 30);
  }, [[.03, function (c) {
    var t = T(c);
    fx(.9, function (ctx, u) { var p = t.center(); for (var i = 0; i < 40; i++) { var a = i * 2.4 + u * 9, r = 230 * (1 - u * .6) * (.5 + .5 * ((i * .37) % 1)); ctx.save(); ctx.translate(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * .5); ctx.rotate(a); FX.shape(ctx, 'flake', 7, '#fff'); ctx.restore(); } });
    var B = [0, 0, 0];
    fx(2.4, function (ctx, u) {
      var f = t.feet(), w = t.width(), boom = up(u, .72, .74); if (boom >= 1) return;
      snowman(ctx, f[0], f[1], Math.min(330, Math.max(w, t.height() * .9) * .82), B, u, -c.dir);
    }, false, [at(.27, function () { B[0] = 1; hit(c, { re: 'none', dmg: 30, k: 'flake', c: '#e6f6ff' }); }), at(.34, function () { B[1] = 1; hit(c, { re: 'none', dmg: 30, k: 'flake', c: '#e6f6ff' }); }), at(.41, function () { B[2] = 1; hit(c, { re: 'none', dmg: 30, k: 'flake', c: '#e6f6ff' }); }),
      at(.72, function () { var p = t.center(); FX.burst(p[0], p[1], { n: 50, k: 'snow', c: '#fff', add: false, v0: 250, v1: 700, g: 800, s0: 8, s1: 18 }); FX.flash('#ffffff', .45); hit(c, { re: 'launch', dmg: 140, crit: true, k: 'flake', c: '#e6f6ff' }); })]);
  }]]);

  // 18 서리발 — 눈보라 포효로 적을 얼음 결정에 가두고 덮쳐 산산조각
  sp('a18', '눈보라 포효', '포효로 눈보라를 일으켜 적을 얼음 결정에 가두고, 덮쳐 발톱으로 산산조각 낸다', 2.7, function (c, u) {
    c.p('head').r -= 26 * hold(u, 0, .08, .35, .45); c.root.sx *= 1 + .06 * hold(u, 0, .08, .35, .45); c.flap(30 * hold(u, 0, .1, .35, .45)); c.root.x += 3 * Math.sin(u * 100) * hold(u, .05, .1, .35, .4);
    var g = gap(c), j = up(u, .55, .7) * (1 - up(u, .82, .96)); c.root.x += g * j; c.root.y -= 160 * bell(u, .55, .72); c.root.r += 18 * bell(u, .62, .78);
  }, [[.06, function (c) {
    var t = T(c); sky(2.4, '#dfefff', '#8fb8d8', .55);
    fx(2.2, function (ctx, u) { var f = Math.min(1, u / .1, (1 - u) / .15); ctx.globalAlpha = .8 * f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); for (var i = 0; i < 70; i++) { var y = (i * 71) % 700, x = ((i * 131 + u * 5000 * c.dir) % 1500 + 1500) % 1500 - 100; ctx.moveTo(x, y); ctx.lineTo(x - 50 * c.dir, y + 6); } ctx.stroke(); });
    fx(1.75, function (ctx, u) { var f = t.feet(), h = t.height(), g = up(u, .12, .4), sh = up(u, .68, .7); if (sh >= 1) return;
      for (var i = 0; i < 7; i++) { var a = -PI / 2 + (i - 3) * .32, L = h * (.75 + .3 * ((i * .41) % 1)) * g, w = 46; ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(a + PI / 2);
        ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -L * .85); ctx.lineTo(0, -L); ctx.lineTo(w / 2, -L * .85); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fillStyle = 'rgba(180,230,255,.55)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
    }, false, [at(.25, function () { hit(c, { re: 'none', dmg: 40, k: 'flake', c: '#bfe8ff', st: 'freeze', stDur: 1.4 }); }), at(.4, function () { hit(c, { re: 'none', dmg: 40, k: 'flake', c: '#bfe8ff' }); })]);
  }], [.74, function (c) {
    var t = T(c), p = t.center(); fx(.4, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 10 * (1 - u); for (var i = 0; i < 3; i++) { var k = up(u, 0, .3); ctx.beginPath(); ctx.moveTo(p[0] - 120 * k + i * 40, p[1] - 140 * k); ctx.lineTo(p[0] + 60 * k + i * 40, p[1] + 140 * k); ctx.stroke(); } });
    FX.burst(p[0], p[1], { n: 50, k: 'shard', c: '#cfefff', c2: '#fff', v0: 250, v1: 800, g: 600, s0: 8, s1: 18 }); FX.flash('#eaf8ff', .5); hit(c, { re: 'launch', dmg: 150, crit: true, k: 'shard', c: '#bfe8ff' });
  }]]);

  // 19 얼음결 — 하늘에서 거대한 얼음종을 떨어뜨려 가두고 울린다
  sp('a19', '거대 얼음종', '하늘에서 거대한 얼음종을 떨어뜨려 적을 가두고, 방울을 흔들어 종을 울린다', 2.7, function (c, u) {
    var s = Math.sin(u * PI * 14) * hold(u, .35, .4, .78, .82); c.p('head').r += 14 * s; c.p('x_bell').r += 40 * s; c.root.x += 6 * s; c.p('head').r -= 16 * hold(u, 0, .08, .25, .32);
  }, [[.08, function (c) {
    var t = T(c), RI = { v: 0 };
    fx(2.3, function (ctx, u) { var f = t.feet(), h = t.height() * 1.15, w = t.width() * .78, k = up(u, 0, .12), y = lerp(-h - 40, f[1], k * k), sh = up(u, .8, .82); if (sh >= 1) return;
      ctx.translate(f[0], y); ctx.rotate(RI.v * .06 * Math.sin(u * 80)); ctx.beginPath(); ctx.moveTo(-w, 0); ctx.bezierCurveTo(-w * .9, -h * .4, -w * .55, -h * .75, -w * .45, -h * .92); ctx.quadraticCurveTo(0, -h * 1.05, w * .45, -h * .92); ctx.bezierCurveTo(w * .55, -h * .75, w * .9, -h * .4, w, 0); ctx.closePath();
      var g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, 'rgba(150,210,250,.75)'); g.addColorStop(.35, 'rgba(230,250,255,.45)'); g.addColorStop(1, 'rgba(120,190,240,.75)'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#bfe8ff'; ctx.fillRect(-14, -h * 1.12, 28, h * .12); ctx.strokeRect(-w, -18, w * 2, 18);
    }, false, [function () { RI.v *= .9; }, at(.12, function () { var f = t.feet(); FX.shake(20); FX.burst(f[0], f[1], { n: 24, k: 'snow', c: '#e6f6ff', add: false, dir: -PI / 2, spread: 1.6, v0: 200, v1: 500, g: 700 }); hit(c, { re: 'none', dmg: 45, k: 'flake', c: '#bfe8ff' }); }),
      at(.32, ring), at(.44, ring), at(.56, ring), at(.68, ring), at(.8, function () { var p = t.center(); FX.burst(p[0], p[1], { n: 60, k: 'shard', c: '#cfefff', c2: '#fff', v0: 250, v1: 800, g: 700, s0: 8, s1: 20 }); FX.flash('#eaffff', .5); hit(c, { re: 'launch', dmg: 110, crit: true, k: 'shard', c: '#bfe8ff', st: 'dizzy', stDur: 1.4 }); })]);
    function ring() { RI.v = 1; if (G.SFX) G.SFX.bell(); var p = t.center(); FX.ring(p[0], p[1] - 40, { c: '#bfe8ff', r0: 80, r1: 320, w: 10, dur: .5 }); FX.text(p[0] + rnd(-80, 80), p[1] - 160, '댕!', { c: '#dff6ff', size: 36, dur: .6 }); FX.shake(10); hit(c, { re: 'none', dmg: 28, k: 'flake', c: '#bfe8ff' }); }
  }]]);

  // 20 서리펭 — 얼음 구멍으로 다이빙해 적 발밑에서 얼음기둥을 타고 솟구친다
  sp('a20', '빙하 다이브 어퍼', '높이 뛰어 얼음 구멍으로 다이빙하고, 적 발밑에서 얼음기둥을 타고 솟구쳐 올려친다', 2.6, function (c, u) {
    var d = dist(c), g = gap(c) * .55;
    if (u < .3) { c.root.x += g * up(u, .02, .25); c.root.y -= 240 * bell(u, .02, .26); c.root.y += 170 * up(u, .22, .3); c.root.r += 170 * up(u, .1, .24); c.flap(-30); }
    else if (u < .5) { c.alpha = 0; }
    else if (u < .82) { c.root.x += d; c.root.y -= Math.min(330, c.height()) * up(u, .5, .56) * (1 - up(u, .66, .78)); c.root.y += 140 * (1 - up(u, .5, .54)); c.flap(50 * hold(u, .5, .55, .7, .78)); c.alpha = 1; c.root.r -= 10 * bell(u, .5, .7); }
    else { c.root.x += d * (1 - up(u, .82, .98)); c.root.r += 70 * hold(u, .82, .86, .94, .99); c.flap(-30 * hold(u, .82, .86, .94, .99)); }
    if (u >= .3 && u < .5) c.alpha = 0;
  }, [[.27, function (c) {
    var t = T(c), hx = c.x + gap(c) * .55 * c.dir; FX.burst(hx, GR, { n: 20, k: 'shard', c: '#cfefff', dir: -PI / 2, spread: 1, v0: 200, v1: 500, g: 900 });
    fx(.8, function (ctx, u) { ctx.translate(hx, GR + 4); ctx.scale(1, .25); ctx.globalAlpha = 1 - up(u, .7, 1); ctx.fillStyle = '#123a5a'; ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.fill(); ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 10; ctx.stroke(); }, true);
    every(.5, 6, function (i) { var x = lerp(hx, t.x, i / 5); FX.burst(x, GR, { n: 4, k: 'shard', c: '#cfefff', dir: -PI / 2, spread: .5, v0: 80, v1: 200, g: 800 }); FX.shake(4); });
  }], [.5, function (c) {
    var t = T(c), f = t.feet(); FX.flash('#eaffff', .4);
    fx(1, function (ctx, u) { var h = Math.min(400, c.height() * 1.2) * up(u, 0, .12) * (1 - up(u, .7, 1)); ctx.translate(f[0], GR + 6); ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-40, -h); ctx.lineTo(0, -h - 60); ctx.lineTo(40, -h); ctx.lineTo(70, 0); ctx.closePath(); ctx.fillStyle = 'rgba(190,235,255,.85)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }, true);
    hit(c, { re: 'launch', dmg: 230, crit: true, k: 'shard', c: '#bfe8ff', shake: 26, st: 'freeze', stDur: .9 });
  }]]);

  G.SP = { sp: sp, fx: fx, at: at, sky: sky, boom: boom, vic: vic, gap: gap, dist: dist, moveTo: moveTo, toRoot: toRoot };
})(window);
