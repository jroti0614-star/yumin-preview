/* ══════════════════════════════════════════════════════════════
   별별 탐험대 · 비로그인 익명 방문 카운터 (anon-track.js · web-build 20261223-06)
   ══════════════════════════════════════════════════════════════
   - 로그인하지 않고 공개 웹(yumin-preview)을 둘러보는 방문만 anon_telemetry 에 남긴다.
     · 페이지 이름(index/parent/privacy/terms/licenses)과 버튼 이름(허용 목록의 짧은 키),
       언어(ko/en), 기기 종류(android-app/mobile/tablet/desktop), 유입 도메인(호스트만),
       브라우저 탭을 닫으면 사라지는 무작위 방문 번호(sessionStorage), 웹 빌드.
     · 보내지 않는 것: IP, 계정·이메일, 원본 User-Agent, 쿼리 파라미터, 입력 원문,
       기기에 남는 식별자(localStorage device_id 없음).
   - 로그인한 가족 사용자는 기존 app_telemetry(sync.js · parent.html)만 쓰고 여기에는 보내지 않는다.
   - 자동화 테스트는 집계에서 뺀다.
     · navigator.webdriver === true 인 자동화 브라우저(Playwright·Selenium 등)는 보내지 않는다.
     · 주소에 ?notrack=1 을 붙여 열면 localStorage(불가 시 sessionStorage)에 byeol_notrack=1 을
       저장해 이후에도 보내지 않는다. ?notrack=0 으로 열면 그 표시를 지우고 다시 보낸다.
   - 서버(anon_telemetry) 권한은 anon INSERT 만 — SELECT / UPDATE / DELETE 없음.
     읽기는 운영자 도구(비공개 미니앱 byeol-analytics)만 한다.
   - 어떤 실패도 조용히 버린다 — 페이지 동작에는 영향을 주지 않는다. */
(function (global) {
  'use strict';

  var SUPABASE_URL = 'https://bwdawpcdqqurfjtdnvux.supabase.co';   /* byeol-family (서울) */
  var SUPABASE_ANON_KEY = 'sb_publishable_owTr_uL0zLT8pmG-3M_Nkg_sH_CjyMS';   /* 공개용 publishable key */
  var WEB_BUILD = '20261223-06';
  var VISIT_KEY = 'byeol-anon-visit-v1';
  var NOTRACK_KEY = 'byeol_notrack';

  /* 페이지 이름 — 허용된 공개 페이지만 센다 */
  var PAGES = { index: 1, parent: 1, privacy: 1, terms: 1, licenses: 1 };

  /* 클릭으로 보낼 수 있는 이름(허용 목록). 목록에 없는 이름은 보내지 않는다. */
  var CLICK_OK = {
    login_skip: 1, login_kakao: 1, login_google: 1, login_email: 1, signup_email: 1,
    onboard_start: 1,
    kid_tab_home: 1, kid_tab_explore: 1, kid_tab_board: 1, kid_tab_shop: 1,
    kid_dorae_tap: 1, kid_reward_start: 1, kid_guardian_open: 1,
    parent_login_kakao: 1, parent_login_google: 1, parent_login_email: 1, parent_signup: 1
  };

  /* 요소 id → 클릭 이름 (로그인 화면 버튼) */
  var CLICK_IDS = {
    index: {
      lgSkip: 'login_skip', lgKakao: 'login_kakao', lgGoogle: 'login_google',
      lgSubmit: 'login_email', lgSignup: 'signup_email', obStart: 'onboard_start'
    },
    parent: {
      lgKakao: 'parent_login_kakao', lgGoogle: 'parent_login_google',
      loginBtn: 'parent_login_email', signupBtn: 'parent_signup'
    }
  };

  var SENT = {};
  var vid = '';

  function pageName() {
    var p = '';
    try { p = String(global.location.pathname || ''); } catch (e) {}
    var file = p.split('/').pop().toLowerCase();
    if (!file || file === 'index.html') return 'index';
    if (file === 'parent.html') return 'parent';
    if (file === 'privacy.html') return 'privacy';
    if (file === 'terms.html') return 'terms';
    if (file === 'licenses.html') return 'licenses';
    return '';
  }

  /* 로그인 세션이 있으면 익명 통계에 보내지 않는다(기존 app_telemetry 가 맡는다) */
  function isSignedIn() {
    try {
      if (typeof global.byeolParentSignedIn === 'function') return !!global.byeolParentSignedIn();
    } catch (e) {}
    try {
      var F = global.ByeolFamily;
      if (F && typeof F.signedIn === 'function') return !!F.signedIn();
    } catch (e) {}
    return false;
  }

  /* 자동화 브라우저(Playwright·Selenium 등)는 통계에서 뺀다 */
  function isAutomation() {
    try { return !!(global.navigator && global.navigator.webdriver === true); } catch (e) { return false; }
  }

  function notrackFlag() {
    try { if (String(global.localStorage.getItem(NOTRACK_KEY) || '') === '1') return true; } catch (e) {}
    try { if (String(global.sessionStorage.getItem(NOTRACK_KEY) || '') === '1') return true; } catch (e) {}
    return false;
  }

  function setNotrackFlag() {
    try { global.localStorage.setItem(NOTRACK_KEY, '1'); return; } catch (e) {}
    try { global.sessionStorage.setItem(NOTRACK_KEY, '1'); } catch (e) {}
  }

  function clearNotrackFlag() {
    try { global.localStorage.removeItem(NOTRACK_KEY); } catch (e) {}
    try { global.sessionStorage.removeItem(NOTRACK_KEY); } catch (e) {}
  }

  function notrackParam() {
    var q = '';
    try { q = String(global.location.search || ''); } catch (e) { return ''; }
    if (!q) return '';
    try {
      if (typeof global.URLSearchParams === 'function') return String(new global.URLSearchParams(q).get('notrack') || '');
    } catch (e) {}
    var m = /(?:^|[?&])notrack=([^&#]*)/.exec(q);
    return m ? m[1] : '';
  }

  /* ?notrack=1 → 이 브라우저는 계속 집계 제외 / ?notrack=0 → 해제하고 다시 집계 */
  function applyNotrackParam() {
    var v = notrackParam();
    if (v === '1') setNotrackFlag();
    else if (v === '0') clearNotrackFlag();
  }

  function skipTracking() {
    if (isAutomation()) return true;
    return notrackFlag();
  }

  function visitId() {
    if (vid) return vid;
    try { vid = global.sessionStorage.getItem(VISIT_KEY) || ''; } catch (e) {}
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(vid)) {
      try {
        if (global.crypto && typeof global.crypto.randomUUID === 'function') vid = global.crypto.randomUUID();
      } catch (e) {}
      if (!vid) vid = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      vid = String(vid).slice(0, 40);
      try { global.sessionStorage.setItem(VISIT_KEY, vid); } catch (e) {}
    }
    return vid;
  }

  function uaKind() {
    try { if (global.YuminLauncherBridge) return 'android-app'; } catch (e) {}
    var ua = '';
    try { ua = String(global.navigator.userAgent || ''); } catch (e) {}
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
    return 'desktop';
  }

  function langCode() {
    try {
      if (global.ByeolI18n && typeof global.ByeolI18n.getLang === 'function') {
        var l = String(global.ByeolI18n.getLang() || '');
        if (l.indexOf('en') === 0) return 'en';
        if (l.indexOf('ko') === 0) return 'ko';
      }
    } catch (e) {}
    try {
      if (global.ByeolLegalI18n && typeof global.ByeolLegalI18n.lang === 'function') {
        var ll = String(global.ByeolLegalI18n.lang() || '');
        if (ll.indexOf('en') === 0) return 'en';
        if (ll.indexOf('ko') === 0) return 'ko';
      }
    } catch (e) {}
    var nav = '';
    try { nav = String(global.navigator.language || ''); } catch (e) {}
    return nav.toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en';
  }

  function refHost() {
    try {
      var r = document.referrer || '';
      if (!r) return null;
      var h = String(new URL(r).hostname || '').toLowerCase();
      if (!h || h === String(global.location.hostname || '').toLowerCase()) return null;
      if (!/^[a-z0-9.-]{1,64}$/.test(h)) return null;
      return h;
    } catch (e) { return null; }
  }

  function send(type, name) {
    try {
      var page = pageName();
      if (!page || !PAGES[page]) return false;
      if (isSignedIn()) return false;
      if (skipTracking()) return false;
      type = String(type || '');
      name = String(name || '');
      if (type === 'pageview') name = 'pageview';
      else if (type === 'click') { if (!CLICK_OK[name]) return false; }
      else return false;
      if (!/^[a-z0-9_]{1,48}$/.test(name)) return false;
      var now = Date.now(), lk = type + ':' + name;
      if (SENT[lk] && now - SENT[lk] < 400) return false;   /* 같은 버튼 연타 방지 */
      SENT[lk] = now;
      var row = {
        page: page,
        event_type: type,
        event_name: name,
        lang: langCode(),
        ua_kind: uaKind(),
        ref_host: refHost(),
        visit_id: visitId(),
        web_build: WEB_BUILD
      };
      fetch(SUPABASE_URL + '/rest/v1/anon_telemetry', {
        method: 'POST',
        headers: { 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(row),
        keepalive: true, cache: 'no-store', credentials: 'omit'
      }).catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  function bindClicks() {
    var page = pageName();
    var map = CLICK_IDS[page];
    if (!map) return;
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', function () { send('click', map[id]); });
    });
  }

  function start() {
    if (!pageName()) return;
    if (!isSignedIn()) send('pageview', 'pageview');
    bindClicks();
  }

  applyNotrackParam();

  global.byeolAnonTrack = function (type, name) { return send(type, name); };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : this);
