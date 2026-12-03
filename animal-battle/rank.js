/* rank.js — 랭크 대전 (v66)
 * 랭크 점수(RP) 1000점 시작 · 7티어 · Elo 방식 점수 계산 · 배치 경기 · 연승 보너스 · 초보 보호 · 승급 보호
 * 매칭: 내 점수 ±70 범위의 AI 라이벌을 찾아 대전합니다(서버 없이 이 기기에서 동작).
 * story.js / celebrate.js 다음, battle-juice.js 앞에 불러옵니다.
 */
(function (G) {
  'use strict';
  if (typeof startAIMatch !== 'function' || typeof show !== 'function') return;

  /* ───────── 티어 ───────── */
  var TIERS = [
    { id: 'bronze', name: '브론즈', min: 0, mark: 'B' },
    { id: 'silver', name: '실버', min: 1100, mark: 'S' },
    { id: 'gold', name: '골드', min: 1200, mark: 'G' },
    { id: 'platinum', name: '플래티넘', min: 1350, mark: 'P' },
    { id: 'diamond', name: '다이아몬드', min: 1500, mark: 'D' },
    { id: 'master', name: '마스터', min: 1650, mark: 'M' },
    { id: 'legend', name: '레전드', min: 1800, mark: 'L' }
  ];
  var START = 1000, PLACEMENT = 5;
  function tierIndex(rp) { var i = 0; for (var k = 0; k < TIERS.length; k++) if (rp >= TIERS[k].min) i = k; return i; }
  function tierOf(rp) { return TIERS[tierIndex(rp)]; }
  function nextTier(rp) { return TIERS[tierIndex(rp) + 1] || null; }
  // 현재 티어 안에서의 진행률(브론즈는 900부터 계산)
  function progress(rp) {
    var i = tierIndex(rp), lo = i === 0 ? 900 : TIERS[i].min, nx = TIERS[i + 1];
    if (!nx) return 1;
    return Math.max(0, Math.min(1, (rp - lo) / (nx.min - lo)));
  }

  /* ───────── 점수 계산 ───────── */
  // r: 내 점수, opp: 상대 점수, win: 승리 여부, R: 내 랭크 기록(연승/배치/보호 상태)
  function calc(r, opp, win, R) {
    var placed = R.placed || 0, K = placed < PLACEMENT ? 40 : 28;
    var E = 1 / (1 + Math.pow(10, (opp - r) / 400));
    var base = Math.round(K * ((win ? 1 : 0) - E));
    if (win) base = Math.max(base, 8); else base = Math.min(base, -6);
    var streak = win ? ((R.streak || 0) > 0 ? R.streak + 1 : 1) : ((R.streak || 0) < 0 ? R.streak - 1 : -1);
    var bonus = win && streak >= 3 ? Math.min(8, 2 * (streak - 2)) : 0;
    var halved = false;
    if (!win && r < START) { base = Math.round(base / 2); halved = true; }
    var after = Math.max(0, r + base + bonus), shieldUsed = false;
    var ti = tierIndex(r), ta = tierIndex(after);
    if (!win && ta < ti && R.shield) { after = TIERS[ti].min; shieldUsed = true; ta = ti; }
    return {
      before: r, after: after, delta: after - r, base: base, bonus: bonus, streak: streak, placement: placed < PLACEMENT,
      halved: halved, shieldUsed: shieldUsed, promoted: ta > ti, demoted: ta < ti, expected: E, K: K
    };
  }

  /* ───────── 저장 데이터 ───────── */
  function R() {
    if (!state.rank || typeof state.rank !== 'object') state.rank = {};
    var r = state.rank;
    if (!Number.isFinite(r.rp)) r.rp = START;
    if (!Number.isFinite(r.best)) r.best = r.rp;
    r.wins = r.wins | 0; r.losses = r.losses | 0; r.streak = r.streak | 0; r.placed = r.placed | 0;
    if (!Array.isArray(r.history)) r.history = [];
    if (typeof r.nick !== 'string' || !r.nick.trim()) r.nick = '나';
    if (!r.season) r.season = 1;
    return r;
  }
  function apply(win, opp, forfeit) {
    var r = R(), res = calc(r.rp, opp.rp, win, r);
    r.rp = res.after; r.best = Math.max(r.best, r.rp); r.streak = res.streak; r.placed++;
    if (win) r.wins++; else r.losses++;
    if (res.promoted) r.shield = true; else if (res.shieldUsed || res.demoted) r.shield = false;
    r.history.unshift({ t: Date.now(), win: win, forfeit: !!forfeit, delta: res.delta, after: res.after, opp: { name: opp.name, rp: opp.rp, team: opp.team } });
    r.history = r.history.slice(0, 20);
    r.pending = null;
    save();
    return res;
  }

  /* ───────── 상대 만들기 ───────── */
  var ADJ = ['번개', '용감한', '졸린', '반짝', '꼬마', '거센', '푸른', '붉은', '조용한', '날쌘', '든든한', '얼음', '불꽃', '별빛', '새벽', '구름', '달빛', '숲속', '바다', '모래'];
  var NOUN = ['꼬리', '발톱', '날개', '수호자', '탐험가', '트레이너', '사냥꾼', '마법사', '기사', '여행자', '대장', '도전자', '고수', '챔피언'];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  var RARW = { // 티어별 희귀도 가중치 [일반, 희귀, 전설, 신화]
    bronze: [8, 2, 0, 0], silver: [6, 3, 1, 0], gold: [4, 4, 2, 0], platinum: [2, 4, 3, 1],
    diamond: [1, 3, 4, 2], master: [0, 2, 5, 3], legend: [0, 1, 5, 4]
  };
  var RARN = ['일반', '희귀', '전설', '신화'];
  function makeOpponent() {
    var r = R(), rp = Math.max(600, r.rp + rint(-70, 70)), t = tierOf(rp), w = RARW[t.id], used = {}, team = [];
    var mine = state.team || [];
    for (var n = 0; n < 3; n++) {
      var tries = 0, x = null;
      while (!x && tries++ < 40) {
        var sum = w[0] + w[1] + w[2] + w[3], roll = Math.random() * sum, ri = 0;
        while (roll > w[ri]) { roll -= w[ri]; ri++; }
        var pool = roster.filter(function (c) { return c.rarity === RARN[ri] && !used[c.id] && mine.indexOf(c.id) < 0; });
        if (pool.length) x = pick(pool);
      }
      if (!x) x = pick(roster.filter(function (c) { return !used[c.id]; }));
      used[x.id] = 1; team.push(x.id);
    }
    return {
      name: pick(ADJ) + pick(NOUN), tag: rint(1000, 9999), rp: rp, team: team,
      n: Math.max(1, Math.min(160, Math.round((rp - 950) / 6))),
      difficulty: rp < 1000 ? 'easy' : rp < 1200 ? 'normal' : rp < 1500 ? 'hard' : 'expert'
    };
  }

  /* ───────── 화면 조각 ───────── */
  function emblem(rp, size) {
    var t = tierOf(rp);
    return '<span class="rk-emblem ' + t.id + (size ? ' ' + size : '') + '" aria-label="' + t.name + '"><span class="rk-gem">' + t.mark + '</span></span>';
  }
  function tierLine(rp) { return '<b class="rk-tname ' + tierOf(rp).id + '">' + tierOf(rp).name + '</b>'; }
  function toNext(rp) { var nx = nextTier(rp); return nx ? nx.name + '까지 ' + (nx.min - rp) + '점' : '최고 티어!'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function teamIcons(ids, hidden) {
    return '<div class="rk-team">' + ids.map(function (id) { var x = roster.find(function (c) { return c.id === id; }); return '<span class="rk-mini' + (hidden ? ' hidden' : '') + '">' + (x ? portrait(x, true) : '') + '</span>'; }).join('') + '</div>';
  }

  /* ───────── 랭크 메인 화면 ───────── */
  function screenRank() {
    var r = R(), games = r.wins + r.losses, rate = games ? Math.round(r.wins * 100 / games) : 0;
    var hist = r.history.slice(0, 6).map(function (h) {
      return '<li class="' + (h.win ? 'w' : 'l') + '"><b>' + (h.win ? '승' : '패') + '</b><span>' + esc(h.opp.name) + (h.forfeit ? ' · 포기' : '') + '</span>' + emblem(h.opp.rp, 'xs') + '<em>' + (h.delta > 0 ? '+' : '') + h.delta + '</em></li>';
    }).join('') || '<li class="empty">아직 랭크 기록이 없어요. 첫 경기에 도전해 보세요!</li>';
    show('<div class="rk-screen">' +
      '<div class="eyebrow">RANKED · 시즌 ' + r.season + '</div><h2>랭크 대전</h2>' +
      '<div class="rk-hero">' + emblem(r.rp, 'lg') +
      '<div class="rk-hero-info">' + tierLine(r.rp) + '<strong class="rk-rp"><span>' + r.rp + '</span> RP</strong>' +
      '<div class="rk-bar"><i style="width:' + Math.round(progress(r.rp) * 100) + '%"></i></div><small>' + toNext(r.rp) + (r.shield ? ' · <b class="rk-shield">🛡 승급 보호 1회</b>' : '') + '</small></div></div>' +
      '<div class="rk-stats"><span><b>' + r.wins + '승 ' + r.losses + '패</b><small>전적</small></span><span><b>' + rate + '%</b><small>승률</small></span><span><b>' + (r.streak > 1 ? r.streak + '연승' : r.streak < -1 ? (-r.streak) + '연패' : '-') + '</b><small>연속</small></span><span><b>' + r.best + '</b><small>최고 점수</small></span></div>' +
      (r.placed < PLACEMENT ? '<p class="rk-note">배치 경기 <b>' + r.placed + ' / ' + PLACEMENT + '</b> · 배치 경기는 점수가 크게 움직여요</p>' : '') +
      '<div class="rk-me"><span>내 이름</span><b>' + esc(r.nick) + '</b><button class="subbtn rk-nick" id="rkNick">이름 바꾸기</button></div>' +
      '<ul class="rk-hist">' + hist + '</ul>' +
      '<div class="center rk-actions"><button class="subbtn" id="rkClose">닫기</button><button class="subbtn" id="rkRules">점수 규칙</button><button class="primary pulse" id="rkFind" ' + (state.energy < 1 ? 'disabled' : '') + '>⚔ 랭크 매칭 · 활동력 1</button></div>' +
      (state.energy < 1 ? '<p class="rk-note">활동력이 부족해요. 충전되면 다시 도전하세요.</p>' : '') +
      '</div>', function () {
        $('rkClose').onclick = hide;
        $('rkRules').onclick = rules;
        $('rkNick').onclick = nickEdit;
        $('rkFind').onclick = function () { if (state.energy < 1 || state.team.length !== 3) return; matching(); };
        var m = document.querySelector('#modal .modal'); if (m) m.classList.add('rk-modal');
      });
  }

  function rules() {
    var rows = TIERS.map(function (t, i) { var nx = TIERS[i + 1]; return '<tr><td>' + emblem(t.min || 1000, 'xs') + ' <b class="rk-tname ' + t.id + '">' + t.name + '</b></td><td>' + (i === 0 ? '~ ' + (nx.min - 1) : nx ? t.min + ' ~ ' + (nx.min - 1) : t.min + ' ~') + '</td></tr>'; }).join('');
    show('<div class="rk-screen"><div class="eyebrow">RANK RULES</div><h2>랭크 점수 규칙</h2>' +
      '<table class="rk-table"><thead><tr><th>티어</th><th>점수(RP)</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<ul class="rk-rules">' +
      '<li><b>시작 점수 1000점</b>(브론즈)에서 출발해요.</li>' +
      '<li>비슷한 점수(±70)의 라이벌과 매칭돼요. <b>나보다 강한 상대</b>를 이기면 더 많이 오르고, 약한 상대에게 지면 더 많이 내려가요. 비슷한 상대라면 승리 약 +14, 패배 약 −14점이에요.</li>' +
      '<li>승리는 최소 +8점, 패배는 최소 −6점이에요.</li>' +
      '<li><b>배치 경기</b>: 처음 5경기는 점수가 더 크게 움직여요(약 +20 / −20).</li>' +
      '<li><b>연승 보너스</b>: 3연승부터 +2, 4연승 +4 … 최대 +8점.</li>' +
      '<li><b>초보 보호</b>: 1000점 아래에서는 패배 시 잃는 점수가 절반이에요.</li>' +
      '<li><b>승급 보호</b>: 새 티어에 오르면 한 번은 져도 티어가 내려가지 않아요.</li>' +
      '<li>점수가 높을수록 상대 팀이 더 희귀한 동료로 꾸려지고, 더 똑똑하게 싸워요.</li>' +
      '<li>랭크 대전 중 <b>포기</b>하면 패배로 기록돼요(“저장하고 나가기”는 괜찮아요).</li>' +
      '<li>보상(카드팩·조각)은 일반 대전과 같아요.</li></ul>' +
      '<div class="center"><button class="primary" id="rkBack">돌아가기</button></div></div>', function () { $('rkBack').onclick = screenRank; });
  }

  function nickEdit() {
    var r = R();
    show('<div class="rk-screen"><div class="eyebrow">NICKNAME</div><h2>랭크에서 쓸 이름</h2><p>최대 10글자</p><input id="rkNickIn" class="rk-input" maxlength="10" value="' + esc(r.nick) + '"><div class="center"><button class="subbtn" id="rkNickNo">취소</button><button class="primary" id="rkNickOk">저장</button></div></div>', function () {
      var inp = $('rkNickIn'); inp.focus(); inp.select();
      $('rkNickNo').onclick = screenRank;
      $('rkNickOk').onclick = function () { var v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 10); if (v) { R().nick = v; save(); } screenRank(); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') $('rkNickOk').click(); };
    });
  }

  /* ───────── 매칭 연출 ───────── */
  function matching() {
    var r = R(), opp = makeOpponent(), t0 = Date.now(), wait = 1700 + Math.random() * 1600, done = false, timer;
    show('<div class="rk-screen rk-search"><div class="eyebrow">RANKED MATCH</div><h2>상대를 찾는 중…</h2>' +
      '<div class="rk-radar"><i class="rk-sweep"></i><i class="rk-ring r1"></i><i class="rk-ring r2"></i><i class="rk-ring r3"></i>' + emblem(r.rp, 'md') +
      '<span class="rk-blip b1"></span><span class="rk-blip b2"></span><span class="rk-blip b3"></span></div>' +
      '<p class="rk-wait"><b id="rkClock">0:00</b> · ' + Math.max(0, r.rp - 70) + ' ~ ' + (r.rp + 70) + '점 범위에서 찾는 중</p>' +
      '<div class="center"><button class="subbtn" id="rkCancel">매칭 취소</button></div></div>', function () {
        var m = document.querySelector('#modal .modal'); if (m) m.classList.add('rk-modal');
        $('rkCancel').onclick = function () { done = true; clearInterval(timer); screenRank(); };
        timer = setInterval(function () {
          if (done) return clearInterval(timer);
          var s = Math.floor((Date.now() - t0) / 1000), c = $('rkClock'); if (c) c.textContent = '0:' + String(s).padStart(2, '0');
          if (Date.now() - t0 >= wait) { done = true; clearInterval(timer); found(opp); }
        }, 200);
        if (G.CELEB) CELEB.sound.pop && CELEB.sound.pop();
      });
  }

  function found(opp) {
    var r = R();
    if (G.CELEB) { CELEB.sound.ding(true); }
    show('<div class="rk-screen rk-found"><div class="rk-found-flash"></div><div class="eyebrow">MATCH FOUND</div><h2>매칭 완료!</h2>' +
      '<div class="rk-vs">' +
      '<div class="rk-card me">' + emblem(r.rp, 'md') + '<strong>' + esc(r.nick) + '</strong>' + tierLine(r.rp) + '<span class="rk-cardrp">' + r.rp + ' RP</span>' + teamIcons(state.team) + '</div>' +
      '<div class="rk-vs-mark">VS</div>' +
      '<div class="rk-card foe">' + emblem(opp.rp, 'md') + '<strong>' + esc(opp.name) + ' <i class="rk-ai">AI</i></strong>' + tierLine(opp.rp) + '<span class="rk-cardrp">' + opp.rp + ' RP</span>' + teamIcons(opp.team, true) + '</div>' +
      '</div>' +
      '<p class="rk-odds">예상: 이기면 <b class="up">+' + calc(r.rp, opp.rp, true, r).delta + '</b> · 지면 <b class="down">' + calc(r.rp, opp.rp, false, r).delta + '</b></p>' +
      '<div class="center"><button class="subbtn" id="rkLeave">다음에 할게요</button><button class="primary pulse" id="rkGo">선공 정하기 🎲</button></div></div>', function () {
        var m = document.querySelector('#modal .modal'); if (m) m.classList.add('rk-modal');
        $('rkLeave').onclick = screenRank;
        $('rkGo').onclick = function () {
          if (state.energy < 1 || state.team.length !== 3) return;
          RANK._opp = opp;
          if (typeof showTurnDice === 'function') showTurnDice({ rank: true, opp: opp }, opp.difficulty);
          else begin(false);
        };
      });
  }

  /* ───────── 대전 시작 (주사위 결과를 받아서) ───────── */
  var next = null;
  function begin(enemyFirst) {
    var opp = RANK._opp; if (!opp) return;
    RANK._opp = null; next = { opp: opp, enemyFirst: !!enemyFirst };
    hide(); startAIMatch(opp.difficulty);
    next = null;
  }

  var _start = G.startAIMatch;
  G.startAIMatch = function () {
    var nx = next, before = null; try { before = battle; } catch (e) { }
    var res = _start.apply(this, arguments);
    var b = null; try { b = battle; } catch (e) { }
    if (!nx || !b || b === before) return res;
    try {
      var arena = b.scene, opp = nx.opp;
      b.e = opp.team.map(function (id) { var x = make(id, false, arena); applyStoryEnemyStats(x, opp.n, arena, false); return x; });
      b.ei = 0;
      b.difficulty = opp.difficulty;
      b.rank = { id: Date.now().toString(36), opp: { name: opp.name, rp: opp.rp, team: opp.team }, before: R().rp, applied: false };
      logs = ['랭크 대전 시작! ' + opp.name + ' (' + opp.rp + ' RP)와 겨뤄요.'];
      R().pending = { id: b.rank.id, opp: b.rank.opp, t: Date.now() }; save();
      if (G.BJ && BJ.forget) BJ.forget(b);
      if (nx.enemyFirst) {
        stopTurnClock(); b.enemyFirst = true; b.resumePhase = 'opening';
        renderBattle(); checkpointBattle(); openingEnemyTurn(b);
      } else { renderBattle(); checkpointBattle(); }
    } catch (e) { console.error('rank start', e); }
    return res;
  };

  /* ───────── 결과 반영 ───────── */
  var _award = G.awardXP;
  G.awardXP = function (win) {
    var b = null; try { b = battle; } catch (e) { }
    var r = _award.apply(this, arguments);
    try {
      if (b && b.rank && !b.rank.applied) {
        b.rank.applied = true; b.rank.win = !!win;
        b.rank.result = apply(!!win, b.rank.opp, false);
        checkpointBattle();
      }
    } catch (e) { console.error('rank award', e); }
    return r;
  };

  function resultPanel(b) {
    var x = b.rank.result; if (!x) return '';
    var up = x.delta >= 0, lines = [];
    lines.push((x.placement ? '배치 경기 ' : '기본 ') + (x.base > 0 ? '+' : '') + x.base);
    if (x.bonus) lines.push(x.streak + '연승 보너스 +' + x.bonus);
    if (x.halved) lines.push('초보 보호 · 잃는 점수 절반');
    if (x.shieldUsed) lines.push('🛡 승급 보호로 티어 유지');
    return '<div class="rk-result ' + (up ? 'up' : 'down') + '">' + emblem(x.after, 'md') +
      '<div class="rk-res-main"><small>랭크 점수 · vs ' + esc(b.rank.opp.name) + '</small>' +
      '<strong><span id="rkCount" data-from="' + x.before + '" data-to="' + x.after + '">' + x.before + '</span> RP <em>' + (up ? '+' : '') + x.delta + '</em></strong>' +
      '<div class="rk-bar"><i id="rkBarFill" style="width:' + Math.round(progress(x.before) * 100) + '%" data-to="' + Math.round(progress(x.after) * 100) + '"></i></div>' +
      '<small class="rk-lines">' + lines.join(' · ') + ' · ' + toNext(x.after) + '</small></div></div>';
  }
  function decorateResult() {
    var b = null; try { b = battle; } catch (e) { }
    if (!b || !b.rank || !b.rank.result) return;
    var modal = document.querySelector('#modal .modal'); if (!modal || modal.querySelector('.rk-result')) return;
    var anchor = modal.querySelector('.center'); if (!anchor) return;
    anchor.insertAdjacentHTML('beforebegin', resultPanel(b));
    var x = b.rank.result, c = $('rkCount'), bar = $('rkBarFill');
    setTimeout(function () {
      var t0 = performance.now(), dur = 900;
      (function step(now) { var u = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - u, 3); if (c) c.textContent = Math.round(x.before + (x.after - x.before) * e); if (u < 1) requestAnimationFrame(step); })(t0);
      if (bar) { if (x.promoted) { bar.style.width = '100%'; setTimeout(function () { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = ''; bar.style.width = bar.dataset.to + '%'; }, 700); } else bar.style.width = bar.dataset.to + '%'; }
    }, 900);
    if (x.promoted) setTimeout(function () { promo(x.after, true); }, 1900);
    else if (x.demoted) setTimeout(function () { promo(x.after, false); }, 1900);
  }
  function promo(rp, up) {
    var t = tierOf(rp), d = document.createElement('div');
    d.className = 'rk-promo ' + (up ? 'up' : 'down');
    d.innerHTML = '<div class="rk-promo-card">' + emblem(rp, 'xl') + '<small>' + (up ? 'TIER UP!' : 'TIER DOWN') + '</small><strong>' + t.name + (up ? ' 승급!' : '(으)로 내려갔어요') + '</strong>' + (up ? '<span>승급 보호 1회가 생겼어요</span>' : '<span>다시 올라갈 수 있어요!</span>') + '<button class="primary" type="button">확인</button></div>';
    document.body.appendChild(d);
    d.querySelector('button').onclick = function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 300); };
    if (up && G.CELEB) { CELEB.cannons(); CELEB.sound.fanfare(); var c = CELEB.centerOf(d.querySelector('.rk-emblem')); CELEB.sparkle(c[0], c[1], { n: 40, power: 700 }); }
  }
  ['victory', 'defeat'].forEach(function (fn) {
    var orig = G[fn]; if (typeof orig !== 'function') return;
    G[fn] = function () { var r = orig.apply(this, arguments); try { decorateResult(); } catch (e) { console.error(e); } return r; };
  });

  /* ───────── 포기 처리 · 로비 버튼 ───────── */
  function checkForfeit() {
    var r = R(); if (!r.pending) return null;
    var b = null; try { b = battle; } catch (e) { }
    if (b && b.rank && b.rank.id === r.pending.id && !b.over) return null; // 진행 중
    if (typeof hasSavedBattle === 'function' && hasSavedBattle()) {
      var sb = state.resumeBattle && state.resumeBattle.battle;
      if (sb && sb.rank && sb.rank.id === r.pending.id) return null; // 저장하고 나감 → 이어하기 가능
    }
    return apply(false, r.pending.opp, true);
  }
  var _lobby = G.lobby;
  G.lobby = function () {
    var b = null; try { b = battle; } catch (e) { }
    var wasRank = b && b.rank && !b.over;
    var res = _lobby.apply(this, arguments);
    try {
      var f = wasRank || R().pending ? checkForfeit() : null;
      addLobbyButton();
      if (f) toast('랭크 대전을 포기해서 패배로 기록됐어요 · ' + f.delta + '점');
    } catch (e) { console.error(e); }
    return res;
  };
  function addLobbyButton() {
    var nav = document.querySelector('.lobby-nav'); if (!nav || $('rankNav')) return;
    var r = R(), btn = document.createElement('button');
    btn.className = 'lobby-nav-btn rank-nav'; btn.id = 'rankNav';
    btn.innerHTML = emblem(r.rp, 'sm') + '<strong>랭크 대전</strong><span>' + tierOf(r.rp).name + ' · ' + r.rp + ' RP</span>';
    btn.onclick = screenRank;
    nav.insertBefore(btn, nav.firstChild);
    var hero = document.querySelector('.lobby-hero-content');
    if (hero && !$('rankChip')) {
      var chip = document.createElement('button'); chip.type = 'button'; chip.id = 'rankChip'; chip.className = 'rk-chip';
      chip.innerHTML = emblem(r.rp, 'xs') + '<b>' + tierOf(r.rp).name + '</b><span>' + r.rp + ' RP</span><i>랭크 대전 ▶</i>';
      chip.onclick = screenRank; hero.appendChild(chip);
    }
  }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'rk-toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 3200); setTimeout(function () { t.remove(); }, 3600);
  }

  // 대결 종류 고르기 화면의 '아레나' 버튼을 랭크 대전으로
  var _modeStart = G.start;
  if (typeof _modeStart === 'function') {
    G.start = function () {
      var res = _modeStart.apply(this, arguments);
      try {
        var b = $('rankMode'); if (b) {
          var r = R();
          b.innerHTML = '<span class="mode-symbol">⚔</span><span><strong>랭크 대전</strong><small>' + tierOf(r.rp).name + ' · ' + r.rp + ' RP · 활동력 1 사용</small></span>';
          b.onclick = screenRank;
        }
      } catch (e) { }
      return res;
    };
  }

  G.RANK = { calc: calc, tiers: TIERS, tierOf: tierOf, progress: progress, screen: screenRank, rules: rules, begin: begin, makeOpponent: makeOpponent, state: R, _opp: null };
  try { if (screen === 'lobby') addLobbyButton(); } catch (e) { }
})(window);
