/*!
 * LTBA Motion runtime v1
 * Cutout (mesh + bone) character animation for Legend Tag Battle Arena.
 * - The character art is split into parts (body mesh, arms, bird, animals, eye overlays).
 * - Bones rotate/translate/scale parts; the body mesh is skinned so hair, cape and skirt bend
 *   smoothly without seams. Face/costume pixels come straight from the original illustration.
 * - Rendering: one WebGL canvas (character) + one 2D canvas (magic effects) per fighter.
 * - When WebGL is unavailable the caller keeps showing the original static image.
 */
(function (global) {
  'use strict';
  var TAU = Math.PI * 2, D2R = Math.PI / 180;

  /* ---------------- easing & keyframe helpers ---------------- */
  var E = {
    lin: function (t) { return t; },
    in: function (t) { return t * t; },
    out: function (t) { return 1 - (1 - t) * (1 - t); },
    io: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out3: function (t) { return 1 - Math.pow(1 - t, 3); },
    in3: function (t) { return t * t * t; }
  };
  // keys: [[time, value, easeOfSegmentEndingHere], ...]
  function K(keys) {
    return function (t) {
      if (t <= keys[0][0]) return keys[0][1];
      for (var i = 1; i < keys.length; i++) {
        var k = keys[i];
        if (t <= k[0]) {
          var p = keys[i - 1], u = (t - p[0]) / (k[0] - p[0] || 1);
          return p[1] + (k[1] - p[1]) * E[k[2] || 'io'](u);
        }
      }
      return keys[keys.length - 1][1];
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash(i) { var x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function pulse(t, a, b) { if (t <= a || t >= b) return 0; return Math.sin(Math.PI * (t - a) / (b - a)); }
  function b64(s) { var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }

  /* ---------------- rig ---------------- */
  function Rig(data, image) {
    var self = this;
    this.data = data; this.image = image;
    this.W = data.size[0]; this.H = data.size[1];
    this.bi = {};
    this.bones = data.bones.map(function (b, i) { self.bi[b.name] = i; return { name: b.name, parentName: b.parent, px: b.pivot[0], py: b.pivot[1] }; });
    this.bones.forEach(function (b) { b.parent = b.parentName == null ? -1 : self.bi[b.parentName]; });
    var AW = data.atlasSize[0], AH = data.atlasSize[1], S = data.scale;
    this.parts = data.parts.map(function (p) {
      var xs = p.xs, ys = p.ys, cols = xs.length, rows = ys.length, n = cols * rows;
      var pos = new Float32Array(n * 2), uv = new Float32Array(n * 2), i, j, k;
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
        k = j * cols + i;
        pos[2 * k] = xs[i]; pos[2 * k + 1] = ys[j];
        uv[2 * k] = ((xs[i] - p.rect[0]) * S + p.atlas[0]) / AW;
        uv[2 * k + 1] = ((ys[j] - p.rect[1]) * S + p.atlas[1]) / AH;
      }
      var occ = typeof p.occ === 'string' ? b64(p.occ) : p.occ, idx = [];
      for (j = 0; j < rows - 1; j++) for (i = 0; i < cols - 1; i++) {
        var c = j * (cols - 1) + i;
        if (occ[c >> 3] & (128 >> (c & 7))) { var a = j * cols + i, b2 = a + 1, c2 = a + cols, d = c2 + 1; idx.push(a, b2, c2, b2, d, c2); }
      }
      var wl = p.w.map(function (x) { return typeof x === 'string' ? b64(x) : x; }), bidx = p.bones.map(function (nm) { return typeof nm === 'number' ? nm : self.bi[nm]; });
      var wb = new Uint8Array(n * 4), ww = new Float32Array(n * 4);
      for (var v = 0; v < n; v++) {
        var list = [];
        for (var q = 0; q < bidx.length; q++) if (wl[q][v] > 0) list.push([bidx[q], wl[q][v]]);
        list.sort(function (x, y) { return y[1] - x[1]; });
        if (!list.length) list = [[bidx[0], 255]];
        list = list.slice(0, 4);
        var s = 0; list.forEach(function (x) { s += x[1]; });
        for (q = 0; q < 4; q++) {
          if (q < list.length) { wb[v * 4 + q] = list[q][0]; ww[v * 4 + q] = list[q][1] / s; }
          else { wb[v * 4 + q] = list[0][0]; ww[v * 4 + q] = 0; }
        }
      }
      return { name: p.name, n: n, pos: pos, uv: uv, idx: new Uint16Array(idx), wb: wb, ww: ww, out: new Float32Array(n * 2), single: bidx.length === 1 ? bidx[0] : -1 };
    });
    this.partIndex = {}; this.parts.forEach(function (p, i) { self.partIndex[p.name] = i; });
  }

  /* ---------------- motions (authored for hero016 / Snow White) ----------------
   * Coordinates are in source-art pixels (1217 x 1293). +x = toward the opponent.
   * Rotation in degrees, positive = clockwise on screen.
   */
  function idle(P, T, a) {
    if (a <= 0) return;
    var br = Math.sin(T * TAU / 3.4);
    P.sy('chest', 0.013 * br * a); P.y('chest', -2 * br * a);
    P.r('head', (1.8 * Math.sin(T * TAU / 5.3) + 0.5 * br) * a);
    P.r('hairL', 3.4 * Math.sin(T * TAU / 3.1 + 0.7) * a);
    P.r('hairR', -3.2 * Math.sin(T * TAU / 3.3 + 1.4) * a);
    P.r('capeL', 1.4 * Math.sin(T * TAU / 4.2) * a);
    P.r('capeL2', 2.6 * Math.sin(T * TAU / 4.2 - 1.1) * a);
    P.r('capeR', -1.3 * Math.sin(T * TAU / 4.5 + 0.5) * a);
    P.r('capeR2', -2.4 * Math.sin(T * TAU / 4.5 - 0.6) * a);
    P.r('skirt', 0.9 * Math.sin(T * TAU / 4.8 + 0.3) * a);
    P.sx('skirt', 0.008 * Math.sin(T * TAU / 3.4 - 0.5) * a);
    P.r('armL', 2.6 * Math.sin(T * TAU / 3.4 + 0.4) * a);
    P.r('armR', -2.2 * Math.sin(T * TAU / 3.6 + 1.2) * a);
    // bird: small head-tilt and an occasional hop
    var u = (T % 5.6) / 5.6;
    P.y('bird', -16 * pulse(u, 0.70, 0.76) * a - 9 * pulse(u, 0.76, 0.80) * a);
    P.r('bird', (7 * pulse(u, 0.25, 0.42) - 5 * pulse(u, 0.48, 0.6)) * a);
    // animals
    P.sy('deer', 0.008 * Math.sin(T * TAU / 3.0 + 0.8) * a);
    P.r('deerHead', 2.4 * Math.sin(T * TAU / 4.4 + 1.0) * a);
    P.sy('rabbit', 0.012 * Math.sin(T * TAU / 2.8) * a);
    P.r('rabbitHead', 2.2 * Math.sin(T * TAU / 3.9 + 2.0) * a);
    var nib = (T % 4.1) / 4.1;
    P.sy('squirrel', (0.012 * Math.sin(T * TAU / 2.5) + 0.02 * (pulse(nib, 0.1, 0.18) + pulse(nib, 0.2, 0.28))) * a);
    // blinking (deterministic pseudo-random schedule)
    var period = 3.9, c = Math.floor(T / period), t0 = c * period + 0.4 + hash(c) * 2.4, dt = T - t0;
    var bl = 0;
    if (dt > 0 && dt < 0.16) bl = 1;
    if (hash(c + 7) > 0.72 && dt > 0.26 && dt < 0.4) bl = 1; // occasional double blink
    P.e.blink = Math.max(P.e.blink, bl * a);
  }

  var MOTIONS = {
    attack: {
      dur: 1.30, idleAmp: 0.25, events: { release: 0.50, impact: 0.64 },
      tr: {
        rx: K([[0, 0], [0.18, -22, 'out'], [0.42, 230, 'io'], [0.84, 230], [1.12, -6, 'io'], [1.30, 0, 'out']]),
        ry: K([[0, 0], [0.18, 0], [0.30, -46, 'out'], [0.42, 0, 'in'], [0.86, 0], [0.98, -30, 'out'], [1.12, 0, 'in'], [1.30, 0]]),
        rs: K([[0, 0], [0.16, -0.04, 'out'], [0.24, 0.035, 'out'], [0.40, 0], [0.46, -0.035, 'out'], [0.58, 0, 'out'], [1.10, 0], [1.16, -0.025, 'out'], [1.30, 0, 'out']]),
        chest: K([[0, 0], [0.18, -5], [0.30, 2], [0.46, 6, 'out'], [0.64, 8, 'out'], [0.86, 4], [1.12, -2], [1.30, 0]]),
        head: K([[0, 0], [0.18, -3], [0.46, 3], [0.64, 4], [0.92, 1], [1.30, 0]]),
        armR: K([[0, 0], [0.18, -34, 'out'], [0.42, -30], [0.53, 24, 'out'], [0.66, 20], [0.86, 10], [1.15, -2], [1.30, 0]]),
        armL: K([[0, 0], [0.18, 12, 'out'], [0.42, -10], [0.56, -16], [0.86, -8], [1.20, 1], [1.30, 0]]),
        trail: K([[0, 0], [0.18, -2], [0.34, 7, 'out'], [0.46, -4], [0.62, 2], [0.86, 0], [1.02, -6, 'out'], [1.16, 3], [1.30, 0]]),
        skirtFlare: K([[0, 0], [0.16, -0.01], [0.30, 0.045, 'out'], [0.44, 0.0], [0.50, 0.02], [0.66, 0], [0.98, 0.03], [1.14, 0], [1.30, 0]]),
        birdY: K([[0, 0], [0.24, -26, 'out'], [0.48, -10], [0.70, -18], [1.0, -6], [1.30, 0]]),
        glow: K([[0, 0], [0.10, 0.35], [0.46, 1, 'in'], [0.56, 1.25], [0.78, 0.25, 'out'], [0.98, 0]])
      },
      update: function (P, t) {
        var m = this.tr, tr = m.trail(t);
        P.x('root', m.rx(t)); P.y('root', m.ry(t)); P.sy('root', m.rs(t)); P.sx('root', -0.5 * m.rs(t));
        P.r('chest', m.chest(t)); P.r('head', m.head(t));
        P.r('armR', m.armR(t)); P.r('armL', m.armL(t));
        P.r('capeL', tr * 0.7); P.r('capeL2', tr * 1.2); P.r('capeR', tr * 0.6); P.r('capeR2', tr * 1.1);
        P.r('hairL', tr * 0.9); P.r('hairR', tr * 0.9); P.r('skirt', tr * 0.4); P.sx('skirt', m.skirtFlare(t));
        P.y('bird', m.birdY(t)); P.r('bird', 6 * Math.sin(t * 22) * pulse(t, 0.1, 0.9));
        P.y('deer', -10 * pulse(t, 0.22, 0.42)); P.y('rabbit', -12 * pulse(t, 0.26, 0.44)); P.y('squirrel', -9 * pulse(t, 0.30, 0.46));
      },
      fx: function (g, t, api) { fxAttack(g, t, api, this.tr.glow(t)); }
    },
    hit: {
      dur: 0.62, idleAmp: 0.4,
      tr: {
        rx: K([[0, 0], [0.06, -46, 'out'], [0.30, -30], [0.62, 0, 'io']]),
        rs: K([[0, 0], [0.05, -0.03, 'out'], [0.18, 0.01], [0.36, 0]]),
        chest: K([[0, 0], [0.06, -7, 'out'], [0.22, -4], [0.62, 0, 'io']]),
        head: K([[0, 0], [0.05, -8, 'out'], [0.26, -4], [0.62, 0, 'io']]),
        flut: K([[0, 0], [0.08, -6, 'out'], [0.26, 4], [0.46, -1], [0.62, 0]]),
        armR: K([[0, 0], [0.06, 12, 'out'], [0.30, 4], [0.62, 0]]),
        armL: K([[0, 0], [0.06, 12, 'out'], [0.30, 3], [0.62, 0]]),
        birdY: K([[0, 0], [0.10, -34, 'out'], [0.40, -20], [0.62, 0, 'in']]),
        flash: K([[0, 0], [0.03, 0.3, 'out'], [0.15, 0, 'out']])
      },
      update: function (P, t) {
        var m = this.tr, f = m.flut(t);
        P.x('root', m.rx(t)); P.sy('root', m.rs(t));
        P.r('chest', m.chest(t)); P.r('head', m.head(t));
        P.r('hairL', f); P.r('hairR', f); P.r('capeL', f * 0.8); P.r('capeL2', f * 1.4); P.r('capeR', f * 0.8); P.r('capeR2', f * 1.4); P.r('skirt', f * 0.4);
        P.r('armR', m.armR(t)); P.r('armL', m.armL(t));
        P.y('bird', m.birdY(t)); P.r('bird', 10 * Math.sin(t * 30) * pulse(t, 0.02, 0.5));
        P.y('deer', -10 * pulse(t, 0.02, 0.2)); P.y('rabbit', -12 * pulse(t, 0.05, 0.24)); P.y('squirrel', -10 * pulse(t, 0.06, 0.25));
        P.e.hurt = t > 0.02 && t < 0.42 ? 1 : 0;
        P.e.flash = Math.max(P.e.flash, m.flash(t));
      }
    },
    guard: {
      dur: 0.72, idleAmp: 0.4, events: { block: 0.16 },
      tr: {
        armR: K([[0, 0], [0.12, 16, 'out'], [0.46, 14], [0.72, 0, 'io']]),
        armL: K([[0, 0], [0.12, -6, 'out'], [0.46, -5], [0.72, 0]]),
        chest: K([[0, 0], [0.12, -3], [0.20, -5, 'out'], [0.46, -2], [0.72, 0]]),
        rx: K([[0, 0], [0.16, 0], [0.22, -18, 'out'], [0.46, -8], [0.72, 0, 'io']]),
        head: K([[0, 0], [0.12, -2], [0.2, -4], [0.72, 0]]),
        flut: K([[0, 0], [0.16, 0], [0.22, -5, 'out'], [0.38, 3], [0.56, -1], [0.72, 0]]),
        shield: K([[0, 0], [0.12, 1, 'out3'], [0.44, 1], [0.70, 0, 'in']])
      },
      update: function (P, t) {
        var m = this.tr, f = m.flut(t);
        P.r('armR', m.armR(t)); P.r('armL', m.armL(t)); P.r('chest', m.chest(t)); P.r('head', m.head(t));
        P.x('root', m.rx(t));
        P.r('hairL', f); P.r('hairR', f); P.r('capeL', f * 0.7); P.r('capeL2', f * 1.2); P.r('capeR', f * 0.7); P.r('capeR2', f * 1.2);
        P.e.blink = Math.max(P.e.blink, t > 0.15 && t < 0.34 ? 1 : 0);
        P.y('bird', -14 * pulse(t, 0.14, 0.5));
      },
      fx: function (g, t, api) { fxShield(g, t, api, this.tr.shield(t)); }
    },
    victory: {
      dur: 1.5, idleAmp: 0.0, hold: true,
      tr: {
        ry: K([[0, 0], [0.14, 0], [0.31, -120, 'out'], [0.48, 0, 'in'], [1.5, 0]]),
        rs: K([[0, 0], [0.13, -0.05, 'out'], [0.21, 0.05], [0.33, 0], [0.48, 0], [0.53, -0.04, 'out'], [0.68, 0, 'out']]),
        armR: K([[0, 0], [0.14, 6], [0.33, -38, 'out'], [0.70, -30], [1.5, -32]]),
        armL: K([[0, 0], [0.14, -6], [0.33, 34, 'out'], [0.70, 26], [1.5, 28]]),
        chest: K([[0, 0], [0.30, -3], [0.62, 1], [1.5, -1]]),
        head: K([[0, 0], [0.30, -4], [0.72, 3], [1.5, 2]]),
        flare: K([[0, 0], [0.30, -5], [0.52, 6, 'out'], [0.80, -2], [1.10, 0]]),
        skirt: K([[0, 0], [0.30, -0.02], [0.52, 0.05, 'out'], [0.72, -0.01], [0.95, 0]]),
        birdY: K([[0, 0], [0.30, -40, 'out'], [0.62, -120, 'out'], [0.95, -90], [1.25, -20], [1.5, 0, 'in']]),
        birdX: K([[0, 0], [0.62, 40], [0.95, 80], [1.25, 30], [1.5, 0]]),
        deerY: K([[0, 0], [0.22, 0], [0.36, -34, 'out'], [0.50, 0, 'in'], [0.76, 0], [0.88, -18, 'out'], [1.0, 0, 'in']]),
        rabY: K([[0, 0], [0.28, 0], [0.42, -38, 'out'], [0.56, 0, 'in'], [0.82, 0], [0.94, -20, 'out'], [1.06, 0, 'in']]),
        sqY: K([[0, 0], [0.34, 0], [0.47, -30, 'out'], [0.60, 0, 'in'], [0.88, 0], [0.98, -16, 'out'], [1.10, 0, 'in']])
      },
      update: function (P, t, T) {
        var m = this.tr, fl = m.flare(t), h = t >= this.dur ? 1 : clamp((t - 1.1) / 0.4, 0, 1);
        var sway = Math.sin(T * TAU / 1.6) * h;
        P.y('root', m.ry(t)); P.sy('root', m.rs(t)); P.sx('root', -0.5 * m.rs(t));
        P.r('armR', m.armR(t) - 5 * sway); P.r('armL', m.armL(t) + 4 * Math.sin(T * TAU / 1.6 + 0.8) * h);
        P.r('chest', m.chest(t) + 1.6 * sway); P.r('head', m.head(t) + 2.2 * sway);
        P.r('capeL', fl * 0.6); P.r('capeL2', fl); P.r('capeR', -fl * 0.6); P.r('capeR2', -fl);
        P.r('hairL', fl * 0.8 + 2 * sway); P.r('hairR', -fl * 0.8 + 2 * sway); P.sx('skirt', m.skirt(t)); P.r('skirt', 1.2 * sway);
        var bx = m.birdX(t), by = m.birdY(t), fly = t < this.dur ? pulse(t, 0.25, 1.45) : 0;
        P.x('bird', bx); P.y('bird', by - 6 * Math.abs(Math.sin(T * 18)) * fly); P.r('bird', 9 * Math.sin(T * 14) * fly);
        P.y('deer', m.deerY(t)); P.y('rabbit', m.rabY(t)); P.y('squirrel', m.sqY(t));
        P.r('deerHead', -6 * pulse(t, 0.2, 1.0)); P.r('rabbitHead', -5 * pulse(t, 0.25, 1.1));
        if (t > 0.12) P.e.happy = 1;
      },
      fx: function (g, t, api) { fxVictory(g, t, api); }
    },
    defeat: {
      dur: 1.5, idleAmp: 0.0, hold: true,
      tr: {
        flash: K([[0, 0], [0.03, 0.3, 'out'], [0.16, 0, 'out']]),
        rx: K([[0, 0], [0.08, -50, 'out'], [0.5, -40], [1.5, -36]]),
        ry: K([[0, 0], [0.5, 0], [0.95, 22, 'in'], [1.5, 22]]),
        rs: K([[0, 0], [0.5, 0], [0.95, -0.06, 'in'], [1.1, -0.05], [1.5, -0.05]]),
        chest: K([[0, 0], [0.10, -8, 'out'], [0.5, -6], [0.98, 9, 'io'], [1.5, 8]]),
        head: K([[0, 0], [0.08, -10, 'out'], [0.5, -6], [1.02, 14, 'io'], [1.5, 13]]),
        armR: K([[0, 0], [0.10, 10, 'out'], [0.6, 8], [1.02, 40, 'io'], [1.5, 38]]),
        armL: K([[0, 0], [0.10, 8, 'out'], [0.6, 0], [1.02, -34, 'io'], [1.5, -32]]),
        flut: K([[0, 0], [0.08, -6, 'out'], [0.3, 3], [0.6, 0], [1.0, 3], [1.5, 2]]),
        birdY: K([[0, 0], [0.16, -42, 'out'], [0.62, -30], [1.1, -8], [1.5, -8]]),
        gray: K([[0, 0], [0.6, 0], [1.3, 0.42]]),
        alpha: K([[0, 1], [0.9, 1], [1.5, 0.78]])
      },
      update: function (P, t) {
        var m = this.tr, f = m.flut(t);
        P.e.flash = Math.max(P.e.flash, m.flash(t));
        P.x('root', m.rx(t)); P.y('root', m.ry(t)); P.sy('root', m.rs(t)); P.sx('root', -0.3 * m.rs(t));
        P.r('chest', m.chest(t)); P.r('head', m.head(t)); P.r('armR', m.armR(t)); P.r('armL', m.armL(t));
        P.r('hairL', f + 3); P.r('hairR', f + 3); P.r('capeL', f * 0.6); P.r('capeL2', f); P.r('capeR', f * 0.6); P.r('capeR2', f);
        P.y('bird', m.birdY(t)); P.r('bird', 8 * Math.sin(t * 20) * pulse(t, 0.05, 1.2));
        P.r('deerHead', 7 * clamp(t / 1.0, 0, 1)); P.r('rabbitHead', 6 * clamp(t / 1.0, 0, 1));
        if (t > 0.02 && t < 0.62) P.e.hurt = 1; else if (t >= 0.62) P.e.blink = 1;
        P.e.gray = m.gray(t); P.e.alpha = m.alpha(t);
      },
      fx: function (g, t, api) { fxDefeat(g, t, api); }
    }
  };

  /* ---------------- effects (2D canvas, world units) ---------------- */
  function star(g, x, y, r, a) {
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.beginPath();
    for (var i = 0; i < 8; i++) { var rr = i % 2 ? r * 0.28 : r, an = i * Math.PI / 4; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    g.closePath(); g.fill(); g.restore();
  }
  function flower(g, x, y, r, rot, a, col) {
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(rot); g.fillStyle = col || '#fffaf0';
    for (var i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.36, r * 0.55, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#f6c544'; g.beginPath(); g.arc(0, 0, r * 0.26, 0, TAU); g.fill(); g.restore();
  }
  function leaf(g, x, y, r, rot, a) {
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(rot); g.fillStyle = '#8fd46a';
    g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.7, 0, 0, r); g.quadraticCurveTo(-r * 0.7, 0, 0, -r); g.fill(); g.restore();
  }
  function fxAttack(g, t, api, glow) {
    var m = api.anchor('mirror');
    if (glow > 0.01) {
      g.save(); g.globalCompositeOperation = 'lighter';
      var R = 150 + 60 * glow, gr = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, R);
      gr.addColorStop(0, 'rgba(255,248,200,' + (0.75 * Math.min(1, glow)) + ')');
      gr.addColorStop(0.35, 'rgba(255,214,90,' + (0.42 * Math.min(1, glow)) + ')');
      gr.addColorStop(1, 'rgba(255,190,60,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, R, 0, TAU); g.fill();
      g.fillStyle = '#fff6c8';
      for (var i = 0; i < 7; i++) {
        var an = t * 5 + i * TAU / 7, rr = 120 - 40 * glow + 18 * Math.sin(t * 9 + i);
        star(g, m.x + Math.cos(an) * rr, m.y + Math.sin(an) * rr * 0.8, 15 + 6 * Math.sin(t * 13 + i), Math.min(1, glow));
      }
      g.restore();
    }
    // release burst + leaves
    var u = (t - 0.50) / 0.32;
    if (u > 0 && u < 1) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(255,236,150,' + (1 - u) + ')'; g.lineWidth = 16 * (1 - u) + 2;
      g.beginPath(); g.arc(m.x + 30, m.y, 60 + 240 * E.out(u), 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,250,215,' + (0.9 * (1 - u)) + ')';
      for (var r = 0; r < 6; r++) {
        var a = -0.9 + r * 0.36, L = 120 + 330 * E.out(u);
        g.save(); g.translate(m.x, m.y); g.rotate(a); g.beginPath(); g.moveTo(40, -5); g.lineTo(L, 0); g.lineTo(40, 5); g.fill(); g.restore();
      }
      g.restore();
      for (var l = 0; l < 9; l++) {
        var s = hash(l + 3), ang = -0.8 + s * 1.6, d = 70 + 420 * E.out(u) * (0.6 + 0.4 * hash(l + 11));
        leaf(g, m.x + Math.cos(ang) * d, m.y + Math.sin(ang) * d + 60 * u * u, 16 + 8 * s, ang + u * 6 * (s - 0.5), 1 - u);
      }
    }
    // dash trail while hopping in
    var w = pulse(t, 0.2, 0.5);
    if (w > 0.02) {
      var c = api.anchor('center');
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(200,255,170,' + (0.5 * w) + ')'; g.lineCap = 'round';
      for (var k = 0; k < 4; k++) { g.lineWidth = 7 - k; var y = c.y - 220 + k * 130; g.beginPath(); g.moveTo(c.x - 380 - k * 30, y); g.lineTo(c.x - 380 + 260 * w - k * 30, y); g.stroke(); }
      g.restore();
    }
  }
  function fxShield(g, t, api, k) {
    if (k <= 0.01) return;
    var c = api.anchor('chestFront'), x = c.x + 210, y = c.y - 60, R = 330 * (0.65 + 0.35 * E.out3(Math.min(1, t / 0.12)));
    var hitU = (t - 0.16) / 0.3, hitF = hitU > 0 && hitU < 1 ? 1 - hitU : 0;
    g.save(); g.globalCompositeOperation = 'lighter';
    var gr = g.createRadialGradient(x, y, R * 0.2, x, y, R);
    gr.addColorStop(0, 'rgba(255,230,120,' + (0.03 * k) + ')'); gr.addColorStop(0.82, 'rgba(255,214,90,' + (0.14 * k + 0.22 * hitF) + ')'); gr.addColorStop(1, 'rgba(255,200,70,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, R * 0.62, R, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,232,140,' + (0.85 * k) + ')'; g.lineWidth = 10 + 10 * hitF;
    g.beginPath(); g.ellipse(x, y, R * 0.6, R * 0.97, 0, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,245,200,' + (0.5 * k) + ')'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y, R * 0.47, R * 0.8, 0, 0, TAU); g.stroke();
    // clover emblem
    g.fillStyle = 'rgba(255,240,170,' + (0.35 * k + 0.4 * hitF) + ')';
    for (var i = 0; i < 4; i++) { var an = i * TAU / 4 + Math.PI / 4; g.beginPath(); g.ellipse(x + Math.cos(an) * 46, y + Math.sin(an) * 46, 40, 30, an, 0, TAU); g.fill(); }
    if (hitF > 0) {
      g.strokeStyle = 'rgba(255,255,230,' + hitF + ')'; g.lineWidth = 8;
      g.beginPath(); g.ellipse(x, y, R * (0.6 + 0.25 * (1 - hitF)), R * (0.97 + 0.3 * (1 - hitF)), 0, 0, TAU); g.stroke();
    }
    g.fillStyle = '#fff3c0';
    for (var s = 0; s < 6; s++) { var a2 = s * 1.7 + t * 3; star(g, x + Math.cos(a2) * R * 0.55, y + Math.sin(a2) * R * 0.9, 14, k * (0.5 + 0.5 * Math.sin(t * 20 + s))); }
    g.restore();
  }
  function fxVictory(g, t, api) {
    var c = api.anchor('center');
    var u = clamp((t - 0.30) / 1.3, 0, 1);
    // two fans of flowers/leaves thrown sideways from the waist — never across the face
    for (var i = 0; i < 14; i++) {
      var s = hash(i + 1), s2 = hash(i + 40), side = i % 2 ? 1 : -1;
      var an = (side > 0 ? 0 : Math.PI) - side * (0.35 + 0.75 * s), sp = 330 + 260 * s2;
      var px = c.x + side * 170 + Math.cos(an) * sp * E.out(u), py = c.y - 520 + Math.sin(an) * sp * E.out(u) + 560 * u * u;
      var a = u > 0 ? (u < 0.7 ? 1 : (1 - u) / 0.3) : 0;
      if (i % 3 === 0) leaf(g, px, py, 17, t * 4 + i, a); else flower(g, px, py, 20 + 7 * s, t * 3 * (s - 0.5) + i, a, i % 4 === 1 ? '#ffd9e6' : '#fffaf0');
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff1b0';
    var tw = t > 1.5 ? 1 : clamp((t - 0.3) / 0.3, 0, 1);
    for (var k = 0; k < 9; k++) {
      var ph = (t * 0.8 + hash(k + 70)) % 1, side2 = k % 2 ? 1 : -1;
      var x = c.x + side2 * (260 + 260 * hash(k + 90)), y = c.y - 1150 + 900 * hash(k + 120);
      star(g, x, y, 14 + 12 * hash(k), tw * Math.sin(Math.PI * ph));
    }
    g.restore();
  }
  function fxDefeat(g, t, api) {
    var c = api.anchor('center');
    for (var i = 0; i < 6; i++) {
      var s = hash(i + 5), u = clamp((t - 0.2 - s * 0.5) / 1.4, 0, 1);
      if (u <= 0) continue;
      var x = c.x - 250 + 500 * hash(i + 31) + 60 * Math.sin(u * 7 + i), y = c.y - 500 + 900 * u;
      flower(g, x, y, 18, u * 8 + i, (1 - u) * 0.8, '#f3efe6');
    }
  }

  /* ---------------- auto (lite) rig: whole-art mesh built from the silhouette ----------------
   * Used for characters that have no hand-made rig yet. The original illustration is used as the
   * texture; the body mesh bends (breathing, waist lean, head tilt, outer cloth/hair flutter).
   * Arms and weapons do NOT move separately in this mode.
   */
  function sstep(v, a, b) { var t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function packBits(arr) { var o = new Uint8Array(Math.ceil(arr.length / 8)); for (var i = 0; i < arr.length; i++) if (arr[i]) o[i >> 3] |= 128 >> (i & 7); return o; }
  function buildAutoRig(img) {
    var W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, f = 4;
    var sw = Math.ceil(W / f), sh = Math.ceil(H / f), c = document.createElement('canvas');
    c.width = sw; c.height = sh; var g = c.getContext('2d'); g.drawImage(img, 0, 0, sw, sh);
    var px = g.getImageData(0, 0, sw, sh).data, A = new Uint8Array(sw * sh), i, x, y;
    for (i = 0; i < sw * sh; i++) A[i] = px[i * 4 + 3];
    var x0 = sw, x1 = 0, y0 = sh, y1 = 0;
    for (y = 0; y < sh; y++) for (x = 0; x < sw; x++) if (A[y * sw + x] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) { x0 = 0; x1 = sw - 1; y0 = 0; y1 = sh - 1; }
    function meanX(ya, yb) { var s = 0, n = 0; for (var yy = Math.max(0, ya | 0); yy <= Math.min(sh - 1, yb | 0); yy++) for (var xx = x0; xx <= x1; xx++) { var a = A[yy * sw + xx]; if (a > 40) { s += xx * a; n += a; } } return n ? s / n : (x0 + x1) / 2; }
    var hS = y1 - y0 + 1;
    var m = { x0: x0 * f, x1: (x1 + 1) * f, y0: y0 * f, y1: (y1 + 1) * f };
    m.h = m.y1 - m.y0; m.w = m.x1 - m.x0;
    m.cx = meanX(y1 - hS * 0.14, y1) * f + f / 2;            // feet centre
    m.hx = meanX(y0, y0 + hS * 0.22) * f + f / 2;            // head centre
    m.waist = m.y0 + 0.52 * m.h; m.neck = m.y0 + 0.28 * m.h;
    var step = 24, xs = [], ys = [];
    for (x = 0; x < W; x += step) xs.push(x); xs.push(W);
    for (y = 0; y < H; y += step) ys.push(y); ys.push(H);
    var cols = xs.length, rows = ys.length, occ = [];
    for (var j = 0; j < rows - 1; j++) for (i = 0; i < cols - 1; i++) {
      var on = 0, ax = Math.max(0, Math.floor(xs[i] / f) - 1), bx = Math.min(sw - 1, Math.ceil(xs[i + 1] / f) + 1), ay = Math.max(0, Math.floor(ys[j] / f) - 1), by = Math.min(sh - 1, Math.ceil(ys[j + 1] / f) + 1);
      for (y = ay; y <= by && !on; y++) for (x = ax; x <= bx; x++) if (A[y * sw + x] > 0) { on = 1; break; }
      occ.push(on);
    }
    var n = cols * rows, wR = new Uint8Array(n), wC = new Uint8Array(n), wH = new Uint8Array(n), wO = new Uint8Array(n), wL = new Uint8Array(n);
    for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
      var vx = xs[i], vy = ys[j], k = j * cols + i, h = m.h;
      var root = 1, chest = sstep(-vy, -(m.waist + 0.10 * h), -(m.waist - 0.08 * h));
      var dxh = (vx - m.hx) / (0.24 * h);
      var head = sstep(-vy, -(m.neck + 0.05 * h), -(m.neck - 0.05 * h)) * Math.exp(-dxh * dxh);
      var outer = sstep(Math.abs(vx - m.cx), 0.16 * h, 0.36 * h) * sstep(vy, m.y0 + 0.10 * h, m.y0 + 0.28 * h) * (1 - sstep(vy, m.y1 - 0.26 * h, m.y1 - 0.10 * h));
      var lower = sstep(vy, m.waist, m.waist + 0.18 * h) * (1 - sstep(vy, m.y1 - 0.22 * h, m.y1 - 0.08 * h));
      // nested: chest from root, head & outer from chest, lower from root
      var c1 = root * chest; root -= c1;
      var h1 = c1 * head; c1 -= h1;
      var o1 = c1 * outer; c1 -= o1;
      var l1 = root * lower; root -= l1;
      wR[k] = Math.round(root * 255); wC[k] = Math.round(c1 * 255); wH[k] = Math.round(h1 * 255); wO[k] = Math.round(o1 * 255); wL[k] = Math.round(l1 * 255);
    }
    var data = {
      kind: 'auto', size: [W, H], scale: 1, atlasSize: [W, H], metrics: m,
      bones: [{ name: 'root', parent: null, pivot: [m.cx, m.y1] }, { name: 'chest', parent: 'root', pivot: [m.cx, m.waist] },
        { name: 'head', parent: 'chest', pivot: [m.hx, m.neck] }, { name: 'outer', parent: 'chest', pivot: [m.cx, m.y0 + 0.4 * m.h] },
        { name: 'lower', parent: 'root', pivot: [m.cx, m.waist] }],
      parts: [{ name: 'body', atlas: [0, 0, W, H], rect: [0, 0, W, H], xs: xs, ys: ys, occ: packBits(occ), bones: ['root', 'chest', 'head', 'outer', 'lower'], w: [wR, wC, wH, wO, wL] }],
      anchors: { cast: [m.cx + 0.20 * m.h, m.y0 + 0.42 * m.h], chestFront: [m.cx + 0.12 * m.h, m.y0 + 0.45 * m.h], center: [m.cx, m.y1] }
    };
    return new Rig(data, img);
  }

  var AUTO_TPL = {
    melee: { dur: 1.05, events: { impact: 0.42 }, dash: 1,
      rx: [[0, 0], [0.16, -0.04, 'out'], [0.38, 0.30], [0.66, 0.30], [0.94, 0], [1.05, 0]],
      ry: [[0, 0], [0.16, 0], [0.27, -0.04, 'out'], [0.38, 0, 'in'], [0.66, 0], [0.80, -0.025, 'out'], [0.94, 0, 'in']],
      rs: [[0, 0], [0.14, -0.04, 'out'], [0.24, 0.03], [0.38, -0.03, 'out'], [0.50, 0], [0.94, -0.02], [1.05, 0]],
      chest: [[0, 0], [0.16, -9, 'out'], [0.40, 12, 'out'], [0.62, 8], [0.94, 0]],
      head: [[0, 0], [0.16, -4], [0.42, 5], [0.94, 0]],
      flut: [[0, 0], [0.16, -1], [0.32, 4], [0.44, -3], [0.60, 1], [0.86, -3], [1.05, 0]] },
    smash: { dur: 1.15, events: { impact: 0.48 }, dash: 1,
      rx: [[0, 0], [0.22, -0.05, 'out'], [0.44, 0.26], [0.74, 0.26], [1.02, 0], [1.15, 0]],
      ry: [[0, 0], [0.20, 0], [0.33, -0.06, 'out'], [0.46, 0, 'in'], [0.74, 0], [0.88, -0.025, 'out'], [1.02, 0, 'in']],
      rs: [[0, 0], [0.20, -0.05, 'out'], [0.32, 0.04], [0.46, -0.06, 'out'], [0.60, 0], [1.02, -0.02], [1.15, 0]],
      chest: [[0, 0], [0.24, -14, 'out'], [0.46, 16, 'in'], [0.66, 10], [1.02, 0]],
      head: [[0, 0], [0.24, -6], [0.48, 6], [1.02, 0]],
      flut: [[0, 0], [0.24, -2], [0.40, 5], [0.50, -4], [0.70, 1], [0.92, -3], [1.15, 0]] },
    charge: { dur: 1.0, events: { impact: 0.36 }, dash: 1,
      rx: [[0, 0], [0.14, -0.06, 'out'], [0.36, 0.38, 'in3'], [0.60, 0.36], [0.90, 0], [1.0, 0]],
      ry: [[0, 0], [1.0, 0]],
      rs: [[0, 0], [0.14, -0.05, 'out'], [0.30, 0.02], [0.38, -0.04, 'out'], [0.50, 0], [1.0, 0]],
      chest: [[0, 0], [0.14, -5], [0.30, 12], [0.50, 8], [0.90, 0]],
      head: [[0, 0], [0.14, -2], [0.36, 4], [0.90, 0]],
      flut: [[0, 0], [0.14, -1], [0.30, 6], [0.42, -3], [0.60, 1], [0.84, -3], [1.0, 0]] },
    beast: { dur: 1.1, events: { impact: 0.44 }, dash: 1,
      rx: [[0, 0], [0.20, -0.03, 'out'], [0.44, 0.34], [0.70, 0.34], [1.0, 0], [1.1, 0]],
      ry: [[0, 0], [0.20, 0], [0.32, -0.10, 'out'], [0.44, 0, 'in'], [0.80, 0], [0.90, -0.03, 'out'], [1.0, 0, 'in']],
      rs: [[0, 0], [0.20, -0.09, 'out'], [0.30, 0.05], [0.44, -0.04, 'out'], [0.56, 0], [1.1, 0]],
      chest: [[0, 0], [0.20, 6], [0.34, -4], [0.46, 10, 'out'], [0.70, 4], [1.0, 0]],
      head: [[0, 0], [0.20, 4], [0.44, 6], [1.0, 0]],
      flut: [[0, 0], [0.20, 1], [0.34, 5], [0.46, -4], [0.64, 1], [0.92, -3], [1.1, 0]] },
    ranged: { dur: 0.95, events: { release: 0.36, impact: 0.50 }, flashAt: 0.36,
      rx: [[0, 0], [0.20, -0.05, 'out'], [0.60, -0.05], [0.92, 0]],
      ry: [[0, 0], [0.95, 0]],
      rs: [[0, 0], [0.20, -0.02], [0.36, 0], [0.40, -0.02, 'out'], [0.55, 0]],
      chest: [[0, 0], [0.22, -7, 'out'], [0.36, -7], [0.42, 4, 'out'], [0.60, 2], [0.92, 0]],
      head: [[0, 0], [0.22, -2], [0.42, 2], [0.90, 0]],
      flut: [[0, 0], [0.22, 2], [0.40, -2], [0.60, 1], [0.95, 0]] },
    magic: { dur: 1.05, events: { release: 0.46, impact: 0.60 }, glow: 1,
      rx: [[0, 0], [0.46, 0.03], [0.70, 0.03], [1.0, 0]],
      ry: [[0, 0], [0.30, -0.03, 'out'], [0.60, -0.035], [0.95, 0]],
      rs: [[0, 0], [0.30, 0.02], [0.46, -0.02, 'out'], [0.60, 0]],
      chest: [[0, 0], [0.30, -6, 'out'], [0.46, 6, 'out'], [0.70, 3], [1.0, 0]],
      head: [[0, 0], [0.30, -3], [0.50, 3], [1.0, 0]],
      flut: [[0, 0], [0.30, 3], [0.48, -3], [0.70, 2], [1.0, 0]] },
    grow: { dur: 1.05, events: { release: 0.50, impact: 0.62 }, glow: 1,
      rx: [[0, 0], [0.50, 0.04], [0.74, 0.04], [1.0, 0]],
      ry: [[0, 0], [1.05, 0]],
      rs: [[0, 0], [0.25, -0.12, 'out'], [0.45, 0.08, 'out'], [0.62, 0.02], [0.85, 0], [1.05, 0]],
      chest: [[0, 0], [0.25, 6], [0.45, -4], [0.55, 6], [1.0, 0]],
      head: [[0, 0], [0.25, 3], [0.50, -2], [1.0, 0]],
      flut: [[0, 0], [0.25, -2], [0.45, 4], [0.65, -2], [1.0, 0]] }
  };
  function scaleKeys(keys, k) { return keys.map(function (q) { return [q[0], q[1] * k, q[2]]; }); }
  /* Hand-authored Aladdin performance on a weighted mesh. */
  function aladdinSet(m, color, style) {
    var h=m.h, strength=m.motionScale==null?1:m.motionScale, col=color||'#ff8654';
    function channels(spec){var tr={};Object.keys(spec).forEach(function(k){tr[k]=K(spec[k])});return function(P,t){
      if(tr.x)P.x('root',tr.x(t)*h*strength);if(tr.y)P.y('root',tr.y(t)*h*strength);
      if(tr.chest)P.r('chest',tr.chest(t)*strength);if(tr.head)P.r('head',tr.head(t)*strength);
      if(tr.lamp)P.r('lampArm',tr.lamp(t)*strength);if(tr.hand)P.r('handArm',tr.hand(t)*.55*strength);
      if(tr.legL)P.r('legL',tr.legL(t)*strength);if(tr.legR)P.r('legR',tr.legR(t)*strength);
      if(tr.flash)P.e.flash=tr.flash(t);if(tr.gray)P.e.gray=tr.gray(t);
    }}
    function idle(P,t,a){var breath=Math.sin(t*TAU/3.4);P.y('chest',-h*.003*breath*a);P.r('chest',1.1*breath*a);P.r('head',1.3*Math.sin(t*TAU/5)*a);P.r('lampArm',1.4*Math.sin(t*TAU/4.1)*a);P.r('handArm',1.6*Math.sin(t*TAU/3.8+1)*a)}
    var charge=K([[0,0],[.22,.15],[.72,1,'in'],[.94,1.2],[1.12,0,'out'],[1.65,0]]);
    var attack={dur:1.65,idleAmp:.15,events:{release:.96,impact:1.26},update:channels({
      x:[[0,0],[.5,-.018],[.9,-.012],[1.05,.035,'out'],[1.4,.015],[1.65,0]],
      y:[[0,0],[.42,-.008],[.82,-.017],[1.2,-.008],[1.65,0]],
      chest:[[0,0],[.42,-3],[.78,-4],[1.02,5,'out'],[1.3,2],[1.65,0]],head:[[0,0],[.52,-3],[1.04,3],[1.65,0]],
      lamp:[[0,0],[.38,12],[.72,17],[.90,13],[1.02,-14,'out'],[1.26,-11],[1.65,0]],
      hand:[[0,0],[.52,12],[.78,18],[1.04,-10,'out'],[1.3,-6],[1.65,0]],legL:[[0,0],[.7,2],[1.1,-2],[1.65,0]],legR:[[0,0],[.7,-2],[1.1,3],[1.65,0]]}),
      fx:function(g,t,api){var k=charge(t);if(k<.01)return;var p=api.anchor('cast'),r=h*(.045+.09*k);g.save();g.globalCompositeOperation='lighter';var gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);gr.addColorStop(0,'rgba(255,255,230,'+Math.min(1,k)+')');var hex=col.replace('#','');var cr=parseInt(hex.slice(0,2),16)||255,cg=parseInt(hex.slice(2,4),16)||170,cb=parseInt(hex.slice(4,6),16)||60;gr.addColorStop(.36,'rgba('+cr+','+cg+','+cb+','+(.65*Math.min(1,k))+')');gr.addColorStop(1,'rgba('+cr+','+cg+','+cb+',0)');g.fillStyle=gr;g.beginPath();g.arc(p.x,p.y,r,0,TAU);g.fill();g.fillStyle='#ffeda3';for(var i=0;i<7;i++){var ang=t*6+i*TAU/7,rr=h*(.10-.035*Math.min(1,k));star(g,p.x+Math.cos(ang)*rr,p.y+Math.sin(ang)*rr,.012*h,Math.min(1,k))}g.restore()}};
    if(style==='sword'||style==='club'||style==='beast_custom') {
      var heavy=style==='club';attack.events={impact:1.02};
      attack.update=channels({x:[[0,0],[.52,-.025],[.8,-.02],[1.04,.075],[1.3,.03],[1.65,0]],
        y:[[0,0],[.8,-.012],[1.05,.004],[1.65,0]],chest:[[0,0],[.6,-7],[.88,-8],[1.05,10],[1.3,3],[1.65,0]],head:[[0,0],[.7,-3],[1.05,4],[1.65,0]],
        lamp:[[0,0],[.55,heavy?24:17],[.85,heavy?29:22],[1.04,heavy?-23:-18],[1.3,-8],[1.65,0]],hand:[[0,0],[.65,-8],[1.05,8],[1.65,0]],legL:[[0,0],[1.04,-4],[1.65,0]],legR:[[0,0],[1.04,4],[1.65,0]]});
      attack.fx=function(g,t,api){var u=(t-.94)/.23;if(u<=0||u>=1)return;var p=api.anchor('cast');g.save();g.globalCompositeOperation='lighter';g.strokeStyle=heavy?'rgba(255,204,114,'+(1-u)+')':'rgba(255,240,200,'+(1-u)+')';g.lineWidth=h*.018;g.beginPath();g.arc(p.x,p.y,h*(.06+.08*u),-.9,1.1);g.stroke();g.restore();};
    }
    if(style==='beast_custom') {attack.events={impact:1.02};attack.update=channels({x:[[0,0],[.55,-.025],[.83,-.02],[1.02,.09],[1.3,.03],[1.65,0]],y:[[0,0],[.7,-.015],[.93,-.05],[1.06,0],[1.65,0]],chest:[[0,0],[.7,-4],[1.05,7],[1.65,0]],head:[[0,0],[.7,4],[1.05,-6],[1.65,0]],lamp:[[0,0],[.8,10],[1.05,-13],[1.65,0]],hand:[[0,0],[.8,-9],[1.05,12],[1.65,0]],legL:[[0,0],[.9,-7],[1.05,7],[1.65,0]],legR:[[0,0],[.9,7],[1.05,-7],[1.65,0]]});}
    if(style==='gun'||style==='bow_custom') {attack.events={release:.96,impact:1.26};}
    var result={idle:idle,motions:{attack:attack,
      guard:{dur:.9,idleAmp:.15,events:{block:.3},update:channels({x:[[0,0],[.28,-.015],[.65,-.01],[.9,0]],chest:[[0,0],[.25,-5],[.65,-3],[.9,0]],head:[[0,0],[.25,-2],[.9,0]],lamp:[[0,0],[.25,18,'out'],[.65,15],[.9,0]],hand:[[0,0],[.25,-22,'out'],[.65,-16],[.9,0]]})},
      hit:{dur:.72,idleAmp:.1,update:channels({x:[[0,0],[.09,-.035,'out'],[.34,-.02],[.72,0]],chest:[[0,0],[.09,-7,'out'],[.35,-3],[.72,0]],head:[[0,0],[.1,-8],[.35,-2],[.72,0]],lamp:[[0,0],[.15,16],[.42,7],[.72,0]],hand:[[0,0],[.13,-18],[.4,-8],[.72,0]],legL:[[0,0],[.18,3],[.72,0]],legR:[[0,0],[.18,-3],[.72,0]],flash:[[0,0],[.04,.3],[.2,0]]})},
      victory:{dur:1.65,idleAmp:0,hold:true,update:channels({y:[[0,0],[.16,0],[.42,-.06,'out'],[.63,0,'in'],[.92,0],[1.1,-.025],[1.3,0],[1.65,0]],chest:[[0,0],[.4,4],[.8,-2],[1.2,1],[1.65,0]],head:[[0,0],[.42,-3],[.8,2],[1.65,0]],lamp:[[0,0],[.42,20,'out'],[.85,16],[1.3,22],[1.65,17]],hand:[[0,0],[.4,-25,'out'],[.85,-20],[1.3,-25],[1.65,-20]],legL:[[0,0],[.42,8],[.63,0],[1.1,4],[1.3,0]],legR:[[0,0],[.42,-7],[.63,0],[1.1,-3],[1.3,0]]}),fx:function(g,t,api){var p=api.anchor('center');g.save();g.globalCompositeOperation='lighter';g.fillStyle='#ffe8a3';for(var i=0;i<8;i++){var f=(t*.7+hash(i+22))%1;star(g,p.x+(hash(i+52)-.5)*h*.8,p.y-(.25+hash(i+70)*.75)*h,.012*h,Math.sin(Math.PI*f)*Math.min(1,t*2))}g.restore()}},
      defeat:{dur:1.4,idleAmp:0,hold:true,update:channels({x:[[0,0],[.15,-.035],[1.4,-.035]],chest:[[0,0],[.2,-5],[1.1,10],[1.4,9]],head:[[0,0],[.2,-6],[1.2,12]],lamp:[[0,0],[.2,12],[1.2,18]],hand:[[0,0],[.2,-10],[1.2,8]],gray:[[0,0],[.6,0],[1.4,.4]]})}
    }};
    [['attack','blink'],['guard','blink'],['hit','hurt'],['victory','happy'],['defeat','hurt']].forEach(function(pair){
      var motion=result.motions[pair[0]], base=motion.update, dur=motion.dur;
      motion.update=function(P,t,T){base.call(this,P,t,T);var fade=Math.min(1,t/.10);if(!motion.hold)fade=Math.min(fade,Math.max(0,(dur-t)/.15));P.e[pair[1]]=fade;};
    });
    return result;
  }

  function autoSet(m, tplName, color) {
    if (["aladdin","sword","club","gun","beast_custom","magic_custom","bow_custom"].indexOf(tplName)>=0) return aladdinSet(m, color, tplName);
    var h = m.h, T = AUTO_TPL[tplName] || AUTO_TPL.melee, col = color || '#ffdc80';
    function idleA(P, t, a) {
      if (a <= 0) return;
      var br = Math.sin(t * TAU / 3.3);
      P.sy('chest', 0.012 * br * a); P.y('chest', -0.002 * h * br * a);
      P.r('head', (1.4 * Math.sin(t * TAU / 5.1) + 0.4 * br) * a);
      P.r('lower', 0.7 * Math.sin(t * TAU / 4.6 + 0.4) * a);
      P.sx('outer', 0.012 * Math.sin(t * TAU / 3.9 + 1.1) * a); P.r('outer', 0.6 * Math.sin(t * TAU / 4.3) * a);
    }
    function compile(spec) {
      var tr = {}, keys = ['rx', 'ry', 'rs', 'chest', 'head', 'flut', 'flash', 'gray', 'alpha'];
      keys.forEach(function (n) { if (spec[n]) tr[n] = K(n === 'rx' || n === 'ry' ? scaleKeys(spec[n], h) : spec[n]); });
      return function (P, t) {
        if (tr.rx) P.x('root', tr.rx(t)); if (tr.ry) P.y('root', tr.ry(t));
        if (tr.rs) { var s = tr.rs(t); P.sy('root', s); P.sx('root', -0.5 * s); }
        if (tr.chest) P.r('chest', tr.chest(t)); if (tr.head) P.r('head', tr.head(t));
        if (tr.flut) { var f = tr.flut(t); P.r('outer', f * 0.5); P.r('lower', f * 0.35); P.sx('outer', f * 0.006); }
        if (tr.flash) P.e.flash = Math.max(P.e.flash, tr.flash(t));
        if (tr.gray) P.e.gray = tr.gray(t); if (tr.alpha) P.e.alpha = tr.alpha(t);
      };
    }
    function rgba(a) { var c = col.replace('#', ''), r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
    var glowK = K([[0, 0], [0.10, 0.3], [T.events.release - 0.04, 1, 'in'], [T.events.release + 0.04, 1.2], [T.events.release + 0.24, 0.2, 'out'], [T.events.release + 0.44, 0]]);
    var atk = { dur: T.dur, idleAmp: 0.25, events: T.events, update: compile(T),
      fx: function (g, t, api) {
        var p = api.anchor('cast');
        if (T.glow) {
          var k = glowK(t);
          if (k > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; var R = 0.12 * h + 0.05 * h * k, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
            gr.addColorStop(0, 'rgba(255,255,240,' + 0.7 * Math.min(1, k) + ')'); gr.addColorStop(0.4, rgba(0.45 * Math.min(1, k))); gr.addColorStop(1, rgba(0));
            g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.fill(); g.fillStyle = '#fff6d0';
            for (var i = 0; i < 6; i++) { var an = t * 5 + i * TAU / 6, rr = 0.09 * h - 0.03 * h * k; star(g, p.x + Math.cos(an) * rr, p.y + Math.sin(an) * rr * 0.8, 0.012 * h, Math.min(1, k)); }
            g.restore(); }
        }
        if (T.flashAt != null) {
          var u = (t - T.flashAt) / 0.18;
          if (u > 0 && u < 1) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(1 - u); g.lineWidth = 0.012 * h;
            g.beginPath(); g.arc(p.x, p.y, 0.03 * h + 0.12 * h * E.out(u), 0, TAU); g.stroke(); g.restore(); }
        }
        if (T.dash) {
          var w = pulse(t, T.events.impact - 0.26, T.events.impact + 0.04);
          if (w > 0.02) { var c = api.anchor('center'); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(0.5 * w); g.lineCap = 'round';
            for (var q = 0; q < 4; q++) { g.lineWidth = 0.006 * h - q * 0.001 * h; var yy = c.y - 0.75 * h + q * 0.14 * h; g.beginPath(); g.moveTo(c.x - 0.32 * h - q * 0.02 * h, yy); g.lineTo(c.x - 0.32 * h + 0.22 * h * w - q * 0.02 * h, yy); g.stroke(); }
            g.restore(); }
        }
      } };
    var sets = {
      attack: atk,
      hit: { dur: 0.55, idleAmp: 0.4, update: compile({ rx: [[0, 0], [0.06, -0.05, 'out'], [0.28, -0.035], [0.55, 0]], rs: [[0, 0], [0.05, -0.03, 'out'], [0.18, 0.01], [0.34, 0]],
        chest: [[0, 0], [0.06, -7, 'out'], [0.22, -4], [0.55, 0]], head: [[0, 0], [0.05, -7, 'out'], [0.25, -3], [0.55, 0]], flut: [[0, 0], [0.08, -4, 'out'], [0.25, 3], [0.55, 0]],
        flash: [[0, 0], [0.03, 0.3, 'out'], [0.15, 0, 'out']] }) },
      guard: { dur: 0.6, idleAmp: 0.4, events: { block: 0.14 }, update: compile({ rx: [[0, 0], [0.14, 0], [0.20, -0.025, 'out'], [0.42, -0.01], [0.60, 0]],
        rs: [[0, 0], [0.12, -0.03, 'out'], [0.30, 0], [0.60, 0]], chest: [[0, 0], [0.12, -5, 'out'], [0.40, -3], [0.60, 0]], head: [[0, 0], [0.12, -3], [0.60, 0]], flut: [[0, 0], [0.16, 0], [0.22, -3, 'out'], [0.40, 2], [0.60, 0]] }) },
      victory: { dur: 1.2, idleAmp: 0, hold: true, update: (function () {
        var base = compile({ ry: [[0, 0], [0.12, 0], [0.28, -0.09, 'out'], [0.44, 0, 'in'], [0.62, 0], [0.74, -0.04, 'out'], [0.86, 0, 'in']],
          rs: [[0, 0], [0.10, -0.05, 'out'], [0.20, 0.05], [0.32, 0], [0.44, 0], [0.50, -0.04, 'out'], [0.62, 0], [0.86, 0], [0.90, -0.025], [1.0, 0]],
          chest: [[0, 0], [0.28, -4], [0.60, 2], [1.2, 0]], flut: [[0, 0], [0.28, -3], [0.46, 5], [0.70, -2], [1.0, 0]] });
        return function (P, t, Tg) { base(P, t); var hh = t >= 1.2 ? 1 : sstep(t, 0.9, 1.2), s = Math.sin(Tg * TAU / 1.6) * hh;
          P.r('chest', 2 * s); P.r('head', 2.5 * s); P.sy('chest', 0.012 * Math.sin(Tg * TAU / 2.2) * hh); P.r('outer', 1.2 * s); }; })(),
        fx: function (g, t, api) { var c = api.anchor('center'), tw = t > 1.2 ? 1 : sstep(t, 0.25, 0.55); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff1b0';
          for (var k = 0; k < 8; k++) { var ph = (t * 0.8 + hash(k + 70)) % 1, sd = k % 2 ? 1 : -1; star(g, c.x + sd * (0.22 + 0.2 * hash(k + 90)) * h, c.y - (0.35 + 0.6 * hash(k + 120)) * h, (0.012 + 0.01 * hash(k)) * h, tw * Math.sin(Math.PI * ph)); }
          g.restore(); } },
      defeat: { dur: 1.4, idleAmp: 0, hold: true, update: compile({ flash: [[0, 0], [0.03, 0.3, 'out'], [0.16, 0, 'out']],
        rx: [[0, 0], [0.08, -0.05, 'out'], [0.5, -0.04], [1.4, -0.035]], ry: [[0, 0], [0.5, 0], [0.95, 0.03, 'in'], [1.4, 0.03]],
        rs: [[0, 0], [0.5, 0], [0.95, -0.07, 'in'], [1.1, -0.06], [1.4, -0.06]], chest: [[0, 0], [0.10, -8, 'out'], [0.5, -5], [1.0, 10], [1.4, 9]],
        head: [[0, 0], [0.08, -9, 'out'], [0.5, -5], [1.02, 13], [1.4, 12]], flut: [[0, 0], [0.08, -4], [0.3, 2], [1.0, 2], [1.4, 2]],
        gray: [[0, 0], [0.6, 0], [1.3, 0.42]], alpha: [[0, 1], [0.9, 1], [1.4, 0.8]] }) }
    };
    return { idle: idleA, motions: sets };
  }

  /* ---------------- generic full-rig motion set (config in rig.json → data.motion) ----------------
   * Bones used when present: root, chest, head, armF (weapon/front arm), armB (other arm), plus any cloth/hair bones
   * listed in cfg.cloth = [[bone, amp°, period s, phase, trailMul]]. Arm angle convention: negative = lift / swing forward.
   */
  var STYLE = {
    slash: { dur: 1.15, ev: { impact: 0.48 }, dash: 0.24, armF: [[0, 0], [0.18, -46, 'out'], [0.38, -52], [0.47, 24, 'in'], [0.60, 20], [0.80, 9], [1.08, 0]], chest: [[0, 0], [0.18, -8, 'out'], [0.38, -4], [0.48, 10, 'out'], [0.66, 7], [1.02, 0]], fx: 'arc' },
    smash: { dur: 1.22, ev: { impact: 0.54 }, dash: 0.2, armF: [[0, 0], [0.26, -62, 'out'], [0.46, -68], [0.54, 26, 'in'], [0.70, 20], [0.92, 8], [1.15, 0]], chest: [[0, 0], [0.26, -12, 'out'], [0.46, -8], [0.55, 14, 'in'], [0.74, 9], [1.10, 0]], fx: 'quake' },
    thrust: { dur: 1.05, ev: { impact: 0.42 }, dash: 0.3, armF: [[0, 0], [0.18, 14, 'out'], [0.34, 16], [0.42, -10, 'in'], [0.62, -6], [0.98, 0]], chest: [[0, 0], [0.18, -6, 'out'], [0.42, 9, 'in'], [0.64, 6], [0.98, 0]], fx: 'line' },
    dash: { dur: 1.0, ev: { impact: 0.38 }, dash: 0.36, armF: [[0, 0], [0.16, 16, 'out'], [0.34, 12], [0.40, -18, 'in'], [0.60, -10], [0.92, 0]], chest: [[0, 0], [0.16, -6], [0.32, 12], [0.50, 8], [0.92, 0]], fx: 'claw' },
    shoot: { dur: 0.98, ev: { release: 0.38, impact: 0.52 }, dash: 0, armF: [[0, 0], [0.22, 8, 'out'], [0.36, 9], [0.40, -6, 'out'], [0.58, -3], [0.92, 0]], chest: [[0, 0], [0.22, -6, 'out'], [0.36, -7], [0.42, 4, 'out'], [0.62, 2], [0.92, 0]], fx: 'muzzle' },
    cast: { dur: 1.08, ev: { release: 0.48, impact: 0.62 }, dash: 0, armF: [[0, 0], [0.30, -22, 'out'], [0.44, -26], [0.50, -34, 'out'], [0.70, -18], [1.02, 0]], chest: [[0, 0], [0.30, -6, 'out'], [0.48, 6, 'out'], [0.72, 3], [1.02, 0]], fx: 'glow' }
  };
  function generic(cfg, data) {
    var st = STYLE[cfg.style] || STYLE.slash, h = cfg.h || data.size[1], sw = cfg.swing == null ? 1 : cfg.swing, bw = cfg.swingB == null ? sw : cfg.swingB;
    var col = cfg.color || '#ffdc80', cloth = cfg.cloth || [];
    function rgba(a) { var c = col.replace('#', ''); return 'rgba(' + parseInt(c.substr(0, 2), 16) + ',' + parseInt(c.substr(2, 2), 16) + ',' + parseInt(c.substr(4, 2), 16) + ',' + a + ')'; }
    function scaleK(keys, k) { return keys.map(function (q) { return [q[0], q[1] * k, q[2]]; }); }
    function cl(P, f) { for (var i = 0; i < cloth.length; i++) P.r(cloth[i][0], f * (cloth[i][4] == null ? 1 : cloth[i][4])); }
    function idleFn(P, T, a) {
      if (a <= 0) return;
      var br = Math.sin(T * TAU / 3.3);
      P.sy('chest', 0.012 * br * a); P.y('chest', -0.0018 * h * br * a);
      P.r('head', (1.5 * Math.sin(T * TAU / 5.0) + 0.5 * br) * a);
      for (var i = 0; i < cloth.length; i++) { var c = cloth[i]; P.r(c[0], c[1] * Math.sin(T * TAU / (c[2] || 3.6) + (c[3] || 0)) * a); }
      P.r('armF', -1.8 * sw * Math.sin(T * TAU / 3.3 + 1.0) * a); P.r('armB', 2.2 * bw * Math.sin(T * TAU / 3.5 + 0.3) * a);
      if (cfg.blink !== false) { var period = 3.8, c2 = Math.floor(T / period), t0 = c2 * period + 0.5 + hash(c2 + (cfg.seed || 1)) * 2.3, dt = T - t0; P.e.blink = Math.max(P.e.blink, (dt > 0 && dt < 0.15 ? 1 : 0) * a); }
    }
    var dash = (cfg.dash == null ? st.dash : cfg.dash) * h, dur = st.dur, imp = st.ev.impact;
    var A = {
      rx: K(dash ? [[0, 0], [0.18 * dur / 1.15, -0.03 * h, 'out'], [imp - 0.06, dash], [imp + 0.32, dash], [dur - 0.13, -0.006 * h], [dur, 0, 'out']] : [[0, 0], [0.2, -0.04 * h, 'out'], [imp + 0.1, -0.04 * h], [dur - 0.05, 0]]),
      ry: K(dash ? [[0, 0], [0.18 * dur / 1.15, 0], [imp - 0.18, -0.05 * h, 'out'], [imp - 0.06, 0, 'in'], [imp + 0.32, 0], [imp + 0.44, -0.025 * h, 'out'], [dur - 0.13, 0, 'in']] : [[0, 0], [dur, 0]]),
      rs: K([[0, 0], [0.16, -0.045, 'out'], [0.26, dash ? 0.035 : 0.01], [imp - 0.06, 0], [imp, -0.04, 'out'], [imp + 0.12, 0, 'out'], [dur - 0.12, -0.015], [dur, 0]]),
      armF: K(cfg.armF ? cfg.armF : scaleK(st.armF, sw)), armB: K(scaleK([[0, 0], [0.18, 12], [imp - 0.06, 6], [imp, -12, 'out'], [imp + 0.25, -5], [dur - 0.05, 0]], bw)),
      chest: K(st.chest), head: K([[0, 0], [0.18, -4], [imp, 4], [dur - 0.1, 0]]),
      trail: K([[0, 0], [0.18, -3], [imp - 0.14, 8, 'out'], [imp, -5], [imp + 0.18, 3], [imp + 0.38, 0], [dur - 0.17, -6, 'out'], [dur - 0.05, 3], [dur, 0]]),
      glow: K([[0, 0], [0.10, 0.3], [imp - 0.16, 1, 'in'], [imp - 0.08, 1.25], [imp + 0.14, 0.2, 'out'], [imp + 0.34, 0]])
    };
    function water(g, x, y, r, a) { g.save(); g.globalAlpha *= a; g.fillStyle = rgba(0.9); g.beginPath(); g.ellipse(x, y, r * 0.7, r, 0, 0, TAU); g.fill(); g.restore(); }
    function dashLines(g, t, api) {
      var w = pulse(t, imp - 0.28, imp - 0.02); if (w < 0.02 || !dash) return;
      var c = api.anchor('center'); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(0.5 * w); g.lineCap = 'round';
      for (var q = 0; q < 4; q++) { g.lineWidth = 0.006 * h - q * 0.001 * h; var y = c.y - 0.72 * h + q * 0.13 * h; g.beginPath(); g.moveTo(c.x - 0.36 * h - q * 0.025 * h, y); g.lineTo(c.x - 0.36 * h + 0.24 * h * w - q * 0.025 * h, y); g.stroke(); }
      g.restore();
    }
    function fxAtk(g, t, api) {
      dashLines(g, t, api);
      var kind = cfg.fx || st.fx, u, i;
      if (kind === 'arc' || kind === 'quake') {
        u = (t - (imp - 0.06)) / 0.32; if (u > 0 && u < 1) {
          var hp = api.anchor('hilt'), tp = api.anchor('tip'), R = Math.hypot(tp.x - hp.x, tp.y - hp.y), ang = Math.atan2(tp.y - hp.y, tp.x - hp.x), swp = 1.8 * Math.min(1, u * 3), fade = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65;
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          for (i = 0; i < 3; i++) { g.strokeStyle = (i === 2 ? 'rgba(255,255,255,' : rgba('')).replace(/,\)$|,$/, ',') + (0.55 * fade) + ')'; g.lineWidth = [0.06, 0.03, 0.009][i] * h; g.beginPath(); g.arc(hp.x, hp.y, R * (0.92 - i * 0.03), ang - swp, ang, false); g.stroke(); }
          g.restore();
          if (kind === 'quake') { var c = api.anchor('center'); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(0.8 * (1 - u)); g.lineWidth = 0.012 * h;
            g.beginPath(); g.ellipse(c.x + 0.25 * h, c.y - 0.01 * h, 0.08 * h + 0.35 * h * E.out(u), 0.03 * h + 0.08 * h * E.out(u), 0, 0, TAU); g.stroke(); g.restore();
            for (i = 0; i < 8; i++) { var s = hash(i + 4); water(g, c.x + 0.25 * h + (s - 0.5) * 0.5 * h, c.y - 0.02 * h - 0.25 * h * Math.sin(Math.PI * u) * (0.4 + s), 0.012 * h, 1 - u); } }
          else for (i = 0; i < 8; i++) { var s2 = hash(i + 2), an = ang - 0.3 + (s2 - 0.5) * 1.6, dd = R * (0.6 + 0.6 * u * (0.5 + s2)); water(g, hp.x + Math.cos(an) * dd, hp.y + Math.sin(an) * dd + 0.1 * h * u * u, 0.008 * h + 0.007 * h * s2, fade); }
        }
      } else if (kind === 'line' || kind === 'claw') {
        u = (t - (imp - 0.04)) / 0.3; if (u > 0 && u < 1) {
          var tp2 = api.anchor('tip'), hp2 = api.anchor('hilt'), a2 = Math.atan2(tp2.y - hp2.y, tp2.x - hp2.x), f2 = 1 - u;
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          if (kind === 'line') { for (i = 0; i < 3; i++) { g.strokeStyle = i === 2 ? 'rgba(255,255,255,' + f2 + ')' : rgba(0.6 * f2); g.lineWidth = [0.05, 0.025, 0.008][i] * h; var L = 0.5 * h * E.out(Math.min(1, u * 2.5)); g.beginPath(); g.moveTo(tp2.x - Math.cos(a2) * 0.2 * h, tp2.y - Math.sin(a2) * 0.2 * h); g.lineTo(tp2.x + Math.cos(a2) * L, tp2.y + Math.sin(a2) * L); g.stroke(); }
            g.strokeStyle = rgba(0.8 * f2); g.lineWidth = 0.01 * h; g.beginPath(); g.arc(tp2.x + Math.cos(a2) * 0.1 * h, tp2.y + Math.sin(a2) * 0.1 * h, 0.04 * h + 0.14 * h * E.out(u), 0, TAU); g.stroke(); }
          else { for (i = 0; i < 3; i++) { g.strokeStyle = rgba(0.85 * f2); g.lineWidth = 0.018 * h; var ox = tp2.x + 0.05 * h, oy = tp2.y - 0.2 * h + i * 0.09 * h, L2 = 0.42 * h * E.out(Math.min(1, u * 3)); g.beginPath(); g.moveTo(ox - 0.12 * h, oy); g.quadraticCurveTo(ox + L2 * 0.4, oy + 0.08 * h, ox + L2 * 0.8, oy + 0.24 * h); g.stroke(); } }
          g.restore();
        }
      } else if (kind === 'muzzle') {
        u = (t - st.ev.release) / 0.2; if (u > 0 && u < 1) { var p = api.anchor('cast'); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(1 - u); g.lineWidth = 0.012 * h; g.beginPath(); g.arc(p.x, p.y, 0.03 * h + 0.12 * h * E.out(u), 0, TAU); g.stroke();
          g.fillStyle = 'rgba(255,255,235,' + (1 - u) + ')'; star(g, p.x, p.y, 0.05 * h * (1 - u * 0.5), 1); g.restore(); }
      }
      if (kind === 'glow' || cfg.glow) {
        var k2 = A.glow(t); if (k2 > 0.01) { var pc = api.anchor('cast'); g.save(); g.globalCompositeOperation = 'lighter'; var R2 = 0.11 * h + 0.05 * h * k2, gr = g.createRadialGradient(pc.x, pc.y, 0, pc.x, pc.y, R2);
          gr.addColorStop(0, 'rgba(255,255,240,' + 0.75 * Math.min(1, k2) + ')'); gr.addColorStop(0.4, rgba(0.45 * Math.min(1, k2))); gr.addColorStop(1, rgba(0));
          g.fillStyle = gr; g.beginPath(); g.arc(pc.x, pc.y, R2, 0, TAU); g.fill(); g.fillStyle = '#fffbe0';
          for (i = 0; i < 6; i++) { var an2 = t * 5 + i * TAU / 6, rr = 0.09 * h - 0.03 * h * k2; star(g, pc.x + Math.cos(an2) * rr, pc.y + Math.sin(an2) * rr * 0.8, 0.012 * h, Math.min(1, k2)); }
          g.restore(); }
      }
    }
    var H = { rx: K([[0, 0], [0.06, -0.045 * h, 'out'], [0.30, -0.03 * h], [0.60, 0]]), rs: K([[0, 0], [0.05, -0.03, 'out'], [0.18, 0.01], [0.36, 0]]),
      chest: K([[0, 0], [0.06, -8, 'out'], [0.24, -4], [0.60, 0]]), head: K([[0, 0], [0.05, -8, 'out'], [0.26, -4], [0.60, 0]]),
      armF: K([[0, 0], [0.06, 12, 'out'], [0.30, 4], [0.60, 0]]), armB: K([[0, 0], [0.06, 14, 'out'], [0.30, 4], [0.60, 0]]),
      flut: K([[0, 0], [0.08, -7, 'out'], [0.26, 5], [0.46, -1], [0.60, 0]]), flash: K([[0, 0], [0.03, 0.3, 'out'], [0.15, 0, 'out']]) };
    var G = { armF: K(cfg.guardF ? cfg.guardF : scaleK([[0, 0], [0.12, -24, 'out'], [0.46, -21], [0.70, 0]], sw)), armB: K(scaleK([[0, 0], [0.12, -10, 'out'], [0.46, -8], [0.70, 0]], bw)),
      chest: K([[0, 0], [0.12, -3], [0.20, -6, 'out'], [0.46, -2], [0.70, 0]]), head: K([[0, 0], [0.12, -2], [0.20, -5], [0.70, 0]]),
      rx: K([[0, 0], [0.16, 0], [0.22, -0.02 * h, 'out'], [0.46, -0.008 * h], [0.70, 0]]), flut: K([[0, 0], [0.16, 0], [0.22, -6, 'out'], [0.38, 3], [0.56, -1], [0.70, 0]]),
      shield: K([[0, 0], [0.12, 1, 'out3'], [0.44, 1], [0.68, 0, 'in']]) };
    var V = { ry: K([[0, 0], [0.14, 0], [0.31, -0.09 * h, 'out'], [0.48, 0, 'in'], [1.4, 0]]), rs: K([[0, 0], [0.13, -0.05, 'out'], [0.21, 0.05], [0.33, 0], [0.48, 0], [0.53, -0.04, 'out'], [0.68, 0, 'out']]),
      armF: K(scaleK([[0, 0], [0.14, 8], [0.34, -40, 'out'], [0.70, -34], [1.4, -36]], cfg.winF == null ? sw : cfg.winF)), armB: K(scaleK([[0, 0], [0.14, -6], [0.34, -26, 'out'], [0.70, -20], [1.4, -22]], cfg.winB == null ? bw : cfg.winB)),
      chest: K([[0, 0], [0.30, -4], [0.62, 1], [1.4, -1]]), head: K([[0, 0], [0.30, -5], [0.72, 3], [1.4, 2]]), flut: K([[0, 0], [0.30, -6], [0.52, 7, 'out'], [0.80, -2], [1.10, 0]]) };
    var D = { flash: K([[0, 0], [0.03, 0.3, 'out'], [0.16, 0, 'out']]), rx: K([[0, 0], [0.08, -0.045 * h, 'out'], [0.5, -0.035 * h], [1.5, -0.03 * h]]), ry: K([[0, 0], [0.5, 0], [0.95, 0.022 * h, 'in'], [1.5, 0.022 * h]]),
      rs: K([[0, 0], [0.5, 0], [0.95, -0.06, 'in'], [1.1, -0.05], [1.5, -0.05]]), chest: K([[0, 0], [0.10, -8, 'out'], [0.5, -6], [0.98, 10], [1.5, 9]]), head: K([[0, 0], [0.08, -10, 'out'], [0.5, -6], [1.02, 14], [1.5, 13]]),
      armF: K(scaleK([[0, 0], [0.10, 10, 'out'], [0.6, 8], [1.02, 22], [1.5, 20]], sw)), armB: K(scaleK([[0, 0], [0.10, 10, 'out'], [0.6, 4], [1.02, 18], [1.5, 16]], bw)),
      flut: K([[0, 0], [0.08, -6, 'out'], [0.3, 3], [0.6, 0], [1.0, 3], [1.5, 2]]), gray: K([[0, 0], [0.6, 0], [1.3, 0.42]]), alpha: K([[0, 1], [0.9, 1], [1.5, 0.8]]) };
    var ev = {}; for (var en in st.ev) ev[en] = st.ev[en];
    var M = {
      attack: { dur: dur, idleAmp: 0.25, events: ev,
        update: function (P, t) { var s = A.rs(t); P.x('root', A.rx(t)); P.y('root', A.ry(t)); P.sy('root', s); P.sx('root', -0.5 * s);
          P.r('chest', A.chest(t)); P.r('head', A.head(t)); P.r('armF', A.armF(t)); P.r('armB', A.armB(t)); cl(P, A.trail(t)); }, fx: fxAtk },
      hit: { dur: 0.6, idleAmp: 0.4, update: function (P, t) { var s = H.rs(t); P.x('root', H.rx(t)); P.sy('root', s); P.r('chest', H.chest(t)); P.r('head', H.head(t)); P.r('armF', H.armF(t)); P.r('armB', H.armB(t)); cl(P, H.flut(t));
          P.e.hurt = t > 0.02 && t < 0.42 ? 1 : 0; P.e.flash = Math.max(P.e.flash, H.flash(t)); } },
      guard: { dur: 0.7, idleAmp: 0.4, events: { block: 0.16 }, update: function (P, t) { P.r('armF', G.armF(t)); P.r('armB', G.armB(t)); P.r('chest', G.chest(t)); P.r('head', G.head(t)); P.x('root', G.rx(t)); cl(P, G.flut(t));
          P.e.blink = Math.max(P.e.blink, t > 0.15 && t < 0.32 ? 1 : 0); },
        fx: function (g, t, api) { var kk = G.shield(t); if (kk < 0.01) return; var c = api.anchor('chestFront'), x = c.x + 0.16 * h, y = c.y - 0.03 * h, hu = (t - 0.16) / 0.3, hf = hu > 0 && hu < 1 ? 1 - hu : 0;
          g.save(); g.globalCompositeOperation = 'lighter';
          for (var i = 0; i < 3; i++) { var r = (0.2 + i * 0.06) * h; g.strokeStyle = rgba((0.75 - i * 0.2) * kk); g.lineWidth = (0.011 - i * 0.003 + 0.007 * hf) * h; g.beginPath(); g.ellipse(x, y, r * 0.55, r, 0, 0, TAU); g.stroke(); }
          var gr = g.createRadialGradient(x, y, 0.03 * h, x, y, 0.27 * h); gr.addColorStop(0, rgba(0.05 * kk + 0.2 * hf)); gr.addColorStop(1, rgba(0)); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 0.15 * h, 0.27 * h, 0, 0, TAU); g.fill();
          g.fillStyle = '#fffbe8'; for (var s = 0; s < 6; s++) { var a3 = s * 1.7 + t * 3; star(g, x + Math.cos(a3) * 0.13 * h, y + Math.sin(a3) * 0.24 * h, 0.011 * h, kk * (0.5 + 0.5 * Math.sin(t * 20 + s))); }
          g.restore(); } },
      victory: { dur: 1.4, idleAmp: 0, hold: true, update: function (P, t, T) { var s = V.rs(t), hh = t >= 1.4 ? 1 : clamp((t - 1.0) / 0.4, 0, 1), sx = Math.sin(T * TAU / 1.6) * hh;
          P.y('root', V.ry(t)); P.sy('root', s); P.sx('root', -0.5 * s); P.r('armF', V.armF(t) - 5 * sw * sx); P.r('armB', V.armB(t) + 4 * bw * Math.sin(T * TAU / 1.6 + 0.8) * hh);
          P.r('chest', V.chest(t) + 1.5 * sx); P.r('head', V.head(t) + 2 * sx); cl(P, V.flut(t) + 3 * Math.sin(T * TAU / 2.4) * hh); if (t > 0.12) P.e.happy = 1; },
        fx: function (g, t, api) { var c = api.anchor('center'), tw = t > 1.4 ? 1 : clamp((t - 0.3) / 0.3, 0, 1); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff6d0';
          for (var q = 0; q < 8; q++) { var ph = (t * 0.8 + hash(q + 70)) % 1, sd = q % 2 ? 1 : -1; star(g, c.x + sd * (0.25 + 0.2 * hash(q + 90)) * h, c.y - (0.35 + 0.6 * hash(q + 120)) * h, (0.012 + 0.01 * hash(q)) * h, tw * Math.sin(Math.PI * ph)); }
          g.restore(); var u = clamp((t - 0.3) / 1.0, 0, 1); if (u > 0 && u < 1) for (var d = 0; d < 10; d++) { var s3 = hash(d + 9), an = -Math.PI / 2 + (s3 - 0.5) * 2.6, dd = (0.1 + 0.35 * E.out(u) * (0.5 + s3 * 0.5)) * h;
            water(g, c.x + Math.cos(an) * dd, c.y - 0.75 * h + Math.sin(an) * dd + 0.45 * h * u * u, (0.009 + 0.007 * s3) * h, (1 - u) * 0.8); } } },
      defeat: { dur: 1.5, idleAmp: 0, hold: true, update: function (P, t) { var s = D.rs(t); P.e.flash = Math.max(P.e.flash, D.flash(t)); P.x('root', D.rx(t)); P.y('root', D.ry(t)); P.sy('root', s); P.sx('root', -0.3 * s);
          P.r('chest', D.chest(t)); P.r('head', D.head(t)); P.r('armF', D.armF(t)); P.r('armB', D.armB(t)); cl(P, D.flut(t));
          if (t > 0.02 && t < 0.62) P.e.hurt = 1; else if (t >= 0.62) P.e.blink = 1; P.e.gray = D.gray(t); P.e.alpha = D.alpha(t); } }
    };
    return { idle: idleFn, motions: M };
  }

  /* ---------------- WebGL helpers ---------------- */
  var VS = 'attribute vec2 aP;attribute vec2 aT;uniform vec4 uX;varying vec2 vT;void main(){vT=aT;gl_Position=vec4(aP*uX.xy+uX.zw,0.,1.);}';
  var FS = 'precision mediump float;varying vec2 vT;uniform sampler2D uS;uniform float uA;uniform float uF;uniform float uG;' +
    'void main(){vec4 c=texture2D(uS,vT);float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(c.rgb,vec3(l),uG);c.rgb+=uF*c.a;gl_FragColor=c*uA;}';
  function shader(gl, type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }

  /* ---------------- player ---------------- */
  var DEFAULTS = { margin: [0.38, 0.34, 0.62, 0.06], maxDpr: 2, enabled: true, idleFps: 30 };
  var ORDER = ['body', 'eyes_blink', 'eyes_happy', 'eyes_hurt', 'armR', 'armL', 'bird', 'deer', 'rabbit', 'squirrel'];

  function Player(host, rig, opts) {
    var o = {}, k; for (k in DEFAULTS) o[k] = DEFAULTS[k]; for (k in (opts || {})) o[k] = opts[k];
    this.o = o; this.host = host; this.rig = rig;
    var m = o.margin, wrap = document.createElement('div');
    wrap.className = 'ltba-motion';
    wrap.style.cssText = 'position:absolute;pointer-events:none;left:' + (-m[0] * 100) + '%;top:' + (-m[1] * 100) + '%;width:' + ((1 + m[0] + m[2]) * 100) + '%;height:' + ((1 + m[1] + m[3]) * 100) + '%;';
    var cv = document.createElement('canvas'), fx = document.createElement('canvas'), probe = document.createElement('i');
    cv.style.cssText = fx.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;';
    probe.style.cssText = 'position:absolute;width:0;height:0;';
    wrap.appendChild(cv); wrap.appendChild(fx); wrap.appendChild(probe);
    host.appendChild(wrap);
    this.wrap = wrap; this.cv = cv; this.fxc = fx; this.probe = probe; this.g2 = fx.getContext('2d');
    var gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) { wrap.remove(); throw new Error('WebGL unavailable'); }
    this.gl = gl;
    var pr = gl.createProgram();
    gl.attachShader(pr, shader(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shader(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link failed');
    gl.useProgram(pr);
    this.loc = { aP: gl.getAttribLocation(pr, 'aP'), aT: gl.getAttribLocation(pr, 'aT'), uX: gl.getUniformLocation(pr, 'uX'), uA: gl.getUniformLocation(pr, 'uA'), uF: gl.getUniformLocation(pr, 'uF'), uG: gl.getUniformLocation(pr, 'uG') };
    var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rig.image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.buf = rig.parts.map(function (p) {
      var pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, p.pos, gl.DYNAMIC_DRAW);
      var tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, p.uv, gl.STATIC_DRAW);
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW);
      return { pb: pb, tb: tb, ib: ib };
    });
    this.order = (rig.data.order || ORDER).map(function (n) { return rig.partIndex[n]; }).filter(function (i) { return i != null; });
    var nb = rig.bones.length;
    this.ch = new Float32Array(nb * 5); this.world = new Float32Array(nb * 6);
    this.e = {};
    this.action = null; this.prev = null; this.t0 = now(); this.frozen = null; this.timers = [];
    this.enabled = !!o.enabled; this.lastDraw = 0; this.dead = false; this.failed = false;
    var self = this;
    cv.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); self.failed = true; self.stop(); if (o.onFail) o.onFail(); });
    this.P = this._api();
    if (rig.data.kind === 'auto') { var set = autoSet(rig.data.metrics, o.template, o.color); this.motions = set.motions; this.idleFn = set.idle; this.kind = 'auto'; }
    else { var cs = SETS[rig.data.id] ? SETS[rig.data.id]() : rig.data.motion ? generic(rig.data.motion, rig.data) : { idle: idle, motions: MOTIONS }; this.motions = cs.motions; this.idleFn = cs.idle; this.kind = 'full'; }
    this.hasGuardFx = !!this.motions.guard.fx;
    if (global.ResizeObserver) { this.ro = new ResizeObserver(function () { self.resize(); }); this.ro.observe(host); }
    this.resize();
    this.loop = this.loop.bind(this);
    this.start();
  }
  function realNow() { return (global.performance && performance.now()) || Date.now(); }
  var clock = { base: 0, real0: 0, scale: 1 };
  function now() { return clock.base + (realNow() - clock.real0) * clock.scale; }
  function later(fn, ms) { return setTimeout(fn, ms / clock.scale); }

  Player.prototype._api = function () {
    var self = this, bi = this.rig.bi, ch = this.ch;
    function add(o) { return function (b, v) { var i = bi[b]; if (i != null) ch[i * 5 + o] += v; }; }
    return { x: add(0), y: add(1), r: add(2), sx: add(3), sy: add(4), get e() { return self.e; } };
  };
  Player.prototype.resize = function () {
    if (this.dead) return;
    var w = this.wrap.clientWidth, h = this.wrap.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(global.devicePixelRatio || 1, this.o.maxDpr);
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = this.fxc.width = W; this.cv.height = this.fxc.height = H; }
    this.cssW = w; this.cssH = h; this.dpr = dpr;
    var m = this.o.margin, bw = this.host.clientWidth, bh = this.host.clientHeight;
    var s = Math.min(bw / this.rig.W, bh / this.rig.H);
    this.s = s; this.ox = m[0] * bw + (bw - this.rig.W * s) / 2; this.oy = m[1] * bh + (bh - this.rig.H * s) / 2;
    this.draw(true);
  };
  Player.prototype.start = function () { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.loop); };
  Player.prototype.stop = function () { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; };
  Player.prototype.loop = function () {
    this.raf = 0; if (this.dead || this.failed) return;
    if (!this.wrap.isConnected) return; // detached (screen changed) → pause until start() is called again
    var t = now(), busy = this.action || this.prev;
    if (this.enabled && (busy || t - this.lastDraw >= 1000 / this.o.idleFps - 4)) this.draw();
    if (this.enabled || busy) this.start();
  };
  Player.prototype.setEnabled = function (on) {
    on = !!on; if (on === this.enabled) return; this.enabled = on;
    if (!on) { this.cancel(); this.draw(true); } else { this.start(); }
  };
  Player.prototype.cancel = function () {
    this.timers.forEach(clearTimeout); this.timers = [];
    var a = this.action; this.action = null; this.prev = null;
    if (a && a.resolve) a.resolve();
  };
  Player.prototype.timing = function (name) { var m = this.motions[name]; return m ? { duration: m.dur, events: m.events || {} } : null; };
  /** play(name,{onEvent}) → Promise resolved at the end of the motion (hold motions resolve when their main part ends). */
  Player.prototype.play = function (name, opt) {
    var self = this, M = this.motions[name]; opt = opt || {};
    if (!M) return Promise.resolve();
    if (!this.enabled || this.failed) {
      var ev = M.events || {}; Object.keys(ev).sort(function (a, b) { return ev[a] - ev[b]; }).forEach(function (n) { if (opt.onEvent) opt.onEvent(n); });
      return Promise.resolve();
    }
    var t = now();
    if (this.action) { this.timers.forEach(clearTimeout); this.timers = []; var old = this.action; if (old.resolve) old.resolve(); this.prev = { m: old.m, t: Math.min((t - old.t0) / 1000, old.m.dur), at: t }; }
    return new Promise(function (resolve) {
      var a = { name: name, m: M, t0: t, resolve: resolve };
      self.action = a;
      var ev = M.events || {};
      Object.keys(ev).forEach(function (n) { self.timers.push(later(function () { if (self.action === a && opt.onEvent) opt.onEvent(n); }, ev[n] * 1000)); });
      self.timers.push(later(function () {
        if (self.action !== a) return;
        if (!M.hold) self.action = null;
        a.resolve = null; resolve();
      }, M.dur * 1000));
      self.start();
    });
  };
  /** Name of the anchor projectiles start from. */
  Player.prototype.castAnchor = function () { return this.rig.data.anchors.mirror ? 'mirror' : 'cast'; };
  /** Projectile options matching this rig (apple for Snow White, coloured orb for lite rigs). */
  Player.prototype.projectileStyle = function () { if (this.o.template === 'bow_custom') return {kind:'arrow',color:this.o.color}; var m = this.rig.data.motion; if (m) return { kind: 'orb', color: m.color }; return this.kind === 'auto' ? { kind: 'orb', color: this.o.color } : { kind: 'apple' }; };
  /** Back to idle from a held pose (victory/defeat) with a short blend. */
  Player.prototype.reset = function () {
    var a = this.action; if (!a) return;
    this.timers.forEach(clearTimeout); this.timers = [];
    this.prev = { m: a.m, t: Math.min((now() - a.t0) / 1000, a.m.dur + 100), at: now(), fade: 0.28 };
    if (a.resolve) a.resolve(); this.action = null; this.start();
  };
  Player.prototype.isHolding = function () { return !!(this.action && this.action.m.hold); };
  /** Deterministic render of a motion at time t (seconds) — for previews/tests. */
  Player.prototype.renderAt = function (name, t, T) { this.frozen = { name: name, t: t, T: T == null ? 0 : T }; this.draw(true); this.frozen = null; };

  Player.prototype.pose = function (tNow) {
    var ch = this.ch, e = this.e, P = this.P;
    ch.fill(0); e.blink = 0; e.happy = 0; e.hurt = 0; e.flash = 0; e.gray = 0; e.alpha = 1;
    var T, act = null, at = 0, prev = null, pt = 0, pw = 0;
    if (this.frozen) {
      T = this.frozen.T; if (this.frozen.name && this.motions[this.frozen.name]) { act = this.motions[this.frozen.name]; at = this.frozen.t; }
    } else {
      T = (tNow - this.t0) / 1000;
      if (this.action) { act = this.action.m; at = (tNow - this.action.t0) / 1000; if (!act.hold) at = Math.min(at, act.dur); }
      if (this.prev) {
        var fade = this.prev.fade || 0.12, el = (tNow - this.prev.at) / 1000;
        if (el >= fade) this.prev = null; else { prev = this.prev.m; pt = this.prev.t; pw = 1 - E.io(el / fade); }
      }
    }
    if (!this.enabled && !this.frozen) { this._fxState = null; return; }
    var ia = 1;
    if (act) { var hold = act.hold && at >= act.dur; ia = hold ? 0 : act.idleAmp; var ramp = Math.min(1, at / 0.12, act.hold ? 1 : (act.dur - at) / 0.18); ia = 1 - (1 - ia) * Math.max(0, ramp); }
    if (prev && !act) ia = 1 - (1 - (prev.idleAmp || 0)) * pw;
    this.idleFn(P, T, ia);
    if (act) act.update.call(act, P, Math.min(at, act.hold ? 1e9 : act.dur), T);
    if (prev && pw > 0) {
      // fade the previous motion out: evaluate it into a scratch buffer and add a weighted copy
      var save = ch.slice(0), se = { blink: e.blink, happy: e.happy, hurt: e.hurt, flash: e.flash, gray: e.gray, alpha: e.alpha };
      ch.fill(0); e.blink = e.happy = e.hurt = e.flash = e.gray = 0; e.alpha = 1;
      prev.update.call(prev, P, pt, T);
      for (var i = 0; i < ch.length; i++) ch[i] = save[i] + ch[i] * pw;
      e.blink = Math.max(se.blink, e.blink * pw); e.happy = Math.max(se.happy, e.happy * pw); e.hurt = Math.max(se.hurt, e.hurt * pw);
      e.flash = Math.max(se.flash, e.flash * pw); e.gray = se.gray + e.gray * pw; e.alpha = se.alpha * (1 - (1 - e.alpha) * pw);
    }
    // eye overlays are exclusive: hurt > happy > blink
    if (e.hurt > 0.5) { e.happy = 0; e.blink = 0; } else if (e.happy > 0.5) e.blink = 0;
    this._fxState = { act: act, at: at, T: T };
  };
  Player.prototype.computeWorld = function () {
    var bones = this.rig.bones, ch = this.ch, Wm = this.world;
    for (var i = 0; i < bones.length; i++) {
      var b = bones[i], o = i * 5, r = ch[o + 2] * D2R, c = Math.cos(r), s = Math.sin(r), sx = 1 + ch[o + 3], sy = 1 + ch[o + 4];
      // local = T(p+t) R S T(-p)
      var la = c * sx, lb = s * sx, lc = -s * sy, ld = c * sy;
      var tx = b.px + ch[o], ty = b.py + ch[o + 1];
      var le = tx - (la * b.px + lc * b.py), lf = ty - (lb * b.px + ld * b.py);
      var w = i * 6;
      if (b.parent < 0) { Wm[w] = la; Wm[w + 1] = lb; Wm[w + 2] = lc; Wm[w + 3] = ld; Wm[w + 4] = le; Wm[w + 5] = lf; }
      else {
        var p = b.parent * 6, pa = Wm[p], pb = Wm[p + 1], pc = Wm[p + 2], pd = Wm[p + 3], pe = Wm[p + 4], pf = Wm[p + 5];
        Wm[w] = pa * la + pc * lb; Wm[w + 1] = pb * la + pd * lb;
        Wm[w + 2] = pa * lc + pc * ld; Wm[w + 3] = pb * lc + pd * ld;
        Wm[w + 4] = pa * le + pc * lf + pe; Wm[w + 5] = pb * le + pd * lf + pf;
      }
    }
  };
  Player.prototype.xf = function (bone, x, y) {
    var w = this.rig.bi[bone] * 6, M = this.world;
    return { x: M[w] * x + M[w + 2] * y + M[w + 4], y: M[w + 1] * x + M[w + 3] * y + M[w + 5] };
  };
  var ANCHOR_BONE = { mirror: 'armR', hand: 'bird', chestFront: 'chest', center: 'root', cast: 'chest' };
  Player.prototype.anchorWorld = function (name) {
    var a = this.rig.data.anchors[name], ab = this.rig.data.anchorBones || {}; return this.xf(ab[name] || (name === 'cast' && this.rig.bi.lampArm != null ? 'lampArm' : (ANCHOR_BONE[name] || 'root')), a[0], a[1]);
  };
  /** Page (viewport) coordinates of an anchor, honouring any CSS transforms (e.g. the mirrored enemy side). */
  Player.prototype.anchorClient = function (name) {
    var p = this.anchorWorld(name);
    this.probe.style.left = (this.ox + p.x * this.s) + 'px'; this.probe.style.top = (this.oy + p.y * this.s) + 'px';
    var r = this.probe.getBoundingClientRect(); return { x: r.left, y: r.top };
  };
  Player.prototype.skin = function (p) {
    var M = this.world, pos = p.pos, out = p.out, n = p.n, wb = p.wb, ww = p.ww, i, x, y;
    if (p.single >= 0) {
      var w = p.single * 6, a = M[w], b = M[w + 1], c = M[w + 2], d = M[w + 3], e = M[w + 4], f = M[w + 5];
      for (i = 0; i < n; i++) { x = pos[2 * i]; y = pos[2 * i + 1]; out[2 * i] = a * x + c * y + e; out[2 * i + 1] = b * x + d * y + f; }
      return;
    }
    for (i = 0; i < n; i++) {
      x = pos[2 * i]; y = pos[2 * i + 1]; var ox = 0, oy = 0;
      for (var q = 0; q < 4; q++) {
        var wt = ww[i * 4 + q]; if (wt === 0) continue;
        var m = wb[i * 4 + q] * 6;
        ox += wt * (M[m] * x + M[m + 2] * y + M[m + 4]); oy += wt * (M[m + 1] * x + M[m + 3] * y + M[m + 5]);
      }
      out[2 * i] = ox; out[2 * i + 1] = oy;
    }
  };
  Player.prototype.draw = function (force) {
    if (this.dead || this.failed || !this.cssW) return;
    var t = now(); this.lastDraw = t;
    this.pose(t); this.computeWorld();
    var gl = this.gl, L = this.loc, e = this.e, rig = this.rig;
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    var sx = 2 * this.s / this.cssW, sy = -2 * this.s / this.cssH;
    gl.uniform4f(L.uX, sx, sy, 2 * this.ox / this.cssW - 1, 1 - 2 * this.oy / this.cssH);
    gl.uniform1f(L.uF, e.flash || 0); gl.uniform1f(L.uG, e.gray || 0);
    for (var k = 0; k < this.order.length; k++) {
      var pi = this.order[k], p = rig.parts[pi], B = this.buf[pi], alpha = e.alpha == null ? 1 : e.alpha;
      if (p.name === 'eyes_blink') alpha *= e.blink; else if (p.name === 'eyes_happy') alpha *= e.happy; else if (p.name === 'eyes_hurt') alpha *= e.hurt;
      if (alpha <= 0.003 || !p.idx.length) continue;
      this.skin(p);
      gl.uniform1f(L.uA, alpha);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.pb); gl.bufferData(gl.ARRAY_BUFFER, p.out, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(L.aP); gl.vertexAttribPointer(L.aP, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.tb); gl.enableVertexAttribArray(L.aT); gl.vertexAttribPointer(L.aT, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.ib); gl.drawElements(gl.TRIANGLES, p.idx.length, gl.UNSIGNED_SHORT, 0);
    }
    // effects
    var g = this.g2, st = this._fxState, d = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.fxc.width, this.fxc.height);
    if (st && st.act && st.act.fx && (this.enabled || this.frozen)) {
      var self = this;
      g.setTransform(d * this.s, 0, 0, d * this.s, d * this.ox, d * this.oy);
      st.act.fx.call(st.act, g, st.at, { anchor: function (n) { return self.anchorWorld(n); }, T: st.T });
    }
  };
  Player.prototype.destroy = function () {
    this.dead = true; this.stop(); this.cancel();
    if (this.ro) this.ro.disconnect();
    var ext = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    if (this.wrap) this.wrap.remove();
  };

  /* ---------------- loading & registry ---------------- */
  var registry = {}, cache = {}, SETS = {}, scripts = {};
  function loadScript(src) { if (!scripts[src]) scripts[src] = new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = function () { delete scripts[src]; rej(new Error('script ' + src)); }; document.head.appendChild(sc); }); return scripts[src]; }
  function loadImage(src) {
    return new Promise(function (res, rej) { var im = new Image(); im.decoding = 'async'; im.onload = function () { res(im); }; im.onerror = rej; im.src = src; });
  }
  var LTBAMotion = {
    version: 1,
    register: function (id, def) { registry[id] = def; },
    has: function (id) { return !!registry[id]; },
    supported: function () { try { var c = document.createElement('canvas'); return !!(global.WebGLRenderingContext && c.getContext('webgl')); } catch (e) { return false; } },
    load: function (id) {
      if (cache[id]) return cache[id];
      var def = registry[id]; if (!def) return Promise.reject(new Error('no rig ' + id));
      var jp = def.auto ? null : typeof def.rig === 'string' ? fetch(def.rig).then(function (r) { if (!r.ok) throw new Error('rig ' + r.status); return r.json(); }) : Promise.resolve(def.rig);
      cache[id] = def.auto ? loadImage(def.atlas).then(buildAutoRig) : Promise.all([jp, loadImage(def.atlas), def.script && !SETS[id] ? loadScript(def.script) : null]).then(function (v) { return new Rig(v[0], v[1]); });
      cache[id].catch(function () { delete cache[id]; });
      return cache[id];
    },
    create: function (host, rig, opts) { return new Player(host, rig, opts); },
    motions: Object.keys(MOTIONS), templates: Object.keys(AUTO_TPL),
    /** Per-character motion set (loaded from motion/<id>/motion.js). factory() → {idle(P,T,a), motions:{attack,hit,guard,victory,defeat}} */
    defineSet: function (id, factory) { SETS[id] = factory; },
    kit: { K: K, E: E, pulse: pulse, hash: hash, clamp: clamp, star: star, flower: flower, leaf: leaf, TAU: TAU },
    /** Global playback speed (preview slow-motion). 1 = normal. */
    setSpeed: function (k) { clock.base = now(); clock.real0 = realNow(); clock.scale = Math.max(0.05, +k || 1); },
    getSpeed: function () { return clock.scale; },
    /** Glowing apple projectile from one viewport point to another (position:fixed, auto-removed). */
    projectile: function (from, to, ms, parent, style) {
      var el = document.createElement('div');
      el.className = 'ltba-projectile';
      style = style || {};
      if (style.kind === 'arrow') {
        var angle=Math.atan2(to.y-from.y,to.x-from.x)*180/Math.PI;
        el.innerHTML='<svg viewBox="0 0 64 20" width="64" height="20"><path d="M3 10H54" stroke="#ffd27d" stroke-width="3"/><path d="M50 3L64 10L50 17Z" fill="#fff1b0"/><path d="M12 10L4 3M12 10L4 17" stroke="#ffb34c" stroke-width="2"/></svg>';
        el.style.cssText='position:fixed;left:0;top:0;width:64px;height:20px;margin:-10px 0 0 -32px;pointer-events:none;z-index:40;filter:drop-shadow(0 0 7px #ffb34c)';(parent||document.body).appendChild(el);
        return new Promise(function(resolve){var done=function(){el.remove();resolve()};if(el.animate){var a=el.animate([{transform:'translate('+from.x+'px,'+from.y+'px) rotate('+angle+'deg)'},{transform:'translate('+to.x+'px,'+to.y+'px) rotate('+angle+'deg)'}],{duration:ms,fill:'forwards'});a.onfinish=done;setTimeout(done,ms+200)}else setTimeout(done,ms)});
      }
      if (style.kind === 'orb') {
        var col = style.color || '#ffdc80', sz = 22;
        el.style.cssText = 'position:fixed;left:0;top:0;width:' + sz + 'px;height:' + sz + 'px;margin:' + (-sz / 2) + 'px 0 0 ' + (-sz / 2) + 'px;border-radius:50%;pointer-events:none;z-index:40;background:radial-gradient(circle at 40% 38%,#fff 0 22%,' + col + ' 55%,transparent 72%);box-shadow:0 0 10px ' + col + ',0 0 22px ' + col + ';will-change:transform';
        (parent || document.body).appendChild(el);
        var kf2 = [{ transform: 'translate(' + from.x + 'px,' + from.y + 'px) scale(.5)', opacity: 0.3 }, { transform: 'translate(' + to.x + 'px,' + to.y + 'px) scale(1.3)', opacity: 1 }];
        return new Promise(function (res) { var done = function () { el.remove(); res(); }; if (el.animate) { var an = el.animate(kf2, { duration: ms, easing: 'cubic-bezier(.4,0,.8,1)', fill: 'forwards' }); an.onfinish = done; setTimeout(done, ms + 200); } else setTimeout(done, ms); });
      }
      el.innerHTML = '<svg viewBox="-24 -26 48 50" width="100%" height="100%"><defs><radialGradient id="lap" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff2c4"/><stop offset=".35" stop-color="#ff7a5c"/><stop offset="1" stop-color="#c8102e"/></radialGradient></defs>' +
        '<path d="M0-12C-6-19-20-15-20-2C-20 12-9 21 0 17C9 21 20 12 20-2C20-15 6-19 0-12Z" fill="url(#lap)" stroke="#fff6d0" stroke-width="2"/><path d="M0-12C1-17 3-21 6-23" stroke="#7a4b23" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M3-17C9-24 17-21 17-21C14-14 7-14 3-17Z" fill="#7fd36b"/></svg>';
      var size = 26;
      el.style.cssText = 'position:fixed;left:0;top:0;width:' + size + 'px;height:' + size + 'px;margin:' + (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px;pointer-events:none;z-index:40;filter:drop-shadow(0 0 6px #ffe27a) drop-shadow(0 0 14px #ffb84a);will-change:transform';
      (parent || document.body).appendChild(el);
      var mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 24;
      var kf = [
        { transform: 'translate(' + from.x + 'px,' + from.y + 'px) scale(.5) rotate(0deg)', opacity: 0.2 },
        { transform: 'translate(' + mx + 'px,' + my + 'px) scale(1.05) rotate(180deg)', opacity: 1, offset: 0.5 },
        { transform: 'translate(' + to.x + 'px,' + to.y + 'px) scale(1.25) rotate(360deg)', opacity: 1 }
      ];
      return new Promise(function (res) {
        var done = function () { el.remove(); res(); };
        if (el.animate) { var an = el.animate(kf, { duration: ms, easing: 'cubic-bezier(.45,0,.75,1)', fill: 'forwards' }); an.onfinish = done; setTimeout(done, ms + 200); }
        else setTimeout(done, ms);
      });
    }
  };
  global.LTBAMotion = LTBAMotion;
})(typeof window !== 'undefined' ? window : this);
