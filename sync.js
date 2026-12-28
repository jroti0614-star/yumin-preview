/* ══════════════════════════════════════════════════════════════
   별별 탐험대 · 가족 동기화 + 부모 폰 원격 제어 (sync.js)
   ══════════════════════════════════════════════════════════════
   - 로그인 전에는 아무 것도 하지 않습니다. 앱은 예전처럼
     localStorage('byeol-tamheomdae-v3')만으로 100% 동작합니다.
   - 부모 계정(Supabase, 가족 공용 1개)으로 로그인하면 아이 기록(book)과
     부모 설정(settings)을 서버에 올리고, 화면이 떠 있는 동안 10초마다
     내려받아 부모 폰에서 바꾼 값을 적용합니다.
   - 부모 폰은 parent.html 에서 같은 계정으로 들어옵니다.
   - anon key 는 공개되어도 되는 키입니다(RLS로 로그인한 부모 계정만 읽기·쓰기).
     service_role 키는 절대 넣지 않습니다.
   ══════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  /* ── 서버 주소 (배포 시 채움) ────────────────────────────── */
  var SUPABASE_URL = 'https://bwdawpcdqqurfjtdnvux.supabase.co';   /* byeol-family (서울) */
  var SUPABASE_ANON_KEY = 'sb_publishable_owTr_uL0zLT8pmG-3M_Nkg_sH_CjyMS';   /* 공개용 publishable key — RLS로 부모 계정만 접근 */

  var LS_KEY = 'byeol-family-sync-v1';
  /* 예전 공용 가족 행('family')의 주인 — 이 계정만 그 행을 그대로 쓴다 */
  var FAMILY_OWNER_EMAIL = 'thskek11@naver.com';
  var POLL_MS = 10000;
  var PUSH_DELAY = 1500;
  /* 2026-12-06: 태블릿 배경색으로 고를 수 있는 값 (index.html 의 html[data-bg] 와 같다) */
  var BG_THEME_OK = { mint: 1, sky: 1, lavender: 1, cream: 1, peach: 1, white: 1 };

  var DEFAULTS = {
    ytMinutes: 20,          /* 유튜브 키즈 한 번에 보는 시간(분) */
    ytDailySessions: 0,     /* 하루에 볼 수 있는 횟수 (0 = 제한 없음) */
    ytEndAction: 'screen_off', /* 유튜브 키즈 시간이 끝나면: 'screen_off'(화면 끄기) | 'lock'(잠금 화면) | 'home'(공부방 복귀) */
    rewardNeed: 2,          /* 보상을 열려면 오늘 마칠 학습 횟수 */
    dailyCap: 2,            /* 퀴즈로 하루에 모을 수 있는 별 수 (별 지도 붙이기는 제한 없음) */
    lockOn: false,          /* 사용 시간 제한 켜기 */
    lockStart: '21:00',
    lockEnd: '07:00',
    remoteLock: false,      /* 부모가 지금 잠금 */
    /* v0.9.24: 👀 눈 보호(화면 거리 경고) — 기본 켜짐 */
    eyeProtection: true,
    /* v0.9.55: 눈 보호 거리 기준(cm) — 25(가까이)·30(보통)·35(멀리) */
    eyeNearCm: 30,
    /* v0.9.68: 눈 보호 감지 주기(초) — 10·30·60 (기본 10초) */
    eyeIntervalSec: 10,
    /* 2026-12-06: 태블릿 배경색 — 보호자 설정·부모님 폰에서 고른 파스텔 테마 */
    tabletBgTheme: 'mint',
    screenOffAt: 0,         /* 부모가 보낸 '화면 끄기' 시각(epoch ms) — 2분 안의 새 값만 1회 처리 (예전 부모 앱 호환) */
    /* 2026-12-25 · 화면 끄기 요청·결과 분리 — 요청마다 고유 id 로 짝지어 확인한다
       · screenOffReq {id, at} : 부모가 보낸 요청
       · screenOffAck {id, result:'ok'|'fail'|'unsupported', at} : 태블릿이 실제 결과를 돌려보낸 응답 */
    screenOffReq: null,
    screenOffAck: null,
    bonusDate: '',          /* 오늘만 연장한 날짜 */
    bonusMinutes: 0,        /* 오늘만 연장한 시간(분) */
    remoteCommand: null,     /* 부모 폰에서 보낸 1회성 호출 */
    voiceClip: null,          /* 부모가 방금 녹음한 짧은 음성(1회용) */
    voices: null,             /* 저장해 둔 엄마·아빠 목소리 {mom,dad} */
    promises: null,           /* 약속 쿠폰 목표 [{id,emoji,title,needTickets,createdAt,doneAt}] — 필요한 소원 쿠폰 장수 */
    weeklyWish: null,         /* 이번 주 부모가 고른 소원 후보 최대 2개 (+ 소원 쿠폰 카드 1장) */
    slots: null,              /* 부모 폰에서 고른 런처 앱 연결 {hangul,math,lang,library,reward} */
    /* v0.9.21 부모관리 4종 */
    maxVolumePct: 0,          /* 부모님이 정한 최대 볼륨 상한(%) — 0 이면 해제 */
    batteryAlertThresholdPct: 20, /* 로드맵 #13: 저전력 보호자 알림 임계값(%) — 기본 20 */
    blockInstall: false,      /* 새 앱 설치·구매 차단 (기기 소유자일 때만 실제로 걸린다) */
    hiddenApps: null,         /* 런처에서 숨긴 앱 패키지 목록 */
    uninstallReq: null,       /* 부모님이 보낸 앱 제거 요청 {id,pkg,at} — 1회만 처리 */
    pushSubs: null,           /* 부모님 폰 잠금화면 웹 푸시 구독 [{endpoint,keys:{p256dh,auth},at,ua}] */
    /* 2026-12-19 · 보호자 잠금 개편 — 경량 필드 3개(기존 JSON 설정 안에 둔다) */
    guardLockMethod: 'quiz',  /* 태블릿 보호자 잠금 방식: 'quiz'(기본 산수 문제) | 'pin'(앱 자체 4자리 PIN) */
    guardFingerprint: false,  /* '지문으로 열기' 토글(기본 OFF, 안드로이드 BIOMETRIC_STRONG 전용) */
    guardPinResetAt: 0,       /* 부모님 앱의 '태블릿 PIN 초기화' 시각 — 이보다 오래된 PIN은 태블릿이 지운다 */
    /* 2026-12-28 · 무료 기본판·추후 확장 자리 확보 (기존 기능은 잠그지 않는다) */
    plan: 'free',
    /* 2026-12-28 · BYO BLE 비콘 설정 자리 (Phase 1 웹 규격 — 기본 OFF, UI·스캔 없음)
       부모가 씀. 원본 UUID·major·minor는 저장하지 않고 idHash(22자)만 둔다.
       deviceName 은 광고 패킷에 실려 올 때만 표시용으로 보관하고 매칭에는 쓰지 않는다. */
    beacon: {
      enabled: false,          /* '비콘 기능 활성화' 토글 — 기본 OFF */
      idHash: '',              /* 등록한 비콘 해시 — base64url 22자만 허용 */
      deviceName: '',          /* 광고 패킷의 deviceName (표시 전용 · ≤ 32자) */
      label: '',               /* 부모가 붙이는 별명 (≤ 20자) */
      pairedAt: 0,             /* 비콘 등록 시각 (epoch ms) */
      consentAt: 0,            /* 만 14세 미만 법정대리인(부모) 동의 시각 (epoch ms) */
      consentVersion: '',      /* 동의서 버전 */
      awayMin: 30,             /* 외출 인정 최소 시간(분) — 10~120 */
      returnNudgeMin: 20,      /* '나 왔어!' 재알림(분) — 10/20/30 (초안 제안) */
      departureOn: true,       /* 일정 연동 출발 지연 알림 사용 */
      departures: [],          /* 출발 일정 최대 8개 [{id,label,time,days,date,enabled}] */
      magicOn: false,          /* 마법 열쇠 / 근접 인사 — 기본 OFF */
      quietStart: '22:00',     /* 알림 무발송 시작 — 사용자 방해금지 22:00~07:00 */
      quietEnd: '07:00',
      muteDate: '',            /* '오늘만 끄기' 날짜 (YYYY-MM-DD) */
      updatedAt: 0
    }
  };

  /* ── 부모 폰과 주고받는 새 설정값 다듬기 ─────────────────── */
  function cleanClip(v) {
    if (!v || typeof v !== 'object') return null;
    var d = typeof v.data === 'string' ? v.data : '';
    if (!d || d.length > 200000) return null;
    if (!/^data:audio\/(?:webm|mp4|ogg|mpeg|aac|m4a|x-m4a)(?:;[^,]*)?;base64,/.test(d)) return null;
    return {
      data: d,
      type: String(v.type || 'audio/webm').slice(0, 48),
      duration: Math.min(8, Math.max(0, num(v.duration, 0))),
      updatedAt: num(v.updatedAt, 0)
    };
  }
  function normalizeVoices(v) {
    var out = { mom: null, dad: null };
    if (v && typeof v === 'object') {
      out.mom = cleanClip(v.mom);
      out.dad = cleanClip(v.dad);
    }
    return out;
  }
  /* 필요한 소원 쿠폰 장수 — 새 기록은 p.needTickets, 예전 별 목표(p.need)는 장수로 바꾼다 */
  function promiseNeedTickets(p) {
    var n = num(p && p.needTickets, 0);
    if (n <= 0) { var old = num(p && p.need, 0); n = old >= 20 ? 2 : 1; }
    return Math.min(10, Math.max(1, Math.round(n)));
  }
  function normalizePromises(list) {
    if (!Array.isArray(list)) return [];
    var out = [], seen = {};
    for (var i = 0; i < list.length && out.length < 8; i++) {
      var p = list[i];
      if (!p || typeof p !== 'object') continue;
      var id = String(p.id || '').slice(0, 40);
      var title = String(p.title || '').slice(0, 40);
      if (!id || !title || seen[id]) continue;
      seen[id] = 1;
      out.push({
        id: id,
        emoji: String(p.emoji || '🎁').slice(0, 12),
        title: title,
        needTickets: promiseNeedTickets(p),
        createdAt: num(p.createdAt, 0),
        doneAt: num(p.doneAt, 0),
        doneCount: Math.min(99, Math.max(0, Math.round(num(p.doneCount, 0))))
      });
    }
    return out;
  }
  function normalizeSlots(s) {
    if (!s || typeof s !== 'object') return null;
    var out = {}, any = false;
    ['hangul', 'math', 'lang', 'library', 'reward'].forEach(function (k) {
      var v = s[k];
      if (!v || typeof v !== 'object') return;
      var name = String(v.name || '').slice(0, 24), pkg = String(v.pkg || '').slice(0, 80);
      /* 빈 칸도 그대로 담는다 — 부모님이 연결을 해제한 것이 태블릿에 전달되게 */
      out[k] = { name: name, pkg: pkg };
      any = true;
    });
    return any ? out : null;
  }

  /* ── 비콘 설정(settings.beacon) 정규화 — Phase 1 웹 규격 ──────
     부모 화면에 노출하지 않고 값만 안전하게 보관한다. 잘못된 모양은 기본값으로 되돌린다. */
  var BEACON_HASH_RE = /^[A-Za-z0-9_-]{22}$/;   /* base64url(sha256) 앞 22자 — 원본 UUID 불허 */
  var HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  function beaconText(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);
  }
  function normalizeBeacon(b) {
    var d = DEFAULTS.beacon;
    var out = {
      enabled: false,
      idHash: '',
      deviceName: '',
      label: '',
      pairedAt: 0,
      consentAt: 0,
      consentVersion: '',
      awayMin: d.awayMin,
      returnNudgeMin: d.returnNudgeMin,
      departureOn: d.departureOn,
      departures: [],
      magicOn: false,
      quietStart: d.quietStart,
      quietEnd: d.quietEnd,
      muteDate: '',
      updatedAt: 0
    };
    if (!b || typeof b !== 'object' || Array.isArray(b)) return out;
    out.enabled = b.enabled === true;
    /* 해시만 허용 — 원본 UUID 문자열·긴 문자열·숫자·배열 등은 버린다 */
    out.idHash = (typeof b.idHash === 'string' && BEACON_HASH_RE.test(b.idHash)) ? b.idHash : '';
    out.deviceName = beaconText(b.deviceName, 32);
    out.label = beaconText(b.label, 20);
    out.pairedAt = Math.max(0, Math.round(num(b.pairedAt, 0)));
    out.consentAt = Math.max(0, Math.round(num(b.consentAt, 0)));
    out.consentVersion = beaconText(b.consentVersion, 20);
    out.awayMin = Math.min(120, Math.max(10, Math.round(num(b.awayMin, d.awayMin))));
    var rn = Math.round(num(b.returnNudgeMin, d.returnNudgeMin));
    out.returnNudgeMin = (rn === 10 || rn === 20 || rn === 30) ? rn : d.returnNudgeMin;
    out.departureOn = b.departureOn !== false;
    if (Array.isArray(b.departures)) {
      var seen = {}, list = b.departures;
      for (var i = 0; i < list.length && out.departures.length < 8; i++) {
        var it = list[i];
        if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
        var time = (typeof it.time === 'string' && HM_RE.test(it.time)) ? it.time : '';
        var date = (typeof it.date === 'string' && DATE_RE.test(it.date)) ? it.date : '';
        var days = [];
        if (Array.isArray(it.days)) {
          for (var j = 0; j < it.days.length && days.length < 7; j++) {
            var dy = Math.round(Number(it.days[j]));
            if (!isFinite(dy) || dy < 0 || dy > 6) continue;
            if (days.indexOf(dy) < 0) days.push(dy);
          }
          days.sort(function (x, y) { return x - y; });
        }
        if (!time || (!days.length && !date)) continue;   /* 시각·요일·날짜가 없으면 쓸 수 없는 일정 */
        var id = beaconText(it.id, 24).replace(/[^A-Za-z0-9_-]/g, '');
        if (!id) id = 'd' + (out.departures.length + 1);
        if (seen[id]) continue;
        seen[id] = 1;
        out.departures.push({
          id: id, label: beaconText(it.label, 20), time: time, days: days, date: date,
          enabled: it.enabled !== false
        });
      }
    }
    out.magicOn = b.magicOn === true;
    out.quietStart = (typeof b.quietStart === 'string' && HM_RE.test(b.quietStart)) ? b.quietStart : d.quietStart;
    out.quietEnd = (typeof b.quietEnd === 'string' && HM_RE.test(b.quietEnd)) ? b.quietEnd : d.quietEnd;
    out.muteDate = (typeof b.muteDate === 'string' && DATE_RE.test(b.muteDate)) ? b.muteDate : '';
    out.updatedAt = Math.max(0, Math.round(num(b.updatedAt, 0)));
    return out;
  }

  /* 부모님이 런처에서 숨긴 앱 목록 (패키지 이름) */
  function normalizeHiddenApps(list) {
    if (!Array.isArray(list)) return [];
    var out = [], seen = {};
    for (var i = 0; i < list.length && out.length < 80; i++) {
      var pkg = String(list[i] == null ? '' : list[i]).trim().slice(0, 80);
      if (!pkg || seen[pkg]) continue;
      seen[pkg] = 1;
      out.push(pkg);
    }
    return out;
  }

  function p2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }
  function nowMs() { return Date.now(); }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function omitT(o) {
    if (!o || typeof o !== 'object') return o;
    var c = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && k !== 't') c[k] = o[k];
    return c;
  }

  /* ── 저장된 연결 정보 ───────────────────────────────────── */
  var cfg = { url: '', anonKey: '', email: '', session: null, lastSync: 0, settings: null, settingsT: 0, bookT: 0, familyId: '', expired: false };
  (function loadCfg() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(LS_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (typeof o.url === 'string') cfg.url = o.url;
      if (typeof o.anonKey === 'string') cfg.anonKey = o.anonKey;
      if (typeof o.email === 'string') cfg.email = o.email;
      if (o.session && typeof o.session === 'object') cfg.session = o.session;
      if (typeof o.lastSync === 'number') cfg.lastSync = o.lastSync;
      if (o.settings && typeof o.settings === 'object') cfg.settings = o.settings;
      if (typeof o.settingsT === 'number') cfg.settingsT = o.settingsT;
      if (typeof o.bookT === 'number') cfg.bookT = o.bookT;
      if (typeof o.familyId === 'string') cfg.familyId = o.familyId;
      if (o.expired === true) cfg.expired = true;
    } catch (e) { /* 저장본이 깨졌으면 로그인 전 상태로 시작 */ }
  })();

  function saveCfg() {
    try {
      global.localStorage.setItem(LS_KEY, JSON.stringify({
        url: cfg.url, anonKey: cfg.anonKey, email: cfg.email,
        session: cfg.session, lastSync: cfg.lastSync,
        settings: cfg.settings, settingsT: cfg.settingsT, bookT: cfg.bookT,
        familyId: cfg.familyId, expired: !!cfg.expired
      }));
    } catch (e) { /* 저장 실패해도 이번 실행은 계속 */ }
  }

  function endpoint() { return (cfg.url || SUPABASE_URL || '').replace(/\/+$/, ''); }
  function anonKey() { return cfg.anonKey || SUPABASE_ANON_KEY || ''; }
  function signedIn() { return !!(cfg.session && cfg.session.access_token && endpoint() && anonKey()); }

  /* ── 이 계정의 가족 행 id ──────────────────────────────────
     처음 화면에서 로그인한 계정 하나로 태블릿과 부모 폰이 같이 쓴다.
     · 부모 계정(thskek11@naver.com)은 예전 공용 행 'family' 그대로 (기존 기록 보존)
     · 카카오·구글·새 이메일 계정은 자기 계정 uid 를 행 id 로 쓴다
       (RLS: id = auth.uid()::text 인 자기 행만 읽고 쓰기). */
  function sessionUser() { return (cfg.session && cfg.session.user) || null; }
  function isFamilyOwner(u) {
    var em = String((u && u.email) || cfg.email || '').trim().toLowerCase();
    return em === FAMILY_OWNER_EMAIL;
  }
  function getFamilyId() {
    var u = sessionUser();
    if (isFamilyOwner(u)) return 'family';
    return (u && u.id) ? String(u.id) : '';
  }

  /* 다른 계정으로 바꿔 로그인하면 앞 계정의 설정·시각 캐시를 물려주지 않는다. */
  function syncAccountScope() {
    var fid = getFamilyId();
    if (!fid) return '';
    if (cfg.familyId && cfg.familyId !== fid) {
      cfg.settings = null;
      cfg.settingsT = 0;
      cfg.bookT = 0;
      cfg.lastSync = 0;
      state.lastSync = 0;
    }
    cfg.familyId = fid;
    saveCfg();
    return fid;
  }

  /* ── HTTP ──────────────────────────────────────────────── */
  function headers(extra) {
    var h = { 'apikey': anonKey(), 'Content-Type': 'application/json' };
    if (cfg.session && cfg.session.access_token) h['Authorization'] = 'Bearer ' + cfg.session.access_token;
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
    return h;
  }

  function request(method, path, body, extra, opts) {
    var url = endpoint() + path;
    var opt = { method: method, headers: headers(extra), cache: 'no-store' };
    if (opts && opts.keepalive) opt.keepalive = true;   /* 화면이 꺼진 직후에도 요청이 끊기지 않게 */
    if (body !== undefined && body !== null) opt.body = JSON.stringify(body);
    return fetch(url, opt).then(function (res) {
      return res.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = t; }
        if (!res.ok) {
          var err = new Error('HTTP ' + res.status);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  /* ══ 텔레메트리 (2026-12-18 · web-build 20261218-03) ═══════════════════
     클릭·오류·세션·핵심 흐름을 app_telemetry 테이블에 가볍게 남긴다.
     · 로그인 세션(access_token)이 있을 때만 전송하고, 실패해도 조용히 버린다 —
       앱 동작에는 절대 영향을 주지 않는다.
     · 개인정보(아이 이름·사진·입력 원문 등)는 meta 에 넣지 않는다.
     · 서버 RLS: INSERT 만 authenticated 허용, SELECT/UPDATE/DELETE 차단.
       읽기는 비공개 미니앱(byeol-analytics) 백엔드만 한다. */
  var WEB_BUILD = '20261218-03';
  var TEL_TYPE_OK = { click: 1, error: 1, session: 1, feature: 1 };
  var TEL = { device: '', sessionSent: false, last: {} };

  function telDeviceId() {
    if (TEL.device) return TEL.device;
    var id = '';
    try { id = global.localStorage.getItem('byeol-device-id') || ''; } catch (e) {}
    if (!id || !/^[A-Za-z0-9._-]{8,64}$/.test(id)) {
      try {
        if (global.crypto && typeof global.crypto.randomUUID === 'function') id = global.crypto.randomUUID();
      } catch (e) {}
      if (!id) id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      try { global.localStorage.setItem('byeol-device-id', id); } catch (e) {}
    }
    TEL.device = String(id).slice(0, 64);
    return TEL.device;
  }

  function telAppVersion() {
    try {
      var b = global.YuminLauncherBridge;
      if (!b || typeof b.getAppInfo !== 'function') return '';
      var raw = b.getAppInfo();
      var info = (typeof raw === 'string') ? JSON.parse(raw) : raw;
      var name = info && info.versionName ? String(info.versionName).trim() : '';
      return name ? name.slice(0, 16) : '';
    } catch (e) { return ''; }
  }

  function telCleanMeta(meta) {
    if (!meta || typeof meta !== 'object') return null;
    var out = {}, n = 0;
    for (var k in meta) {
      if (!Object.prototype.hasOwnProperty.call(meta, k)) continue;
      if (++n > 12) break;
      var key = String(k).slice(0, 24);
      var v = meta[k];
      if (v == null) continue;
      if (typeof v === 'number') { if (isFinite(v)) out[key] = v; }
      else if (typeof v === 'boolean') out[key] = v;
      else out[key] = String(v).slice(0, 180);
    }
    var keys = Object.keys(out);
    if (!keys.length) return null;
    var json = JSON.stringify(out);
    if (json.length > 1800) return null;
    return out;
  }

  /* type: 'click' | 'error' | 'session' | 'feature' */
  function byeolTrack(type, name, meta) {
    try {
      if (!signedIn()) return false;
      type = String(type || '');
      if (!TEL_TYPE_OK[type]) return false;
      name = String(name || '').trim().slice(0, 80);
      if (!name) return false;
      var now = nowMs();
      var lk = type + ':' + name;
      if (TEL.last[lk] && now - TEL.last[lk] < 200) return false;   /* 같은 이벤트 연타 방지 */
      TEL.last[lk] = now;
      var u = sessionUser();
      var row = {
        family_id: getFamilyId() || null,
        user_id: (u && u.id) ? String(u.id) : null,
        device_id: telDeviceId(),
        surface: 'child',
        event_type: type,
        event_name: name,
        app_version: telAppVersion() || null,
        web_build: WEB_BUILD,
        meta: telCleanMeta(meta)
      };
      var h = {
        'apikey': anonKey(),
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.session.access_token,
        'Prefer': 'return=minimal'
      };
      /* 실패는 조용히 무시 — 오류 이벤트도 재귀적으로 만들지 않는다 */
      fetch(endpoint() + '/rest/v1/app_telemetry', {
        method: 'POST', headers: h, body: JSON.stringify(row),
        keepalive: true, cache: 'no-store'
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  function telSessionMeta() {
    var out = { page: 'index' };
    try { out.lang = String(global.navigator.language || '').slice(0, 12); } catch (e) {}
    try {
      out.standalone = !!(global.matchMedia && global.matchMedia('(display-mode: standalone)').matches);
      out.w = global.innerWidth || 0; out.h = global.innerHeight || 0;
    } catch (e) {}
    var v = telAppVersion(); if (v) out.app = v;
    return out;
  }

  /* 앱 진입(페이지 로드)마다 한 번 — emit 이 여러 번 불려도 중복 전송하지 않는다 */
  function telMaybeSession() {
    if (TEL.sessionSent || !signedIn()) return;
    TEL.sessionSent = true;
    byeolTrack('session', 'app_open', telSessionMeta());
  }

  /* 잡히지 않은 스크립트 오류·프라미스 거절을 오류 로그로 남긴다(짧은 요약만) */
  function telErrText(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 200);
  }
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('error', function (ev) {
      try {
        if (!ev || (ev.target && ev.target !== global)) return;   /* 리소스 로드 실패는 건너뛴다 */
        var file = String(ev.filename || '').split('/').pop().split('?')[0].slice(0, 40);
        byeolTrack('error', 'js_error', {
          msg: telErrText(ev.message || 'script error'),
          at: file + ':' + (ev.lineno || 0) + ':' + (ev.colno || 0)
        });
      } catch (e) {}
    });
    global.addEventListener('unhandledrejection', function (ev) {
      try {
        var r = ev && ev.reason;
        var msg = (r && (r.message || r.msg)) || r || '';
        byeolTrack('error', 'promise_error', { msg: telErrText(msg) });
      } catch (e) {}
    });
  }

  /* ── 세션 만료와 일시 장애 구분 ─────────────────────────────
     · 서버가 토큰을 거절한 경우(HTTP 400/401/403)에만 세션을 지우고 '만료'로 본다.
     · 와이파이 순단(fetch 실패)이나 5xx 서버 오류는 세션을 그대로 두고
       인터넷 오류로 알린 뒤 다음 동기화에서 저절로 이어 간다. */
  function httpStatus(e) { return (e && typeof e.status === 'number') ? e.status : 0; }
  function tokenRejected(e) {
    var st = httpStatus(e);
    return st === 400 || st === 401 || st === 403;
  }
  /* 세션이 만료됐다 — 이 오류만 로그아웃(세션 삭제)으로 이어진다 */
  function expiredError(msg) {
    return Object.assign(new Error(msg || '로그인이 만료됐어요'), { code: 'signed_out', status: 401, expired: true });
  }
  /* 로그인은 그대로인데 이번 동기화만 실패했다(인터넷·서버 장애) */
  function offlineError(cause) {
    return Object.assign(new Error('동기화하지 못했어요 (오프라인이면 이따 다시)'),
      { code: 'offline', status: httpStatus(cause), cause: cause });
  }

  /* ── 로그인/세션 ────────────────────────────────────────── */
  function setSession(tok) {
    cfg.session = tok ? {
      access_token: tok.access_token,
      refresh_token: tok.refresh_token,
      expires_at: nowMs() + (num(tok.expires_in, 3600) * 1000) - 30000,
      user: tok.user ? userRow(tok.user) : null
    } : null;
    if (tok) cfg.expired = false;   /* 새 세션을 받았으니 만료 표시를 지운다 */
    saveCfg();
  }

  /* 서버가 토큰을 거절했을 때: 기기의 세션을 지우고 '만료' 표시를 남긴다 */
  function dropExpiredSession() {
    cfg.session = null;
    cfg.expired = true;
    state.error = '로그인이 만료됐어요';
    saveCfg();
    emit();
  }

  /* 세션에 담아 둘 사용자 정보 — 이메일·이름·가입 경로(카카오/이메일) */
  function userRow(u) {
    if (!u || typeof u !== 'object') return null;
    var meta = u.user_metadata || {};
    var appm = u.app_metadata || {};
    var idn = (u.identities && u.identities[0]) || {};
    return {
      id: u.id || '',
      email: u.email || '',
      name: meta.name || meta.nickname || meta.full_name || meta.preferred_username || '',
      provider: providerKey(appm.provider || idn.provider || 'email')
    };
  }

  function signIn(email, password) {
    return request('POST', '/auth/v1/token?grant_type=password', { email: email, password: password })
      .then(function (tok) {
        if (!tok || !tok.access_token) throw new Error('로그인 응답이 비어 있어요');
        setSession(tok);
        if (tok.user && tok.user.email) cfg.email = tok.user.email;
        saveCfg();
        syncAccountScope();
        emit();
        startPolling();      /* 로그인한 뒤부터 60초마다 부모 설정을 확인한다 */
        return syncNow(true).then(function (ok) { loadFamCode(); return ok; });
      });
  }

  /* ── 앱 계정: 이메일 회원가입 · 카카오 로그인 ──────────── */
  /* 로그인한 사람이 누구인지(이메일·이름·가입 경로) 알려 준다. */
  function account() {
    var u = (cfg.session && cfg.session.user) || null;
    return {
      signedIn: signedIn(),
      email: (u && u.email) || cfg.email || '',
      name: (u && u.name) || '',
      provider: (u && u.provider) || '',
      expired: !signedIn() && !!cfg.expired
    };
  }

  /* 서버에서 사용자 정보(이메일·카카오 닉네임)를 다시 받아 세션에 채운다.
     opts.rethrow: 일시 장애(인터넷·5xx)를 삼키지 않고 그대로 알려 준다(동기화 쪽에서 씀). */
  function loadUser(opts) {
    if (!signedIn()) return Promise.resolve(null);
    return request('GET', '/auth/v1/user')
      .then(function (u) {
        if (u && cfg.session) {
          cfg.session.user = userRow(u);
          if (u.email) cfg.email = u.email;
          syncAccountScope();
          saveCfg(); emit();
        }
        return u;
      })
      .catch(function (e) {
        /* 동기화 쪽(rethrow)에서만 알리고, 그 밖(처음 켜질 때 등)은 예전처럼 조용히 넘긴다
           — 토큰 거절은 만료로, 나머지(인터넷·서버 장애)는 이번만 실패로 처리한다 */
        if (opts && opts.rethrow) {
          throw tokenRejected(e) ? expiredError('계정 정보를 읽지 못했어요') : offlineError(e);
        }
        return null;
      });
  }

  /* 이메일 회원가입. 메일 확인이 켜져 있으면 세션 없이 { needsConfirm: true } 를 돌려준다. */
  function signUp(email, password) {
    var em = String(email || '').trim();
    var pw = String(password || '');
    if (!em || !pw) return Promise.reject(Object.assign(new Error('이메일과 비밀번호를 넣어 주세요'), { code: 'empty' }));
    if (pw.length < 6) return Promise.reject(Object.assign(new Error('비밀번호는 6자 이상으로 정해 주세요'), { code: 'weak_password' }));
    return request('POST', '/auth/v1/signup', { email: em, password: pw })
      .then(function (res) {
        var tok = res && res.access_token ? res : (res && res.session ? res.session : null);
        if (tok && tok.access_token) {
          setSession(tok);
          if (tok.user) cfg.email = tok.user.email || em;
          saveCfg(); emit(); startPolling();
          return { signedIn: true, email: cfg.email };
        }
        return { signedIn: false, needsConfirm: true, email: em };
      });
  }

  /*
   * 카카오 로그인 — 카카오 계정 화면으로 보냈다가 이 페이지로 되돌아온다.
   * Supabase 기본 Kakao 제공자는 account_email 동의항목까지 요청하는데,
   * 개인 개발자 앱은 그 항목 권한이 없어 KOE205 로 막힌다. 그래서 닉네임만 받는
   * 카카오 OpenID Connect 를 Supabase 커스텀 제공자(custom:kakao-oidc)로 붙여 쓴다.
   */
  var KAKAO_PROVIDER = 'custom:kakao-oidc';
  function signInWithKakao(redirectTo) { return signInWithProvider(KAKAO_PROVIDER, redirectTo); }

  /* 제공자 이름을 화면에 쓸 짧은 이름으로 (custom:kakao-oidc → kakao) */
  function providerKey(p) {
    var v = String(p || '');
    if (v.indexOf('kakao') >= 0) return 'kakao';
    if (v.indexOf('google') >= 0) return 'google';
    return v || 'email';
  }

  /* 구글 등 다른 제공자도 같은 방식(Supabase authorize → 돌아오기)으로 처리한다. */
  var PENDING_PROVIDER_KEY = 'byeol-oauth-provider';
  function signInWithProvider(provider, redirectTo) {
    if (!endpoint() || !anonKey()) return Promise.reject(Object.assign(new Error('서버 주소가 설정되지 않았어요'), { code: 'no_endpoint' }));
    var back = redirectTo;
    if (!back && typeof location !== 'undefined') back = location.origin + location.pathname + location.search;
    try { global.localStorage.setItem(PENDING_PROVIDER_KEY, String(provider || '')); } catch (e) {}
    var url = endpoint() + '/auth/v1/authorize?provider=' + encodeURIComponent(String(provider || ''))
      + '&redirect_to=' + encodeURIComponent(back || '');
    if (typeof location !== 'undefined') { location.assign(url); return Promise.resolve(true); }
    return Promise.reject(new Error('브라우저에서만 로그인할 수 있어요'));
  }

  /*
   * 카카오 로그인에서 돌아온 주소(#access_token=… 또는 ?error=…)를 세션으로 옮기고
   * 주소창의 토큰은 지운다. 페이지 스크립트가 돌기 전에 한 번 실행된다.
   */
  var oauthResult = null;
  function captureOAuth() {
    if (typeof location === 'undefined') return null;
    var hash = location.hash || '';
    var search = location.search || '';
    var fromHash = hash.indexOf('access_token=') >= 0 || hash.indexOf('error=') >= 0;
    var fromSearch = search.indexOf('access_token=') >= 0 || search.indexOf('error=') >= 0 || search.indexOf('code=') >= 0;
    if (!fromHash && !fromSearch) return null;
    var raw = fromHash ? hash.replace(/^#/, '') : search.replace(/^\?/, '');
    var p = {};
    raw.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      var v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      p[k] = v;
    });
    /* 주소창에서 토큰을 지운다 (뒤로가기 기록에도 남기지 않는다) */
    try {
      var clean = location.pathname + (fromSearch ? '' : '');
      if (history && typeof history.replaceState === 'function') history.replaceState(null, '', clean);
    } catch (e) { /* 주소를 못 지워도 로그인은 계속 */ }
    if (p.error) {
      oauthResult = { ok: false, error: p.error_description || p.error };
      return oauthResult;
    }
    if (p.access_token) {
      setSession({
        access_token: p.access_token,
        refresh_token: p.refresh_token,
        expires_in: num(parseInt(p.expires_in, 10), 3600),
        token_type: p.token_type
      });
      var pending = '';
      try { pending = global.localStorage.getItem(PENDING_PROVIDER_KEY) || ''; } catch (e) {}
      try { global.localStorage.removeItem(PENDING_PROVIDER_KEY); } catch (e) {}
      oauthResult = { ok: true, provider: providerKey(pending || 'kakao') };
      loadUser().then(syncAccountScope);
      return oauthResult;
    }
    oauthResult = { ok: false, error: '로그인 결과를 읽지 못했어요' };
    return oauthResult;
  }
  /* 로그인 화면이 한 번만 읽어 가도록 결과를 넘겨준다 */
  function takeOAuthResult() { var r = oauthResult; oauthResult = null; return r; }

  function changePassword(password) {
    if (typeof password !== 'string' || password.length < 8) {
      return Promise.reject(new Error('새 비밀번호는 8자 이상이어야 해요'));
    }
    return ensureToken().then(function () {
      return request('PUT', '/auth/v1/user', { password: password });
    });
  }

  /* 앱(네이티브)이 먼저 새 열쇠를 받아 왔으면 그것을 먼저 쓴다.
     앱의 감시 서비스는 화면이 뒤에 있는 동안에도 하트비트를 보내려고 만료 직전에 열쇠를 새로 받는다.
     그때 웹이 예전 refresh_token 으로 또 받으면 두 갈래로 갈라져 한쪽 로그인이 끊길 수 있어,
     웹은 새로 받기 전에 항상 앱이 받아 둔 열쇠를 먼저 확인한다.

     2026-12-15 · 태블릿 로그인 풀림 수정:
     태블릿이 밤새 잠들면 앱이 받아 둔 열쇠의 만료 시각도 이미 지나 있다. 예전에는 그때
     false 로 돌아가며 새 refresh_token 까지 함께 버렸고, 웹은 앱이 이미 써 버린 옛
     refresh_token 으로 갱신을 시도해 400(이미 쓴 토큰)을 받고 로그아웃됐다. 그래서
       · 앱 열쇠가 지금 것보다 새롭기만 하면 refresh_token 은 만료 여부와 상관없이 이어받고,
       · 그 access_token 이 아직 살아 있으면 그대로 쓰고('live'),
       · 이미 만료됐으면 만료 시각을 실제(과거) 값으로 두어 곧바로 서버 갱신으로 넘긴다('stale').
     돌려주는 값: 'live' | 'stale' | false */
  function adoptTokenSet(t) {
    if (!t || !t.access_token || !cfg.session) return false;
    var theirs = num(t.expires_at, 0);
    if (theirs <= num(cfg.session.expires_at, 0) + 5000) return false;   /* 지금 것보다 새롭지 않다 */
    cfg.session = {
      /* 만료된 access_token 을 살아 있는 것처럼 부풀리지 않는다 — 만료 시각은 넘겨받은 값 그대로 */
      access_token: String(t.access_token),
      refresh_token: String(t.refresh_token || cfg.session.refresh_token || ''),
      expires_at: theirs,
      user: cfg.session.user || null
    };
    cfg.expired = false;   /* 이어받을 열쇠가 있으니 '만료' 표시를 지운다 */
    saveCfg();
    return theirs > nowMs() + 30000 ? 'live' : 'stale';
  }

  /* 앱이 받아 둔 열쇠(문자열 또는 객체). 없거나 앱이 아니면 null */
  function nativeTokenSet() {
    try {
      if (typeof window === 'undefined') return null;
      var bridge = window.YuminLauncherBridge;
      if (!bridge || typeof bridge.familyWatchTokens !== 'function') return null;
      var raw = bridge.familyWatchTokens();
      var t = typeof raw === 'string' ? JSON.parse(raw || 'null') : raw;
      return t && t.access_token ? t : null;
    } catch (e) { return null; }
  }

  /* 앱이 받아 둔 열쇠가 지금 것보다 새로우면 채택한다.
     true  = 아직 살아 있는 열쇠를 그대로 쓴다(네트워크 갱신 불필요)
     false = 채택할 것이 없거나, 앱 열쇠가 이미 만료됐다.
             만료된 경우에도 새 refresh_token 은 adoptTokenSet 이 이미 세션에 넣어 두었다. */
  function adoptNativeTokens() {
    return adoptTokenSet(nativeTokenSet()) === 'live';
  }

  /* 웹이 새 열쇠를 받았으니 앱(감시 서비스)에도 알린다 — 두 곳이 같은 열쇠를 쓰게.
     index.html 이 이 신호를 받아 setFamilyWatch 로 최신 열쇠를 넘긴다.
     (앱이 옛 refresh_token 을 들고 있다가 갱신에 실패하는 일을 막는다) */
  function announceTokens() {
    try {
      if (typeof document === 'undefined' || !document.dispatchEvent) return;
      var Ev = (typeof window !== 'undefined' && window.CustomEvent)
        || (typeof CustomEvent !== 'undefined' ? CustomEvent : null);
      if (!Ev) return;
      document.dispatchEvent(new Ev('byeol:session-tokens'));
    } catch (e) { /* 알리지 못해도 로그인은 계속 */ }
  }

  function refreshOnce(rt) {
    var prevUser = cfg.session ? cfg.session.user : null;
    return request('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: rt })
      .then(function (tok) {
        if (!tok || !tok.access_token) throw new Error('세션을 이어 가지 못했어요');
        setSession(tok);
        /* 응답에 사용자 정보가 없어도 보던 계정을 잃지 않게 (가족 행 id 가 비면 동기화가 멈춘다) */
        if (cfg.session && !cfg.session.user && prevUser) { cfg.session.user = prevUser; saveCfg(); }
        announceTokens();
        return tok;
      });
  }

  function refreshSession() {
    if (adoptNativeTokens()) return Promise.resolve(cfg.session);
    if (!cfg.session || !cfg.session.refresh_token) return Promise.reject(new Error('세션이 없어요'));
    var used = cfg.session.refresh_token;
    return refreshOnce(used).catch(function (e) {
      /* 서버가 '이미 쓴 토큰'이라며 거절했다 — 앱이 그사이 더 새 refresh_token 을 받아 두었을 수 있다.
         그 열쇠로 딱 한 번만 다시 시도하고, 그것도 안 될 때만 로그아웃한다. */
      if (!tokenRejected(e)) throw e;
      if (!cfg.session) throw e;
      var t = nativeTokenSet();
      var alt = t && t.refresh_token ? String(t.refresh_token) : '';
      if (!alt || alt === used) throw e;
      if (num(t.expires_at, 0) <= num(cfg.session && cfg.session.expires_at, 0)) throw e;
      cfg.session.refresh_token = alt;
      cfg.expired = false;
      saveCfg();
      return refreshOnce(alt);
    });
  }

  /* 세션에 사용자 id 가 아직 없으면(SNS 로그인 직후) 서버에서 한 번 받아 온다.
     id 를 모르면 어느 행을 읽고 쓸지 정할 수 없다. */
  function ensureIdentity() {
    var u = sessionUser();
    if (u && u.id) return Promise.resolve(u);
    return loadUser({ rethrow: true }).then(function (nu) {
      if (nu && nu.id) { syncAccountScope(); return nu; }
      /* 로그인했는데 서버가 사용자 정보를 주지 않았다(만료된 토큰) */
      throw expiredError('계정 정보를 읽지 못했어요');
    });
  }

  /* 토큰이 아직 살아 있으면 그대로, 만료됐으면 refresh 한 번.
     refresh 가 거절된 이유가 '서버가 토큰을 거부(400/401/403)'일 때만 로그아웃하고,
     와이파이 순단·5xx 는 세션을 남겨 두고 다음 주기에 다시 시도한다. */
  function ensureToken() {
    if (!signedIn()) {
      return Promise.reject(cfg.expired ? expiredError() : Object.assign(new Error('로그인이 필요해요'), { code: 'signed_out' }));
    }
    if (cfg.session.expires_at && cfg.session.expires_at > nowMs()) return Promise.resolve();
    return refreshSession().then(function () { return undefined; }).catch(function (e) {
      if (!tokenRejected(e)) throw offlineError(e);   /* 세션 유지 — 다음 동기화에서 이어 간다 */
      dropExpiredSession();
      throw expiredError();
    });
  }

  /* ── 앱과 잇는 다리 ─────────────────────────────────────── */
  var app = null;   /* { getBook, applyBook, applySettings } */

  function attach(a) {
    app = a || null;
    if (signedIn()) setTimeout(function () { syncNow(false); }, 800);
  }

  /* ── 설정(부모가 정한 값) ───────────────────────────────── */
  function normalizeSettings(s) {
    var out = {};
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) out[k] = DEFAULTS[k];
    if (s && typeof s === 'object') {
      out.ytMinutes = Math.min(180, Math.max(5, Math.round(num(s.ytMinutes, out.ytMinutes))));
      out.ytDailySessions = Math.min(9, Math.max(0, Math.round(num(s.ytDailySessions, 0))));
      /* 부모님이 고른 '유튜브 종료 동작' — 알려진 세 값만 받는다(parent.html normalize 와 같은 규칙) */
      out.ytEndAction = (s.ytEndAction === 'lock' || s.ytEndAction === 'home') ? s.ytEndAction : 'screen_off';
      out.rewardNeed = Math.min(5, Math.max(1, Math.round(num(s.rewardNeed, out.rewardNeed))));
      out.dailyCap = Math.min(10, Math.max(0, Math.round(num(s.dailyCap, out.dailyCap))));
      out.lockOn = !!s.lockOn;
      out.lockStart = /^\d\d:\d\d$/.test(s.lockStart) ? s.lockStart : out.lockStart;
      out.lockEnd = /^\d\d:\d\d$/.test(s.lockEnd) ? s.lockEnd : out.lockEnd;
      out.remoteLock = !!s.remoteLock;
      out.eyeProtection = s.eyeProtection !== false;   /* v0.9.24 기본 켜짐 */
      /* v0.9.55: 눈 보호 거리 기준 — 25(가까이)·30(보통)·35(멀리)만 받고 그 밖은 30 */
      var enCm = Math.round(num(s.eyeNearCm, DEFAULTS.eyeNearCm));
      out.eyeNearCm = (enCm === 25 || enCm === 35) ? enCm : DEFAULTS.eyeNearCm;
      /* v0.9.68: 눈 보호 감지 주기 — 10·30·60초만 받고, 그 밖은 가장 가까운 단계(같은 거리면 짧은 쪽) */
      out.eyeIntervalSec = (function (v) {
        v = Math.round(Number(v) || 0);
        if (v === 10 || v === 30 || v === 60) return v;
        if (v <= 20) return 10;
        if (v <= 45) return 30;
        return 60;
      })(num(s.eyeIntervalSec, DEFAULTS.eyeIntervalSec));
      /* 2026-12-06: 태블릿 배경색은 목록 안의 값만 받는다 */
      out.tabletBgTheme = BG_THEME_OK[s.tabletBgTheme] ? s.tabletBgTheme : out.tabletBgTheme;
      out.screenOffAt = Math.max(0, Math.round(num(s.screenOffAt, 0)));
      /* 2026-12-25 · 화면 끄기 요청·응답 — 알려진 모양만 받는다 */
      var soReq = s.screenOffReq;
      if (soReq && typeof soReq === 'object' && typeof soReq.id === 'string' && soReq.id.trim() && soReq.id.length <= 64) {
        var soReqAt = Math.round(num(soReq.at, 0));
        out.screenOffReq = soReqAt > 0 ? { id: soReq.id.trim().slice(0, 64), at: soReqAt } : null;
      } else out.screenOffReq = null;
      var soAck = s.screenOffAck;
      if (soAck && typeof soAck === 'object' && typeof soAck.id === 'string' && soAck.id.trim() && soAck.id.length <= 64
          && (soAck.result === 'ok' || soAck.result === 'fail' || soAck.result === 'unsupported')) {
        out.screenOffAck = { id: soAck.id.trim().slice(0, 64), result: soAck.result, at: Math.max(0, Math.round(num(soAck.at, 0))) };
      } else out.screenOffAck = null;
      out.bonusDate = typeof s.bonusDate === 'string' ? s.bonusDate : '';
      out.bonusMinutes = Math.min(240, Math.max(0, Math.round(num(s.bonusMinutes, 0))));
      var rc = s.remoteCommand;
      out.remoteCommand = (rc && typeof rc === 'object' && typeof rc.id === 'string' && rc.id.length <= 90)
        ? { id: rc.id, kind: rc.kind === 'voice' ? 'voice' : (rc.kind === 'praise' ? 'praise'
              : (rc.kind === 'checkUpdate' ? 'checkUpdate'
                : (rc.kind === 'autoUpdate' ? 'autoUpdate'
                  : (rc.kind === 'appsRefresh' ? 'appsRefresh' : 'preset')))),
            preset: String(rc.preset || '').slice(0, 16), sender: String(rc.sender || '').slice(0, 10),
            useVoice: (rc.useVoice === 'mom' || rc.useVoice === 'dad') ? rc.useVoice : '',
            text: String(rc.text || '').slice(0, 140), emoji: String(rc.emoji || '').slice(0, 12),
            stars: Math.min(5, Math.max(0, Math.round(num(rc.stars, 0)))),
            createdAt: num(rc.createdAt, 0) } : null;
      var vc = s.voiceClip;
      var vd = vc && typeof vc.data === 'string' ? vc.data : '';
      /* 2026-12-26 · 1회용 음성 클립에 묶인 음성 명령 id — 태블릿이 설정을 다시 올려도 잃지 않게 보존 */
      var vcCmd = vc && typeof vc.commandId === 'string' ? vc.commandId.trim().slice(0, 90) : '';
      out.voiceClip = (vd.length <= 140000 && /^data:audio\/(?:webm|mp4|ogg|mpeg)(?:;[^,]*)?;base64,/.test(vd))
        ? { data: vd, type: String(vc.type || 'audio/webm').slice(0, 48),
            duration: Math.min(3.5, Math.max(0, num(vc.duration, 0))), updatedAt: num(vc.updatedAt, 0),
            commandId: vcCmd } : null;
      /* v0.9.21: 최대 볼륨 상한 · 설치 차단 · 숨긴 앱 · 앱 제거 요청 */
      out.maxVolumePct = Math.min(100, Math.max(0, Math.round(num(s.maxVolumePct, 0))));
      /* 로드맵 #13: 태블릿이 설정을 올려도 저전력 알림 임계값이 지워지지 않게 보존 (5~50%) */
      out.batteryAlertThresholdPct = Math.min(50, Math.max(5, Math.round(num(s.batteryAlertThresholdPct, 20))));
      out.blockInstall = !!s.blockInstall;
      var ur = s.uninstallReq;
      if (ur && typeof ur === 'object') {
        var urPkg = String(ur.pkg || '').trim().slice(0, 80);
        if (urPkg) out.uninstallReq = {
          id: String(ur.id || '').slice(0, 60) || (urPkg + ':' + num(ur.at, 0)),
          pkg: urPkg,
          at: num(ur.at, 0)
        };
      }
      out.guardLockMethod = (s.guardLockMethod === 'pin') ? 'pin' : 'quiz';
      out.guardFingerprint = s.guardFingerprint === true;
      out.guardPinResetAt = Math.max(0, Math.round(num(s.guardPinResetAt, 0)));
      /* 2026-12-28 · 요금제 자리 — 소문자로 시작하는 짧은 이름만 보존, 그 밖은 무료 기본판('free') */
      out.plan = (typeof s.plan === 'string' && /^[a-z][a-z0-9_-]{0,19}$/.test(s.plan)) ? s.plan : 'free';
      out.syncedAt = num(s.syncedAt, 0);
    }
    /* 2026-12-28 · 비콘 설정 — 값만 보관(기본 enabled:false). 예전 설정에는 칸이 없어도 기본값으로 채운다 */
    out.beacon = normalizeBeacon(s && s.beacon);
    /* 부모님 폰이 등록한 푸시 구독은 태블릿이 설정을 올릴 때 지우지 않고 그대로 실어 보낸다 */
    out.pushSubs = normalizePushSubs(s && s.pushSubs);
    out.voices = normalizeVoices(s && s.voices);
    out.hiddenApps = normalizeHiddenApps(s && s.hiddenApps);
    out.promises = normalizePromises(s && s.promises);
    var ww = s && s.weeklyWish;
    if (ww && typeof ww === 'object') {
      var wk = String(ww.weekKey || ''), arr = Array.isArray(ww.candidates) ? ww.candidates : [];
      var clean = [], seenWish = {};
      for (var wi = 0; wi < arr.length && clean.length < 2; wi++) {
        var wc = arr[wi]; if (!wc || typeof wc !== 'object') continue;
        var wid = String(wc.id || '').slice(0,24), wt = String(wc.title || '').replace(/함께소원/g, '함께 소원').slice(0,40);
        if (!wid || !wt || seenWish[wid]) continue; seenWish[wid] = 1;
        clean.push({id:wid,title:wt,emoji:String(wc.emoji || '🌟').slice(0,8),
          detail:String(wc.detail || '').slice(0,80)});   /* 금액(cost)은 쓰지 않는다 */
      }
            out.weeklyWish = {weekKey:/^\d{4}-\d{2}-\d{2}$/.test(wk)?wk:'',candidates:clean};
    } else out.weeklyWish = null;
    out.slots = normalizeSlots(s && s.slots);
    return out;
  }

  function normalizePushSubs(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length && out.length < 5; i++) {
      var s = list[i];
      if (!s || typeof s !== 'object') continue;
      var ep = String(s.endpoint || '');
      var k = (s.keys && typeof s.keys === 'object') ? s.keys : {};
      var p = String(k.p256dh || ''), a = String(k.auth || '');
      if (!/^https:\/\//.test(ep) || !p || !a) continue;
      out.push({
        endpoint: ep.slice(0, 600),
        keys: { p256dh: p.slice(0, 200), auth: a.slice(0, 100) },
        at: num(s.at, 0),
        ua: String(s.ua || '').slice(0, 120)
      });
    }
    return out;
  }

  function settings() { return normalizeSettings(cfg.settings); }

  function setLocalSettings(partial) {
    var prev = settings();
    var s = settings();
    for (var k in partial) if (Object.prototype.hasOwnProperty.call(partial, k)) s[k] = partial[k];
    s = normalizeSettings(s);
    s.syncedAt = nowMs();
    cfg.settings = s;
    cfg.settingsT = nowMs();
    saveCfg();
    applySettingsToApp(prev, s);
    /* #20: 태블릿에서 직접 바꾼 설정도 적용한 개정으로 기록한다 */
    try { if (app && typeof app.noteSettingsApplied === 'function') app.noteSettingsApplied(cfg.settingsT); } catch (e) {}
    emit();
    if (signedIn()) pushSettings().catch(function () {});
    return s;
  }

  function applySettingsToApp(prev, next, extra) {
    if (!app || typeof app.applySettings !== 'function') return;
    var bonusNow = next.bonusDate === todayStr() ? next.bonusMinutes : 0;
    var bonusPrev = prev ? (prev.bonusDate === todayStr() ? prev.bonusMinutes : 0) : 0;
    try {
      app.applySettings(next, {
        bonusTotal: bonusNow,
        bonusDelta: Math.max(0, bonusNow - bonusPrev),
        scheduleChanged: !prev || prev.lockOn !== next.lockOn || prev.lockStart !== next.lockStart || prev.lockEnd !== next.lockEnd
      });
    } catch (e) {}
  }

  /* ── 아이 기록 병합 ────────────────────────────────────── */
  /* 별·기록이 사라지지 않게: 세는 값은 큰 쪽, 목록은 합집합,
     진도는 강별 최고값, 나머지(판에 붙인 별·이름 등)는 최신 기록 우선. */
  function maxNum(a, b) { return Math.max(num(a, 0), num(b, 0)); }
  function docT(b) { return num(b && b.t, 0); }

  function mergeLessons(a, b) {
    var out = {};
    function take(src) {
      if (!src || typeof src !== 'object') return;
      for (var key in src) {
        if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
        var v = src[key] || {};
        var cur = out[key] || { done: {}, part: {} };
        if (v.done && typeof v.done === 'object') {
          for (var n in v.done) if (Object.prototype.hasOwnProperty.call(v.done, n) && v.done[n]) cur.done[n] = true;
        }
        if (v.part && typeof v.part === 'object') {
          for (var m in v.part) {
            if (!Object.prototype.hasOwnProperty.call(v.part, m)) continue;
            cur.part[m] = maxNum(cur.part[m], v.part[m]);
          }
        }
        out[key] = cur;
      }
    }
    take(a); take(b);
    return out;
  }

  function unionById(a, b) {
    var out = [], seen = {};
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var key = (it && typeof it === 'object' && it.id != null) ? ('id:' + it.id) : ('j:' + JSON.stringify(it));
        if (seen[key]) continue;
        seen[key] = 1;
        out.push(it);
      }
    }
    take(a); take(b);
    return out;
  }

  /* 요청(약속·소원 쿠폰) 목록: id 기준 합집합.
     같은 요청이 양쪽에 있으면 완료 표시(doneAt·state)가 더 나중인 쪽을 살린다 —
     부모 폰에서 '사용 완료 처리'한 기록이 태블릿의 오래된 사본으로 지워지지 않게.
     부모 폰에서 지운 기록(requestsDeleted 의 id)은 합집합에서 빼서 되살아나지 않게 한다. */
  function mergeDeletedIds(a, b) {
    var out = [], seen = {};
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var id = (list[i] == null) ? '' : String(list[i]);
        if (!id || seen[id]) continue;
        seen[id] = 1;
        out.push(id);
      }
    }
    take(a); take(b);
    return out.slice(-200);
  }

  /* 반려된 소원 쿠폰 돌려주기 기록: 요청 id 기준 합집합(같은 id 는 한 번만).
     태블릿은 이 목록에서 아직 돌려주지 않은 id 만 한 번씩 더한다
     — 부모 폰이 같은 요청을 두 번 반려해도, 동기화를 여러 번 해도 중복 환불이 없다. */
  function mergeRefunds(a, b) {
    var out = [], seen = {};
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (!r || typeof r !== 'object' || r.id == null) continue;
        var id = String(r.id).slice(0, 60);
        if (!id || seen[id]) continue;
        seen[id] = 1;
        out.push({
          id: id,
          kind: (r.kind === 'promise' || r.kind === 'wish') ? r.kind : 'coupon',
          tickets: Math.min(99, Math.max(0, Math.round(num(r.tickets, 0)))),
          name: String(r.name || '').slice(0, 40),
          at: Math.max(0, num(r.at, 0))
        });
      }
    }
    take(a); take(b);
    out.sort(function (x, y) { return x.at - y.at; });
    return out.slice(-60);
  }

  function mergeRequests(a, b, dead) {
    var out = [], idx = {};
    var gone = {};
    if (Array.isArray(dead)) for (var d = 0; d < dead.length; d++) gone[String(dead[d])] = 1;
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (!it || typeof it !== 'object') continue;
        if (it.id != null && gone[String(it.id)]) continue;   /* 부모가 지운 기록 */
        var key = it.id != null ? ('id:' + it.id) : ('j:' + JSON.stringify(it));
        var prev = idx[key];
        if (!prev) { idx[key] = it; out.push(it); continue; }
        var pd = num(prev.doneAt, 0), nd = num(it.doneAt, 0);
        if (nd > pd) {
          prev.doneAt = nd;
          if (it.state) prev.state = it.state;
        } else if (!pd && it.state && prev.state === 'wait' && it.state !== 'wait') {
          prev.state = it.state;   /* doneAt 없이 상태만 바뀐 기록도 반영 */
        }
      }
    }
    take(a); take(b);
    return out;
  }

  function mergeDaily(a, b) {
    if (!a || typeof a !== 'object') return b || { date: '', count: 0 };
    if (!b || typeof b !== 'object') return a;
    var da = String(a.date || ''), db = String(b.date || '');
    if (da === db) return { date: da, count: maxNum(a.count, b.count) };
    return da > db ? { date: da, count: num(a.count, 0) } : { date: db, count: num(b.count, 0) };
  }

  function mergeReward(a, b) {
    if (!a || typeof a !== 'object') return b || null;
    if (!b || typeof b !== 'object') return a;
    var da = String(a.date || ''), db = String(b.date || '');
    if (da !== db) {
      var win = da > db ? a : b;
      var other = da > db ? b : a;
      return {
        date: win.date,
        lessons: num(win.lessons, 0),
        sessions: num(win.sessions, 0),
        endsAt: Math.max(num(win.endsAt, 0), num(other.endsAt, 0) > nowMs() ? num(other.endsAt, 0) : 0)
      };
    }
    /* 보상 타이머는 '나중에 쓴 기록'을 따른다 — 끝낸 타이머(endsAt=0)가
       예전 값 때문에 되살아나지 않게. 부모님 연장은 설정(bonusMinutes)으로 온다. */
    var newer = docT(a) >= docT(b) ? a : b;
    return {
      date: da,
      lessons: maxNum(a.lessons, b.lessons),
      sessions: maxNum(a.sessions, b.sessions),
      endsAt: Math.max(0, num(newer.endsAt, 0))
    };
  }

  /* 이번 주 집중 2과목: 더 새로운 주가 이기고, 같은 주면 보호자가 직접 고른 쪽을 쓴다 */
  function mergeWeeklyFocus(a, b) {
    var A = a && typeof a === 'object' ? a : null;
    var B = b && typeof b === 'object' ? b : null;
    if (!A) return B;
    if (!B) return A;
    var ka = String(A.weekKey || ''), kb = String(B.weekKey || '');
    if (ka !== kb) return ka > kb ? A : B;
    if (!!A.manual !== !!B.manual) return A.manual ? A : B;
    return num(A.t, 0) >= num(B.t, 0) ? A : B;
  }

  /* 오늘 과목별 완료 수: 같은 날이면 과목마다 큰 값, 날짜가 다르면 최신 날짜 */
  function mergeTodayDone(a, b) {
    var A = a && typeof a === 'object' ? a : null;
    var B = b && typeof b === 'object' ? b : null;
    if (!A) return B;
    if (!B) return A;
    var da = String(A.date || ''), db = String(B.date || '');
    if (da !== db) return da > db ? A : B;
    var out = { date: da, subs: {} };
    [A.subs, B.subs].forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      for (var k in s) {
        if (!Object.prototype.hasOwnProperty.call(s, k)) continue;
        out.subs[k] = Math.max(num(out.subs[k], 0), num(s[k], 0));
      }
    });
    return out;
  }

  /* ── 차고 ───────────────────────────────────────────────
     장착한 파츠는 '차고를 마지막으로 바꾼 시각(t)'이 더 최근인 쪽을 따르고,
     가진 파츠(owned)는 합집합으로 합친다(한쪽에서 산 파츠가 사라지지 않게).
     같은 모양으로 만들어야 JSON 비교가 같아서 괜한 업로드가 생기지 않는다. */
  /* 2026-12-01: 차고에 탑승 대원(crew)·차고 배경(scene)·경찰차 진화(police)가 붙어
     기기 사이 동기화에서도 그대로 따라가도록 종류를 늘렸다. */
  /* 2026-12-06: 차체(frame)·도색(paint) 분리, 스티커(decal) 제거, 장비 두 칸(accRoof·accRear) */
  var GARAGE_TYPES = ['police', 'frame', 'paint', 'wheels', 'light', 'accRoof', 'accRear', 'crew', 'scene'];
  function cleanGarage(g) {
    if (!g || typeof g !== 'object') return null;
    var t = num(g.t, 0);
    if (t <= 0) return null;
    var out = { t: t };
    for (var i = 0; i < GARAGE_TYPES.length; i++) {
      var k = GARAGE_TYPES[i];
      out[k] = typeof g[k] === 'string' ? g[k].slice(0, 30) : '';
    }
    var owned = [], seen = {};
    if (Array.isArray(g.owned)) {
      for (var j = 0; j < g.owned.length && owned.length < 200; j++) {
        var o = g.owned[j];
        if (typeof o !== 'string' || o.length > 40 || seen[o]) continue;
        seen[o] = 1; owned.push(o);
      }
    }
    out.owned = owned.sort();
    return out;
  }
  function mergeGarage(a, b) {
    var ga = cleanGarage(a), gb = cleanGarage(b);
    if (!ga) return gb;
    if (!gb) return ga;
    var newer = ga.t >= gb.t ? ga : gb;
    var out = { t: Math.max(ga.t, gb.t) };
    for (var i = 0; i < GARAGE_TYPES.length; i++) out[GARAGE_TYPES[i]] = newer[GARAGE_TYPES[i]];
    var seen = {}, owned = [];
    ga.owned.concat(gb.owned).forEach(function (o) { if (!seen[o]) { seen[o] = 1; owned.push(o); } });
    out.owned = owned.sort();
    return out;
  }

  /* ── 태블릿 상태(presence) ─────────────────────────────
     태블릿이 지금 무엇을 하는지(온라인·외부 앱·오프라인)를 book.presence 에 남기고
     부모 폰이 그 값을 읽어 상단 배지로 보여 준다.
     별·진도처럼 합쳐야 하는 기록이 아니라 '마지막으로 알린 상태' 하나라서,
     더 나중에 알린(updatedAt 이 큰) 쪽을 그대로 쓴다. */
  var PRESENCE_STATES = { online: 1, away: 1, offline: 1 };
  function presenceTime(v) {
    var t = 0;
    if (typeof v === 'string') t = Date.parse(v);
    else if (typeof v === 'number') t = v;
    return (isFinite(t) && t > 0) ? t : 0;
  }
  function cleanPresence(p) {
    if (!p || typeof p !== 'object') return null;
    var st = String(p.state || '');
    if (!PRESENCE_STATES[st]) return null;
    var t = presenceTime(p.updatedAt);
    if (!t) return null;
    /* v0.9.21: 태블릿 배터리 잔량·충전 여부 (부모님 폰 상단 배지) */
    var battery;
    if (p.battery && typeof p.battery === 'object') {
      var lv = num(p.battery.level, -1);
      if (lv >= 0) battery = { level: Math.min(100, Math.max(0, Math.round(lv))), charging: !!p.battery.charging };
    }
    var out = {
      state: st,
      activity: String(p.activity || '').slice(0, 40),
      appName: String(p.appName || '').slice(0, 30),
      updatedAt: new Date(t).toISOString()
    };
    if (battery) out.battery = battery;
    /* 로드맵 #13: 저전력 보호자 알림 인터페이스 — 새 필드만 와도 버리지 않고 보존한다.
       (기존 battery 없이 batteryPct/isCharging/batteryUpdatedAt 만 있는 보고도
        부모님 화면 renderBattery()까지 그대로 닿아야 한다.) */
    var pct = num(p.batteryPct, -1);
    if (pct >= 0) {
      out.batteryPct = Math.min(100, Math.max(0, Math.round(pct)));
      out.isCharging = !!p.isCharging;
      var bat = presenceTime(p.batteryUpdatedAt);
      out.batteryUpdatedAt = bat || t;
    }
    /* v0.9.34: 유튜브 키즈 시청 시작·끝 시각 — 부모님 폰이 '시청 중 · N분째 (M분 남음)'을 센다 */
    if (p.watch && typeof p.watch === 'object') {
      var ws = presenceTime(p.watch.startedAt), we = presenceTime(p.watch.endsAt);
      if (ws && we && we > ws) out.watch = { startedAt: new Date(ws).toISOString(), endsAt: new Date(we).toISOString() };
    }
    /* v0.9.22: 태블릿에 깔린 앱 버전 — 부모님 폰 상태 카드에 'v0.9.22'로 보인다 */
    if (p.app && typeof p.app === 'object') {
      var vn = String(p.app.versionName || '').slice(0, 20);
      if (vn) out.app = { versionName: vn, versionCode: Math.max(0, Math.round(num(p.app.versionCode, 0))) };
    }
    return out;
  }
  function mergePresence(a, b) {
    var pa = cleanPresence(a), pb = cleanPresence(b);
    if (!pa) return pb;
    if (!pb) return pa;
    return presenceTime(pa.updatedAt) >= presenceTime(pb.updatedAt) ? pa : pb;
  }

  /* ── 비콘 현재 상태(book.beacon) — Phase 1 웹 규격 ──────────
     '기록'이 아니라 현재 상태 한 덩어리만 둔다(이력 배열 없음).
     태블릿이 쓰고 웹은 보존·최신 우선 병합만 한다(부모 화면 UI는 Phase 3).
     시각은 ISO 문자열, 빈 문자열('')이면 아직 없음(알림 미발송 등)을 뜻한다. */
  var BEACON_STATES = { home: 1, away: 1, unknown: 1 };
  var BEACON_SCAN_REASONS = { '': 1, permission: 1, bt_off: 1, unsupported: 1, no_hash: 1 };
  function beaconIso(v) {
    var t = presenceTime(v);
    /* Date 가 다룰 수 있는 범위(±8.64e15 ms) 밖이면 toISOString 이 RangeError 를 던진다 — 빈 값으로 본다 */
    if (!isFinite(t) || t < 0 || t > 8.64e15) return '';
    return t ? new Date(t).toISOString() : '';
  }
  function cleanBeaconState(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
    var tabletAt = beaconIso(b.tabletAt), stateSince = beaconIso(b.stateSince), lastSeenAt = beaconIso(b.lastSeenAt);
    if (!tabletAt && !stateSince && !lastSeenAt) return null;
    var st = String(b.state || '');
    if (!BEACON_STATES[st]) st = 'unknown';
    var reason = String(b.scanReason || '');
    if (!BEACON_SCAN_REASONS[reason]) reason = '';
    var rssi = Math.round(num(b.lastRssi, 0));
    if (rssi > 0 || rssi < -100) rssi = 0;
    var out = {
      state: st,
      stateSince: stateSince,
      lastSeenAt: lastSeenAt,
      lastRssi: rssi,
      awayNotifiedAt: beaconIso(b.awayNotifiedAt),
      nudgeSentAt: beaconIso(b.nudgeSentAt),
      returnAck: null,
      departureNotified: null,
      lastGreetAt: beaconIso(b.lastGreetAt),
      scanOk: b.scanOk === true,
      scanReason: reason,
      tabletAt: tabletAt,
      consentAck: beaconIso(b.consentAck)
    };
    var ra = b.returnAck;
    if (ra && typeof ra === 'object' && !Array.isArray(ra)) {
      var raDate = (typeof ra.date === 'string' && DATE_RE.test(ra.date)) ? ra.date : '';
      var raAt = beaconIso(ra.at);
      if (raDate || raAt) out.returnAck = { date: raDate, at: raAt };
    }
    var dn = b.departureNotified;
    if (dn && typeof dn === 'object' && !Array.isArray(dn)) {
      var dnDate = (typeof dn.date === 'string' && DATE_RE.test(dn.date)) ? dn.date : '';
      var dnAt = beaconIso(dn.at);
      var dnId = beaconText(dn.id, 24);
      if (dnDate || dnAt) out.departureNotified = { date: dnDate, id: dnId, at: dnAt };
    }
    return out;
  }
  function mergeBeaconState(a, b) {
    var ba = cleanBeaconState(a), bb = cleanBeaconState(b);
    if (!ba) return bb;
    if (!bb) return ba;
    var ta = presenceTime(ba.tabletAt) || presenceTime(ba.stateSince) || presenceTime(ba.lastSeenAt);
    var tb = presenceTime(bb.tabletAt) || presenceTime(bb.stateSince) || presenceTime(bb.lastSeenAt);
    var pick = tb >= ta ? bb : ba, other = pick === bb ? ba : bb;
    var out = {};
    for (var k in pick) if (Object.prototype.hasOwnProperty.call(pick, k)) out[k] = pick[k];
    /* 알림 시각은 더 늦은 값 — 한 번 보낸 알림 기록이 예전 상태로 되살아나지 않게 */
    ['awayNotifiedAt', 'nudgeSentAt', 'lastGreetAt', 'consentAck'].forEach(function (key) {
      if (presenceTime(other[key]) > presenceTime(out[key])) out[key] = other[key];
    });
    if (other.returnAck) {
      var oa = presenceTime(other.returnAck.at), ca = presenceTime(out.returnAck && out.returnAck.at);
      if (!out.returnAck || oa > ca || (oa === ca && other.returnAck.date > out.returnAck.date)) out.returnAck = other.returnAck;
    }
    if (other.departureNotified) {
      var od = presenceTime(other.departureNotified.at), cd = presenceTime(out.departureNotified && out.departureNotified.at);
      if (!out.departureNotified || od > cd || (od === cd && other.departureNotified.date > out.departureNotified.date)) out.departureNotified = other.departureNotified;
    }
    return out;
  }

  /* ── 앱 업데이트 확인 결과 ──────────────────
     태블릿이 확인한 '지금 버전 / 새 버전이 있는지'를 book.update 에 남겨
     부모님 폰 '앱·계정' 탭에서 볼 수 있게 한다. 마지막으로 확인한 값을 그대로 쓴다. */
  function cleanUpdate(u) {
    if (!u || typeof u !== 'object') return null;
    var t = num(u.checkedAt, 0);
    if (!t) return null;
    return {
      checkedAt: t,
      ok: u.ok !== false,
      /* 부모님 폰에 '확인 중'을 보여 주려면 이 값이 함께 넘어가야 한다 */
      pending: !!u.pending,
      current: String(u.current || '').slice(0, 20),
      latest: String(u.latest || '').slice(0, 20),
      hasUpdate: !!u.hasUpdate,
      error: String(u.error || '').slice(0, 90),
      notes: String(u.notes || '').slice(0, 160),
      /* v0.9.23: 원격 자동 업데이트 진행 단계(checking/downloading/installing/installed/error)
         — 부모님 폰 '앱·계정' 탭에 진행률과 함께 보인다 */
      phase: String(u.phase || '').slice(0, 20),
      percent: Math.min(100, Math.max(0, Math.round(num(u.percent, 0)))),
      message: String(u.message || '').slice(0, 120),
      auto: !!u.auto
    };
  }
  function mergeUpdate(a, b) {
    var ua = cleanUpdate(a), ub = cleanUpdate(b);
    if (!ua) return ub;
    if (!ub) return ua;
    return ua.checkedAt >= ub.checkedAt ? ua : ub;
  }

  /* ── 👀 눈 보호 상태 (v0.9.24) ─────────────────────────
     태블릿이 마지막으로 확인한 거리 검사 상태를 book.eye 에 남겨
     부모님 폰 '시간·취침' 탭에서 '잘 되고 있는지' 볼 수 있게 한다. */
  function cleanEyeHist(h) {
    if (!h || typeof h !== 'object') return null;
    var out = {}, keys = [], k;
    for (k in h) {
      if (!Object.prototype.hasOwnProperty.call(h, k)) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      keys.push(k);
    }
    keys.sort();
    for (var i = keys.length - 1; i >= 0 && Object.keys(out).length < 30; i--) {
      var v = Math.max(0, Math.min(999, Math.round(num(h[keys[i]], 0))));
      if (v > 0) out[keys[i]] = v;
    }
    return Object.keys(out).length ? out : null;
  }
  function cleanEye(e) {
    if (!e || typeof e !== 'object') return null;
    var t = num(e.at, 0);
    if (!t) return null;
    var out = {
      at: t,
      on: e.on !== false,
      perm: String(e.perm || '').slice(0, 16),
      overlay: !!e.overlay,
      /* 2026-12-11 · 눈 보호 서비스가 돌고 있는지 — 부모님 폰 '설정 필요' 판단용(예전 기록에는 없을 수 있다) */
      running: (typeof e.running === 'boolean') ? e.running : undefined,
      near: !!e.near,
      ratio: Math.min(1, Math.max(0, num(e.ratio, 0))),
      cm: Math.max(0, Math.round(num(e.cm, 0))),
      message: String(e.message || '').slice(0, 90)
    };
    /* 2026-12-05 · 하루별 '가까워요' 알림 횟수 { 'YYYY-MM-DD': n } — 부모님 폰 리포트 */
    var hist = cleanEyeHist(e.hist);
    if (hist) out.hist = hist;
    return out;
  }
  function mergeEye(a, b) {
    var ea = cleanEye(a), eb = cleanEye(b);
    if (!ea) return eb;
    if (!eb) return ea;
    return ea.at >= eb.at ? ea : eb;
  }

  /* ── 보호자 설정 적용 확인(#20) ──────────────────────────
     태블릿이 실제로 적용한 설정 개정(rev = settings_updated_at)과 그 시각.
     더 나중에 적용한 쪽을 쓴다 — 같은 개정은 시각이 더 나중인 쪽. */
  function cleanSettingsApplied(sa) {
    if (!sa || typeof sa !== 'object') return null;
    var rev = num(sa.rev, 0), at = num(sa.at, 0);
    if (!rev || !at) return null;
    return { rev: rev, at: at };
  }
  function mergeSettingsApplied(a, b) {
    var sa = cleanSettingsApplied(a), sb = cleanSettingsApplied(b);
    if (!sa) return sb;
    if (!sb) return sa;
    if (sb.at !== sa.at) return sb.at > sa.at ? sb : sa;
    return sb.rev >= sa.rev ? sb : sa;
  }

  /* ── 사용 기록(usage report) ─────────────────────────────
     태블릿이 만든 최근 30일 사용 기록(일별·앱별·교육/영상 분류).
     합쳐서 더하는 값이 아니라 '한 기기가 만든 스냅샷'이라,
     만든 시각(generatedAt)이 더 나중인 쪽을 그대로 쓴다. */
  function cleanUsage(u) {
    if (!u || typeof u !== 'object') return null;
    var gen = num(u.generatedAt, 0);
    if (!gen) return null;
    var days = [], months = [], i, j;
    if (Array.isArray(u.days)) {
      for (i = 0; i < u.days.length && days.length < 40; i++) {
        var d = u.days[i];
        if (!d || typeof d !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.d || ''))) continue;
        var apps = [];
        if (Array.isArray(d.apps)) {
          for (j = 0; j < d.apps.length && apps.length < 20; j++) {
            var a = d.apps[j];
            if (!a || typeof a !== 'object') continue;
            var pkg = String(a.p || '').slice(0, 80), name = String(a.n || '').slice(0, 30);
            var sec = Math.max(0, Math.round(num(a.s, 0)));
            if (!pkg || !name || !sec) continue;
            apps.push({ p: pkg, n: name, s: sec, c: a.c === 'edu' ? 'edu' : (a.c === 'video' ? 'video' : 'other') });
          }
        }
        days.push({
          d: String(d.d),
          total: Math.max(0, Math.round(num(d.total, 0))),
          edu: Math.max(0, Math.round(num(d.edu, 0))),
          video: Math.max(0, Math.round(num(d.video, 0))),
          other: Math.max(0, Math.round(num(d.other, 0))),
          apps: apps
        });
      }
    }
    if (Array.isArray(u.months)) {
      for (i = 0; i < u.months.length && months.length < 13; i++) {
        var m = u.months[i];
        if (!m || typeof m !== 'object' || !/^\d{4}-\d{2}$/.test(String(m.m || ''))) continue;
        months.push({
          m: String(m.m),
          total: Math.max(0, Math.round(num(m.total, 0))),
          edu: Math.max(0, Math.round(num(m.edu, 0))),
          video: Math.max(0, Math.round(num(m.video, 0))),
          other: Math.max(0, Math.round(num(m.other, 0))),
          days: Math.max(0, Math.round(num(m.days, 0)))
        });
      }
    }
    return { generatedAt: gen, hasUsageAccess: !!u.hasUsageAccess, days: days, months: months };
  }
  function mergeUsage(a, b) {
    var ua = cleanUsage(a), ub = cleanUsage(b);
    if (!ua) return ub;
    if (!ub) return ua;
    return ua.generatedAt >= ub.generatedAt ? ua : ub;
  }

  /* 태블릿 기기 상태 — 부모님 폰 안내 배지(기기 소유자·사용 정보 접근) */
  function cleanDevice(d) {
    if (!d || typeof d !== 'object') return null;
    return {
      isDeviceOwner: !!d.isDeviceOwner,
      hasUsageAccess: !!d.hasUsageAccess,
      maxVolumePct: Math.max(0, Math.min(100, Math.round(num(d.maxVolumePct, 0)))),
      installBlocked: !!d.installBlocked
    };
  }

  /* ── 태블릿 설치 앱 목록 (2026-12-18) ──────────────────────
     목록과 함께 '언제 받은 목록인지'(appsUpdatedAt) · '몇 개인지'(appsCount)를 남긴다.
     부모님 폰은 이 값으로 빈 목록·오래된 목록의 원인을 구분해 안내한다.
     · 예전 기록에는 두 값이 없다(0) — 목록만 있으면 목록을 살린다.
     · 목록을 보낼 때마다 태블릿 웹(index.html)·앱(FamilyWatchService)이 appsUpdatedAt 을 그 시각으로 바꾼다.
     · 고르는 순서: appsUpdatedAt 이 더 나중인 문서 → 같으면 book.t 가 더 나중인 문서 → 목록이 있는 쪽.
       목록 없는 기기(웹 미리보기·부모 폰)가 목록을 지우지 않는 규칙은 그대로다. */
  function cleanAppsDoc(d) {
    if (!d || typeof d !== 'object') return null;
    var list = Array.isArray(d.apps) ? d.apps : null;
    var out = [], seen = {};
    if (list) {
      for (var i = 0; i < list.length && out.length < 120; i++) {
        var it = list[i];
        if (!it || typeof it !== 'object') continue;
        var pkg = String(it.pkg || '').slice(0, 80), label = String(it.label || '').slice(0, 40);
        if (!pkg || !label || seen[pkg]) continue;
        seen[pkg] = 1;
        out.push({ pkg: pkg, label: label });
      }
    }
    var atRaw = d.appsUpdatedAt;
    var at = typeof atRaw === 'string' ? Date.parse(atRaw) : num(atRaw, 0);
    if (!isFinite(at) || at < 0) at = 0;
    var cnt = Math.max(0, Math.floor(num(d.appsCount, 0)));
    if (!out.length && !at && !cnt) return null;
    return { apps: out.length ? out : null, updatedAt: at, count: out.length || cnt };
  }
  function mergeApps(a, b) {
    var da = cleanAppsDoc(a), db = cleanAppsDoc(b);
    if (!da) return db;
    if (!db) return da;
    var pick, other;
    /* 앱이 직접 목록을 올리면 book.t 는 건드리지 않으므로 appsUpdatedAt 을 먼저 본다 */
    if (da.updatedAt !== db.updatedAt) pick = da.updatedAt > db.updatedAt ? da : db;
    else pick = docT(a) >= docT(b) ? da : db;
    other = pick === da ? db : da;
    /* 태블릿이 마지막으로 보낸 목록을 쓴다. 목록 없는 기기(웹)가 목록을 지우지 않는다. */
    if (pick.apps) return pick;
    if (other.apps) return other;
    return pick;
  }

  /* ── 책(레벨·도감·캡슐뽑기·미션·보물상자) 기록 ──────────────
     여러 기기에서 같이 놀아도 잃지 않게 합치는 규칙:
     · 도감 아이템: 키별로 '처음 얻은 시각' 중 이른 값 — 한 기기에서 받은 친구는 계속 남는다
     · 캡슐 뽑기 횟수: 더 많이 뽑은 쪽
     · 미션 칸: 오늘/이번 주 키가 같으면 칸마다 큰 값, 다르면 최근 기간을 쓴다
     · 보물상자 연 날짜: 늦은 날짜(오늘 연 적이 있으면 다시 안 열린다)
     · 생활 미션: 같은 날이면 횟수·별은 큰 값 */
  var COLLECT_KINDS = ['learn', 'board', 'life', 'pet', 'star', 'capsule'];
  function countMap(v) {
    var out = {};
    for (var i = 0; i < COLLECT_KINDS.length; i++) {
      var k = COLLECT_KINDS[i];
      out[k] = Math.max(0, Math.floor(num(v && v[k], 0)));
    }
    return out;
  }
  function cleanCollect(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var hadTickets = raw.tickets !== undefined && raw.tickets !== null;
    var out = {
      items: {},
      capsule: { draws: 0, last: '', lastAt: 0 },
      tickets: hadTickets ? Math.max(0, Math.floor(num(raw.tickets, 0))) : 1,   /* 🎟️ 캡슐 티켓 */
      ticketsInit: !!raw.ticketsInit || !hadTickets,
      missions: { day: '', week: '', d: countMap(null), w: countMap(null), dChest: '', wChest: '' },
      life: { day: '', counts: {}, stars: 0 },
      seenLevel: 0,
      t: 0
    };
    if (raw.items && typeof raw.items === 'object') {
      for (var k in raw.items) {
        if (!Object.prototype.hasOwnProperty.call(raw.items, k)) continue;
        if (typeof k !== 'string' || k.length > 48 || !/^(figure|badge):[A-Za-z0-9_-]+$/.test(k)) continue;
        var at = num(raw.items[k], 0);
        if (at > 0) out.items[k] = at;
      }
    }
    if (raw.capsule && typeof raw.capsule === 'object') {
      out.capsule.draws = Math.max(0, Math.floor(num(raw.capsule.draws, 0)));
      out.capsule.last = typeof raw.capsule.last === 'string' ? raw.capsule.last.slice(0, 48) : '';
      out.capsule.lastAt = Math.max(0, num(raw.capsule.lastAt, 0));
    }
    if (raw.missions && typeof raw.missions === 'object') {
      out.missions.day = typeof raw.missions.day === 'string' ? raw.missions.day.slice(0, 10) : '';
      out.missions.week = typeof raw.missions.week === 'string' ? raw.missions.week.slice(0, 10) : '';
      out.missions.d = countMap(raw.missions.d);
      out.missions.w = countMap(raw.missions.w);
      out.missions.dChest = typeof raw.missions.dChest === 'string' ? raw.missions.dChest.slice(0, 10) : '';
      out.missions.wChest = typeof raw.missions.wChest === 'string' ? raw.missions.wChest.slice(0, 10) : '';
    }
    if (raw.life && typeof raw.life === 'object') {
      out.life.day = typeof raw.life.day === 'string' ? raw.life.day.slice(0, 10) : '';
      out.life.stars = Math.max(0, Math.floor(num(raw.life.stars, 0)));
      if (raw.life.counts && typeof raw.life.counts === 'object') {
        for (var c in raw.life.counts) {
          if (!Object.prototype.hasOwnProperty.call(raw.life.counts, c)) continue;
          if (typeof c !== 'string' || c.length > 24) continue;
          out.life.counts[c] = Math.max(0, Math.floor(num(raw.life.counts[c], 0)));
        }
      }
    }
    /* 생활 미션 확인 요청 — 아이가 보내고 부모님이 승인/다시 하기 (v0.9.21) */
    out.habitReqs = [];
    if (Array.isArray(raw.habitReqs)) {
      for (var hq = 0; hq < raw.habitReqs.length && out.habitReqs.length < 12; hq++) {
        var hr = raw.habitReqs[hq];
        if (!hr || typeof hr !== 'object') continue;
        var hid = String(hr.id || '').slice(0, 40);
        var hname = String(hr.name || '').slice(0, 24);
        if (!hid || !hname) continue;
        out.habitReqs.push({
          id: hid,
          habit: String(hr.habit || '').slice(0, 24),
          name: hname,
          emoji: String(hr.emoji || '🪥').slice(0, 12),
          at: Math.max(0, num(hr.at, 0)),
          state: (hr.state === 'ok' || hr.state === 'redo') ? hr.state : 'pending',
          decidedAt: Math.max(0, num(hr.decidedAt, 0)),
          rewardedAt: Math.max(0, num(hr.rewardedAt, 0)),
          handledAt: Math.max(0, num(hr.handledAt, 0))
        });
      }
    }
    out.seenLevel = Math.max(0, Math.floor(num(raw.seenLevel, 0)));
    out.t = Math.max(0, num(raw.t, 0));
    return out;
  }
  function mergeCounts(a, b) {
    var out = {};
    for (var i = 0; i < COLLECT_KINDS.length; i++) {
      var k = COLLECT_KINDS[i];
      out[k] = Math.max(num(a && a[k], 0), num(b && b[k], 0));
    }
    return out;
  }
  /* 생활 미션 확인 요청 합치기 — 같은 id 면 '결정된 쪽'(ok/redo)을 살린다.
     별 지급은 태블릿이 한 번만 하도록 rewardedAt 는 큰 값을 둔다. */
  function mergeHabitReqs(a, b) {
    var out = [], seen = {};
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (!r || typeof r !== 'object' || !r.id) continue;
        var cur = seen[r.id];
        if (!cur) { seen[r.id] = r; out.push(r); continue; }
        var state = (cur.state === 'pending' && r.state === 'pending') ? 'pending'
          : (num(r.decidedAt, 0) >= num(cur.decidedAt, 0)
              ? (r.state !== 'pending' ? r.state : cur.state)
              : (cur.state !== 'pending' ? cur.state : r.state));
        var merged = {
          id: cur.id,
          habit: cur.habit || r.habit,
          name: cur.name || r.name,
          emoji: cur.emoji || r.emoji,
          at: Math.min(num(cur.at, 0) || num(r.at, 0), num(r.at, 0) || num(cur.at, 0)) || 0,
          state: state,
          decidedAt: Math.max(num(cur.decidedAt, 0), num(r.decidedAt, 0)),
          rewardedAt: Math.max(num(cur.rewardedAt, 0), num(r.rewardedAt, 0)),
          handledAt: Math.max(num(cur.handledAt, 0), num(r.handledAt, 0))
        };
        seen[r.id] = merged;
        for (var k = 0; k < out.length; k++) if (out[k].id === merged.id) { out[k] = merged; break; }
      }
    }
    take(a); take(b);
    out.sort(function (x, y) { return num(x.at, 0) - num(y.at, 0); });
    return out.slice(-12);
  }

  function mergeCollect(a, b) {
    var ca = cleanCollect(a), cb = cleanCollect(b);
    if (!ca) return cb;
    if (!cb) return ca;
    var out = {
      items: {}, capsule: {}, tickets: 0, ticketsInit: false,
      missions: {}, life: {}, seenLevel: Math.max(ca.seenLevel, cb.seenLevel),
      t: Math.max(ca.t, cb.t)
    };
    /* 캡슐 티켓은 별과 같이 '더 최근 기록'의 값이다 — 큰 값을 고르면
       티켓을 쓰고 나서 동기화할 때 쓴 티켓이 도로 살아난다. */
    var newerCollect = ca.t >= cb.t ? ca : cb;
    out.tickets = Math.max(0, Math.floor(num(newerCollect.tickets, 0)));
    out.ticketsInit = !!(ca.ticketsInit || cb.ticketsInit);
    var ik;
    for (ik in ca.items) if (Object.prototype.hasOwnProperty.call(ca.items, ik)) out.items[ik] = ca.items[ik];
    for (ik in cb.items) {
      if (!Object.prototype.hasOwnProperty.call(cb.items, ik)) continue;
      out.items[ik] = out.items[ik] ? Math.min(out.items[ik], cb.items[ik]) : cb.items[ik];
    }
    out.capsule = {
      draws: Math.max(ca.capsule.draws, cb.capsule.draws),
      last: (ca.capsule.lastAt >= cb.capsule.lastAt ? ca.capsule.last : cb.capsule.last) || '',
      lastAt: Math.max(ca.capsule.lastAt, cb.capsule.lastAt)
    };
    var dayNewer = ca.missions.day >= cb.missions.day ? ca : cb;
    var dayOlder = dayNewer === ca ? cb : ca;
    var weekNewer = ca.missions.week >= cb.missions.week ? ca : cb;
    var weekOlder = weekNewer === ca ? cb : ca;
    out.missions = {
      day: dayNewer.missions.day,
      week: weekNewer.missions.week,
      d: dayNewer.missions.day === dayOlder.missions.day ? mergeCounts(ca.missions.d, cb.missions.d) : dayNewer.missions.d,
      w: weekNewer.missions.week === weekOlder.missions.week ? mergeCounts(ca.missions.w, cb.missions.w) : weekNewer.missions.w,
      dChest: ca.missions.dChest >= cb.missions.dChest ? ca.missions.dChest : cb.missions.dChest,
      wChest: ca.missions.wChest >= cb.missions.wChest ? ca.missions.wChest : cb.missions.wChest
    };
    var lifeNewer = ca.life.day >= cb.life.day ? ca.life : cb.life;
    var lifeOlder = ca.life.day >= cb.life.day ? cb.life : ca.life;
    var sameLifeDay = ca.life.day === cb.life.day;
    var counts = {};
    if (sameLifeDay) {
      for (var lk in ca.life.counts) if (Object.prototype.hasOwnProperty.call(ca.life.counts, lk)) counts[lk] = ca.life.counts[lk];
      for (var lk2 in cb.life.counts) {
        if (!Object.prototype.hasOwnProperty.call(cb.life.counts, lk2)) continue;
        counts[lk2] = Math.max(num(counts[lk2], 0), cb.life.counts[lk2]);
      }
    } else {
      for (var lk3 in lifeNewer.counts) if (Object.prototype.hasOwnProperty.call(lifeNewer.counts, lk3)) counts[lk3] = lifeNewer.counts[lk3];
    }
    out.life = {
      day: lifeNewer.day,
      counts: counts,
      stars: sameLifeDay ? Math.max(ca.life.stars, cb.life.stars) : lifeNewer.stars
    };
    out.habitReqs = mergeHabitReqs(ca.habitReqs, cb.habitReqs);
    return out;
  }

  /* 아이 정보(부모님 폰에서 처음 넣은 이름·생년월일) — 2026-12-05
     태블릿은 늘 기본 이름('유민')과 빈 생년월일을 들고 있어서, 그대로 병합하면
     부모님 폰이 넣은 기록이 지워진다. childProfile 은 더 최근 저장을 따로 골라
     이름·생년월일·처음 시작 완료 여부의 기준으로 쓴다. */
  function cleanChildProfile(p) {
    if (!p || typeof p !== 'object') return null;
    var name = String(p.name || '').trim().slice(0, 10);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(p.birth || '').trim());
    if (!name || !m) return null;
    return { name: name, birth: m[1] + '-' + m[2] + '-' + m[3], at: Math.max(0, Number(p.at) || 0) };
  }
  function mergeChildProfile(a, b) {
    var ca = cleanChildProfile(a), cb = cleanChildProfile(b);
    if (!ca) return cb;
    if (!cb) return ca;
    return ca.at >= cb.at ? ca : cb;
  }

  /* ── 별 지갑이 비었는지 (새 기기·처음 설치 상태) ───────────────
     업데이트·재연결 직후에는 로컬 저장본이 비어 있고 t(저장 시각)만 최신이다.
     그 상태를 '최신'으로 보면 서버의 별 기록을 0으로 덮어쓴다(제보된 별 초기화 버그).
     그래서 지갑에 활동이 전혀 없는 문서는 최신이어도 지갑 값의 기준으로 쓰지 않는다. */
  function walletHasActivity(b) {
    if (!b || typeof b !== 'object') return false;
    if (num(b.stars, 0) > 0 || num(b.used, 0) > 0 || num(b.placed, 0) > 0) return true;
    if (num(b.spent, 0) > 0 || num(b.tickets, 0) > 0 || num(b.giftStars, 0) > 0) return true;
    if (b.lessons && typeof b.lessons === 'object') {
      for (var k in b.lessons) {
        if (Object.prototype.hasOwnProperty.call(b.lessons, k)) return true;
      }
    }
    if (b.daily && num(b.daily.count, 0) > 0) return true;
    return false;
  }

  function mergeBook(local, remote) {
    if (!remote || typeof remote !== 'object') return local;
    if (!local || typeof local !== 'object') return remote;
    var lt = docT(local), rt = docT(remote);
    var newer = lt >= rt ? local : remote;
    var childProfile = mergeChildProfile(local.childProfile, remote.childProfile);
    var garage = mergeGarage(local.garage, remote.garage);
    var dead = mergeDeletedIds(local.requestsDeleted, remote.requestsDeleted);
    /* ── 별·쿠폰 지갑을 어느 쪽에서 가져올지 (v0.9.30) ────────────
       ① 보호자가 '모은 별 초기화'를 누른 시각(resetAt)이 상대 문서보다 나중이면
          그 기기의 0이 정답이다.
       ② 초기화가 없는데 한쪽 지갑만 완전히 비어 있으면(새 기기·업데이트 직후)
          비어 있지 않은 쪽을 지킨다 — 빈 지갑이 별을 0으로 덮어쓰지 않게.
       ③ 그 밖에는 예전처럼 '더 최근 문서'의 지갑을 따른다. */
    var lReset = num(local.resetAt, 0), rReset = num(remote.resetAt, 0);
    var wallet = newer;
    if (lReset > rReset && lReset > rt) wallet = local;
    else if (rReset > lReset && rReset > lt) wallet = remote;
    else if (lReset > 0 && lReset >= rReset) wallet = local;
    else if (rReset > 0 && rReset > lReset) wallet = remote;
    else if (!walletHasActivity(local) && walletHasActivity(remote)) wallet = remote;
    else if (!walletHasActivity(remote) && walletHasActivity(local)) wallet = local;
    var book = {
      t: Math.max(lt, rt),
      name: childProfile ? childProfile.name : newer.name,
      childAge: newer.childAge,
      childBirthdate: childProfile ? childProfile.birth : (typeof newer.childBirthdate === 'string' ? newer.childBirthdate : ''),
      profileSet: childProfile ? true : !!newer.profileSet,
      age: num(newer.age, 0),
      weeklyFocus: mergeWeeklyFocus(local.weeklyFocus, remote.weeklyFocus),
      todayDone: mergeTodayDone(local.todayDone, remote.todayDone),
      /* 별 지갑은 한 기기의 동일 시점 스냅샷으로 병합한다.
         stars/used 또는 giftStars를 기기별 최대값으로 따로 합치면,
         '한 번에 붙이기'로 차감한 잔액이 오래된 기기 값으로 되살아날 수 있다. */
      stars: num(wallet.stars, 0),
      used: num(wallet.used, 0),
      spent: num(wallet.spent, 0),
      /* 쿠폰(티켓)도 별처럼 더 최근 기기의 값을 따른다. 예전처럼 큰 값을 고르면
         쿠폰을 쓰고 나서 동기화할 때 쓴 쿠폰이 도로 늘어난다(차고 파츠·소원 쿠폰 공짜 구매). */
      tickets: num(wallet.tickets, 0),
      placed: num(wallet.placed, 0),
      giftStars: num(wallet.giftStars, 0),
      lessons: mergeLessons(local.lessons, remote.lessons),
      daily: mergeDaily(local.daily, remote.daily),
      coupons: unionById(local.coupons, remote.coupons),
      requests: mergeRequests(local.requests, remote.requests, dead),
      /* 반려된 소원 쿠폰 돌려주기 기록 — 태블릿이 1회만 더하도록 함께 주고받는다 */
      refunds: mergeRefunds(local.refunds, remote.refunds),
      /* 선물은 '더 최신 문서'의 값을 그대로 따른다.
         이미 받아 null이 된 선물을 예전 서버 값으로 되살리지 않는다(선물이 계속 주던 버그). */
      gift: newer.gift !== undefined ? (newer.gift || null) : null,
      lastGiftAt: Math.max(num(local.lastGiftAt, 0), num(remote.lastGiftAt, 0)),
      reward: mergeReward(local.reward, remote.reward),
      weeklyWish: (function(){
        var a=local.weeklyWish,b=remote.weeklyWish;
        if(!a)return b||null; if(!b)return a;
        /* 선택(selectedAt)·달성(completedAt)·초기화(clearedAt) 중 가장 최근 시각을 가진 쪽이 이긴다.
           이게 없으면 태블릿에서 '다시 고르기'로 지운 선택을 서버의 예전 선택이 덮어쓴다. */
        function wwAt(x){return Math.max(Number(x.wishDoneAt||0),Number(x.completedAt||0),Number(x.redeemedAt||0),Number(x.ticketAt||0),Number(x.selectedAt||0),Number(x.clearedAt||0));}
        return wwAt(b)>wwAt(a)?b:a;
      })()
    };
    if (dead.length) book.requestsDeleted = dead;   /* 부모가 지운 약속·쿠폰 기록(되살아나지 않게) */
    /* 보호자가 '모은 별 초기화'를 누른 시각 — 다음 병합에서도 초기화가 유지되게 함께 넘긴다 */
    var resetAt = Math.max(lReset, rReset);
    if (resetAt > 0) book.resetAt = resetAt;
    if (!book.refunds.length) delete book.refunds;   /* 환불 기록이 없으면 칸을 두지 않는다(쓸데없는 업로드 방지) */
    if (childProfile) book.childProfile = childProfile;   /* 부모님 폰에서 넣은 아이 정보는 태블릿 기본값에 지지 않는다 */
    var collect = mergeCollect(local.book, remote.book);
    if (collect) book.book = collect;   /* 레벨·도감·캡슐뽑기·미션·보물상자 기록 */
    if (garage) book.garage = garage;   /* 차고를 한 번도 안 바꿨으면 키를 아예 넣지 않는다 */
    var appsDoc = mergeApps(local, remote);
    if (appsDoc) {   /* 부모님 폰에서 앱을 고를 때 쓰는 설치 앱 목록 + 받은 시각·개수 */
      if (appsDoc.apps) book.apps = appsDoc.apps;
      if (appsDoc.updatedAt) book.appsUpdatedAt = appsDoc.updatedAt;
      book.appsCount = appsDoc.count;
    }
    var presence = mergePresence(local.presence, remote.presence);
    if (presence) book.presence = presence;   /* 부모님 폰 상단의 태블릿 상태 배지 */
    var usage = mergeUsage(local.usage, remote.usage);
    if (usage) book.usage = usage;            /* 부모님 폰 '리포트' 탭의 사용 기록 */
    var upd = mergeUpdate(local.update, remote.update);
    if (upd) book.update = upd;               /* 부모님 폰 '앱·계정' 탭의 업데이트 상태 */
    var eye = mergeEye(local.eye, remote.eye);
    if (eye) book.eye = eye;                  /* 부모님 폰 '시간·취침' 탭의 눈 보호 상태 */
    var beacon = mergeBeaconState(local.beacon, remote.beacon);
    if (beacon) book.beacon = beacon;         /* 비콘 현재 상태 한 덩어리 — 웹은 보존만(Phase 1 규격, UI 없음) */
    var sa = mergeSettingsApplied(local.settingsApplied, remote.settingsApplied);
    if (sa) book.settingsApplied = sa;        /* 보호자 설정이 태블릿에 적용된 개정(#20) */
    var device = cleanDevice(newer.device);
    if (device) book.device = device;         /* 태블릿 기기 상태(기기 소유자·사용 정보 접근) */
    return book;
  }

  /* ── 서버 통신 ─────────────────────────────────────────── */
  var state = { busy: false, error: '', lastSync: cfg.lastSync || 0, pending: false, manual: false, nextTryAt: 0 };
  var listeners = [];
  function emit() {
    telMaybeSession();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](status()); } catch (e) {}
    }
    renderCard();
    updateLock();
  }
  function onStatus(cb) { if (typeof cb === 'function') listeners.push(cb); }

  function status() {
    return {
      signedIn: signedIn(),
      email: (cfg.session && cfg.session.user && cfg.session.user.email) || cfg.email || '',
      lastSync: state.lastSync,
      busy: state.busy,
      manual: state.manual,
      pending: state.pending,
      error: state.error,
      expired: !signedIn() && !!cfg.expired,
      settings: settings()
    };
  }

  function rowIdPath(extra) {
    return '/rest/v1/family_state?id=eq.' + encodeURIComponent(getFamilyId()) + (extra || '');
  }

  /** 마지막으로 서버에서 받아 둔 아이 기록 — 외부 앱을 열기 직전 즉시 올릴 때 합친다 */
  var lastRemoteBook = null;

  function pullOnce() {
    return request('GET', rowIdPath('&select=book,settings,book_updated_at,settings_updated_at'))
      .then(function (rows) {
        var row = (rows && rows[0]) || null;
        lastRemoteBook = (row && row.book && typeof row.book === 'object') ? row.book : null;
        return row;
      });
  }

  /* ── 외부 앱을 열기 직전 '앱 이용 중' 상태를 바로 올린다 (v0.9.21) ───────
     WebView 가 백그라운드로 멈추면 보통 syncNow(내려받기 → 합치기 → 올리기)는
     끝나지 못해, 75초 뒤 부모님 폰에 '⚫ 오프라인'으로 떨어졌다.
     그래서 launchApp 직전에 지금 기록(마지막 서버 기록과 합친 것)을 keepalive 로 바로 PATCH 한다.
     keepalive 본문은 64KB 까지라, 넘으면 사용 기록 상세(days)만 잠시 줄여 보낸다
     — 다음 정기 동기화가 곧 전체 기록으로 되돌린다. */
  function pushPresenceNow() {
    if (!signedIn() || !app || typeof app.getBook !== 'function') return false;
    /* 토큰이 곧 만료되면 일반 syncNow 가 갱신하게 두고 여기서는 보내지 않는다 */
    if (!cfg.session || !cfg.session.expires_at || cfg.session.expires_at < nowMs() + 60000) return false;
    var local = null;
    try { local = app.getBook(); } catch (e) { return false; }
    if (!local || typeof local !== 'object') return false;
    var doc = mergeBook(local, lastRemoteBook) || local;
    var body = { book: doc, book_updated_at: docT(doc), updated_at: new Date().toISOString() };
    var text = JSON.stringify(body);
    if (text.length > 60000 && doc.usage && Array.isArray(doc.usage.days)) {
      body.book = Object.assign({}, doc, { usage: Object.assign({}, doc.usage, { days: [] }) });
      text = JSON.stringify(body);
    }
    if (text.length > 60000) return false;
    try {
      fetch(endpoint() + rowIdPath(), {
        method: 'PATCH',
        headers: headers({ 'Prefer': 'return=minimal' }),
        body: text,
        keepalive: true,
        cache: 'no-store'
      }).then(function (res) {
        if (res && res.ok) {
          state.lastSync = nowMs();
          cfg.lastSync = state.lastSync;
          cfg.bookT = Math.max(cfg.bookT || 0, docT(doc));
          saveCfg();
        }
      }).catch(function () {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function pushBook(book) {
    var data = book;
    if (!data && app && typeof app.getBook === 'function') {
      try { data = app.getBook(); } catch (e) { data = null; }
    }
    if (!data) return Promise.resolve();
    return ensureToken().then(function () {
      return request('PATCH', rowIdPath(),
        { book: data, book_updated_at: docT(data), updated_at: new Date().toISOString() },
        { 'Prefer': 'return=minimal' });
    });
  }

  function pushSettings() {
    var s = settings();
    return ensureToken().then(function () {
      return request('PATCH', rowIdPath(),
        { settings: s, settings_updated_at: cfg.settingsT || nowMs(), updated_at: new Date().toISOString() },
        { 'Prefer': 'return=minimal' });
    });
  }

  /* ── 🌙 화면 끄기 실행 결과를 부모님 폰에 돌려보낸다 (2026-12-25) ─────────
     부모가 요청마다 고유 id(screenOffReq.id)를 붙여 보내면, 태블릿이 실제 실행 결과
     (ok / fail / unsupported)를 같은 id(screenOffAck)로 적어 둔다.
     · 새로운 DB 칸 없이 settings JSON 안에만 둔다.
     · 서버 최신 설정을 다시 읽어 screenOffAck 만 얹는다 — 그사이 부모가 보낸 다른 설정을 덮지 않는다.
     · settings_updated_at 은 바꾸지 않는다 — 부모님 '설정 적용 확인'(#20)과 이 요청의 개정이 그대로 유지되게.
     · 실패하면 pendingScreenOffAck 에 남겨 두고 다음 동기화 때 다시 올린다. */
  var pendingScreenOffAck = null;
  var screenOffAckPushing = false;
  var remoteScreenOffAck = null;   /* 이번 동기화에서 서버에 있던 응답 — 다시 올릴지 판단한다 */
  function ackScreenOff(id, result) {
    id = String(id == null ? '' : id).trim().slice(0, 64);
    if (!id) return Promise.resolve(false);
    result = (result === 'ok' || result === 'fail' || result === 'unsupported') ? result : 'fail';
    var cur = settings();
    var ack = cur.screenOffAck;
    if (!ack || ack.id !== id || ack.result !== result) {
      ack = { id: id, result: result, at: nowMs() };
      cfg.settings = normalizeSettings(Object.assign({}, cur, { screenOffAck: ack }));
      saveCfg();
      emit();
    }
    pendingScreenOffAck = ack;
    return flushScreenOffAck();
  }
  function flushScreenOffAck() {
    var ack = pendingScreenOffAck;
    if (!ack || !signedIn() || screenOffAckPushing) return Promise.resolve(false);
    screenOffAckPushing = true;
    return ensureToken()
      .then(function () {
        return request('GET', rowIdPath('&select=settings,settings_updated_at'));
      })
      .then(function (rows) {
        var row = rows && rows[0];
        if (!row || !row.settings || typeof row.settings !== 'object') return false;
        var srv = normalizeSettings(row.settings);
        if (srv.screenOffAck && srv.screenOffAck.id === ack.id && srv.screenOffAck.result === ack.result) return true;
        /* 그새 서버에 다른 화면 끄기 요청이 들어왔으면 이 옛 응답은 버린다 — 새 요청은 다음 동기화가 처리한다 */
        if (srv.screenOffReq && srv.screenOffReq.id && srv.screenOffReq.id !== ack.id) return true;
        srv.screenOffAck = ack;
        var ts = num(row.settings_updated_at, 0) || cfg.settingsT || nowMs();
        return request('PATCH', rowIdPath(), { settings: srv, settings_updated_at: ts },
          { 'Prefer': 'return=minimal' }, { keepalive: true }).then(function () { return true; });
      })
      .then(function (ok) {
        if (ok) pendingScreenOffAck = null;
        return ok;
      })
      .catch(function () { return false; })
      .then(function (ok) { screenOffAckPushing = false; return ok; });
  }

  /* ── 부모님 폰 잠금화면 푸시 (send-parent-push Edge Function) ────
     생활 미션 확인 요청·소원/약속 쿠폰 요청을 보낸 직후 부른다.
     실패해도 화면 동작에는 영향이 없다(알림만 못 간다). */
  function notifyParent(kind, opts) {
    if (!signedIn()) return Promise.resolve(false);
    var o = opts || {};
    return ensureToken().then(function () {
      var token = cfg.session && cfg.session.access_token;
      if (!token) return false;
      var payload = { familyId: getFamilyId(), kind: String(kind || 'habit') };
      if (o.title) payload.title = String(o.title).slice(0, 80);
      if (o.body) payload.body = String(o.body).slice(0, 200);
      if (o.url) payload.url = String(o.url).slice(0, 300);
      return fetch(endpoint() + '/functions/v1/send-parent-push', {
        method: 'POST',
        headers: {
          'apikey': anonKey(),
          'Authorization': 'Bearer ' + token,
          'Content-Type': 'application/json'
        },
        cache: 'no-store',
        body: JSON.stringify(payload)
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    }).catch(function () { return false; });
  }

  /* 행이 아직 없으면 만든다 (가족 1행) */
  function createRow(book) {
    var body = {
      id: getFamilyId(),
      book: book || {},
      settings: settings(),
      book_updated_at: docT(book),
      settings_updated_at: cfg.settingsT || nowMs()
    };
    return request('POST', '/rest/v1/family_state', body, { 'Prefer': 'resolution=ignore-duplicates,return=minimal' });
  }

  function syncNow(force) {
    if (!signedIn()) {
      state.error = cfg.session ? '' : (cfg.expired ? '로그인이 만료됐어요' : '로그인이 필요해요');
      emit(); return Promise.resolve(false);
    }
    /* 동기화 중에 바뀐 기록을 놓치지 않게, 끝나는 대로 한 번 더 돈다 */
    if (state.busy) { state.rerun = true; return Promise.resolve(false); }
    /* 실패한 뒤에는 60초 쉬었다가 다시 시도한다(짧은 간격 재시도로 서버를 두드리지 않게).
       부모님이 '지금 동기화'를 누른 경우(force)에는 바로 시도한다. */
    if (!force && state.nextTryAt && nowMs() < state.nextTryAt) return Promise.resolve(false);
    state.manual = !!force;
    state.busy = true; state.error = ''; emit();
    var prevSettings = settings();

    return ensureToken()
      .then(ensureIdentity)
      .then(function () { return pullOnce(); })
      .then(function (row) {
        if (!row) {
          /* 서버에 아직 없다: 이 태블릿 기록으로 만든다 */
          var book0 = null;
          try { book0 = app && typeof app.getBook === 'function' ? app.getBook() : null; } catch (e) {}
          return createRow(book0).then(function () {
            state.lastSync = nowMs(); cfg.lastSync = state.lastSync; saveCfg();
            return true;
          });
        }

        var remoteBook = row.book && typeof row.book === 'object' ? row.book : null;
        var remoteSettings = row.settings && typeof row.settings === 'object' ? row.settings : null;
        var remoteSettingsT = num(row.settings_updated_at, 0);
        remoteScreenOffAck = (remoteSettings && remoteSettings.screenOffAck && typeof remoteSettings.screenOffAck === 'object'
          && typeof remoteSettings.screenOffAck.id === 'string')
          ? { id: remoteSettings.screenOffAck.id, result: String(remoteSettings.screenOffAck.result || '') } : null;

        /* 1) 부모 설정: 서버가 더 최신이면 적용 */
        var changedSettings = false;
        if (remoteSettings && (remoteSettingsT > cfg.settingsT || !cfg.settings)) {
          cfg.settings = normalizeSettings(remoteSettings);
          cfg.settingsT = remoteSettingsT;
          changedSettings = true;
        } else if (!cfg.settings) {
          cfg.settings = normalizeSettings(null);
          cfg.settingsT = cfg.settingsT || nowMs();
        }

        /* 2) 아이 기록 병합 */
        var localBook = null;
        try { localBook = app && typeof app.getBook === 'function' ? app.getBook() : null; } catch (e) {}
        var merged = mergeBook(localBook, remoteBook);

        var remoteJson = remoteBook ? JSON.stringify(omitT(remoteBook)) : '';
        var localJson = localBook ? JSON.stringify(omitT(localBook)) : '';
        var mergedJson = merged ? JSON.stringify(omitT(merged)) : '';
        var needPush = !!merged && mergedJson !== remoteJson;

        if (merged && mergedJson !== localJson && app && typeof app.applyBook === 'function') {
          try { app.applyBook(merged); } catch (e) {}
        }
        if (changedSettings) applySettingsToApp(prevSettings, settings());

        state.lastSync = nowMs();
        cfg.lastSync = state.lastSync;
        if (merged) cfg.bookT = Math.max(cfg.bookT || 0, docT(merged));
        saveCfg();

        /* 태블릿 '기기 설정'에서 직접 바꾼 잠금 설정도 부모 쪽과 맞춘다 */
        var lockChanged = false;
        try {
          var lk = app && typeof app.getLockSettings === 'function' ? app.getLockSettings() : null;
          if (lk && (!!cfg.settings.lockOn !== !!lk.lockOn
            || cfg.settings.lockStart !== lk.lockStart
            || cfg.settings.lockEnd !== lk.lockEnd)) {
            cfg.settings = normalizeSettings(Object.assign({}, cfg.settings, lk));
            cfg.settingsT = nowMs();
            lockChanged = true;
          }
        } catch (e) {}

        var chain = Promise.resolve();
        if (needPush) chain = chain.then(function () { return pushBook(merged); });
        if (lockChanged) chain = chain.then(pushSettings);
        return chain.then(function () { return true; });
      })
      .then(function (ok) {
        var again = state.rerun;
        state.rerun = false;
        state.busy = false; state.pending = !!again; state.error = ''; state.manual = false;
        state.nextTryAt = 0;
        /* #20: 이번 동기화에서 확정한 설정 개정을 앱에 알려 둔다 —
           앱이 book.settingsApplied 로 기록해 다음 동기화에 올린다 */
        try {
          if (app && typeof app.noteSettingsApplied === 'function') app.noteSettingsApplied(cfg.settingsT);
        } catch (e) {}
        /* 아직 서버에 못 올린 화면 끄기 응답이 있으면(앱을 껐다 켠 경우 포함) 지금 다시 올린다 */
        try {
          if (!pendingScreenOffAck) {
            var la = settings().screenOffAck;
            if (la && la.id && (!remoteScreenOffAck || remoteScreenOffAck.id !== la.id || remoteScreenOffAck.result !== la.result)) {
              pendingScreenOffAck = la;
            }
          }
          if (pendingScreenOffAck) flushScreenOffAck();
        } catch (e) {}
        emit();
        if (again) setTimeout(function () { syncNow(false); }, 0);
        return ok;
      })
      .catch(function (e) {
        state.busy = false;
        state.manual = false;
        state.rerun = false;   /* 실패하면 60초 뒤에 다시 시도한다 */
        state.nextTryAt = nowMs() + 60000;
        if (e && (e.expired || (e.code === 'signed_out' && signedIn()))) {
          /* 서버가 토큰을 거절했다 — 세션 삭제 + 만료 표시 */
          dropExpiredSession();
          state.error = '로그인이 만료됐어요';
        } else if (e && e.code === 'signed_out') {
          state.error = cfg.expired ? '로그인이 만료됐어요' : '로그인이 필요해요';
        } else if (e && e.status === 401) {
          /* REST 요청이 401 — 토큰이 거절됐으니 만료로 본다 */
          dropExpiredSession();
          state.error = '로그인이 만료됐어요';
        } else if (e && e.status === 403) {
          state.error = '권한이 없어요 (이 계정의 기록을 열 수 없어요)';
        } else {
          /* 인터넷 끊김·5xx — 세션은 그대로 두고 다음 주기에 다시 시도한다 */
          state.error = '동기화하지 못했어요 (오프라인이면 이따 다시)';
        }
        /* 동기화·저장 실패를 오류 로그로 남긴다(토큰이 살아 있을 때만 — 만료로 로그아웃된 뒤에는 못 보낸다) */
        try {
          if (signedIn()) byeolTrack('error', 'sync_error', {
            where: state.manual ? 'manual' : 'auto', status: httpStatus(e), msg: String((e && e.message) || '')
          });
        } catch (_) {}
        emit();
        return false;
      });
  }

  /* ── 자동 동기화 ───────────────────────────────────────── */
  var pushTimer = null;
  function markDirty() {
    if (!signedIn()) return;
    state.pending = true;
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      pushTimer = null;
      syncNow(false);
    }, PUSH_DELAY);
  }

  var pollTimer = null;
  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(function () {
      if (!signedIn()) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncNow(false);
    }, POLL_MS);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && signedIn()) syncNow(false);
    });
  }

  /* ── 잠금 (부모 원격 잠금 · 사용 시간 제한) ─────────────── */
  function minutesOf(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
    if (!m) return -1;
    return (parseInt(m[1], 10) % 24) * 60 + (parseInt(m[2], 10) % 60);
  }

  function scheduledLock(s) {
    if (!s || !s.lockOn) return false;
    var d = new Date();
    var cur = d.getHours() * 60 + d.getMinutes();
    var a = minutesOf(s.lockStart), b = minutesOf(s.lockEnd);
    if (a < 0 || b < 0 || a === b) return false;
    if (a < b) return cur >= a && cur < b;
    return cur >= a || cur < b;   /* 자정을 넘는 시간대 (예: 21:00~07:00) */
  }

  /* sync.js 가 직접 덮는 잠금은 '부모가 지금 잠금' 하나뿐이다.
     시간 제한(잠금 시작·끝)은 앱 안의 잠금 화면(state.lock)이 담당하고,
     부모 폰에서 바꾼 시각은 applySettings 로 그쪽 설정에 넣어 준다. */
  function locked() {
    return !!settings().remoteLock;
  }
  function remoteLocked() {
    return !!settings().remoteLock;
  }

  var lockTimer = null;
  function updateLock() {
    var el = typeof document !== 'undefined' ? document.getElementById('famLock') : null;
    if (!el) return;
    var s = settings();
    /* 2026-12-07 (v0.9.33): 런처(index.html)는 자기 잠금 화면(#sleepLock)으로 '지금은 쉬는 시간이에요'를
       띄운다 — 부모님 폰에서 잠그면 다른 앱을 보고 있어도 앱이 직접 잠근다.
       두 잠금 화면이 겹치지 않게, 런처 화면에서는 이 오버레이를 쓰지 않는다. */
    if (typeof document !== 'undefined' && document.getElementById('sleepLock')) {
      el.hidden = true;
      if (lockTimer) { clearInterval(lockTimer); lockTimer = null; }
      return;
    }
    var guardianOpen = false;
    var g = document.getElementById('guardianSheet');
    if (g) guardianOpen = !g.hidden;
    var show = locked() && !guardianOpen;
    el.hidden = !show;
    if (show) {
      var sub = el.querySelector('.fam-lock-sub');
      var hint = el.querySelector('.fam-lock-hint');
      if (sub) {
        sub.textContent = s.remoteLock
          ? '부모님이 지금은 쉬는 시간으로 정했어요.'
          : '자는 시간이에요. 부모님이 정한 시간에 다시 열려요.';
      }
      if (hint) hint.textContent = s.remoteLock ? '부모님 폰에서 다시 열어 줄 수 있어요' : (s.lockStart + ' ~ ' + s.lockEnd + ' 동안 잠겨요');
    }
    if (lockTimer) { clearInterval(lockTimer); lockTimer = null; }
    if (s.remoteLock || s.lockOn) {
      lockTimer = setInterval(function () { updateLock(); }, 20000);
    }
  }

  /* ── 기기 설정 카드(가족 동기화) ────────────────────────── */
  var cardBuilt = false;
  function timeLabel(ts) {
    if (!ts) return '아직 없음';
    try {
      var d = new Date(ts);
      return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    } catch (e) { return '아직 없음'; }
  }

  /* ── 가족 연결 코드 (아빠·엄마 각자 아이디) ─────────────────
     2026-12-02: 태블릿이 만든 코드를 엄마·아빠가 각자 자기 계정으로
     parent.html 에 로그인해 넣으면 같은 가족 기록에 연결된다.
     역할(mom/dad)은 family_members 에 저장되어 호출·목소리·알림을 구분한다.
     2026-12-13 보안 강화: 코드는 서버 함수(byeol_create_invite)가 무작위 8자리로 만들고
     15분 뒤 만료된다. 태블릿은 family_invites 에 직접 insert 하지 않는다(권한·정책으로 막혀 있다).
     supabase/sql/2026-12-13-family-invite-hardening.sql 을 먼저 실행해야 새 코드가 만들어진다. */
  var famCode = { code: '', loading: false, members: [], err: '', at: 0 };
  var ROLE_LABEL = { mom: '👩 엄마', dad: '👨 아빠' };
  /* 서버 만료(15분)보다 짧게 잡아, 화면에 보여 준 코드가 곧바로 만료되지 않게 한다 */
  var FAM_CODE_REUSE_MS = 8 * 60 * 1000;
  function famRows(path) { return request('GET', path); }

  function createFamCode() {
    var uid = (sessionUser() && sessionUser().id) || '';
    if (!uid) return Promise.resolve('');
    return request('POST', '/rest/v1/rpc/byeol_create_invite', { p_family_id: getFamilyId() })
      .then(function (res) {
        var r = Array.isArray(res) ? res[0] : res;
        var code = r && r.ok && /^[0-9]{6,8}$/.test(String(r.code)) ? String(r.code) : '';
        if (!code) throw Object.assign(new Error('가족 연결 코드를 만들지 못했어요'), { status: 500, reason: String((r && r.reason) || 'no-code') });
        return code;
      });
  }

  function loadFamCode() {
    if (!signedIn()) {
      famCode.code = ''; famCode.members = []; famCode.err = '';
      renderFamCode();
      return Promise.resolve(false);
    }
    if (famCode.loading) return Promise.resolve(false);
    famCode.loading = true;
    renderFamCode();
    var fid = encodeURIComponent(getFamilyId());
    return request('GET', '/rest/v1/family_invites?family_id=eq.' + fid + '&select=code,created_at&order=created_at.desc&limit=1')
      .then(function (rows) {
        var row = rows && rows[0];
        var code = row && /^[0-9]{6,8}$/.test(String(row.code)) ? String(row.code) : '';
        /* 서버에서 15분 뒤 만료되므로, 8분 넘은 코드는 새로 만든다 */
        var born = row && row.created_at ? Date.parse(row.created_at) : 0;
        var fresh = born > 0 && (nowMs() - born) < FAM_CODE_REUSE_MS;
        if (code && fresh) { famCode.code = code; return null; }
        return createFamCode().then(function (c) { famCode.code = c || ''; });
      })
      .then(function () {
        return request('GET', '/rest/v1/family_members?family_id=eq.' + fid + '&select=role,display_name,created_at&order=created_at');
      })
      .then(function (rows) {
        famCode.members = Array.isArray(rows) ? rows : [];
        famCode.err = '';
      })
      .catch(function (e) {
        var st = httpStatus(e);
        famCode.err = (st === 401 || st === 403)
          ? '가족 코드를 불러오지 못했어요 (로그인을 다시 확인해 주세요).'
          : '가족 코드를 불러오지 못했어요 (인터넷을 확인해 주세요).';
      })
      .then(function () {
        famCode.loading = false; famCode.at = nowMs();
        renderFamCode();
        return !!famCode.code;
      });
  }

  function renderFamCode() {
    var val = document.getElementById('famCodeVal');
    var list = document.getElementById('famMemberList');
    var st = document.getElementById('famCodeState');
    var copy = document.getElementById('famCodeCopy');
    if (!val) return;
    var on = signedIn();
    val.textContent = famCode.code ? famCode.code.split('').join(' ') : (on ? (famCode.loading ? '· · · · · · · ·' : '－ － － － － － － －') : '－ － － － － － － －');
    val.setAttribute('data-on', famCode.code ? '1' : '0');
    if (copy) copy.disabled = !famCode.code;
    if (st) {
      st.textContent = !on
        ? '먼저 이 태블릿에서 로그인하면 코드가 만들어져요.'
        : (famCode.err || (famCode.code
            ? '엄마·아빠 폰에서 부모님 앱을 열고 이 코드를 넣어 주세요. 코드는 15분 동안만 쓸 수 있고 이 태블릿에만 보여요.'
            : '코드를 만드는 중…'));
    }
    if (list) {
      list.innerHTML = '';
      if (!on) return;
      if (!famCode.members.length) {
        var li = document.createElement('li');
        li.className = 'fam-member empty';
        li.textContent = '아직 연결된 부모님이 없어요';
        list.appendChild(li);
        return;
      }
      famCode.members.forEach(function (m) {
        var li = document.createElement('li');
        li.className = 'fam-member';
        var who = document.createElement('b');
        who.textContent = ROLE_LABEL[m.role] || (m.role === 'mom' ? '👩 엄마' : '👨 아빠');
        li.appendChild(who);
        /* 이름이 '엄마'/'아빠'처럼 역할과 같으면 또 쓰지 않는다 */
        var bare = m.role === 'mom' ? '엄마' : '아빠';
        if (m.display_name && m.display_name !== bare) {
          var name = document.createElement('small');
          name.textContent = m.display_name;
          li.appendChild(name);
        }
        list.appendChild(li);
      });
    }
  }

  /* ── 가족 연결 끊기 (v0.9.30) ───────────────────────────
     이 태블릿(가족 기록의 주인)에 붙은 부모님 계정과 초대 코드를 지운다.
     · family_members: 이 family_id 의 구성원 행 삭제 (RLS: 주인 계정 + 'family' 만 허용)
     · family_invites: 지금까지 만든 가족 연결 코드 삭제
     그 뒤 loadFamCode() 가 새 코드를 만들어 다시 연결할 수 있게 한다. */
  function disconnectFamily() {
    if (!signedIn()) return Promise.resolve(false);
    var fid = encodeURIComponent(getFamilyId());
    return request('DELETE', '/rest/v1/family_members?family_id=eq.' + fid, null, { 'Prefer': 'return=minimal' })
      .catch(function (e) {
        /* 구성원이 없거나 지울 행이 없으면 그냥 넘어간다 */
        if (e && (e.status === 200 || e.status === 204 || e.status === 404)) return null;
        throw e;
      })
      .then(function () {
        return request('DELETE', '/rest/v1/family_invites?family_id=eq.' + fid, null, { 'Prefer': 'return=minimal' })
          .catch(function (e) {
            if (e && (e.status === 200 || e.status === 204 || e.status === 404)) return null;
            throw e;
          });
      })
      .then(function () {
        famCode.code = '';
        famCode.members = [];
        famCode.err = '';
        renderFamCode();
        return loadFamCode();
      });
  }

  function buildCard() {
    var host = document.getElementById('famSyncCard');
    if (!host || cardBuilt) return null;
    cardBuilt = true;
    host.innerHTML = [
      '<h3 data-i18n="kid.fam.codeTitle">🔑 가족 연결 코드</h3>',
      '<p class="g-hint" data-i18n-html="kid.fam.codeHint">엄마·아빠가 <b>각자 자기 아이디</b>로 부모님 폰에서 부모님 앱을 열고 아래 8자리 코드를 넣으면 이 태블릿에 연결돼요. 코드는 15분 동안만 쓸 수 있어요. 연결하면 호출·목소리·알림이 <b>아빠/엄마로 자동 구분</b>되고, 아이 요청 알림이 두 폰 모두에 와요.</p>',
      '<div class="fam-code-box"><b id="famCodeVal" data-on="0">－ － － － － － － －</b><button class="btn soft" id="famCodeCopy" type="button" data-i18n="kid.fam.copy">복사</button></div>',
      '<ul class="fam-members" id="famMemberList"></ul>',
      '<p class="g-hint" id="famCodeState">먼저 이 태블릿에서 로그인하면 코드가 만들어져요.</p>',
      /* 2026-12-06 · 연결된 부모님 폰을 끊고 새 코드로 다시 연결할 수 있게 */
      '<div class="g-actions fam-disc">',
      '  <button class="btn" id="famDisconnect" type="button" data-i18n="kid.fam.disconnect">연결 끊기</button>',
      '  <span class="g-state" id="famDiscState" role="status"></span>',
      '</div>',
      '<div class="fam-sep" aria-hidden="true"></div>',
      '<h3 data-i18n="kid.fam.syncTitle">가족 동기화 · 부모 폰 제어</h3>',
      '<p class="g-hint" data-i18n-html="kid.fam.syncHint">처음 화면에서 로그인한 계정이 그대로 가족 동기화 계정이 돼요. 같은 계정으로 부모님 폰에서 <b>부모님 앱</b>을 열면 아이의 별·기록이 하나로 이어지고, 부모님 폰에서 유튜브 시청 시간·잠금을 바꿀 수 있어요. 연결하지 않아도 이 태블릿은 그대로 쓸 수 있어요.</p>',
      '<p class="fam-state" id="famState">확인 중…</p>',
      '<div id="famLoginBox" hidden>',
      '  <label class="fam-field"><span data-i18n="kid.fam.email">부모 이메일</span><input id="famEmail" type="email" inputmode="email" autocomplete="username" enterkeyhint="next" placeholder="부모 이메일" data-i18n-placeholder="kid.fam.emailPh"></label>',
      '  <label class="fam-field"><span data-i18n="kid.fam.password">비밀번호</span><div class="fam-password-wrap"><input id="famPass" type="password" autocomplete="current-password" enterkeyhint="go" placeholder="부모 계정 비밀번호" data-i18n-placeholder="kid.fam.passPh"><button class="fam-show-pass" id="famShowPass" type="button">보기</button></div></label>',
      '  <div class="g-actions"><button class="btn primary" id="famLogin" type="button" data-i18n="kid.fam.login">로그인</button></div>',
      '  <p class="g-hint" data-i18n-html="kid.fam.loginHint">처음 로그인한 계정으로 자동 연결돼요. 다른 계정으로 연결하려면 여기서 로그인하세요. 부모님 폰에서는 <b>부모님 앱</b>을 열어 같은 계정으로 들어옵니다.</p>',
      '</div>',
      '<div id="famOnBox" hidden>',
      '  <p class="fam-line"><span data-i18n="kid.fam.who">로그인</span><b id="famWho">—</b></p>',
      '  <p class="fam-line"><span data-i18n="kid.fam.lastSync">마지막 동기화</span><b id="famLast">—</b></p>',
      '  <p class="fam-line"><span data-i18n="kid.fam.parentCfg">부모 설정</span><b id="famCfg">—</b></p>',
      '  <div class="g-actions">',
      '    <button class="btn primary" id="famNow" type="button" data-i18n="kid.fam.syncNow">지금 동기화</button>',
      '    <button class="btn" id="famOut" type="button" data-i18n="kid.fam.logout">로그아웃</button>',
      '    <button class="btn" id="famOpenPassword" type="button" data-i18n="kid.fam.changePw">비밀번호 변경</button>',
      '  </div>',
      '  <div id="famPasswordBox" hidden>',
      '    <label class="fam-field"><span data-i18n="kid.fam.newPw">새 비밀번호 (8자 이상)</span><input id="famNewPassword" type="password" autocomplete="new-password" placeholder="새 비밀번호" data-i18n-placeholder="kid.fam.newPwPh"></label>',
      '    <label class="fam-field"><span data-i18n="kid.fam.confirmPw">새 비밀번호 확인</span><input id="famConfirmPassword" type="password" autocomplete="new-password" placeholder="한 번 더 입력" data-i18n-placeholder="kid.fam.confirmPwPh"></label>',
      '    <div class="g-actions"><button class="btn primary" id="famSavePassword" type="button" data-i18n="kid.fam.savePw">변경 저장</button><button class="btn" id="famCancelPassword" type="button" data-i18n="kid.fam.cancel">취소</button></div>',
      '  </div>',
      '</div>',
      '<p class="g-hint" id="famErr" role="status"></p>',
      '<div class="fam-sep" aria-hidden="true"></div>',
      '<p class="fam-line"><span data-i18n="kid.fam.ytMax">유튜브 키즈 하루 횟수</span><b id="famYtMax">제한 없음</b></p>',
      '<div class="chips" id="famYtChips" role="group" aria-label="유튜브 키즈 하루 횟수" data-i18n-aria="kid.fam.ytAria">',
      '  <button class="chip" type="button" data-ytmax="0" data-i18n="kid.fam.ytUnlimited">제한 없음</button>',
      '  <button class="chip" type="button" data-ytmax="1" data-i18n="kid.fam.yt1">1회</button>',
      '  <button class="chip" type="button" data-ytmax="2" data-i18n="kid.fam.yt2">2회</button>',
      '  <button class="chip" type="button" data-ytmax="3" data-i18n="kid.fam.yt3">3회</button>',
      '</div>',
      '<p class="g-hint" data-i18n="kid.fam.ytHint">하루 횟수를 다 채우면 그날은 학습을 더 해도 유튜브 키즈가 열리지 않아요.</p>'
    ].join('\n');
    try { if (window.ByeolI18n) window.ByeolI18n.applyI18n(host); } catch (e) {}

    var emailInput = document.getElementById('famEmail');
    if (emailInput) emailInput.value = cfg.email || '';
    var showPass = document.getElementById('famShowPass');
    if (showPass) showPass.addEventListener('click', function () {
      var field = document.getElementById('famPass');
      var showing = field.type === 'text';
      field.type = showing ? 'password' : 'text';
      this.textContent = showing ? '보기' : '숨기기';
    });
    var openPass = document.getElementById('famOpenPassword');
    if (openPass) openPass.addEventListener('click', function () {
      var box = document.getElementById('famPasswordBox');
      box.hidden = !box.hidden;
      setErr('');
    });
    var cancelPass = document.getElementById('famCancelPassword');
    if (cancelPass) cancelPass.addEventListener('click', function () {
      document.getElementById('famPasswordBox').hidden = true;
      document.getElementById('famNewPassword').value = '';
      document.getElementById('famConfirmPassword').value = '';
      setErr('');
    });
    var savePass = document.getElementById('famSavePassword');
    if (savePass) savePass.addEventListener('click', function () {
      var next = document.getElementById('famNewPassword').value || '';
      var confirm = document.getElementById('famConfirmPassword').value || '';
      if (next.length < 8) { setErr('새 비밀번호는 8자 이상 입력해 주세요.'); return; }
      if (next !== confirm) { setErr('새 비밀번호가 서로 달라요.'); return; }
      savePass.disabled = true;
      setErr('비밀번호 변경 중…');
      changePassword(next).then(function () {
        document.getElementById('famPasswordBox').hidden = true;
        document.getElementById('famNewPassword').value = '';
        document.getElementById('famConfirmPassword').value = '';
        setErr('비밀번호를 변경했어요.');
        notify('부모 계정 비밀번호를 변경했어요');
      }).catch(function () {
        setErr('비밀번호를 변경하지 못했어요. 다시 로그인한 뒤 시도해 주세요.');
      }).then(function () { savePass.disabled = false; });
    });

    var login = document.getElementById('famLogin');
    if (login) login.addEventListener('click', function () {
      var em = (document.getElementById('famEmail').value || '').trim();
      var pw = document.getElementById('famPass').value || '';
      if (!em || !pw) { setErr('이메일과 비밀번호를 입력해 주세요.'); return; }
      login.disabled = true;
      setErr('로그인 중…');
      signIn(em, pw).then(function (ok) {
        login.disabled = false;
        document.getElementById('famPass').value = '';
        setErr(ok ? '' : (state.error || '로그인하지 못했어요.'));
      }).catch(function (e) {
        login.disabled = false;
        var d = e && e.data ? String(e.data.error_description || e.data.msg || e.data.message || '') : '';
        setErr(/invalid|grant/i.test(d) ? '이메일 또는 비밀번호가 맞지 않아요.' : '로그인하지 못했어요. 잠시 뒤 다시 해 주세요.');
      });
    });
    var now = document.getElementById('famNow');
    if (now) now.addEventListener('click', function () { now.disabled = true; syncNow(true).then(function () { now.disabled = false; }); });
    var out = document.getElementById('famOut');
    if (out) out.addEventListener('click', function () { logout(); });
    /* ── 가족 연결 끊기 (v0.9.30) ─────────────────
       이 태블릿에 연결된 부모님 폰(가족 구성원)과 초대 코드를 지우고 새 코드를 만든다.
       두 번 눌러야 실행하고, 연결을 끊어도 이 태블릿의 별·기록은 그대로다. */
    var discArmed = false, discTimer = 0;
    var discBtn = document.getElementById('famDisconnect');
    function discSay(msg, kind) {
      var el = document.getElementById('famDiscState');
      if (!el) return;
      el.textContent = msg || '';
      el.className = 'g-state' + (kind ? ' ' + kind : '');
    }
    function discReset() {
      discArmed = false;
      if (discTimer) { clearTimeout(discTimer); discTimer = 0; }
      if (discBtn) discBtn.textContent = '연결 끊기';
    }
    if (discBtn) discBtn.addEventListener('click', function () {
      if (!signedIn()) { discSay('먼저 이 태블릿에서 로그인해 주세요.'); return; }
      if (!discArmed) {
        discArmed = true;
        discBtn.textContent = '한 번 더 누르면 끊겨요';
        discSay('이 태블릿과 연결된 부모님 폰을 모두 끊을까요? 별·기록은 그대로 남아요.', 'warn');
        discTimer = setTimeout(discReset, 8000);
        return;
      }
      discReset();
      discBtn.disabled = true;
      discSay('연결을 끊는 중…');
      disconnectFamily().then(function () {
        discBtn.disabled = false;
        discSay('연결을 끊었어요. 새 코드로 다시 연결할 수 있어요.', 'ok');
        notify('가족 연결을 끊었어요');
      }).catch(function (e) {
        discBtn.disabled = false;
        var st = e && e.status;
        discSay((st === 401 || st === 403)
          ? '이 계정으로는 끊을 수 없어요. 부모님 폰에서 끊어 주세요.'
          : '연결을 끊지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.', 'err');
      });
    });
    var codeCopy = document.getElementById('famCodeCopy');
    if (codeCopy) codeCopy.addEventListener('click', function () {
      if (!famCode.code) { notify('코드를 아직 만들지 못했어요. 로그인을 확인해 주세요.'); return; }
      var text = famCode.code;
      var done = function () { notify('가족 코드 ' + text + ' 를 복사했어요'); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { notify('가족 코드: ' + text); });
          return;
        }
      } catch (e) {}
      notify('가족 코드: ' + text);
    });
    var chips = document.querySelectorAll('#famYtChips [data-ytmax]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function () {
        var v = Number(this.getAttribute('data-ytmax')) || 0;
        setLocalSettings({ ytDailySessions: v });
        renderCard();
        if (v) notify('유튜브 키즈는 하루 ' + v + '회까지 열려요');
        else notify('유튜브 키즈 횟수 제한을 없앴어요');
      });
    }
    var css = document.createElement('style');
    css.textContent = [
      '.fam-state{font-size:13px;font-weight:700;color:#8a86a8;margin:2px 0 10px;}',
      '.fam-state[data-on="1"]{color:#2f8a5b;}',
      '.fam-field{display:block;margin:8px 0;}',
      '.fam-field span{display:block;font-size:12px;font-weight:700;color:#6f6b8a;margin-bottom:4px;}',
      '.fam-field input{width:100%;box-sizing:border-box;padding:14px 12px;border-radius:12px;border:1.5px solid #ded9ef;font-size:17px;background:#fff;min-height:48px;}',
      '.fam-password-wrap{display:flex;gap:7px;align-items:stretch;}',
      '.fam-password-wrap input{flex:1;min-width:0;}',
      '.fam-show-pass{border:1px solid #ded9ef;background:#f7f5ff;border-radius:12px;padding:0 12px;color:#6c5ce7;font-weight:700;}',
      '.fam-line{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;margin:5px 0;color:#6f6b8a;}',
      '.fam-line b{color:#332f52;font-weight:700;text-align:right;}',
      '.fam-sep{height:1px;background:#ece8f7;margin:14px 0 10px;}',
      '.fam-code-box{display:flex;align-items:center;gap:10px;margin:8px 0 6px;}',
      /* 2026-12-14 · 390 폭에서 전각 대시 자리표시자가 두 줄로 깨지지 않게(B-3):
         한 줄 고정 + 화면 폭에 따라 글자 크기·자간을 줄인다(태블릿은 지금 크기 그대로). */
      '.fam-code-box b{flex:1 1 auto;min-width:0;font-family:var(--display,inherit);font-size:clamp(17px,4.6vw,27px);letter-spacing:clamp(1px,0.8vw,3px);white-space:nowrap;color:#3a3268;background:#f4f1ff;border:1.5px dashed #cfc4f5;border-radius:14px;padding:12px 10px;text-align:center;font-variant-numeric:tabular-nums;}',
      '.fam-code-box b[data-on="0"]{color:#9a95b0;font-size:clamp(14px,3.9vw,25px);letter-spacing:clamp(0px,0.45vw,2px);}',
      '.fam-code-box .btn{flex:0 0 auto;}',
      '.fam-members{list-style:none;margin:2px 0 6px;padding:0;display:flex;flex-wrap:wrap;gap:6px;}',
      '.fam-members .fam-member{display:flex;align-items:center;gap:5px;background:#eefaf3;border:1px solid #cfeedd;color:#1f7a52;border-radius:99px;padding:5px 11px;font-size:12.5px;font-weight:700;}',
      '.fam-members .fam-member small{font-weight:600;color:#4b8f70;}',
      '.fam-members .fam-member.empty{background:#f6f4fd;border-color:#e6e1f6;color:#8a86a8;font-weight:600;}',
      /* 하루 횟수 칩 줄과 아래 설명 문구가 겹치지 않게 (390 폭·가로 화면 공통) */
      '#famYtChips{margin:8px 0 10px;gap:8px;row-gap:8px;}',
      '#famYtChips .chip{line-height:1.25;}',
      '#famYtChips + .g-hint{margin:0 0 12px;line-height:1.55;}',
      '.fam-lock-sub{}'
    ].join('\n');
    document.head.appendChild(css);
    return host;
  }

  function notify(msg) {
    try {
      if (app && typeof app.toast === 'function') { app.toast(msg); return; }
      var el = document.createElement('div');
      el.textContent = msg;
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2b2748;color:#fff;padding:10px 16px;border-radius:12px;font:600 14px Pretendard,system-ui,sans-serif;z-index:10000;max-width:80vw;text-align:center';
      document.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2600);
    } catch (e) {}
  }

  function setErr(msg) {
    var el = document.getElementById('famErr');
    if (el) el.textContent = msg || '';
  }

  function renderCard() {
    var host = document.getElementById('famSyncCard');
    if (!host) return;
    if (!cardBuilt) buildCard();
    var st = status();
    var on = !!st.signedIn;
    var acc = account();
    var accLabel = acc.name ? (acc.email ? acc.name + ' · ' + acc.email : acc.name) : (acc.email || '로그인 계정');
    var accHow = acc.provider === 'kakao' ? '카카오' : (acc.provider === 'google' ? '구글' : '이메일');
    var famSubTop = document.getElementById('gsFamSub');
    if (famSubTop) famSubTop.textContent = on ? (accLabel + ' · 연결됨') : '부모님 폰과 기록 맞추기';
    var loginBox = document.getElementById('famLoginBox');
    var onBox = document.getElementById('famOnBox');
    var stateEl = document.getElementById('famState');
    if (loginBox) loginBox.hidden = on;
    if (onBox) onBox.hidden = !on;
    /* 2026-12-23 · 로그인 전(미연결)에는 '연결 끊기(Unlink)'를 감추고 잠근다 — 누를 수 있게 두면 무반응처럼 보인다 */
    var discBtn = document.getElementById('famDisconnect');
    if (discBtn) {
      discBtn.disabled = !on;
      discBtn.hidden = !on;
      var discWrap = discBtn.parentNode;
      if (discWrap && discWrap.classList && discWrap.classList.contains('fam-disc')) discWrap.hidden = !on;
    }
    if (stateEl) {
      stateEl.textContent = on
        ? ((st.busy && st.manual) ? '동기화하는 중…' : (st.error || '연결됨 · 부모 폰과 같은 기록을 써요'))
        : (st.expired ? '로그인이 만료됐어요 (다시 로그인해 주세요)'
          : (endpoint() ? '아직 연결하지 않았어요 (이 태블릿에만 저장 중)' : '서버 주소가 설정되지 않았어요'));
      stateEl.setAttribute('data-on', on ? '1' : '0');
    }
    if (on) {
      var who = document.getElementById('famWho');
      if (who) who.textContent = accLabel + ' · ' + accHow;
      var famSub = document.getElementById('gsFamSub');
      if (famSub) famSub.textContent = accLabel + ' · 연결됨';
      var last = document.getElementById('famLast');
      if (last) last.textContent = timeLabel(st.lastSync);
      var c = document.getElementById('famCfg');
      if (c) {
        var s = st.settings;
        c.textContent = '유튜브 ' + s.ytMinutes + '분'
          + (s.bonusDate === todayStr() && s.bonusMinutes ? ' (+' + s.bonusMinutes + '분 연장)' : '')
          + ' · 학습 ' + s.rewardNeed + '회'
          + ' · ' + (s.remoteLock ? '지금 잠금' : '잠금 없음');
      }
    }
    setErr(on ? (st.error || '') : '');
    renderFamCode();
    var ymax = document.getElementById('famYtMax');
    if (ymax) {
      var v = settings().ytDailySessions;
      ymax.textContent = v ? '하루 ' + v + '회' : '제한 없음';
    }
    var chips = document.querySelectorAll('#famYtChips [data-ytmax]');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('on', Number(chips[i].getAttribute('data-ytmax')) === settings().ytDailySessions);
    }
  }

  function logout() {
    /* 서버에서도 이 기기의 로그인을 끊는다(실패해도 기기에서는 로그아웃한다).
       request()는 호출 시점에 헤더를 만들므로 세션을 지우기 전에 부른다. */
    if (signedIn()) {
      try { request('POST', '/auth/v1/logout?scope=local', null).catch(function () {}); } catch (e) {}
    }
    cfg.session = null;
    cfg.expired = false;
    cfg.lastSync = 0;
    saveCfg();
    state.lastSync = 0; state.error = '';
    emit();
  }

  /* ── 잠금 화면 ─────────────────────────────────────────── */
  function injectLock() {
    if (typeof document === 'undefined' || document.getElementById('famLock')) return;
    if (!document.body) return;
    var style = document.createElement('style');
    style.textContent = [
      '#famLock{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;',
      'flex-direction:column;gap:14px;padding:28px;text-align:center;background:linear-gradient(160deg,#1d2447,#2b1d44 60%,#151a33);',
      'color:#f4f1ff;font-family:Pretendard,system-ui,-apple-system,sans-serif;}',
      '#famLock[hidden]{display:none;}',
      '#famLock .fam-lock-emoji{font-size:64px;line-height:1;}',
      '#famLock .fam-lock-title{font-size:26px;font-weight:800;letter-spacing:-.02em;}',
      '#famLock .fam-lock-sub{font-size:16px;color:#cfc9f5;line-height:1.55;max-width:22em;}',
      '#famLock .fam-lock-hint{margin-top:6px;font-size:13px;color:#9d97c9;}'
    ].join('');
    document.head.appendChild(style);
    var box = document.createElement('div');
    box.id = 'famLock';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-label', '쉬는 시간');
    box.hidden = true;
    box.innerHTML = '<div class="fam-lock-emoji" aria-hidden="true">🌙</div>'
      + '<div class="fam-lock-title">지금은 쉬는 시간이야</div>'
      + '<div class="fam-lock-sub">부모님이 지금은 쉬는 시간으로 정했어요</div>'
      + '<div class="fam-lock-hint">부모님 폰에서 다시 열어 줄 수 있어요</div>';
    document.body.appendChild(box);
  }

  /* ── 공개 API ──────────────────────────────────────────── */
  var api = {
    attach: attach,
    signUp: signUp,
    signInWithKakao: signInWithKakao,
    signInWithOAuth: signInWithProvider,
    signInWithProvider: signInWithProvider,
    account: account,
    loadUser: loadUser,
    takeOAuthResult: takeOAuthResult,
    captureOAuth: captureOAuth,
    settings: settings,
    setLocalSettings: setLocalSettings,
    /* 2026-12-25 · 화면 끄기 실행 결과 돌려보내기 — ackScreenOff(요청 id, 'ok'|'fail'|'unsupported') */
    ackScreenOff: ackScreenOff,
    signedIn: signedIn,
    status: status,
    onStatus: onStatus,
    markDirty: markDirty,
    syncNow: syncNow,
    /* 부모님 폰 잠금화면 푸시: notifyParent('habit'|'coupon'|'promise'|'test', {title,body,url}) */
    notifyParent: notifyParent,
    /* 가족 연결 코드(8자리, 15분 유효) 다시 읽기/만들기 — 보호자 화면을 열 때 부른다 */
    refreshFamilyCard: function () { return loadFamCode(); },
    /* 부모관리 v0.9.21: 외부 앱을 열기 직전 presence 즉시 올리기 */
    pushPresenceNow: pushPresenceNow,
    login: signIn,
    changePassword: changePassword,
    logout: logout,
    /* 2026-12-07 (v0.9.33): 앱(네이티브)의 원격 감시가 다른 앱 사용 중에도 부모님 명령을 받도록
       서버 주소·공개 열쇠·가족 행 id·로그인 열쇠를 넘긴다. service_role 키는 절대 넣지 않는다. */
    watchConfig: function () {
      if (!signedIn()) return null;
      var s = cfg.session || {};
      var fid = getFamilyId();
      if (!fid || !s.access_token) return null;
      return {
        url: endpoint(), anonKey: anonKey(), familyId: fid,
        accessToken: String(s.access_token), refreshToken: String(s.refresh_token || ''),
        expiresAt: num(s.expires_at, 0)
      };
    },
    /* 앱이 먼저 새 열쇠를 받아 왔으면 웹 세션도 그 열쇠로 맞춘다.
       (한 계정으로 두 곳이 따로 새 열쇠를 받으면 한쪽 로그인이 끊긴다) */
    adoptTokens: function (tok) {
      var t = tok;
      try { if (typeof t === 'string') t = JSON.parse(t); } catch (e) { t = null; }
      /* 앱 열쇠가 이미 만료됐어도 새 refresh_token 은 세션에 넣어 둔다(adoptTokenSet).
         그때는 아직 쓸 수 있는 열쇠가 아니므로 false — 다음 동기화가 서버에서 갱신한다. */
      return adoptTokenSet(t) === 'live';
    },
    locked: locked,
    remoteLocked: remoteLocked,
    refreshLock: updateLock,
    today: todayStr,
    configure: function (url, key) {
      cfg.url = String(url || '').replace(/\/+$/, '');
      cfg.anonKey = String(key || '');
      saveCfg(); emit();
    },
    hasEndpoint: function () { return !!(endpoint() && anonKey()); },
    /* 2026-12-18 · 텔레메트리: ByeolFamily.track('click'|'error'|'session'|'feature', '이름', {meta}) */
    track: byeolTrack,
    _mergeBook: mergeBook,
    _normalizeSettings: normalizeSettings,
    _cfg: cfg
  };
  global.ByeolFamily = api;
  global.byeolTrack = byeolTrack;

  /* 카카오 로그인에서 돌아온 주소(#access_token=…)면 화면 스크립트보다 먼저 세션으로 옮긴다 */
  try { captureOAuth(); } catch (e) { /* 주소에 토큰이 없으면 아무 일도 하지 않는다 */ }

  function boot() {
    injectLock();
    buildCard();
    if (signedIn()) loadUser();
    if (signedIn()) { startPolling(); syncNow(false); loadFamCode(); }
    else renderCard();
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : this);
