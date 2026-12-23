/* 별별 탐험대 · 레벨·도감·캡슐뽑기·생활미션 (byeol-book.js)
   ─────────────────────────────────────────────────────────────
   · 레벨·칭호: 별을 모아 오르는 Lv.1~Lv.10, 홈·차고 상단에 표시
   · 캡슐 뽑기: 캡슐 티켓 1장으로 돌리는 '중복 없는 착한 뽑기' (가진 것은 다시 안 나옴)
     — 2026-12-02부터 별(현실 소원 쿠폰용)을 쓰지 않고, 미션 보물상자에서 받는 티켓으로만 돌린다.
   · 도감: 대원·파츠·경찰차 진화·배경·피규어·배지를 카드로 (미획득은 실루엣)
   · 미션: 오늘 3개 + 이번 주 3개, 다 채우면 보물상자 (배지·피규어 + 캡슐 티켓, 별은 주지 않는다)
   · 생활 출동 미션: 양치·손 씻기·장난감 정리·이불 정리·옷 정리 (도래 응원 + 타이머)
   기록은 index.html 의 state.book 에 담기고, 저장·동기화는 index.html 과 sync.js 가 맡는다.
   이 파일은 화면 그리기와 규칙만 담당한다. */
(function () {
  'use strict';

  var TICKET_COST = 1;       /* 캡슐 뽑기 1회에 쓰는 캡슐 티켓 */
  var CHEST_TICKETS = { daily: 1, weekly: 2 };   /* 보물상자에서 주는 캡슐 티켓 (오늘 1장 · 이번 주 2장) */
  var LIFE_STAR_CAP = 1;     /* 생활 미션으로 하루에 받는 별의 최대 개수 — 2026-12-09부터 오늘 미션을 모두 채우면 1개 */

  var LEVELS = [
    { lv: 1,  need: 0,   title: '반짝 새싹',       emoji: '🌱' },
    { lv: 2,  need: 3,   title: '꼬마 순찰대',     emoji: '🚓' },
    { lv: 3,  need: 8,   title: '별빛 대원',       emoji: '⭐' },
    { lv: 4,  need: 15,  title: '용감한 구조대원', emoji: '🦸' },
    { lv: 5,  need: 25,  title: '명예 경찰관',     emoji: '🎖️' },
    { lv: 6,  need: 40,  title: '별빛 수호대',     emoji: '🛡️' },
    { lv: 7,  need: 60,  title: '은하 구조대장',   emoji: '🚀' },
    { lv: 8,  need: 85,  title: '우주 사령관',     emoji: '🪐' },
    { lv: 9,  need: 115, title: '전설의 탐험대장', emoji: '👑' },
    { lv: 10, need: 150, title: '별들의 왕',       emoji: '🌟' }
  ];

  /* 차고 밖에서 모으는 도감 아이템 — 생활 미션 배지 5개 + 보물상자 피규어 3개 */
  var BONUS = [
    { key: 'badge:brush',    type: 'badge',  emoji: '🪥', label: '양치 대장 배지' },
    { key: 'badge:hand',     type: 'badge',  emoji: '🧼', label: '손 씻기 요정 배지' },
    { key: 'badge:tidy',     type: 'badge',  emoji: '🧺', icon3d: 'blocks', label: '정리왕 배지' },
    { key: 'badge:blanket',  type: 'badge',  emoji: '🛏️', icon3d: 'bed', label: '이불 정리사 배지' },
    { key: 'badge:clothes',  type: 'badge',  emoji: '👕', label: '옷 정리 달인 배지' },
    { key: 'figure:dorae-gold', type: 'figure', emoji: '🐕', label: '황금 도래 피규어' },
    { key: 'figure:night-star', type: 'figure', emoji: '🌌', label: '밤하늘 별 수집가' },
    { key: 'figure:rocket',     type: 'figure', emoji: '🚀', label: '별빛 로켓 피규어' }
  ];

  /* 생활 출동 미션 — 도래가 응원하고, 짧은 타이머가 끝나면 [다 했어요]로 별을 받는다 */
  var LIFE = [
    { id: 'brush',   emoji: '🪥', name: '양치 대장',    seconds: 120, cheer: '치카치카! 위아래로 반짝반짝 닦아 봐요!' },
    { id: 'hand',    emoji: '🧼', name: '손 씻기 요정', seconds: 60,  cheer: '비누로 보글보글! 손가락 사이까지 씻어요!' },
    { id: 'tidy',    emoji: '🧺', icon3d: 'blocks', name: '장난감 정리',  seconds: 180, cheer: '장난감을 제자리에 쏙쏙! 같이 정리해요!' },
    { id: 'blanket', emoji: '🛏️', icon3d: 'bed', name: '이불 정리',   seconds: 90,  cheer: '이불을 반듯하게 펴 볼까요? 쫙!' },
    { id: 'clothes', emoji: '👕', name: '옷 정리',      seconds: 120, cheer: '옷을 가지런히 개어서 서랍에 넣어요!' }
  ];
  var LIFE_BY_ID = {};
  LIFE.forEach(function (m) { LIFE_BY_ID[m.id] = m; });
  /* 2026-12-18(C-1) · 화면 문구를 고른 언어로 — 사전에 없으면 한국어 그대로 */
  function t18(key, fb, vars) {
    try {
      if (window.ByeolI18n && typeof window.ByeolI18n.t === 'function') {
        var s = window.ByeolI18n.t(key, vars);
        if (s && s !== key) return s;
      }
    } catch (e) {}
    var out = String(fb == null ? '' : fb);
    if (vars) out = out.replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
    return out;
  }
  function curLang() { try { return (window.ByeolI18n && window.ByeolI18n.getLang()) || 'ko'; } catch (e) { return 'ko'; } }

  var DAILY = [
    { id: 'learn', icon: '📚', icon3d: 'books', label: '오늘 학습 1강 마치기', goal: 1 },
    { id: 'life',  icon: '🪥', label: '생활 출동 미션 1번 하기', goal: 1 },
    { id: 'pet',   icon: '🐾', icon3d: 'paw', label: '도래 쓰다듬기 5번', goal: 5 }
  ];
  var WEEKLY = [
    { id: 'learn', icon: '📖', icon3d: 'books', label: '이번 주 학습 5강', goal: 5 },
    { id: 'life',  icon: '🧹', icon3d: 'broom', label: '이번 주 생활 미션 5번', goal: 5 },
    { id: 'star',  icon: '⭐', icon3d: 'star', label: '이번 주 별 8개 모으기', goal: 8 }
  ];

  var NEED_KEYS = ['learn', 'board', 'life', 'pet', 'star', 'capsule'];
  var EMPTY_COUNT = function () {
    var o = {};
    NEED_KEYS.forEach(function (k) { o[k] = 0; });
    return o;
  };

  var drawing = false;        /* 캡슐 뽑기 애니메이션 중 */
  var lastResult = null;      /* 방금 나온 캡슐 결과 */
  var run = null;             /* 지금 하는 생활 미션 { id, total, startAt, endAt, finished } */
  var READY_AFTER_MS = 30000; /* 미션을 시작하고 30초가 지나면, 일찍 끝냈어도 [다 했어요]를 누를 수 있다 */
  var runTimer = 0;
  var renderTimer = 0;
  var rendering = false;
  var booted = false;

  /* ══ 2026-12-15 · 생활 미션 이어 하기 (Pachat seq 327·328·329 합의) ══════════
     진행 중이던 미션은 메모리에만 있어 앱을 다시 열면 사라진다. 미션 ID·시작/끝 시각만
     기기에 임시 저장해 두고, 같은 날·같은 아이·지금도 있는 미션일 때만
     '계속하기 / 처음부터'를 고르게 한다. 완료 요청이 실제로 저장된 뒤에만 지운다.
     (오프라인·재시도에서 진행을 잃거나 별이 두 번 들어가지 않게) */
  var RUN_KEY = 'byeol-life-run-v1';
  var REDO_SEEN_KEY = 'byeol-life-redo-v1';   /* '다시 하기' 안내를 이미 지나간 미션 */
  function lsGet(key) { try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function lsSet(key, v) {
    try { if (v == null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function bkmP2(n) { return n < 10 ? '0' + n : '' + n; }
  function localDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + bkmP2(d.getMonth() + 1) + '-' + bkmP2(d.getDate());
  }
  function todayKey() { try { return br() ? String(br().today() || '') : ''; } catch (e) { return ''; } }
  function childKey() { try { return (br() && br().name) ? String(br().name() || '') : ''; } catch (e) { return ''; } }
  function saveRunSnapshot() {
    if (!run) { lsSet(RUN_KEY, null); return; }
    lsSet(RUN_KEY, {
      id: run.id, total: num(run.total, 0), startAt: num(run.startAt, 0), endAt: num(run.endAt, 0),
      finished: !!run.finished, date: todayKey(), child: childKey(), savedAt: Date.now()
    });
  }
  /* 되살릴 수 있는 진행 상태인지 — 아니면 버린다 */
  function savedRun() {
    var s = lsGet(RUN_KEY);
    if (!s || typeof s !== 'object') return null;
    var drop = function () { lsSet(RUN_KEY, null); return null; };
    var m = LIFE_BY_ID[s.id];
    if (!m) return drop();                                   /* 없어진 미션 */
    var today = todayKey();
    if (!today || s.date !== today) return drop();           /* 날짜가 바뀜 */
    if (String(s.child || '') !== childKey()) return drop(); /* 다른 아이 프로필 */
    var now = Date.now();
    var startAt = num(s.startAt, 0), endAt = num(s.endAt, 0);
    if (!startAt || !endAt) return drop();
    if (startAt > now + 5 * 60 * 1000) return drop();        /* 기기 시계가 뒤로 감 */
    if (now - startAt > 24 * 60 * 60 * 1000) return drop();  /* 너무 오래된 상태 */
    if (num(s.total, 0) !== m.seconds) return drop();        /* 미션 정의가 바뀜 */
    if (pendingHabit(s.id)) return drop();                   /* 이미 확인 대기 — 완료 확정 전 */
    return { id: s.id, total: m.seconds, startAt: startAt, endAt: endAt, finished: !!s.finished || endAt <= now };
  }
  function resumeLife() {
    var s = savedRun();
    if (!s) { renderLife(true); return; }
    noteRedoSeen(s.id);
    run = { id: s.id, total: s.total, startAt: s.startAt, endAt: s.endAt, finished: s.finished };
    if (runTimer) window.clearInterval(runTimer);
    runTimer = window.setInterval(tickLife, 250);
    renderLife(true);
    try { if (br()) br().speak('하던 미션을 이어서 해 볼까요?'); } catch (e) {}
  }
  function startLifeFresh(id) {
    lsSet(RUN_KEY, null);
    startLife(id);
  }
  /* 보호자가 '다시 하기'로 돌려보낸 결과 — 가장 최근 것만, 같은 날·새 시작 전까지만 보여 준다 */
  function redoSeenMap() {
    var o = lsGet(REDO_SEEN_KEY);
    return (o && typeof o === 'object') ? o : {};
  }
  function redoHint(id) {
    if (run && run.id === id) return null;                   /* 이미 새 시도 중 */
    if (pendingHabit(id)) return null;                       /* 새 확인 대기 요청이 우선 */
    var b = book();
    var list = (b && Array.isArray(b.habitReqs)) ? b.habitReqs : [];
    var hit = null;
    for (var i = list.length - 1; i >= 0; i--) {
      var r = list[i];
      if (!r || r.habit !== id || r.state !== 'redo') continue;
      hit = r; break;
    }
    if (!hit) return null;
    var at = num(hit.at, 0);
    if (!at || localDate(at) !== todayKey()) return null;    /* 날짜가 바뀌면 정리 */
    var seen = redoSeenMap();
    if (seen[id] && Number(seen[id]) >= Number(hit.decidedAt || hit.handledAt || at)) return null;
    return hit;
  }
  function noteRedoSeen(id) {
    var r = redoHint(id);
    if (!r) return;
    var seen = redoSeenMap();
    seen[id] = Number(r.decidedAt || r.handledAt || r.at) || Date.now();
    lsSet(REDO_SEEN_KEY, seen);
  }

  function br() { return window.ByeolBookBridge || null; }
  function book() { var b = br(); return b ? b.get() : null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(x, d) { var n = Number(x); return isFinite(n) ? n : d; }
  /* 2026-12-09 · 정준영 님 3D PNG 아이콘팩(assets/icons-3d)에 같은 그림이 있으면 그 그림을 쓴다 */
  function ico3d(key, emoji, cls) {
    if (key && window.ico3d) { var html = window.ico3d(key, cls); if (html) return html; }
    return emoji;
  }

  /* ── 레벨 ─────────────────────────────────────────── */
  function levelInfo() {
    var x = br() ? Math.max(0, Math.floor(num(br().xp(), 0))) : 0;
    var i = LEVELS.length - 1;
    for (; i > 0; i--) if (x >= LEVELS[i].need) break;
    var cur = LEVELS[i], nx = LEVELS[i + 1] || null;
    var pct = nx ? Math.max(0, Math.min(100, Math.round(((x - cur.need) / Math.max(1, nx.need - cur.need)) * 100))) : 100;
    return {
      lv: cur.lv, title: cur.title, emoji: cur.emoji, xp: x, pct: pct,
      remain: nx ? Math.max(0, nx.need - x) : 0,
      next: nx ? { lv: nx.lv, title: nx.title, need: nx.need } : null
    };
  }

  /* ── 기간(오늘·이번 주) 넘어가면 미션 칸을 새로 시작 ── */
  function rollPeriods() {
    var b = book(); if (!b || !b.missions) return false;
    var m = b.missions, t = br().today(), w = br().week(), changed = false;
    if (!m.d || typeof m.d !== 'object') { m.d = EMPTY_COUNT(); changed = true; }
    if (!m.w || typeof m.w !== 'object') { m.w = EMPTY_COUNT(); changed = true; }
    if (m.day !== t) { m.day = t; m.d = EMPTY_COUNT(); changed = true; }
    if (m.week !== w) { m.week = w; m.w = EMPTY_COUNT(); changed = true; }
    if (b.life.day !== t) { b.life.day = t; b.life.counts = {}; b.life.stars = 0; changed = true; }
    return changed;
  }

  /* ── 미션 기록: 학습·생활·도래·별·캡슐 ─────────────── */
  function note(kind) {
    var b = book(); if (!b) return;
    rollPeriods();
    var m = b.missions;
    if (kind && typeof m.d[kind] === 'number') m.d[kind] += 1;
    if (kind && typeof m.w[kind] === 'number') m.w[kind] += 1;
    b.t = Date.now();
    try { br().touch(); } catch (e) {}
    scheduleRender();
  }

  function missionList(defs, counts) {
    return defs.map(function (d) {
      var n = Math.min(d.goal, Math.max(0, num(counts[d.id], 0)));
      return { id: d.id, icon: d.icon, label: d.label, goal: d.goal, n: n, done: n >= d.goal };
    });
  }
  function dailyMissions() { rollPeriods(); return missionList(DAILY, book().missions.d); }
  function weeklyMissions() { rollPeriods(); return missionList(WEEKLY, book().missions.w); }

  function chestState() {
    var b = book(); rollPeriods();
    var d = dailyMissions(), w = weeklyMissions();
    var dAll = d.every(function (x) { return x.done; });
    var wAll = w.every(function (x) { return x.done; });
    return {
      daily: { all: dAll, opened: b.missions.dChest === br().today(), ready: dAll && b.missions.dChest !== br().today() },
      weekly: { all: wAll, opened: b.missions.wChest === br().week(), ready: wAll && b.missions.wChest !== br().week() }
    };
  }

  /* ── 도감·캡슐 공통 목록 ───────────────────────────── */
  function garage() { return window.ByeolGarage || null; }
  function isOwned(it) {
    if (it.kind === 'bonus') { var b = book(); return !!(b && b.items && b.items[it.key]); }
    var g = garage();
    return !!(g && g.owned && g.owned(it.type, it.id));
  }
  function catalogItems() {
    var out = [], g = garage();
    var list = (g && g.catalog) ? g.catalog() : [];
    list.forEach(function (it) {
      out.push({ key: it.type + ':' + it.id, type: it.type, id: it.id, label: it.label, unlockLevel: num(it.unlockLevel, 1), kind: 'garage' });
    });
    BONUS.forEach(function (b) {
      out.push({ key: b.key, type: b.type, id: b.id, label: b.label, emoji: b.emoji, unlockLevel: 1, kind: 'bonus' });
    });
    out.forEach(function (it) { it.owned = isOwned(it); });
    return out;
  }
  function badgeOf(it) {
    var b = book();
    return !!(b && b.items && b.items[it.key]);
  }

  /* 아직 안 가진 것만 나오는 착한 뽑기 — 레벨이 모자란 희귀 파츠는 레벨이 되면 들어온다 */
  function pool() {
    var lv = levelInfo().lv, out = [];
    catalogItems().forEach(function (it) {
      if (it.owned) return;
      if (it.unlockLevel > lv) return;
      out.push(it);
    });
    return out;
  }

  function grantPick(pick) {
    if (!pick) return false;
    if (pick.kind === 'garage') {
      var g = garage();
      return !!(g && g.grant && g.grant(pick.type, pick.id));
    }
    var b = book();
    if (!b || !b.items || b.items[pick.key]) return false;
    b.items[pick.key] = Date.now();
    b.t = Date.now();
    return true;
  }

  /* ── 작은 소리(캡슐) ──────────────────────────────── */
  var actx = null;
  function chime(up) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = actx || new AC();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      [0, 0.12, 0.24].forEach(function (gap, i) {
        var o = actx.createOscillator(), g = actx.createGain();
        var base = up ? 660 : 520;
        o.type = 'sine';
        o.frequency.setValueAtTime(base * Math.pow(1.26, i), t + gap);
        g.gain.setValueAtTime(0.0001, t + gap);
        g.gain.exponentialRampToValueAtTime(0.16, t + gap + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + gap + 0.22);
        o.connect(g); g.connect(actx.destination);
        o.start(t + gap); o.stop(t + gap + 0.26);
      });
    } catch (e) {}
  }

  /* ── 화면 그리기 ──────────────────────────────────── */
  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = window.setTimeout(function () { renderTimer = 0; render(); }, 160);
  }

  function render() {
    try { applyHabitDecisions(); } catch (e) {}
    if (rendering || !br()) return;
    rendering = true;
    try {
      rollPeriods();
      hideBookUI();
      renderMissions();
      renderLife();
      renderCapsule();
      renderBook();
      checkLevelUp();
    } finally { rendering = false; }
  }

  /* 홈·차고 상단: Lv.·칭호·다음 칭호까지 별
     같은 줄을 두 곳(홈 위쪽, 차고 위쪽)에 두므로 id 대신 data-bk-level 로 찾아 함께 갱신한다. */
  function renderLevel() {
    var info = levelInfo();
    var sig = [info.lv, info.xp, info.pct, info.remain].join('|');
    var boxes = document.querySelectorAll('[data-bk-level]');
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (box.dataset.sig === sig) continue;
      box.dataset.sig = sig;
      var em = box.querySelector('.bk-lv-emoji');
      var bd = box.querySelector('.bk-lv-badge');
      var tt = box.querySelector('.bk-lv-title');
      var xp = box.querySelector('.bk-lv-xp');
      var bar = box.querySelector('.bk-lv-bar > i');
      var nx = box.querySelector('.bk-lv-next');
      if (em) em.textContent = info.emoji;
      if (bd) bd.textContent = 'Lv.' + info.lv;
      if (tt) tt.textContent = info.title;
      if (xp) xp.textContent = '⭐ ' + info.xp + (info.next ? ' / ' + info.next.need : '');
      if (bar) bar.style.width = info.pct + '%';
      if (nx) {
        nx.textContent = info.next
          ? '다음 칭호 ‘' + info.next.title + '’까지 별 ' + info.remain + '개'
          : '최고 칭호예요! 정말 대단해요 🎉';
      }
    }
    var chip = document.getElementById('bkLvChip');
    if (chip) {
      chip.textContent = 'Lv.' + info.lv + ' ' + info.title;
    }
  }

  /* 레벨이 올랐으면 한 번만 축하한다.
     보물상자·생활 미션 축하창이 떠 있으면, 아이가 그것을 닫은 뒤에 레벨업을 알린다. */
  var levelPending = false;
  function checkLevelUp() {
    var b = book(); if (!b) return;
    var info = levelInfo();
    var seen = num(b.seenLevel, 0);
    if (!seen) { b.seenLevel = info.lv; b.t = Date.now(); try { br().touch(); } catch (e) {} return; }
    if (info.lv <= seen || levelPending) return;
    levelPending = true;
    waitLevelCelebrate(info, 0);
  }
  function waitLevelCelebrate(info, tries) {
    var modal = document.getElementById('celebrateModal');
    if (modal && !modal.hidden && tries < 20) {
      window.setTimeout(function () { waitLevelCelebrate(info, tries + 1); }, 1200);
      return;
    }
    levelPending = false;
    var b = book(); if (!b) return;
    b.seenLevel = info.lv;
    b.t = Date.now();
    try { br().touch(); } catch (e) {}
    try {
      br().celebrate('🎉', 'Lv.' + info.lv + ' 레벨 업!', '새 칭호 ‘' + info.title + '’을 받았어요!');
      br().speak('축하해요! 레벨 ' + info.lv + '이 되었어요. 새 칭호는 ' + info.title + '이에요!');
      br().burst();
    } catch (e) {}
  }

  /* ── 오늘의 미션 + 보물상자 ───────────────────────── */
  function missionRow(m) {
    var pct = Math.round(m.n / m.goal * 100);
    return '<div class="bk-m' + (m.done ? ' is-done' : '') + '">'
      + '<span class="bk-m-ico" aria-hidden="true">' + ico3d(m.icon3d, m.icon) + '</span>'
      + '<div class="bk-m-body"><b>' + esc(m.label) + '</b>'
      + '<div class="bk-m-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div>'
      + '<span class="bk-m-count">' + m.n + ' / ' + m.goal + '</span>'
      + '<span class="bk-m-check" aria-hidden="true">' + (m.done ? '✓' : '') + '</span>'
      + '</div>';
  }
  function chestButton(kind, st, label, openedText, readyText, waitText) {
    var opened = st.opened, ready = st.ready;
    var cls = 'bk-chest-btn' + (ready ? ' is-ready' : '') + (opened ? ' is-opened' : '');
    return '<button type="button" class="' + cls + '" data-chest="' + kind + '"'
      + (ready ? '' : ' disabled') + ' aria-label="' + esc(label) + '">'
      + '<span class="bk-chest-ico" aria-hidden="true">' + (opened ? '📦' : '🎁') + '</span>'
      + '<span class="bk-chest-body"><b>' + esc(label) + '</b><small>'
      + esc(opened ? openedText : (ready ? readyText : waitText)) + '</small></span>'
      + '<span class="bk-chest-go">' + (opened ? '✓ 완료' : (ready ? '열기' : '대기')) + '</span>'
      + '</button>';
  }
  function renderMissions(force) {
    var box = document.getElementById('bkMissions');
    if (!box) return;
    var d = dailyMissions(), w = weeklyMissions(), c = chestState();
    var sig = JSON.stringify([d, w, c]);
    if (!force && box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    var dDone = d.filter(function (x) { return x.done; }).length;
    var wDone = w.filter(function (x) { return x.done; }).length;
    box.innerHTML = ''
      + '<div class="bk-head"><h3>🎯 오늘의 미션</h3><span class="bk-sub">' + dDone + ' / ' + d.length + ' 완료</span></div>'
      + '<p class="bk-note">' + t18('kid.book.todayNote', '보물상자에서는 배지·피규어와 <b>캡슐 티켓</b>을 받아요. 캡슐 뽑기는 티켓으로 돌려요!') + '</p>'
      + '<div class="bk-mlist">' + d.map(missionRow).join('') + '</div>'
      + chestButton('daily', c.daily, '오늘의 보물상자', '오늘 보물상자를 열었어요 (티켓 ' + CHEST_TICKETS.daily + '장)', '미션을 다 채웠어요! 열어 보세요 (티켓 ' + CHEST_TICKETS.daily + '장)', '미션 3개를 다 하면 열려요')
      + '<div class="bk-weekhead"><h4>🌈 이번 주 미션</h4><span class="bk-sub">' + wDone + ' / ' + w.length + ' 완료</span></div>'
      + '<div class="bk-mlist">' + w.map(missionRow).join('') + '</div>'
      + chestButton('weekly', c.weekly, '이번 주 보물상자', '이번 주 보물상자를 열었어요 (티켓 ' + CHEST_TICKETS.weekly + '장)', '이번 주 미션을 다 채웠어요! (티켓 ' + CHEST_TICKETS.weekly + '장)', '이번 주 미션 3개를 다 하면 열려요');
  }

  function openChest(kind) {
    var c = chestState();
    var st = kind === 'weekly' ? c.weekly : c.daily;
    if (!st.ready) return;
    var b = book();
    /* 보물상자는 이제 별 대신 캡슐 티켓을 준다 — 현실 소원 쿠폰용 별이 너무 빨리 불어나지 않게
       (2026-12-02 정준영 님 요청). 별은 학습·부모 승인 생활 미션으로만 천천히 모인다. */
    var tickets = kind === 'weekly' ? CHEST_TICKETS.weekly : CHEST_TICKETS.daily;
    var rewards = BONUS.filter(function (x) {
      if (badgeOf(x)) return false;
      return kind === 'weekly' ? x.type === 'figure' : true;
    });
    var pick = rewards.length ? rewards[Math.floor(Math.random() * rewards.length)] : null;
    if (kind === 'weekly') { b.missions.wChest = br().week(); }
    else { b.missions.dChest = br().today(); }
    b.t = Date.now();
    if (pick) grantPick({ key: pick.key, kind: 'bonus' });
    /* 축하창을 띄우고 캡슐 티켓을 준다 */
    renderMissions(true);
    renderBook(true);
    chime(true);
    var gift = '🎟️ 캡슐 티켓 ' + tickets + '장' + (pick ? '과 ' + pick.label : '');
    try {
      br().burst();
    } catch (e) {}
    try {
      br().celebrate('🎁', (kind === 'weekly' ? '이번 주 ' : '오늘의 ') + '보물상자!',
        gift + '를 받았어요!');
      br().speak('보물상자를 열었어요! 캡슐 티켓 ' + tickets + '장' + (pick ? '과 ' + pick.label : '') + '를 받았어요!');
    } catch (e) {}
    try { br().addTickets(tickets); } catch (e) {}
    try { br().touch(); } catch (e) {}
  }

  /* ── 생활 출동 미션 ───────────────────────────────── */
  function lifeCount(id) {
    var b = book(); rollPeriods();
    return Math.max(0, num(b.life.counts[id], 0));
  }
  /* 오늘 생활 미션(양치·손 씻기·장난감·이불·옷 정리)을 몇 개 했는지 — 오늘 것은 하나라도 하면 1개로 센다 */
  function lifeTodayDone(b) {
    b = b || book();
    if (!b || !b.life) return 0;
    var n = 0;
    LIFE.forEach(function (m) { if (Math.max(0, num(b.life.counts[m.id], 0)) >= 1) n += 1; });
    return n;
  }
  function renderLife(force) {
    var box = document.getElementById('bkLife');
    if (!box) return;
    var b = book(); rollPeriods();
    var saved = run ? null : savedRun();
    var redoSig = LIFE.map(function (m) { return m.id + ':' + (redoHint(m.id) ? 1 : 0); }).join(',');
    var sig = [curLang(), run ? 'run:' + run.id + ':' + (run.finished ? 1 : 0) + ':' + (runReady() ? 1 : 0) : 'idle',
      saved ? 'saved:' + saved.id + ':' + saved.endAt + ':' + (saved.finished ? 1 : 0) : '',
      redoSig,
      JSON.stringify(b.life.counts), b.life.stars,
      (Array.isArray(b.habitReqs) ? b.habitReqs.map(function (r) { return r && (r.id + ':' + r.state); }).join(',') : '')].join('|');
    if (!force && box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    var starsToday = Math.min(LIFE_STAR_CAP, Math.max(0, num(b.life.stars, 0)));
    var lifeDone = lifeTodayDone(b);
    var head = '<div class="bk-head"><h3>🪥 생활 출동 미션</h3><span class="bk-sub">' + t18('kid.book.lifeSub', '오늘 미션 {done} / {total}', { done: lifeDone, total: LIFE.length }) +
      (starsToday > 0 ? t18('kid.book.lifeStarGot', ' · 별 받았어요 ⭐') : '') + '</span></div>'
      + '<p class="bk-note">' + t18('kid.book.lifeRunNote', '도래가 같이 응원해요. 30초만 지나면 <b>다 했어요</b>를 누를 수 있어요!') + '</p>'
      + pendingHabitNote(b);
    if (run) {
      var m = LIFE_BY_ID[run.id] || LIFE[0];
      var stillLifeLeft = LIFE.length - lifeDone;
      box.innerHTML = head
        + '<div class="bk-run" data-run="' + m.id + '">'
        + '<div class="bk-run-top"><span class="bk-run-emoji" aria-hidden="true">' + ico3d(m.icon3d, m.emoji) + '</span>'
        + '<div class="bk-run-copy"><b>' + esc(m.name) + '</b><small>도래: “' + esc(run.finished ? '우와! 다 했어요! [다 했어요]를 눌러요!' : m.cheer) + '”</small></div></div>'
        + '<div class="bk-timer" id="bkTimer">' + fmtLeft(leftMs()) + '</div>'
        + '<div class="bk-tbar" aria-hidden="true"><i id="bkTbar" style="width:' + barPct() + '%"></i></div>'
        + '<div class="bk-run-btns"><button class="btn primary bk-done-btn' + (runReady() ? ' is-ready' : '') + '" type="button" data-life-done="' + m.id + '"'
        + (runReady() ? '' : ' disabled') + '>' + (runReady() ? '다 했어요! ⭐' : '⏳ ' + readyWaitSec() + '초 후 완료 가능') + '</button>'
        + '<button class="btn" type="button" data-life-stop="1">그만하기</button></div>'
        + '<p class="bk-note bk-run-note">' + (starsToday < LIFE_STAR_CAP
          ? (stillLifeLeft > 0 ? t18('kid.book.lifeNoteAll', '부모님이 확인해 주면 오늘 미션에 세어요. 다섯 개를 모두 하면 별 1개를 받아요!') : t18('kid.book.lifeNoteStar', '부모님이 확인해 주면 별 1개를 받아요!'))
          : t18('kid.book.lifeNoteFull', '오늘 생활 별은 다 모았어요. 미션은 계속 할 수 있어요!')) + '</p>'
        + '</div>';
      return;
    }
    /* 앱을 다시 열었는데 하던 미션이 남아 있으면 이어할지 묻는다 (2026-12-15) */
    if (saved) {
      var sm = LIFE_BY_ID[saved.id] || LIFE[0];
      var leftNote = saved.finished
        ? '시간은 다 됐어요. 이어서 [다 했어요]를 누를 수 있어요.'
        : '남은 시간 ' + fmtLeft(Math.max(0, saved.endAt - Date.now())) + ' · 처음부터 다시 해도 돼요.';
      box.innerHTML = head
        + '<div class="bk-run bk-resume" data-resume="' + sm.id + '">'
        + '<div class="bk-run-top"><span class="bk-run-emoji" aria-hidden="true">' + ico3d(sm.icon3d, sm.emoji) + '</span>'
        + '<div class="bk-run-copy"><b>하던 ' + esc(sm.name) + ' 미션이 있었어요</b><small>' + leftNote + '</small></div></div>'
        + '<div class="bk-run-btns"><button class="btn primary" type="button" data-life-resume="' + sm.id + '">계속하기</button>'
        + '<button class="btn" type="button" data-life-fresh="' + sm.id + '">처음부터</button></div>'
        + '</div>';
      return;
    }
    box.innerHTML = head + '<div class="bk-lifegrid">' + LIFE.map(function (m) {
      var n = Math.max(0, num(b.life.counts[m.id], 0));
      var pending = !!pendingHabit(m.id);
      return '<div class="bk-life-card">'
        + '<span class="bk-life-emoji" aria-hidden="true">' + ico3d(m.icon3d, m.emoji) + '</span>'
        + '<b>' + esc(m.name) + '</b>'
        + '<small>' + Math.round(m.seconds / 60 * 10) / 10 + '분' + (n ? ' · 오늘 ' + n + '번' : '')
        + (pending ? ' · 확인 대기' : '') + '</small>'
        + (!pending && redoHint(m.id) ? '<p style="margin:2px 0 6px;font-size:11.5px;line-height:1.45;font-weight:700;color:#a8641c;">부모님이 다시 해 보자고 했어요</p>' : '')
        + '<button type="button" class="bk-life-start" data-life-start="' + m.id + '">' + (pending ? '확인 대기' : '시작') + '</button>'
        + '</div>';
    }).join('') + '</div>';
  }

  function leftMs() { return run ? Math.max(0, run.endAt - Date.now()) : 0; }
  /* 준비 시점: 시작하고 30초가 지났거나, 미션이 원래 시간을 다 채웠을 때 */
  function runElapsed() {
    if (!run) return 0;
    var startAt = num(run.startAt, 0) || (run.endAt - num(run.total, 0) * 1000);
    return Math.max(0, Date.now() - startAt);
  }
  function runReady() { return !!run && (!!run.finished || runElapsed() >= READY_AFTER_MS); }
  function readyWaitSec() { return Math.max(0, Math.ceil((READY_AFTER_MS - runElapsed()) / 1000)); }
  function fmtLeft(ms) {
    var s = Math.ceil(ms / 1000);
    var mm = Math.floor(s / 60), ss = s % 60;
    return mm + ':' + (ss < 10 ? '0' : '') + ss;
  }
  function barPct() {
    if (!run) return 100;
    return Math.max(0, Math.min(100, Math.round(leftMs() / (run.total * 1000) * 100)));
  }
  function tickLife() {
    if (!run) return;
    var t = document.getElementById('bkTimer');
    var bar = document.getElementById('bkTbar');
    if (t) t.textContent = fmtLeft(leftMs());
    if (bar) bar.style.width = barPct() + '%';
    /* [다 했어요] 는 처음 30초 동안만 잠겨 있고, 그 뒤에는 타이머 남은 시간과 상관없이 누를 수 있다 */
    var doneBtn = document.querySelector('[data-life-done]');
    if (doneBtn && !runReady()) {
      doneBtn.textContent = '⏳ ' + readyWaitSec() + '초 후 완료 가능';
      doneBtn.disabled = true;
    }
    if (doneBtn && doneBtn.disabled && runReady()) renderLife(true);
    if (leftMs() <= 0 && !run.finished) {
      run.finished = true;
      saveRunSnapshot();
      try { if (br()) br().speak('우와! 시간이 다 됐어요! 다 했으면 다 했어요를 눌러요!'); } catch (e) {}
      renderLife(true);
      try { if (br()) br().burst(); } catch (e) {}
      chime(true);
    }
  }
  function startLife(id) {
    var m = LIFE_BY_ID[id];
    if (!m) return;
    var now = Date.now();
    noteRedoSeen(id);
    run = { id: id, total: m.seconds, startAt: now, endAt: now + m.seconds * 1000, finished: false };
    try { if (window.byeolTrack) window.byeolTrack('click', 'kid_life_start', { id: String(id) }); } catch (e) {}
    saveRunSnapshot();
    if (runTimer) window.clearInterval(runTimer);
    runTimer = window.setInterval(tickLife, 250);
    renderLife(true);
    try { if (br()) br().speak('도래가 응원할게요! ' + m.cheer); } catch (e) {}
    chime(false);
    var el = document.querySelector('.bk-run');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  /* keepSnapshot: 완료 요청이 기기에 저장되지 못했으면 진행 상태를 남겨 둔다 */
  function stopLife(keepSnapshot) {
    if (runTimer) { window.clearInterval(runTimer); runTimer = 0; }
    run = null;
    if (!keepSnapshot) lsSet(RUN_KEY, null);
    renderLife(true);
  }
  /* ── 생활 미션 확인 요청 (v0.9.21) ───────────────────
     시작하고 30초가 지나면 [다 했어요]를 누를 수 있고(일찍 끝낸 경우),
     눌러도 별을 바로 주지 않는다. 부모님 폰에서 확인해 주면
     그때 별 1개와 오늘 미션·배지를 반영한다(아이 혼자 별을 벌지 못하게). */
  function habitReqs() {
    var b = book();
    if (!b) return [];
    if (!Array.isArray(b.habitReqs)) b.habitReqs = [];
    return b.habitReqs;
  }
  function pendingHabit(id) {
    var list = habitReqs();
    for (var i = list.length - 1; i >= 0; i--) {
      var r = list[i];
      if (r && r.state === 'pending' && (!id || r.habit === id)) return r;
    }
    return null;
  }
  function pendingHabitNote(b) {
    var list = Array.isArray(b && b.habitReqs) ? b.habitReqs : [];
    var names = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].state === 'pending') names.push(list[i].emoji ? list[i].emoji + ' ' + list[i].name : list[i].name);
    }
    if (!names.length) return '';
    return '<p class="bk-note bk-pending">📨 부모님 확인 기다리는 중 — ' + esc(names.join(' · ')) + '</p>';
  }

  function requestHabit() {
    if (!run || !runReady()) return;
    var id = run.id, m = LIFE_BY_ID[id] || LIFE[0];
    var b = book(); rollPeriods();
    if (!Array.isArray(b.habitReqs)) b.habitReqs = [];
    var dup = null;
    for (var i = b.habitReqs.length - 1; i >= 0; i--) {
      var r = b.habitReqs[i];
      if (r && r.habit === id && r.state === 'pending') { dup = r; break; }
    }
    if (!dup) {
      b.habitReqs.push({
        id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        habit: id, name: m.name, emoji: m.emoji, at: Date.now(),
        state: 'pending', decidedAt: 0, rewardedAt: 0, handledAt: 0
      });
      while (b.habitReqs.length > 12) b.habitReqs.shift();
    }
    b.t = Date.now();
    try { if (window.byeolTrack) window.byeolTrack('click', 'kid_life_done', { id: String(id) }); } catch (e) {}
    /* 완료 요청이 기기에 저장된 뒤에만 이어 하기 상태를 지운다 — 저장 전에 앱이 꺼지면
       진행을 잃지 않게, 실패하면 스냅샷을 남긴다. */
    var reqSaved = true;
    try { br().save(); } catch (e) { reqSaved = false; }
    stopLife(!reqSaved);
    renderLife(true);
    try {
      br().celebrate('📨', '부모님께 확인 요청!', m.name + ' 완료를 부모님께 보냈어요. 오늘 미션 ' + lifeTodayDone(b) + ' / ' + LIFE.length + ' — 모두 하면 별 1개를 받아요!');
      br().speak('부모님께 확인을 부탁했어요! 오늘 미션을 다 하면 별을 받아요.');
    } catch (e) {}
    chime(true);
    try { if (window.ByeolFamily && typeof ByeolFamily.markDirty === 'function') ByeolFamily.markDirty(); } catch (e) {}
    /* 부모님 폰 잠금화면으로도 바로 알린다 (실패해도 화면은 그대로) */
    try {
      if (window.ByeolFamily && typeof ByeolFamily.notifyParent === 'function') {
        ByeolFamily.notifyParent('habit', {
          title: '🪥 생활 미션 확인해 주세요',
          body: '아이가 ' + m.name + '을(를) 끝냈다고 해요. 눌러서 확인해 주세요!'
        });
      }
    } catch (e) {}
  }

  /* 부모님이 확인해 준 결과를 반영한다 — 승인(ok)이면 오늘 미션 기록에 세고,
     오늘 다섯 미션을 모두 채웠을 때 별 1개를 준다(2026-12-09). 배지 안내 문구는 뺐다. */
  var habitApplying = false;   /* 별이 두 번 들어가지 않게 반영 중에는 다시 들어오지 않는다 */
  function applyHabitDecisions() {
    if (habitApplying) return false;
    var b = book();
    if (!b) return false;
    var list = Array.isArray(b.habitReqs) ? b.habitReqs : null;
    if (!list || !list.length) return false;
    habitApplying = true;
    var changed = false;
    try {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || typeof r !== 'object') continue;
      if (r.state === 'ok' && !r.rewardedAt) {
        r.rewardedAt = Date.now();      /* 먼저 찍어 두어야 저장·다시 그리기에서 두 번 주지 않는다 */
        rewardHabit(r);
        changed = true;
      } else if (r.state === 'redo' && !r.handledAt) {
        r.handledAt = Date.now();
        changed = true;
        try {
          br().toast((r.name || '생활 미션') + ' — 부모님이 다시 해 보자고 했어요.');
          br().speak((r.name || '생활 미션') + ' 다시 해 볼까요?');
        } catch (e) {}
      }
    }
    } finally {
      habitApplying = false;
    }
    if (changed) {
      b.t = Date.now();
      /* 반려(redo)·승인 결과가 생활 미션 카드에 바로 보이게 다시 그린다
         — '확인 대기'로 남아 있으면 아이가 다시 시작할 수 없는 줄 안다 */
      try { renderLife(true); } catch (e) {}
      try { br().save(); } catch (e) {}
    }
    return changed;
  }

  function rewardHabit(r) {
    var b = book(); rollPeriods();
    var id = r.habit;
    b.life.counts[id] = Math.max(0, num(b.life.counts[id], 0)) + 1;
    /* 배지는 도감에 조용히 모아 두고(아이에게 따로 알리지 않는다) */
    var badgeKey = 'badge:' + id;
    if (b.items && !b.items[badgeKey]) b.items[badgeKey] = Date.now();
    note('life');
    /* 오늘 생활 미션을 모두 채웠을 때만 별 1개 — 한 번 준 날은 더 주지 않는다 */
    var lifeDone = lifeTodayDone(b);
    var allDone = lifeDone >= LIFE.length;
    var granted = allDone && Math.max(0, num(b.life.stars, 0)) < LIFE_STAR_CAP;
    if (granted) b.life.stars = Math.max(0, num(b.life.stars, 0)) + 1;
    try {
      if (granted) br().celebrate('⭐', '생활 미션 모두 완료!', '오늘 생활 미션 ' + LIFE.length + '개를 다 했어요! 별 1개를 받았어요.');
      else if (allDone) br().celebrate('🎉', '생활 미션 모두 완료!', '오늘 생활 미션 ' + LIFE.length + '개를 다 했어요! 별은 내일 또 받아요.');
      else br().toast((r.name || '생활 미션') + ' 완료! 오늘 미션 ' + lifeDone + ' / ' + LIFE.length + ' — 모두 하면 별 1개예요.');
      br().speak(granted
        ? '생활 미션을 모두 했어요! 별 한 개를 받았어요!'
        : (r.name || '생활 미션') + ' 완료! 오늘 미션 ' + lifeDone + '개 했어요.');
    } catch (e) {}
    if (granted) {
      try { br().addStars(1); } catch (e) {}
    } else {
      try { br().save(); } catch (e) {}
    }
  }

  /* ── 캡슐 뽑기 ───────────────────────────────────── */
  function resultMarkup(pick) {
    if (!pick) return '';
    var img = '';
    if (pick.kind === 'garage') {
      var g = garage();
      var src = (g && g.thumb) ? g.thumb(pick.type, pick.id) : '';
      img = '<img src="' + esc(src) + '" alt="" draggable="false">';
    } else {
      img = '<span class="bk-cap-emoji" aria-hidden="true">' + ico3d(pick.icon3d, (pick.emoji || '🎀')) + '</span>';
    }
    return '<div class="bk-cap-card">' + img
      + '<b>' + esc(pick.label) + '</b>'
      + '<small>' + (pick.kind === 'garage' ? '내 차고에 들어왔어요!' : '도감에 들어왔어요!') + '</small>'
      + '</div>';
  }
  function renderCapsule(force) {
    var box = document.getElementById('bkCapsule');
    if (!box) return;
    var p = pool();
    var have = br() ? br().tickets() : 0;
    var all = catalogItems();
    var ownedN = all.filter(function (x) { return x.owned; }).length;
    var sig = [p.length, have, ownedN, drawing ? 1 : 0, lastResult ? lastResult.key : ''].join('|');
    var result = document.getElementById('bkCapResult');
    var btn = document.getElementById('bkCapBtn');
    var left = document.getElementById('bkCapLeft');
    var sub = document.getElementById('bkCapsuleSub');
    if (sub) sub.textContent = '모은 친구 ' + ownedN + ' / ' + all.length;
    if (left) left.textContent = p.length ? '아직 못 만난 친구 ' + p.length + '명' : '도감을 다 모았어요!';
    var av = document.getElementById('bkCapAvail');
    if (av) av.textContent = String(have);
    var chip = document.getElementById('bkTicketChip');
    if (chip) chip.textContent = '🎟️ 캡슐 티켓 ' + have + '장';
    if (btn) {
      btn.disabled = drawing || !p.length || have < TICKET_COST;
      btn.textContent = !p.length ? '도감을 다 모았어요 🎉'
        : (drawing ? '캡슐이 통통…' : (have < TICKET_COST ? '🎟️ 캡슐 티켓 ' + have + '장 — 보물상자에서 모아요' : '🎟️ 캡슐 티켓 ' + TICKET_COST + '장으로 뽑기'));
      btn.classList.toggle('is-complete', !p.length);
    }
    if (result && lastResult) {
      var key = lastResult.key + (drawing ? ':x' : '');
      if (force || result.dataset.sig !== key) {
        result.dataset.sig = key;
        result.hidden = false;
        result.innerHTML = resultMarkup(lastResult);
      }
    }
    box.dataset.sig = sig;
  }

  function drawCapsule() {
    if (drawing) return;
    var b = br(); if (!b) return;
    var p = pool();
    if (!p.length) { try { b.toast('도감을 다 모았어요! 정말 대단해요 🎉'); } catch (e) {} return; }
    /* 캡슐은 이제 별이 아니라 캡슐 티켓으로만 돌린다 */
    if (b.tickets() < TICKET_COST) {
      try { b.toast('캡슐 티켓이 모자라요! 미션 보물상자에서 모아요 🎟️'); b.speak('캡슐 티켓이 모자라요. 오늘·이번 주 미션을 다 채워서 보물상자를 열어 봐요!'); } catch (e) {}
      return;
    }
    var res = b.spendTicket(TICKET_COST);
    if (!res || !res.ok) return;
    var pick = p[Math.floor(Math.random() * p.length)];
    grantPick(pick);
    var bk = book();
    bk.capsule.draws = Math.max(0, num(bk.capsule.draws, 0)) + 1;
    bk.capsule.last = pick.key;
    bk.capsule.lastAt = Date.now();
    bk.t = Date.now();
    note('capsule');
    drawing = true;
    lastResult = pick;
    var stage = document.getElementById('bkCapStage');
    if (stage) { stage.classList.remove('is-open'); stage.classList.add('is-shaking'); }
    renderCapsule(true);
    chime(false);
    window.setTimeout(function () {
      drawing = false;
      if (stage) { stage.classList.remove('is-shaking'); stage.classList.add('is-open'); }
      lastResult = pick;
      renderCapsule(true);
      try { b.burst(); b.speak('축하해요! ' + pick.label + '를 얻었어요!'); } catch (e) {}
      chime(true);
      window.setTimeout(function () { if (stage) stage.classList.remove('is-open'); }, 1200);
    }, 820);
  }

  /* ── 도감 ────────────────────────────────────────── */
  var bookFilter = 'all';
  var FILTERS = [
    { id: 'all', label: '전체' },
    { id: 'crew', label: '대원' },
    { id: 'parts', label: '차고 파츠' },
    { id: 'police', label: '경찰차·배경' },
    { id: 'bonus', label: '피규어·배지' }
  ];
  function inFilter(it, f) {
    if (f === 'all') return true;
    if (f === 'crew') return it.type === 'crew';
    if (f === 'parts') return ['frame', 'paint', 'wheels', 'light', 'accRoof', 'accRear'].indexOf(it.type) >= 0;
    if (f === 'police') return it.type === 'police' || it.type === 'scene';
    if (f === 'bonus') return it.type === 'figure' || it.type === 'badge';
    return true;
  }
  function bookCard(it, lv) {
    var locked = !it.owned && it.unlockLevel > lv;
    var img = '';
    if (it.kind === 'garage') {
      var g = garage();
      var src = (g && g.thumb) ? g.thumb(it.type, it.id) : '';
      img = '<img src="' + esc(src) + '" alt="" draggable="false"' + (it.owned ? '' : ' class="is-sil"') + '>';
    } else {
      img = '<span class="bk-bc-emoji' + (it.owned ? '' : ' is-sil') + '" aria-hidden="true">' + ico3d(it.icon3d, (it.emoji || '🎀')) + '</span>';
    }
    var tag = it.owned ? '획득' : (locked ? '🔒 Lv.' + it.unlockLevel : '아직');
    return '<button type="button" class="bk-bc' + (it.owned ? ' is-owned' : '') + (locked ? ' is-lv' : '') + '"'
      + ' data-key="' + esc(it.key) + '" aria-label="' + esc(it.owned ? it.label : '아직 못 만난 친구') + '">'
      + '<span class="bk-bc-img">' + img + '</span>'
      + '<b>' + esc(it.owned ? it.label : (locked ? '???' : '???')) + '</b>'
      + '<i>' + tag + '</i>'
      + '</button>';
  }
  function renderBook(force) {
    var box = document.getElementById('bkBook');
    if (!box) return;
    var all = catalogItems();
    var lv = levelInfo().lv;
    var ownedN = all.filter(function (x) { return x.owned; }).length;
    var sub = document.getElementById('bkBookSub');
    if (sub) sub.textContent = ownedN + ' / ' + all.length + '개';
    var grid = document.getElementById('bkBookGrid');
    var tabs = document.getElementById('bkBookTabs');
    if (tabs) {
      var tsig = bookFilter;
      if (tabs.dataset.sig !== tsig) {
        tabs.dataset.sig = tsig;
        tabs.innerHTML = FILTERS.map(function (f) {
          return '<button type="button" class="bk-tab' + (f.id === bookFilter ? ' on' : '') + '" data-filter="' + f.id + '">' + f.label + '</button>';
        }).join('');
      }
    }
    if (!grid) return;
    var list = all.filter(function (it) { return inFilter(it, bookFilter); });
    var gsig = bookFilter + '|' + lv + '|' + list.map(function (it) { return (it.owned ? 1 : 0); }).join('');
    if (!force && grid.dataset.sig === gsig) return;
    grid.dataset.sig = gsig;
    grid.innerHTML = list.map(function (it) { return bookCard(it, lv); }).join('');
  }

  /* ── 화면에 자리 만들기 ───────────────────────────── */
  /* 레벨 줄 하나를 만든다 — 홈은 왼쪽 위, 차고는 화면 폭을 꽉 채우는 긴 줄.
     '도감' 버튼은 이 줄에서 뺐다(차고 헤더의 작은 도감 버튼으로 옮김). */
  function levelStripEl(where) {
    var strip = document.createElement('section');
    strip.className = 'bk-level' + (where === 'garage' ? ' bk-level-wide' : ' bk-level-home');
    strip.setAttribute('data-bk-level', where);
    strip.setAttribute('aria-label', '내 레벨과 칭호');
    strip.innerHTML = '<span class="bk-lv-emoji" aria-hidden="true">🌱</span>'
      + '<div class="bk-lv-body">'
      + '<div class="bk-lv-top"><b class="bk-lv-badge">Lv.1</b>'
      + '<strong class="bk-lv-title">반짝 새싹</strong>'
      + '<span class="bk-lv-xp">⭐ 0 / 3</span></div>'
      + '<div class="bk-lv-bar" aria-hidden="true"><i></i></div>'
      + '<p class="bk-lv-next">별을 모아 칭호를 올려 봐요!</p>'
      + '</div>';
    return strip;
  }
  /* 도감 접기/페기 — 차고 헤더의 '도감 ›' 버튼 하나로 여닫는다.
     2026-12-07 (v0.9.32): 화면을 길게 차지하던 도감 본문을 기본으로 접어 두고 버튼으로만 편다. */
  function bookBtnSync() {
    var btn = document.getElementById('v2BookBtn');
    var bk = document.getElementById('bkBook');
    if (!btn || !bk) return;
    var open = bk.dataset.open === '1' && !bk.hidden;
    btn.textContent = open ? '도감 닫기' : '도감 ›';
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.classList.toggle('is-open', open);
  }
  function setBookOpen(open, scroll) {
    var bk = document.getElementById('bkBook');
    if (!bk) return;
    bk.hidden = !open;
    bk.dataset.open = open ? '1' : '0';
    bookBtnSync();
    if (open && scroll) {
      try { bk.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { try { bk.scrollIntoView(); } catch (e2) {} }
    }
  }
  function openBookFromGarage() {
    var bk = document.getElementById('bkBook');
    if (!bk) return;
    var isOpen = (!bk.hidden && bk.dataset.open === '1');
    setBookOpen(!isOpen, !isOpen);
  }
  function makeLevelStrip() {
    /* 2026-12-08 · 레벨 줄과 도감 버튼은 화면에서 뺐다(아이가 보는 화면을 단순하게).
       레벨 계산(level())은 파츠 잠금 등에서 그대로 쓰므로 함수는 남긴다. */
    hideBookUI();
    return;
    var home = document.getElementById('panelHome');
    var side = home && home.querySelector('.home-side');
    if (side && !home.querySelector('[data-bk-level="home"]')) {
      /* 2026-12-06 · 오른쪽 열 맨 위: 레벨 바 → 오늘 모은 별 → 오늘의 미션 → 이번 주 미션 */
      side.insertBefore(levelStripEl('home'), side.firstChild);
    }
    var garage = document.querySelector('#panelExplore .v2-garage') || document.getElementById('panelExplore');
    if (garage && !garage.querySelector('[data-bk-level="garage"]')) {
      var wide = levelStripEl('garage');
      garage.insertBefore(wide, garage.firstChild);
    } else if (!garage && !makeLevelStrip.retried) {
      /* 차고 화면(#panelExplore)은 byeol-v2.js 가 늦게 만들 수 있다 — 한 번만 다시 시도한다 */
      makeLevelStrip.retried = true;
      window.setTimeout(makeLevelStrip, 600);
    }
    /* 차고 헤더 오른쪽에 작은 '도감' 버튼 — 누르면 차고 안 도감으로 내려간다 */
    var tools = document.querySelector('#panelExplore .v2-garage-tools');
    if (tools && !document.getElementById('v2BookBtn')) {
      var go = document.createElement('button');
      go.type = 'button';
      go.id = 'v2BookBtn';
      go.className = 'v2-book-btn';
      go.textContent = '도감 ›';
      go.setAttribute('aria-label', '별별 도감 열기');
      go.setAttribute('aria-expanded', 'false');
      go.addEventListener('click', openBookFromGarage);
      tools.insertBefore(go, tools.firstChild);
    }
  }

  function makeMissions() {
    /* 2026-12-06 · 오늘의 미션·이번 주 미션은 별 지도 탭 → 홈(메인) 으로 옮겼다.
       (아이가 홈에서 바로 보고 진행하게) 홈 오른쪽 위젯의 '오늘 모은 별' 바로 아래에 넣는다. */
    var host = document.getElementById('panelHome');
    if (!document.getElementById('bkMissions')) {
      var slot = null;
      if (host) {
        slot = host.querySelector('.home-side') || host.querySelector('.home-dash') || host;
      }
      if (slot) {
        var sec = document.createElement('section');
        sec.className = 'card bk-card bk-missions';
        sec.id = 'bkMissions';
        sec.setAttribute('aria-label', '오늘의 미션과 보물상자');
        var stars = slot.querySelector('#homeStars');
        if (stars && stars.parentNode === slot) slot.insertBefore(sec, stars.nextSibling);
        else slot.appendChild(sec);
        sec.addEventListener('click', function (e) {
          var btn = e.target && e.target.closest ? e.target.closest('[data-chest]') : null;
          if (btn) openChest(btn.getAttribute('data-chest'));
        });
      }
    }
    /* 별 지도 탭에 예전 카드가 남아 있으면(캐시된 화면) 홈으로 옮긴다 */
    var old = document.getElementById('bkMissions');
    if (old && host && !host.contains(old)) {
      var side = host.querySelector('.home-side') || host;
      side.appendChild(old);
    }
  }

  function makeLife() {
    var board = document.getElementById('panelBoard');
    if (!board || document.getElementById('bkLife')) return;
    var sec = document.createElement('section');
    sec.className = 'card bk-card bk-life';
    sec.id = 'bkLife';
    sec.setAttribute('aria-label', '생활 출동 미션');
    board.appendChild(sec);
    sec.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!t) return;
      if (t.hasAttribute('data-life-start')) startLife(t.getAttribute('data-life-start'));
      else if (t.hasAttribute('data-life-done')) requestHabit();
      else if (t.hasAttribute('data-life-stop')) stopLife();
      else if (t.hasAttribute('data-life-resume')) resumeLife();
      else if (t.hasAttribute('data-life-fresh')) startLifeFresh(t.getAttribute('data-life-fresh'));
    });
  }

  function makeCapsule() {
    /* 2026-12-07 (v0.9.32) · '캡슐 뽑기'를 소원 쿠폰함(#panelShop)에서 차고(#panelExplore)로 옮겼다.
       차고 꾸미기(.v2-garage) 바로 아래, 별별 도감 위에 놓는다.
       차고 화면이 늦게 생기면 먼저 소원 쿠폰함에 두고, 생긴 뒤 이 함수가 다시 불려 옮긴다. */
    var host = document.getElementById('panelExplore');
    var existing = document.getElementById('bkCapsule');
    if (existing) {
      if (host && !host.contains(existing)) {
        var anchor0 = host.querySelector('.v2-garage');
        if (anchor0 && anchor0.parentNode === host) anchor0.insertAdjacentElement('afterend', existing);
        else host.appendChild(existing);
      }
      return;
    }
    var shop = host || document.getElementById('panelShop');
    if (!shop) return;
    var sec = document.createElement('section');
    sec.className = 'card bk-card bk-capsule';
    sec.id = 'bkCapsule';
    sec.setAttribute('aria-label', t18('kid.book.capAria', '캡슐 뽑기'));
    sec.innerHTML = '<div class="bk-head"><h3>🎁 캡슐 뽑기</h3><span class="bk-sub" id="bkCapsuleSub">모은 친구 0 / 0</span></div>'
      + '<div class="bk-cap-body">'
      + '<div class="bk-cap-stage" id="bkCapStage">'
      + '<div class="bk-cap-ball" aria-hidden="true"><span>⭐</span></div>'
      + '<div class="bk-cap-result" id="bkCapResult" hidden></div>'
      + '</div>'
      + '<div class="bk-cap-info">'
      + '<p class="bk-note">' + t18('kid.book.capNote', '안 나온 친구만 나오는 <b>중복 없는 착한 뽑기</b>예요. 캡슐 티켓 <b>{n}장</b>으로 한 번!', { n: TICKET_COST }) + '</p>'
      + '<p class="bk-cap-ticket" id="bkTicketChip">🎟️ 캡슐 티켓 0장</p>'
      + '<p class="bk-cap-left" id="bkCapLeft">아직 못 만난 친구 0명</p>'
      + '<button type="button" class="btn primary bk-cap-btn" id="bkCapBtn">🎟️ 캡슐 티켓 ' + TICKET_COST + '장으로 뽑기</button>'
      + '<p class="bk-note bk-cap-tip">' + t18('kid.book.capTip', '미션을 다 채우면 보물상자에서 <b>캡슐 티켓</b>을 받아요 (오늘 1장 · 이번 주 2장)') + '</p>'
      + '</div></div>';
    var promise = shop.querySelector('#couponCard') || shop.querySelector('.promise-card');
    var next = document.getElementById('bkBook');
    if (host) {
      var anchor = host.querySelector('.v2-garage');
      if (anchor && anchor.parentNode === host) anchor.insertAdjacentElement('afterend', sec);
      else if (next && next.parentNode === host) host.insertBefore(sec, next);
      else host.appendChild(sec);
    } else {
      if (next && next.parentNode === shop) shop.insertBefore(sec, next);
      else if (promise) shop.insertBefore(sec, promise);
      else shop.appendChild(sec);
      /* 차고가 생기면 다시 불려 그쪽으로 옮겨 간다 */
      window.setTimeout(function () { makeCapsule(); }, 900);
    }
    sec.querySelector('#bkCapBtn').addEventListener('click', drawCapsule);
  }

  function makeBook() {
    /* 2026-12-08 · 별별 도감 화면 제거 */
    hideBookUI();
    return;
    /* 도감은 대원·파츠·경찰차·배경·피규어가 모두 차고와 이어져 차고 탭으로 옮겼다 (v0.9.21)
       (예전에는 소원 쿠폰 탭 맨 아래에 있었다) */
    var shop = document.getElementById('panelExplore') || document.getElementById('panelGarage') ||
      document.getElementById('panelShop');
    if (!shop || document.getElementById('bkBook')) return;
    var sec = document.createElement('section');
    sec.className = 'card bk-card bk-book';
    sec.id = 'bkBook';
    sec.setAttribute('aria-label', '별별 도감');
    sec.innerHTML = '<div class="bk-head"><h3>📖 별별 도감</h3><span class="bk-sub" id="bkBookSub">0 / 0개</span></div>'
      + '<p class="bk-note">만난 친구는 카드가 되고, 아직 못 만난 친구는 그림자로 남아요.</p>'
      + '<div class="bk-book-tabs" id="bkBookTabs" role="tablist" aria-label="도감 종류"></div>'
      + '<div class="bk-book-grid" id="bkBookGrid"></div>';
    /* 2026-12-07 (v0.9.32) · 도감은 기본으로 접어 둔다 — 차고 위 '도감 ›' 버튼으로 연다 */
    sec.hidden = true;
    sec.dataset.open = '0';
    shop.appendChild(sec);
    bookBtnSync();
    sec.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-filter]') : null;
      if (!t) return;
      bookFilter = t.getAttribute('data-filter');
      var tabs = document.getElementById('bkBookTabs');
      if (tabs) tabs.dataset.sig = '';
      renderBook(true);
    });
  }

  function addStyles() {
    if (document.getElementById('bkStyle')) return;
    var css = ''
      + '.bk-card{margin-top:14px;padding:16px 16px 14px}'
      + '.bk-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}'
      + '.bk-head h3{margin:0;font-family:var(--display);font-weight:400;font-size:18px;color:#2c2a49}'
      + '.bk-sub{font-size:11.5px;color:#7b7896;background:#f3f1fc;border-radius:99px;padding:4px 9px;white-space:nowrap}'
      + '.bk-note{margin:2px 0 8px;font-size:12px;color:#7b7896;line-height:1.5}'
      + '.bk-note b{color:#5b4bd6}'
      /* 레벨 스트립 */
      + '.bk-level{display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 14px;border-radius:20px;border:1px solid #e2dbfb;background:linear-gradient(120deg,#efeaff 0%,#fff6e8 62%,#e9f8ff 100%);box-shadow:var(--shadow);position:relative;overflow:hidden}'
      + '.bk-lv-emoji{font-size:30px;line-height:1;width:46px;height:46px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:#ffffffc9;border:1px solid #ffffff;flex:0 0 auto}'
      + '.bk-lv-body{flex:1 1 auto;min-width:0}'
      + '.bk-lv-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}'
      + '.bk-lv-badge{font-family:var(--display);font-weight:400;font-size:12.5px;color:#fff;background:#6a4bf5;border-radius:99px;padding:2px 9px}'
      + '.bk-lv-title{font-family:var(--display);font-weight:400;font-size:16px;color:#332a63}'
      + '.bk-lv-xp{margin-left:auto;font-size:11.5px;color:#7a6b9e;font-weight:700}'
      + '.bk-lv-bar{height:7px;border-radius:99px;background:#ffffffb0;margin:7px 0 4px;overflow:hidden}'
      + '.bk-lv-bar i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#8f6bff,#ffb84d);transition:width .5s ease}'
      + '.bk-lv-next{margin:0;font-size:11.5px;color:#77719a}'
      + '.bk-lv-go{flex:0 0 auto;border:1px solid #d9d1f7;background:#fff;color:#5b4bd6;font-family:var(--display);font-size:12.5px;border-radius:12px;padding:8px 11px;cursor:pointer}'
      + '.bk-lv-go:active{transform:scale(.97)}'
      /* 차고 위쪽: 화면 폭을 꽉 채우는 긴 레벨 줄 */
      + '.bk-level-wide{width:100%;margin:0 0 16px;padding:14px 20px;gap:16px;border-radius:22px}'
      + '.bk-level-wide .bk-lv-emoji{font-size:34px;width:54px;height:54px;border-radius:18px}'
      + '.bk-level-wide .bk-lv-title{font-size:19px}'
      + '.bk-level-wide .bk-lv-badge{font-size:13.5px;padding:3px 11px}'
      + '.bk-level-wide .bk-lv-xp{font-size:13px}'
      + '.bk-level-wide .bk-lv-bar{height:10px;margin:9px 0 5px}'
      + '.bk-level-wide .bk-lv-next{font-size:12.5px}'
      /* 차고 헤더의 작은 도감 버튼 */
      + '.v2-book-btn{flex:0 0 auto;border:1px solid #d9d1f7;background:#fff;color:#5b4bd6;font-family:var(--display);font-size:12px;border-radius:12px;padding:7px 11px;cursor:pointer}'
      + '.v2-book-btn:active{transform:scale(.97)}'
      /* 미션 */
      + '.bk-mlist{display:flex;flex-direction:column;gap:7px}'
      + '.bk-m{display:flex;align-items:center;gap:9px;padding:9px 11px;border-radius:14px;background:#f8f7fd;border:1px solid #efeafa}'
      + '.bk-m.is-done{background:#eefaf3;border-color:#cfeee0}'
      + '.bk-m-ico{font-size:18px;line-height:1;flex:0 0 auto}'
      + '.bk-m-body{flex:1 1 auto;min-width:0}'
      + '.bk-m-body b{display:block;font-size:12.5px;font-weight:700;color:#3b3856;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.bk-m-bar{height:5px;border-radius:99px;background:#e9e5f8;margin-top:5px;overflow:hidden}'
      + '.bk-m-bar i{display:block;height:100%;background:linear-gradient(90deg,#a98bff,#ffc65c);border-radius:inherit;transition:width .4s ease}'
      + '.bk-m.is-done .bk-m-bar i{background:linear-gradient(90deg,#4ecb8d,#9be5bd)}'
      + '.bk-m-count{font-size:11px;color:#807aa2;font-variant-numeric:tabular-nums;flex:0 0 auto}'
      + '.bk-m-check{width:18px;height:18px;border-radius:50%;background:#fff;border:1.5px solid #ddd6f3;color:#22b573;font-size:12px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}'
      + '.bk-m.is-done .bk-m-check{background:#22b573;border-color:#22b573;color:#fff}'
      + '.bk-weekhead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 8px}'
      + '.bk-weekhead h4{margin:0;font-family:var(--display);font-weight:400;font-size:14.5px;color:#463f6b}'
      + '.bk-chest-btn{display:flex;align-items:center;gap:10px;width:100%;margin-top:10px;padding:11px 12px;border-radius:16px;border:1px dashed #d9d2ef;background:#fbfaff;text-align:left;cursor:pointer;color:#4a4566}'
      + '.bk-chest-btn:disabled{opacity:.62;cursor:default}'
      + '.bk-chest-btn.is-ready{border:1px solid #ffcf6e;background:linear-gradient(120deg,#fff8e4,#fff1f8);animation:bkChestPulse 1.8s ease-in-out infinite}'
      + '.bk-chest-btn.is-opened{border-style:solid;border-color:#dceee4;background:#f2fbf6}'
      + '.bk-chest-ico{font-size:22px;line-height:1;flex:0 0 auto}'
      + '.bk-chest-body{flex:1 1 auto;min-width:0}'
      + '.bk-chest-body b{display:block;font-size:12.5px}'
      + '.bk-chest-body small{display:block;font-size:11px;color:#837da4;line-height:1.45}'
      + '.bk-chest-go{font-family:var(--display);font-size:12px;color:#b07800;background:#fff3d4;border-radius:99px;padding:4px 9px;flex:0 0 auto}'
      + '.bk-chest-btn:disabled .bk-chest-go{background:#f1eff8;color:#9490ad}'
      + '.bk-chest-btn.is-opened .bk-chest-go{background:#e4f8ee;color:#1f8f5c}'
      /* 2026-12-06 · 홈으로 옮긴 미션 카드는 홈 위젯 크기에 맞게 조금 더 조밀하게 */
      + '#panelHome .bk-missions{margin:0;padding:12px 14px 10px;border-radius:18px;border:1px solid var(--line);background:var(--card);box-shadow:var(--shadow)}'
      + '#panelHome .bk-missions .bk-head{margin-bottom:8px}'
      + '#panelHome .bk-missions .bk-head h3{font-size:15.5px}'
      + '#panelHome .bk-missions .bk-note{display:none}'
      + '#panelHome .bk-missions .bk-mlist{gap:4px}'
      + '#panelHome .bk-missions .bk-m{padding:4px 8px;gap:5px;border-radius:11px}'
      + '#panelHome .bk-missions .bk-m-ico{font-size:14px}'
      + '#panelHome .bk-missions .bk-m-body b{font-size:10.5px;line-height:1.15}'
      + '#panelHome .bk-missions .bk-m-bar{height:3px;margin-top:2px}'
      + '#panelHome .bk-missions .bk-m-count{font-size:10px}'
      + '#panelHome .bk-missions .bk-m-check{width:14px;height:14px;font-size:9.5px}'
      + '#panelHome .bk-missions .bk-weekhead{margin:6px 0 4px}'
      + '#panelHome .bk-missions .bk-weekhead h4{font-size:12.5px}'
      + '#panelHome .bk-missions .bk-chest-btn{margin-top:4px;padding:5px 9px;border-radius:12px;gap:7px}'
      + '#panelHome .bk-missions .bk-chest-ico{font-size:16px}'
      + '#panelHome .bk-missions .bk-chest-body b{font-size:11px}'
      + '#panelHome .bk-missions .bk-chest-body small{font-size:9.5px;line-height:1.35}'
      + '#panelHome .bk-missions .bk-chest-go{font-size:10px;padding:2px 7px}'
      + '@keyframes bkChestPulse{0%,100%{box-shadow:0 0 0 0 #ffd98a44}50%{box-shadow:0 0 0 5px #ffd98a33}}'
      /* 생활 미션 */
      + '.bk-lifegrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}'
      + '.bk-life-card{display:flex;flex-direction:column;align-items:center;gap:3px;padding:11px 6px 9px;border-radius:16px;background:#f8f7fd;border:1px solid #efeafa;text-align:center}'
      + '.bk-life-emoji{font-size:26px;line-height:1.1}'
      + '.bk-life-card b{font-size:11.5px;color:#3b3856}'
      + '.bk-life-card small{font-size:10px;color:#8a86a4;min-height:1.3em}'
      + '.bk-life-start{margin-top:4px;border:1px solid #d8d0f6;background:#fff;color:#5b4bd6;font-family:var(--display);font-size:11.5px;border-radius:10px;padding:5px 12px;cursor:pointer}'
      + '.bk-life-start:active{transform:scale(.97)}'
      + '.bk-run{padding:12px;border-radius:18px;background:linear-gradient(150deg,#f1edff,#fff8ec);border:1px solid #e3dbfa}'
      + '.bk-run-top{display:flex;align-items:center;gap:10px}'
      + '.bk-run-emoji{font-size:28px;line-height:1}'
      + '.bk-run-copy{min-width:0}'
      + '.bk-run-copy b{display:block;font-family:var(--display);font-weight:400;font-size:15px;color:#3a3268}'
      + '.bk-run-copy small{display:block;font-size:11.5px;color:#7a7398;line-height:1.45}'
      + '.bk-timer{margin:10px 0 6px;font-family:var(--display);font-size:40px;line-height:1;text-align:center;color:#5b4bd6;font-variant-numeric:tabular-nums}'
      + '.bk-tbar{height:9px;border-radius:99px;background:#ffffffb5;overflow:hidden;border:1px solid #e6dff8}'
      + '.bk-tbar i{display:block;height:100%;background:linear-gradient(90deg,#ffb84d,#8f6bff);border-radius:inherit;transition:width .25s linear}'
      + '.bk-run-btns{display:flex;gap:8px;margin-top:11px}'
      + '.bk-run-btns .btn{flex:1 1 0;padding:11px 8px;font-size:13px}'
      + '.bk-done-btn.is-ready{animation:bkDonePulse 1.2s ease-in-out infinite}'
      + '@keyframes bkDonePulse{0%,100%{box-shadow:0 0 0 0 #8a6bff55}50%{box-shadow:0 0 0 6px #8a6bff22}}'
      + '.bk-run-note{text-align:center;margin:8px 0 0}'
      /* 캡슐 */
      + '.bk-cap-body{display:flex;gap:14px;align-items:center;flex-wrap:wrap}'
      + '.bk-cap-stage{position:relative;flex:0 0 132px;width:132px;height:132px;border-radius:26px;background:radial-gradient(circle at 50% 36%,#fff6d9,#efe9ff 62%,#e4f5ff);border:1px solid #e6ddff;display:flex;align-items:center;justify-content:center;overflow:hidden}'
      + '.bk-cap-ball{font-size:54px;line-height:1;filter:drop-shadow(0 8px 12px rgba(106,75,245,.22));transition:transform .3s ease,opacity .3s ease}'
      + '.bk-cap-stage.is-shaking .bk-cap-ball{animation:bkCapShake .28s ease-in-out infinite}'
      + '.bk-cap-stage.is-open .bk-cap-ball{transform:scale(1.5);opacity:0}'
      + '@keyframes bkCapShake{0%,100%{transform:rotate(-9deg) translateY(0)}50%{transform:rotate(9deg) translateY(-5px)}}'
      + '.bk-cap-result{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:6px}'
      + '.bk-cap-result[hidden]{display:none}'
      + '.bk-cap-card{display:flex;flex-direction:column;align-items:center;gap:1px;width:100%;animation:bkPop .55s cubic-bezier(.2,1.4,.5,1)}'
      + '.bk-cap-card img{max-width:78px;max-height:62px;object-fit:contain}'
      + '.bk-cap-emoji{font-size:44px;line-height:1}'
      + '.bk-cap-card b{font-size:10.5px;color:#3a3268;text-align:center;line-height:1.25}'
      + '.bk-cap-card small{font-size:9px;color:#8a82ad;text-align:center}'
      + '@keyframes bkPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}'
      + '.bk-cap-info{flex:1 1 190px;min-width:0}'
      + '.bk-cap-left{margin:0 0 8px;font-size:12.5px;font-weight:700;color:#5b4bd6}'
      + '.bk-cap-ticket{margin:0 0 6px;font-size:12.5px;font-weight:800;color:#b07800;background:#fff6e0;border:1px solid #ffe2a6;border-radius:10px;padding:6px 10px;display:inline-block}'
      + '.bk-cap-btn{width:100%;max-width:380px;min-height:46px;border-radius:14px;font-size:14px}'
      + '.bk-cap-btn.is-complete{background:#e9f9f0;border-color:#bfe9d2;color:#1f8f5c}'
      + '.bk-cap-btn:disabled,.bk-cap-btn[disabled]{background:#f1f5f9;border-color:#cbd5e1;color:#475569;opacity:1}'
      + '.bk-done-btn:disabled,.bk-done-btn[disabled]{background:#f1f5f9;border-color:#cbd5e1;color:#475569;opacity:1}'
      + '.bk-pending{margin:6px 0 8px;font-size:12px;font-weight:700;color:#7a5b00;background:#fff8e6;border:1px solid #ffe2a6;border-radius:10px;padding:7px 10px}'
      + '.bk-cap-btn:disabled:hover,.bk-cap-btn[disabled]:hover{background:#f1f5f9;border-color:#cbd5e1;color:#475569}'
      + '.bk-cap-tip{margin:8px 0 0;font-size:11px;text-align:center}'
      + '.bk-cap-tip b{color:#b07800}'
      /* 도감 */
      + '.bk-book-tabs{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:8px;margin-bottom:4px}'
      + '.bk-tab{flex:0 0 auto;border:1px solid #e6e1f6;background:#fbfaff;color:#6b6690;font-family:var(--display);font-size:11.5px;border-radius:99px;padding:6px 11px;cursor:pointer;white-space:nowrap}'
      + '.bk-tab.on{background:#6a4bf5;border-color:#6a4bf5;color:#fff}'
      + '.bk-book-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}'
      + '.bk-bc{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 5px 7px;border-radius:15px;border:1px solid #eeebf8;background:#fbfaff;cursor:default;min-width:0}'
      + '.bk-bc.is-owned{background:#fffdf6;border-color:#ffe2a6}'
      + '.bk-bc.is-lv{background:#f6f4fd}'
      + '.bk-bc-img{width:100%;height:56px;display:flex;align-items:center;justify-content:center;overflow:hidden}'
      + '.bk-bc-img img{max-width:100%;max-height:56px;object-fit:contain}'
      + '.bk-bc-img img.is-sil{filter:brightness(0);opacity:.18}'
      + '.bk-bc-emoji{font-size:34px;line-height:1}'
      + '.bk-bc-emoji.is-sil{filter:grayscale(1) brightness(1.9);opacity:.28}'
      + '.bk-bc b{font-size:10.5px;color:#46425f;text-align:center;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.bk-bc i{font-style:normal;font-size:9px;color:#9a95b0}'
      + '.bk-bc.is-owned i{color:#b07800;font-weight:700}'
      + '.bk-bc.is-lv i{color:#7a6bb5;font-weight:700}'
      /* 넓은 화면(태블릿) */
      + '@media(min-width:900px){'
      + '.bk-cap-body{flex-wrap:nowrap}'
      + '.bk-cap-stage{flex:0 0 150px;width:150px;height:150px}'
      + '.bk-lifegrid{grid-template-columns:repeat(5,minmax(0,1fr))}'
      + '.bk-book-grid{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}'
      + '.bk-mlist{display:grid;grid-template-columns:1fr;gap:7px}'
      + '}'
      + '@media(max-width:420px){'
      + '.bk-level{padding:11px 12px;gap:9px}'
      + '.bk-lv-emoji{width:40px;height:40px;font-size:25px}'
      + '.bk-lv-title{font-size:14.5px}'
      + '.bk-lv-go{padding:7px 9px;font-size:11.5px}'
      + '.bk-cap-stage{flex:0 0 110px;width:110px;height:110px}'
      + '.bk-book-grid{grid-template-columns:repeat(auto-fill,minmax(88px,1fr))}'
      + '}';
    var st = document.createElement('style');
    st.id = 'bkStyle';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function hideBookUI() {
    var kill = ['[data-bk-level]', '#v2BookBtn', '#bkBook'];
    kill.forEach(function (sel) {
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].hidden = true;
        nodes[i].style.display = 'none';
      }
    });
  }
  function boot() {
    if (booted || !br()) return;
    if (!document.getElementById('panelHome') || !document.getElementById('panelBoard') || !document.getElementById('panelShop')) return;
    booted = true;
    addStyles();
    makeLevelStrip();
    makeMissions();
    makeLife();
    makeCapsule();
    makeBook();
    /* 다른 기기·다른 탭에서 바뀐 기록도 따라간다 */
    window.addEventListener('storage', function (e) {
      if (e.key === 'byeol-tamheomdae-v3' || e.key === 'byeol-v2-child') { try { br().refresh(); } catch (err) {} }
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
    render();
  }

  window.ByeolBook = {
    level: levelInfo,
    render: render,
    note: note,
    openChest: openChest,
    pool: pool,
    reset: function () { lastResult = null; run = null; if (runTimer) { window.clearInterval(runTimer); runTimer = 0; } render(); },
    /* 부모님 폰에서 확인해 준 생활 미션 결과를 지금 바로 반영 */
    applyRemote: function () { return applyHabitDecisions(); }
  };
  /* 2026-12-18(C-1) · 언어를 바꾸면 생활 미션 문구도 새 언어로 다시 그린다 */
  document.addEventListener('byeor:langchange', function () {
    try { renderLife(true); } catch (e) {}
    /* 2026-12-23 · 오늘의 미션 카드도 새 언어로 다시 그린다(홈에 이전 언어가 남지 않게) */
    try { renderMissions(true); } catch (e) {}
  });

  /* 차고 탭(#panelExplore)은 byeol-v2.js 가 만든다 — 그 패널이 생기면 도감을 그 안에 넣고,
     혹시 만들어지지 않으면 3초 뒤에는 나머지 화면이라도 그린다. */
  var waitSince = 0;
  function wait() {
    var ready = br() && document.getElementById('panelHome') &&
      document.getElementById('panelBoard') && document.getElementById('panelShop');
    if (ready) {
      if (document.getElementById('panelExplore')) { boot(); return; }
      if (!waitSince) waitSince = Date.now();
      if (Date.now() - waitSince > 3000) { boot(); return; }
    }
    window.setTimeout(wait, 120);
  }
  wait();
})();
