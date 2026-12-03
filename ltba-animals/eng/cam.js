/* Camera (zoom / follow) and synthesized sound effects. */
(function (G) {
  'use strict';
  var W = 1280, H = 720;

  /* ---------------- camera ---------------- */
  var CAM = { x: W / 2, y: H / 2, z: 1, f: null, fz: 1, t: 0, pri: 0, rate: 7 };
  /* f: point or function returning a point; z: zoom; dur: seconds; pri: higher wins while active */
  CAM.focus = function (f, z, dur, pri, rate) { pri = pri || 0; if (CAM.t > 0 && pri < CAM.pri) return; CAM.f = f; CAM.fz = z; CAM.t = dur; CAM.pri = pri; CAM.rate = rate || 7; };
  CAM.reset = function () { CAM.x = W / 2; CAM.y = H / 2; CAM.z = 1; CAM.t = 0; CAM.pri = 0; };
  CAM.update = function (dt) {
    var tx = W / 2, ty = H / 2, tz = 1, rate = 4;
    if (CAM.t > 0) { CAM.t -= dt; var p = typeof CAM.f === 'function' ? CAM.f() : CAM.f; if (p) { tx = p[0]; ty = p[1]; } tz = CAM.fz; rate = CAM.rate; } else CAM.pri = 0;
    var k = 1 - Math.exp(-dt * rate); CAM.x += (tx - CAM.x) * k; CAM.y += (ty - CAM.y) * k; CAM.z += (tz - CAM.z) * k;
  };
  CAM.apply = function (ctx, k, sx, sy) {
    var z = CAM.z, hw = W / 2 / z, hh = H / 2 / z, cx = Math.min(W - hw, Math.max(hw, CAM.x)), cy = Math.min(H - hh, Math.max(hh, CAM.y));
    ctx.setTransform(k * z, 0, 0, k * z, k * (W / 2 - cx * z) + sx, k * (H / 2 - cy * z) + sy);
  };
  G.CAM = CAM;

  /* ---------------- sound ---------------- */
  var SFX = { on: true }, AC = null, M = null, NB = null, last = {};
  function ac() {
    if (!AC) { try { AC = new (G.AudioContext || G.webkitAudioContext)(); var comp = AC.createDynamicsCompressor(); M = AC.createGain(); M.gain.value = .5; M.connect(comp); comp.connect(AC.destination); } catch (e) { AC = null; } }
    return AC;
  }
  SFX.unlock = function () { var a = ac(); if (a && a.state === 'suspended') a.resume(); };
  function ok(key, gap) { if (!SFX.on || !AC || AC.state !== 'running') return false; var t = AC.currentTime; if (last[key] != null && t - last[key] < (gap || .03)) return false; last[key] = t; return true; }
  function nb() { if (NB) return NB; NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var d = NB.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return NB; }
  function env(t0, dur, g, att) { var v = AC.createGain(); v.gain.setValueAtTime(.0001, t0); v.gain.exponentialRampToValueAtTime(Math.max(.0002, g), t0 + (att || .006)); v.gain.exponentialRampToValueAtTime(.0001, t0 + dur); v.connect(M); return v; }
  function noise(d, dur, f0, f1, g, type, q) { var t0 = AC.currentTime + (d || 0), s = AC.createBufferSource(); s.buffer = nb(); s.loop = true;
    var f = AC.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1 || f0), t0 + dur); f.Q.value = q || 1;
    s.connect(f); f.connect(env(t0, dur, g)); s.start(t0, Math.random() * .5); s.stop(t0 + dur + .05); }
  function tone(d, dur, f0, f1, g, type, att) { var t0 = AC.currentTime + (d || 0), o = AC.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    o.connect(env(t0, dur, g, att)); o.start(t0); o.stop(t0 + dur + .05); }
  var ELS = {
    water: function () { for (var i = 0; i < 3; i++) tone(i * .035, .07, 500 + i * 180, 1300 + i * 200, .12); noise(0, .22, 5000, 2500, .18, 'highpass'); },
    fire: function () { noise(0, .35, 1400, 500, .3, 'bandpass', .7); for (var i = 0; i < 4; i++) noise(.03 + i * .05, .025, 3000, 3000, .25, 'highpass'); },
    grass: function () { noise(0, .22, 3000, 6500, .22, 'bandpass', 1.5); noise(.05, .15, 2000, 4000, .14, 'bandpass', 2); },
    earth: function () { tone(0, .32, 75, 35, .5); noise(0, .25, 500, 150, .35, 'lowpass'); },
    electric: function () { tone(0, .2, 200, 90, .13, 'square'); tone(0, .14, 1400, 300, .09, 'sawtooth'); noise(0, .12, 4000, 4000, .14, 'highpass'); },
    ice: function () { tone(0, .45, 2300, 0, .1); tone(.01, .35, 3450, 0, .07); tone(.02, .25, 4100, 0, .05); noise(0, .1, 6000, 6000, .12, 'highpass'); },
    dragon: function () { tone(0, .35, 150, 70, .12, 'sawtooth'); noise(0, .3, 900, 300, .25, 'bandpass', .8); },
    dark: function () { tone(0, .42, 110, 55, .09, 'sawtooth'); tone(0, .42, 114, 57, .09, 'sawtooth'); noise(0, .3, 700, 200, .22, 'lowpass'); }
  };
  SFX.hit = function (el, re, crit) {
    if (!ok('hit', .025)) return;
    if (re === 'launch' || re === 'crush' || re === 'squeeze') { tone(0, .6, 95, 30, .8); tone(0, .5, 55, 28, .5, 'triangle'); noise(0, .6, 3000, 100, .55, 'lowpass'); }
    else if (re === 'heavy' || crit) { tone(0, .35, 130, 40, .65); noise(0, .3, 1800, 200, .4, 'lowpass'); }
    else { tone(0, .16, 170, 55, .45); noise(0, .1, 2600, 900, .3); }
    if (ELS[el]) ELS[el]();
  };
  SFX.cutin = function () { if (!ok('cut', .3)) return; noise(0, .45, 400, 9000, .22, 'highpass'); tone(.22, .9, 523, 0, .07, 'triangle', .02); tone(.22, .9, 659, 0, .06, 'triangle', .02); tone(.22, .9, 784, 0, .06, 'triangle', .02); tone(.22, .5, 80, 38, .6); };
  SFX.zap = function () { if (!ok('zap', .08)) return; tone(0, .18, 900, 120, .08, 'sawtooth'); noise(0, .15, 3500, 3500, .16, 'highpass'); };
  SFX.beam = function () { if (!ok('beam', .15)) return; tone(0, .5, 320, 200, .07, 'sawtooth', .03); noise(0, .5, 1200, 2400, .14, 'bandpass', 2); };
  SFX.pew = function () { if (!ok('pew', .06)) return; tone(0, .09, 950, 380, .05, 'triangle'); };
  SFX.whoosh = function () { if (!ok('wh', .1)) return; noise(0, .35, 300, 2500, .22, 'bandpass', 1.2); };
  SFX.guard = function () { if (!ok('guard', .06)) return; tone(0, .25, 1250, 0, .1, 'triangle'); tone(0, .2, 1900, 0, .06, 'square'); noise(0, .12, 3000, 1500, .2); };
  SFX.cast = function () { if (!ok('cast', .2)) return; tone(0, .16, 380, 950, .05, 'triangle'); noise(0, .2, 800, 3000, .1, 'bandpass', 1.5); };
  SFX.drum = function () { if (!ok('drum', .05)) return; tone(0, .5, 100, 52, .9); noise(0, .08, 400, 200, .3, 'lowpass'); };
  SFX.bell = function () { if (!ok('bell', .05)) return; [[880, .16], [2112, .08], [1320, .08], [3300, .04]].forEach(function (q) { tone(0, 1.3, q[0], 0, q[1], 'sine', .003); }); };
  SFX.land = function () { if (!ok('land', .05)) return; tone(0, .25, 110, 45, .5); noise(0, .2, 600, 150, .3, 'lowpass'); };
  SFX.ko = function () { if (!ok('ko', .5)) return; tone(0, .8, 640, 120, .16, 'triangle'); tone(.05, 1, 90, 28, .7); noise(0, .8, 2000, 80, .4, 'lowpass'); };
  SFX.heal = function () { if (!ok('heal', .5)) return; [660, 880, 1100, 1320].forEach(function (f, i) { tone(i * .07, .25, f, 0, .07, 'triangle'); }); };
  SFX.win = function () { if (!ok('win', .5)) return; [[523, 0], [659, .1], [784, .2], [1046, .32]].forEach(function (q, i) { tone(q[1], i === 3 ? .7 : .16, q[0], 0, .09, 'triangle', .01); tone(q[1], i === 3 ? .7 : .16, q[0] * 2, 0, .025, 'square', .01); }); };
  SFX.appear = function (el) { if (!ok('ap', .05)) return; noise(0, .3, 600, 4000, .18, 'bandpass', 1); if (ELS[el]) ELS[el](); };
  G.SFX = SFX;

  /* light auto-hooks on generic effects */
  var FX = G.FX;
  if (FX) {
    var b0 = FX.bolt, m0 = FX.beam, p0 = FX.proj;
    FX.bolt = function () { SFX.zap(); return b0.apply(FX, arguments); };
    FX.beam = function () { SFX.beam(); return m0.apply(FX, arguments); };
    FX.proj = function () { SFX.pew(); return p0.apply(FX, arguments); };
  }
})(window);
