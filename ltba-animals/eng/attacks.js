/* 40 creature attacks: every creature has its own way of attacking (motion + effect), written as pose + events. */
(function (G) {
  'use strict';
  var FX = G.FX, PI = Math.PI;
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function win(u, a, b) { return cl((u - a) / (b - a)); }
  function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }
  var TAU2 = Math.PI * 2;
  function bell(u, a, b) { var x = win(u, a, b); return Math.sin(x * PI); }
  function up(u, a, b) { return sm(win(u, a, b)); }
  function hold(u, a, b, c, d) { return up(u, a, b) * (1 - up(u, c, d)); }
  /* body acting for moves that fire something: lean back and squash into the wind-up, snap forward (kick 1) or get
     knocked back (kick -1) with a stretch at the release, then settle. Directions follow the way the art faces. */
  function acting(c, u, w0, r, o) {
    // the root pose already lives in "facing the foe" space (+x = toward the foe); bones below it are in art space (mirrored by fs)
    o = o || {}; var f = c.rig.fs, k = o.amt == null ? 1 : o.amt, d = o.kick == null ? 1 : o.kick, H = c.rig.h || 500;
    var ant = up(u, w0, r) * (1 - up(u, r, r + .06)), rel = bell(u, r - .01, r + (o.len || .26));
    c.root.x += H * .035 * k * (-.8 * ant + d * rel);
    c.root.r += k * (-5 * ant + 5 * d * rel);
    c.root.sy *= 1 - .07 * k * ant + .05 * k * rel; c.root.sx *= 1 + .05 * k * ant - .03 * k * rel;
    if (o.lift) c.root.y -= H * .05 * k * o.lift * rel;
    c.p('head').r += f * k * (-6 * ant + 6 * d * rel);
  }
  /* a small knock-back and squash at each listed moment (rapid fire, claps, pulses) */
  function kicks(c, u, ts, amt, len) {
    var H = c.rig.h || 500, e = 0, i; len = len || .07;
    for (i = 0; i < ts.length; i++) e += bell(u, ts[i], ts[i] + len);
    c.root.x -= H * .014 * (amt || 1) * e; c.root.sy *= 1 - .035 * (amt || 1) * e; c.root.sx *= 1 + .02 * (amt || 1) * e;
  }
  /* casting layer for specials where the character mostly stands while a big effect plays:
     wind-up into the first beat, a forward gesture on each beat, a bigger flourish on the finisher, optional sway */
  function cast(c, u, o) {
    var amt = o.amt || .8, b = o.b || [], H = c.rig.h || 500, t1 = b.length ? b[0] : o.f;
    if (t1 != null) acting(c, u, Math.max(0, t1 - .16), t1, { amt: amt, len: .2, kick: o.kick || 1 });
    if (b.length > 1) kicks(c, u, b.slice(1), -amt * (o.kick || 1), .09);
    if (o.f != null && o.f !== t1) acting(c, u, o.f - .12, o.f, { amt: amt * 1.3, len: .26, lift: o.lift || 0 });
    if (o.sway) c.root.r += o.sway * Math.sin(u * PI * 6) * hold(u, .03, .1, .85, .95);
    c.root.y -= H * .008 * Math.sin(u * PI * 7) * hold(u, .02, .08, .9, 1);
  }
  function seq(a, b, n) { var o = []; for (var i = 0; i < n; i++) o.push(a + (b - a) * i / Math.max(1, n - 1)); return o; }
  var EL = { water: '#4cc8ff', fire: '#ff7a2a', grass: '#86e05a', earth: '#e0a85a', electric: '#ffe14a', ice: '#a8e8ff', dragon: '#7ff0c8', dark: '#b37cff' };
  var A = {};
  function T(c) { return c.foe; }
  function C(c) { return c.center(); }

  var RX = G.RX, hit = RX.hit, status = RX.status, later = RX.later;
  A.hit = RX.R.light; A.status = status; A.hitFn = hit;
  function gap(c) { var t = T(c); return Math.abs(t.x - c.x) - (t.width() + c.width()) * .32; }

  /* ---------------- 40 attacks ---------------- */
  var L = [];
  function def(id, name, desc, dur, pose, ev) { L.push(id); A[id] = { name: name, desc: desc, dur: dur, pose: pose, ev: ev }; }

  // 01 새싹코 (grass, anteater): sprout vine tongue lashes like a whip
  def('a01', '세 갈래 코 채찍', '긴 코가 세 갈래로 갈라져 하늘로 솟았다가, 차례로 팡! 팡! 팡! 내리친다', 1.75, function (c, u, S) {
    // the real nose stays on the face; three copies of the drawn nose peel off it, fan out upward and slam down one after another,
    // then shrink back into the nose. Each copy keeps the nose's own root and nostril tip; only its middle stretches (CR.drawStrip).
    var N = [], i;
    for (i = 0; i < 3; i++) {
      var t0 = .04 + .07 * i, sl = .42 + .09 * i, rt = .66 + .05 * i;
      var rise = up(u, t0, t0 + .22), slam = up(u, sl, sl + .06), ret = up(u, rt, rt + .18);
      N.push({
        ext: up(u, t0, t0 + .14) * (1 - ret) * (.8 + .2 * slam),
        off: (-1.55 + .5 * i) * rise * (1 - slam) + .08 * bell(u, sl + .04, sl + .14),
        sw: (34 - 26 * i) * bell(u, t0, t0 + .28) - 64 * bell(u, sl - .02, sl + .1) + 18 * bell(u, sl + .1, sl + .2),
        arch: .45 * bell(u, sl - .08, sl + .16), dy: (i - 1) * .14,
        k: up(u, t0, t0 + .05) * (1 - up(u, rt + .14, rt + .2))
      });
    }
    var sl0 = bell(u, .44, .54) + bell(u, .53, .63) + bell(u, .62, .72);
    c.p('head').r += -9 * up(u, .04, .3) * (1 - up(u, .6, .8)) + 7 * sl0; c.root.r -= 5 * up(u, .04, .3) * (1 - up(u, .6, .8)) - 4 * sl0;
    c.root.sy *= 1 - .05 * sl0; c.root.x -= 10 * hold(u, .05, .15, .7, .9); c.curl(-14 * up(u, .04, .3) * (1 - up(u, .6, .8)) + 14 * sl0);
    c.legs(function (lq, j) { lq.r += (j % 2 ? 8 : -8) * bell(u, .05, .2); });
    S.noses = N; S.strip = !!(c.rig.cutImg && c.rig.cut && c.rig.cut.strip && c.drawStrip);
  }, [[.02, function (c, S) {
    var t = T(c), Hs = [[], [], []];
    function lerpA(a, b, q) { var d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return a + d * q; }
    function line(n, R, rest, L0) {
      var M = rest.length, i, a = R[0], tc = t.center(), tg = [tc[0] - t.width() * .08 * c.dir, t.top()[1] + t.height() * (.16 + n.dy)];
      var restAng = Math.atan2(R[R.length - 1][1] - a[1], R[R.length - 1][0] - a[0]), aim = Math.atan2(tg[1] - a[1], tg[0] - a[0]) + n.off * c.dir;
      var e = Math.min(1, n.ext / .8), ang = lerpA(restAng, aim, e), full = Math.hypot(tg[0] - a[0], tg[1] - a[1]) - t.width() * .02;
      var len = Math.max(L0 * .9, L0 + (full - L0) * n.ext), v = [Math.cos(ang), Math.sin(ang)], b = [a[0] + v[0] * len, a[1] + v[1] * len];
      var bend = (n.sw || 0) * len * .006 * c.dir, cx = (a[0] + b[0]) / 2 - v[1] * bend, cy = (a[1] + b[1]) / 2 + v[0] * bend - (n.arch || 0) * len;
      var droop = 1 - e, rm = rest[(M - 1) >> 1]; cx += (rm[0] - (a[0] + b[0]) / 2) * 2 * droop; cy += (rm[1] - (a[1] + b[1]) / 2) * 2 * droop;
      var out = [], kk = n.k * n.k * (3 - 2 * n.k);
      for (i = 0; i < M; i++) { var q = i / (M - 1), wx = (1 - q) * (1 - q) * a[0] + 2 * q * (1 - q) * cx + q * q * b[0], wy = (1 - q) * (1 - q) * a[1] + 2 * q * (1 - q) * cy + q * q * b[1];
        out.push([rest[i][0] + (wx - rest[i][0]) * kk, rest[i][1] + (wy - rest[i][1]) * kk]); }
      return out;
    }
    function lines() {
      if (!S.noses) return null; c.solve(); var R = c.stripRest(), M = 28, rest = [], i, j = 0, cum = [0];
      for (i = 1; i < R.length; i++) cum.push(cum[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
      var L0 = cum[cum.length - 1];
      for (i = 0; i < M; i++) { var s0 = L0 * i / (M - 1); while (j < R.length - 2 && cum[j + 1] < s0) j++; var q = (s0 - cum[j]) / ((cum[j + 1] - cum[j]) || 1); rest.push([R[j][0] + (R[j + 1][0] - R[j][0]) * q, R[j][1] + (R[j + 1][1] - R[j][1]) * q]); }
      return S.noses.map(function (n) { return n.k > .001 ? line(n, R, rest, L0) : null; });
    }
    if (!S.strip) { S.nose = S.noses[0]; return legacyTube(c, S, t); }
    FX.custom(1.75, function (ctx) {
      var Ls = lines(); if (!Ls) return;
      for (var i = 2; i >= 0; i--) {   // the first copy is drawn on top
        var P = Ls[i], n = S.noses[i]; if (!P) continue; var H = Hs[i];
        if (H.length > 1) { ctx.save(); ctx.lineCap = 'round'; for (var k = 1; k < H.length; k++) { var f = k / H.length; ctx.globalAlpha = .45 * f; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 4 + 12 * f; ctx.beginPath(); ctx.moveTo(H[k - 1][0], H[k - 1][1]); ctx.lineTo(H[k][0], H[k][1]); ctx.stroke(); } ctx.restore(); }
        // at rest a copy sits exactly on the real nose: fade it in/out there so nothing pops
        c.drawStrip(ctx, P, { alpha: Math.min(1, n.k * 4), rootFade: .3 });
      }
    }, false, function () { var Ls = lines(); for (var i = 0; i < 3; i++) { var P = Ls && Ls[i]; if (P && S.noses[i].ext > .05) { Hs[i].push(P[P.length - 1]); if (Hs[i].length > 7) Hs[i].shift(); } else Hs[i].length = 0; } });
  }], [.06, function () { if (G.SFX) G.SFX.whoosh(); }], [.13, function () { if (G.SFX) G.SFX.whoosh(); }],
    [.48, function (c) { noseSlam(c, 0); }], [.57, function (c) { noseSlam(c, 1); }], [.66, function (c) { noseSlam(c, 2); }]]);
  function noseSlam(c, i) {
    var t = T(c), p = t.center(), tp = t.top(), y = tp[1] + t.height() * (.16 + (i - 1) * .14) + 20;
    FX.text(p[0] + (i - 1) * 40, tp[1] - 20 - i * 12, '팡!', { c: '#fff6c0', size: 46 + i * 10 });
    FX.custom(.3, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 9 * (1 - u);
      for (var k = 0; k < 7; k++) { var an = PI + k / 6 * PI, r0 = 30 + 50 * u, r1 = r0 + 50 * (1 - u); ctx.beginPath(); ctx.moveTo(p[0] + Math.cos(an) * r0, y + Math.sin(an) * r0 * .6); ctx.lineTo(p[0] + Math.cos(an) * r1, y + Math.sin(an) * r1 * .6); ctx.stroke(); } });
    FX.burst(p[0], y, { n: 10, k: 'leaf', c: '#86e05a', v0: 120, v1: 360 });
    hit(c, i < 2 ? { re: 'light', k: 'leaf', c: '#86e05a', dmg: [30, 28][i], kb: .3, shake: 8 } : { re: 'down', k: 'leaf', c: '#86e05a', dmg: 40, big: 1.3, shake: 16 });
  }
  // older renderer without the nose strip (standalone demo with a stale engine): a plain rubbery tube
  function legacyTube(c, S, t) {
    FX.custom(1.5, function (ctx) {
      var n = S.nose; if (!n || n.ext <= .02) return; c.solve();
      var a = c.at('head', 124, 362), tc = t.center(), tg = [tc[0] - t.width() * .08 * c.dir, t.top()[1] + t.height() * .16];
      var ang = Math.atan2(tg[1] - a[1], tg[0] - a[0]) + n.off * c.dir, len = Math.max(20, (Math.hypot(tg[0] - a[0], tg[1] - a[1]) - t.width() * .05) * n.ext);
      ctx.strokeStyle = '#5e3a2c'; ctx.lineCap = 'round'; ctx.lineWidth = 92 * c.s; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len); ctx.stroke();
      ctx.strokeStyle = '#efcfb4'; ctx.lineWidth = 84 * c.s; ctx.stroke();
    });
  }

  // 02 이끼뿔 (grass, goat): stamps — roots burst out of the ground under the foe
  def('a02', '뿌리 솟구침', '앞발로 땅을 구르면 적 발밑에서 뿌리가 솟는다', 1.6, function (c, u) {
    c.root.r -= 12 * hold(u, .05, .3, .38, .48); c.root.y -= 26 * hold(u, .05, .3, .38, .48); c.p('head').r -= 10 * bell(u, .05, .5);
    c.legs(function (q, i, n) { if (i >= n / 2) q.r -= 30 * hold(u, .05, .3, .38, .45); });
    c.root.sy *= 1 - .1 * bell(u, .42, .56);
  }, [[.45, function (c) { var f = c.feet(); FX.burst(f[0] + 40, f[1], { n: 16, k: 'rock', c: '#8a6a44', add: false, dir: -PI / 2, spread: 1, g: 900, v0: 200, v1: 420 }); FX.shake(10);
    var t = T(c), n = 0; FX.custom(.5, function () {}, false, function (dt, e) { var k = e.t / .5 * 6 | 0; if (k > n) { n = k; var x = FX.lerp(f[0] + 60 * c.dir, t.x, k / 6); FX.burst(x, t.y, { n: 5, k: 'leaf', c: '#6fbf4a', dir: -PI / 2, spread: .6, g: 700 }); } }); }],
    [.72, function (c) { hit(c, { st: 'root', kb: .4, k: 'leaf', shake: 12 }); }]]);

  // 03 꽃집이 (grass, slug): the flower blooms and fires a pollen cannon
  def('a03', '꽃봉오리 대포', '등의 꽃이 활짝 피며 꽃가루 포탄을 쏜다', 1.6, function (c, u) {
    acting(c, u, .1, .42, { kick: -1, amt: 1.1, len: .3 });   // the bud cannon kicks back on firing
    var x = c.p('x_flower'); x.sx *= 1 + .14 * hold(u, .05, .35, .45, .6); x.sy *= 1 + .18 * hold(u, .05, .35, .45, .6); x.r -= 10 * hold(u, .05, .35, .45, .6);
    c.root.x -= 22 * bell(u, .42, .7); c.root.sy *= 1 - .08 * hold(u, .05, .35, .42, .5); c.p('head').r += 8 * bell(u, 0, .4);
  }, [[.1, function (c) { var p = c.bp('x_flower'); FX.burst(p[0], p[1] - 80, { n: 14, k: 'petal', c: '#ffb3d8', v0: 30, v1: 120, l0: .6, l1: 1 }); }],
    [.42, function (c) { var p = c.bp('x_flower'), t = T(c); FX.burst(p[0], p[1] - 70, { n: 20, k: 'petal', c: '#ff9ccc', dir: c.dir > 0 ? -.4 : PI + .4, spread: .5 });
      FX.proj([p[0], p[1] - 70], function () { return t.center(); }, { dur: .4, k: 'spore', s: 26, c: '#ffd0ea', c2: '#fff6a8', arc: 60, every: .9, pk: 'petal', onHit: function () { hit(c, { k: 'petal', c: '#ff9ccc', big: 1.4 }); } }); }]]);

  // 04 도토담 (grass, red panda): throws its giant leaf like a boomerang (hits twice)
  def('a04', '잎방패 부메랑', '커다란 잎을 부메랑처럼 던져 두 번 벤다', 1.9, function (c, u) {
    var x = c.p('x_leaf'); x.r -= 40 * hold(u, .05, .25, .3, .34); x.x -= 20 * hold(u, .05, .25, .3, .34);
    c.root.r += 6 * bell(u, .25, .45); if (u > .33 && u < .812) c.hide.x_leaf = 0; // the leaf flies as its own clean cut-out meanwhile
    c.p('x_arm').r -= 50 * bell(u, .2, .45); c.p('head').r -= 6 * bell(u, .3, .9); c.p('x_arm').r += 14 * bell(u, .76, .86);
  }, [[.33, function (c) {
    var t = T(c), p0 = c.partPose && c.partPose(), rig = c.rig;
    if (!p0 || !c.rig.cutImg) { var s0 = c.bp('x_leaf'); p0 = { x: s0[0], y: s0[1], r: 0 }; }
    // drawn behind the panda while it is close to its back (leaving / landing), in front of everything in flight
    function leaf(under) { return function (ctx, u) {
      if (under !== (u < .07 || u > .93)) return;
      // out along a wide arc past the foe and back onto the panda's back, spinning a whole number of turns
      var home = (c.partPose && c.partPose()) || p0, tc = t.center(), dx = tc[0] - home.x, a = u * PI * 2;
      var x = home.x + dx / 2 - Math.cos(a) * Math.abs(dx) / 2 * Math.sign(dx || 1), y = home.y - Math.sin(a) * 110;
      var spin = home.r + c.dir * PI * 2 * 5 * (u * u * (3 - 2 * u));
      if (!c.drawPart(ctx, x, y, spin, 1)) { var bb = [8, 86, 330, 572]; ctx.translate(x, y); ctx.rotate(spin); ctx.scale(c.s * rig.fs * c.dir, c.s); ctx.drawImage(rig.img, bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1], -(bb[2] - bb[0]) / 2, -(bb[3] - bb[1]) / 2, bb[2] - bb[0], bb[3] - bb[1]); }
    }; }
    FX.custom(.925, leaf(false)); FX.custom(.925, leaf(true), true);
  }], [.55, function (c) { hit(c, { k: 'leaf', dmg: 34, kb: .6 }); }], [.66, function (c) { hit(c, { k: 'leaf', dmg: 31, kb: .6 }); }],
    [.812, function (c) { var q = c.partPose && c.partPose(); if (q) FX.burst(q.x, q.y, { n: 8, k: 'leaf', c: '#86e05a', v0: 60, v1: 160 }); }]]);

  // 05 이끼게 (grass, hermit crab): snaps both claws to fire moss-spore bubbles in a scissor pattern
  def('a05', '집게 포자 가위', '두 집게를 번갈아 딱딱 쳐서 이끼 포자를 X자로 쏜다', 1.6, function (c, u) {
    acting(c, u, .04, .2, { amt: .7 }); kicks(c, u, seq(.22, .78, 6), .9, .06); c.root.y -= (c.rig.h || 500) * .012 * Math.abs(Math.sin(u * PI * 6)) * hold(u, .1, .2, .8, .9);
    c.p('x_clawA').r -= 26 * Math.max(0, Math.sin(u * PI * 6)) * hold(u, .1, .2, .8, .9); c.p('x_clawB').r += 26 * Math.max(0, Math.sin(u * PI * 6 + 1.5)) * hold(u, .1, .2, .8, .9);
    c.p('x_shell').r += 4 * Math.sin(u * 40) * hold(u, .1, .2, .8, .9); c.root.x += 8 * Math.sin(u * PI * 6);
  }, [.2, .36, .52, .68].map(function (t0, i) { return [t0, function (c) {
    var src = c.bp(i % 2 ? 'x_clawA' : 'x_clawB', 'end'), t = T(c);
    FX.proj(src, function () { var p = t.center(); return [p[0], p[1] + (i % 2 ? -40 : 40)]; }, { dur: .35, k: 'bubble', s: 16, c: '#8fe06a', wave: i % 2 ? 40 : -40, waveN: 1, onHit: function () { hit(c, { k: 'spore', c: '#9fe06a', dmg: 22, kb: .3 }); } });
  }]; }));

  // 06 물방울이 (water, seal): balances a bubble on the nose, juggles it and spikes it
  def('a06', '물방울 스파이크', '코끝 물방울을 튕겨 올렸다가 꼬리로 내리꽂는다', 1.8, function (c, u) {
    c.p('head').r -= 22 * bell(u, .05, .4); c.root.y -= 60 * bell(u, .35, .7); c.root.r += 30 * bell(u, .45, .7);
    c.curl(-30 * bell(u, .35, .55) + 40 * bell(u, .55, .7)); c.root.sy *= 1 + .1 * bell(u, .3, .4) - .12 * bell(u, .72, .85);
  }, [[.08, function (c) { var p0 = c.mouth(); FX.custom(.55, function (ctx, u) { var p = c.mouth(); ctx.translate(p[0], p[1] - 40 - 200 * Math.sin(u * PI) * (u < .5 ? 1 : 1)); FX.shape(ctx, 'bubble', 26, '#4cc8ff'); }); void p0; }],
    [.58, function (c) { var p = c.top(), t = T(c); FX.proj([p[0], p[1] - 120], function () { return t.center(); }, { dur: .22, k: 'bubble', s: 28, c: '#4cc8ff', onHit: function () { hit(c, { k: 'drop', c: '#4cc8ff', st: 'wet', big: 1.3, crit: true, dmg: 92 }); } }); }]]);

  // 07 파도밤 (water, otter): summons a wave and surfs it in, shell shield first
  def('a07', '조개 서핑', '파도를 불러 조개방패를 앞세우고 파도를 타고 들이받는다', 1.8, function (c, u) {
    var g = gap(c); c.root.x += g * hold(u, .25, .5, .62, .85); c.root.y -= 40 * hold(u, .2, .35, .62, .8); c.root.r -= 12 * hold(u, .2, .35, .62, .8);
    c.p('x_shield').r -= 25 * hold(u, .2, .4, .6, .8); c.p('x_arm').r -= 30 * hold(u, .2, .4, .6, .8);
  }, [[.2, function (c) { FX.custom(.7, function (ctx, u) {
    var f = c.feet(), w = 260 * Math.sin(Math.min(1, u * 1.4) * PI / 2), h = 120 * (1 - Math.max(0, u - .7) / .3);
    ctx.globalAlpha = .85; ctx.fillStyle = '#3aa8e0'; ctx.beginPath(); ctx.moveTo(f[0] - w * c.dir, f[1] + 6);
    ctx.quadraticCurveTo(f[0] - w * .2 * c.dir, f[1] - h * 1.2, f[0] + 90 * c.dir, f[1] - h * .5); ctx.quadraticCurveTo(f[0] + 40 * c.dir, f[1] - h * .2, f[0] + 120 * c.dir, f[1] + 6); ctx.fill();
    ctx.strokeStyle = '#d9f6ff'; ctx.lineWidth = 6; ctx.stroke(); }, true); }],
    [.5, function (c) { hit(c, { k: 'drop', st: 'wet', kb: 1.5, shake: 14 }); }]]);

  // 08 빗방울 (water, frog): croaks up a rain cloud above the foe
  def('a08', '먹구름 개굴', '목을 부풀려 개굴! 적 머리 위에 먹구름을 불러 장대비를 쏟는다', 2, function (c, u) {
    c.p('head').r -= 18 * hold(u, .05, .25, .3, .4); c.root.sy *= 1 + .1 * hold(u, .05, .25, .3, .4); c.p('x_cape').r -= 10 * bell(u, .1, .4);
    c.root.y -= 30 * bell(u, .3, .45);
  }, [[.3, function (c) { var t = T(c);
    FX.custom(1.3, function (ctx, u) { var p = t.top(), f = u < .15 ? u / .15 : u > .85 ? (1 - u) / .15 : 1; ctx.globalAlpha = f;
      ctx.translate(p[0], p[1] - 90); FX.shape(ctx, 'cloud', 110, '#5d6680'); ctx.globalAlpha = f * .6; ctx.translate(0, -12); FX.shape(ctx, 'cloud', 80, '#7d88a8');
      ctx.globalAlpha = f; for (var i = 0; i < 14; i++) { var ph = (u * 4 + i / 14) % 1; ctx.strokeStyle = '#8fe0ff'; ctx.lineWidth = 3; ctx.beginPath(); var x = (i / 13 - .5) * 180; ctx.moveTo(x, 20 + ph * 220); ctx.lineTo(x - 6, 50 + ph * 220); ctx.stroke(); } });
  }], [.5, function (c) { hit(c, { k: 'drop', dmg: 28, kb: .2, st: 'wet' }); }], [.65, function (c) { hit(c, { k: 'drop', dmg: 26, kb: .2 }); }], [.8, function (c) { hit(c, { k: 'drop', dmg: 30, kb: .3 }); }]]);

  // 09 물비단 (water, manatee): the shell on its head opens and fires a pearl
  def('a09', '진주 저격', '머리 위 조개가 열리며 진주를 조준 사격한다', 1.4, function (c, u) {
    c.p('head').r += 10 * hold(u, .05, .3, .42, .5); c.root.x -= 30 * bell(u, .42, .7); c.curl(-20 * bell(u, .4, .7)); c.root.sx *= 1 + .05 * bell(u, .4, .5);
  }, [[.1, function (c) { var p = c.top(); FX.glowAt(function () { var q = c.top(); return [q[0] - 10, q[1] + 30]; }, null, { r: 70, c: '#bfefff', dur: .5, grow: 1 }); void p; }],
    [.42, function (c) { var p = c.top(), t = T(c); FX.proj([p[0], p[1] + 30], function () { return t.center(); }, { dur: .18, k: 'pearl', s: 13, c: '#bfefff', trail: 14, onHit: function () { hit(c, { k: 'pearl', c: '#e9fbff', crit: true, dmg: 88 }); } }); FX.shake(6); }]]);

  // 10 푸른해마 (water, seahorse): high-pressure snout jet with recoil
  def('a10', '주둥이 물대포', '주둥이로 고압 물줄기를 뿜고 반동에 밀려난다', 1.7, function (c, u) {
    c.root.sy *= 1 - .1 * hold(u, .05, .25, .3, .35); c.root.x -= 40 * hold(u, .3, .4, .75, .95); c.root.r -= 8 * hold(u, .3, .4, .75, .95);
    c.p('head').r += 6 * Math.sin(u * 80) * hold(u, .3, .35, .75, .8); c.curl(15 * hold(u, .3, .4, .75, .9)); c.flap(20 * Math.sin(u * 50));
  }, [[.3, function (c) { var t = T(c); FX.beam(function () { return c.mouth(); }, function () { return t.center(); }, { c: '#4cc8ff', w: 26, dur: .75, wave: 6 }); }],
    [.42, function (c) { hit(c, { k: 'drop', dmg: 35, kb: .7, st: 'wet' }); }], [.62, function (c) { hit(c, { k: 'drop', dmg: 38, kb: .9 }); }]]);

  // 11 불씨갑옷 (fire, armadillo): curls into a fire wheel and rolls through
  def('a11', '불바퀴 구르기', '몸을 말아 불바퀴가 되어 굴러가 들이받는다', 1.8, function (c, u) {
    var g = gap(c) + 40; c.root.sx *= 1 - .18 * hold(u, .05, .2, .78, .9); c.root.sy *= 1 - .1 * hold(u, .05, .2, .78, .9);
    c.root.spin = 720 * up(u, .2, .75); c.root.x += g * hold(u, .25, .55, .65, .9); c.root.y -= 30 * bell(u, .6, .8);
    c.p('head').r += 30 * hold(u, .05, .2, .78, .9);
  }, [[.22, function (c) { FX.custom(.6, function (ctx, u) { var p = c.center(); ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1], 150, '#ff7a2a', .5); }); }],
    [.25, function (c) { var n = 0; FX.custom(.5, function () {}, false, function (dt, e) { var k = e.t / .5 * 10 | 0; if (k > n) { n = k; var f = c.feet(); FX.burst(f[0], f[1] - 10, { n: 3, k: 'flame', c: '#ff7a2a', c2: '#ffd27a', dir: -PI / 2, spread: .7, v0: 60, v1: 160 }); } }); }],
    [.55, function (c) { hit(c, { k: 'flame', st: 'burn', kb: 1.6, shake: 14 }); }]]);

  // 12 잿불뿔 (fire, boar): the lava back erupts like a volcano, lava rocks rain down
  def('a12', '등짝 화산', '등의 용암바위가 분화해 불덩이가 쏟아진다', 2, function (c, u) {
    c.root.sy *= 1 - .12 * hold(u, .05, .25, .3, .35) + .1 * bell(u, .3, .45); c.root.x += 6 * Math.sin(u * 70) * hold(u, .1, .15, .3, .35);
    c.p('head').r += 12 * hold(u, .05, .25, .4, .6); c.curl(-25 * bell(u, .3, .6));
  }, [[.32, function (c) { var p = c.top(), t = T(c); FX.burst(p[0], p[1], { n: 34, k: 'flame', c: '#ff5a1a', c2: '#ffc060', dir: -PI / 2, spread: .6, v0: 280, v1: 620, g: 600, s0: 8, s1: 18 }); FX.shake(10);
    FX.custom(.5, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0], p[1] - 30, 150 * (1 - u * .5), '#ff7a20', .8 * (1 - u)); ctx.globalAlpha = 1 - u; ctx.fillStyle = '#ffd070';
      ctx.beginPath(); ctx.moveTo(p[0] - 26, p[1]); ctx.quadraticCurveTo(p[0], p[1] - 220 * Math.sin(Math.min(1, u * 2.5) * PI / 2), p[0] + 26, p[1]); ctx.fill(); });
    for (var i = 0; i < 5; i++) (function (i) { later(function () { FX.proj([p[0], p[1]], function () { var q = t.center(); return [q[0] + (i - 2) * 30, q[1] + 10]; }, { dur: .6, k: 'rock', s: 22 + i * 3, c: '#3a2a2a', arc: 105 + i * 16, add: false, every: .9, pk: 'flame', spin: 6 + i, onHit: function () { hit(c, { k: 'flame', dmg: 20, kb: .3, st: i === 4 ? 'burn' : null, shake: 6 }); } }); }, i * 90); })(i); }]]);

  // 13 홍염깃 (fire, hoopoe): fans its crest and fires a volley of flame feathers
  def('a13', '깃털 불화살', '볏을 활짝 펴고 불깃털을 연달아 쏜다', 1.6, function (c, u) {
    acting(c, u, .05, .3, { amt: 1.1, len: .2 }); kicks(c, u, seq(.32, .66, 5), .8, .06);
    c.p('head').r -= 14 * hold(u, .05, .25, .7, .85); c.p('head').sy *= 1 + .1 * hold(u, .05, .25, .7, .85); c.flap(30 * hold(u, .1, .3, .7, .85));
    c.root.x -= 6 * Math.sin(u * 60) * hold(u, .3, .35, .65, .7); c.curl(-20 * hold(u, .1, .3, .7, .85));
  }, [.3, .38, .46, .54, .62].map(function (t0, i) { return [t0, function (c) { var p = c.mouth(), t = T(c);
    FX.proj([p[0], p[1] - 40], function () { var q = t.center(); return [q[0], q[1] + (i - 2) * 22]; }, { dur: .26, k: 'feather', s: 18, c: '#ff8a3a', c2: '#ffe0a0', onHit: function () { hit(c, { k: 'flame', dmg: 16, kb: .25, st: i === 4 ? 'burn' : null }); } }); }]; }));

  // 14 노을발 (fire, lynx): spin with the flame tail — a ring of fire flies out
  def('a14', '불꼬리 회전베기', '제자리에서 한 바퀴 돌며 불꼬리로 불의 고리를 날린다', 1.6, function (c, u) {
    // a real forward somersault in the air instead of squeezing the body flat
    c.root.y -= 110 * bell(u, .14, .62); c.root.spin += 360 * up(u, .2, .52);
    c.root.sy *= 1 - .12 * bell(u, .06, .16) - .12 * bell(u, .6, .7); c.root.sx *= 1 + .06 * bell(u, .06, .16);
    c.curl(-14 * hold(u, .15, .25, .5, .6)); c.p('head').r -= 8 * hold(u, .15, .25, .5, .6);
    c.legs(function (q, i, n) { q.r += (i < n / 2 ? 18 : -18) * hold(u, .18, .26, .48, .56); });
  }, [[.2, function (c) { var tl = c.rig.tails[c.rig.tails.length - 1];
    FX.custom(.55, function () {}, false, function () { var p = c.bp(tl, 'end'); FX.burst(p[0], p[1], { n: 3, k: 'flame', c: '#ff7a2a', c2: '#ffe0a0', v0: 20, v1: 90, l0: .35, l1: .6, s0: 8, s1: 14 }); }); }],
    [.38, function (c) { var p = c.center(), t = T(c);
    FX.proj([p[0], p[1]], function () { return t.center(); }, { dur: .35, k: 'ring', s: 46, c: '#ff8a3a', grow: 1.4, every: 1, pk: 'flame', onHit: function () { hit(c, { k: 'flame', st: 'burn', big: 1.3 }); } }); }]]);

  // 15 노을나비 (fire, butterfly): sprinkles glowing wing-scales that ignite together
  def('a15', '인분 점화', '날갯짓으로 빛나는 인분을 뿌리고, 한꺼번에 불붙여 터뜨린다', 2, function (c, u) {
    c.flap(40 * Math.sin(u * PI * 10) * hold(u, .05, .1, .5, .6)); c.root.y -= 30 * hold(u, .05, .2, .6, .8); c.root.x += 20 * hold(u, .1, .3, .6, .8);
    c.flap(-30 * bell(u, .62, .75));
  }, [[.12, function (c) { var t = T(c), dots = [];
    for (var i = 0; i < 18; i++) dots.push([FX.rnd(-1, 1), FX.rnd(-1, 1), FX.rnd(0, .3)]);
    FX.custom(1.2, function (ctx, u) { var a = c.center(), b = t.center(); ctx.globalCompositeOperation = 'lighter';
      dots.forEach(function (d) { var k = sm((u - d[2]) / .5); var x = FX.lerp(a[0], b[0] + d[0] * 70, k), y = FX.lerp(a[1], b[1] + d[1] * 70, k) + Math.sin(u * 9 + d[0] * 5) * 12;
        if (u > .62) { FX.glow(ctx, x, y, 30 * (1 - (u - .62) / .38) + 8, '#ff7a2a', .9); } else FX.glow(ctx, x, y, 9, '#ffd27a', .9); }); });
  }], [.66, function (c) { var p = T(c).center(); FX.burst(p[0], p[1], { n: 30, k: 'flame', c: '#ff7a2a', c2: '#ffe0a0', v0: 200, v1: 500 }); FX.flash('#ffb060', .4); hit(c, { k: 'flame', st: 'burn', big: 1.5, crit: true, dmg: 95, shake: 14 }); }]]);

  // 16 수정깃 (ice, crystal owl): crystal feathers fall from above like icicle rain
  def('a16', '수정 깃털비', '날개를 크게 쳐 올려 적 머리 위로 수정 깃털을 쏟아붓는다', 1.9, function (c, u) {
    c.flap(45 * bell(u, .05, .3) - 20 * bell(u, .3, .45)); c.root.y -= 40 * bell(u, .05, .45); c.p('head').r -= 12 * bell(u, .05, .4);
  }, [[.32, function (c) { var t = T(c);
    for (var i = 0; i < 9; i++) (function (i) { later(function () { var p = t.center(), x = p[0] + (i - 4) * 22 + FX.rnd(-10, 10);
      FX.proj([x + 60, p[1] - 330], [x, p[1] + FX.rnd(-30, 30)], { dur: .42, k: 'shard', s: 24, trail: 10, c: '#c9b8ff', c2: '#f0f8ff', onHit: function () { if (i % 3 === 2) hit(c, { k: 'shard', c: '#c9e8ff', dmg: 24, kb: .2, st: i === 8 ? 'freeze' : null }); else FX.burst(x, p[1], { n: 5, k: 'shard', c: '#c9e8ff', s0: 3, s1: 6 }); } }); }, i * 70); })(i); }]]);

  // 17 눈송실 (ice, bunny): kicks a snowball that grows as it rolls
  def('a17', '눈덩이 뒷발차기', '뒷발로 눈덩이를 차서 굴리면 점점 커지며 부딪힌다', 1.7, function (c, u) {
    c.root.r -= 18 * hold(u, .05, .2, .3, .45); c.root.x -= 10 * bell(u, .05, .3);
    c.legs(function (q, i, n) { if (i < n / 2 + .5) q.r -= 60 * hold(u, .15, .27, .32, .45); });
    c.p('head').r += 10 * bell(u, .2, .4);
  }, [[.28, function (c) { var f = c.feet(), t = T(c), k0 = 0;
    FX.proj([f[0] - 30 * c.dir, f[1] - 18], function () { var q = t.feet(); return [q[0], q[1] - 40]; }, { dur: .5, k: 'snow', s: 16, grow: 3.2, spin: 12, add: false, c: '#fff', onHit: function (e) { void k0; void e; hit(c, { k: 'flake', c: '#e6f6ff', st: 'freeze', big: 1.3 }); } }); }]]);

  // 18 서리발 (ice, winged lion): frost breath cone, the foe freezes in an ice block
  def('a18', '서리 숨결', '숨을 크게 들이쉬고 냉기를 뿜어 얼음 덩어리에 가둔다', 1.9, function (c, u) {
    acting(c, u, .05, .4, { amt: 1.2, len: .45, lift: -.3 }); c.root.y -= (c.rig.h || 500) * .03 * hold(u, .08, .35, .38, .45);   // breathe in (rise), then lean into the frost breath
    c.root.sx *= 1 + .06 * hold(u, .05, .3, .35, .4); c.p('head').r -= 14 * hold(u, .05, .3, .35, .45); c.p('head').r += 12 * hold(u, .38, .45, .75, .9);
    c.flap(20 * hold(u, .35, .45, .75, .9)); c.wag(15, u * 20);
  }, [[.05, function (c) { FX.custom(.5, function (ctx, u) { var m = c.mouth(); ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < 8; i++) { var a = i / 8 * PI * 2, r = 90 * (1 - u); FX.glow(ctx, m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, 8, '#cfefff', .8); } }); }],
    [.4, function (c) { var t = T(c); FX.custom(.6, function (ctx, u) { var a = c.mouth(), b = t.center(); ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 26; i++) { var k = ((u * 2.2 + i / 26) % 1), sp = 70 * k; FX.glow(ctx, FX.lerp(a[0], b[0], k) + FX.rnd(-sp, sp) * .3, FX.lerp(a[1], b[1], k) + FX.rnd(-sp, sp), 18 + 30 * k, '#bfe8ff', .35); } }); }],
    [.62, function (c) { hit(c, { k: 'flake', st: 'freeze', stDur: 1.6, kb: .3, c: '#bfe8ff' }); }]]);

  // 19 얼음결 (ice, yak): rings its bell — frozen sound waves
  def('a19', '얼음 방울 파동', '목의 방울을 크게 흔들어 얼어붙는 소리 파동을 보낸다', 1.8, function (c, u) {
    acting(c, u, .04, .18, { amt: .7 }); kicks(c, u, seq(.2, .66, 5), .7, .07); c.root.y -= (c.rig.h || 500) * .015 * Math.abs(Math.sin(u * PI * 8)) * hold(u, .1, .2, .6, .7);
    var s = Math.sin(u * PI * 8) * hold(u, .1, .2, .6, .7); c.p('head').r += 12 * s; c.p('x_bell').r += 35 * s; c.root.x += 6 * s;
    c.root.sy *= 1 - .05 * Math.abs(s);
  }, [.2, .32, .44, .56].map(function (t0, i) { return [t0, function (c) { var p = c.bp('x_bell', 'end'), t = T(c);
    FX.proj(p, function () { return t.center(); }, { dur: .5, k: 'ring', s: 22, grow: 3, c: '#bfe8ff', onHit: function () { if (i === 3) hit(c, { k: 'flake', st: 'freeze', c: '#bfe8ff' }); else { var q = t.center(); FX.burst(q[0], q[1], { n: 6, k: 'flake', c: '#e6f6ff' }); } } }); }]; }));

  // 20 서리펭 (ice, penguin): belly slide on a self-made ice path
  def('a20', '배 썰매 돌진', '앞에 얼음길을 깔고 배로 미끄러져 들이받는다', 1.7, function (c, u) {
    var g = gap(c) + 30; c.root.r += 70 * hold(u, .12, .28, .62, .85); c.root.y += 10 * hold(u, .12, .28, .62, .85);
    c.root.x += g * hold(u, .25, .55, .66, .92); c.flap(-30 * hold(u, .12, .28, .62, .85));
  }, [[.15, function (c) { var f = c.feet(), t = T(c); FX.custom(1, function (ctx, u) { var x1 = FX.lerp(f[0], t.x, Math.min(1, u * 3)); ctx.globalAlpha = (1 - u) * .9; ctx.fillStyle = '#d6f2ff'; ctx.fillRect(Math.min(f[0], x1), f[1] - 6, Math.abs(x1 - f[0]), 12); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.min(f[0], x1), f[1] - 6, Math.abs(x1 - f[0]), 3); }, true); }],
    [.55, function (c) { hit(c, { k: 'flake', kb: 1.8, shake: 14, c: '#bfe8ff' }); }]]);

  // 21 모래콩 (earth, jerboa): flings an acorn from its backpack that bounces three times
  def('a21', '도토리 3단 튕기기', '배낭에서 도토리를 꺼내 던지면 세 번 튕기며 맞힌다', 1.9, function (c, u) {
    c.p('x_pack').r += 20 * bell(u, .05, .25); c.p('head').r -= 10 * bell(u, .15, .35); c.root.r -= 10 * bell(u, .2, .4); c.wag(20, u * 30);
    c.root.y -= 25 * bell(u, .2, .4);
  }, [[.3, function (c) { var p = c.mouth(), t = T(c), f = t.feet(), n = 0;
    var hops = [[p[0], p[1]], [FX.lerp(p[0], f[0], .45), f[1] - 20], [FX.lerp(p[0], f[0], .75), f[1] - 20], [f[0], f[1] - 60]];
    function hop(i) { if (i >= 3) return; FX.proj(hops[i], hops[i + 1], { dur: [.34, .28, .26][i], k: 'acorn', s: 22, arc: [150, 95, 70][i], add: false, spin: 15, onHit: function () { n++; var q = hops[i + 1]; FX.burst(q[0], q[1], { n: 6, k: 'rock', c: '#c9a070', add: false, g: 600 }); if (i === 2) hit(c, { k: 'rock', c: '#e0a85a', st: 'dizzy' }); else hop(i + 1); } }); }
    hop(0); }]]);

  // 22 돌담곰 (earth, winged bear): flies up and body-slams the ground — a rock wave runs at the foe
  def('a22', '하늘 엉덩방아', '날아올랐다가 엉덩방아를 찧어 바위 파도를 보낸다', 1.9, function (c, u) {
    c.root.y -= 160 * up(u, .05, .35) * (1 - up(u, .45, .55)); c.flap(40 * Math.sin(u * PI * 10) * hold(u, .05, .1, .4, .45));
    c.root.sy *= 1 - .2 * bell(u, .54, .7); c.root.sx *= 1 + .14 * bell(u, .54, .7); c.root.r -= 10 * hold(u, .3, .45, .55, .6);
  }, [[.55, function (c) { var f = c.feet(), t = T(c); FX.shake(16); FX.ring(f[0], f[1], { c: '#e0a85a', sq: .25, r1: 220, w: 16 });
    var n = 0; FX.custom(.4, function () {}, false, function (dt, e) { var k = e.t / .4 * 7 | 0; if (k > n) { n = k; var x = FX.lerp(f[0], t.x, k / 7); FX.burst(x, f[1], { n: 6, k: 'rock', c: '#a07a50', add: false, dir: -PI / 2, spread: .5, g: 1200, v0: 300, v1: 520 }); } }); }],
    [.78, function (c) { hit(c, { k: 'rock', c: '#e0a85a', kb: 1.2, shake: 14 }); }]]);

  // 23 자갈코 (earth, capybara): shrugs the boulders off its back and rolls them
  def('a23', '등짐 바위 굴리기', '등에 진 바위를 굴려 떨어뜨리면 데굴데굴 굴러간다', 1.9, function (c, u) {
    c.root.r -= 16 * bell(u, .1, .4); c.p('x_rocks').r -= 20 * bell(u, .1, .35); c.p('x_rocks').x += 40 * bell(u, .1, .35);
    // the pile leaves the back as one clean piece, and grows back (fades in) once it has crumbled on the foe
    if (u > .32) c.hide.x_rocks = up(u, .85, .91); c.p('head').r += 8 * bell(u, .3, .6);
    c.root.sy *= 1 + .05 * bell(u, .32, .42); c.root.y -= 8 * bell(u, .3, .42);
  }, [[.32, function (c) {
    var t = T(c), p0 = c.partPose ? c.partPose() : null;
    if (!p0 || !c.rig.cutImg) { var p = c.bp('x_rocks');   // older engine: plain rock projectiles
      [0, 1, 2].forEach(function (i) { later(function () { FX.proj([p[0], p[1] - 20], function () { var q = t.feet(); return [q[0] - i * 20, q[1] - 30]; }, { dur: .55 + i * .05, k: 'rock', s: 30 - i * 5, c: '#8b8f98', add: false, spin: 10, arc: 40, onHit: function () { hit(c, { k: 'rock', c: '#c0c4cc', dmg: 30 - i * 3, kb: .6, st: i === 0 ? 'dizzy' : null }); } }); }, i * 120); });
      return; }
    var im = c.rig.cutImg.part, rad = im.height * c.s * .5 * .92, fired = 0, D = 1.05, rot = p0.r, lastX = p0.x;
    function pos(e) {
      var k = e.t / D, f = c.feet(), gy = c.y - rad, land = [f[0] + c.dir * c.width() * .5, gy], stop = t.x - c.dir * (t.width() * .32 + rad * .6);
      if (k < .26) { var q = up(k, 0, .26); return [p0.x + (land[0] - p0.x) * q, p0.y + (gy - p0.y) * q * q - 70 * Math.sin(q * PI) * (1 - q * .4)]; }
      if (k < .7) { var r = up(k, .26, .7), x = land[0] + (stop - land[0]) * r; return [x, gy - 16 * Math.abs(Math.sin(r * PI * 3)) * (1 - r)]; }
      return [stop, gy];
    }
    FX.custom(D, function (ctx, u, e) {
      var P = pos(e), k = e.t / D, br = up(k, .72, .9);
      // soft contact shadow
      ctx.save(); ctx.globalAlpha = .25 * (1 - br); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(P[0], c.y + 2, rad * 1.05, rad * .16, 0, 0, 7); ctx.fill(); ctx.restore();
      if (br < 1) c.drawPart(ctx, P[0], P[1] + br * rad * .3, rot, 1 - .35 * br, 1 - br);
    }, false, function (dt, e) {
      var P = pos(e), k = e.t / D; rot += (P[0] - lastX) / rad; lastX = P[0];     // rolling: turn by distance / radius
      if (k > .26 && k < .7 && Math.random() < .5) FX.burst(P[0] - c.dir * rad * .6, c.y - 4, { n: 1, k: 'spore', c: '#c9b48a', dir: -PI / 2, spread: .8, v0: 40, v1: 120, under: true });
      if (fired < 1 && k >= .7) { fired = 1; FX.shake(8); hit(c, { k: 'rock', c: '#c0c4cc', dmg: 30, kb: .6, st: 'dizzy' }); }
      if (fired < 2 && k >= .76) { fired = 2; FX.burst(P[0], P[1], { n: 16, k: 'rock', c: '#9a98a2', add: false, dir: -PI / 2, spread: 1.6, g: 900, v0: 180, v1: 420 }); hit(c, { k: 'rock', c: '#c0c4cc', dmg: 27, kb: .5 }); }
      if (fired < 3 && k >= .86) { fired = 3; FX.burst(P[0], P[1] + rad * .3, { n: 10, k: 'rock', c: '#8b8f98', add: false, dir: -PI / 2, spread: 1.2, g: 900, v0: 120, v1: 300 }); hit(c, { k: 'rock', c: '#c0c4cc', dmg: 24, kb: .5 }); }
    });
  }], [.86, function (c) { var q = c.partPose && c.partPose(); if (q) FX.burst(q.x, q.y - 20, { n: 8, k: 'leaf', c: '#9ad65a', v0: 50, v1: 140 }); }]]);

  // 24 모래뿔 (earth, goat): charges with a sandstorm trail and butts with its horns
  def('a24', '모래폭풍 박치기', '뒷발로 모래를 차며 달려가 뿔로 들이받는다', 1.6, function (c, u) {
    var g = gap(c) + 20; c.root.x -= 20 * bell(u, 0, .25); c.root.x += g * hold(u, .25, .5, .62, .9);
    c.p('head').r += 26 * hold(u, .3, .48, .55, .7); c.root.r += 6 * hold(u, .3, .48, .55, .7);
    c.legs(function (q, i) { q.r += 22 * Math.sin(u * 50 + i * 2) * hold(u, .2, .25, .5, .55); });
  }, [[.25, function (c) { var n = 0; FX.custom(.3, function () {}, false, function (dt, e) { var k = e.t / .3 * 8 | 0; if (k > n) { n = k; var f = c.feet(); FX.burst(f[0] - 30 * c.dir, f[1] - 10, { n: 4, k: 'spore', c: '#e0c080', dir: c.dir > 0 ? PI : 0, spread: .5, under: true }); } }); }],
    [.5, function (c) { hit(c, { k: 'rock', c: '#e0a85a', kb: 1.6, shake: 16, st: 'dizzy', crit: true, dmg: 90 }); }]]);

  // 25 바위거북 (earth, turtle): the crystal on its shell shoots up and comes down as a meteor
  def('a25', '수정 유성', '등껍질 수정을 하늘로 쏘아 올려 유성처럼 떨어뜨린다', 2.1, function (c, u) {
    acting(c, u, .06, .25, { kick: -1, amt: .9, lift: .6, len: .16 }); c.p('head').r -= c.rig.fs * 12 * hold(u, .3, .4, .62, .72); acting(c, u, .62, .72, { amt: .8, len: .2 });   // launch, watch the sky, nod as it lands
    c.root.sy *= 1 - .1 * hold(u, .05, .2, .25, .3); c.p('head').r += 10 * hold(u, .05, .2, .25, .35); c.p('head').r -= 14 * bell(u, .3, .6);
    if (u > .25) c.hide.x_crystal = up(u, .85, .91);   // the crystal leaves the shell, then grows back
  }, [[.25, function (c) {
    var p0 = c.partPose && c.partPose(), sp = c.rig.cutImg && c.drawPart;
    if (!p0 || !sp) { var p = c.bp('x_crystal', 'end'); FX.proj(p, [p[0], -200], { dur: .3, k: 'shard', s: 22, c: '#d9c8ff', c2: '#fff', every: 1, pk: 'star' }); return; }
    FX.burst(p0.x, p0.y + 20, { n: 10, k: 'star', c: '#e6dcff', v0: 80, v1: 220 });
    FX.custom(.34, function (ctx, u) { var y = p0.y + (-260 - p0.y) * u * u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3 * (1 - u * .5); ctx.strokeStyle = '#efe6ff'; ctx.lineCap = 'round'; ctx.lineWidth = 16 * c.s / .45; ctx.beginPath(); ctx.moveTo(p0.x, Math.min(p0.y, y + 160 * u)); ctx.lineTo(p0.x, y); ctx.stroke(); ctx.restore();
      c.drawPart(ctx, p0.x, y, p0.r * (1 - u), 1); });
  }], [.55, function (c) {
    var t = T(c), p0 = c.partPose && c.partPose(), sp = c.rig.cutImg && c.drawPart;
    if (!p0 || !sp) { FX.proj(function () { var q = t.top(); return [q[0] - 260 * c.dir, -120]; }, function () { return t.center(); }, { dur: .35, k: 'shard', s: 40, c: '#d9c8ff', c2: '#fff', trail: 16, every: 1, pk: 'star', onHit: function () { FX.flash('#efe4ff', .4); hit(c, { k: 'star', c: '#d9c8ff', crit: true, dmg: 99, big: 1.6, shake: 16 }); } }); return; }
    var H = [], done = false, s0 = function () { var q = t.top(); return [q[0] - 260 * c.dir, -140]; };
    FX.custom(.36, function (ctx, u) {
      var a = s0(), b = t.center(), q = u * u, x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q, ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + PI / 2;
      if (H.length > 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (var i = 1; i < H.length; i++) { var f = i / H.length; ctx.globalAlpha = .7 * f; ctx.strokeStyle = f > .6 ? '#ffffff' : '#cdb8ff'; ctx.lineWidth = (8 + 40 * f) * c.s / .45; ctx.beginPath(); ctx.moveTo(H[i - 1][0], H[i - 1][1]); ctx.lineTo(H[i][0], H[i][1]); ctx.stroke(); }
        ctx.restore(); }
      FX.glow(ctx, x, y, 90 * c.s / .45, 'rgba(230,215,255,.9)', .55);
      c.drawPart(ctx, x, y, ang, 1.5);
    }, false, function (dt, e) {
      var u = Math.min(1, e.t / .36), a = s0(), b = t.center(), q = u * u; H.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); if (H.length > 10) H.shift();
      if (Math.random() < .6) FX.burst(H[H.length - 1][0], H[H.length - 1][1], { n: 1, k: 'star', c: '#e6dcff', v0: 20, v1: 80 });
      if (!done && u >= 1) { done = true; FX.flash('#efe4ff', .4); FX.burst(b[0], b[1], { n: 22, k: 'shard', c: '#d9c8ff', v0: 160, v1: 460 }); hit(c, { k: 'star', c: '#d9c8ff', crit: true, dmg: 99, big: 1.6, shake: 16 }); }
    });
  }], [.86, function (c) { var q = c.partPose && c.partPose(); if (q) FX.burst(q.x, q.y, { n: 10, k: 'star', c: '#efe6ff', v0: 40, v1: 140 }); }]]);

  // 26 번쩍솔 (electric, flying squirrel): glides over the foe and drops a static bomb
  def('a26', '활공 정전기 폭탄', '적 머리 위로 활공하며 정전기 덩어리를 떨어뜨린다', 2, function (c, u) {
    var g = Math.abs(T(c).x - c.x); c.root.x += g * .85 * Math.sin(up(u, .08, .9) * PI); c.root.y -= Math.min(300, c.height() * .85) * bell(u, .05, .95);
    c.flap(-25 * hold(u, .1, .2, .6, .7)); c.root.r -= 8 * hold(u, .1, .3, .6, .8); c.curl(-15 * hold(u, .1, .3, .6, .8));
  }, [[.45, function (c) { var p = c.center(), t = T(c); FX.proj(p, function () { return t.top(); }, { dur: .25, k: 'orb', s: 22, c: '#ffe14a', every: .8, pk: 'spore',
    onHit: function () { var q = t.center(); FX.bolt([q[0], q[1] - 120], q, { c: '#ffe14a' }); hit(c, { k: 'star', c: '#ffe14a', st: 'shock' }); } }); }]]);

  // 27 빛솔 (electric, hedgehog): curls up and fires its crystal spikes in all directions
  def('a27', '수정 가시 난사', '몸을 웅크렸다 펴며 등의 수정 가시를 사방으로 쏜다', 1.6, function (c, u) {
    c.root.sx *= 1 - .12 * hold(u, .05, .3, .35, .4); c.root.sy *= 1 - .12 * hold(u, .05, .3, .35, .4); c.p('head').r += 20 * hold(u, .05, .3, .35, .4);
    c.p('x_spikes').sx *= 1 + .15 * bell(u, .35, .5); c.p('x_spikes').sy *= 1 + .15 * bell(u, .35, .5); c.root.x += 5 * Math.sin(u * 90) * hold(u, .1, .15, .3, .35);
  }, [[.38, function (c) { var p = c.bp('x_spikes'), t = T(c);
    for (var i = 0; i < 12; i++) { var a = -PI / 2 + (i / 11 - .5) * PI * 1.4; FX.proj([p[0], p[1] - 40], [p[0] + Math.cos(a) * 600, p[1] - 40 + Math.sin(a) * 600], { dur: .45, k: 'shard', s: 14, c: '#ffd24a', c2: '#fff7c0' }); }
    [0, 1, 2].forEach(function (i) { FX.proj([p[0], p[1] - 40], function () { var q = t.center(); return [q[0], q[1] + (i - 1) * 30]; }, { dur: .3 + i * .04, k: 'shard', s: 16, c: '#ffd24a', c2: '#fff7c0', onHit: function () { hit(c, { k: 'shard', c: '#ffe14a', dmg: 24, kb: .3, st: i === 2 ? 'shock' : null }); } }); }); }]]);

  // 28 번개콩 (electric, raccoon dog): tail whip — a chain of lightning arcs to the foe
  def('a28', '꼬리 번개 채찍', '꼬리를 채찍처럼 휘둘러 번개를 사슬처럼 튀긴다', 1.6, function (c, u) {
    c.curl(-50 * hold(u, .05, .3, .35, .4) + 70 * bell(u, .35, .6)); c.root.r += 8 * bell(u, .35, .6); c.root.x -= 10 * bell(u, .05, .35);
    c.p('x_bolts').sx *= 1 + .2 * bell(u, .1, .4); c.p('x_bolts').sy *= 1 + .2 * bell(u, .1, .4); c.p('head').r -= 8 * bell(u, .35, .6);
  }, [[.42, function (c) { var t = T(c), a = c.bp(c.rig.tails[c.rig.tails.length - 1], 'end'), b = t.center();
    var m1 = [FX.lerp(a[0], b[0], .35), a[1] - 120], m2 = [FX.lerp(a[0], b[0], .7), b[1] - 140];
    FX.bolt(a, m1, { c: '#ffe14a' }); later(function () { FX.bolt(m1, m2, { c: '#ffe14a' }); }, 60); later(function () { FX.bolt(m2, function () { return t.center(); }, { c: '#ffe14a', w: 7 }); hit(c, { k: 'star', c: '#ffe14a', st: 'shock', flash: '#fff6b0' }); }, 120); }]]);

  // 29 반짝뿔 (electric, deer): raises its lightning antlers — a thunderbolt from the sky
  def('a29', '벼락 뿔', '번개뿔을 하늘로 치켜들어 적에게 낙뢰를 떨어뜨린다', 1.8, function (c, u) {
    c.root.r -= 16 * hold(u, .05, .3, .5, .7); c.p('head').r -= 18 * hold(u, .05, .3, .5, .7); c.legs(function (q, i, n) { if (i < n / 2) q.r -= 25 * hold(u, .05, .3, .5, .7); });
    c.root.x += 3 * Math.sin(u * 120) * hold(u, .25, .3, .45, .5);
  }, [[.25, function (c) { FX.bolt(function () { var p = c.top(); return [p[0], -50]; }, function () { return c.top(); }, { c: '#ffe14a', dur: .25 }); }],
    [.48, function (c) { var t = T(c); FX.bolt(function () { var p = t.top(); return [p[0] + 40, -60]; }, function () { return t.center(); }, { c: '#ffe14a', w: 10, dur: .4, j: 34 }); FX.flash('#fffbd0', .55); hit(c, { k: 'star', c: '#ffe14a', st: 'shock', crit: true, dmg: 96, shake: 16, big: 1.4 }); }]]);

  // 30 반짝잠자리 (electric, dragonfly): hovers and sweeps a zigzag laser from its eyes
  def('a30', '겹눈 레이저', '공중에 멈춰 겹눈에서 지그재그 레이저를 긋는다', 1.8, function (c, u) {
    c.flap(8 * Math.sin(u * 160)); c.root.y -= 40 * hold(u, .05, .25, .8, .95); c.p('head').r += 10 * Math.sin(u * 30) * hold(u, .3, .35, .75, .8); c.curl(10 * Math.sin(u * 20));
  }, [[.3, function (c) { var t = T(c); FX.beam(function () { return c.bp('head', 'end'); }, function () { var q = t.center(); return [q[0], q[1] + Math.sin(Date.now() / 40) * 40]; }, { c: '#7ff0ff', w: 14, dur: .8, wave: 14 }); }],
    [.45, function (c) { hit(c, { k: 'star', c: '#ffe14a', dmg: 30, kb: .4 }); }], [.65, function (c) { hit(c, { k: 'star', c: '#ffe14a', dmg: 34, kb: .5, st: 'shock' }); }]]);

  // 31 구름결 (dragon, cloud serpent): coils — a cloud ring wraps and squeezes the foe
  def('a31', '구름 똬리 조이기', '몸을 감았다 풀며 구름 고리로 적을 휘감아 조인다', 2, function (c, u) {
    acting(c, u, .08, .25, { amt: .8 }); kicks(c, u, [.45, .6, .78], -1.3, .1);   // each squeeze pulls the body forward
    c.curl(14 * Math.sin(u * PI * 4) * hold(u, .05, .15, .7, .85)); c.wag(20, u * 14); c.p('head').r -= 10 * hold(u, .1, .3, .7, .9); c.root.y -= 30 * bell(u, .1, .6);
  }, [[.25, function (c) { var p = c.center(), t = T(c); FX.proj(p, function () { return t.center(); }, { dur: .4, k: 'cloud', s: 40, c: '#fdf6e6', add: false, spin: 6 }); }],
    [.45, function (c) { status(T(c), 'wrap', 1.1); }], [.6, function (c) { hit(c, { k: 'spore', c: '#e8fff6', dmg: 30, kb: 0 }); }], [.78, function (c) { hit(c, { k: 'spore', c: '#e8fff6', dmg: 40, kb: .2, shake: 12 }); }]]);

  // 32 산들용 (dragon, leaf dragon): fans its leaf wings — a leaf tornado travels across
  def('a32', '잎사귀 회오리', '잎날개를 부채질해 잎사귀 회오리를 보낸다', 2, function (c, u) {
    acting(c, u, .05, .2, { amt: .8, len: .5 }); kicks(c, u, [.55, .7], .8, .08); c.root.r += 4 * Math.sin(u * PI * 8) * hold(u, .05, .15, .6, .7);
    c.flap(35 * Math.sin(u * PI * 8) * hold(u, .05, .15, .6, .7)); c.root.x -= 15 * hold(u, .05, .2, .6, .8); c.p('head').r -= 8 * hold(u, .05, .2, .6, .8); c.wag(20, u * 25);
  }, [[.2, function (c) { var p = c.center(), t = T(c), leaves = []; for (var i = 0; i < 16; i++) leaves.push([FX.rnd(0, 6.3), FX.rnd(0, 1)]);
    FX.custom(1.1, function (ctx, u) { var k = sm(u / .7), q = t.center(), x = FX.lerp(p[0], q[0], k), y = FX.lerp(p[1], q[1], k);
      leaves.forEach(function (l) { var a = l[0] + u * 14, h = l[1]; ctx.save(); ctx.translate(x + Math.cos(a) * (30 + 60 * h), y + 60 - h * 160 + Math.sin(a) * 10); ctx.rotate(a); FX.shape(ctx, 'leaf', 12, '#86e05a'); ctx.restore(); }); }); }],
    [.55, function (c) { hit(c, { k: 'leaf', dmg: 32, kb: .5 }); }], [.7, function (c) { hit(c, { k: 'leaf', dmg: 36, kb: .7, st: 'dizzy' }); }]]);

  // 33 조약용 (dragon, pebble dragon): machine-gun pebbles from its mouth
  def('a33', '자갈 연사', '입에서 자갈을 기관총처럼 퉁퉁퉁 쏟아낸다', 1.8, function (c, u) {
    acting(c, u, .05, .3, { kick: -1, amt: .8, len: .5 }); kicks(c, u, seq(.31, .72, 9), .9, .045);   // braced against the recoil of every pebble
    var s = Math.sin(u * 90) * hold(u, .25, .3, .7, .75); c.p('head').r += 6 * s; c.root.x -= 4 * s - 10 * hold(u, .25, .3, .7, .8); c.flap(15 * hold(u, .2, .3, .7, .8));
    c.p('head').r -= 10 * bell(u, .05, .25);
  }, [.3, .36, .42, .48, .54, .6, .66].map(function (t0, i) { return [t0, function (c) { var p = c.mouth(), t = T(c);
    FX.proj(p, function () { var q = t.center(); return [q[0] + FX.rnd(-20, 20), q[1] + FX.rnd(-40, 40)]; }, { dur: .2, k: 'rock', s: 10, c: '#a9b0bc', add: false, spin: 20, onHit: function () { if (i % 2 === 0) hit(c, { k: 'rock', c: '#c0c8d4', dmg: 12, kb: .15, shake: 4 }); } }); }]; }));

  // 34 달무리 (dragon, moon pony): rears and sends rings of moon halo
  def('a34', '달무리 광륜', '앞발을 들어 일어서며 달무리 고리를 연달아 내보낸다', 1.9, function (c, u) {
    c.root.r -= 22 * hold(u, .05, .25, .6, .8); c.root.y -= 20 * hold(u, .05, .25, .6, .8); c.flap(30 * hold(u, .1, .3, .6, .8));
    c.legs(function (q, i, n) { if (i >= n / 2) q.r -= 30 * hold(u, .05, .25, .6, .8); }); c.p('head').r -= 10 * hold(u, .05, .25, .6, .8);
  }, [[.15, function (c) { FX.glowAt(function () { var p = c.bp('head', 'end'); return [p[0], p[1] - 60]; }, null, { r: 120, c: '#e8d8ff', dur: .9 }); }]].concat([.32, .42, .52].map(function (t0, i) { return [t0, function (c) { var p = c.bp('head', 'end'), t = T(c);
    FX.proj([p[0], p[1] - 60], function () { return t.center(); }, { dur: .4, k: 'ring', s: 30, grow: 2.5, c: '#e8d8ff', onHit: function () { hit(c, { k: 'star', c: '#e8d8ff', dmg: 28, kb: .4, st: i === 2 ? 'dizzy' : null }); } }); }]; })));

  // 35 산호해룡 (dragon, coral sea serpent): a geyser erupts under the foe
  def('a35', '해류 용오름', '몸을 물결치며 적 발밑에서 물기둥을 솟구치게 한다', 2, function (c, u) {
    c.wag(30 * hold(u, .05, .15, .6, .7), u * 30); c.p('head').r -= 20 * bell(u, .2, .5); c.root.y -= 40 * bell(u, .2, .5);
  }, [[.4, function (c) { var t = T(c); FX.custom(.9, function (ctx, u) {
    // a twisting water spout: deep-blue body with an ink edge, spiralling white streaks, a foam crown and a splash ring at its foot
    var f = t.feet(), h = 380 * Math.sin(Math.min(1, u * 1.6) * PI / 2) * (u > .72 ? (1 - u) / .28 : 1), w = 95, x0 = f[0], y0 = f[1]; if (h < 4) return;
    function edge(sg, y) { var k = (y0 - y) / h; return x0 + sg * w * (1 - .45 * k) + Math.sin(k * 7 - u * 26 + sg) * 12 * k; }
    ctx.beginPath(); ctx.moveTo(edge(-1, y0), y0); for (var i = 1; i <= 16; i++) { var y = y0 - h * i / 16; ctx.lineTo(edge(-1, y), y); } for (i = 16; i >= 0; i--) { y = y0 - h * i / 16; ctx.lineTo(edge(1, y), y); } ctx.closePath();
    var g = ctx.createLinearGradient(x0 - w, 0, x0 + w, 0); g.addColorStop(0, 'rgba(30,120,210,.8)'); g.addColorStop(.45, 'rgba(120,215,255,.62)'); g.addColorStop(1, 'rgba(30,120,210,.8)');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#18527e'; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (i = 0; i < 6; i++) { var ph = ((u * 2.2 + i / 6) % 1), yy = y0 - h * ph; ctx.beginPath(); ctx.ellipse(x0, yy, w * (1 - .45 * ph) * .8, 10, 0, .3 + i, 2.2 + i); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#f4fdff'; ctx.strokeStyle = '#18527e'; ctx.lineWidth = 3; var ty = y0 - h, tw = w * .55;
    for (i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x0 + i * tw * .45, ty + Math.abs(i) * 6 + Math.sin(u * 30 + i) * 4, tw * .32, 0, TAU2); ctx.fill(); ctx.stroke(); }
    ctx.globalAlpha = .7 * (1 - u); ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x0, y0, w * (1.2 + u), 18 + u * 10, 0, 0, TAU2); ctx.stroke(); ctx.globalAlpha = 1;
  }, false, function () { if (Math.random() < .7) { var f = t.feet(); FX.burst(f[0] + FX.rnd(-60, 60), f[1] - FX.rnd(40, 300), { n: 1, k: 'drop', c: '#7fd8ff', add: false, g: 900, v0: 80, v1: 220 }); } }); }],
    [.48, function (c) { var t = T(c); t.root.y -= 0; hit(c, { re: 'launch', k: 'drop', c: '#7ff0ff', st: 'wet', kb: .2, big: 1.4, shake: 12, crit: true, dmg: 88 }); }]]);

  // 36 밤초롱 (dark, raccoon): swings the lantern — three will-o-wisps circle and home in
  def('a36', '초롱 도깨비불', '꼬리 끝 초롱을 흔들어 도깨비불 셋을 불러 날린다', 2, function (c, u) {
    acting(c, u, .05, .48, { amt: 1, len: .25 }); c.root.r += 4 * Math.sin(u * PI * 4) * hold(u, .05, .1, .45, .55);
    c.curl(-25 * Math.sin(u * PI * 4) * hold(u, .05, .1, .45, .55)); c.p('x_lantern').r += 30 * Math.sin(u * PI * 4) * hold(u, .05, .1, .45, .55); c.p('head').r -= 6 * bell(u, .1, .5);
  }, [[.12, function (c) { var t = T(c);
    [0, 1, 2].forEach(function (i) { FX.custom(1.5, function (ctx, u) { var l = c.bp('x_lantern', 'end'), q = t.center(), a = u * 9 + i * 2.1, orbit = 1 - sm((u - .35 - i * .08) / .35);
      var x = FX.lerp(q[0], l[0] + Math.cos(a) * 60, orbit), y = FX.lerp(q[1], l[1] - 40 + Math.sin(a) * 30, orbit); if (orbit <= 0.01) return; ctx.translate(x, y); if (q[0] < x) ctx.scale(-1, 1); (FX.heroShape || FX.shape)(ctx, 'wisp', 32, '#b37cff', '#f0e0ff', {}, u * 2 + i); }); }); }],
    [.48, function (c) { hit(c, { k: 'spore', dmg: 26, kb: .3 }); }], [.53, function (c) { hit(c, { k: 'spore', dmg: 26, kb: .3 }); }], [.58, function (c) { hit(c, { k: 'spore', dmg: 30, kb: .5, st: 'curse' }); }]]);

  // 37 밤솔 (dark, sleepy fox): dozes off — dream bubbles pop into nightmares on the foe
  def('a37', '잠꼬대 악몽방울', '꾸벅꾸벅 졸며 꿈방울을 띄우고, 적에게 닿으면 악몽으로 터진다', 2.2, function (c, u) {
    c.root.r += 5 * Math.sin(u * PI * 3) * hold(u, .05, .15, .6, .7); acting(c, u, .55, .7, { amt: .6, len: .2 });   // dozing sway, then a start as the dream pops
    c.p('head').r += 16 * Math.sin(u * PI * 3) * hold(u, .05, .15, .6, .7); c.root.sy *= 1 + .04 * Math.sin(u * 20); c.flap(-10 * hold(u, .05, .2, .6, .8)); c.wag(10, u * 8);
  }, [[.15, function (c) { var t = T(c); [0, 1, 2].forEach(function (i) { later(function () { var m = c.mouth();
    FX.proj([m[0], m[1] - 40], function () { var q = t.center(); return [q[0], q[1] - 20 + i * 20]; }, { dur: .8, k: 'bubble', s: 18 + i * 6, c: '#c9a8ff', wave: 30, waveN: 2, onHit: function () { var q = t.center(); FX.burst(q[0], q[1], { n: 10, k: 'z', c: '#b37cff', c2: '#fff' }); if (i === 2) hit(c, { k: 'spore', c: '#b37cff', st: 'sleep' }); else hit(c, { k: 'spore', c: '#b37cff', dmg: 22, kb: .1 }); } }); }, i * 220); }); }]]);

  // 38 달그늘 (dark, moon wolf): howls — the moon mark fires a crescent blade
  def('a38', '초승달 참격', '달을 향해 울부짖으면 이마의 달무늬가 초승달 칼날로 날아간다', 1.6, function (c, u) {
    acting(c, u, .08, .5, { amt: 1.3, len: .22, lift: .2 });   // rear up into the howl, slash forward with the blade
    c.p('head').r -= 28 * hold(u, .05, .3, .45, .55); c.root.r -= 6 * hold(u, .05, .3, .45, .55); c.flap(25 * hold(u, .1, .3, .45, .6)); c.curl(-20 * hold(u, .1, .3, .45, .6));
    c.p('head').r += 16 * bell(u, .48, .65);
  }, [[.12, function (c) { FX.glowAt(function () { return c.bp('head', 'end'); }, null, { r: 60, c: '#e8d8ff', dur: .4 }); }],
    [.5, function (c) { var p = c.bp('head', 'end'), t = T(c); FX.proj(p, function () { return t.center(); }, { dur: .3, k: 'crescent', s: 40, c: '#c9a8ff', c2: '#f4ecff', trail: 12, onHit: function () { hit(c, { k: 'star', c: '#c9a8ff', crit: true, dmg: 91, st: 'curse' }); } }); }]]);

  // 39 보랏결 (dark, bat-fox): flicks berry bombs from its tail that splash poison juice
  def('a39', '포도알 폭탄', '꼬리 끝 포도알을 튕겨 던지면 보랏빛 즙이 터진다', 1.7, function (c, u) {
    c.curl(-40 * hold(u, .05, .25, .3, .35) + 60 * bell(u, .3, .5)); c.flap(30 * bell(u, .2, .5)); c.root.y -= 30 * bell(u, .2, .5); c.p('head').r -= 6 * bell(u, .3, .5);
  }, [.36, .46].map(function (t0, i) { return [t0, function (c) { var p = c.bp(c.rig.tails[c.rig.tails.length - 1], 'end'), t = T(c);
    FX.proj(p, function () { var q = t.center(); return [q[0] + (i ? 20 : -20), q[1]]; }, { dur: .45, k: 'berry', s: 14, c: '#7a3aa8', arc: 200, add: false, spin: 10,
      onHit: function () { var q = t.center(); FX.burst(q[0], q[1], { n: 16, k: 'drop', c: '#9a4ad0', add: false, g: 800, v0: 150, v1: 350 }); hit(c, { k: 'spore', c: '#b37cff', dmg: 40, kb: .4, st: i ? 'curse' : null }); } }); }]; }));

  // 40 밤부엉 (dark, owl): hypnotic eyes — spiral rings make the foe dizzy
  def('a40', '최면 눈빛', '고개를 갸웃거리다 커다란 눈에서 최면 소용돌이를 쏜다', 1.9, function (c, u) {
    acting(c, u, .2, .38, { amt: .9, len: .3 }); acting(c, u, .62, .7, { kick: -1, amt: .5, len: .16 });
    c.p('head').r += 18 * Math.sin(u * PI * 4) * hold(u, .05, .1, .3, .4); c.flap(10 * hold(u, .3, .4, .8, .9)); c.root.y -= 10 * hold(u, .3, .4, .8, .9);
    c.p('head').sx *= 1 + .06 * hold(u, .35, .4, .8, .85); c.p('head').sy *= 1 + .06 * hold(u, .35, .4, .8, .85);
  }, [[.38, function (c) { var t = T(c); FX.custom(.9, function (ctx, u) { var a = c.bp('head'), hb = c.rig.head, e = c.at('head', hb[0], hb[1]), b = t.center(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 6; i++) { var k = ((u * 1.6 + i / 6) % 1); ctx.save(); ctx.translate(FX.lerp(e[0], b[0], k), FX.lerp(e[1], b[1], k)); ctx.scale(.5 + k * .6, (.5 + k * .6) * .7); ctx.rotate(u * 20); ctx.globalAlpha = 1 - k * .5;
      ctx.strokeStyle = i % 2 ? '#ffb84a' : '#b37cff'; ctx.lineWidth = 5; ctx.beginPath(); for (var s = 0; s < 40; s++) { var r = s * 1.2, an = s * .5; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); } ctx.stroke(); ctx.restore(); } void a; }); }],
    [.7, function (c) { hit(c, { k: 'star', c: '#ffb84a', st: 'dizzy', stDur: 1.6, kb: .3 }); }]]);

  A.LIST = L; A.EL = EL; A.U = { cl: cl, win: win, sm: sm, bell: bell, up: up, hold: hold, gap: gap, acting: acting, kicks: kicks, seq: seq, cast: cast };
  G.ATK = A;
})(window);
