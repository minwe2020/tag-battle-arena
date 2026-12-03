/* Entrances (one style per element) and the victory pose. */
(function (G) {
  'use strict';
  var FX = G.FX, RX = G.RX, U = RX.U, PI = Math.PI, SFX = G.SFX, CAM = G.CAM;
  var bell = U.bell, up = U.up, win = U.win, hold = U.hold, sm = U.sm;
  var GR = 625, EL = RX.EL;
  function backOut(x) { x = U.cl(x); var s = 1.7; return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); }
  function ready(c, u) { c.root.sy *= 1 - .08 * bell(u, .82, .96); c.root.sx *= 1 + .05 * bell(u, .82, .96); c.p('head').r -= 8 * bell(u, .84, 1); }
  var E = {};
  // 풀: 땅에서 새싹처럼 쑥 자라난다
  E.grass = { dur: 1.1, idle: 0, pose: function (c, u) { var k = backOut(win(u, .1, .6)); c.root.sy *= Math.max(.02, k); c.root.sx *= .5 + .5 * Math.min(1, k); c.alpha = u < .1 ? 0 : 1; ready(c, u); },
    ev: [[.08, function (c) { var f = c.feet(); FX.burst(f[0], f[1], { n: 18, k: 'leaf', c: '#86e05a', dir: -PI / 2, spread: 1, v0: 150, v1: 400, g: 500 }); FX.burst(f[0], f[1], { n: 8, k: 'petal', c: '#ffb3d8', dir: -PI / 2, spread: 1.2, v0: 100, v1: 300, g: 300 }); SFX.appear('grass'); }]] };
  // 물: 옆에서 물보라 다이빙 점프로 착지
  E.water = { dur: 1.1, idle: 0, pose: function (c, u) { var k = win(u, 0, .6); c.root.x -= 520 * (1 - k); c.root.y -= 260 * Math.sin(k * PI); c.root.r += 30 * (1 - k) - 10 * bell(u, .55, .7); ready(c, u); },
    ev: [[.6, function (c) { var f = c.feet(); FX.burst(f[0], f[1], { n: 26, k: 'drop', c: '#7fdcff', add: false, dir: -PI / 2, spread: 1, v0: 200, v1: 500, g: 1200 }); FX.ring(f[0], f[1], { c: '#4cc8ff', sq: .3, r1: 160 }); SFX.appear('water'); }]] };
  // 불: 불기둥이 치솟고 그 속에서 나타난다
  E.fire = { dur: 1.1, idle: 0, pose: function (c, u) { c.alpha = up(u, .3, .45); c.root.sy *= 1 + .25 * bell(u, .3, .55); c.root.sx *= 1 - .1 * bell(u, .3, .55); ready(c, u); },
    ev: [[.05, function (c) { var f = c.feet(); FX.custom(.75, function (ctx, u) {
        // a licking flame column: three layered tongues of fire (red, orange, yellow) that flicker and taper, with an ink rim on the outer layer
        var h = 400 * Math.sin(Math.min(1, u * 2) * PI / 2) * (1 - up(u, .55, 1)), x0 = f[0], y0 = f[1] + 4; if (h < 6) return;
        function tongue(w, hh, ph) { ctx.beginPath(); ctx.moveTo(x0 - w, y0);
          for (var i = 1; i <= 10; i++) { var k = i / 10; ctx.lineTo(x0 - w * (1 - k * .8) * (1 + .18 * Math.sin(k * 6 + ph)) + Math.sin(k * 9 + u * 40 + ph) * 24 * k, y0 - hh * k); }
          ctx.quadraticCurveTo(x0 + Math.sin(u * 50 + ph) * 20, y0 - hh * 1.12, x0 + w * .15, y0 - hh);
          for (i = 10; i >= 0; i--) { k = i / 10; ctx.lineTo(x0 + w * (1 - k * .8) * (1 + .18 * Math.sin(k * 6 + ph + 2)) + Math.sin(k * 8 - u * 38 + ph) * 24 * k, y0 - hh * k); } ctx.closePath(); }
        ctx.globalAlpha = Math.min(1, (1 - up(u, .6, 1)) * 1.4);
        tongue(135, h, 0); ctx.fillStyle = '#ff4a1a'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#7a1a0a'; ctx.stroke();
        tongue(98, h * .82, 1.7); ctx.fillStyle = '#ff9a2a'; ctx.fill();
        tongue(58, h * .6, 3.1); ctx.fillStyle = '#ffe27a'; ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, x0, y0 - h * .4, 190, '#ff7a2a', .55);
      });
      FX.burst(f[0], f[1] - 60, { n: 26, k: 'flame', c: '#ff7a2a', c2: '#ffe0a0', dir: -PI / 2, spread: .6, v0: 200, v1: 500 }); SFX.appear('fire'); }]] };
  // 얼음: 얼음길을 미끄러져 들어와 멈춘다
  E.ice = { dur: 1.1, idle: 0, pose: function (c, u) { var k = sm(win(u, 0, .6)); c.root.x -= 620 * (1 - k); c.root.r += 14 * (1 - k) - 8 * bell(u, .55, .7); ready(c, u); },
    ev: [[0, function (c) { var x1 = c.x, x0 = c.x - 620 * c.dir; FX.custom(1.1, function (ctx, u) { ctx.globalAlpha = .8 * (1 - u); ctx.fillStyle = '#d6f2ff'; ctx.fillRect(Math.min(x0, x1), GR - 4, Math.abs(x1 - x0), 10); }, true); SFX.whoosh(); }],
      [.58, function (c) { var f = c.feet(); FX.burst(f[0] + 40 * c.dir, f[1] - 6, { n: 16, k: 'flake', c: '#e6f6ff', dir: c.dir > 0 ? -PI * .2 : -PI * .8, spread: .5, v0: 150, v1: 350, g: 600 }); SFX.appear('ice'); }]] };
  // 땅: 하늘에서 쿵! 떨어진다
  E.earth = { dur: 1.1, idle: 0, pose: function (c, u) { var k = win(u, 0, .45); c.root.y -= 720 * (1 - k * k); c.root.sy *= 1 - .22 * bell(u, .45, .62); c.root.sx *= 1 + .14 * bell(u, .45, .62); ready(c, u); },
    ev: [[.45, function (c) { var f = c.feet(); FX.shake(14); FX.burst(f[0], f[1], { n: 18, k: 'rock', c: '#8a6a44', add: false, dir: -PI / 2, spread: 1.3, v0: 200, v1: 450, g: 1100 }); RX.dust(c, 16); SFX.land(); SFX.appear('earth'); }]] };
  // 번개: 벼락이 떨어진 자리에 번쩍 나타난다
  E.electric = { dur: 1.1, idle: 0, pose: function (c, u) { c.alpha = u < .22 ? 0 : 1; c.root.x += (u > .22 && u < .45 ? (Math.random() - .5) * 14 : 0); c.tint = [1, 1, .6, .8 * (1 - up(u, .22, .5))]; ready(c, u); },
    ev: [[.15, function (c) { FX.bolt(function () { return [c.x, -40]; }, function () { return [c.x, GR]; }, { c: '#ffe14a', w: 12, dur: .35, j: 30 }); FX.flash('#fffbd0', .4); var f = c.feet(); FX.burst(f[0], f[1] - 40, { n: 20, k: 'star', c: '#ffe14a', v0: 150, v1: 400 }); SFX.appear('electric'); }]] };
  // 용: 높은 곳에서 바람을 일으키며 활공해 내려앉는다
  E.dragon = { dur: 1.2, idle: 0, pose: function (c, u) { var k = sm(win(u, 0, .65)); c.root.x -= 560 * (1 - k); c.root.y -= 320 * (1 - k) * (1 - k) + 60 * Math.sin(k * PI); c.root.r += 12 * Math.sin(u * 12) * (1 - k); c.flap(30 * Math.sin(u * 30) * (1 - k)); c.wag(30 * (1 - k), u * 20); ready(c, u); },
    ev: [[0, function () { SFX.whoosh(); }], [.62, function (c) { var f = c.feet(); FX.ring(f[0], f[1], { c: '#7ff0c8', sq: .3, r1: 200 }); FX.burst(f[0], f[1] - 20, { n: 14, k: 'spore', c: '#bfffe8', dir: -PI / 2, spread: 1.4, v0: 150, v1: 350 }); SFX.appear('dragon'); }]] };
  // 어둠: 그림자 웅덩이에서 스르륵 솟아오른다
  E.dark = { dur: 1.2, idle: 0, pose: function (c, u) { var k = sm(win(u, .15, .7)); c.root.sy *= Math.max(.02, k); c.alpha = k; c.tint = [.3, .1, .5, .7 * (1 - k)]; ready(c, u); },
    ev: [[0, function (c) { var f = c.feet(); FX.custom(1.2, function (ctx, u) { var r = 150 * up(u, 0, .2) * (1 - up(u, .7, 1)); ctx.translate(f[0], f[1] + 4); ctx.scale(1, .25); ctx.fillStyle = 'rgba(20,6,36,.9)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, 0, 0, r * 1.2, '#b37cff', .5); }, true); SFX.appear('dark'); },
      ], [.3, function (c) { var f = c.feet(); FX.burst(f[0], f[1] - 30, { n: 14, k: 'wisp', c: '#b37cff', c2: '#f0e0ff', dir: -PI / 2, spread: .8, v0: 80, v1: 220 }); }]] };
  RX.enter = function (c) { c.play(E[c.el] || E.grass); };

  // 승리 포즈: 깡충 두 번, 두 번째에 한 바퀴, 반짝
  RX.WIN = { dur: 1.8, idle: .2, face: 'blink', pose: function (c, u) {
    c.root.y -= 90 * bell(u, .05, .32) + 140 * bell(u, .42, .78); var cs = Math.cos(up(u, .45, .75) * PI * 2); c.root.sx *= (cs < 0 ? -1 : 1) * Math.max(.28, Math.abs(cs));   // spin without vanishing edge-on
    c.root.sy *= 1 - .12 * (bell(u, 0, .07) + bell(u, .32, .42) + bell(u, .78, .88)) + .08 * (bell(u, .07, .2) + bell(u, .42, .55));
    c.p('head').r -= 16 * hold(u, 0, .1, .85, 1); c.flap(40 * Math.sin(u * 30) * hold(u, 0, .05, .85, 1)); c.wag(30, u * 30);
  }, ev: [[0, function (c) { SFX.win(); var t = c.top(); FX.text(t[0], t[1] - 30, 'WIN!', { c: EL[c.el] || '#ffe36b', size: 64, dur: 1.4 }); CAM.focus(function () { return c.center(); }, 1.22, 1.6, 2, 4); }],
    [.32, function (c) { var f = c.feet(); FX.burst(f[0], f[1] - 20, { n: 14, k: 'star', c: '#ffe36b', dir: -PI / 2, spread: 1.3, v0: 150, v1: 350 }); }],
    [.78, function (c) { var p = c.center(); FX.burst(p[0], p[1], { n: 30, k: 'star', c: EL[c.el] || '#ffe36b', c2: '#fff', v0: 200, v1: 450 }); FX.ring(p[0], p[1], { c: '#fff4a8', r1: 220 }); SFX.land();
      // confetti rain in the winner's colours
      var cols = [EL[c.el] || '#ffe36b', '#ffffff', '#ffd23f', '#ff8fb8'];
      for (var i = 0; i < 4; i++) FX.burst(p[0] + (i - 1.5) * 90, p[1] - c.height() * .9, { n: 9, k: 'petal', c: cols[i], c2: '#fff', add: false, dir: -PI / 2, spread: 1.4, v0: 160, v1: 380, g: 520, s0: 5, s1: 9, l0: 1, l1: 1.6 }); }]] };

  /* ---------- idle quirks: one personality habit per creature ---------- */
  function zz(c) { var m = c.top(); FX.custom(1.2, function (ctx, u) { for (var i = 0; i < 3; i++) { var k = (u * 1.3 + i * .3) % 1; ctx.save(); ctx.globalAlpha = Math.sin(k * PI); ctx.translate(m[0] + 30 * c.dir + k * 40 * c.dir, m[1] - k * 70); FX.shape(ctx, 'z', 9 + k * 6, '#c9a8ff', '#fff'); ctx.restore(); } }); }
  function twinkle(c, col) { var p = c.center(); FX.burst(p[0], p[1] - c.height() * .2, { n: 8, k: 'star', c: col || '#fff4a8', v0: 60, v1: 160, l0: .5, l1: .9, s0: 4, s1: 8 }); }
  var Q = {
    yawn: { dur: 1.7, pose: function (c, u) { var y = hold(u, .1, .35, .6, .85); c.p('head').r -= 24 * y; c.root.sy *= 1 + .07 * y; c.root.sx *= 1 - .03 * y; c.flap(25 * y); c.p('head').r += 10 * bell(u, .8, 1); } },
    look: { dur: 1.8, pose: function (c, u) { c.p('head').r += 13 * Math.sin(up(u, .1, .9) * PI * 2) * hold(u, .05, .15, .85, .95); c.root.sx *= 1 - .03 * bell(u, .3, .7); } },
    groom: { dur: 1.6, pose: function (c, u) { var g = hold(u, .1, .25, .7, .85); c.p('head').r += 22 * g + 5 * Math.sin(u * 40) * g; c.flap(30 * g); c.root.r += 4 * g; }, ev: [[.75, function (c) { twinkle(c); }]] },
    hop: { dur: 1.1, pose: function (c, u) { c.root.y -= 45 * bell(u, .05, .4) + 35 * bell(u, .5, .85); c.root.sy *= 1 - .1 * (bell(u, 0, .08) + bell(u, .4, .5) + bell(u, .85, .95)); c.legs(function (q, i) { q.r += 15 * (bell(u, .05, .4) + bell(u, .5, .85)) * (i % 2 ? 1 : -1); }); } },
    wag: { dur: 1.4, pose: function (c, u) { var w = hold(u, 0, .1, .8, 1); c.wag(45 * w, u * 40); c.root.r += 4 * Math.sin(u * 40) * w; c.root.x += 4 * Math.sin(u * 20) * w; c.p('head').r -= 8 * w; }, ev: [[.3, function (c) { var t = c.top(); FX.burst(t[0], t[1], { n: 4, k: 'petal', c: '#ff9ccc', dir: -PI / 2, spread: .6, v0: 60, v1: 120, l0: .7, l1: 1 }); }]] },
    stretch: { dur: 1.7, pose: function (c, u) { var s = hold(u, .05, .3, .55, .75); c.root.r += 10 * s; c.root.sx *= 1 + .06 * s; c.root.sy *= 1 - .06 * s; c.p('head').r -= 14 * s; c.curl(-30 * s); c.root.r += 3 * Math.sin(u * 60) * bell(u, .75, 1); } },
    sniff: { dur: 1.5, pose: function (c, u) { var s = hold(u, .05, .2, .75, .9); c.p('head').r += 18 * s + 4 * Math.sin(u * 70) * s; c.root.x += 12 * s; } },
    spin: { dur: 1.1, pose: function (c, u) { c.root.sx *= Math.cos(up(u, .1, .8) * PI * 2); c.root.y -= 30 * bell(u, .1, .8); }, ev: [[.8, function (c) { twinkle(c); }]] },
    shake: { dur: 1.1, pose: function (c, u) { var s = bell(u, .05, .8); c.root.r += 7 * Math.sin(u * 70) * s; c.p('head').r += 9 * Math.sin(u * 70 + 1) * s; c.curl(12 * Math.sin(u * 70) * s); }, ev: [[.3, function (c) { RX.dust(c, 6); }]] },
    flutter: { dur: 1.5, pose: function (c, u) { c.root.y -= 50 * Math.sin(up(u, 0, 1) * PI); c.root.x += 30 * Math.sin(u * PI * 2); c.flap(15 * Math.sin(u * 60)); c.root.r += 10 * Math.sin(u * PI * 2); }, ev: [[.5, function (c) { twinkle(c, EL[c.el]); }]] },
    doze: { dur: 2.2, pose: function (c, u) { var d = hold(u, .05, .3, .8, .9); c.p('head').r += 20 * d * (.7 + .3 * Math.sin(u * 8)); c.root.sy *= 1 - .03 * d; c.p('head').r -= 20 * bell(u, .88, .96); }, ev: [[.2, function (c) { zz(c); }]] },
    sway: { dur: 1.7, pose: function (c, u) { var s = hold(u, 0, .1, .9, 1); c.root.r += 7 * Math.sin(u * PI * 4) * s; c.root.x += 10 * Math.sin(u * PI * 4) * s; c.root.y -= 12 * Math.abs(Math.sin(u * PI * 4)) * s; c.wag(20 * s, u * 25); }, ev: [[.25, function (c) { twinkle(c, '#c8f0ff'); }]] },
    puff: { dur: 1.5, pose: function (c, u) { var p = hold(u, .05, .25, .7, .85); c.root.sx *= 1 + .07 * p; c.root.sy *= 1 + .05 * p; c.p('head').r -= 14 * p; c.flap(30 * p); }, ev: [[.3, function (c) { twinkle(c, EL[c.el]); }]] },
    bounce: { dur: 1.3, pose: function (c, u) { var b = Math.sin(u * PI * 6) * bell(u, 0, 1); c.root.sy *= 1 + .08 * b; c.root.sx *= 1 - .06 * b; } }
  };
  for (var qk in Q) Q[qk].quirk = true, Q[qk].idle = .5;
  Q.yawn.face = 'blink'; Q.doze.face = 'blink';
  var QA = { a01: 'sniff', a02: 'stretch', a03: 'look', a04: 'look', a05: 'sway', a06: 'wag', a07: 'spin', a08: 'hop', a09: 'yawn', a10: 'flutter',
    a11: 'bounce', a12: 'puff', a13: 'groom', a14: 'wag', a15: 'flutter', a16: 'look', a17: 'hop', a18: 'yawn', a19: 'shake', a20: 'sway',
    a21: 'look', a22: 'shake', a23: 'doze', a24: 'stretch', a25: 'look', a26: 'spin', a27: 'shake', a28: 'puff', a29: 'look', a30: 'flutter',
    a31: 'sway', a32: 'groom', a33: 'puff', a34: 'spin', a35: 'wag', a36: 'sway', a37: 'doze', a38: 'stretch', a39: 'groom', a40: 'look' };
  RX.quirk = function (c) { var q = Q[QA[c.rig.id] || 'look']; c.play(q); };
  RX.QA = QA;

  /* ---------- normal attacks: wind-up before the first release, cast sound, mild camera ---------- */
  var ATK = G.ATK, CAM2 = G.CAM;
  ['a06', 'a08', 'a12', 'a16', 'a25', 'a26', 'a29'].forEach(function (id) { ATK[id].down = true; });
  ATK.LIST.forEach(function (id) { ATK[id].face = 'attack'; if (ATK[id].sp) ATK[id].sp.face = 'attack'; });
  ATK.LIST.forEach(function (id) {
    var a = ATK[id], e0 = 1; a.ev.forEach(function (e) { if (e[0] > .04 && e[0] < e0) e0 = e[0]; }); e0 = Math.max(.12, Math.min(.5, e0));
    var pose = a.pose;
    a.pose = function (c, u, S) { var w = bell(u, 0, e0), rel = bell(u, e0, e0 + .1); c.root.sy *= 1 - .07 * w; c.root.sx *= 1 + .04 * w - .04 * rel; c.root.r -= 5 * w; c.root.x -= 10 * w; c.root.sy *= 1 + .06 * rel; pose(c, u, S); };
    a.ev.push([0, function (c) { var col = EL[c.el]; FX.custom(e0 * a.dur + .1, function (ctx, u) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1], 150, col, .35 * Math.sin(u * PI)); }, true);
      if (G.SFX) G.SFX.cast(); if (CAM2) CAM2.focus(function () { var p = c.center(), q = c.foe.center(); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }, 1.05, a.dur * .9, 0, 3); }]);
  });
})(window);
