/* LTBA creatures: one picture per creature, deformed by a skinned mesh (WebGL), plus a procedural pose layer.
   All motion is written in "canonical" space: the creature faces right, +x = forward, +y = down,
   positive rotation = clockwise on screen (a head with r>0 nods down, a tail with r<0 lifts). */
(function (G) {
  'use strict';
  var CR = {};
  function mul(a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
  function T(x, y) { return [1, 0, 0, 1, x, y]; }
  function Rm(d) { var r = d * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; }
  function Sm(x, y) { return [x, 0, 0, y, 0, 0]; }
  function pt(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  CR.m = { mul: mul, T: T, R: Rm, S: Sm, pt: pt };

  var cache = {};
  CR.load = function (id, base) {
    base = base || 'chars/'; var key = base + id;
    if (cache[key]) return cache[key];
    return (cache[key] = fetch(base + id + '/rig.json?v=motion60').then(function (r) { return r.json(); }).then(function (rig) {
      return new Promise(function (ok, bad) {
        var im = new Image(); im.onload = function () {
          rig.img = im; rig.imgs = {}; var ex = rig.exprs || [], left = ex.length; if (!left) return ok(rig);
          ex.forEach(function (e) { var m = new Image(); m.onload = function () { rig.imgs[e] = m; if (--left === 0) ok(rig); }; m.onerror = function () { if (--left === 0) ok(rig); }; m.src = base + id + '/art_' + e + '.webp?v=motion60'; });
        }; im.onerror = bad; im.src = base + id + '/art.webp?v=motion60';
      });
    }).then(function (rig) {
      rig.B = {}; rig.bones.forEach(function (b, i) { b.i = i; rig.B[b.n] = b; });
      rig.fs = rig.face === 'R' ? 1 : -1;
      var body = rig.B.body; rig.gx = body.p[0]; rig.gy = rig.ground;
      var v = rig.mesh.v; rig.vx = new Float32Array(v.length); rig.vy = new Float32Array(v.length);
      for (var i = 0; i < v.length; i++) { rig.vx[i] = v[i][0]; rig.vy[i] = v[i][1]; }
      var t = rig.mesh.t, idx = new Uint16Array(t.length * 3);
      for (i = 0; i < t.length; i++) { idx[i * 3] = t[i][0]; idx[i * 3 + 1] = t[i][1]; idx[i * 3 + 2] = t[i][2]; }
      rig.idx = idx;
      var bb = rig.bbox; rig.h = bb[3] - bb[1]; rig.w = bb[2] - bb[0];
      // ground contact: a sparse sample of mesh points (with their main bone) used to keep the body from sinking below the floor
      var gs = [], gb = -1e9, mw = rig.mesh.w;
      for (i = 0; i < v.length; i += 5) { var w0 = mw[i], bi = 0, bw = -1; for (var j0 = 0; j0 < w0.length; j0++) if (w0[j0][1] > bw) { bw = w0[j0][1]; bi = w0[j0][0]; } gs.push(v[i][0], v[i][1], bi); if (v[i][1] > gb) gb = v[i][1]; }
      rig._gs = gs; rig._gb = Math.max(0, gb - rig.ground);
      return loadCut(rig, base + id + '/');
    }));
  };
  /* detachable body part (thrown leaf, launched crystal, stretched nose...): a clean cut-out of the part,
     plus the body as it looks without it ("under") and a pixel mask of where the two differ. */
  function img(src) { return new Promise(function (ok) { var m = new Image(); m.onload = function () { ok(m); }; m.onerror = function () { ok(null); }; m.src = src; }); }
  function loadCut(rig, dir) {
    var cut = rig.cut; if (!cut) return rig;
    var q = [img(dir + 'part.webp?v=motion60')], faces = cut.faces || [];
    q.push(cut.strip ? img(dir + 'part_line.webp?v=motion60') : null);
    q.push(cut.only ? null : img(dir + 'art_under.webp?v=motion60'));
    q.push(cut.only ? null : img(dir + 'part_mask.png?v=motion60'));
    faces.forEach(function (f) { q.push(img(dir + 'art_under_' + f + '.webp?v=motion60')); });
    return Promise.all(q).then(function (r) {
      var u = { '': r[2] }; faces.forEach(function (f, i) { if (r[4 + i]) u[f] = r[4 + i]; });
      rig.cutImg = { part: r[0], line: r[1], under: u, mask: r[3] };
      return rig;
    });
  }

  /* ---------------- WebGL skinning renderer (shared offscreen canvas) ---------------- */
  var GLS = null;
  function gl0() {
    if (GLS !== null) return GLS; GLS = false;
    try {
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
      var gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
      if (!gl) return GLS;
      var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
      var pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 t;attribute float q;uniform vec2 s;varying vec2 v;varying float o;void main(){v=t;o=q;gl_Position=vec4(p.x/s.x*2.0-1.0,1.0-p.y/s.y*2.0,0.0,1.0);}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;varying float o;uniform sampler2D u;uniform sampler2D uu;uniform sampler2D um;uniform float hv;uniform vec4 k;uniform float a;uniform float cut;void main(){vec4 c=texture2D(u,v);if(hv>0.0){c=mix(c,texture2D(uu,v),texture2D(um,v).r*hv);}float m=mix(1.0,smoothstep(0.35,0.72,c.a),cut);c*=m;c.rgb=mix(c.rgb,k.rgb*c.a,k.a);gl_FragColor=c*a*o;}'));
      gl.linkProgram(pr); gl.useProgram(pr);
      var vb = gl.createBuffer(), tb = gl.createBuffer(), ib = gl.createBuffer(), qb = gl.createBuffer();
      var ap = gl.getAttribLocation(pr, 'p'), at = gl.getAttribLocation(pr, 't'), aq = gl.getAttribLocation(pr, 'q');
      gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(at); gl.enableVertexAttribArray(aq);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      GLS = { cv: cv, gl: gl, vb: vb, tb: tb, ib: ib, qb: qb, aq: aq, ap: ap, at: at, us: gl.getUniformLocation(pr, 's'), uk: gl.getUniformLocation(pr, 'k'), ua: gl.getUniformLocation(pr, 'a'), uc: gl.getUniformLocation(pr, 'cut'), uh: gl.getUniformLocation(pr, 'hv') };
      gl.uniform1i(gl.getUniformLocation(pr, 'u'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'uu'), 1); gl.uniform1i(gl.getUniformLocation(pr, 'um'), 2);
    } catch (e) { GLS = false; }
    return GLS;
  }
  function tex(g, rig, im) {
    im = im || rig.img; if (im._tex) return im._tex;
    var gl = g.gl, P = 1; while (P < Math.max(im.width, im.height)) P *= 2;
    var c = document.createElement('canvas'); c.width = P; c.height = P; c.getContext('2d').drawImage(im, 0, 0);
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var uv = new Float32Array(rig.vx.length * 2);
    for (var i = 0; i < rig.vx.length; i++) { uv[i * 2] = rig.vx[i] / P; uv[i * 2 + 1] = rig.vy[i] / P; }
    if (!rig._uv) rig._uv = uv; im._tex = t; return t;
  }

  /* ---------------- Creature ---------------- */
  function Creature(rig, o) {
    o = o || {};
    this.rig = rig; this.x = o.x || 0; this.y = o.y || 0; this.s = o.s || 0.4; this.dir = o.dir || 1;
    this.t = Math.random() * 10; this.act = null; this.tint = [1, 1, 1, 0]; this.alpha = 1; this.hidden = false;
    this.P = {}; this.root = {}; this.W = {}; this.idleK = 1; this.status = null;
    this.reset();
  }
  CR.Creature = Creature;
  Creature.prototype.reset = function () {
    var B = this.rig.bones; for (var i = 0; i < B.length; i++) { var p = this.P[B[i].n] || (this.P[B[i].n] = {}); p.r = 0; p.x = 0; p.y = 0; p.sx = 1; p.sy = 1; }
    var r = this.root; r.x = 0; r.y = 0; r.r = 0; r.sx = 1; r.sy = 1; r.spin = 0; this.hide = {}; this.hideLo = null;
  };
  Creature.prototype.p = function (n) { return this.P[n] || (this.P[n] = { r: 0, x: 0, y: 0, sx: 1, sy: 1 }); };
  Creature.prototype.base = function () {
    var r = this.root, rig = this.rig;
    var m = mul(T(this.x, this.y), Sm(this.dir, 1));
    m = mul(m, T(r.x, r.y));
    var py = -rig.h * this.s * 0.45;                         // rotations happen about the middle of the body
    m = mul(m, T(0, py)); m = mul(m, Rm(r.r + r.spin)); m = mul(m, T(0, -py));
    m = mul(m, Sm(r.sx, r.sy));
    m = mul(m, Sm(this.s * rig.fs, this.s));
    return mul(m, T(-rig.gx, -rig.gy));
  };
  /* soft limits: motion stays visible but extremes are rounded off, so the mesh never folds (face/body warping) */
  var LIM = { head: 14, leg: 24, tail: 22, wing: 24, x_: 30 };
  function soft(v, L) { return L * Math.tanh(v / L); }
  function lim(n) { if (n === 'head') return LIM.head; if (n.lastIndexOf('leg', 0) === 0) return LIM.leg; if (n.lastIndexOf('tail', 0) === 0) return LIM.tail; if (n.lastIndexOf('wing', 0) === 0) return LIM.wing; if (n.lastIndexOf('x_', 0) === 0) return LIM.x_; return 0; }
  CR.LIM = LIM;
  Creature.prototype.solve = function () {
    var rig = this.rig, B = rig.bones, W = this.W, fs = rig.fs;
    for (var k = 0; k < B.length; k++) { var q = this.P[B[k].n], L = B[k]._lim == null ? (B[k]._lim = lim(B[k].n)) : B[k]._lim; if (!q || !L) continue;
      q.r = soft(q.r, L * (rig.limK || 1)); q.sx = 1 + soft(q.sx - 1, .18); q.sy = 1 + soft(q.sy - 1, .18); }
    var r = this.root, an = r.sx / r.sy; if (Math.abs(an) > 1.5 || Math.abs(an) < 1 / 1.5) { var g = Math.sqrt(Math.abs(r.sx * r.sy)), cap = Math.abs(an) > 1 ? 1.5 : 1 / 1.5; r.sx = Math.sign(r.sx) * g * Math.sqrt(cap); r.sy = Math.sign(r.sy) * g / Math.sqrt(cap); }
    if (Math.abs(r.sx) < .3) r.sx = r.sx < 0 ? -.3 : .3;
    var base = this.base();
    this.M = base;
    var ord = rig._ord;
    if (!ord) { ord = rig._ord = []; var done = {}, guard = 0; while (ord.length < B.length && guard++ < 50) for (var oi = 0; oi < B.length; oi++) { var bb0 = B[oi]; if (!done[bb0.n] && (!bb0.parent || done[bb0.parent])) { done[bb0.n] = 1; ord.push(oi); } } }
    for (var oi2 = 0; oi2 < ord.length; oi2++) {
      var b = B[ord[oi2]], q = this.P[b.n], px = b.p[0], py = b.p[1];
      var L = mul(T(px + fs * q.x, py + q.y), mul(Rm(fs * q.r), mul(Sm(q.sx, q.sy), T(-px, -py))));
      W[b.n] = b.parent ? mul(W[b.parent], L) : mul(base, L);
    }
    this.lift = 0;
    if (!rig.fly && !this.noGround && rig._gs && this.alpha > .05 && !this.hidden) {
      // nothing may go below the floor, except what the move sinks on purpose (root.y > 0, e.g. diving, lying down)
      var gs = rig._gs, my = -1e9;
      for (var g2 = 0; g2 < gs.length; g2 += 3) { var mm = W[B[gs[g2 + 2]].n], yy = mm[1] * gs[g2] + mm[3] * gs[g2 + 1] + mm[5]; if (yy > my) my = yy; }
      var d = my - (this.y + rig._gb * this.s + Math.max(0, r.y) + .5);
      if (d > 0) { for (var wn in W) W[wn][5] -= d; this.M[5] -= d; this.lift = d; }
    }
  };
  /* screen position of a bone's pivot (which='p') or end point (which='end'), or of any art-space point */
  Creature.prototype.bp = function (n, which) {
    var b = this.rig.B[n]; if (!b) return this.center();
    var q = which === 'end' && b.end ? b.end : b.p; return pt(this.W[n], q[0], q[1]);
  };
  Creature.prototype.at = function (n, x, y) { return pt(this.W[n] || this.M, x, y); };
  Creature.prototype.mouth = function () { var m = this.rig.mouth; return pt(this.W.head, m[0], m[1]); };
  Creature.prototype.center = function () { var bb = this.rig.bbox; return pt(this.W.body, (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); };
  Creature.prototype.top = function () { var bb = this.rig.bbox; return pt(this.W.body, (bb[0] + bb[2]) / 2, bb[1]); };
  Creature.prototype.feet = function () { return [this.x + this.root.x * this.dir, this.y]; };
  Creature.prototype.height = function () { return this.rig.h * this.s; };
  Creature.prototype.width = function () { return this.rig.w * this.s; };

  /* idle: breathing, head bob, tail wag, wing flutter, extras sway, hover for flyers */
  Creature.prototype.idle = function (t, k) {
    var rig = this.rig, r = this.root, s = Math.sin(t * 2.4), c = Math.cos(t * 2.4);
    r.sy *= 1 + 0.025 * s * k; r.sx *= 1 - 0.012 * s * k;
    if (rig.fly) r.y += (-28 + 10 * Math.sin(t * 2.1)) * k;
    this.p('head').r += 2.5 * Math.sin(t * 1.6) * k; this.p('head').y += 2 * s * k;
    var ck = this.chainK();
    for (var i = 0; i < rig.tails.length; i++) this.p(rig.tails[i]).r += (7 + i * 2) * ck * Math.sin(t * 3 - i * 0.8) * k;
    var fl = rig.fly ? 1 : 0.35;
    for (i = 0; i < rig.wings.length; i++) this.p(rig.wings[i]).r += this.wingSign(rig.wings[i]) * (rig.fly ? (rig.flapA || 16) : 6) * (0.5 + 0.5 * Math.sin(t * (rig.fly ? 11 : 3))) * k * fl / fl;
    for (i = 0; i < rig.extras.length; i++) this.p(rig.extras[i]).r += 3 * Math.sin(t * 2 + i) * k;
    for (i = 0; i < rig.legs.length; i++) this.p(rig.legs[i]).r += 1.2 * Math.sin(t * 2.4 + i * 1.7) * k;
  };
  /* +1 when rotating the wing clockwise lifts its tip (wing lies behind the pivot), so "flap up" = wingSign*+deg */
  Creature.prototype.wingSign = function (n) {
    var b = this.rig.B[n]; if (!b.end) return 1;
    var dx = (b.end[0] - b.p[0]) * this.rig.fs;                 // canonical: forward-pointing wing tips
    return dx < 0 ? 1 : -1;
  };
  Creature.prototype.flap = function (deg) { var w = this.rig.wings; for (var i = 0; i < w.length; i++) this.p(w[i]).r += this.wingSign(w[i]) * deg; };
  Creature.prototype.chainK = function () { var n = this.rig.tails.length; return (n <= 2 ? 1 : Math.min(1, 2.2 / n)) * (this.rig.tailK == null ? 1 : this.rig.tailK); };
  Creature.prototype.wag = function (amp, ph) { var tl = this.rig.tails, k = this.chainK(); for (var i = 0; i < tl.length; i++) this.p(tl[i]).r += amp * k * Math.sin(ph - i * 0.9); };
  Creature.prototype.curl = function (deg) { var tl = this.rig.tails, k = this.chainK(); for (var i = 0; i < tl.length; i++) this.p(tl[i]).r += deg * k; };
  Creature.prototype.legs = function (fn) { var l = this.rig.legs; for (var i = 0; i < l.length; i++) fn(this.p(l[i]), i, l.length); };

  Creature.prototype.play = function (a, opt) { this.act = { a: a, t: 0, opt: opt || {}, fired: {} }; };
  Creature.prototype.busy = function () { return !!this.act; };
  Creature.prototype.update = function (dt, api) {
    this.t += dt;
    // an action starting or ending (or being cut off by the game) blends from the last drawn pose instead of jumping
    if (this.act !== this._pa) { if (this._snap) this._bl = { t: 0, d: this.act ? .08 : .22, S: this._snap }; this._pa = this.act; }
    this.reset(); this.tint = [1, 1, 1, 0];
    var k = this.act && this.act.a.idle != null ? this.act.a.idle : (this.act ? 0.4 : 1); if (this.frozen) k = 0;
    this.idle(this.t, k);
    if (this.act) {
      var A = this.act, a = A.a; A.t += dt; var u = Math.min(1, A.t / a.dur);
      if (a.pose) a.pose(this, u, A, api);
      if (a.ev) for (var i = 0; i < a.ev.length; i++) { var e = a.ev[i]; if (!A.fired[i] && u >= e[0]) { A.fired[i] = 1; this.solve(); e[1](this, A, api); } }
      if (A.t >= a.dur) { this.act = null; this.alpha = 1; if (A.opt.done) A.opt.done(); }
    }
    if (CR.post) CR.post(this, dt);
    if (this._bl) blend(this, dt);
    this.solve();
    snap(this);
  };
  function snap(c) { var o = { r: {}, P: {} }, k; for (k in c.root) o.r[k] = c.root[k]; for (k in c.P) { var q = c.P[k]; o.P[k] = [q.r, q.x, q.y, q.sx, q.sy]; } c._snap = o; }
  function blend(c, dt) {
    var b = c._bl; b.t += dt; var x = Math.min(1, b.t / b.d); if (x >= 1) { c._bl = null; return; }
    var w = 1 - x * x * (3 - 2 * x), S = b.S, r = c.root, k;
    for (k in S.r) { if (r[k] == null) continue; var dv = S.r[k] - r[k]; if (k === 'spin' || k === 'r') dv = ((dv % 360) + 540) % 360 - 180; r[k] += dv * w; }
    for (k in S.P) { var q = c.P[k], s = S.P[k]; if (!q) continue; q.r += (s[0] - q.r) * w; q.x += (s[1] - q.x) * w; q.y += (s[2] - q.y) * w; q.sx += (s[3] - q.sx) * w; q.sy += (s[4] - q.sy) * w; }
  }

  Creature.prototype.draw = function (ctx) {
    if (this.hidden) return;
    var rig = this.rig, g = gl0();
    if (!g) { ctx.save(); var m = this.M; ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); ctx.globalAlpha = this.alpha; ctx.drawImage((this.cutHide() > .5 && cutAlt(rig)) || (this.face && rig.imgs && rig.imgs[this.face]) || rig.img, 0, 0); ctx.restore(); return; }
    var n = rig.vx.length, X = this._X || (this._X = new Float32Array(n * 2)), W = this.W, B = rig.bones, ws = rig.mesh.w;
    var Ms = []; for (var i = 0; i < B.length; i++) Ms.push(W[B[i].n]);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (i = 0; i < n; i++) {
      var w = ws[i], vx = rig.vx[i], vy = rig.vy[i], x = 0, y = 0;
      for (var j = 0; j < w.length; j++) { var M = Ms[w[j][0]], q = w[j][1]; x += q * (M[0] * vx + M[2] * vy + M[4]); y += q * (M[1] * vx + M[3] * vy + M[5]); }
      X[i * 2] = x; X[i * 2 + 1] = y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    var ctm = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    // render in device pixels for crispness
    var sc = Math.sqrt(ctm.a * ctm.a + ctm.b * ctm.b) || 1;
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
    var w0 = Math.max(1, Math.ceil((x1 - x0) * sc)), h0 = Math.max(1, Math.ceil((y1 - y0) * sc));
    if (w0 > 4096 || h0 > 4096) return;
    var gl = g.gl, cv = g.cv;
    if (cv.width < w0 || cv.height < h0) { cv.width = Math.max(cv.width, Math.ceil(w0 / 256) * 256); cv.height = Math.max(cv.height, Math.ceil(h0 / 256) * 256); }
    var Y = this._Y || (this._Y = new Float32Array(n * 2));
    for (i = 0; i < n; i++) { Y[i * 2] = (X[i * 2] - x0) * sc; Y[i * 2 + 1] = (X[i * 2 + 1] - y0) * sc; }
    gl.viewport(0, cv.height - h0, w0, h0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    var hv = this.cutHide(), ci = rig.cutImg;
    if (hv > 0) {
      var uim = ci.under[this.face] || ci.under[''];
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex(g, rig, uim));
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex(g, rig, ci.mask));
      gl.activeTexture(gl.TEXTURE0);
    }
    var fim = this.face && rig.imgs && rig.imgs[this.face]; gl.bindTexture(gl.TEXTURE_2D, tex(g, rig, fim || rig.img));
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, Y, gl.STREAM_DRAW); gl.vertexAttribPointer(g.ap, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.tb); if (g.uvOf !== rig) { gl.bufferData(gl.ARRAY_BUFFER, rig._uv, gl.STATIC_DRAW); g.uvOf = rig; } gl.vertexAttribPointer(g.at, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); if (g.ibOf !== rig) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rig.idx, gl.STATIC_DRAW); g.ibOf = rig; }
    // per-vertex alpha: parts can be hidden (thrown leaf, launched crystal...) without collapsing the mesh
    var Q = this._Q || (this._Q = new Float32Array(n)), hid = this.hide, any = false;
    var cb = hv > 0 || (ci && ci.mask && rig.cut.bone in hid) ? rig.cut.bone : null;
    for (var hk in hid) if (hk !== cb) { any = true; break; }
    if (any || this._qDirty) {
      var hb = {}, hlo = this.hideLo == null ? .3 : this.hideLo; for (hk in hid) if (rig.B[hk] && hk !== cb) hb[rig.B[hk].i] = hid[hk];
      for (i = 0; i < n; i++) { var aa = 1, w2 = ws[i]; for (j = 0; j < w2.length; j++) { var hv = hb[w2[j][0]]; if (hv != null) { var ww = Math.min(1, Math.max(0, (w2[j][1] - hlo) / .3)); aa *= 1 - (1 - hv) * ww; } } Q[i] = aa; }
      this._qDirty = any;
    } else if (!this._qInit) { Q.fill(1); this._qInit = 1; }
    gl.bindBuffer(gl.ARRAY_BUFFER, g.qb); gl.bufferData(gl.ARRAY_BUFFER, Q, gl.STREAM_DRAW); gl.vertexAttribPointer(g.aq, 1, gl.FLOAT, false, 0, 0);
    gl.uniform2f(g.us, w0, h0); gl.uniform4f(g.uk, this.tint[0], this.tint[1], this.tint[2], this.tint[3]); gl.uniform1f(g.ua, this.alpha); gl.uniform1f(g.uc, 0); // a30's muddy halo is now cleaned in its artwork itself gl.uniform1f(g.uh, hv);
    gl.drawElements(gl.TRIANGLES, rig.idx.length, gl.UNSIGNED_SHORT, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cv, 0, 0, w0, h0, ctm.a * x0 + ctm.c * y0 + ctm.e, ctm.b * x0 + ctm.d * y0 + ctm.f, w0, h0);
    ctx.restore();
  };
  /* 0..1: how much of the detachable part is currently swapped out for the body underneath */
  Creature.prototype.cutHide = function () {
    var ci = this.rig.cutImg; if (!ci || !ci.mask) return 0;
    var h = this.hide[this.rig.cut.bone]; return h == null ? 0 : Math.max(0, Math.min(1, 1 - h));
  };
  /* canvas-2D fallback picture with the part removed (built once) */
  function cutAlt(rig) {
    var ci = rig.cutImg; if (!ci || !ci.mask) return null; if (ci.alt !== undefined) return ci.alt;
    try {
      var w = rig.img.width, h = rig.img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; var x = cv.getContext('2d');
      x.drawImage(rig.img, 0, 0); var A = x.getImageData(0, 0, w, h); x.clearRect(0, 0, w, h);
      x.drawImage(ci.under[''], 0, 0); var U = x.getImageData(0, 0, w, h); x.clearRect(0, 0, w, h);
      x.drawImage(ci.mask, 0, 0); var K = x.getImageData(0, 0, w, h).data, a = A.data, u = U.data;
      for (var i = 0; i < a.length; i += 4) { var k = K[i] / 255; if (k > 0) for (var j = 0; j < 4; j++) a[i + j] += (u[i + j] - a[i + j]) * k; }
      x.putImageData(A, 0, 0); ci.alt = cv;
    } catch (e) { ci.alt = null; }
    return ci.alt;
  }
  /* where the cut-out part sits right now: centre of its picture box in world space and its rotation */
  Creature.prototype.partPose = function () {
    var cut = this.rig.cut, b = cut && cut.box; if (!b) return null;
    var m = this.W[cut.bone] || this.M, f = this.dir * this.rig.fs, p = pt(m, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
    return { x: p[0], y: p[1], r: Math.atan2(m[1] * f, m[0] * f), s: Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) / this.s };
  };
  /* draw the clean cut-out of the part centred at (x, y) (world units), rotated by r, scaled by k */
  Creature.prototype.drawPart = function (ctx, x, y, r, k, alpha, pic) {
    var ci = this.rig.cutImg, im = pic || (ci && ci.part); if (!im) return false;
    ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r); var s = this.s * (k == null ? 1 : k), f = this.dir * this.rig.fs;
    ctx.scale(s * f, s); if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); return true;
  };
  /* a stretchy part (새싹코's nose): its straightened picture is laid along a world-space centre line.
     pts: points from root to tip. The root and the tip keep their drawn size; only the middle stretches. */
  Creature.prototype.drawStrip = function (ctx, pts, opt) {
    var ci = this.rig.cutImg, st = this.rig.cut && this.rig.cut.strip, im = ci && ci.part; if (!im || !st || pts.length < 2) return;
    opt = opt || {}; var n = pts.length, cum = [0], i;
    for (i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var Lw = cum[n - 1], L = st.len, g = this.s, Lr = L * .3, Lt = L * .32, rest = L * g, stretch = Math.max(0, Math.min(1, (Lw / rest - 1) / 1.5));
    function sOf(x) { if (Lw < rest) return x * Lw / L; if (x < Lr) return x * g; if (x > L - Lt) return Lw - (L - x) * g; return Lr * g + (x - Lr) * (Lw - (Lr + Lt) * g) / (L - Lr - Lt); }
    var j = 0; function at(s) { while (j < n - 2 && cum[j + 1] < s) j++; while (j > 0 && cum[j] > s) j--; var d = cum[j + 1] - cum[j] || 1, q = Math.max(0, Math.min(1, (s - cum[j]) / d)); return [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * q, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * q]; }
    var N = 40, f = this.dir * this.rig.fs, hs = im.height, wh = st.wh, Q = [], k;
    for (k = 0; k <= N; k++) { j = 0; Q.push(at(sOf(k * L / N))); }
    var thin = .2 * stretch, a0 = opt.alpha == null ? 1 : opt.alpha, la = a0 * Math.min(1, stretch * 4) * (opt.line == null ? 1 : opt.line);
    var res = { tip: Q[N], tipDir: [Q[N][0] - Q[N - 1][0], Q[N][1] - Q[N - 1][1]], len: Lw };
    var g0 = gl0();
    if (g0) {
      // one seamless textured ribbon through the shared WebGL canvas
      var V = new Float32Array((N + 1) * 4), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (k = 0; k <= N; k++) {
        var A0 = Q[Math.max(0, k - 1)], B0 = Q[Math.min(N, k + 1)], tx0 = B0[0] - A0[0], ty0 = B0[1] - A0[1], l0 = Math.hypot(tx0, ty0) || 1; tx0 /= l0; ty0 /= l0;
        var md = (k * L / N - Lr) / (L - Lr - Lt), wk0 = 1 - thin * (md > 0 && md < 1 ? Math.sin(md * Math.PI) : 0), hw = wh * g * wk0 * f;
        var px = Q[k][0], py = Q[k][1];
        V[k * 4] = px + ty0 * hw; V[k * 4 + 1] = py - tx0 * hw; V[k * 4 + 2] = px - ty0 * hw; V[k * 4 + 3] = py + tx0 * hw;
        for (var e2 = 0; e2 < 4; e2 += 2) { var vx = V[k * 4 + e2], vy = V[k * 4 + e2 + 1]; if (vx < x0) x0 = vx; if (vx > x1) x1 = vx; if (vy < y0) y0 = vy; if (vy > y1) y1 = vy; }
      }
      ribbon(this, ctx, g0, V, N, im, ci.line, a0, la, x0, y0, x1, y1, opt.rootFade || 0);
      return res;
    }
    function pass(img, al) {
      if (!img || al <= .01) return; ctx.save(); ctx.globalAlpha *= al;
      for (var k = 0; k < N; k++) {
        var x0 = k * L / N, sw = L / N, A = Q[k], B = Q[k + 1], tx = B[0] - A[0], ty = B[1] - A[1], ln = Math.hypot(tx, ty) || 1e-3; tx /= ln; ty /= ln;
        var mid = (x0 + sw / 2 - Lr) / (L - Lr - Lt), wk = 1 - thin * (mid > 0 && mid < 1 ? Math.sin(mid * Math.PI) : 0), sx = ln / sw, sy = g * wk * f;
        ctx.save(); ctx.transform(tx * sx, ty * sx, -ty * sy, tx * sy, A[0], A[1]);
        var ex = k < N - 1 ? 1.2 : 0; ctx.drawImage(img, x0, 0, Math.min(sw + ex, L + 1 - x0), hs, 0, -wh, Math.min(sw + ex, L + 1 - x0), hs); ctx.restore();
      }
      ctx.restore();
    }
    pass(im, a0); pass(ci.line, la);
    return res;
  };
  function ribbon(c, ctx, g, V, N, im, line, a0, la, x0, y0, x1, y1, rf) {
    var ctm = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, sc = Math.sqrt(ctm.a * ctm.a + ctm.b * ctm.b) || 1;
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; x1 = Math.ceil(x1) + 2; y1 = Math.ceil(y1) + 2;
    var w0 = Math.max(1, Math.ceil((x1 - x0) * sc)), h0 = Math.max(1, Math.ceil((y1 - y0) * sc)); if (w0 > 4096 || h0 > 4096) return;
    var gl = g.gl, cv = g.cv, n = (N + 1) * 2, i;
    if (cv.width < w0 || cv.height < h0) { cv.width = Math.max(cv.width, Math.ceil(w0 / 256) * 256); cv.height = Math.max(cv.height, Math.ceil(h0 / 256) * 256); }
    var P = new Float32Array(n * 2), T = new Float32Array(n * 2), O = new Float32Array(n), I = new Uint16Array(N * 6), P2 = 1; while (P2 < Math.max(im.width, im.height)) P2 *= 2;
    for (i = 0; i <= N; i++) {
      P[i * 4] = (V[i * 4] - x0) * sc; P[i * 4 + 1] = (V[i * 4 + 1] - y0) * sc; P[i * 4 + 2] = (V[i * 4 + 2] - x0) * sc; P[i * 4 + 3] = (V[i * 4 + 3] - y0) * sc;
      var u = (i / N) * (im.width - 1) / P2; T[i * 4] = u; T[i * 4 + 1] = 0; T[i * 4 + 2] = u; T[i * 4 + 3] = im.height / P2;
      var fq = rf > 0 ? Math.min(1, i / N / rf) : 1; O[i * 2] = O[i * 2 + 1] = fq * fq * (3 - 2 * fq);   // optional soft root (copies growing out of the real part)
      if (i < N) { var b = i * 2; I.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], i * 6); }
    }
    gl.viewport(0, cv.height - h0, w0, h0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STREAM_DRAW); gl.vertexAttribPointer(g.ap, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.tb); gl.bufferData(gl.ARRAY_BUFFER, T, gl.STREAM_DRAW); gl.vertexAttribPointer(g.at, 2, gl.FLOAT, false, 0, 0); g.uvOf = null;
    gl.bindBuffer(gl.ARRAY_BUFFER, g.qb); gl.bufferData(gl.ARRAY_BUFFER, O, gl.STREAM_DRAW); gl.vertexAttribPointer(g.aq, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STREAM_DRAW); g.ibOf = null;
    gl.uniform2f(g.us, w0, h0); gl.uniform4f(g.uk, c.tint[0], c.tint[1], c.tint[2], c.tint[3]); gl.uniform1f(g.uc, 0); gl.uniform1f(g.uh, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, stripTex(g, im)); gl.uniform1f(g.ua, a0 * c.alpha); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
    if (line && la > .01) { gl.bindTexture(gl.TEXTURE_2D, stripTex(g, line)); gl.uniform1f(g.ua, la * c.alpha); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cv, 0, 0, w0, h0, ctm.a * x0 + ctm.c * y0 + ctm.e, ctm.b * x0 + ctm.d * y0 + ctm.f, w0, h0);
    ctx.restore();
  }
  function stripTex(g, im) {
    if (im._stex) return im._stex; var gl = g.gl, P = 1; while (P < Math.max(im.width, im.height)) P *= 2;
    var cv = document.createElement('canvas'); cv.width = P; cv.height = P; cv.getContext('2d').drawImage(im, 0, 0);
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return (im._stex = t);
  }
  /* the strip's resting centre line in world space (follows the head) */
  Creature.prototype.stripRest = function () {
    var st = this.rig.cut && this.rig.cut.strip; if (!st) return null; var m = this.W[this.rig.cut.bone] || this.M, out = [];
    for (var i = 0; i < st.line.length; i++) out.push(pt(m, st.line[i][0], st.line[i][1]));
    return out;
  };
  G.CR = CR;
})(window);
