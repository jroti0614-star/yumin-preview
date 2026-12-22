/* ══════════════════════════════════════════════════════════════════
   별별 탐험대 · 법적 고지 페이지 KO / EN 전환  ·  legal-i18n.js
   ------------------------------------------------------------------
   · privacy.html · terms.html · licenses.html 전용 경량 스크립트.
   · i18n.js 와 같은 규칙으로 언어를 정한다:
       1) 주소의 ?lang=ko|en (고른 값은 저장)
       2) localStorage['byeor_lang']
       3) 기기 언어(navigator.language) — ko* 면 ko, 그 밖이면 en, 없으면 ko
   · 한국어 원문(<main data-legal-ko>)은 그대로 두고,
     영어 번역(<main data-legal-en>)을 하나 더 두어 지금 언어만 보여 준다.
   · 머리말·안내줄 등은 data-en(글) · data-en-aria(접근성 이름)로 바꾼다.
   · 웹 빌드 20261222-03
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.ByeolLegalI18n) return;
  var KEY = 'byeor_lang';

  function norm(v) {
    v = String(v || '').toLowerCase();
    if (v.indexOf('ko') === 0) return 'ko';
    if (v.indexOf('en') === 0) return 'en';
    return '';
  }
  function fromUrl() {
    try {
      var m = /[?&]lang=([A-Za-z-]+)/.exec(location.search);
      return m ? norm(m[1]) : '';
    } catch (e) { return ''; }
  }
  function fromStore() {
    try { return norm(localStorage.getItem(KEY)); } catch (e) { return ''; }
  }
  function fromBrowser() {
    var nav = '';
    try {
      nav = navigator.language || (navigator.languages && navigator.languages[0]) || '';
      if (!localStorage.getItem('byeor_lang_browser')) localStorage.setItem('byeor_lang_browser', String(nav));
    } catch (e) { nav = ''; }
    nav = String(nav || '').toLowerCase();
    if (!nav) return 'ko';
    return nav.indexOf('ko') === 0 ? 'ko' : 'en';
  }
  function detect() {
    var url = fromUrl();
    if (url) { try { localStorage.setItem(KEY, url); } catch (e) {} return url; }
    return fromStore() || fromBrowser();
  }

  var current = detect();

  function toggleHidden(sel, hide) {
    var list = document.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) {
      if (hide) list[i].setAttribute('hidden', '');
      else list[i].removeAttribute('hidden');
    }
  }

  function apply(lang, save) {
    current = lang === 'en' ? 'en' : 'ko';
    if (save) { try { localStorage.setItem(KEY, current); } catch (e) {} }
    var html = document.documentElement;
    html.setAttribute('data-lang', current);
    html.setAttribute('lang', current === 'en' ? 'en' : 'ko');

    toggleHidden('[data-legal-ko]', current === 'en');
    toggleHidden('[data-legal-en]', current !== 'en');

    var texts = document.querySelectorAll('[data-en]');
    for (var i = 0; i < texts.length; i++) {
      var el = texts[i];
      if (typeof el.__koHtml !== 'string') el.__koHtml = el.innerHTML;
      var want = current === 'en' ? el.getAttribute('data-en') : el.__koHtml;
      if (el.innerHTML !== want) el.innerHTML = want;
    }
    var arias = document.querySelectorAll('[data-en-aria]');
    for (var j = 0; j < arias.length; j++) {
      var ae = arias[j];
      if (typeof ae.__koAria !== 'string') ae.__koAria = ae.getAttribute('aria-label') || '';
      ae.setAttribute('aria-label', current === 'en' ? ae.getAttribute('data-en-aria') : ae.__koAria);
    }
    var pickers = document.querySelectorAll('[data-lang-set]');
    for (var k = 0; k < pickers.length; k++) {
      var on = pickers[k].getAttribute('data-lang-set') === current;
      pickers[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) pickers[k].classList.add('on'); else pickers[k].classList.remove('on');
    }
    var b = document.body;
    if (b) {
      var title = b.getAttribute('data-title-' + current);
      if (title) document.title = title;
      var desc = b.getAttribute('data-desc-' + current);
      var meta = document.querySelector('meta[name="description"]');
      if (desc && meta) meta.setAttribute('content', desc);
    }
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target;
    while (el && el !== document) {
      if (el.getAttribute && el.getAttribute('data-lang-set')) {
        apply(el.getAttribute('data-lang-set'), true);
        return;
      }
      el = el.parentNode;
    }
  });

  window.ByeolLegalI18n = {
    lang: function () { return current; },
    setLang: function (l) { apply(l, true); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { apply(current, false); });
  } else {
    apply(current, false);
  }
})();
