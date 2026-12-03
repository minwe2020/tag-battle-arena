/* 필살기 21–40 */
(function (G) {
  'use strict';
  var FX = G.FX, RX = G.RX, U = RX.U, PI = Math.PI, S = G.SP;
  var cl = U.cl, win = U.win, sm = U.sm, bell = U.bell, up = U.up, hold = U.hold;
  var W = 1280, H = 720, GR = 625;
  var hit = RX.hit, later = RX.later, every = RX.every, ghost = RX.ghost, lerp = FX.lerp, rnd = FX.rnd;
  var sp = S.sp, fx = S.fx, at = S.at, sky = S.sky, boom = S.boom, vic = S.vic, gap = S.gap, dist = S.dist, toRoot = S.toRoot;
  function T(c) { return c.foe; }
  function toHex(c) { return c.charAt(0) === '#' && c.length === 7 ? c : '#a0a4ac'; }
  function night(d) { sky(d, '#0a0c24', '#1a1240', .85); var st = []; for (var i = 0; i < 50; i++) st.push([rnd(0, W), rnd(0, 420), rnd(1, 3), rnd(0, 6)]);
    fx(d, function (ctx, u) { var f = Math.min(1, u / .1, (1 - u) / .12); ctx.fillStyle = '#fff'; st.forEach(function (s) { ctx.globalAlpha = f * (.5 + .5 * Math.sin(u * 20 + s[3])); ctx.beginPath(); ctx.arc(s[0], s[1], s[2], 0, 7); ctx.fill(); }); }, true); }


  /* a cartoon stone pillar: stacked rounded blocks with shading, an ink outline, cracks and moss on top (돌벽 샌드위치) */
  function stoneWall(ctx, hh, seed) {
    if (hh < 4) return; var INK = '#2b2233', rows = Math.ceil(hh / 52), i, j;
    ctx.save(); ctx.beginPath(); ctx.rect(-80, -hh - 40, 160, hh + 46); ctx.clip();
    for (i = 0; i < rows; i++) {
      var y1 = -i * 52, y0 = Math.max(-hh, y1 - 52), n = i % 2 ? 2 : 3, bw = 128 / n;
      for (j = 0; j < n; j++) {
        var x0 = -64 + j * bw + (i % 2 ? 0 : 0), w = bw - 4, h = y1 - y0 - 4, cx = x0 + 2, cy = y0 + 2, k = Math.sin(seed * 7 + i * 3.1 + j * 1.7);
        var g = ctx.createLinearGradient(cx, cy, cx + w * .3, cy + h); g.addColorStop(0, k > 0 ? '#c8b190' : '#b79e7c'); g.addColorStop(1, k > 0 ? '#8a6e52' : '#7a5f46');
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx, cy, w, h, 12); else ctx.rect(cx, cy, w, h);
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(cx + w * .3, cy + h * .25, w * .22, h * .1, -.2, 0, 7); ctx.fill();
        if (k > .4) { ctx.strokeStyle = 'rgba(43,34,51,.5)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx + w * .6, cy + 4); ctx.lineTo(cx + w * .5, cy + h * .5); ctx.lineTo(cx + w * .7, cy + h * .8); ctx.stroke(); }
      }
    }
    // moss cap with a sprout
    var top = -hh; ctx.fillStyle = '#7ccc4e'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-66, top + 12);
    for (i = 0; i <= 6; i++) ctx.quadraticCurveTo(-66 + i * 22 - 11, top - 10 + (i % 2) * 6, -66 + i * 22, top + 10 + (i % 3) * 4);
    ctx.lineTo(66, top + 2); ctx.lineTo(-66, top + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  /* =================== 땅 =================== */
  // 21 모래콩 — 개미지옥을 만들어 적을 빨아들이고 모래 분수로 날린다
  sp('a21', '개미지옥 모래늪', '적 발밑에 개미지옥을 파서 빨아들이고, 도토리를 던져 넣은 뒤 모래 분수로 날린다', 2.6, function (c, u) {
    c.legs(function (q, i) { q.r += 30 * Math.sin(u * 60 + i * 2) * hold(u, 0, .05, .2, .25); }); c.root.x -= 4 * Math.sin(u * 60) * hold(u, 0, .05, .2, .25);
    c.p('x_pack').r += 20 * (bell(u, .3, .4) + bell(u, .45, .55) + bell(u, .6, .7)); c.root.y -= 30 * (bell(u, .3, .4) + bell(u, .45, .55) + bell(u, .6, .7));
  }, [[.08, function (c) {
    var t = T(c), f = t.feet();
    fx(2.3, function (ctx, u) { var g = up(u, 0, .15) * (1 - up(u, .85, 1)); ctx.translate(f[0], GR + 6); ctx.scale(1, .3);
      var gr = ctx.createRadialGradient(0, 0, 10, 0, 0, 280 * g); gr.addColorStop(0, '#3a2810'); gr.addColorStop(.5, '#a07a40'); gr.addColorStop(1, 'rgba(200,160,90,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 280 * g, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(240,210,150,.7)'; ctx.lineWidth = 5; for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(0, 0, (60 + i * 45) * g, -u * 12 + i, -u * 12 + i + 3.5); ctx.stroke(); } }, true);
    vic(t, 2, function (tc, u) { tc.root.y += 120 * up(u, .05, .45) * (1 - up(u, .8, .85)); tc.root.r += 10 * Math.sin(u * 14); tc.root.x += 14 * Math.sin(u * 22) * hold(u, .1, .2, .75, .8); });
  }], [.32, toss], [.47, toss], [.62, toss], [.82, function (c) {
    var t = T(c), f = t.feet(); FX.burst(f[0], GR, { n: 60, k: 'spore', c: '#e0c080', dir: -PI / 2, spread: .5, v0: 400, v1: 1000, g: 900, s0: 6, s1: 14, add: false }); FX.flash('#ffe8c0', .35);
    hit(c, { re: 'launch', dmg: 130, crit: true, k: 'rock', c: '#e0a85a', st: 'dizzy', stDur: 1.4 });
  }]]);
  function toss(c) { var t = T(c), p = c.bp('x_pack'), f = t.feet(); FX.proj(p, [f[0], GR - 30], { dur: .35, k: 'acorn', s: 16, arc: 220, add: false, spin: 12, onHit: function () { FX.burst(f[0], GR - 30, { n: 8, k: 'rock', c: '#c9a070', add: false, g: 700 }); hit(c, { re: 'none', dmg: 32, k: 'rock', c: '#e0a85a' }); } }); }

  // 22 돌담곰 — 양옆에서 돌벽을 솟게 해 박수치듯 짓눌러 버린다
  sp('a22', '돌벽 샌드위치', '적 양옆에 거대한 돌벽을 솟게 하고, 앞발을 짝! 마주치면 돌벽이 적을 짓누른다', 2.5, function (c, u) {
    c.flap(40 * Math.sin(u * PI * 10) * hold(u, 0, .05, .4, .5)); c.root.y -= 60 * hold(u, 0, .1, .7, .85);
    c.root.sx *= 1 - .18 * bell(u, .46, .56); c.p('head').r -= 12 * bell(u, .4, .6);
  }, [[.1, function (c) {
    var t = T(c), cx = t.x, w = t.width();
    fx(2.1, function (ctx, u) {
      var rise = up(u, 0, .2), clap = up(u, .4, .45), crumble = up(u, .8, .82), fade = 1 - crumble; if (fade <= 0) return;
      for (var s = -1; s <= 1; s += 2) { var x = cx + s * lerp(w * .55 + 120, w * .3 + 40, clap), hh = 400 * rise; ctx.save(); ctx.translate(x, GR + 6);
        stoneWall(ctx, hh, s); ctx.restore(); }
    }, false, [at(.1, function () { FX.shake(12); }), at(.45, function () { FX.flash('#fff0d8', .4); FX.text(cx, t.top()[1] - 50, '짝!', { c: '#ffe8b0', size: 60 }); hit(c, { re: 'squeeze', dmg: 190, crit: true, k: 'rock', c: '#e0a85a', shake: 28 }); }),
      at(.8, function () { [-1, 1].forEach(function (s) { FX.burst(cx + s * (w * .3 + 40), GR - 200, { n: 30, k: 'rock', c: '#8a7058', add: false, g: 1100, v0: 100, v1: 400, s0: 8, s1: 20 }); }); hit(c, { re: 'light', dmg: 50, k: 'rock', c: '#e0a85a', st: 'dizzy' }); })]);
  }]]);

  // 23 자갈코 — 적 옆에 돌탑을 차곡차곡 쌓고, 재채기 한 번에 와르르
  sp('a23', '돌탑 와르르', '느긋하게 적 옆에 돌탑을 차곡차곡 쌓아 올리고, 에취! 재채기 한 번에 와르르 무너뜨린다', 2.9, function (c, u) {
    var nod = 0; for (var i = 0; i < 6; i++) nod += bell(u, .08 + i * .08, .14 + i * .08); c.p('head').r += 10 * nod; c.p('x_rocks').r -= 6 * nod;
    c.p('head').r -= 22 * hold(u, .56, .62, .63, .64); c.p('head').r += 26 * bell(u, .64, .72); c.root.sy *= 1 + .06 * hold(u, .56, .62, .63, .65) - .08 * bell(u, .64, .7);
  }, [[.05, function (c) {
    var t = T(c), bx = t.x - 20 * c.dir, st = [], y = GR, cols = ['#9aa0a8', '#b4b8c0', '#868c96', '#a8a0a0', '#c0c4cc', '#8f9aa4', '#b0aca8'];
    for (var i = 0; i < 7; i++) { var r = 54 - i * 4; y -= r * 1.5; st.push({ x: bx + rnd(-8, 8), y: y + r * .75, r: r, c: cols[i], t: .08 + i * .075, vx: 0, vy: 0, px: 0, py: 0, rot: 0 }); }
    var fall = false;
    fx(2.75, function (ctx, u) {
      st.forEach(function (s, i) { var k = up(u, s.t - .04, s.t); if (k <= 0) return; var x = s.x + s.px, yy = lerp(s.y - 300, s.y, k * k) + s.py; if (u > .62 && !fall) x += Math.sin(u * 60) * 4 * (i + 1) / 7;
        ctx.save(); ctx.translate(x, yy); ctx.rotate(s.rot); ctx.globalAlpha = 1 - up(u, .9, 1);
        if (FX.heroShape) { ctx.scale(1.15, .78); FX.heroShape(ctx, 'rock', s.r, toHex(s.c), '#fff', { seed: i * 2.3 + 1 }, 0);
          if (i === st.length - 1) { ctx.scale(1 / 1.15, 1 / .78); ctx.strokeStyle = '#2b2233'; ctx.lineWidth = 3; ctx.fillStyle = '#86d65a'; ctx.beginPath(); ctx.moveTo(0, -s.r * .6); ctx.quadraticCurveTo(-4, -s.r * 1.1, -18, -s.r * 1.2); ctx.quadraticCurveTo(-8, -s.r * .85, 0, -s.r * .6); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(2, -s.r * .6); ctx.quadraticCurveTo(10, -s.r * 1.15, 26, -s.r * 1.15); ctx.quadraticCurveTo(12, -s.r * .8, 2, -s.r * .6); ctx.fill(); ctx.stroke(); } }
        else { ctx.fillStyle = s.c; ctx.beginPath(); ctx.ellipse(0, 0, s.r * 1.15, s.r * .75, 0, 0, 7); ctx.fill(); }
        ctx.restore(); });
    }, false, [function (u) { if (!fall) return; st.forEach(function (s) { s.vy += 1600 / 60; s.px += s.vx / 60; s.py += s.vy / 60; s.rot += s.vx / 3000; if (s.y + s.py > GR - s.r * .7) { s.py = GR - s.r * .7 - s.y; s.vy *= -.3; s.vx *= .7; } }); }].concat(st.map(function (s, i) { return at(s.t, function () { FX.burst(s.x, s.y, { n: 4, k: 'rock', c: '#c0c4cc', add: false, g: 700, v0: 60, v1: 160 }); FX.shake(3); }); })).concat([
      at(.62, function () { var m = c.mouth(); FX.text(m[0], m[1] - 70, '에취!', { c: '#fff', size: 46 }); FX.burst(m[0], m[1], { n: 16, k: 'cloud', c: 'rgba(240,240,250,.8)', add: false, dir: c.dir > 0 ? 0 : PI, spread: .5, v0: 200, v1: 500 }); }),
      at(.68, function () { fall = true; st.forEach(function (s, i) { s.vx = (t.x - s.x) * 1.4 + c.dir * (40 + i * 30); s.vy = -100 - i * 20; }); }),
      at(.74, function () { hit(c, { re: 'none', dmg: 40, k: 'rock', c: '#c0c4cc' }); }), at(.8, function () { hit(c, { re: 'none', dmg: 40, k: 'rock', c: '#c0c4cc' }); }),
      at(.86, function () { FX.flash('#f0f0f0', .3); hit(c, { re: 'crush', dmg: 140, crit: true, k: 'rock', c: '#c0c4cc', st: 'dizzy', stDur: 1.3 }); })]));
  }]]);

  // 24 모래뿔 — 모래폭풍 속에서 사방팔방 불쑥 나타나 꿰뚫고 사라진다
  sp('a24', '모래폭풍 신출귀몰', '모래폭풍을 일으켜 몸을 감추고, 앞·뒤·위·대각선 사방에서 불쑥 나타나 연달아 들이받는다', 2.7, function (c, u) {
    c.alpha = u < .1 ? 1 - up(u, .04, .1) : u > .9 ? up(u, .9, .97) : 0; c.legs(function (q, i) { q.r += 25 * Math.sin(u * 60 + i * 2) * hold(u, 0, .02, .08, .1); });
  }, [[0, function (c) {
    var t = T(c); sky(2.7, '#d8b070', '#7a5420', .72);
    fx(2.6, function (ctx, u) { var f = Math.min(1, u / .08, (1 - u) / .12); ctx.globalAlpha = .7 * f; ctx.fillStyle = '#f0d8a0'; for (var i = 0; i < 140; i++) { var y = (i * 53) % 720, x = ((i * 113 + u * 3800) % 1500) - 100; ctx.fillRect(x, y, 30, 2); } });
    var A = [180, 0, 230, -35, 270, 150, 20], R = 560, n = A.length, HD = {};
    fx(2.25, function (ctx, u) {
      var tc = t.center();
      for (var i = 0; i < n; i++) {
        var k = win(u, .05 + i * .115, .05 + i * .115 + .14); if (k <= 0 || k >= 1) continue;
        var a = A[i] * PI / 180, dx = Math.cos(a), dy = Math.sin(a), ke = i === n - 1 ? sm(Math.min(1, k * 1.6)) * .5 : k;
        var x = tc[0] + dx * R * (1 - 2 * ke), y = tc[1] + dy * R * .7 * (1 - 2 * ke), dir = dx > .1 ? -1 : dx < -.1 ? 1 : c.dir, rot = Math.abs(dx) > .1 ? Math.atan2(-dy * .7, -dx) * (dir > 0 ? 1 : -1) * (dir > 0 ? 1 : 1) : (dy > 0 ? -PI / 2 : PI / 2) * dir;
        if (dir < 0) rot = Math.atan2(dy * .7, dx); else rot = Math.atan2(-dy * .7, -dx);
        rot = Math.max(-1.2, Math.min(1.2, rot));
        var fy = y + c.height() * .5;
        if (k < .12) { FX.burst(x, y, { n: 2, k: 'cloud', c: 'rgba(240,216,160,.8)', add: false, v0: 40, v1: 120, s0: 10, s1: 18 }); }
        for (var g = 3; g >= 0; g--) { var bk = Math.max(0, ke - g * .035); var gx = tc[0] + dx * R * (1 - 2 * bk), gy = tc[1] + dy * R * .7 * (1 - 2 * bk) + c.height() * .5;
          ghost(ctx, c, g ? gx : x, g ? gy : fy, { dir: dir, r: rot, a: g ? .18 : 1, c: g ? '#f0d8a0' : null, k: .8 }); }
      }
    }, false, [function (u) {   // hits run on game time (not only when a frame is drawn)
      for (var i = 0; i < n; i++) { var k = win(u, .05 + i * .115, .05 + i * .115 + .14); if (k <= 0 || k >= 1 || HD[i]) continue;
        var ke = i === n - 1 ? sm(Math.min(1, k * 1.6)) * .5 : k;
        if (ke >= .48) { HD[i] = 1; if (i < n - 1) hit(c, { re: 'light', dmg: 32, kb: .4, k: 'rock', c: '#e0c080', st: i === 4 ? 'dizzy' : null }); else { FX.flash('#ffe8c0', .45); hit(c, { re: 'launch', dmg: 120, crit: true, k: 'rock', c: '#e0a85a' }); } if (G.SFX) G.SFX.whoosh(); } }
    }]);
  }]]);

  // 25 바위거북 — 등껍질로 숨어 무대 벽을 튕기는 핀볼이 된다
  sp('a25', '등껍질 핀볼', '등껍질 속으로 쏙 숨어 무대를 튕겨 다니는 핀볼이 되어 적을 몇 번이고 들이받는다', 2.8, function (c, u, St) {
    var d = dist(c), hk = Math.min(1, c.height() / 460), pts = St.pts || (St.pts = [[0, 0], [d - 60, -40 * hk], [-120, -420 * hk], [d - 40, -60 * hk], [d + 220, -460 * hk], [d - 80, -30 * hk], [0, 0]]); // bounce height follows body size so it stays under the HUD
    var k = win(u, .05, .9) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = k - i;
    c.root.x += lerp(pts[i][0], pts[i + 1][0], f); c.root.y += lerp(pts[i][1], pts[i + 1][1], f); c.root.spin = 2520 * up(u, .05, .92); // exactly 7 turns: lands upright, no snap back
    c.root.sx *= 1 - .08 * hold(u, 0, .05, .9, .95); c.p('head').x -= 40 * hold(u, 0, .05, .9, .95) * c.rig.fs; c.p('head').sx *= 1 - .3 * hold(u, 0, .05, .9, .95); c.p('head').sy *= 1 - .3 * hold(u, 0, .05, .9, .95);
    c.legs(function (q) { q.sy *= 1 - .5 * hold(u, 0, .05, .9, .95); });
  }, [[.05, function (c) { fx(2.4, function (ctx) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1], 150, '#d9c8ff', .4); }); }],
    [.05 + .85 / 6, function (c) { hit(c, { re: 'light', dmg: 45, k: 'star', c: '#d9c8ff' }); }],
    [.05 + .85 * 2 / 6, function (c) { var p = c.center(); FX.burst(p[0], p[1], { n: 14, k: 'star', c: '#fff4a8' }); FX.shake(8); }],
    [.05 + .85 * 3 / 6, function (c) { hit(c, { re: 'light', dmg: 50, k: 'star', c: '#d9c8ff' }); }],
    [.05 + .85 * 4 / 6, function (c) { var p = c.center(); FX.burst(p[0], p[1], { n: 14, k: 'star', c: '#fff4a8' }); FX.shake(8); }],
    [.05 + .85 * 5 / 6, function (c) { FX.flash('#efe4ff', .4); hit(c, { re: 'launch', dmg: 140, crit: true, k: 'star', c: '#d9c8ff', st: 'dizzy' }); }]]);

  /* =================== 번개 =================== */
  // 26 번쩍솔 — 적 주위를 별 모양으로 날며 번개 그물을 치고 조인다
  sp('a26', '번개 그물 활공', '적 주위를 별 모양으로 활공하며 번개 그물을 치고, 그물을 한꺼번에 조여 감전시킨다', 2.7, function (c, u, St) {
    var t = T(c), p = t.center(), O = St.O || (St.O = [0, 2, 4, 1, 3, 0].map(function (i) { var a = -PI / 2 + i / 5 * PI * 2; return [p[0] + Math.cos(a) * 250, p[1] - 40 + Math.sin(a) * Math.min(200, t.height() * .75)]; })); // star height follows body size (stays under the HUD on small screens)
    var k = win(u, .08, .62) * (O.length - 1), i = Math.min(O.length - 2, Math.floor(k)), f = k - i, home = [c.x, c.y - c.height() * .5];
    var x, y; if (u < .08) { var a0 = sm(u / .08); x = lerp(home[0], O[0][0], a0); y = lerp(home[1], O[0][1], a0); } else if (u < .62) { x = lerp(O[i][0], O[i + 1][0], f); y = lerp(O[i][1], O[i + 1][1], f); } else { var a1 = up(u, .66, .85); x = lerp(O[0][0], home[0], a1); y = lerp(O[0][1], home[1], a1); }
    var q = toRoot(c, x, y); c.root.x += q[0]; c.root.y += q[1]; c.flap(-30 * hold(u, .02, .08, .8, .9)); c.root.r += 15 * Math.sin(u * 20) * hold(u, .08, .12, .6, .66);
    St.O2 = O;
  }, [[.08, function (c, St) {
    var t = T(c);
    fx(2.1, function (ctx, u) { var O = St.O2; if (!O) return; var n = Math.min(O.length - 1, win(u, 0, .7) * (O.length - 1)), sq = up(u, .78, .88), p = t.center();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - up(u, .9, 1);
      for (var j = 0; j < Math.floor(n); j++) { var a = O[j], b = O[j + 1]; a = [lerp(a[0], p[0], sq), lerp(a[1], p[1], sq)]; b = [lerp(b[0], p[0], sq), lerp(b[1], p[1], sq)];
        [[12, '#ffe14a', .4], [4, '#fff', 1]].forEach(function (L) { ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2] * (1 - up(u, .9, 1)); ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (var s = 1; s < 8; s++) ctx.lineTo(lerp(a[0], b[0], s / 8) + rnd(-12, 12), lerp(a[1], b[1], s / 8) + rnd(-12, 12)); ctx.lineTo(b[0], b[1]); ctx.stroke(); }); }
    }, false, [at(.3, function () { hit(c, { re: 'none', dmg: 25, k: 'star', c: '#ffe14a', st: 'shock', stDur: 1.8 }); }), at(.5, function () { hit(c, { re: 'none', dmg: 25, k: 'star', c: '#ffe14a' }); }), at(.7, function () { hit(c, { re: 'none', dmg: 25, k: 'star', c: '#ffe14a' }); }),
      at(.88, function () { FX.flash('#fffbd0', .6); hit(c, { re: 'launch', dmg: 140, crit: true, k: 'star', c: '#ffe14a', st: 'shock' }); })]);
  }]]);

  // 27 빛솔 — 수정 가시 다섯 개로 오망성을 그리고 빛기둥을 솟게 한다
  sp('a27', '결정 오망성', '수정 가시 다섯 개를 적 둘레에 꽂아 번개로 오망성을 그리고, 가운데서 빛기둥을 솟구치게 한다', 2.7, function (c, u) {
    c.root.sx *= 1 - .12 * hold(u, 0, .05, .25, .3); c.root.sy *= 1 - .12 * hold(u, 0, .05, .25, .3); var x = c.p('x_spikes'); x.sx *= 1 + .2 * bell(u, .05, .35); x.sy *= 1 + .2 * bell(u, .05, .35);
    c.root.x += 3 * Math.sin(u * 90) * hold(u, .4, .45, .75, .8);
  }, [[.06, function (c) {
    var t = T(c), cx = t.x, P = []; for (var i = 0; i < 5; i++) { var a = -PI / 2 + i / 5 * PI * 2; P.push([cx + Math.cos(a) * 240, GR + Math.sin(a) * 60]); }
    var src = c.bp('x_spikes'), planted = [0, 0, 0, 0, 0];
    P.forEach(function (q, i) { later(function () { FX.proj([src[0], src[1] - 40], [q[0], q[1] - 20], { dur: .35, k: 'shard', s: 18, c: '#ffd24a', c2: '#fff7c0', arc: 200, onHit: function () { planted[i] = 1; FX.burst(q[0], q[1], { n: 6, k: 'spore', c: '#ffe14a' }); } }); }, i * 60); });
    var ord = [0, 2, 4, 1, 3, 0];
    fx(2.4, function (ctx, u) {
      P.forEach(function (q, i) { if (!planted[i]) return; ctx.save(); ctx.translate(q[0], q[1]); ctx.globalAlpha = 1 - up(u, .9, 1); ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, -60); ctx.lineTo(14, 0); ctx.closePath(); ctx.fillStyle = '#ffd24a'; ctx.fill(); ctx.strokeStyle = '#fff7c0'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, 0, -30, 40, '#ffe14a', .6); ctx.restore(); });
      var n = win(u, .3, .62) * 5; ctx.globalCompositeOperation = 'lighter';
      for (var j = 0; j < Math.min(5, Math.ceil(n)); j++) { var a = P[ord[j]], b = P[ord[j + 1]], fr = Math.min(1, n - j); b = [lerp(a[0], b[0], fr), lerp(a[1], b[1], fr)];
        [[12, '#ffe14a', .4], [4, '#fff', 1]].forEach(function (L) { ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2] * (1 - up(u, .85, .95)); ctx.lineWidth = L[0]; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 30); for (var s = 1; s < 6; s++) ctx.lineTo(lerp(a[0], b[0], s / 6) + rnd(-8, 8), lerp(a[1], b[1], s / 6) - 30 + rnd(-8, 8)); ctx.lineTo(b[0], b[1] - 30); ctx.stroke(); }); }
      var pc = up(u, .7, .74) * (1 - up(u, .88, 1)); if (pc > 0) { var g = ctx.createLinearGradient(0, 0, 0, GR); g.addColorStop(0, 'rgba(255,240,140,0)'); g.addColorStop(1, 'rgba(255,250,200,.95)'); ctx.globalAlpha = pc; ctx.fillStyle = g; var w = 150 * pc; ctx.fillRect(cx - w / 2, -20, w, GR + 20); }
    }, false, [at(.38, function () { hit(c, { re: 'none', dmg: 22, k: 'star', c: '#ffe14a', st: 'shock', stDur: 1.5 }); }), at(.48, function () { hit(c, { re: 'none', dmg: 22, k: 'star', c: '#ffe14a' }); }), at(.58, function () { hit(c, { re: 'none', dmg: 22, k: 'star', c: '#ffe14a' }); }),
      at(.72, function () { FX.flash('#fffbd0', .6); hit(c, { re: 'launch', dmg: 150, crit: true, k: 'star', c: '#ffe14a' }); })]);
  }]]);

  // 28 번개콩 — 배를 북처럼 두드려 천둥 박자를 울린다
  sp('a28', '천둥 배북', '통통한 배를 북처럼 두드려 둥! 둥! 박자마다 천둥 파동이 땅을 타고 달려간다', 2.9, function (c, u) {
    var b = 0; for (var i = 0; i < 6; i++) b += bell(u, .08 + i * .1, .13 + i * .1); b += 2 * bell(u, .78, .86);
    c.root.sx *= 1 + .1 * b; c.root.sy *= 1 - .06 * b; c.root.r -= 10 * hold(u, 0, .05, .9, 1); c.p('head').r += 8 * b; c.curl(20 * Math.sin(u * 30)); c.p('x_bolts').sx *= 1 + .15 * b; c.p('x_bolts').sy *= 1 + .15 * b;
  }, [[0, function (c) {
    var t = T(c);
    for (var i = 0; i < 6; i++) (function (i) { later(function () { if (G.SFX) G.SFX.drum(); var p = c.center(); FX.ring(p[0], p[1], { c: '#ffe14a', r0: 40, r1: 160, w: 10, dur: .35 }); FX.text(p[0] + rnd(-40, 40), c.top()[1] - 20, '둥!', { c: '#fff6a0', size: 34, dur: .5 }); FX.shake(6);
      var f0 = c.feet()[0], tf = t.feet();
      fx(.35, function (ctx, u) { var x = lerp(f0, tf[0], u); ctx.save(); ctx.translate(x, GR + 6); ctx.scale(1, .3); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.stroke(); FX.glow(ctx, 0, 0, 90, '#fff6a0', .6); ctx.restore(); }, false, [at(.99, function () { hit(c, { re: 'light', dmg: 24, kb: .3, k: 'star', c: '#ffe14a', st: i === 2 ? 'shock' : null }); })]);
    }, ((.105 + i * .1) * 2.9 + .9 - .9) * 1000); })(i);
  }], [.82, function (c) {
    var t = T(c), p = c.center(); if (G.SFX) G.SFX.drum(); FX.ring(p[0], p[1], { c: '#ffe14a', r0: 40, r1: 400, w: 20, dur: .5 }); FX.text(p[0], c.top()[1] - 40, '두웅!!', { c: '#fff6a0', size: 60 }); FX.shake(18);
    FX.bolt(function () { var q = t.top(); return [q[0], -60]; }, function () { return t.center(); }, { c: '#ffe14a', w: 14, dur: .5, j: 40 }); FX.flash('#fffbd0', .6);
    hit(c, { re: 'launch', dmg: 140, crit: true, k: 'star', c: '#ffe14a', st: 'shock' });
  }]]);

  // 29 반짝뿔 — 번개가 되어 지그재그로 몇 번이고 꿰뚫는다
  sp('a29', '섬광 지그재그', '몸이 번개로 변해 적을 지그재그로 몇 번이고 꿰뚫고 돌아온다', 2.4, function (c, u, St) {
    var t = T(c), p = t.center(), d = dist(c), ky = Math.min(1, t.height() / 300);
    var pts = [[c.x, c.y - c.height() * .5], [p[0] + 280 * c.dir, p[1] - 260 * ky], [p[0] - 260 * c.dir, p[1] + 40], [p[0] + 300 * c.dir, p[1] - 40], [p[0] - 220 * c.dir, p[1] - 280 * ky], [p[0] + 260 * c.dir, p[1] + 30], [c.x, c.y - c.height() * .5]];
    var k = win(u, .1, .8) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = sm(k - i), x = lerp(pts[i][0], pts[i + 1][0], f), y = lerp(pts[i][1], pts[i + 1][1], f);
    var q = toRoot(c, x, y); c.root.x += q[0]; c.root.y += q[1]; var on = hold(u, .08, .1, .8, .85); c.tint = [1, .98, .6, .7 * on];
    c.root.r -= 20 * on; c.legs(function (L, j) { L.r += 30 * on * (j % 2 ? 1 : -1); });
    St.tr = St.tr || []; if (on > .5) { St.tr.push([c.x + c.root.x * c.dir, c.y + c.root.y]); if (St.tr.length > 7) St.tr.shift(); } else St.tr.length = 0; void d;
  }, [[.08, function (c, St) { fx(1.9, function (ctx) { var tr = St.tr || []; tr.forEach(function (q, i) { ghost(ctx, c, q[0], q[1], { c: '#ffe14a', k: .8, a: .05 + .22 * i / tr.length, add: true }); }); }); }],
    [.1 + .7 / 6 * .55, z], [.1 + .7 / 6 * 1.5, z], [.1 + .7 / 6 * 2.5, z], [.1 + .7 / 6 * 3.5, z],
    [.1 + .7 / 6 * 4.5, function (c) { FX.flash('#fffbd0', .6); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'star', c: '#ffe14a', st: 'shock' }); }]]);
  function z(c) { var p = T(c).center(); FX.bolt([p[0] - 120, p[1] - 80], [p[0] + 120, p[1] + 60], { c: '#ffe14a', w: 6, dur: .25 }); hit(c, { re: 'light', dmg: 36, kb: .4, k: 'star', c: '#ffe14a' }); }

  // 30 반짝잠자리 — 꼬마 잠자리 편대를 불러 연달아 급강하
  sp('a30', '잠자리 편대', '꼬마 번개잠자리 편대를 불러 V자로 날다가 차례로 급강하시킨다', 2.7, function (c, u) {
    c.root.y -= 50 * hold(u, 0, .1, .85, 1); c.p('head').r -= 10 * hold(u, 0, .1, .4, .5); c.flap(6 * Math.sin(u * 200));
  }, [[.03, function (c) {
    var t = T(c), N = 10, hitd = {};
    fx(2.5, function (ctx, u) { var p0 = c.center(), tc = t.center();
      for (var i = 0; i < N; i++) { var row = Math.floor((i + 1) / 2), side = i % 2 ? 1 : -1, fx0 = W / 2 - 220 * c.dir - row * 55 * c.dir, fy0 = 170 + row * 34 * side;
        var e = up(u, i * .02, .2 + i * .02), dv = win(u, .4 + i * .04, .5 + i * .04), x, y;
        x = lerp(p0[0], fx0 + Math.sin(u * 10 + i) * 10 + u * 200 * c.dir, e); y = lerp(p0[1], fy0 + Math.cos(u * 12 + i) * 8, e);
        if (dv > 0) { var dd = dv * dv; x = lerp(x, tc[0], dd); y = lerp(y, tc[1] + rnd(-20, 20), dd); }
        if (dv >= 1) continue;
        ghost(ctx, c, x, y + c.height() * .22 * .5, { s: .22, a: .95 }); ctx.save(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, x, y, 26, '#7ff0ff', .5); ctx.restore();
      }
    }, false, [function (u) { var tc = t.center(); for (var i = 0; i < N; i++) if (!hitd[i] && u >= .5 + i * .04) { hitd[i] = 1; FX.burst(tc[0], tc[1], { n: 8, k: 'star', c: '#ffe14a' }); if (i % 2) hit(c, { re: 'light', dmg: 24, kb: .3, k: 'star', c: '#ffe14a', st: i === 9 ? 'shock' : null }); } },
      at(.92, function () { FX.flash('#fffbd0', .55); var p = t.center(); boom(p[0], p[1], '#ffe14a', 1.4, 'star'); hit(c, { re: 'launch', dmg: 120, crit: true, k: 'star', c: '#ffe14a', st: 'shock' }); })]);
  }]]);

  /* =================== 용 =================== */
  // 31 구름결 — 구름 회오리로 적을 하늘 끝까지 끌어올렸다가 떨어뜨린다
  sp('a31', '구름 승천', '구름 회오리로 적을 휘감아 하늘 끝까지 끌어올렸다가, 그대로 내리꽂는다', 2.8, function (c, u) {
    c.root.y -= 140 * hold(u, .05, .3, .7, .8); c.p('head').r -= 20 * hold(u, .05, .3, .6, .7); c.wag(30, u * 20); c.p('head').r += 30 * bell(u, .66, .76);
  }, [[.08, function (c) {
    var t = T(c), f = t.feet(), Y = { v: 0 };
    vic(t, 2.3, function (tc, u) { tc.root.y -= Y.v; tc.root.spin += 900 * up(u, .05, .6); tc.root.x += 40 * Math.sin(u * 12) * hold(u, .05, .1, .55, .6); });
    fx(2.3, function (ctx, u) { var top = GR - Y.v - t.height(), fade = 1 - up(u, .62, .7);
      for (var i = 0; i < 26; i++) { var k = i / 25, y = lerp(GR, Math.min(GR - 40, top), k), a = u * 12 + k * 9, r = 120 + 40 * Math.sin(k * 6); ctx.save(); ctx.globalAlpha = fade * (.55 + .45 * Math.sin(a)); ctx.translate(f[0] + Math.cos(a) * r, y); FX.shape(ctx, 'cloud', 26 + 10 * Math.sin(k * 5), '#fdf6e6'); ctx.restore(); }
    }, false, [function (u) { Y.v = 720 * up(u, .05, .55) * (1 - up(u, .63, .68)); },
      at(.2, function () { hit(c, { re: 'none', dmg: 40, k: 'spore', c: '#e8fff6', st: 'wrap', stDur: 1 }); }), at(.4, function () { hit(c, { re: 'none', dmg: 40, k: 'spore', c: '#e8fff6' }); }),
      at(.68, function () { FX.flash('#f0fff8', .4); hit(c, { re: 'crush', dmg: 160, crit: true, k: 'spore', c: '#e8fff6', shake: 28 }); })]);
  }]]);

  // 32 산들용 — 숨을 깊이 들이쉬고 신록의 브레스를 내뿜는다
  sp('a32', '신록의 숨결', '주변 잎사귀를 빨아들여 숨을 모으고, 꽃이 피어나는 신록의 브레스를 내뿜는다', 2.6, function (c, u) {
    c.p('head').r -= 22 * hold(u, 0, .25, .3, .35); c.root.sx *= 1 + .08 * hold(u, 0, .25, .3, .35); c.p('head').r += 14 * hold(u, .32, .38, .82, .9);
    c.root.x -= 20 * hold(u, .32, .38, .82, .9); c.p('head').r += 3 * Math.sin(u * 90) * hold(u, .35, .4, .8, .85); c.flap(30 * hold(u, .32, .4, .8, .9));
  }, [[0, function (c) { fx(.8, function (ctx, u) { var m = c.mouth(); for (var i = 0; i < 18; i++) { var a = i * 2.1, r = 320 * (1 - ((u * 1.6 + i / 18) % 1)); ctx.save(); ctx.translate(m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r * .7); ctx.rotate(a + u * 9); FX.shape(ctx, 'leaf', 10, '#86e05a'); ctx.restore(); } }); }],
    [.33, function (c) {
      var t = T(c); FX.beam(function () { return c.mouth(); }, function () { return t.center(); }, { c: '#86e05a', w: 46, dur: 1.2, wave: 10 });
      fx(1.2, function (ctx, u) { var a = c.mouth(), b = t.center(); for (var i = 0; i < 16; i++) { var k = (u * 2 + i / 16) % 1, an = k * 20 + i; ctx.save(); ctx.translate(lerp(a[0], b[0], k) + 0, lerp(a[1], b[1], k) + Math.sin(an) * 50); ctx.rotate(an); FX.shape(ctx, i % 3 ? 'leaf' : 'petal', 12, i % 3 ? '#b8f08a' : '#ffb3d8'); ctx.restore(); } });
      var x0 = c.x, x1 = t.x; fx(1.8, function (ctx, u) { for (var i = 0; i < 12; i++) { var x = lerp(x0 + 60 * c.dir, x1, i / 11), g = up(u, i * .03, .15 + i * .03) * (1 - up(u, .85, 1)); if (g <= 0) continue; ctx.save(); ctx.translate(x, GR + 2); ctx.scale(g, g); ctx.fillStyle = '#4a9e3a'; ctx.fillRect(-2, -26, 4, 26); for (var p = 0; p < 5; p++) { ctx.save(); ctx.translate(0, -28); ctx.rotate(p / 5 * PI * 2); FX.shape(ctx, 'petal', 8, ['#ffb3d8', '#fff6a8', '#c8a8ff'][i % 3]); ctx.restore(); } ctx.restore(); } }, true);
    }], [.42, function (c) { hit(c, { re: 'light', dmg: 35, kb: .4, k: 'leaf' }); }], [.54, function (c) { hit(c, { re: 'light', dmg: 35, kb: .4, k: 'leaf' }); }], [.66, function (c) { hit(c, { re: 'light', dmg: 40, kb: .5, k: 'leaf', st: 'root' }); }],
    [.8, function (c) { var p = T(c).center(); FX.burst(p[0], p[1], { n: 40, k: 'petal', c: '#ffb3d8', v0: 200, v1: 600 }); FX.flash('#e8ffd0', .4); hit(c, { re: 'launch', dmg: 110, crit: true, k: 'leaf' }); }]]);

  // 33 조약용 — 자갈을 모아 땅속에서 거대한 돌주먹을 솟구치게 한다
  sp('a33', '자갈 거인 주먹', '주변 자갈을 모아 땅속에서 거대한 돌주먹을 만들어 적을 하늘로 올려친다', 2.5, function (c, u) {
    c.p('head').r -= 20 * hold(u, 0, .1, .3, .4); c.root.y -= 40 * hold(u, 0, .1, .3, .4); c.root.x += 40 * bell(u, .4, .6); c.p('head').r += 20 * bell(u, .4, .6); c.flap(30 * hold(u, 0, .1, .4, .5));
  }, [[.05, function (c) {
    var t = T(c), f = t.feet(), cols = ['#9aa0a8', '#b4b8c0', '#7c828c', '#c0c4cc', '#a9b0bc'];
    fx(.8, function (ctx, u) { for (var i = 0; i < 30; i++) { var a = i * 1.7, k = (u * 1.4 + i / 30) % 1, sx = f[0] + Math.cos(a) * 520 * (1 - k), sy = GR - 20 - Math.abs(Math.sin(a)) * 160 * (1 - k); ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + u * 10); ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, 7); ctx.fill(); ctx.restore(); } });
    var peb = []; for (var i = 0; i < 70; i++) peb.push([rnd(-105, 105), rnd(-190, 380), rnd(7, 15), cols[i % 5]]);
    fx(2.2, function (ctx, u) { var rise = up(u, .28, .38), fade = 1 - up(u, .8, .9); if (rise <= 0) return; var y = lerp(GR + 260, GR - 330, rise);
      ctx.globalAlpha = fade; ctx.save(); ctx.beginPath(); ctx.rect(-40, -40, W + 80, GR + 46); ctx.clip(); ctx.translate(f[0], y); ctx.scale(c.dir, 1);
      function sil() { ctx.beginPath(); ctx.moveTo(-80, 400); ctx.lineTo(-80, 60); ctx.quadraticCurveTo(-118, 40, -114, -40); ctx.lineTo(-112, -150);
        [-84, -30, 24, 78].forEach(function (x, k) { ctx.arc(x, -150, 27, PI, 0); }); ctx.lineTo(112, -40); ctx.quadraticCurveTo(116, 40, 80, 60); ctx.lineTo(80, 400); ctx.closePath(); }
      sil(); ctx.fillStyle = '#8f949c'; ctx.fill(); ctx.save(); sil(); ctx.clip(); peb.forEach(function (b) { ctx.fillStyle = b[3]; ctx.beginPath(); ctx.ellipse(b[0], b[1], b[2] * 1.2, b[2], b[0] * .03, 0, 7); ctx.fill(); });
      ctx.strokeStyle = 'rgba(40,40,50,.55)'; ctx.lineWidth = 6; [-57, -3, 51].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, -170); ctx.lineTo(x, -95); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(-112, -95); ctx.quadraticCurveTo(0, -80, 112, -95); ctx.stroke();
      ctx.fillStyle = '#a9b0bc'; ctx.beginPath(); ctx.ellipse(-20, -40, 80, 30, -.15, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
      sil(); ctx.strokeStyle = 'rgba(30,30,40,.8)'; ctx.lineWidth = 7; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; [-84, -30, 24, 78].forEach(function (x) { ctx.beginPath(); ctx.ellipse(x - 6, -166, 10, 5, -.3, 0, 7); ctx.fill(); });
      ctx.restore();
    }, false, [at(.33, function () { FX.burst(f[0], GR, { n: 30, k: 'rock', c: '#8a7a6a', add: false, dir: -PI / 2, spread: 1.2, v0: 300, v1: 800, g: 1200 }); FX.flash('#f0f0f0', .4); hit(c, { re: 'launch', dmg: 230, crit: true, k: 'rock', c: '#c0c8d4', shake: 28 }); }),
      at(.82, function () { FX.burst(f[0], GR - 400, { n: 40, k: 'rock', c: '#9aa0a8', add: false, g: 1200, v0: 100, v1: 400, s0: 8, s1: 18 }); })]);
  }]]);

  // 34 달무리 — 보름달을 띄워 달빛 기둥을 연달아 내리꽂는다
  sp('a34', '만월 강림', '밤하늘에 보름달을 띄우고, 달빛 기둥을 연달아 내리꽂은 뒤 달무리로 조인다', 2.7, function (c, u) {
    c.root.r -= 22 * hold(u, 0, .1, .8, .95); c.root.y -= 30 * hold(u, 0, .1, .8, .95); c.legs(function (q, i, n) { if (i >= n / 2) q.r -= 30 * hold(u, 0, .1, .8, .95); }); c.flap(30 * hold(u, 0, .1, .8, .95));
  }, [[0, function (c) {
    var t = T(c), M = [W * .5 + 180 * c.dir, 130]; night(2.7);
    fx(2.6, function (ctx, u) { var k = up(u, 0, .2), f = 1 - up(u, .9, 1), y = lerp(M[1] + 200, M[1], k); ctx.globalAlpha = f; ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, M[0], y, 220, '#e8d8ff', .6); ctx.globalCompositeOperation = 'source-over';
      var g = ctx.createRadialGradient(M[0] - 20, y - 20, 10, M[0], y, 80); g.addColorStop(0, '#fffcf0'); g.addColorStop(1, '#e0d4f0'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(M[0], y, 80, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(180,170,200,.4)'; ctx.beginPath(); ctx.arc(M[0] + 20, y - 10, 14, 0, 7); ctx.arc(M[0] - 25, y + 22, 10, 0, 7); ctx.fill(); }, true);
    [0, 1, 2, 3].forEach(function (i) { later(function () { var x = t.x + (i - 1.5) * 50; fx(.5, function (ctx, u) { var w = 70 * (1 - u * .6); ctx.globalCompositeOperation = 'lighter'; var g = ctx.createLinearGradient(0, 0, 0, GR); g.addColorStop(0, 'rgba(232,216,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); ctx.globalAlpha = 1 - u; ctx.fillStyle = g; ctx.fillRect(x - w / 2, 0, w, GR); });
      hit(c, { re: 'light', dmg: 30, kb: .3, k: 'star', c: '#e8d8ff' }); }, (.32 + i * .1) * 2.7 * 1000); });
    later(function () { var p = t.center(); fx(.5, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#e8d8ff'; ctx.lineWidth = 16 * (1 - u) + 4; ctx.beginPath(); ctx.ellipse(p[0], p[1], 300 * (1 - u) + 40, 120 * (1 - u) + 20, 0, 0, 7); ctx.stroke(); }); }, .72 * 2.7 * 1000);
    later(function () { FX.flash('#f0e8ff', .5); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'star', c: '#e8d8ff', st: 'dizzy' }); }, .8 * 2.7 * 1000);
  }]]);

  // 35 산호해룡 — 산호 가시로 적을 가두고 물살이 되어 꿰뚫는다
  sp('a35', '산호 감옥 돌진', '적 둘레에 산호 가시를 자라게 해 가두고, 거센 물살이 되어 산호째 꿰뚫는다', 2.6, function (c, u) {
    var d = dist(c) + 220; c.wag(25 * hold(u, 0, .1, .4, .45), u * 25); c.root.x += d * up(u, .45, .55) * (1 - up(u, .72, .92)); c.alpha = u > .55 && u < .72 ? 0 : 1; if (u > .72 && u < .92) c.alpha = up(u, .8, .92);
    c.root.r -= 10 * hold(u, .4, .45, .55, .6);
  }, [[.05, function (c) {
    var t = T(c), f = t.feet(), br = [];
    function grow(x, y, a, L, d) { if (d > 3) return; var x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L; br.push([x, y, x2, y2, d]); grow(x2, y2, a - .45, L * .72, d + 1); grow(x2, y2, a + .4, L * .7, d + 1); }
    for (var i = 0; i < 6; i++) grow(f[0] + (i - 2.5) * 55, GR + 4, -PI / 2 + (i - 2.5) * .18, 110, 0);
    fx(2.1, function (ctx, u) { var g = up(u, 0, .25), sh = up(u, .58, .6); if (sh >= 1) return; ctx.lineCap = 'round';
      br.forEach(function (b) { var k = cl((g * 4 - b[4])); if (k <= 0) return; ctx.strokeStyle = b[4] % 2 ? '#ff8a7a' : '#ff6a6a'; ctx.lineWidth = 16 - b[4] * 3; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(lerp(b[0], b[2], k), lerp(b[1], b[3], k)); ctx.stroke(); ctx.strokeStyle = 'rgba(255,220,200,.5)'; ctx.lineWidth = 4; ctx.stroke(); });
    }, false, [at(.25, function () { hit(c, { re: 'none', dmg: 45, k: 'drop', c: '#ff8a7a', st: 'root', stDur: 1 }); }),
      at(.58, function () { br.forEach(function (b, i) { if (i % 3 === 0) FX.burst(b[2], b[3], { n: 3, k: 'rock', c: '#ff8a7a', add: false, g: 900, v0: 150, v1: 400 }); }); })]);
  }], [.5, function (c) {
    var t = T(c), x0 = c.x, x1 = t.x + 250 * c.dir, y = t.center()[1];
    fx(.6, function (ctx, u) { var k = up(u, 0, .3), f = 1 - up(u, .5, 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f; ctx.lineCap = 'round';
      [[90, '#3aa8e0', .4], [50, '#7ff0ff', .7], [16, '#fff', 1]].forEach(function (L) { ctx.strokeStyle = L[1]; ctx.globalAlpha = L[2] * f; ctx.lineWidth = L[0]; ctx.beginPath(); for (var i = 0; i <= 20; i++) { var x = lerp(x0, lerp(x0, x1, k), i / 20); ctx.lineTo(x, y + Math.sin(i * .8 + u * 30) * 18); } ctx.stroke(); }); });
    later(function () { FX.flash('#d0f8ff', .45); hit(c, { re: 'launch', dmg: 190, crit: true, k: 'drop', c: '#7ff0ff', st: 'wet' }); }, 130);
  }]]);

  /* =================== 어둠 =================== */
  // 36 밤초롱 — 초롱 도깨비들의 행렬이 적을 지나간다
  sp('a36', '백귀야행', '초롱을 높이 들면 도깨비 초롱 행렬이 줄지어 지나가며 적을 휩쓸고, 마지막엔 왕초롱이 덮친다', 2.9, function (c, u) {
    c.curl(-30 * hold(u, 0, .1, .85, 1)); c.p('x_lantern').r += 20 * Math.sin(u * 14); c.p('head').r -= 8 * hold(u, 0, .1, .85, 1); c.root.y -= 12 * Math.abs(Math.sin(u * 14));
  }, [[0, function (c) {
    var t = T(c), N = 8, HD = {}; sky(2.9, '#2a1440', '#140a20', .7);
    function lantern(ctx, x, y, s, i, u) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(u * 20 + i) * .15);
      ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, 0, 0, 80, '#ff9a4a', .5); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.ellipse(0, 0, 34, 44, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a3a1a'; ctx.lineWidth = 3; for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(k) * 8 + 2, 44, 0, 0, 7); ctx.stroke(); }
      ctx.fillStyle = '#3a1a2a'; ctx.fillRect(-20, -50, 40, 10); ctx.fillRect(-20, 40, 40, 10); ctx.fillStyle = '#2a0a1a'; ctx.beginPath(); ctx.arc(-11, -6, 6, 0, 7); ctx.arc(11, -6, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff4a6a'; ctx.beginPath(); ctx.ellipse(0, 14, 9, 14, 0, 0, PI); ctx.fill(); ctx.restore(); }
    fx(2.7, function (ctx, u) { var tc = t.center();
      for (var i = 0; i < N; i++) { var k = win(u, .1 + i * .06, .42 + i * .06); if (k <= 0 || k >= 1) continue; var x = c.dir > 0 ? lerp(-100, W + 100, k) : lerp(W + 100, -100, k), y = tc[1] - 30 + Math.sin(k * 20 + i) * 30 - Math.abs(Math.sin(k * 30)) * 30;
        lantern(ctx, x, y, .9, i, u); }
      var kb = win(u, .66, .86); if (kb > 0 && kb < 1) { var bx = c.dir > 0 ? lerp(-260, tc[0], sm(kb)) : lerp(W + 260, tc[0], sm(kb)); lantern(ctx, bx, tc[1] - 40 + Math.sin(u * 30) * 10, 3 * (1 - up(kb, .9, 1)), 9, u); }
    }, false, [function (u) { var tc = t.center(); for (var i = 0; i < N; i++) { var k = win(u, .1 + i * .06, .42 + i * .06); if (k <= 0 || k >= 1 || HD[i]) continue; var x = c.dir > 0 ? lerp(-100, W + 100, k) : lerp(W + 100, -100, k);
        if ((x - tc[0]) * c.dir > 0) { HD[i] = 1; if (i % 2) hit(c, { re: 'light', dmg: 30, kb: .3, k: 'spore', st: i === 7 ? 'curse' : null }); } } },
      at(.86, function () { var p = t.center(); boom(p[0], p[1], '#ff9a4a', 1.5, 'flame'); FX.flash('#ffd0a0', .45); hit(c, { re: 'launch', dmg: 140, crit: true, k: 'spore', st: 'curse' }); })]);
  }]]);

  // 37 밤솔 — 꿈속 양 세기: 양들이 적을 밟고 넘어간다
  sp('a37', '양 세기 꿈나라', '꿈나라를 펼쳐 양을 한 마리, 두 마리… 세면 양들이 적을 밟고 넘어가고, 마지막엔 왕양이 떨어진다', 3, function (c, u) {
    c.p('head').r += 18 * (.6 + .4 * Math.sin(u * 8)) * hold(u, 0, .1, .85, 1); c.root.sy *= 1 + .04 * Math.sin(u * 8); c.wag(10, u * 6);
  }, [[0, function (c) {
    var t = T(c); night(3);
    fx(.6, function (ctx, u) { var m = c.mouth(); ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#e0d0ff'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(230,220,255,.25)'; ctx.beginPath(); ctx.arc(m[0] + 30 * c.dir, m[1] - 20, 20 + 40 * u, 0, 7); ctx.fill(); ctx.stroke(); });
    function sheep(ctx, x, y, s, r) { ctx.save(); ctx.translate(x, y); ctx.scale(s * c.dir, s); ctx.rotate(r);
      ctx.fillStyle = '#3a3040'; ctx.fillRect(-26, 20, 9, 30); ctx.fillRect(16, 20, 9, 30); ctx.fillStyle = '#fff';
      [[-30, 0, 26], [0, -10, 30], [30, 0, 26], [-14, 18, 24], [16, 18, 24]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 7); ctx.fill(); });
      ctx.fillStyle = '#3a3040'; ctx.beginPath(); ctx.ellipse(50, -6, 16, 20, .3, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(54, -10, 4, 0, 7); ctx.fill(); ctx.restore(); }
    var HD = {};
    fx(2.9, function (ctx, u) { var tc = t.center(), tp = t.top();
      for (var i = 0; i < 4; i++) { var k = win(u, .08 + i * .13, .3 + i * .13); if (k <= 0 || k >= 1) continue; var x = lerp(tc[0] - 360 * c.dir, tc[0] + 360 * c.dir, k), y = lerp(GR - 30, GR - 30, k) - Math.sin(k * PI) * (GR - tp[1] + 30);
        sheep(ctx, x, y, 1, Math.sin(k * PI) * .3 - .15); }
      var kb = win(u, .66, .78); if (kb > 0) { var by = lerp(-200, tp[1] + 20, kb * kb), sq = 1 - .3 * bell(u, .78, .84); if (u < .92) { ctx.save(); ctx.globalAlpha = 1 - up(u, .86, .92); ctx.translate(tc[0], by); ctx.scale(1 / sq, sq); sheep(ctx, 0, 0, 3, 0); ctx.restore(); } }
    }, false, [function (u) { var tc = t.center(), tp = t.top(); for (var i = 0; i < 4; i++) { var k = win(u, .08 + i * .13, .3 + i * .13); if (HD[i] || k <= .5) continue; HD[i] = 1;
        var x = lerp(tc[0] - 360 * c.dir, tc[0] + 360 * c.dir, k), y = GR - 30 - Math.sin(k * PI) * (GR - tp[1] + 30);
        FX.text(x, y - 70, (i + 1) + '마리', { c: '#e8e0ff', size: 30, dur: .7 }); hit(c, { re: 'light', dmg: 28, kb: .2, k: 'spore', c: '#e8e0ff', st: i === 3 ? 'sleep' : null, stDur: 1.6 }); } },
      at(.78, function () { FX.text(t.center()[0], 120, '왕양!', { c: '#fff', size: 52 }); FX.flash('#f0e8ff', .4); hit(c, { re: 'crush', dmg: 150, crit: true, k: 'spore', c: '#e8e0ff', st: 'sleep', stDur: 1.6 }); })]);
  }]]);

  // 38 달그늘 — 월식으로 무대를 어둠에 잠기게 하고 그 속에서 난도질
  sp('a38', '월식 난무', '달을 가려 무대를 어둠에 잠기게 하고, 빛나는 눈만 남긴 채 사방에서 초승달로 베어낸다', 2.6, function (c, u) {
    c.p('head').r -= 28 * hold(u, 0, .08, .15, .2); c.alpha = u > .22 && u < .8 ? 0 : 1; c.flap(20 * hold(u, 0, .08, .15, .2));
  }, [[.08, function (c) {
    var t = T(c), cuts = [];
    fx(2.2, function (ctx, u) { var d = up(u, 0, .12) * (1 - up(u, .78, .86)); ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = .84 * d; ctx.fillStyle = '#05030a'; ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height); ctx.restore();
      var mx = W / 2, my = 120; ctx.globalAlpha = d; ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, mx, my, 140, '#b37cff', .7); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.arc(mx, my, 70, 0, 7); ctx.fill(); ctx.strokeStyle = '#e8d8ff'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; cuts.forEach(function (q) { var k = (u - q.t) / .12; if (k < 0 || k > 1.6) return; var a = 1 - Math.max(0, k - .6);
        // the wolf itself flashes through the foe as a glowing afterimage on every slash
        var dk = Math.min(1, k / .7), gx = lerp(q.x - Math.cos(q.r) * 260, q.x + Math.cos(q.r) * 260, dk), gy = lerp(q.y - Math.sin(q.r) * 130, q.y + Math.sin(q.r) * 130, dk) + c.height() * .45;
        for (var g = 0; g < 3; g++) { var dg = Math.max(0, dk - g * .12); RX.ghost(ctx, c, lerp(q.x - Math.cos(q.r) * 260, q.x + Math.cos(q.r) * 260, dg), lerp(q.y - Math.sin(q.r) * 130, q.y + Math.sin(q.r) * 130, dg) + c.height() * .45, { c: '#6a4cdf', k: .9, a: a * (.5 - g * .16), add: true, dir: Math.cos(q.r) >= 0 ? 1 : -1 }); }
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.globalAlpha = a; FX.shape(ctx, 'crescent', 95 * Math.min(1, k * 2), '#c9a8ff', '#f4ecff'); ctx.restore();
        ctx.globalAlpha = a * .9; ctx.fillStyle = '#ffd84a'; ctx.beginPath(); ctx.ellipse(q.ex - 14, q.ey, 7, 4, 0, 0, 7); ctx.ellipse(q.ex + 14, q.ey, 7, 4, 0, 0, 7); ctx.fill(); });
    }, false, [0, 1, 2, 3, 4, 5].map(function (i) { return at(.18 + i * .09, function () { var p = t.center(), a = i * 2.3; cuts.push({ t: .18 + i * .09, x: p[0] + rnd(-30, 30), y: p[1] + rnd(-40, 30), r: a, ex: p[0] + Math.cos(a) * 170, ey: p[1] + Math.sin(a) * 120 }); hit(c, { re: 'light', dmg: 26, kb: .3, k: 'star', c: '#c9a8ff' }); }); }));
  }], [.82, function (c) {
    var p = T(c).center(); fx(.6, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#f4ecff'; ctx.lineCap = 'round'; ctx.lineWidth = 14 * (1 - u); var k = up(u, 0, .2); ctx.beginPath(); ctx.moveTo(p[0] - 170 * k, p[1] - 140 * k); ctx.lineTo(p[0] + 170 * k, p[1] + 140 * k); ctx.moveTo(p[0] + 170 * k, p[1] - 140 * k); ctx.lineTo(p[0] - 170 * k, p[1] + 140 * k); ctx.stroke(); });
    FX.flash('#f0e8ff', .5); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'star', c: '#c9a8ff', st: 'curse' });
  }]]);

  // 39 보랏결 — 거대한 포도송이를 던져 알알이 연쇄 폭발
  sp('a39', '포도송이 연쇄 폭발', '꼬리 끝에 거대한 포도송이를 키워 던지면, 적에게 달라붙어 알알이 연쇄로 터진다', 2.7, function (c, u) {
    c.curl(-40 * hold(u, .05, .3, .32, .36) + 60 * bell(u, .32, .45)); c.flap(30 * bell(u, .25, .45)); c.root.y -= 40 * bell(u, .25, .45); c.p('head').r -= 10 * hold(u, .05, .3, .35, .4);
  }, [[.03, function (c) {
    var t = T(c), G0 = [], st = { stuck: 0 }; for (var r = 0; r < 5; r++) for (var k = 0; k <= 4 - r; k++) G0.push([(k - (4 - r) / 2) * 26, r * 22, 0]);
    fx(2.55, function (ctx, u) {
      var tip = c.bp(c.rig.tails[c.rig.tails.length - 1], 'end'), g = up(u, 0, .25), p, tc = t.center();
      if (u < .33) p = [tip[0], tip[1] + 10]; else { var k2 = up(u, .33, .5); p = [lerp(tip[0], tc[0], k2), lerp(tip[1], tc[1] - 40, k2) - Math.sin(k2 * PI) * 200]; }
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(g * 1.6, g * 1.6); ctx.strokeStyle = '#4a7a2a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -4); ctx.stroke();
      G0.forEach(function (q, i) { if (q[2]) return; var gr = ctx.createRadialGradient(q[0] - 4, q[1] - 4, 2, q[0], q[1], 14); gr.addColorStop(0, '#c08ae8'); gr.addColorStop(1, '#5a2a8a'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q[0], q[1] + Math.sin(u * 30 + i) * (u > .5 ? 1.5 : 0), 14, 0, 7); ctx.fill(); });
      ctx.restore(); st.p = p;
    }, false, G0.map(function (q, i) { return at(.52 + i * .02, function () { q[2] = 1; var p = st.p || T(c).center(), x = p[0] + q[0] * 1.6, y = p[1] + q[1] * 1.6; FX.burst(x, y, { n: 8, k: 'drop', c: '#9a4ad0', add: false, g: 800, v0: 100, v1: 260 }); FX.shake(4); if (i % 3 === 0) hit(c, { re: 'none', dmg: 16, k: 'spore', c: '#b37cff' }); }); }).concat([
      at(.85, function () { var p = t.center(); FX.burst(p[0], p[1], { n: 50, k: 'drop', c: '#9a4ad0', add: false, g: 700, v0: 200, v1: 700, s0: 8, s1: 16 }); boom(p[0], p[1], '#b37cff', 1.3); FX.flash('#e8d0ff', .45); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'spore', c: '#b37cff', st: 'curse' }); })]));
  }]]);

  // 40 밤부엉 — 밤하늘에 거대한 눈이 떠서 노려본다
  sp('a40', '하늘의 눈', '밤하늘에 거대한 부엉이 눈이 번쩍 떠서 최면을 걸고, 두 줄기 눈빛으로 꿰뚫는다', 2.7, function (c, u) {
    c.p('head').r += 14 * Math.sin(u * PI * 6) * hold(u, 0, .05, .3, .35); c.p('head').sx *= 1 + .08 * hold(u, .3, .35, .85, .9); c.p('head').sy *= 1 + .08 * hold(u, .3, .35, .85, .9); c.flap(20 * hold(u, .6, .66, .8, .9));
  }, [[0, function (c) {
    var t = T(c), E = [[W / 2 - 150, 160], [W / 2 + 150, 160]]; night(2.7);
    fx(2.6, function (ctx, u) { var open = up(u, .08, .18) * (1 - up(u, .9, .97)), look = t.center();
      E.forEach(function (e) { ctx.save(); ctx.translate(e[0], e[1]); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, 0, 0, 180, '#ffb84a', .5 * open); ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath(); ctx.ellipse(0, 0, 120, 110 * open + .1, 0, 0, 7); ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#3a1a4a'; ctx.stroke(); ctx.save(); ctx.clip();
        var dx = cl((look[0] - e[0]) / 600) * 30, dy = cl((look[1] - e[1]) / 600) * 30; ctx.fillStyle = '#e88a1a'; ctx.beginPath(); ctx.arc(dx, dy, 70, 0, 7); ctx.fill(); ctx.fillStyle = '#140a20'; ctx.beginPath(); ctx.arc(dx, dy, 44 + 6 * Math.sin(u * 30), 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dx - 18, dy - 18, 12, 0, 7); ctx.fill(); ctx.restore(); ctx.restore(); });
      if (u > .3 && u < .62) { ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < 5; i++) { var k = ((u * 2 + i / 5) % 1), x = lerp(W / 2, look[0], k), y = lerp(200, look[1], k); ctx.save(); ctx.translate(x, y); ctx.scale(.4 + k * .8, (.4 + k * .8) * .6); ctx.rotate(u * 20); ctx.globalAlpha = 1 - k * .5; ctx.strokeStyle = i % 2 ? '#ffb84a' : '#b37cff'; ctx.lineWidth = 6; ctx.beginPath(); for (var s = 0; s < 40; s++) { var r = s * 1.5, an = s * .5; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); } ctx.stroke(); ctx.restore(); } }
    }, false, [at(.36, function () { hit(c, { re: 'none', dmg: 30, k: 'star', c: '#ffb84a', st: 'dizzy', stDur: 1.4 }); }), at(.46, function () { hit(c, { re: 'none', dmg: 30, k: 'star', c: '#ffb84a' }); }), at(.56, function () { hit(c, { re: 'none', dmg: 30, k: 'star', c: '#ffb84a' }); }),
      at(.68, function () { E.forEach(function (e) { FX.beam(e, function () { return t.center(); }, { c: '#ffb84a', w: 30, dur: .5 }); }); }),
      at(.72, function () { FX.flash('#fff0c0', .55); hit(c, { re: 'launch', dmg: 130, crit: true, k: 'star', c: '#ffb84a', st: 'dizzy' }); })]);
  }]]);
})(window);
