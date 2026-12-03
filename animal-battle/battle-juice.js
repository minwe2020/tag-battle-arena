/* battle-juice.js — 전투 연출 보강 (v64)
 * 대전 시작 VS 인트로 · 내 턴/상대 턴 배너 · 타격 순간 화면 흔들림 · 큰 피해 숫자/상성/연타 표시
 * · HP 잔상 바 · K.O. 도장 · 다음 동료 출전 배너
 * 게임 로직은 건드리지 않고 전역 함수(startAIMatch, openingEnemyTurn, renderBattle, battleEffect)를 감쌉니다.
 * story.js / celebrate.js 다음에 불러오세요.
 */
(function (G) {
  'use strict';
  if (typeof renderBattle !== 'function' || typeof battleEffect !== 'function') return;

  function calm() { try { return (state.settings && state.settings.motion === false) || G.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function snd(name, a) { try { if (G.CELEB && CELEB.sound && CELEB.sound[name]) CELEB.sound[name](a); } catch (e) { } }
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function stageRect() { var s = document.querySelector('.battle-stage'); return s ? s.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }; }
  function layer() { var l = document.getElementById('bjLayer'); if (!l) { l = el('div', 'bj-layer'); l.id = 'bjLayer'; document.body.appendChild(l); } var r = stageRect(); l.style.left = r.left + 'px'; l.style.top = r.top + 'px'; l.style.width = r.width + 'px'; l.style.height = r.height + 'px'; return l; }
  function later(fn, ms) { return setTimeout(fn, ms); }
  var ELC = { fire: '#ff6b3d', water: '#3fb8ff', grass: '#5fd35a', ground: '#d99a4e', earth: '#d99a4e', electric: '#ffd21f', ice: '#7fe6ff', dragon: '#b77bff', dark: '#a463d6' };
  function nameOf(x) { return x && x.name || ''; }
  function josa(w, a, b) { var c = (w || '').charCodeAt((w || '').length - 1); if (!(c >= 0xac00 && c <= 0xd7a3)) return w + a; return w + (((c - 0xac00) % 28) ? a : b); }

  /* ───────── 대전 시작 VS 인트로 ───────── */
  var intro = null; // {promise, resolve}
  function curBattle() { try { return battle; } catch (e) { return null; } }
  function buildIntro(b) {
    var it = intro;
    var old = document.getElementById('arenaNotice'); if (old) old.remove();
    var boss = b.story && b.story.boss;
    var team = function (arr) { return arr.map(function (x, i) { return '<div class="bj-mate" style="--i:' + i + ';--c:' + (ELC[x.element] || '#ffd23f') + '">' + portrait(x, true) + '<b>' + x.name + '</b></div>'; }).join(''); };
    var o = el('div', 'bj-intro' + (boss ? ' boss' : ''),
      '<div class="bj-half me"><div class="bj-tag">MY TEAM</div><div class="bj-team">' + team(b.p) + '</div></div>' +
      '<div class="bj-half foe"><div class="bj-tag">' + (b.rank ? (b.rank.opp.name + ' · ' + (G.RANK ? RANK.tierOf(b.rank.opp.rp).name : '') + ' ' + b.rank.opp.rp).replace(/[<>&]/g, '') : boss ? 'BOSS' : 'RIVAL') + '</div><div class="bj-team">' + team(b.e) + '</div></div>' +
      '<div class="bj-split"></div><div class="bj-vs"><span>V</span><span>S</span></div><div class="bj-wave"></div>' +
      '<div class="bj-arena"><small>' + (b.rank ? 'RANKED MATCH' : boss ? 'BOSS BATTLE' : 'ARENA') + '</small><strong>' + (b.scene && b.scene.name || '') + '</strong>' + (b.scene && elements[b.scene.element] ? '<span class="element ' + b.scene.element + '">' + elements[b.scene.element].name + ' 속성 경기장</span>' : '') + (function () { try { return '<em>' + elements[b.scene.element].name + ' 속성 동료 ' + arenaBonus(b.scene) + '</em>'; } catch (e) { return ''; } })() + '</div>' +
      '<div class="bj-fight">FIGHT!</div><div class="bj-skip">탭해서 건너뛰기</div>');
    document.body.appendChild(o);
    var t = [], finished = false;
    function end() {
      if (finished) return; finished = true; t.forEach(clearTimeout);
      o.classList.add('out'); later(function () { o.remove(); }, 380);
      if (intro === it) intro = null; it.resolve();
    }
    o.addEventListener('click', end);
    t.push(later(function () { snd('boom'); o.classList.add('slam'); }, 520));
    t.push(later(function () { o.classList.add('fight'); snd('fanfare'); }, 1350));
    t.push(later(end, 2250));
  }

  var _start = G.startAIMatch;
  if (typeof _start === 'function') {
    G.startAIMatch = function () {
      var before = curBattle(), res;
      intro = { promise: new Promise(function (r) { res = r; }) }; intro.resolve = res;
      var it = intro, r;
      try { r = _start.apply(this, arguments); }
      finally {
        var b = curBattle();
        if (b && b !== before && !b.training && screen === 'battle' && !calm()) {
          buildIntro(b);
          if (b.deadline) b.deadline += 2300; // 인트로 동안 제한시간이 흐르지 않게
        } else { if (intro === it) intro = null; it.resolve(); }
      }
      return r;
    };
  }
  // 상대 선공이면 인트로가 끝난 뒤에 상대 턴을 시작합니다.
  var _opening = G.openingEnemyTurn;
  if (typeof _opening === 'function') {
    G.openingEnemyTurn = function (b) {
      var self = this, args = arguments;
      if (intro && intro.promise) return intro.promise.then(function () { if (curBattle() === b) return _opening.apply(self, args); });
      return _opening.apply(this, args);
    };
  }

  /* ───────── 턴 배너 ───────── */
  function banner(kind, title, sub) {
    if (calm()) return;
    var L = layer(); var old = L.querySelector('.bj-banner'); if (old) old.remove();
    var n = el('div', 'bj-banner ' + kind, '<div class="bj-ribbon"><strong>' + title + '</strong>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>');
    L.appendChild(n); later(function () { n.remove(); }, 1500);
  }

  /* ───────── 출전 배너 ───────── */
  function entryCard(side, x, why) {
    if (calm() || !x) return;
    var L = layer();
    var n = el('div', 'bj-entry ' + side, '<div class="bj-entry-art" style="--c:' + (ELC[x.element] || '#ffd23f') + '">' + portrait(x, true) + '</div><div><small>' + why + '</small><strong>' + x.name + '</strong></div>');
    L.appendChild(n); later(function () { n.remove(); }, 2100);
    snd('pop');
  }

  /* ───────── HP 잔상 바 ───────── */
  var hpMemo = {}; // key → pct
  function hpKey(side, x) { return side + ':' + (x && x.id); }
  function setHud(side, x, animate) {
    var hud = document.querySelector('.status-hud.' + side); if (!hud || !x) return;
    var bar = hud.querySelector('.hud-health'), fill = bar && bar.querySelector('i'); if (!fill) return;
    var pct = Math.max(0, 100 * x.current / x.hp), k = hpKey(side, x), prev = hpMemo[k];
    hpMemo[k] = pct;
    var txt = hud.querySelector('.hud-hp'); if (txt) txt.textContent = '체력 ' + x.current + ' / ' + x.hp;
    bar.classList.toggle('bj-low', pct > 0 && pct <= 30);
    if (!animate || prev == null || pct >= prev - 0.01) { fill.style.width = pct + '%'; return; }
    var ghost = bar.querySelector('.bj-ghost'); if (!ghost) { ghost = el('b', 'bj-ghost'); bar.insertBefore(ghost, fill); }
    ghost.style.transition = 'none'; ghost.style.width = prev + '%';
    fill.style.transition = 'none'; fill.style.width = prev + '%';
    void ghost.offsetWidth;
    fill.style.transition = 'width .18s ease-out'; fill.style.width = pct + '%';
    ghost.style.transition = 'width .7s cubic-bezier(.5,0,.3,1) .45s'; ghost.style.width = pct + '%';
    hud.classList.remove('bj-hurt'); void hud.offsetWidth; hud.classList.add('bj-hurt');
  }

  /* ───────── 타격 순간 (원래 코드가 피해 숫자를 붙이는 순간을 감지) ───────── */
  var pending = null;
  var mo = new MutationObserver(function (list) {
    if (!pending) return;
    for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
      var n = list[i].addedNodes[j];
      if (n.nodeType === 1 && n.classList.contains('battle-damage-float') && !n._bj) { n._bj = true; onImpact(n, pending); pending = null; return; }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });

  function onImpact(float, ctx) {
    var r = ctx.result, b = ctx.b, vic = ctx.victim, foeSide = ctx.side === 'player' ? 'enemy' : 'player';
    var big = r.actual > 0 && vic && r.actual >= vic.hp * 0.3;
    float.classList.add('bj-dmg'); if (big) float.classList.add('bj-big'); if (ctx.side === 'enemy') float.classList.add('bj-ouch');
    float.style.setProperty('--bj-c', ELC[ctx.attacker && ctx.attacker.element] || '#ff8a3d');
    var extra = '';
    if (r.actual > 0 && ctx.points >= 2) extra += '<em class="bj-combo">' + ctx.points + ' HIT</em>';
    if (r.actual > 0 && ctx.factor > 1) extra += '<em class="bj-eff good">효과가 굉장해!</em>';
    else if (r.actual > 0 && ctx.factor < 1) extra += '<em class="bj-eff bad">효과가 별로…</em>';
    if (extra) float.insertAdjacentHTML('beforeend', '<span class="bj-tags">' + extra + '</span>');
    // HP 바를 타격 순간에 줄입니다.
    setHud(foeSide, vic, true);
    if (calm()) return;
    var st = document.querySelector('.battle-stage');
    if (st && r.actual > 0) { var cls = ctx.ko || big ? 'bj-shake-hard' : 'bj-shake'; st.classList.remove('bj-shake', 'bj-shake-hard'); void st.offsetWidth; st.classList.add(cls); later(function () { st.classList.remove(cls); }, 600); }
    if (ctx.ko) later(function () { koStamp(ctx); }, 160);
  }

  function koStamp(ctx) {
    if (battle !== ctx.b) return;
    var mine = ctx.side === 'player'; // 내가 쓰러뜨림
    var final = mine ? ctx.b.e.every(function (x) { return x.current <= 0; }) : ctx.b.p.every(function (x) { return x.current <= 0; });
    var L = layer();
    var n = el('div', 'bj-ko ' + (mine ? 'win' : 'lose') + (final ? ' final' : ''),
      '<div class="bj-flash"></div><div class="bj-ko-word">' + (final && mine ? '<small>FINAL</small>' : '') + '<span>K</span><span>.</span><span>O</span><span>!</span></div><div class="bj-ko-sub">' + josa(nameOf(ctx.victim), '이', '가') + ' 쓰러졌어요!</div>');
    L.appendChild(n); later(function () { n.remove(); }, final ? 2000 : 1500);
    snd('boom');
    try {
      var fig = document.querySelector('.battle-field .fighter.' + (mine ? 'enemy' : 'player') + ' .figure');
      if (fig && G.CELEB) { var c = CELEB.centerOf(fig); if (mine) { CELEB.sparkle(c[0], c[1], { n: 26, power: 520 }); if (final) CELEB.confetti(c[0], c[1], { n: 90, power: 900 }); } else CELEB.puff(c[0], c[1] + 40, 'rgba(120,110,150,.7)'); }
    } catch (e) { }
  }

  var _effect = G.battleEffect;
  G.battleEffect = function (side, result) {
    try {
      var b = battle, att = side === 'player' ? b.p[b.pi] : b.e[b.ei], vic = side === 'player' ? b.e[b.ei] : b.p[b.pi];
      pending = { b: b, side: side, result: result || {}, attacker: att, victim: vic, ko: !!vic && vic.current <= 0, factor: (att && vic) ? affinity(att, vic) : 1, points: (b.lastHit && b.lastHit.points) || 1 };
    } catch (e) { pending = null; }
    var p = _effect.apply(this, arguments);
    return Promise.resolve(p).then(function (v) { pending = null; return v; });
  };

  /* ───────── renderBattle 후처리: 턴 배너 · 출전 배너 · HP 기억 ───────── */
  var memo = new WeakMap();
  var _render = G.renderBattle;
  G.renderBattle = function () {
    var r = _render.apply(this, arguments);
    try { post(); } catch (e) { }
    return r;
  };
  function post() {
    var b = battle; if (!b || screen !== 'battle') return;
    var p = b.p[b.pi], e = b.e[b.ei];
    var m = memo.get(b);
    if (!m) { m = { p: p && p.id, e: e && e.id, seen: {} }; memo.set(b, m); hpMemo = {}; }
    // HP 바 상태 맞추기(타격 순간에 이미 줄였으면 그대로)
    setHud('player', p, true); setHud('enemy', e, true);
    // 출전 배너
    if (e && m.e !== e.id) { var why = b.e.some(function (x) { return x.id === m.e && x.current <= 0; }) ? '상대 다음 동료 출전!' : '상대 교체!'; m.e = e.id; later(function () { entryCard('enemy', e, why); }, 150); }
    if (p && m.p !== p.id) { var why2 = b.p.some(function (x) { return x.id === m.p && x.current <= 0; }) ? '다음 동료 출전!' : '교체!'; m.p = p.id; entryCard('player', p, why2); }
    if (b.over) return;
    // 턴 배너
    if (!b.busy) {
      var k = 'p' + b.turn + ':' + b.enemyTurn;
      if (!m.seen[k]) { m.seen[k] = 1; var show = function () { if (battle === b && !b.busy && !b.over) { banner('mine', '내 턴!', '행동 포인트 ' + b.ap + 'P' + (b.ap >= 4 ? ' · 풀파워!' : '')); snd('ding'); } }; if (intro && intro.promise) intro.promise.then(function () { later(show, 420); }); else later(show, 60); }
    } else if (!b.enemyRecap) {
      var k2 = 'e' + b.turn + ':' + b.enemyTurn;
      if (!m.seen[k2]) { m.seen[k2] = 1; var show2 = function () { if (battle === b && b.busy && !b.over) banner('foe', '상대 턴', josa(nameOf(b.e[b.ei]), '이', '가') + ' 작전을 짜는 중…'); }; if (intro && intro.promise) intro.promise.then(function () { later(show2, 420); }); else later(show2, 250); }
    }
    // 제한시간 5초 이하일 때 경기장 테두리 경고
    var st = document.querySelector('.battle-stage'); if (st) st.classList.toggle('bj-hurry', !b.busy && !!b.deadline && clockValue() <= 5 && clockValue() > 0);
  }
  // 제한시간 경고는 렌더 없이도 갱신
  setInterval(function () {
    try { var b = battle, st = document.querySelector('.battle-stage'); if (!b || !st || screen !== 'battle') return; st.classList.toggle('bj-hurry', !b.busy && !b.over && !!b.deadline && clockValue() <= 5 && clockValue() > 0); } catch (e) { }
  }, 300);

  G.BJ = { banner: banner, entry: entryCard, forget: function (b) { memo.delete(b); } };
})(window);
