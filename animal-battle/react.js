/* Hit reactions, statuses that move the body, HP / K.O., hit-stop, game-time timers, static "ghost" drawing. */
(function (G) {
  'use strict';
  var FX = G.FX, CR = G.CR, PI = Math.PI;
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function win(u, a, b) { return cl((u - a) / (b - a)); }
  function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function bell(u, a, b) { return Math.sin(win(u, a, b) * PI); }
  function up(u, a, b) { return sm(win(u, a, b)); }
  function hold(u, a, b, c, d) { return up(u, a, b) * (1 - up(u, c, d)); }
  var EL = { water: '#4cc8ff', fire: '#ff7a2a', grass: '#86e05a', earth: '#e0a85a', electric: '#ffe14a', ice: '#a8e8ff', dragon: '#7ff0c8', dark: '#b37cff' };
  var RX = { U: { cl: cl, win: win, sm: sm, bell: bell, up: up, hold: hold }, EL: EL };
  function rgb(h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255]; }
  RX.rgb = rgb;

  /* ---------- time ---------- */
  FX.stop = 0; FX.slowT = 0; FX.slowK = 1;
  FX.timeK = function (raw) { if (FX.stop > 0) { FX.stop -= raw; return 0; } if (FX.slowT > 0) { FX.slowT -= raw; return FX.slowK; } return 1; };
  function later(fn, ms) { var e = FX.custom(ms / 1000, function () {}); e.end = fn; return e; }
  function every(dur, n, fn) { var k = 0; FX.custom(dur + .001, function () {}, false, function (dt, e) { while (k < n && e.t >= dur * k / Math.max(1, n - 1)) { fn(k); k++; } }); }
  RX.later = later; RX.every = every;

  /* ---------- static drawing of a creature's art (clones, portraits, afterimages) ---------- */
  function tinted(rig, col, a) {
    var key = col + '|' + a; rig._tc = rig._tc || {}; if (rig._tc[key]) return rig._tc[key];
    var cv = document.createElement('canvas'); cv.width = rig.img.width; cv.height = rig.img.height; var x = cv.getContext('2d');
    x.drawImage(rig.img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, cv.width, cv.height);
    return (rig._tc[key] = cv);
  }
  /* (x,y) = where the feet go */
  function ghost(ctx, c, x, y, o) {
    o = o || {}; var rig = c.rig, s = c.s * (o.s || 1), d = o.dir || c.dir;
    ctx.save(); ctx.translate(x, y); if (o.r) ctx.rotate(o.r); ctx.scale(d * s * rig.fs, s);
    ctx.globalAlpha = o.a == null ? 1 : o.a; if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(o.c ? tinted(rig, o.c, o.k == null ? .6 : o.k) : rig.img, -rig.gx, -rig.gy); ctx.restore();
  }
  RX.ghost = ghost; RX.tinted = tinted;

  /* ---------- reactions (played on the creature that got hit) ---------- */
  function dust(c, n) { var f = c.feet(); FX.burst(f[0], f[1] - 6, { n: n || 10, k: 'cloud', c: 'rgba(230,220,210,.7)', add: false, dir: -PI / 2, spread: 1.4, v0: 60, v1: 200, s0: 8, s1: 16, l0: .4, l1: .8 }); }
  var R = {};
  R.light = { dur: .55, idle: .2, pose: function (c, u, S) {
    var k = S.opt.kb == null ? 1 : Math.max(.3, S.opt.kb);
    c.root.x -= 46 * k * Math.exp(-u * 5) * (1 - Math.exp(-u * 30)); c.root.r -= 10 * k * bell(u, 0, .7);
    c.root.sx *= 1 + .12 * bell(u, 0, .35); c.root.sy *= 1 - .12 * bell(u, 0, .35);
    c.p('head').r -= 14 * bell(u, 0, .6); c.curl(-10 * bell(u, 0, .7)); c.flap(18 * bell(u, 0, .5));
  } };
  R.heavy = { dur: 1, idle: .1, pose: function (c, u) {
    c.root.x -= 170 * up(u, 0, .22) * (1 - up(u, .55, 1)); c.root.y -= 50 * bell(u, 0, .24);
    c.root.r -= 24 * bell(u, 0, .55); c.root.sy *= 1 - .16 * bell(u, .22, .36); c.root.sx *= 1 + .1 * bell(u, .22, .36);
    c.p('head').r -= 20 * bell(u, 0, .5); c.curl(-20 * bell(u, 0, .6)); c.flap(30 * bell(u, 0, .5));
    c.legs(function (q, i) { q.r += (i % 2 ? 14 : -14) * bell(u, .55, 1) * Math.sin(u * 30); });
  }, ev: [[.24, function (c) { dust(c, 12); FX.shake(8); }]] };
  R.launch = { dur: 1.6, idle: 0, pose: function (c, u) {
    c.root.x -= 170 * up(u, 0, .45) * (1 - up(u, .78, 1));
    c.root.y -= 210 * Math.sin(win(u, 0, .42) * PI) + 50 * Math.sin(win(u, .42, .55) * PI);
    c.root.spin -= 360 * up(u, .02, .4); c.root.r -= 30 * bell(u, .42, .7);
    c.root.sy *= 1 - .2 * bell(u, .41, .47) - .1 * bell(u, .55, .6); c.root.sx *= 1 + .14 * bell(u, .41, .47);
    c.p('head').r -= 18 * bell(u, 0, .5); c.curl(-30 * bell(u, 0, .5)); c.flap(40 * bell(u, 0, .4));
  }, ev: [[.42, function (c) { dust(c, 16); FX.shake(14); }], [.55, function (c) { dust(c, 6); }]] };
  R.crush = { dur: 1.15, idle: 0, pose: function (c, u) {
    var f = hold(u, 0, .05, .55, .72); c.root.sy *= 1 - .5 * f; c.root.sx *= 1 + .32 * f;
    c.root.y -= 40 * bell(u, .72, .88); c.root.sy *= 1 + .12 * bell(u, .72, .85); c.root.r += 6 * Math.sin(u * 40) * bell(u, .75, 1);
  }, ev: [[0, function (c) { dust(c, 18); }]] };
  R.squeeze = { dur: 1.05, idle: 0, pose: function (c, u) {
    var f = hold(u, 0, .06, .55, .72); c.root.sx *= 1 - .38 * f; c.root.sy *= 1 + .18 * f;
    c.p('head').r += 10 * Math.sin(u * 40) * bell(u, .7, 1);
  } };
  R.down = { dur: .6, idle: .2, pose: function (c, u) {
    c.root.sy *= 1 - .24 * bell(u, 0, .35); c.root.sx *= 1 + .14 * bell(u, 0, .35); c.root.y += 10 * bell(u, 0, .35);
    c.p('head').r += 16 * bell(u, 0, .5); c.root.sy *= 1 + .06 * bell(u, .35, .6); c.flap(-20 * bell(u, 0, .5));
  } };
  R.dodge = { dur: .7, idle: .2, pose: function (c, u) {
    c.root.x -= 110 * up(u, 0, .25) * (1 - up(u, .55, 1)); c.root.y -= 70 * bell(u, 0, .4); c.root.r -= 12 * bell(u, 0, .45);
    c.root.sy *= 1 - .1 * bell(u, .38, .5); c.p('head').r -= 10 * bell(u, 0, .5);
  } };
  R.guard = { dur: .55, idle: .2, pose: function (c, u) {
    var g = hold(u, 0, .08, .6, 1); c.root.sx *= 1 - .07 * g; c.root.sy *= 1 - .07 * g; c.root.x -= 18 * g; c.p('head').r += 14 * g; c.curl(15 * g); c.flap(-25 * g);
  } };
  ['light', 'heavy', 'launch', 'crush', 'squeeze', 'down', 'guard'].forEach(function (k) { R[k].face = 'hurt'; });
  RX.R = R;

  /* ---------- statuses: an overlay effect + the body itself reacts ---------- */
  function overlay(c, kind, dur) {
    FX.custom(dur, function (ctx, u) {
      var p = c.center(), h = c.height(), w = c.width(), tp = c.top(), f = u < .1 ? u / .1 : u > .8 ? (1 - u) / .2 : 1, i, a;
      ctx.globalAlpha = f;
      if (kind === 'freeze') {
        ctx.fillStyle = 'rgba(170,230,255,.34)'; ctx.strokeStyle = 'rgba(230,250,255,.9)'; ctx.lineWidth = 3;
        ctx.beginPath(); [[-.55, .5], [-.62, -.1], [-.35, -.6], [.1, -.66], [.55, -.42], [.62, .15], [.5, .5]].forEach(function (q, j) { var x = p[0] + q[0] * w * 1.05, y = p[1] + q[1] * h + h * .02; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; FX.glow(ctx, p[0] - w * .2, p[1] - h * .3, 40, 'rgba(255,255,255,.8)', .6 * f);
      } else if (kind === 'burn') {
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 7; i++) { var ph = (u * 3 + i / 7) % 1; ctx.save(); ctx.translate(p[0] + (i / 6 - .5) * w * .8, c.y - ph * h * .9); ctx.rotate(-PI / 2); FX.shape(ctx, 'flame', 16 * (1 - ph), '#ff7a2a', '#ffd27a'); ctx.restore(); }
      } else if (kind === 'shock') {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#fff59a'; ctx.lineWidth = 3;
        for (i = 0; i < 4; i++) { ctx.beginPath(); var x0 = p[0] + FX.rnd(-w * .5, w * .5), y0 = p[1] + FX.rnd(-h * .5, h * .3); ctx.moveTo(x0, y0); for (var k = 0; k < 4; k++) ctx.lineTo(x0 + FX.rnd(-30, 30), y0 + FX.rnd(-30, 30)); ctx.stroke(); }
      } else if (kind === 'dizzy' || kind === 'sleep') {
        for (i = 0; i < 3; i++) { a = u * 7 + i * 2.1; ctx.save(); ctx.translate(tp[0] + Math.cos(a) * w * .3, tp[1] - 10 + Math.sin(a) * 12); FX.shape(ctx, kind === 'sleep' ? 'z' : 'star', 12, kind === 'sleep' ? '#c9a8ff' : '#ffe36b', '#fff'); ctx.restore(); }
      } else if (kind === 'wrap') {
        ctx.translate(p[0], p[1]); ctx.scale(1, .45); ctx.globalAlpha = f * .95;
        for (i = 0; i < 9; i++) { a = i / 9 * PI * 2 + u * 4; ctx.save(); ctx.translate(Math.cos(a) * w * .55 * (1 - .25 * u), Math.sin(a) * w * .55); FX.shape(ctx, 'cloud', 26, '#fdf6e6'); ctx.restore(); }
      } else if (kind === 'root') {
        ctx.strokeStyle = '#4f9a3a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        for (i = 0; i < 5; i++) { var bx = p[0] + (i / 4 - .5) * w * .9, hh = h * (.35 + .2 * Math.sin(i * 2)) * up(u, 0, .25); ctx.beginPath(); ctx.moveTo(bx, c.y + 4); ctx.quadraticCurveTo(bx + 30 * Math.sin(i + u * 6), c.y - hh * .6, bx + (i % 2 ? 18 : -18), c.y - hh); ctx.stroke(); }
      } else if (kind === 'wet') {
        for (i = 0; i < 6; i++) { var ph2 = (u * 2.5 + i / 6) % 1; ctx.save(); ctx.translate(p[0] + (i / 5 - .5) * w * .7, tp[1] + ph2 * h); FX.shape(ctx, 'drop', 7, '#7fdcff', '#fff'); ctx.restore(); }
      } else if (kind === 'curse') {
        ctx.globalCompositeOperation = 'lighter';
        for (i = 0; i < 6; i++) { var ph3 = (u * 2 + i / 6) % 1; FX.glow(ctx, p[0] + Math.sin(i * 3 + u * 5) * w * .4, c.y - ph3 * h, 22, '#b37cff', .6 * (1 - ph3)); }
      }
    });
  }
  function status(c, kind, dur) { dur = dur || 1.4; overlay(c, kind, dur); c.st = { k: kind, t: 0, d: dur }; }
  RX.status = status;

  /* body side of statuses, flash, K.O. — runs every frame after the creature's own pose */
  CR.post = function (c, dt) {
    var st = c.st, r = c.root, hd = c.p('head');
    if (c.ko != null) {
      c.ko += dt; if (c.noRevive && c.ko > 2.2) c.ko = 2.2; var k = c.ko, gu = up(k, 2.3, 2.75), lie = up(k, .4, .72) * (1 - gu), bo = bell(k, .72, .9);
      r.x -= 34 * up(k, 0, .4) * (1 - up(k, 2.3, 2.8)); r.r += 9 * Math.sin(k * 18) * bell(k, 0, .45);
      r.r -= (84 - 14 * bo) * lie; r.y += (c.height() * .17 - 26 * bo) * lie; r.sy *= 1 - .06 * lie;
      r.y -= 50 * bell(k, 2.3, 2.6); hd.r += 12 * Math.sin(k * 30) * bell(k, 2.6, 2.95); hd.r += 10 * lie * Math.sin(k * 2);
      c.st = st = null; c.tint = [.4, .4, .5, .35 * lie];
      if (k > .72 && !c._koS) { c._koS = 1; overlay(c, 'dizzy', 1.6); RX.dust(c, 14); if (G.SFX) G.SFX.land(); }
      if (k > 2.95) { c.ko = null; c._koS = 0; c.hp = c.hpMax; var p = c.center(); FX.burst(p[0], p[1], { n: 20, k: 'star', c: '#fff4a8', v0: 80, v1: 260 }); FX.text(p[0], c.top()[1], '회복!', { c: '#a8ffb8', size: 34 }); if (G.SFX) G.SFX.heal(); }
    }
    if (c.winPending && !c.act && RX.WIN) { c.winPending = false; c.play(RX.WIN); }
    if (st) {
      st.t += dt; var u = st.t / st.d, T = st.t;
      if (st.k === 'freeze') { c.tint = [.7, .9, 1, .45]; if (u > .78) r.x += Math.sin(T * 90) * 3; }
      else if (st.k === 'burn') { r.y -= 26 * Math.abs(Math.sin(T * 12)) * (u < .7 ? 1 : 0); r.r += 5 * Math.sin(T * 12); c.tint = [1, .45, .15, .22 + .14 * Math.sin(T * 30)];
        if (Math.random() < dt * 7) { var q = c.top(); FX.burst(q[0] + FX.rnd(-30, 30), q[1] + 20, { n: 1, k: 'cloud', c: 'rgba(80,70,70,.6)', add: false, dir: -PI / 2, spread: .3, v0: 40, v1: 90, s0: 9, s1: 15, l0: .6, l1: 1 }); } }
      else if (st.k === 'shock') { var s = u < .7 ? 1 : .3; r.x += (Math.random() - .5) * 12 * s; r.sy *= 1 + .05 * s * Math.sin(T * 80); c.tint = ((T * 16 | 0) % 2) ? [1, 1, .45, .55 * s] : [.12, .1, .25, .5 * s]; }
      else if (st.k === 'wet') { c.tint = [.55, .8, 1, .16]; if (u > .62) { r.r += 9 * Math.sin(T * 55) * bell(u, .62, 1); hd.r += 10 * Math.sin(T * 55) * bell(u, .62, 1); if (Math.random() < dt * 30) { var w0 = c.center(); FX.burst(w0[0], w0[1], { n: 2, k: 'drop', c: '#7fdcff', add: false, g: 900, v0: 150, v1: 320, s0: 4, s1: 7 }); } } }
      else if (st.k === 'dizzy') { r.r += 7 * Math.sin(T * 5); r.x += 10 * Math.sin(T * 2.5); hd.r += 10 * Math.sin(T * 5 + 1); }
      else if (st.k === 'sleep') { hd.r += 16 * (.6 + .4 * Math.sin(T * 2)); r.sy *= .97 + .03 * Math.sin(T * 2); }
      else if (st.k === 'root') { r.x += 8 * Math.sin(T * 18) * (Math.sin(T * 3.5) > 0 ? 1 : 0); hd.r -= 8 * (Math.sin(T * 3.5) > 0 ? 1 : 0); }
      else if (st.k === 'wrap') { r.sx *= .86 + .04 * Math.sin(T * 10); r.sy *= 1.06; }
      else if (st.k === 'curse') { c.tint = [.45, .15, .75, .28 + .14 * Math.sin(T * 6)]; r.sy *= .97; }
      if (st.t >= st.d) {
        if (st.k === 'freeze') { var z = c.center(); FX.burst(z[0], z[1], { n: 18, k: 'shard', c: '#cfefff', c2: '#fff', v0: 150, v1: 420, g: 700 }); }
        c.st = null;
      }
    }
    c.frozen = !!(c.st && c.st.k === 'freeze');
    /* face: attack / hurt / eyes closed, otherwise blink now and then */
    var fa = null, act = c.act && c.act.a;
    if (c.ko != null) fa = 'hurt';
    else if (act && act.face) fa = act.face;
    else if (c.st) fa = c.st.k === 'sleep' ? 'blink' : c.st.k === 'wet' ? null : 'hurt';
    if (fa === null) {
      if (c.bT == null) c.bT = 1 + Math.random() * 3;
      c.bT -= dt; if (c.bT <= 0) { c.bL = .13; c.bT = c.bDouble ? .18 : 2.2 + Math.random() * 3.5; c.bDouble = !c.bDouble && Math.random() < .2; }
      if (c.bL > 0) { c.bL -= dt; fa = 'blink'; }
    }
    c.face = fa && c.rig.imgs && c.rig.imgs[fa] ? fa : null;
    if (c._fl > 0) { c._fl -= dt; c.tint = [1, 1, 1, (c._flPk || .78) * Math.max(0, Math.min(1, c._fl / (c._flMax || .1)))]; }   // white flash that fades out
  };

  /* ---------- the attacker calls this when a blow lands ---------- */
  function spark(x, y, col, big) {
    FX.custom(.2, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
      for (var i = 0; i < 8; i++) { var a = i / 8 * PI * 2 + .3, r0 = 20 + 60 * u * big, r1 = r0 + 70 * big * (1 - u); ctx.lineWidth = 6 * (1 - u); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke(); }
      FX.glow(ctx, 0, 0, 90 * big, col, .8 * (1 - u)); });
  }
  /* one live label per target: total damage + "n HIT" while blows keep landing */
  function combo(t, d, crit, col) { return;
    var cb = t.cb;
    if (!cb || cb.age > .9) {
      cb = t.cb = { n: 0, sum: 0, age: 0, pop: 0, crit: false, col: col, y: t.top()[1] };
      var e = FX.custom(60, function (ctx) {
        var tp = t.top(), f = cb.age > 1 ? Math.max(0, 1 - (cb.age - 1) / .5) : 1, s = 1 + .45 * cb.pop; cb.y += (tp[1] - 10 - cb.y) * .2;
        ctx.globalAlpha = f; ctx.translate(tp[0], cb.y - 20 * Math.min(1, cb.age * 2)); ctx.scale(s, s); ctx.textAlign = 'center';
        var big = cb.crit ? 58 : cb.sum >= 150 ? 54 : 44; ctx.font = '900 ' + big + 'px "Pretendard","Apple SD Gothic Neo",sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,10,30,.85)';
        var txt = cb.sum + (cb.crit ? '!' : ''); ctx.strokeText(txt, 0, 0); ctx.fillStyle = cb.crit ? '#ffe36b' : '#fff'; ctx.fillText(txt, 0, 0);
        if (cb.n > 1) { ctx.font = '900 24px "Pretendard","Apple SD Gothic Neo",sans-serif'; ctx.lineWidth = 6; ctx.strokeText(cb.n + ' HIT', 0, 30); ctx.fillStyle = cb.col; ctx.fillText(cb.n + ' HIT', 0, 30); }
      }, false, function (dt) { cb.age += dt; cb.pop *= Math.exp(-dt * 12); if (cb.age > 1.5) e.t = e.dur; });
    }
    cb.n++; cb.sum += d; cb.age = 0; cb.pop = 1; cb.crit = cb.crit || !!crit; cb.col = col || cb.col;
  }
  RX.combo = combo;
  function hit(c, o) {
    if (G.LTBA_onMotionHit) G.LTBA_onMotionHit(c);
    o = o || {}; var t = c.foe; if (!t) return;
    var p = t.center(), col = o.c || EL[c.el] || '#fff', kb = o.kb == null ? 1 : o.kb;
    var re = o.re || (kb >= 1.4 || o.crit ? 'heavy' : 'light'), act = c.act, def = act && act.opt && act.opt.def;
    if (def === 'dodge' && t.ko == null) {
      if (act._dodged) { if (!act._mt || act.t - act._mt > .25) { act._mt = act.t; FX.text(p[0] + FX.rnd(-40, 40), t.top()[1], 'MISS', { c: '#cfd6ff', size: 28, dur: .6 }); } return; }
      act._dodged = 1; var gx = t.x + t.root.x * t.dir, gy = t.y;
      FX.custom(.45, function (ctx, u) { RX.ghost(ctx, t, gx, gy, { c: '#ffffff', k: .7, a: .5 * (1 - u), add: true }); });
      t.play(R.dodge); FX.text(p[0], t.top()[1] - 10, 'MISS', { c: '#cfd6ff', size: 44 }); if (G.SFX) G.SFX.whoosh(); return;
    }
    if (def === 'guard' && t.ko == null) {
      if (!act._gd) { act._gd = 1; t.play(R.guard); FX.text(p[0], t.top()[1] - 50, 'GUARD', { c: '#9fe0ff', size: 38 }); }
      if (G.SFX) G.SFX.guard();
      var sx = p[0] + (c.x - t.x > 0 ? 1 : -1) * t.width() * .42;
      FX.custom(.35, function (ctx, u) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(sx, p[1], 30 + 20 * u, t.height() * .45, 0, 0, 7); ctx.stroke(); FX.glow(ctx, sx, p[1], 90, '#9fe0ff', .6 * (1 - u)); });
      FX.burst(sx, p[1], { n: 10, k: 'star', c: '#bfe8ff', v0: 120, v1: 300 });
      var gdm = Math.max(1, Math.round((o.dmg || 70) * .35)); if (t.hpMax) combo(t, gdm, false, '#9fe0ff'); if (t.hpMax) t.hp = Math.max(1, t.hp - gdm); t._fl = .06; return;
    }
    if ((re === 'light' || re === 'heavy') && act && act.a && act.a.down) re = 'down';
    if (re !== 'none' && t.ko == null) t.play(R[re], { kb: kb });
    if (G.SFX) G.SFX.hit(c.el, re, o.crit);
    var CAM = G.CAM; if (CAM) { if ((re === 'launch' || re === 'crush' || re === 'squeeze') && o.crit) { CAM.focus(function () { return t.center(); }, 1.3, .8, 2, 9); FX.slowT = Math.max(FX.slowT, .22); FX.slowK = .35; } else if (re === 'launch') CAM.focus(function () { return t.center(); }, 1.12, .6, 1); else if (o.crit) CAM.focus(function () { return t.center(); }, 1.1, .35, 1, 10); }
    // hit flash: a full white pop on a fresh hit, a softer and shorter one when hits chain quickly (no solid white silhouette)
    var nowT = (G.performance || performance).now() / 1000, chain = t._flAt && nowT - t._flAt < .3; t._flAt = nowT;
    t._flMax = chain ? .07 : .12; t._fl = t._flMax; t._flPk = chain ? .45 : .85;
    var big = (o.big || 1) * (re === 'launch' || re === 'crush' || re === 'squeeze' ? 1.6 : re === 'heavy' ? 1.25 : 1);
    FX.burst(p[0], p[1], { n: Math.round((o.n || 18) * big), k: o.k || 'spore', c: col, v0: 160, v1: 460 * big, s0: 5, s1: 12 });
    FX.ring(p[0], p[1], { c: col, r0: 10, r1: 120 * big, w: 12, dur: .35 });
    spark(p[0], p[1], col, big * .8);
    FX.shake(o.shake || (big > 1.3 ? 14 : 8)); if (o.flash) FX.flash(o.flash, .35);
    FX.stop = Math.max(FX.stop, re === 'launch' || re === 'crush' || re === 'squeeze' ? .13 : o.crit ? .08 : .035);
    var d = o.dmg || (60 + (Math.random() * 40 | 0));
    if (t.hpMax) combo(t, d, o.crit, col);
    if (t.hpMax) {
      t.hp = Math.max(0, (t.hp == null ? t.hpMax : t.hp) - d); t.hpHit = .5;
      if (t.hp <= 0 && t.ko == null) { t.ko = 0; c.winPending = true; FX.slowT = .7; FX.slowK = .3; if (G.SFX) G.SFX.ko(); if (G.CAM) G.CAM.focus(function () { return t.center(); }, 1.35, 1.4, 3, 6); FX.text(p[0], p[1] - 40, 'K.O.', { c: '#ff6a7a', size: 84, dur: 1.4 }); FX.flash('#ffffff', .5); }
    }
    if (o.st && t.ko == null) status(t, o.st, o.stDur);
  }
  RX.hit = hit; RX.dust = dust;
  G.RX = RX;
})(window);
