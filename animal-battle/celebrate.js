/* Celebrations (v63): confetti / sparkle overlay, little synth sounds, 3D dice, flashy match result and card-pack opening.
   Loaded after story/story.js. Everything respects the "캐릭터 움직임과 이펙트" setting and prefers-reduced-motion:
   with motion off the screens still work, they just skip the show. */
(function (G) {
  'use strict';
  var D = document;
  function calm() { try { return (typeof state !== 'undefined' && state.settings && state.settings.motion === false) || G.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  var PALETTE = ['#ffd23f', '#ff6fa3', '#4fd1ff', '#7be37b', '#b58cff', '#ff9a3c', '#ffffff'];
  var EL_COL = { grass: '#7be37b', water: '#4fd1ff', fire: '#ff7a3c', ice: '#a8ecff', earth: '#e6b86a', electric: '#ffe14a', dragon: '#7ff0c8', dark: '#b58cff' };

  /* ---------- particle overlay ---------- */
  var cv, cx, parts = [], raf = 0, last = 0, dpr = 1;
  function ensure() {
    if (cv) return;
    cv = D.createElement('canvas'); cv.className = 'celeb-layer'; cv.setAttribute('aria-hidden', 'true'); D.body.appendChild(cv); cx = cv.getContext('2d');
    function fit() { dpr = Math.min(2, G.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
    fit(); G.addEventListener('resize', fit);
  }
  function loop(t) {
    var dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= Math.pow(p.drag, dt); p.vy *= Math.pow(p.drag, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      var a = Math.min(1, (p.life - p.t) / .35) * (p.fadeIn ? Math.min(1, p.t / p.fadeIn) : 1);
      cx.save(); cx.globalAlpha = a; cx.translate(p.x, p.y); cx.rotate(p.r);
      if (p.k === 'paper') { var fl = Math.cos(p.t * p.flip); cx.scale(1, fl); cx.fillStyle = p.c; cx.fillRect(-p.s, -p.s * .45, p.s * 2, p.s * .9); cx.fillStyle = 'rgba(0,0,0,.18)'; if (fl < 0) cx.fillRect(-p.s, -p.s * .45, p.s * 2, p.s * .9); }
      else if (p.k === 'ribbon') { cx.strokeStyle = p.c; cx.lineWidth = p.s * .55; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(-p.s * 1.6, 0); cx.bezierCurveTo(-p.s * .5, -p.s * 1.2 * Math.sin(p.t * 9), p.s * .5, p.s * 1.2 * Math.sin(p.t * 9), p.s * 1.6, 0); cx.stroke(); }
      else if (p.k === 'star') { cx.globalCompositeOperation = 'lighter'; var s = p.s * (1 + .3 * Math.sin(p.t * 18)); cx.fillStyle = p.c; cx.beginPath(); for (var j = 0; j < 8; j++) { var an = j / 8 * Math.PI * 2, rr = j % 2 ? s * .32 : s; cx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } cx.closePath(); cx.fill(); }
      else if (p.k === 'coin') { var w = Math.abs(Math.cos(p.t * p.flip)); cx.scale(Math.max(.15, w), 1); cx.fillStyle = '#ffd23f'; cx.strokeStyle = '#17142a'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(0, 0, p.s, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = '#fff3b0'; cx.beginPath(); cx.arc(-p.s * .3, -p.s * .3, p.s * .3, 0, 7); cx.fill(); }
      else if (p.k === 'puff') { cx.fillStyle = p.c; cx.beginPath(); cx.arc(0, 0, p.s * (1 + p.t / p.life), 0, 7); cx.fill(); }
      else if (p.k === 'drop') { cx.fillStyle = p.c; cx.beginPath(); cx.ellipse(0, 0, p.s * .35, p.s, 0, 0, 7); cx.fill(); }
      cx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; last = 0; cx.clearRect(0, 0, cv.width, cv.height); }
  }
  function add(p) {
    ensure(); parts.push(Object.assign({ t: 0, r: rnd(0, 6), vr: rnd(-8, 8), g: 600, drag: .5, flip: rnd(6, 14), life: rnd(1.6, 2.6) }, p));
    if (!raf) raf = requestAnimationFrame(loop);
  }
  var C = {};
  /* confetti from a point: dir in radians (−π/2 = up), spread in radians */
  C.confetti = function (x, y, o) {
    if (calm()) return; o = o || {}; var n = o.n || 70, cols = o.colors || PALETTE;
    for (var i = 0; i < n; i++) { var a = (o.dir == null ? -Math.PI / 2 : o.dir) + rnd(-1, 1) * (o.spread || .7), v = rnd(.5, 1) * (o.power || 900);
      add({ k: Math.random() < .22 ? 'ribbon' : 'paper', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(5, 10), c: pick(cols), g: 700, drag: .35, life: rnd(2, 3.2) }); }
  };
  C.cannons = function (cols) { var h = innerHeight; C.confetti(-10, h * .9, { dir: -1.05, spread: .38, n: 80, power: 1250, colors: cols }); C.confetti(innerWidth + 10, h * .9, { dir: -Math.PI + 1.05, spread: .38, n: 80, power: 1250, colors: cols }); };
  C.rain = function (dur, cols) { if (calm()) return; var end = performance.now() + (dur || 1500) * 1000 / 1000;
    (function drip() { for (var i = 0; i < 4; i++) add({ k: Math.random() < .3 ? 'ribbon' : 'paper', x: rnd(0, innerWidth), y: -20, vx: rnd(-60, 60), vy: rnd(60, 160), s: rnd(5, 9), c: pick(cols || PALETTE), g: 160, drag: .7, life: rnd(3, 4.5) }); if (performance.now() < end) setTimeout(drip, 70); })(); };
  C.sparkle = function (x, y, o) { if (calm()) return; o = o || {}; for (var i = 0; i < (o.n || 18); i++) { var a = rnd(0, 6.3), v = rnd(80, o.power || 420); add({ k: 'star', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(4, 9), c: pick(o.colors || ['#fff7c0', '#ffd23f', '#ffffff']), g: 120, drag: .12, life: rnd(.6, 1.1) }); } };
  C.coins = function (x, y, n) { if (calm()) return; for (var i = 0; i < (n || 14); i++) { var a = -Math.PI / 2 + rnd(-.9, .9), v = rnd(380, 720); add({ k: 'coin', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(7, 11), g: 1300, drag: .6, life: rnd(1.1, 1.6), flip: rnd(8, 14) }); } };
  C.puff = function (x, y, col) { if (calm()) return; for (var i = 0; i < 10; i++) { var a = rnd(Math.PI, Math.PI * 2), v = rnd(60, 200); add({ k: 'puff', x: x + rnd(-20, 20), y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .4, s: rnd(6, 12), c: col || 'rgba(255,255,255,.75)', g: -40, drag: .1, life: rnd(.4, .7) }); } };
  C.drizzle = function (dur) { if (calm()) return; var end = performance.now() + dur;
    (function d() { for (var i = 0; i < 2; i++) add({ k: 'drop', x: rnd(0, innerWidth), y: -10, vx: -30, vy: rnd(380, 520), s: rnd(5, 8), c: 'rgba(160,200,255,.55)', g: 300, drag: .9, life: 2.2, r: .06, vr: 0 }); if (performance.now() < end) setTimeout(d, 60); })(); };
  function centerOf(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  C.centerOf = centerOf;

  /* ---------- tiny synth (only after a tap; follows the game's sound switch) ---------- */
  var AC = null;
  function ac() { if (G.SFX && G.SFX.on === false) return null; try { AC = AC || new (G.AudioContext || G.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } }
  function tone(t0, dur, f0, f1, vol, type) { var a = ac(); if (!a) return; var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .15, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .05); }
  function noise(t0, dur, vol, freq) { var a = ac(); if (!a) return; var n = a.sampleRate * dur | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + t0; s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 1800; g.gain.value = vol || .2; s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); }
  var S = C.sound = {
    clack: function () { noise(0, .06, .35, 2400); tone(0, .08, 520, 300, .08, 'triangle'); },
    rattle: function (n) { for (var i = 0; i < (n || 6); i++) noise(i * .07 + rnd(0, .03), .04, .18, rnd(1800, 3200)); },
    ding: function (hi) { tone(0, .5, hi ? 1320 : 880, 0, .12, 'triangle'); tone(.06, .5, hi ? 1760 : 1175, 0, .08, 'sine'); },
    fanfare: function () { [[523, 0], [659, .12], [784, .24], [1046, .38]].forEach(function (q, i) { tone(q[1], i === 3 ? .8 : .2, q[0], 0, .14, 'square'); tone(q[1], i === 3 ? .8 : .2, q[0] * 2, 0, .05, 'triangle'); }); noise(.38, .5, .12, 5000); },
    sad: function () { [[392, 0], [349, .22], [330, .44], [262, .66]].forEach(function (q) { tone(q[1], .35, q[0], 0, .1, 'triangle'); }); },
    rip: function () { noise(0, .35, .3, 3500); tone(0, .3, 200, 900, .06, 'sawtooth'); },
    boom: function () { tone(0, .5, 140, 40, .3, 'sine'); noise(0, .5, .3, 900); },
    flip: function (lv) { noise(0, .05, .2, 3000); tone(.02, lv === 2 ? .9 : .35, lv === 2 ? 1046 : lv === 1 ? 880 : 660, 0, lv === 2 ? .16 : .1, 'triangle'); if (lv === 2) [1318, 1568, 2093].forEach(function (f, i) { tone(.12 + i * .08, .5, f, 0, .08, 'sine'); }); },
    pop: function () { tone(0, .12, 600, 1200, .1, 'sine'); }
  };

  /* ---------- 3D dice ---------- */
  var TILT = 'rotateX(-16deg) rotateY(20deg) ';
  var PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  var FACE_ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  C.dieMarkup = function (id, enemy, label) {
    var faces = [['f1', 1], ['f6', 6], ['f3', 3], ['f4', 4], ['f2', 2], ['f5', 5]].map(function (f) {
      var dots = ''; for (var i = 1; i <= 9; i++) dots += '<i' + (PIPS[f[1]].indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
      return '<div class="die-face ' + f[0] + '">' + dots + '</div>'; }).join('');
    return '<div class="die-slot' + (enemy ? ' enemy' : '') + '"><div class="die-stage"><div class="die-shadow"></div><div class="die3d" id="' + id + '" aria-label="' + label + '"><div class="die-cube">' + faces + '</div></div></div><b class="die-name">' + (enemy ? '상대' : '나') + '</b></div>';
  };
  /* tumble a die onto value v; resolves when it has landed */
  C.rollDie = function (el, v, delay, dur) {
    var cube = el.querySelector('.die-cube'), stage = el.parentNode, sh = stage.querySelector('.die-shadow');
    var fr = FACE_ROT[v], sx = (3 + ((Math.random() * 2) | 0)) * 360, sy = (2 + ((Math.random() * 2) | 0)) * 360 * (Math.random() < .5 ? -1 : 1);
    if (calm()) { cube.style.transform = TILT + 'rotateX(' + fr[0] + 'deg) rotateY(' + fr[1] + 'deg)'; return new Promise(function (r) { setTimeout(r, 250); }); }
    return new Promise(function (res) {
      setTimeout(function () {
        var t0 = performance.now(), bounced = 0;
        (function f(t) {
          var u = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - u, 3), back = u < 1 ? 1 + Math.sin(u * Math.PI) * .0 : 1;
          var hop = Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u) * 72, land = u > .92 ? Math.sin((u - .92) / .08 * Math.PI) : 0;
          cube.style.transform = TILT + 'rotateX(' + (fr[0] + sx * (1 - e)) + 'deg) rotateY(' + (fr[1] + sy * (1 - e)) + 'deg)';
          el.style.transform = 'translateY(' + (-hop) + 'px) scale(' + (1 + .08 * land) + ',' + (1 - .08 * land) + ')';
          if (sh) { var k = 1 - hop / 160; sh.style.transform = 'scale(' + (.55 + .45 * k) + ')'; sh.style.opacity = .25 + .3 * k; }
          var b = Math.floor(u * 2.5 + .5); if (b > bounced && u < .95) { bounced = b; S.clack(); var c = centerOf(stage); C.puff(c[0], c[1] + 46, 'rgba(255,244,214,.38)'); }
          if (u < 1) requestAnimationFrame(f); else { el.style.transform = ''; S.clack(); var c2 = centerOf(stage); C.puff(c2[0], c2[1] + 40); res(); }
        })(t0);
      }, delay || 0);
    });
  };

  /* ---------- match result ---------- */
  function letters(word, cls) { return '<div class="result-title ' + cls + '">' + word.split('').map(function (ch, i) { return '<span style="--i:' + i + '">' + ch + '</span>'; }).join('') + '</div>'; }
  C.resultMarkup = function (win, b) {
    b = b || {}; var team = (typeof state !== 'undefined' && state.team) || [];
    var portraits = team.map(function (id, i) { var x = roster.find(function (r) { return r.id === id; }); return x ? '<div class="result-mate" style="--i:' + i + '">' + portrait(x) + '</div>' : ''; }).join('');
    var shard = b.shardReward || 0, rnd = Math.ceil(shard / 2), sel = Math.floor(shard / 2);
    var chips = '<div class="reward-row">' +
      '<div class="reward-chip pack" style="--i:0"><span class="rc-ico">🎁</span><b>카드팩</b><strong data-count="' + (b.packGain || 1) + '">+0</strong></div>' +
      '<div class="reward-chip shard" style="--i:1"><span class="rc-ico">✦</span><b>동료 조각</b><strong data-count="' + shard + '">+0</strong><small>무작위 ' + rnd + ' · 선택 ' + sel + '</small></div>' +
      (b.xpGain ? '<div class="reward-chip xp" style="--i:2"><span class="rc-ico">★</span><b>경험치</b><strong data-count="' + b.xpGain + '">+0</strong></div>' : '') + '</div>';
    return '<div class="result-stage ' + (win ? 'win' : 'lose') + '"><div class="result-rays"></div>' + letters(win ? 'VICTORY' : 'DEFEAT', win ? 'win' : 'lose') +
      '<p class="result-sub">' + (win ? '상대 팀 3명을 모두 쓰러뜨렸어요!' : '아쉽지만 보상은 챙겨 가요. 다시 도전!') + '</p><div class="result-team">' + portraits + '</div>' + chips + '</div>';
  };
  C.playResult = function (win) {
    var m = D.querySelector('#modal .modal'); if (!m) return; m.classList.add('result-modal', win ? 'is-win' : 'is-lose');
    var chips = m.querySelectorAll('.reward-chip strong[data-count]');
    chips.forEach(function (el, i) { var n = +el.dataset.count; if (calm()) { el.textContent = '+' + n; return; }
      setTimeout(function () { var t0 = performance.now(); (function f(t) { var u = Math.min(1, (t - t0) / 600); el.textContent = '+' + Math.round(n * (1 - Math.pow(1 - u, 3))); if (u < 1) requestAnimationFrame(f); else { S.pop(); var c = centerOf(el); C.sparkle(c[0], c[1], { n: 10, power: 240 }); } })(t0); }, 900 + i * 260); });
    if (win) { S.fanfare(); setTimeout(function () { C.cannons(); }, 250); setTimeout(function () { C.rain(1.6); }, 700); var t = m.querySelector('.result-title'); if (t) setTimeout(function () { var c = centerOf(t); C.sparkle(c[0], c[1], { n: 30, power: 520 }); }, 650); }
    else { S.sad(); C.drizzle(1400); }
  };

  /* ---------- card pack opening ---------- */
  function rarityLv(x) { return x.rarity === '전설' || x.rarity === '신화' ? 2 : x.rarity === '희귀' ? 1 : 0; }
  C.packOpen = function (pack, done) {
    var items = (pack.random || []).map(function (it) { return { it: it, x: roster.find(function (r) { return r.id === it.id; }) }; }).filter(function (q) { return q.x; });
    var cards = items.map(function (q, i) { var lv = rarityLv(q.x), it = q.it;
      return '<div class="pk-card lv' + lv + '" style="--i:' + i + ';--n:' + items.length + '"><div class="pk-inner"><div class="pk-back"><span>✦</span></div><div class="pk-front">' +
        (lv === 2 ? '<div class="pk-rays"></div>' : '') + '<div class="pk-art">' + portrait(q.x) + '</div><strong>' + q.x.name + '</strong><small>' + q.x.rarity + ' · ' +
        (it.acquired ? '새 동료!' : it.upgraded ? '능력 강화!' : '조각 ' + it.count + '/' + q.x.need) + '</small>' + (it.acquired ? '<em class="pk-new">NEW!</em>' : lv === 2 ? '<em class="pk-new gold">LEGEND</em>' : '') + '</div></div></div>'; }).join('');
    show('<div class="pk-scene"><div class="pk-rays-bg"></div><div class="pk-pack" id="pkPack" role="button" tabindex="0" aria-label="카드팩 열기"><div class="pk-foil"></div><div class="pk-logo"><small>TAG BATTLE ARENA</small><b>SHARD<br>PACK</b><span>✦ ' + (pack.total || items.length) + '장 ✦</span></div><div class="pk-tear"></div></div>' +
      '<div class="pk-cards">' + cards + '</div><p class="pk-hint" id="pkHint">팩을 눌러서 열어요!</p><div class="center pk-actions"><button class="subbtn" id="pkSkip">바로 보기</button><button class="primary hidden" id="pkNext">조각 고르러 가기 ▶</button></div></div>', function () {
      var m = D.querySelector('#modal .modal'); m.classList.add('pk-modal');
      var packEl = D.getElementById('pkPack'), scene = m.querySelector('.pk-scene'), opened = false, fin = false;
      function finish() { if (fin) return; fin = true; done(); }
      function revealAll(fast) {
        scene.classList.add('opened'); D.getElementById('pkHint').textContent = items.length ? '무작위 조각 ' + items.length + '장을 받았어요!' : '';
        var els = scene.querySelectorAll('.pk-card');
        els.forEach(function (el, i) { var lv = rarityLv(items[i].x);
          setTimeout(function () { el.classList.add('flip'); S.flip(lv); var c = centerOf(el);
            if (lv === 2) { C.confetti(c[0], c[1], { n: 60, power: 700, spread: 1.4, colors: ['#ffd23f', '#fff3b0', '#ffffff', '#ff9a3c'] }); C.sparkle(c[0], c[1], { n: 26, power: 520 }); }
            else if (lv === 1) C.sparkle(c[0], c[1], { n: 18, colors: ['#bfe8ff', '#4fd1ff', '#ffffff'] }); else C.sparkle(c[0], c[1], { n: 8, power: 260 });
            if (items[i].it.acquired) setTimeout(function () { C.confetti(c[0], c[1] - 40, { n: 50, power: 650, spread: 1.2 }); S.fanfare(); }, 180); }, fast ? i * 60 : 650 + i * 420); });
        setTimeout(function () { var b = D.getElementById('pkNext'); if (b) { b.classList.remove('hidden'); b.classList.add('pulse'); } var sk = D.getElementById('pkSkip'); if (sk) sk.classList.add('hidden'); }, fast ? 300 : 700 + items.length * 420);
      }
      function open() {
        if (opened) return; opened = true; packEl.classList.add('shake'); S.rattle(8);
        if (calm()) { packEl.classList.add('burst'); revealAll(true); return; }
        setTimeout(function () { packEl.classList.add('tearing'); S.rip(); }, 520);
        setTimeout(function () { packEl.classList.add('burst'); scene.classList.add('flash'); S.boom(); var c = centerOf(packEl); C.confetti(c[0], c[1], { n: 90, power: 1000, spread: Math.PI }); C.coins(c[0], c[1], 16); C.sparkle(c[0], c[1], { n: 34, power: 640 }); revealAll(false); }, 950);
      }
      packEl.onclick = open; packEl.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
      D.getElementById('pkSkip').onclick = function () { if (!opened) { opened = true; packEl.classList.add('burst'); revealAll(true); } else finish(); };
      D.getElementById('pkNext').onclick = finish;
      if (!items.length) { D.getElementById('pkHint').textContent = '팩을 눌러서 열어요!'; }
    });
  };

  /* hook the story card-pack flow: show the opening once per pack, then celebrate each chosen shard */
  function hookPacks() {
    if (typeof packScreen !== 'function' || packScreen._celeb) return;
    var orig = packScreen, lastN = -1;
    packScreen = function () {
      var pack = state.pendingPack;
      if (pack && !pack._opened && (!pack.reveals || !pack.reveals.length)) { pack._opened = true; try { save(); } catch (e) {} C.packOpen(pack, function () { packScreen(); }); return; }
      orig.apply(this, arguments);
      if (!pack) { lastN = -1; return; }
      var n = (pack.reveals || []).length;
      if (lastN >= 0 && n > lastN) {   // a shard was just chosen
        var it = pack.reveals[n - 1], x = roster.find(function (r) { return r.id === it.id; }), m = D.querySelector('#modal .modal');
        if (m && x) {
          var tip = D.createElement('div'); tip.className = 'shard-toast' + (it.acquired ? ' new' : ''); tip.innerHTML = '<span class="st-art">' + portrait(x) + '</span><b>' + (it.acquired ? '새 동료 획득!' : it.upgraded ? '능력 강화!' : '+1 조각') + '</b><small>' + x.name + (it.acquired || it.upgraded ? '' : ' · ' + it.count + '/' + x.need) + '</small>';
          m.appendChild(tip); setTimeout(function () { tip.remove(); }, 1900);
          var c = centerOf(tip); S.ding(it.acquired); C.sparkle(c[0], c[1], { n: it.acquired ? 30 : 14 });
          if (it.acquired) { C.cannons(); S.fanfare(); }
        }
      }
      lastN = n;
    };
    packScreen._celeb = true;
  }
  hookPacks();
  G.CELEB = C;
})(window);
