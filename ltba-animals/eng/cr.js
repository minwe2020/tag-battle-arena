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
    return (cache[key] = fetch(base + id + '/rig.json?v=motion58').then(function (r) { return r.json(); }).then(function (rig) {
      return new Promise(function (ok, bad) {
        var im = new Image(); im.onload = function () {
          rig.img = im; rig.imgs = {}; var ex = rig.exprs || [], left = ex.length; if (!left) return ok(rig);
          ex.forEach(function (e) { var m = new Image(); m.onload = function () { rig.imgs[e] = m; if (--left === 0) ok(rig); }; m.onerror = function () { if (--left === 0) ok(rig); }; m.src = base + id + '/art_' + e + '.webp'; });
        }; im.onerror = bad; im.src = base + id + '/art.webp';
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
      return rig;
    }));
  };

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
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;varying float o;uniform sampler2D u;uniform vec4 k;uniform float a;void main(){vec4 c=texture2D(u,v);c.rgb=mix(c.rgb,k.rgb*c.a,k.a);gl_FragColor=c*a*o;}'));
      gl.linkProgram(pr); gl.useProgram(pr);
      var vb = gl.createBuffer(), tb = gl.createBuffer(), ib = gl.createBuffer(), qb = gl.createBuffer();
      var ap = gl.getAttribLocation(pr, 'p'), at = gl.getAttribLocation(pr, 't'), aq = gl.getAttribLocation(pr, 'q');
      gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(at); gl.enableVertexAttribArray(aq);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      GLS = { cv: cv, gl: gl, vb: vb, tb: tb, ib: ib, qb: qb, aq: aq, ap: ap, at: at, us: gl.getUniformLocation(pr, 's'), uk: gl.getUniformLocation(pr, 'k'), ua: gl.getUniformLocation(pr, 'a') };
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
    if (!ord) { ord = rig._ord = []; var done = {}, guard = 0; while (ord.length < B.length && guard++ < 50) for (var oi = 0; oi < B.length; oi++) { var bb = B[oi]; if (!done[bb.n] && (!bb.parent || done[bb.parent])) { done[bb.n] = 1; ord.push(oi); } } }
    for (var oi2 = 0; oi2 < ord.length; oi2++) {
      var b = B[ord[oi2]], q = this.P[b.n], px = b.p[0], py = b.p[1];
      var L = mul(T(px + fs * q.x, py + q.y), mul(Rm(fs * q.r), mul(Sm(q.sx, q.sy), T(-px, -py))));
      W[b.n] = b.parent ? mul(W[b.parent], L) : mul(base, L);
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
    this.t += dt; this.reset(); this.tint = [1, 1, 1, 0];
    var k = this.act && this.act.a.idle != null ? this.act.a.idle : (this.act ? 0.4 : 1); if (this.frozen) k = 0;
    this.idle(this.t, k);
    if (this.act) {
      var A = this.act, a = A.a; A.t += dt; var u = Math.min(1, A.t / a.dur);
      if (a.pose) a.pose(this, u, A, api);
      if (a.ev) for (var i = 0; i < a.ev.length; i++) { var e = a.ev[i]; if (!A.fired[i] && u >= e[0]) { A.fired[i] = 1; this.solve(); e[1](this, A, api); } }
      if (A.t >= a.dur) { this.act = null; this.alpha = 1; if (A.opt.done) A.opt.done(); }
    }
    if (CR.post) CR.post(this, dt);
    this.solve();
  };

  Creature.prototype.draw = function (ctx) {
    if (this.hidden) return;
    var rig = this.rig, g = gl0();
    if (!g) { ctx.save(); var m = this.M; ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); ctx.globalAlpha = this.alpha; ctx.drawImage((this.face && rig.imgs && rig.imgs[this.face]) || rig.img, 0, 0); ctx.restore(); return; }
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
    var fim = this.face && rig.imgs && rig.imgs[this.face]; gl.bindTexture(gl.TEXTURE_2D, tex(g, rig, fim || rig.img));
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, Y, gl.STREAM_DRAW); gl.vertexAttribPointer(g.ap, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.tb); if (g.uvOf !== rig) { gl.bufferData(gl.ARRAY_BUFFER, rig._uv, gl.STATIC_DRAW); g.uvOf = rig; } gl.vertexAttribPointer(g.at, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); if (g.ibOf !== rig) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rig.idx, gl.STATIC_DRAW); g.ibOf = rig; }
    // per-vertex alpha: parts can be hidden (thrown leaf, launched crystal...) without collapsing the mesh
    var Q = this._Q || (this._Q = new Float32Array(n)), hid = this.hide, any = false;
    for (var hk in hid) { any = true; break; }
    if (any || this._qDirty) {
      var hb = {}, hlo = this.hideLo == null ? .3 : this.hideLo; for (hk in hid) if (rig.B[hk]) hb[rig.B[hk].i] = hid[hk];
      for (i = 0; i < n; i++) { var aa = 1, w2 = ws[i]; for (j = 0; j < w2.length; j++) { var hv = hb[w2[j][0]]; if (hv != null) { var ww = Math.min(1, Math.max(0, (w2[j][1] - hlo) / .3)); aa *= 1 - (1 - hv) * ww; } } Q[i] = aa; }
      this._qDirty = any;
    } else if (!this._qInit) { Q.fill(1); this._qInit = 1; }
    gl.bindBuffer(gl.ARRAY_BUFFER, g.qb); gl.bufferData(gl.ARRAY_BUFFER, Q, gl.STREAM_DRAW); gl.vertexAttribPointer(g.aq, 1, gl.FLOAT, false, 0, 0);
    gl.uniform2f(g.us, w0, h0); gl.uniform4f(g.uk, this.tint[0], this.tint[1], this.tint[2], this.tint[3]); gl.uniform1f(g.ua, this.alpha);
    gl.drawElements(gl.TRIANGLES, rig.idx.length, gl.UNSIGNED_SHORT, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cv, 0, 0, w0, h0, ctm.a * x0 + ctm.c * y0 + ctm.e, ctm.b * x0 + ctm.d * y0 + ctm.f, w0, h0);
    ctx.restore();
  };
  G.CR = CR;
})(window);
