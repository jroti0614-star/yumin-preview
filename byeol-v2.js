/* 별별 탐험대 2.0 · 아이용 탐험 본부
   기존 학습 기록(byeol-tamheomdae-v3)을 읽기만 하며, 별/쿠폰/학습 데이터를 변경하지 않습니다.
   그림책과 미션 보조 기록은 별도 키에 저장합니다.
   2026-11-29: 차고를 텍스트 버튼에서 '이미지 파츠를 붙이고 떼고 교체하는 조립 차고'로 개편. */
(function () {
  'use strict';
  var STATE_KEY = 'byeol-tamheomdae-v3';
  var V2_KEY = 'byeol-v2-child';
  var ASSET = 'assets/garage/';
  var STAGE_W = 1377, STAGE_H = 724;
  var state = {};
  var extra = loadExtra();

  function loadState() {
    try { state = JSON.parse(localStorage.getItem(STATE_KEY) || '{}') || {}; }
    catch (e) { state = {}; }
  }
  function loadExtra() {
    try {
      var x = JSON.parse(localStorage.getItem(V2_KEY) || '{}');
      return x && typeof x === 'object' ? x : { missionDay: '', missionDone: false, books: [] };
    } catch (e) { return { missionDay: '', missionDone: false, books: [] }; }
  }
  /* 차(장착한 파츠 + 가진 파츠)가 바뀌면 그 시각(extra.carT)을 남기고 가족 동기화에 알린다.
     기본 차를 만들거나 다른 기기 값을 받아 적용하는 중에는(carQuiet) 시각을 올리지 않는다.
     그래야 새로 연 기기가 기본 차로 다른 기기의 차를 덮어쓰지 않는다. */
  var carQuiet = 0;
  var carSigLast = carSig();
  function carSig() {
    var c = extra.car;
    if (!c || typeof c !== 'object') return '';
    return JSON.stringify([c.police, c.paint, c.wheels, c.decal, c.light, c.accessory, c.crew, c.scene,
      Array.isArray(c.owned) ? c.owned.slice().sort() : []]);
  }
  function familyDirty() {
    try { if (window.ByeolFamily && typeof window.ByeolFamily.markDirty === 'function') window.ByeolFamily.markDirty(); } catch (e) {}
  }
  function saveExtra() {
    var sig = carSig();
    if (sig !== carSigLast) {
      carSigLast = sig;
      if (!carQuiet) { extra.carT = Date.now(); familyDirty(); }
    }
    try { localStorage.setItem(V2_KEY, JSON.stringify(extra)); } catch (e) {}
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function completedLessons() {
    var lessons = state.lessons || {}, count = 0;
    Object.keys(lessons).forEach(function(k) {
      var done = lessons[k] && lessons[k].done;
      if (done && typeof done === 'object') Object.keys(done).forEach(function(n) { if (done[n]) count++; });
    });
    return count;
  }
  function getProgress() {
    var n = completedLessons();
    var level = n >= 80 ? 5 : n >= 50 ? 4 : n >= 25 ? 3 : n >= 10 ? 2 : 1;
    var names = ['새싹 탐험가','꼬마 탐험가','용감한 구조대원','별빛 수호대','은하계 대장','전설의 탐험대'];
    var next = [10,25,50,80,120][level-1] || 120;
    return { count:n, level:level, name:names[level-1], next:next, pct:Math.min(100,Math.round((n/(next||120))*100)) };
  }
  var missions = [
    {id:'hangul',icon:'🔤',title:'한글 구조 작전',desc:'한글 별에서 새로운 학습 한 강을 완료해요',tab:'learn'},
    {id:'math',icon:'🔢',title:'숫자 탐험 작전',desc:'수학 별에서 새로운 학습 한 강을 완료해요',tab:'learn'},
    {id:'board',icon:'⭐',title:'별빛 지도 정리',desc:'모은 별을 별 지도에 한 개 붙여요',tab:'board'},
    {id:'english',icon:'🔠',title:'영어 탐험 작전',desc:'영어 별에서 새로운 학습 한 강을 완료해요',tab:'learn'}
  ];
  function currentMission() {
    if (extra.missionDay !== today()) {
      extra.missionDay = today();
      extra.missionDone = false;
      extra.missionStarted = false;
      extra.missionBaseline = null;
      saveExtra();
    }
    var idx = Math.floor(new Date().getDate() % missions.length);
    return missions[idx];
  }
  function missionProgress(mission) {
    if (mission.id === 'board') return Math.max(0, Number(state.placed) || 0);
    var lessons = state.lessons || {}, count = 0, suffix = '-' + mission.id;
    Object.keys(lessons).forEach(function(key) {
      if (key.slice(-suffix.length) !== suffix) return;
      var done = lessons[key] && lessons[key].done;
      if (done && typeof done === 'object') {
        Object.keys(done).forEach(function(n) { if (done[n]) count++; });
      }
    });
    return count;
  }
  function checkMissionProgress(mission) {
    if (extra.missionDone || !extra.missionStarted || extra.missionDay !== today()) return;
    var baseline = Number(extra.missionBaseline);
    if (!Number.isFinite(baseline)) return;
    if (missionProgress(mission) > baseline) {
      extra.missionDone = true;
      extra.missionCompletedAt = Date.now();
      saveExtra();
    }
  }

  /* ─────────────────────────────────────────────────────
     차고 파츠 배치표 (스테이지 1377×724 기준 픽셀)
     이미지와 실제로 맞춰 본 좌표입니다. 이미지를 다시 만들면 여기부터 손보세요.
     ───────────────────────────────────────────────────── */
  /* 바퀴는 paint-blue.webp 의 휠 아치(원) 중심·반지름을 픽셀로 재어 맞췄습니다.
     뒤 아치 중심 (309, 596) r114.7 · 앞 아치 중심 (1070, 599) r116 → 타이어 r107.8 로 6~8px 틈. */
  var PLACE = {
    wheels: { cx: 309, cy: 596, w: 223, front: { cx: 1070, cy: 599 } },
    decal: { cx: 763, cy: 412, w: { star: 120, lightning: 96, rainbow: 150, paw: 112 } },
    light: { cx: 530, bottom: 121, rot: -4, w: { redblue: 180, gold: 190, rainbow: 180 } },
    accessory: {
      spoiler: { cx: 165, bottom: 322, rot: -16, w: 165 },
      antenna: { cx: 150, bottom: 318, rot: 0, w: 30 },
      cargo: { cx: 700, bottom: 146, rot: -3, w: 196 }
    }
  };
  /* 드롭 존 강조 위치 (스테이지 px) — 장착한 장비에 맞춰 같이 움직입니다 */
  var ACC_ZONE = {
    spoiler: { l: 60, t: 250, w: 240, h: 90 },
    antenna: { l: 105, t: 180, w: 110, h: 150 },
    cargo: { l: 585, t: 55, w: 235, h: 105 }
  };
  var CAT_LABEL = { police:'진화', paint:'색상', wheels:'바퀴', decal:'스티커', light:'경광등', accessory:'장비', crew:'대원', scene:'배경' };
  var CAT_ICON = { police:'🚓', paint:'🎨', wheels:'🛞', decal:'✨', light:'🚨', accessory:'🧰', crew:'🧑‍🚒', scene:'🌄' };
  /* 자주 만지는 순서: 색 → 대원 → 진화 → 장비 → 바퀴 → 경광등 → 스티커 → 배경 */
  var CAT_ORDER = ['paint', 'crew', 'police', 'accessory', 'wheels', 'light', 'decal', 'scene'];

  function pct(v, total) { return (v / total * 100).toFixed(2) + '%'; }
  /* ─── 2026-12-01 리뉴얼: 배경 테마 · 3D 탑승 대원 · 경찰차 진화 ───
     배경과 대원, 차량은 모두 생성한 3D 그림(assets/garage/*.webp)을 쓴다.
     좌표는 paint-blue.webp 와 police-special.webp 를 스테이지(1377×790)에
     object-fit:contain 으로 올렸을 때의 픽셀을 재어 백분율로 적었다. */
  var SCENE_IDS = ['base', 'police', 'road', 'night', 'forest', 'ocean', 'hq', 'nightcity', 'space'];
  var CREW_IDS = ['dorae', 'robot', 'block', 'fairy', 'cop', 'lulu', 'bbobbo'];
  /* 바퀴가 그림에 이미 들어 있는 차종(장갑차·헬기) — 바퀴 층을 숨긴다 */
  var NO_WHEEL_PAINTS = ['heli', 'armor'];
  function bodyHasWheels(paint) {
    return NO_WHEEL_PAINTS.indexOf(paint) < 0;
  }
  /* 운전석 창문 모양이 따로 없는 차(장갑차·헬기)는 대원을 차 옆에 세워 보여 준다 */
  function bodyHasCabin(paint) {
    return paint !== 'armor' && paint !== 'heli';
  }
  /* 모델별 운전석 창문 상자(무대 %) — 대원은 이 상자 안에서만 보이게 잘린다 */
  var CABIN = {
    patrol:  { left: 46.4, top: 26.8, width: 12.4, height: 16.6, zoom: 102, shift: -3 },
    special: { left: 43.7, top: 25.8, width: 10.3, height: 17.2, zoom: 108, shift: -4 }
  };
  var MODEL_LABEL = { patrol: '', special: '2단계 · 특수 경찰차', robot: '3단계 · 변신 경찰 로봇' };
  function sceneMarkup(scene) {
    var id = SCENE_IDS.indexOf(scene) >= 0 ? scene : 'base';
    return '<img class="v2-scene-img" src="' + ASSET + 'scene-' + id + '.webp" alt="" draggable="false">'
      + '<div class="v2-scene-art" aria-hidden="true"><svg viewBox="0 0 1377 724" preserveAspectRatio="none">'
      + '<g class="v2-scene-base"><path d="M0 505 Q180 430 360 505 T720 505 T1080 505 T1440 505 V724 H0Z" fill="#d9e6ff"/><g fill="#fff" opacity=".8"><ellipse cx="210" cy="130" rx="95" ry="28"/><ellipse cx="265" cy="112" rx="55" ry="35"/><ellipse cx="310" cy="135" rx="70" ry="24"/><ellipse cx="1110" cy="155" rx="100" ry="26"/><ellipse cx="1160" cy="132" rx="55" ry="34"/></g><g fill="#fff3a6"><circle cx="1050" cy="95" r="34"/></g></g>'
      + '<g class="v2-scene-forest"><path d="M0 470 Q180 350 360 465 T720 465 T1080 455 T1440 455 V724 H0Z" fill="#a8d9a9"/><path d="M0 555 Q220 500 440 565 T880 560 T1320 550 V724 H0Z" fill="#75bd83"/><g fill="#347e57"><path d="M70 460l75-180 75 180z"/><path d="M112 470l63-150 63 150z"/><path d="M1160 470l82-205 82 205z"/><path d="M1230 478l70-165 70 165z"/></g><g fill="#58a96d"><circle cx="150" cy="280" r="60"/><circle cx="1240" cy="270" r="70"/><circle cx="1320" cy="330" r="48"/></g><g fill="#8c5b3c"><rect x="135" y="390" width="24" height="110" rx="8"/><rect x="1228" y="385" width="26" height="120" rx="8"/></g><g fill="#f8df75"><circle cx="340" cy="500" r="10"/><circle cx="1050" cy="525" r="9"/><circle cx="1120" cy="510" r="7"/></g></g>'
      + '<g class="v2-scene-ocean"><path d="M0 440 Q160 400 320 440 T640 440 T960 440 T1280 440 T1600 440 V724 H0Z" fill="#9bdcf1"/><path d="M0 520 Q180 475 360 520 T720 520 T1080 520 T1440 520 V724 H0Z" fill="#48b7df"/><path d="M0 610 Q180 570 360 610 T720 610 T1080 610 T1440 610" fill="none" stroke="#e8fbff" stroke-width="18" stroke-linecap="round"/><g fill="#fff" opacity=".9"><path d="M80 495q40-25 80 0t80 0" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M1080 560q45-25 90 0t90 0" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/></g><g fill="#f2d18b"><path d="M0 660 Q200 620 380 660 T760 660 T1140 660 T1520 660 V724 H0Z"/></g><g stroke="#8a704e" stroke-width="18" fill="none" stroke-linecap="round"><path d="M1240 440q-10-140 10-240"/><path d="M1250 215q-90-90-150-45M1250 215q55-110 130-105M1250 215q-10-120-55-165"/></g><g fill="#46a96d"><ellipse cx="1090" cy="165" rx="95" ry="28" transform="rotate(25 1090 165)"/><ellipse cx="1370" cy="115" rx="100" ry="30" transform="rotate(-18 1370 115)"/><ellipse cx="1195" cy="55" rx="85" ry="25" transform="rotate(-48 1195 55)"/></g></g>'
      + '<g class="v2-scene-night"><path d="M0 500 Q220 430 440 500 T880 500 T1320 500 V724 H0Z" fill="#303d70"/><path d="M0 590 Q220 540 440 590 T880 590 T1320 590 V724 H0Z" fill="#202d57"/><circle cx="1120" cy="145" r="66" fill="#fff1a8"/><circle cx="1148" cy="120" r="66" fill="#303d70"/><g fill="#fff7c9"><path d="M220 100l8 22 22 8-22 8-8 22-8-22-22-8 22-8z"/><path d="M470 190l6 17 17 6-17 6-6 17-6-17-17-6 17-6z"/><path d="M900 90l7 20 20 7-20 7-7 20-7-20-20-7 20-7z"/><circle cx="720" cy="165" r="6"/><circle cx="1300" cy="300" r="7"/><circle cx="350" cy="310" r="5"/></g><g fill="#18294d"><path d="M20 530l80-190 80 190z"/><path d="M90 540l65-155 65 155z"/><path d="M1240 535l90-215 90 215z"/></g></g>'
      + '</svg></div>';
  }
  /* 대원: 3D 그림 한 장. 운전석 창문 상자에 맞춰 잘라 넣고(승차),
     로봇으로 변신한 무대에서는 차 옆에 서 있는 친구로 보여 준다. */
  function crewSrc(crew) {
    return CREW_IDS.indexOf(crew) >= 0 ? ASSET + 'crew-' + crew + '.webp' : '';
  }
  function crewCabinMarkup(crew, model) {
    var src = crewSrc(crew);
    if (!src) return '';
    var P = CABIN[model] || CABIN.patrol;
    return '<div class="v2-cabin" data-crew="' + crew + '" style="left:' + P.left + '%;top:' + P.top + '%;width:' + P.width + '%;height:' + P.height + '%">'
      + '<img src="' + src + '" alt="" draggable="false" style="width:' + P.zoom + '%;margin-top:' + P.shift + '%">'
      + '</div>';
  }
  function crewStandMarkup(crew) {
    var src = crewSrc(crew);
    if (!src) return '';
    return '<div class="v2-companion" data-crew="' + crew + '"><img src="' + src + '" alt="" draggable="false"></div>';
  }

  function assetOf(cat, value) {
    return (cat === 'paint' ? 'paint-' : cat + '-') + value + '.webp';
  }
  function placeStyle(cat, value, slot) {
    var P = PLACE[cat], w, cx, cy = null, bottom = null, rot = 0;
    if (cat === 'wheels') { w = P.w; cx = (slot === 'front' ? P.front.cx : P.cx); cy = (slot === 'front' && P.front.cy) ? P.front.cy : P.cy; }
    else if (cat === 'decal') { w = P.w[value] || 120; cx = P.cx; cy = P.cy; }
    else if (cat === 'light') { w = P.w[value] || 180; cx = P.cx; bottom = P.bottom; rot = P.rot || 0; }
    else if (cat === 'accessory') { var a = P[value]; w = a.w; cx = a.cx; bottom = a.bottom; rot = a.rot || 0; }
    else return '';
    var out = 'left:' + pct(cx - w / 2, STAGE_W) + ';width:' + pct(w, STAGE_W) + ';';
    if (cy !== null) out += 'top:' + pct(cy, STAGE_H) + ';transform:translateY(-50%);';
    else out += 'bottom:' + pct(STAGE_H - bottom, STAGE_H) + ';' + (rot ? 'transform:rotate(' + rot + 'deg);' : '');
    return out;
  }

  function addStyles() {
    if (document.getElementById('byeolV2Style')) return;
    var css = `
      #panelExplore{padding-bottom:86px}#panelExplore[hidden],body:not([data-tab="explore"]) #panelExplore{display:none!important}body[data-tab="explore"] #panelExplore:not([hidden]){display:block!important}
      .v2-hero{border-radius:22px;padding:20px;background:linear-gradient(135deg,#eef0ff,#fff7f0);border:1px solid #e4defb;margin-bottom:14px}
      .v2-hero h2{font-size:22px;margin:0 0 5px;color:#302b55}.v2-hero p{margin:0;color:#716b91;font-size:13px}
      .v2-empty{color:#8c87a1;font-size:12px;padding:10px 0}

      /* ── 홈 미니카 카드 ─────────────────────────── */
      /* 2026-12-06 · 차고 서브탭(꾸미기 / 변신 자동차) */
      .v2-subtabs{display:flex;gap:8px;margin:0 0 14px;padding:4px;border-radius:16px;background:#ffffffb8;border:1px solid #e6e0f7;width:100%}
      .v2-subtab{flex:1 1 0;border:0;background:transparent;border-radius:12px;padding:10px 8px;font-family:var(--display);font-size:14px;color:#6b6488;cursor:pointer}
      .v2-subtab.on{background:#6a4bf5;color:#fff;box-shadow:0 6px 16px #6a4bf533}
      .v2-morph{width:100%}
      .v2-morph-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
      .v2-morph-card{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 10px 12px;border-radius:20px;border:2px solid #e9e4f7;background:linear-gradient(180deg,#fff,#fbf9ff);cursor:pointer;text-align:center}
      .v2-morph-card.on{border-color:#7d6cf0;background:linear-gradient(180deg,#f4f0ff,#fff);box-shadow:0 6px 18px #7d6cf026}
      .v2-morph-card.locked{opacity:.62}
      .v2-morph-art{display:block;width:100%;height:120px;border-radius:14px;overflow:hidden;background:#f6f4ff;display:flex;align-items:center;justify-content:center}
      .v2-morph-art img{max-width:100%;max-height:100%;object-fit:contain;display:block}
      .v2-morph-card b{font-size:13.5px;color:#3b3560;line-height:1.2}
      .v2-morph-state{font-size:11.5px;font-weight:800;color:#6a4bf5;background:#f1ecff;border-radius:99px;padding:3px 9px}
      .v2-morph-card.on .v2-morph-state{background:#e7f8ef;color:#1e7a4d}
      .v2-homecar{display:flex;align-items:center;gap:14px;padding:10px 16px;margin:0 0 14px;border:1px solid #dfe7fb;border-radius:20px;background:linear-gradient(120deg,#eef5ff,#fff8e9);cursor:pointer;text-align:left;width:100%;color:#302b55}
      .v2-homecar-art{flex:0 0 clamp(120px,26%,230px);min-width:0}
      .v2-homecar-art .v2-mini{width:100%}
      .v2-homecar-copy{flex:1;min-width:0}.v2-homecar-copy strong{display:block;font-size:16px}.v2-homecar-copy small{display:block;color:#77718f;font-size:12px;margin-top:4px;line-height:1.4}
      .v2-homecar-go{font-size:12px;font-weight:800;color:#5548bb;white-space:nowrap}
      @media(min-width:900px){.v2-homecar{padding:10px 18px;gap:18px}.v2-homecar-art{flex:0 0 clamp(168px,17%,215px)}.v2-homecar-copy strong{font-size:18px}.v2-homecar-copy small{font-size:12.5px}}
      @media(max-width:520px){.v2-homecar{gap:10px;padding:10px 12px}.v2-homecar-art{flex:0 0 118px}.v2-homecar-copy strong{font-size:14px}.v2-homecar-copy small{font-size:11px}.v2-homecar-go{font-size:11px}}

      /* ── 조립 스테이지 ─────────────────────────── */
      .v2-garage{margin-top:14px;padding:16px;border-radius:22px;border:1px solid #e5e1f3;background:#fff}
      .v2-garage-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:6px}
      .v2-garage-head h2{font-size:19px;margin:0;color:#332e57}
      .v2-garage-head p{margin:4px 0 0;font-size:12px;color:#7d779a}
      .v2-garage-tools{display:flex;align-items:center;gap:6px;flex:0 0 auto}
      .v2-coupon{font-size:12px;font-weight:800;color:#6a4bb0;background:#f4efff;border-radius:999px;padding:7px 11px;white-space:nowrap}
      .v2-snd{border:1px solid #e4def3;background:#fff;border-radius:999px;width:34px;height:34px;font-size:15px;line-height:1;padding:0}
      .v2-bench{display:grid;grid-template-columns:minmax(0,1.78fr) minmax(0,1fr);gap:16px;align-items:start;margin-top:10px}
      @media(max-width:820px){.v2-bench{grid-template-columns:1fr;gap:12px}}
      .v2-stage-wrap{position:relative;border-radius:20px;background:linear-gradient(180deg,#e8f0ff 0%,#f6f4ff 58%,#eef2f9 100%);overflow:hidden;box-shadow:inset 0 0 0 1px #e2e8f7}
      .v2-stage{position:relative;width:100%;aspect-ratio:1377 / 724;touch-action:manipulation;transition:background .25s}
      .v2-scene-art{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}
      .v2-scene-art svg{display:block;width:100%;height:100%}
      .v2-scene-art g{display:none}
      .v2-stage[data-scene="base"] .v2-scene-base,
      .v2-stage[data-scene="forest"] .v2-scene-forest,
      .v2-stage[data-scene="ocean"] .v2-scene-ocean,
      .v2-stage[data-scene="night"] .v2-scene-night{display:block}
      .v2-crew-rider{position:absolute;z-index:4;left:54.8%;top:29%;width:11.5%;height:31%;min-width:42px;max-width:142px;pointer-events:none;filter:drop-shadow(0 3px 2px #26304a55);animation:v2RideBob 2.2s ease-in-out infinite}
      .v2-crew-rider svg{width:100%;height:100%;overflow:visible}
      @keyframes v2RideBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
      .v2-stage[data-scene="base"]{background:linear-gradient(180deg,#e8f0ff 0%,#f6f4ff 58%,#eef2f9 100%)}
      .v2-stage[data-scene="forest"]{background:linear-gradient(180deg,#dff3e8 0%,#eff8e9 56%,#dcebdc 100%)}
      .v2-stage[data-scene="ocean"]{background:linear-gradient(180deg,#dff5ff 0%,#eafaff 56%,#d5edf5 100%)}
      .v2-stage[data-scene="night"]{background:linear-gradient(180deg,#252e59 0%,#414878 58%,#69708e 100%)}
      .v2-stage::before{content:"";position:absolute;left:6%;right:6%;bottom:1.5%;height:9%;border-radius:50%;background:radial-gradient(ellipse at center,#3d33701f,#3d337000 70%);z-index:1}
      .v2-stage::after{content:"";position:absolute;left:4%;right:4%;bottom:14%;height:3px;border-radius:99px;background:linear-gradient(90deg,#0000,#c9d3ea,#0000)}
      .v2-body{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:3;pointer-events:none;user-select:none;-webkit-user-drag:none}
      .v2-lay{position:absolute;user-select:none;-webkit-user-drag:none;transition:filter .15s}
      .v2-lay img{display:block;width:100%;height:auto;pointer-events:none;-webkit-user-drag:none;user-select:none}
      .v2-z-wheels{z-index:2}.v2-z-decal{z-index:4}.v2-z-accessory{z-index:5}.v2-z-light{z-index:6}
      .v2-stage .v2-lay[data-slot]{cursor:grab;touch-action:none}
      .v2-stage .v2-lay[data-slot]:active{cursor:grabbing}
      .v2-lay.is-pop img{animation:v2Pop .42s cubic-bezier(.34,1.56,.64,1)}
      @keyframes v2Pop{0%{transform:scale(.55) rotate(-6deg)}62%{transform:scale(1.12) rotate(2deg)}100%{transform:scale(1) rotate(0)}}
      .v2-lay.is-ghost-src{opacity:.22}
      .v2-detach{position:absolute;top:-7px;right:-7px;width:26px;height:26px;border-radius:999px;border:2px solid #fff;background:#ff6b81;color:#fff;font-size:14px;font-weight:900;line-height:1;padding:0;box-shadow:0 3px 8px #b3244840;cursor:pointer;z-index:9;display:none;place-items:center;align-items:center;justify-content:center}
      .v2-stage[data-cat="wheels"] .v2-lay[data-part="wheels"] .v2-detach,
      .v2-stage[data-cat="decal"] .v2-lay[data-part="decal"] .v2-detach,
      .v2-stage[data-cat="light"] .v2-lay[data-part="light"] .v2-detach,
      .v2-stage[data-cat="accessory"] .v2-lay[data-part="accessory"] .v2-detach{display:grid}
      .v2-stage .v2-lay[data-slot="rear"] .v2-detach{display:none!important}
      .v2-detach:active{transform:scale(.92)}

      /* 드롭 존 하이라이트 */
      .v2-zone{position:absolute;z-index:8;pointer-events:none;opacity:0;transition:opacity .16s;border:3px dashed #7d6cf0;background:#8c7af522;border-radius:16px}
      .v2-zone.on{opacity:1;animation:v2Zone .9s ease-in-out infinite}
      .v2-zone.is-empty{opacity:0}
      .v2-stage[data-cat="wheels"] .v2-zone[data-zone="wheels"].is-empty,
      .v2-stage[data-cat="decal"] .v2-zone[data-zone="decal"].is-empty,
      .v2-stage[data-cat="light"] .v2-zone[data-zone="light"].is-empty,
      .v2-stage[data-cat="accessory"] .v2-zone[data-zone="accessory"].is-empty{opacity:.62;animation:none;border-color:#a99cf7;background:#8c7af50e}
      .v2-zone[data-zone="wheels"]{border-radius:50%}
      @keyframes v2Zone{0%,100%{opacity:.55}50%{opacity:1}}

      /* 파츠 보관함 */
      .v2-parts{min-width:0}
      .v2-cats{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:none}
      .v2-cats::-webkit-scrollbar{display:none}
      .v2-cat{flex:0 0 auto;border:1px solid #e4def3;background:#fff;border-radius:999px;padding:8px 11px;font-size:12px;font-weight:700;color:#5b5478;white-space:nowrap}
      .v2-cat.on{border-color:#7765eb;background:#efeaff;color:#4f3fbe;box-shadow:0 2px 8px #7765eb2e}
      .v2-cat span{margin-right:3px}
      .v2-part-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px;margin-top:4px}
      .v2-part-card{position:relative;border:2px solid #e9e4f7;background:linear-gradient(180deg,#fff,#fbf9ff);border-radius:16px;padding:8px 6px 7px;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:grab;touch-action:none;overflow:hidden;transition:transform .12s,border-color .12s}
      .v2-part-card:active{transform:scale(.96)}
      .v2-part-card.on{border-color:#7d6cf0;background:linear-gradient(180deg,#f4f0ff,#fff);box-shadow:0 3px 12px #7d6cf030}
      .v2-part-card.locked{background:linear-gradient(180deg,#fff,#f7f6fb)}
      .v2-pc-img{display:grid;place-items:center;width:100%;height:62px}
      .v2-pc-img img{max-width:100%;max-height:62px;object-fit:contain;pointer-events:none;-webkit-user-drag:none;user-select:none}
      .v2-pc-img .v2-none{font-size:26px;color:#c3bcd8}
      .v2-part-card b{font-size:11px;font-weight:800;color:#4a4468;line-height:1.15;text-align:center}
      .v2-pc-badge{font-style:normal;font-size:10px;font-weight:800;border-radius:999px;padding:2px 7px;background:#f1eefb;color:#7b73a0}
      .v2-pc-badge.is-on{background:#6b5be7;color:#fff}
      .v2-pc-badge.is-own{background:#e6f6ec;color:#2f8a58}
      .v2-pc-badge.is-none{background:#ecebf3;color:#8b85a3}
      .v2-pc-badge.is-locked{background:#fff2e2;color:#b8771f}
      .v2-hint{font-size:11px;color:#8c87a1;margin:10px 2px 0;line-height:1.5}

      /* 하단 동작 */
      .v2-car-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
      .v2-btn{border:0;border-radius:12px;background:#6b5be7;color:#fff;padding:12px 15px;font-weight:800;font-size:13px}
      .v2-btn.secondary{background:#f0edff;color:#5548bb}
      .v2-btn:disabled{opacity:.45}
      .v2-btn.bump{animation:btnBump .5s ease}
      @keyframes btnBump{0%,100%{transform:scale(1)}40%{transform:scale(1.06)}}
      .v2-car-message{font-size:12px;color:#6f6a8c;margin:10px 0 0;line-height:1.5;min-height:18px}
      .v2-car-message.ok{color:#2f8a58;font-weight:700}

      /* 드래그 고스트 */
      .v2-ghost{position:fixed;z-index:9999;pointer-events:none;transform:translate(-50%,-50%) rotate(-6deg) scale(1.08);filter:drop-shadow(0 10px 14px #2b235033);width:110px}
      .v2-ghost img{display:block;width:100%;height:auto}
      .v2-dragging .v2-cat,.v2-dragging .v2-homecar{opacity:.9}
      /* 차고 리뉴얼: 차량 전시 공간을 키우고 조작부를 명확하게 */
      .v2-garage{margin-top:12px;padding:clamp(12px,2.5vw,22px);border:1px solid #dce5f5;border-radius:26px;background:linear-gradient(155deg,#ffffff 0%,#f7f9ff 55%,#f1f5ff 100%);box-shadow:0 12px 34px #34466b12}
      .v2-garage-head{align-items:center;margin-bottom:12px}
      .v2-garage-head h2{font-size:clamp(20px,3vw,25px);letter-spacing:-.5px}
      .v2-garage-head p{font-size:12px;color:#687795;font-weight:600}
      .v2-coupon{background:#fff4d9;color:#8b5b0a;border:1px solid #f4dfad;padding:8px 12px}
      .v2-bench{grid-template-columns:minmax(0,1.45fr) minmax(250px,.8fr);gap:14px;margin-top:0}
      .v2-stage-wrap{border:5px solid #fff;border-radius:24px;background:#dce9f7;box-shadow:0 8px 24px #263d6420,inset 0 0 0 1px #d9e3f2}
      .v2-stage{aspect-ratio:1377 / 790}
      .v2-stage::before{height:12%;bottom:0;background:radial-gradient(ellipse at center,#263d6429,#263d6400 72%)}
      .v2-stage::after{bottom:13%;height:5px;background:linear-gradient(90deg,#0000,#a9b9d4,#0000)}
      .v2-parts{padding:12px;border:1px solid #e2e8f4;border-radius:20px;background:#ffffffd9;box-shadow:0 5px 16px #34466b0b}
      .v2-cats{gap:7px;padding:2px 2px 10px}
      .v2-cat{border-radius:13px;padding:9px 11px;background:#f7f8fc;border-color:#e5eaf3}
      .v2-cat.on{background:#e9eaff;border-color:#7773e8;color:#4541b4}
      .v2-part-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
      .v2-part-card{min-height:112px;border-radius:17px;border-color:#e6eaf3;background:#fff;padding:9px 7px}
      .v2-part-card.on{border-color:#7773e8;box-shadow:0 5px 15px #7773e826}
      .v2-pc-img{height:66px}
      .v2-pc-img img{max-height:66px}
      .v2-part-card b{font-size:12px}
      .v2-pc-badge{font-size:10px;padding:3px 8px}
      .v2-hint{padding:9px 10px;margin-top:9px;border-radius:12px;background:#f5f7fc;color:#71809b}
      .v2-car-actions{margin-top:12px}
      .v2-car-actions .v2-btn{min-height:46px;border-radius:15px;padding:12px 18px}
      .v2-car-actions #v2CarAction{flex:1;background:linear-gradient(135deg,#665be5,#8b70ef);box-shadow:0 5px 14px #665be536}
      .v2-car-message{padding:0 4px;color:#66738d}
      @media(max-width:820px){
        .v2-bench{grid-template-columns:1fr;gap:10px}
        .v2-stage{aspect-ratio:1377 / 760}
        .v2-parts{padding:10px;border-radius:18px}
        .v2-cats{margin:0 -2px}
        .v2-part-list{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
        .v2-part-card{min-height:104px;padding:7px 4px}
        .v2-pc-img{height:57px}
        .v2-pc-img img{max-height:57px}
        .v2-part-card b{font-size:10px}
        .v2-car-actions{position:sticky;bottom:6px;z-index:20;padding:8px;border-radius:17px;background:#ffffffed;box-shadow:0 3px 18px #263d6422;backdrop-filter:blur(8px)}
      }
      @media(max-width:390px){.v2-part-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(prefers-reduced-motion:reduce){.v2-lay.is-pop img,.v2-zone.on{animation:none}}

      /* ── 2026-12-01 고퀄 리뉴얼: 3D 대원 · 경찰차 진화 · 배경 테마 ─────────── */
      .v2-stage{aspect-ratio:1377 / 790;background:#dfe8f6;isolation:isolate}
      .v2-scene-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none;user-select:none;-webkit-user-drag:none;display:block}
      .v2-scene-art{display:none!important}
      .v2-stage::after{display:none}
      .v2-stage::before{left:9%;right:9%;bottom:3%;height:9%;background:radial-gradient(ellipse at center,#101c3029,#101c3000 72%)}
      /* 탑승 대원: 운전석 창문 상자에 맞춰 잘라 앉힌다 */
      .v2-cabin{position:absolute;z-index:4;overflow:hidden;pointer-events:none;border-radius:40% 44% 10% 8% / 46% 52% 8% 8%}
      .v2-cabin img{position:absolute;left:50%;top:0;transform:translateX(-50%);height:auto;max-width:none;display:block;filter:drop-shadow(0 2px 2px #17233a55)}
      .v2-cabin::after{content:"";position:absolute;inset:0;background:linear-gradient(118deg,#ffffff33 0%,#ffffff0d 34%,#ffffff00 52%,#ffffff1a 82%,#ffffff00 100%);pointer-events:none}
      /* 변신 단계: 큼직한 3D 그림 + 옆에 선 대원 */
      .v2-stage-hero{position:absolute;inset:0;z-index:3;pointer-events:none;display:none}
      .v2-stage-hero-img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 12px 10px #17233a33)}
      .v2-stage[data-police="special"] .v2-stage-hero,.v2-stage[data-police="robot"] .v2-stage-hero{display:block}
      .v2-stage[data-police="special"] .v2-body,.v2-stage[data-police="special"] .v2-lay,
      .v2-stage[data-police="special"] .v2-zone,
      .v2-stage[data-police="robot"] .v2-body,.v2-stage[data-police="robot"] .v2-lay,
      .v2-stage[data-police="robot"] .v2-zone,.v2-stage[data-police="robot"] .v2-cabin{display:none!important}
      .v2-companion{display:none;position:absolute;left:4.5%;bottom:7%;height:33%;z-index:5;pointer-events:none;filter:drop-shadow(0 8px 7px #17233a44);animation:v2RideBob 2.6s ease-in-out infinite}
      .v2-companion img{display:block;height:100%;width:auto;max-width:none}
      .v2-stage[data-police="robot"] .v2-companion{display:block}
      .v2-stage[data-paint="armor"] .v2-companion,.v2-stage[data-paint="heli"] .v2-companion{display:block}
      .v2-stage[data-police="special"] .v2-cabin::after{display:none}
      .v2-stage-badge{display:none;position:absolute;right:2.4%;top:3.4%;z-index:7;font-size:clamp(10px,1.1vw,13px);font-weight:900;color:#fff;padding:6px 12px;border-radius:999px;letter-spacing:-.2px;background:linear-gradient(135deg,#2f5bd4,#6f8ff0);box-shadow:0 4px 12px #22408f4d;pointer-events:none}
      .v2-stage[data-police="special"] .v2-stage-badge,.v2-stage[data-police="robot"] .v2-stage-badge{display:block}
      .v2-stage[data-police="robot"] .v2-stage-badge{background:linear-gradient(135deg,#c8372d,#f0764b)}
      /* 변신 순간: 번쩍 + 톡 튀어나오기 */
      .v2-stage.is-evolve .v2-stage-hero-img{animation:v2Transform .95s cubic-bezier(.2,1.25,.4,1)}
      @keyframes v2Transform{
        0%{transform:translateY(16px) scale(.72);opacity:.25;filter:brightness(2.6) blur(4px)}
        55%{transform:translateY(-5px) scale(1.05);opacity:1;filter:brightness(1.12)}
        100%{transform:translateY(0) scale(1);filter:none}}
      .v2-stage.is-evolve::after{content:"";display:block;position:absolute;inset:0;z-index:8;pointer-events:none;background:radial-gradient(circle at 56% 44%,#fff 0%,#ffe9a8 24%,#ffffff00 64%);animation:v2EvolveFlash .95s ease-out forwards}
      @keyframes v2EvolveFlash{0%{opacity:0}16%{opacity:.96}100%{opacity:0}}
      /* 부품 탭: 오른쪽이 잘리지 않게 줄바꿈으로 배치 */
      .v2-stage-col{min-width:0;display:flex;flex-direction:column;gap:10px}
      .v2-cats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;overflow:visible;padding:2px 0 10px}
      .v2-cat{display:flex;align-items:center;justify-content:center;gap:3px;width:100%;padding:9px 6px;font-size:11.5px;letter-spacing:-.3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .v2-cat span{margin-right:0}
      .v2-part-list.is-note{display:block}
      .v2-hero-note{display:flex;flex-direction:column;gap:6px;width:100%;text-align:left;border:1px dashed #c3bcf0;background:linear-gradient(160deg,#f7f5ff,#fffdf3);border-radius:16px;padding:16px 14px;color:#4a4468;cursor:pointer}
      .v2-hero-note b{font-size:14px;color:#463a9c}
      .v2-hero-note span{font-size:12px;line-height:1.55;color:#6f6a8c}
      .v2-hero-note em{font-style:normal;font-size:12px;font-weight:800;color:#5b4bd6}
      .v2-pc-img img.v2-thumb-cover{max-height:none;height:60px;width:100%;object-fit:cover;border-radius:10px}
      .v2-pc-img img.v2-thumb-crew{max-height:none;height:62px;width:auto;object-fit:contain}
      .v2-pc-img img.v2-thumb-contain{max-height:none;height:62px;width:100%;object-fit:contain}
      .v2-part-card b{min-height:2.2em;display:flex;align-items:center;justify-content:center}
      /* 레벨 문(lock) — 아직 레벨이 모자란 파츠 */
      .v2-part-card.lv-lock{opacity:.62}
      .v2-pc-badge.is-lvlock{background:#eee9fb;color:#6a5aa8}
      .v2-lv{display:flex;flex-direction:column;gap:2px;padding:5px 10px;border-radius:12px;background:linear-gradient(135deg,#efe9ff,#fff4e3);border:1px solid #e0d6fb;color:#4b3f86;font-size:10.5px;line-height:1.2;min-width:104px}
      .v2-lv-top{display:flex;align-items:center;gap:3px;font-family:'Jua',sans-serif;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .v2-lv-top b{font-size:13.5px;font-weight:400;color:#5a3fd0}
      .v2-lv-bar{display:block;height:4px;border-radius:99px;background:#ffffffb0;overflow:hidden}
      .v2-lv-bar i{display:block;height:100%;background:linear-gradient(90deg,#8f6bff,#ffb84d);border-radius:inherit}
      .v2-lv i{font-style:normal;font-size:9.5px;color:#8a7fb5}
      .v2-lv.is-max i{color:#b07b16}
      /* 좁은 화면: 차고 제목과 레벨·쿠폰 줄을 위아래로 나눠 제목이 뭉개지지 않게 */
      @media(max-width:560px){
        .v2-garage-head{flex-wrap:wrap;gap:8px}
        .v2-garage-head>div:first-child{flex:1 1 100%;min-width:0}
        .v2-garage-tools{flex:1 1 100%;justify-content:space-between}
        .v2-garage-tools .v2-lv{flex:1 1 auto;min-width:0}
      }
      @media(max-width:520px){.v2-lv i{display:none}}
      /* 홈 런처 배경 테마 */
      #panelHome{position:relative;isolation:isolate}
      .v2-home-bg{position:absolute;inset:-4px;z-index:0;pointer-events:none;background-size:cover;background-position:center 26%;opacity:.22;border-radius:26px;-webkit-mask-image:linear-gradient(180deg,#000 0%,#0007 26%,#0000 54%);mask-image:linear-gradient(180deg,#000 0%,#0007 26%,#0000 54%)}
      #panelHome > *:not(.v2-home-bg){position:relative;z-index:1}
      /* 홈 미니카: 변신 단계도 같은 비율로 */
      .v2-homecar-art .v2-mini .v2-stage-badge{display:none}
      @media(max-width:820px){
        .v2-cat{font-size:11px;padding:8px 4px}
        .v2-pc-img img.v2-thumb-cover{height:52px}
        .v2-pc-img img.v2-thumb-crew{height:54px}
        .v2-companion{height:30%;left:3%}
      }
      @media(prefers-reduced-motion:reduce){
        .v2-stage.is-evolve .v2-stage-hero-img,.v2-stage.is-evolve::after,.v2-companion{animation:none}
      }
    `;
    var st=document.createElement('style');st.id='byeolV2Style';st.textContent=css;document.head.appendChild(st);
  }

  /* ── 차 상태 ──────────────────────────────────── */
  function ensureCar() {
    if (!extra.car || typeof extra.car !== 'object') extra.car = {};
    var c=extra.car;
    if (!c.paint) c.paint='blue';
    if (!c.wheels) c.wheels='standard';
    if (!c.decal) c.decal='star';
    if (!c.light) c.light='redblue';
    if (!c.accessory) c.accessory='none';
    /* 2026-12-01 이전 저장값: 납작한 2D 대원(rescuer·bunny)은 3D 대원으로 옮긴다 */
    if (c.crew === 'rescuer') c.crew = 'robot';
    if (c.crew === 'bunny') c.crew = 'fairy';
    if (!c.crew) c.crew='dorae';
    if (!c.scene) c.scene='base';
    if (!c.police) c.police='patrol';
    var always=['paint:blue','wheels:standard','wheels:none','decal:star','decal:none','light:redblue','light:none','accessory:none','crew:dorae','crew:none','scene:base','police:patrol'];
    if (!Array.isArray(c.owned)) {
      c.owned=always.slice();
      var n=completedLessons();
      if(n>=3)c.owned.push('paint:red');
      if(n>=6)c.owned.push('paint:yellow');
      if(n>=4)c.owned.push('wheels:sport');
      if(n>=8)c.owned.push('decal:lightning');
      [['paint',c.paint],['wheels',c.wheels],['decal',c.decal],['light',c.light],['accessory',c.accessory]].forEach(function(x){
        var key=x[0]+':'+x[1]; if(c.owned.indexOf(key)<0)c.owned.push(key);
      });
      carQuiet++; try { saveExtra(); } finally { carQuiet--; }
    }
    var grown = false;
    always.forEach(function(key){ if(c.owned.indexOf(key)<0){ c.owned.push(key); grown = true; } });
    carTypes().forEach(function(t){
      var key=t+':'+c[t];
      if(key.slice(-5)!==':none' && c.owned.indexOf(key)<0){ c.owned.push(key); grown = true; }
    });
    if (grown) { carQuiet++; try { saveExtra(); } finally { carQuiet--; } }
    /* 2026-12-02 유민이 요청: "쿠폰 사용 없이 다 열어줘" — 모든 차고 파츠를 처음부터 갖고 있게 한다.
       파츠를 더 추가하면 UNLOCK_ALL_VERSION 을 올리면() 새 파츠도 자동으로 들어온다. */
    var UNLOCK_ALL_VERSION = 2;
    if (Number(c.unlockAll) !== UNLOCK_ALL_VERSION) {
      carQuiet++;
      try {
        catalog().forEach(function (it) {
          var key = it.type + ':' + it.id;
          if (c.owned.indexOf(key) < 0) c.owned.push(key);
        });
        c.unlockAll = UNLOCK_ALL_VERSION;
        saveExtra();
      } finally { carQuiet--; }
    }
  }
  /* ── 레벨(unlockLevel) ───────────────────────────────
     일부 희귀 파츠·경찰차 진화·대원은 별을 모아 오른 레벨에서만 살 수 있다.
     이미 산 아이템(owned)은 레벨과 상관없이 계속 붙였다 뗐다 할 수 있다. */
  function levelNow() {
    try {
      if (window.ByeolBook && typeof window.ByeolBook.level === 'function') return Number(window.ByeolBook.level().lv) || 1;
    } catch (e) {}
    return 1;
  }
  function itemLevel(type, id) {
    var it = carItem(type, id);
    return it ? (Number(it.unlockLevel) || 1) : 1;
  }
  function isLevelLocked(type, item) {
    if (!item || isCarItemOwned(type, item)) return false;
    return levelNow() < (Number(item.unlockLevel) || 1);
  }
  function carOptions() {
    return {
      police:[
        {id:'patrol',label:'1단계 순찰차',price:0,icon:'🚓',unlockLevel:1},
        {id:'special',label:'2단계 특수 경찰차',price:5,icon:'🚔',unlockLevel:3},
        {id:'robot',label:'3단계 변신 로봇',price:8,icon:'🤖',unlockLevel:5}
      ],
      paint:[
        {id:'blue',label:'파란 순찰차',price:0,icon:'🔵',unlockLevel:1},
        {id:'red',label:'빨간 구조차',price:0,icon:'🔴',unlockLevel:1},
        {id:'yellow',label:'노란 안전차',price:0,icon:'🟡',unlockLevel:1},
        {id:'pink',label:'분홍 드림카',price:0,icon:'🩷',unlockLevel:1},
        {id:'black',label:'검정 야간차',price:0,icon:'⚫',unlockLevel:1},
        /* 경찰차 테마 차종 — 2026-12-02 추가 (유민이는 경찰차가 최고) */
        {id:'swat',label:'특공 경찰차',price:0,icon:'🛡️',unlockLevel:1},
        {id:'highway',label:'고속도로 순찰차',price:0,icon:'🛣️',unlockLevel:1},
        {id:'armor',label:'경찰 장갑차',price:0,icon:'🚐',unlockLevel:1},
        {id:'heli',label:'경찰 헬기',price:0,icon:'🚁',unlockLevel:1}
      ],
      wheels:[
        {id:'none',label:'바퀴 빼기',price:0,icon:'⭕',unlockLevel:1},
        {id:'standard',label:'기본 바퀴',price:0,icon:'⚙️',unlockLevel:1},
        {id:'sport',label:'스포츠 바퀴',price:0,icon:'🏎️',unlockLevel:1},
        {id:'offroad',label:'험로 바퀴',price:0,icon:'🛞',unlockLevel:1},
        {id:'swat',label:'특공 험로 바퀴',price:0,icon:'🛞',unlockLevel:1},
        {id:'thunder',label:'번개 휠',price:0,icon:'⚡',unlockLevel:1},
        {id:'turbo',label:'경찰 본부 터보 바퀴',price:0,icon:'🌀',unlockLevel:1}
      ],
      decal:[
        {id:'none',label:'스티커 빼기',price:0,icon:'⭕',unlockLevel:1},
        {id:'star',label:'별 스티커',price:0,icon:'⭐',unlockLevel:1},
        {id:'lightning',label:'번개 스티커',price:0,icon:'⚡',unlockLevel:1},
        {id:'rainbow',label:'무지개 스티커',price:0,icon:'🌈',unlockLevel:1},
        {id:'paw',label:'발바닥 스티커',price:0,icon:'🐾',unlockLevel:1}
      ],
      light:[
        {id:'none',label:'경광등 빼기',price:0,icon:'⭕',unlockLevel:1},
        {id:'redblue',label:'빨강·파랑 경광등',price:0,icon:'🚨',unlockLevel:1},
        {id:'gold',label:'황금 경광등',price:0,icon:'✨',unlockLevel:1},
        {id:'rainbow',label:'무지개 경광등',price:0,icon:'🌈',unlockLevel:1},
        {id:'flash',label:'빨강·파랑 고속 플래시',price:0,icon:'🚨',unlockLevel:1},
        {id:'star',label:'황금 별빛 사이렌',price:0,icon:'🌟',unlockLevel:1},
        {id:'laser',label:'경찰 특공 레이저 경광등',price:0,icon:'🔆',unlockLevel:1}
      ],
      accessory:[
        {id:'none',label:'기본 지붕',price:0,icon:'🚓',unlockLevel:1},
        {id:'spoiler',label:'레이싱 스포일러',price:0,icon:'🏁',unlockLevel:1},
        {id:'antenna',label:'통신 안테나',price:0,icon:'📡',unlockLevel:1},
        {id:'cargo',label:'구조 장비',price:0,icon:'🧰',unlockLevel:1}
      ],
      crew:[
        {id:'none',label:'대원 쉬기',price:0,icon:'➖',unlockLevel:1},
        {id:'dorae',label:'도래',price:0,icon:'🐾',unlockLevel:1},
        {id:'robot',label:'꼬마 변신 로봇',price:0,icon:'🤖',unlockLevel:1},
        {id:'block',label:'네모 블록 친구',price:0,icon:'🧱',unlockLevel:1},
        {id:'fairy',label:'반짝 별 요정',price:0,icon:'🧚',unlockLevel:1},
        {id:'cop',label:'경찰관 도래',price:0,icon:'👮',unlockLevel:1},
        {id:'lulu',label:'순찰 고양이 루루',price:0,icon:'🐱',unlockLevel:1},
        {id:'bbobbo',label:'경찰 로봇 삐뽀',price:0,icon:'🤖',unlockLevel:1}
      ],
      scene:[
        {id:'base',label:'별빛 차고',price:0,icon:'🌟',unlockLevel:1},
        {id:'police',label:'경찰 본부 기지',price:0,icon:'🚨',unlockLevel:1},
        {id:'road',label:'동네 도로',price:0,icon:'🏡',unlockLevel:1},
        {id:'forest',label:'초록 숲',price:0,icon:'🌳',unlockLevel:1},
        {id:'ocean',label:'푸른 바다',price:0,icon:'🌊',unlockLevel:1},
        {id:'night',label:'밤하늘 별길',price:0,icon:'🌌',unlockLevel:1},
        {id:'hq',label:'별별 경찰 본부',price:0,icon:'🚨',unlockLevel:1},
        {id:'nightcity',label:'심야 순찰 도시',price:0,icon:'🌃',unlockLevel:1},
        {id:'space',label:'우주 경찰 기지',price:0,icon:'🌌',unlockLevel:1}
      ]
    };
  }
  function carTypes() { return ['police','paint','wheels','decal','light','accessory','crew','scene']; }
  function catalog() {
    var out = [];
    carTypes().forEach(function (t) {
      (carOptions()[t] || []).forEach(function (it) {
        if (it.id === 'none') return;
        out.push({ type: t, id: it.id, label: it.label, icon: it.icon || '', price: Number(it.price) || 0, unlockLevel: Number(it.unlockLevel) || 1 });
      });
    });
    return out;
  }
  function thumb(type, id) {
    if (type === 'police') return ASSET + (id === 'patrol' ? 'paint-blue.webp' : 'police-' + id + '.webp');
    return ASSET + assetOf(type, id);
  }
  function carItem(type, id) {
    var opts = carOptions()[type] || [];
    for (var i = 0; i < opts.length; i++) if (opts[i].id === id) return opts[i];
    return null;
  }
  function isCarItemOwned(type,item){ensureCar();return extra.car.owned.indexOf(type+':'+item.id)>=0;}
  function ticketBalance(){
    try { return window.__byeol && window.__byeol.mapState ? Number(window.__byeol.mapState().tickets)||0 : 0; }
    catch(e){ return 0; }
  }
  function equippedCar() {
    ensureCar();
    var c = extra.car;
    return { police:c.police, paint:c.paint, wheels:c.wheels, decal:c.decal, light:c.light, accessory:c.accessory, crew:c.crew, scene:c.scene };
  }
  function shownCar() {
    var s = equippedCar(), p = extra.car.preview;
    if (p && p.type && Object.prototype.hasOwnProperty.call(s, p.type)) s[p.type] = p.value;
    return s;
  }

  /* ── 소리 · 애니메이션 ─────────────────────────── */
  var actx = null;
  function soundOn(){ return extra.garageSound !== false; }
  function clack(detach) {
    if (!soundOn()) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = actx || new AC();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(detach ? 520 : 940, t);
      o.frequency.exponentialRampToValueAtTime(detach ? 240 : 430, t + 0.1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(detach ? 0.12 : 0.22, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + 0.16);
    } catch (e) {}
  }
  /* 같은 종류 층이 여러 개(앞·뒤 바퀴)여도 전부 한꺼번에 톡 튀게 한다 */
  function pop(partKey) {
    var els = document.querySelectorAll('.v2-stage .v2-lay[data-part="' + partKey + '"]');
    Array.prototype.forEach.call(els, function(el){
      el.classList.remove('is-pop');
      void el.offsetWidth;
      el.classList.add('is-pop');
      window.setTimeout(function(){ el.classList.remove('is-pop'); }, 480);
    });
  }
  function say(text, ok) {
    var box = document.getElementById('v2CarMessage');
    if (!box) return;
    box.textContent = text || '';
    box.classList.toggle('ok', !!ok);
  }

  /* ── 스테이지 그리기 ───────────────────────────── */
  function layerEl(cat, slot) {
    if (cat === 'wheels') return document.querySelector('.v2-stage .v2-lay[data-part="wheels"][data-slot="' + slot + '"]');
    return document.querySelector('.v2-stage .v2-lay[data-part="' + cat + '"]');
  }
  function paintLayer(el, cat, value, slot) {
    var img = el.querySelector('img');
    if (value === 'none') { el.hidden = true; el.style.display = 'none'; return; }
    el.hidden = false;
    el.setAttribute('style', placeStyle(cat, value, slot) + 'display:block;');
    var src = ASSET + assetOf(cat, value);
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }
  var modelLast = 'patrol';
  function evolveFlash(stage) {
    if (!stage) return;
    stage.classList.remove('is-evolve');
    void stage.offsetWidth;
    stage.classList.add('is-evolve');
    window.setTimeout(function(){ stage.classList.remove('is-evolve'); }, 1000);
  }
  function renderStage() {
    var s = shownCar();
    var stage = document.getElementById('v2Stage');
    var model = s.police || 'patrol';
    if (stage) {
      stage.setAttribute('data-scene', s.scene || 'base');
      stage.setAttribute('data-police', model);
      stage.setAttribute('data-paint', s.paint || 'blue');
    }
    var sceneImg = stage && stage.querySelector ? stage.querySelector('.v2-scene-img') : null;
    if (sceneImg) {
      var ssrc = ASSET + 'scene-' + (SCENE_IDS.indexOf(s.scene) >= 0 ? s.scene : 'base') + '.webp';
      if (sceneImg.getAttribute('src') !== ssrc) sceneImg.setAttribute('src', ssrc);
    }
    var body = document.getElementById('v2BodyLayer');
    if (body) {
      var src = ASSET + assetOf('paint', s.paint);
      if (body.getAttribute('src') !== src) body.setAttribute('src', src);
    }
    ['rear', 'front'].forEach(function(slot){
      var el = layerEl('wheels', slot);
      if (!el) return;
      if (!bodyHasWheels(s.paint)) {
        el.hidden = true;
        el.style.display = 'none';
        return;
      }
      paintLayer(el, 'wheels', s.wheels, slot);
    });
    ['decal', 'accessory', 'light'].forEach(function(cat){
      var el = layerEl(cat);
      if (!el) return;
      paintLayer(el, cat, s[cat], null);
    });
    var accZone = document.getElementById('v2ZoneAccessory');
    if (accZone) {
      var Z = ACC_ZONE[s.accessory] || ACC_ZONE.cargo;
      accZone.setAttribute('style', 'left:' + pct(Z.l, STAGE_W) + ';width:' + pct(Z.w, STAGE_W) + ';top:' + pct(Z.t, STAGE_H) + ';height:' + pct(Z.h, STAGE_H));
    }
    var rider = document.getElementById('v2CrewRider');
    if (rider) {
      var standCrew = model === 'robot' || !bodyHasCabin(s.paint);
      var crewHtml = standCrew ? crewStandMarkup(s.crew) : crewCabinMarkup(s.crew, model);
      var crewKey = model + '|' + s.paint + '|' + s.crew;
      if (rider.dataset.key !== crewKey) {
        rider.dataset.key = crewKey;
        rider.innerHTML = crewHtml;
      }
    }
    var hero = document.getElementById('v2HeroImg');
    if (hero) {
      var heroSrc = ASSET + (model === 'robot' ? 'police-robot' : 'police-special') + '.webp';
      if (hero.getAttribute('src') !== heroSrc) hero.setAttribute('src', heroSrc);
    }
    var badge = document.getElementById('v2StageBadge');
    if (badge) badge.textContent = MODEL_LABEL[model] || '';
    if (model !== modelLast) {
      if (model !== 'patrol') evolveFlash(stage);
      modelLast = model;
    }
    var bal = document.getElementById('v2CouponBalance');
    if (bal) bal.textContent = '🎟️ 소원 쿠폰 ' + ticketBalance() + '장';
    ['wheels', 'decal', 'light', 'accessory'].forEach(function(cat){
      var nodes = document.querySelectorAll('.v2-zone[data-zone="' + cat + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('is-empty', s[cat] === 'none');
    });
    renderHomeCar();
    renderAction();
  }
  function renderAction() {
    var c = extra.car, p = c.preview;
    var btn = document.getElementById('v2CarAction'), reset = document.getElementById('v2CarReset');
    if (!btn) return;
    /* 2·3단계에서는 부품 미리보기가 없다. 대신 순찰차로 돌아가는 버튼을 준다. */
    if ((c.police || 'patrol') !== 'patrol' && !p) {
      btn.disabled = false;
      btn.dataset.mode = 'back';
      btn.textContent = '🚓 순찰차로 돌아가 부품 붙이기';
      if (reset) reset.disabled = true;
      return;
    }
    btn.dataset.mode = 'apply';
    if (!p || !carItem(p.type, p.value)) {
      btn.disabled = true;
      btn.textContent = '부품을 골라 차에 붙여 보세요';
      if (reset) reset.disabled = true;
      return;
    }
    var item = carItem(p.type, p.value);
    var owned = isCarItemOwned(p.type, item);
    if (owned) {
      btn.disabled = false;
      btn.textContent = '✓ ' + item.label + ' 장착하기';
    } else if (levelNow() < (Number(item.unlockLevel) || 1)) {
      btn.disabled = true;
      btn.textContent = '🔒 Lv.' + item.unlockLevel + ' 되면 열려요';
    } else {
      btn.disabled = ticketBalance() < item.price;
      btn.textContent = '🎟️ 쿠폰 ' + item.price + '장으로 구매하고 붙이기';
    }
    if (reset) reset.disabled = false;
  }

  /* ── 붙이기 · 떼기 ─────────────────────────────── */
  /* 진화 단계는 '붙였어요'보다 '변신' 말이 자연스럽다 */
  function actWord(type, item) {
    if (type !== 'police') return item.label + '을(를) 붙였어요.';
    if (item.id === 'patrol') return '1단계 순찰차로 돌아왔어요.';
    if (item.id === 'special') return '2단계 특수 경찰차로 변신했어요!';
    return '3단계 변신 경찰 로봇이 됐어요!';
  }
  function attachPart(type, value) {
    ensureCar();
    var c = extra.car, item = carItem(type, value);
    if (!item) return;
    if (value === 'none') { detachPart(type); return; }
    if (isLevelLocked(type, item)) {
      say('Lv.' + item.unlockLevel + '이 되면 ' + item.label + '이 열려요. 별을 모아 레벨을 올려 봐요!', false);
      return;
    }
    if (!isCarItemOwned(type, item)) {
      /* 아직 없는 부품은 차에 미리 얹어만 보여 주고, 사는 것은 버튼으로 한 번 더 고르게 한다 */
      c.preview = { type: type, value: value };
      saveExtra(); renderStage(); renderParts(true);
      if (item.price > ticketBalance()) {
        say('쿠폰이 ' + item.price + '장 필요해요. 지금은 ' + ticketBalance() + '장이 있어요.', false);
      } else {
        say('미리보기예요. 쿠폰 ' + item.price + '장으로 ' + (type === 'police' ? '변신' : '붙일') + ' 수 있어요.', false);
        var b = document.getElementById('v2CarAction');
        if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
      }
      return;
    }
    c.preview = null;
    var same = c[type] === value;
    c[type] = value;
    saveExtra(); renderStage(); renderParts(true);
    if (!same) {
      clack(false);
      if (type === 'wheels') { pop('wheels'); } else pop(type);
      say('착! ' + actWord(type, item), true);
    } else {
      say(item.label + '은(는) 이미 붙어 있어요.');
    }
  }
  function detachPart(type) {
    ensureCar();
    var c = extra.car;
    if (type === 'paint') return;
    if (c.preview && c.preview.type === type) { c.preview = null; saveExtra(); renderStage(); renderParts(true); say('미리보기를 취소했어요.'); return; }
    if (c[type] === 'none') return;
    c[type] = 'none';
    saveExtra(); renderStage(); renderParts(true);
    clack(true);
    say('뗐어요. 다른 파츠로 바꿔 붙일 수 있어요.');
  }
  function applyCarSelection() {
    ensureCar();
    var c = extra.car, p = c.preview;
    if (!p) return;
    var item = carItem(p.type, p.value);
    if (!item) return;
    if (isLevelLocked(p.type, item)) {
      say('Lv.' + item.unlockLevel + '이 되면 ' + item.label + '을(를) 얻을 수 있어요.', false);
      return;
    }
    if (isCarItemOwned(p.type, item)) {
      c.preview = null;
      if (c[p.type] !== item.id) { c[p.type] = item.id; }
      saveExtra(); renderStage(); renderParts(true);
      clack(false);
      if (p.type === 'wheels') { pop('wheels'); } else if (p.type !== 'paint') pop(p.type);
      say('착! ' + item.label + '을(를) 붙였어요.', true);
      return;
    }
    if (ticketBalance() < item.price) { say('쿠폰이 모자라요.', false); return; }
    var result = window.__byeol && window.__byeol.spendTickets ? window.__byeol.spendTickets(item.price) : { ok: false };
    if (!result || !result.ok) { renderStage(); return; }
    var key = p.type + ':' + item.id;
    if (c.owned.indexOf(key) < 0) c.owned.push(key);
    c[p.type] = item.id; c.preview = null;
    saveExtra(); renderStage(); renderParts(true);
    clack(false);
    if (p.type === 'wheels') { pop('wheels'); } else if (p.type !== 'paint') pop(p.type);
    say(p.type === 'police' ? ('🎉 ' + actWord(p.type, item)) : ('🎉 ' + item.label + '을(를) 얻어서 내 차에 붙였어요!'), true);
  }

  /* ── 파츠 보관함 ───────────────────────────────── */
  function renderParts(force) {
    var list = document.getElementById('v2PartList');
    var cats = document.getElementById('v2Cats');
    if (!list || !cats) return;
    var tab = extra.garageTab && CAT_LABEL[extra.garageTab] ? extra.garageTab : 'paint';
    /* '진화'는 '변신 자동차' 화면으로 옮겼다 — 꾸미기 탭에서는 보여 주지 않는다 */
    if (tab === 'police') tab = 'paint';
    var stageEl = document.getElementById('v2Stage');
    if (stageEl) stageEl.setAttribute('data-cat', tab);
    ensureCar();
    var s = equippedCar(), p = extra.car.preview;
    var shown = shownCar();
    var list_ = carOptions()[tab] || [];
    var sig = tab + '|' + (s.police || 'patrol') + '|' + extra.car.owned.join(',') + '|' + JSON.stringify(s) + '|' + (p ? p.type + ':' + p.value : '') + '|' + ticketBalance() + '|lv' + levelNow();
    if (cats.dataset.sig !== tab) {
      cats.innerHTML = CAT_ORDER.filter(function(cat){ return cat !== 'police'; }).map(function(cat){
        return '<button type="button" class="v2-cat' + (cat === tab ? ' on' : '') + '" data-cat="' + cat + '"><span aria-hidden="true">' + CAT_ICON[cat] + '</span>' + CAT_LABEL[cat] + '</button>';
      }).join('');
      cats.dataset.sig = tab;
    }
    if (!force && list.dataset.sig === sig) return;
    list.dataset.sig = sig;
    /* 2·3단계(특수 경찰차·변신 로봇)는 차체·바퀴·스티커·경광등·장비를 붙이는 무대가 아니다.
       그 탭을 누르면 순찰차로 돌아가는 안내를 보여 준다(부품·쿠폰은 그대로 남는다). */
    var model = s.police || 'patrol';
    var partTabs = { paint:1, wheels:1, decal:1, light:1, accessory:1 };
    if (model !== 'patrol' && partTabs[tab]) {
      list.classList.add('is-note');
      list.innerHTML = '<button type="button" class="v2-hero-note" data-jump="police">'
        + '<b>' + (MODEL_LABEL[model] || '진화한 경찰차') + '예요</b>'
        + '<span>색·바퀴·스티커·경광등·장비는 1단계 순찰차에서 붙이고 뗄 수 있어요.</span>'
        + '<em>경찰차 진화에서 순찰차로 바꾸기 ›</em>'
        + '</button>';
      return;
    }
    list.classList.remove('is-note');
    /* 장갑차·헬기는 바퀴가 그림에 이미 들어 있어 바퀴를 바꿀 수 없다 — 알려 주기만 한다 */
    if (tab === 'wheels' && !bodyHasWheels(s.paint)) {
      list.classList.add('is-note');
      list.innerHTML = '<button type="button" class="v2-hero-note" data-jump="paint">'
        + '<b>' + esc((carItem('paint', s.paint) || {}).label || '이 차') + '는 바퀴가 달린 그림이에요</b>'
        + '<span>바퀴를 바꾸려면 색상에서 다른 차를 골라요.</span>'
        + '<em>색상에서 차 고르기 ›</em>'
        + '</button>';
      return;
    }
    list.innerHTML = list_.map(function(item){
      var owned = isCarItemOwned(tab, item);
      var on = shown[tab] === item.id;
      var previewing = p && p.type === tab && p.value === item.id;
      var lvLock = !owned && levelNow() < (Number(item.unlockLevel) || 1);
      var badge = owned ? (on ? (item.id === 'none' ? '없음' : '장착') : '보유') : (lvLock ? ('🔒 Lv.' + item.unlockLevel) : ('🎟️ ' + item.price));
      var badgeClass = owned ? (on ? (item.id === 'none' ? 'is-none' : 'is-on') : 'is-own') : (lvLock ? 'is-lvlock' : 'is-locked');
      var pic;
      if (tab === 'crew' && item.id !== 'none') {
        pic = '<img class="v2-thumb-crew" src="' + ASSET + 'crew-' + item.id + '.webp" alt="" draggable="false">';
      } else if (tab === 'scene' && item.id !== 'none') {
        pic = '<img class="v2-thumb-cover" src="' + ASSET + 'scene-' + item.id + '.webp" alt="" draggable="false">';
      } else if (tab === 'police') {
        pic = '<img class="v2-thumb-contain" src="' + ASSET + (item.id === 'patrol' ? 'paint-blue.webp' : 'police-' + item.id + '.webp') + '" alt="" draggable="false">';
      } else if (item.id === 'none') {
        pic = '<span class="v2-none" aria-hidden="true">∅</span>';
      } else {
        pic = '<img src="' + ASSET + assetOf(tab, item.id) + '" alt="" draggable="false">';
      }
      return '<button type="button" class="v2-part-card' + (on ? ' on' : '') + (owned ? '' : ' locked') + (lvLock ? ' lv-lock' : '') + '" data-type="' + tab + '" data-value="' + item.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc(item.label) + '">'
        + '<span class="v2-pc-img">' + pic + '</span>'
        + '<b>' + esc(item.label) + '</b>'
        + '<i class="v2-pc-badge ' + badgeClass + '">' + (previewing ? '미리보기' : badge) + '</i>'
        + '</button>';
    }).join('');
  }

  /* ── 드래그 앤 드롭 ───────────────────────────── */
  var drag = null;
  function stageBox() {
    var st = document.getElementById('v2Stage');
    return st ? st.getBoundingClientRect() : null;
  }
  function zonesFor(type, on) {
    var nodes = document.querySelectorAll('.v2-zone[data-zone="' + type + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('on', !!on);
  }
  function clearZones() {
    var nodes = document.querySelectorAll('.v2-zone');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove('on');
  }
  function beginDrag(e, cfg) {
    var g = document.createElement('div');
    g.className = 'v2-ghost';
    var ghostItem = carItem(cfg.type, cfg.value);
    var ghostSrc = '';
    if (cfg.type === 'crew') ghostSrc = ASSET + 'crew-' + cfg.value + '.webp';
    else if (cfg.type === 'scene') ghostSrc = ASSET + 'scene-' + cfg.value + '.webp';
    else if (cfg.type === 'police') ghostSrc = ASSET + (cfg.value === 'patrol' ? 'paint-blue.webp' : 'police-' + cfg.value + '.webp');
    else ghostSrc = ASSET + assetOf(cfg.type, cfg.value);
    g.innerHTML = ghostSrc
      ? '<img src="' + ghostSrc + '" alt="">'
      : '<span style="display:block;text-align:center;font-size:52px">' + (ghostItem ? ghostItem.icon : '✨') + '</span>';
    document.body.appendChild(g);
    drag.ghost = g;
    drag.moved = true;
    document.body.classList.add('v2-dragging');
    zonesFor(cfg.type, true);
    if (cfg.el) cfg.el.classList.add('is-ghost-src');
    moveGhost(e.clientX, e.clientY);
  }
  function moveGhost(x, y) {
    if (!drag || !drag.ghost) return;
    drag.ghost.style.left = x + 'px';
    drag.ghost.style.top = y + 'px';
  }
  function endDrag() {
    try {
      document.removeEventListener('pointermove', onPointerMove, { passive: false });
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
    } catch (err) {}
    if (drag && drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (drag && drag.srcEl) drag.srcEl.classList.remove('is-ghost-src');
    document.body.classList.remove('v2-dragging');
    clearZones();
    var d = drag; drag = null;
    return d;
  }
  function onPointerMove(e) {
    if (!drag) return;
    var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 9) {
      beginDrag(e, drag.cfg);
    }
    if (drag.moved) {
      if (e.cancelable) e.preventDefault();
      moveGhost(e.clientX, e.clientY);
    }
  }
  function onPointerUp(e) {
    if (!drag) return;
    var cfg = drag.cfg, moved = drag.moved;
    var box = stageBox();
    var inside = box && e.clientX >= box.left - 24 && e.clientX <= box.right + 24 && e.clientY >= box.top - 24 && e.clientY <= box.bottom + 24;
    endDrag();
    if (!moved) {
      if (cfg.el) {
        /* 차에 이미 붙은 부품을 톡 누르면 그 종류 탭을 열어 주고 살짝 흔들어 준다 */
        var lay = cfg.el;
        lay.classList.remove('is-pop'); void lay.offsetWidth; lay.classList.add('is-pop');
        window.setTimeout(function(){ lay.classList.remove('is-pop'); }, 480);
        extra.garageTab = cfg.type;
        saveExtra();
        renderParts(true);
        return;
      }
      /* 톡 누르기 = 드래그와 똑같이 붙이기/미리보기 */
      zonesFor(cfg.type, true);
      window.setTimeout(function(){ zonesFor(cfg.type, false); }, 620);
      attachPart(cfg.type, cfg.value);
      return;
    }
    if (!inside) {
      if (cfg.el && cfg.type !== 'paint') { detachPart(cfg.type); }
      return;
    }
    attachPart(cfg.type, cfg.value);
  }
  function onPointerCancel() { endDrag(); }
  function startPointer(e, cfg) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    if (drag) return;
    drag = { cfg: cfg, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, srcEl: cfg.el || null };
    document.addEventListener('pointermove', onPointerMove, { passive: false });
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
  }

  /* ── 변신 자동차 화면 (2026-12-06) ───────────────────
     진화(순찰차 → 특수 경찰차 → 변신 로봇)만 모아 보여 준다.
     꾸미기(색·바퀴·스티커·경광등·장비·대원·배경)와 섞이지 않게 별도 화면이다. */
  var garageSub = 'deco';
  function morphCards() {
    var s = equippedCar();
    var cur = s.police || 'patrol';
    return carOptions().police.map(function (it) {
      var owned = isCarItemOwned('police', it) || it.id === 'patrol';
      var locked = isLevelLocked('police', it);
      var on = cur === it.id;
      var T = function (k, fb, v) {
        try { if (window.ByeolI18n && typeof window.ByeolI18n.t === 'function') return ByeolI18n.t(k, v); } catch (e) {}
        return fb;
      };
      var state = on ? T('kid.garage.morphUsing', '사용 중')
        : (locked ? T('kid.garage.morphFrom', 'Lv.' + it.unlockLevel + '부터', { lv: it.unlockLevel })
          : (owned ? T('kid.garage.morphDo', '변신하기')
            : '🎟️ ' + it.price + T('kid.garage.morphTickets', '장')));
      return '<button type="button" class="v2-morph-card' + (on ? ' on' : '') + (locked ? ' locked' : '') + '"'
        + ' data-morph="' + it.id + '"' + (on ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>'
        + '<span class="v2-morph-art"><img src="' + thumb('police', it.id) + '" alt=""></span>'
        + '<b>' + esc(it.label) + '</b>'
        + '<span class="v2-morph-state">' + state + '</span>'
        + '</button>';
    }).join('');
  }
  function renderMorph() {
    var list = document.getElementById('v2MorphList');
    if (!list) return;
    var html = morphCards();
    if (list.innerHTML !== html) list.innerHTML = html;
  }
  function setGarageSub(name) {
    garageSub = name === 'morph' ? 'morph' : 'deco';
    var tabs = document.querySelectorAll('#v2SubTabs .v2-subtab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-v2sub') === garageSub;
      tabs[i].classList.toggle('on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    var panes = document.querySelectorAll('#panelExplore [data-v2pane]');
    for (var k = 0; k < panes.length; k++) {
      panes[k].hidden = panes[k].getAttribute('data-v2pane') !== garageSub;
    }
    if (garageSub === 'morph') renderMorph();
    else renderParts(true);
  }

  function bindGarage() {
    var stage = document.getElementById('v2Stage');
    var list = document.getElementById('v2PartList');
    var cats = document.getElementById('v2Cats');
    if (!stage || !list || !cats) return;
    if (!stage.dataset.bound) {
      stage.dataset.bound = '1';
      stage.addEventListener('pointerdown', function(e){
        if (e.target.closest('.v2-detach')) return;
        var lay = e.target.closest('.v2-lay');
        if (!lay || lay.hidden) return;
        var cat = lay.getAttribute('data-part');
        if (!cat || cat === 'paint') return;
        var value = shownCar()[cat];
        if (!value || value === 'none') return;
        e.preventDefault();
        startPointer(e, { type: cat, value: value, el: lay, slot: lay.getAttribute('data-slot') });
      });
      stage.addEventListener('click', function(e){
        var x = e.target.closest('.v2-detach');
        if (!x) return;
        var lay = x.closest('.v2-lay');
        if (!lay) return;
        e.preventDefault(); e.stopPropagation();
        detachPart(lay.getAttribute('data-part'));
      });
    }
    if (!list.dataset.bound) {
      list.dataset.bound = '1';
      list.addEventListener('pointerdown', function(e){
        var card = e.target.closest('.v2-part-card');
        if (!card) return;
        e.preventDefault();
        startPointer(e, { type: card.getAttribute('data-type'), value: card.getAttribute('data-value'), el: null });
      });
      list.addEventListener('click', function(e){
        var note = e.target.closest('.v2-hero-note');
        if (!note) return;
        extra.garageTab = note.getAttribute('data-jump') || 'police';
        saveExtra();
        renderParts(true);
        var b = document.querySelector('.v2-cats .v2-cat[data-cat="police"]');
        if (b) b.classList.add('on');
      });
    }
    if (!cats.dataset.bound) {
      cats.dataset.bound = '1';
      cats.addEventListener('click', function(e){
        var b = e.target.closest('.v2-cat');
        if (!b) return;
        extra.garageTab = b.getAttribute('data-cat');
        saveExtra();
        renderParts(true);
      });
    }
    var subTabs = document.getElementById('v2SubTabs');
    if (subTabs && !subTabs.dataset.bound) {
      subTabs.dataset.bound = '1';
      subTabs.addEventListener('click', function (e) {
        var b = e.target.closest('.v2-subtab');
        if (!b) return;
        setGarageSub(b.getAttribute('data-v2sub'));
      });
    }
    var morphList = document.getElementById('v2MorphList');
    if (morphList && !morphList.dataset.bound) {
      morphList.dataset.bound = '1';
      morphList.addEventListener('click', function (e) {
        var card = e.target.closest('.v2-morph-card');
        if (!card) return;
        attachPart('police', card.getAttribute('data-morph'));
        renderMorph();
      });
    }
    var snd = document.getElementById('v2Sound');
    if (snd && !snd.dataset.bound) {
      snd.dataset.bound = '1';
      snd.textContent = soundOn() ? '🔊' : '🔇';
      snd.addEventListener('click', function(){
        extra.garageSound = !soundOn();
        saveExtra();
        snd.textContent = soundOn() ? '🔊' : '🔇';
        if (soundOn()) clack(false);
      });
    }
    var action = document.getElementById('v2CarAction');
    if (action && !action.dataset.bound) {
      action.dataset.bound = '1';
      action.addEventListener('click', function(){
        if (action.dataset.mode === 'back') {
          ensureCar();
          extra.car.police = 'patrol';
          extra.car.preview = null;
          saveExtra(); renderStage(); renderParts(true);
          say('1단계 순찰차로 돌아왔어요. 부품을 골라 붙여 보세요.', true);
          return;
        }
        applyCarSelection();
      });
    }
    var reset = document.getElementById('v2CarReset');
    if (reset && !reset.dataset.bound) {
      reset.dataset.bound = '1';
      reset.addEventListener('click', function(){
        extra.car.preview = null; saveExtra(); renderStage(); renderParts(true);
        say('처음 상태로 돌아왔어요.');
      });
    }
  }

  /* ── 홈 미니카 ─────────────────────────────────── */
  function miniCarHTML() {
    var s = equippedCar();
    var model = s.police || 'patrol';
    if (model !== 'patrol') {
      return '<div class="v2-mini v2-stage" data-scene="' + esc(s.scene || 'base') + '" data-police="' + model + '" aria-hidden="true">'
        + sceneMarkup(s.scene)
        + '<div class="v2-stage-hero"><img class="v2-stage-hero-img" src="' + ASSET + (model === 'robot' ? 'police-robot' : 'police-special') + '.webp" alt=""></div>'
        + (model === 'robot' ? crewStandMarkup(s.crew) : crewCabinMarkup(s.crew, model))
        + '</div>';
    }
    var out = '';
    if (s.wheels !== 'none' && bodyHasWheels(s.paint)) {
      out += '<div class="v2-lay v2-z-wheels" style="' + placeStyle('wheels', s.wheels, 'rear') + '"><img src="' + ASSET + assetOf('wheels', s.wheels) + '" alt=""></div>';
      out += '<div class="v2-lay v2-z-wheels" style="' + placeStyle('wheels', s.wheels, 'front') + '"><img src="' + ASSET + assetOf('wheels', s.wheels) + '" alt=""></div>';
    }
    out += sceneMarkup(s.scene);
    out += '<img class="v2-body" src="' + ASSET + assetOf('paint', s.paint) + '" alt="">';
    out += bodyHasCabin(s.paint) ? crewCabinMarkup(s.crew, 'patrol') : crewStandMarkup(s.crew);
    if (s.decal !== 'none') out += '<div class="v2-lay v2-z-decal" style="' + placeStyle('decal', s.decal) + '"><img src="' + ASSET + assetOf('decal', s.decal) + '" alt=""></div>';
    if (s.accessory !== 'none') out += '<div class="v2-lay v2-z-accessory" style="' + placeStyle('accessory', s.accessory) + '"><img src="' + ASSET + assetOf('accessory', s.accessory) + '" alt=""></div>';
    if (s.light !== 'none') out += '<div class="v2-lay v2-z-light" style="' + placeStyle('light', s.light) + '"><img src="' + ASSET + assetOf('light', s.light) + '" alt=""></div>';
    return '<div class="v2-mini v2-stage" data-scene="' + esc(s.scene || 'base') + '" aria-hidden="true">' + out + '</div>';
  }
  function makeHomeCarCard() {
    /* 2026-12-06 · 홈의 '나의 출동 차량' 큰 배너는 없앴다(차량·도래는 차고 탭에 있다).
       홈에서 시계·레벨이 위로 올라와 한 화면에 들어오도록 카드를 만들지 않는다. */
    var old = document.getElementById('v2HomeCar');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }
  /* 홈 런처 배경 테마: 차고에서 고른 배경을 홈 화면 뒤에 옅게 깐다 */
  function renderHomeScene() {
    /* 2026-12-06 · 홈 배경에 차고 장면 그림을 깔지 않는다.
       (보호자가 고른 배경색이 그대로 보이도록 홈 배경은 body 색만 쓴다) */
    return;
    var home = document.getElementById('panelHome');
    if (!home) return;
    var el = document.getElementById('v2HomeBg');
    if (!el) {
      el = document.createElement('div');
      el.className = 'v2-home-bg';
      el.id = 'v2HomeBg';
      el.setAttribute('aria-hidden', 'true');
      home.insertBefore(el, home.firstChild);
    }
    var scene = equippedCar().scene || 'base';
    var url = 'url("' + ASSET + 'scene-' + (SCENE_IDS.indexOf(scene) >= 0 ? scene : 'base') + '.webp")';
    if (el.dataset.scene !== scene) {
      el.dataset.scene = scene;
      el.style.backgroundImage = url;
    }
  }
  function renderHomeCar() {
    renderHomeScene();
    var art = document.getElementById('v2HomeCarArt');
    if (!art) return;
    var html = miniCarHTML();
    if (art.innerHTML !== html) art.innerHTML = html;
    var s = equippedCar(), desc = document.getElementById('v2HomeCarDesc');
    if (desc) {
      var parts = [];
      var model = s.police || 'patrol';
      var pItem = carItem('paint', s.paint);
      parts.push(model === 'patrol' ? (pItem ? pItem.label : '내 차') : (MODEL_LABEL[model] || pItem.label));
      if (model !== 'patrol') {
        if (s.crew !== 'none') { var c0 = carItem('crew', s.crew); if (c0) parts.push(c0.label); }
        var sc0 = carItem('scene', s.scene); if (sc0 && s.scene !== 'base') parts.push(sc0.label);
        desc.textContent = parts.join(' · ');
        return;
      }
      if (s.wheels !== 'none') { var w = carItem('wheels', s.wheels); if (w) parts.push(w.label); }
      if (s.light !== 'none') { var l = carItem('light', s.light); if (l) parts.push(l.label); }
      if (s.accessory !== 'none') { var a = carItem('accessory', s.accessory); if (a) parts.push(a.label); }
      if (s.crew !== 'none') { var crew = carItem('crew', s.crew); if (crew) parts.push(crew.label); }
      var scene = carItem('scene', s.scene); if (scene && s.scene !== 'base') parts.push(scene.label);
      desc.textContent = parts.join(' · ');
    }
  }

  function renderCar() {
    ensureCar();
    renderStage();
    renderParts(false);
  }

  /* ── 패널 만들기 ───────────────────────────────── */
  function stageMarkup() {
    var zone = function(kind, style, extra) {
      return '<div class="v2-zone" data-zone="' + kind + '"' + (extra || '') + ' style="' + style + '"></div>';
    };
    var wheelZone = function(cx, cy) {
      var w = PLACE.wheels.w;
      return zone('wheels', 'left:' + pct(cx - w / 2, STAGE_W) + ';width:' + pct(w, STAGE_W) + ';top:' + pct(cy, STAGE_H) + ';transform:translateY(-50%);aspect-ratio:1');
    };
    return ''
      + zone('paint', 'left:2%;right:2%;top:16%;bottom:6%')
      + wheelZone(PLACE.wheels.cx, PLACE.wheels.cy) + wheelZone(PLACE.wheels.front.cx, PLACE.wheels.front.cy || PLACE.wheels.cy)
      + zone('decal', 'left:' + pct(PLACE.decal.cx - 90, STAGE_W) + ';width:' + pct(180, STAGE_W) + ';top:' + pct(PLACE.decal.cy, STAGE_H) + ';height:26%;transform:translateY(-50%)')
      + zone('light', 'left:' + pct(PLACE.light.cx - 120, STAGE_W) + ';width:' + pct(240, STAGE_W) + ';bottom:' + pct(STAGE_H - PLACE.light.bottom + 10, STAGE_H) + ';height:14%')
      + '<div class="v2-zone" data-zone="accessory" id="v2ZoneAccessory"></div>'
      + sceneMarkup('base')
      + '<img class="v2-body" id="v2BodyLayer" src="' + ASSET + 'paint-blue.webp" alt="내가 만든 출동 차량" draggable="false">'
      + '<div class="v2-stage-hero"><img class="v2-stage-hero-img" id="v2HeroImg" alt="" draggable="false"></div>'
      + '<span class="v2-stage-badge" id="v2StageBadge"></span>'
      + '<div id="v2CrewRider"></div>'
      + '<div class="v2-lay v2-z-wheels" data-part="wheels" data-slot="rear"><img alt="" draggable="false"></div>'
      + '<div class="v2-lay v2-z-wheels" data-part="wheels" data-slot="front"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="바퀴 떼기">×</button></div>'
      + '<div class="v2-lay v2-z-decal" data-part="decal"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="스티커 떼기">×</button></div>'
      + '<div class="v2-lay v2-z-accessory" data-part="accessory"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="추가 장비 떼기">×</button></div>'
      + '<div class="v2-lay v2-z-light" data-part="light"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="경광등 떼기">×</button></div>';
  }

  function makePanel() {
    if (document.getElementById('panelExplore')) return;
    var main = document.getElementById('main'), nav = document.querySelector('.tabbar-inner');
    if (!main || !nav) return;
    var panel = document.createElement('section');
    panel.className = 'panel'; panel.id = 'panelExplore'; panel.hidden = true; panel.setAttribute('aria-label', '나만의 차량 차고');
    panel.innerHTML = `
      <div class="v2-garage">
        <div class="v2-garage-head">
          <div><h2 data-i18n="kid.garage.title">🚓 나만의 차고</h2><p data-i18n="kid.garage.sub">부품 그림을 차에 톡 붙이고, 밖으로 끌어서 떼 보세요</p></div>
          <div class="v2-garage-tools"><strong class="v2-coupon" id="v2CouponBalance">🎟️ 소원 쿠폰 0장</strong><button type="button" class="v2-snd" id="v2Sound" aria-label="소리 켜기/끄기">🔊</button></div>
        </div>
        <!-- 2026-12-06 · 차고를 두 화면으로: 꾸미기(순찰차 파츠) · 변신 자동차(진화 차량) -->
        <div class="v2-subtabs" id="v2SubTabs" role="tablist" aria-label="차고 화면">
          <button type="button" class="v2-subtab on" data-v2sub="deco" role="tab" aria-selected="true" data-i18n="kid.garage.decoTab">차고 꾸미기</button>
          <button type="button" class="v2-subtab" data-v2sub="morph" role="tab" aria-selected="false" data-i18n="kid.garage.morphTab">변신 자동차</button>
        </div>
        <div class="v2-morph" id="v2MorphPane" data-v2pane="morph" hidden>
          <div class="v2-morph-list" id="v2MorphList"></div>
          <p class="v2-hint" data-i18n="kid.garage.morphHint">변신 자동차를 고르면 차가 그 모습으로 바뀌어요. 색·바퀴·경광등은 '차고 꾸미기'에서 붙여요.</p>
        </div>
        <div class="v2-bench" data-v2pane="deco">
          <div class="v2-stage-col">
            <div class="v2-stage-wrap"><div class="v2-stage" id="v2Stage">${stageMarkup()}</div></div>
            <div class="v2-car-actions">
              <button class="v2-btn" id="v2CarAction" type="button">부품을 골라 차에 붙여 보세요</button>
              <button class="v2-btn secondary" id="v2CarReset" type="button" disabled>미리보기 취소</button>
            </div>
            <p class="v2-car-message" id="v2CarMessage" aria-live="polite">보유한 부품은 언제든 다시 붙였다 뗐다 할 수 있어요.</p>
          </div>
          <div class="v2-parts">
            <div class="v2-cats" id="v2Cats" role="tablist" aria-label="부품 종류"></div>
            <div class="v2-part-list" id="v2PartList" role="group" aria-label="부품 보관함"></div>
            <p class="v2-hint">부품을 손가락으로 끌어다 차에 놓으면 착! 하고 붙어요. 차에 붙은 부품을 바깥으로 끌거나 <b>×</b>를 누르면 떨어져요.</p>
          </div>
        </div>
      </div>`;
    main.appendChild(panel);
    /* 다국어(i18n) 뼈대 · 차고도 런처 UI라 고른 언어로 그린다(부품 이름은 그대로) */
    if (window.ByeolI18n) { try { ByeolI18n.applyI18n(panel); } catch (e) {} }
    var tab = document.createElement('button'); tab.className = 'tab'; tab.type = 'button'; tab.dataset.tab = 'explore'; tab.innerHTML = '<span aria-hidden="true">🚓</span><b data-i18n="kid.tab.garage">차고</b>';
    var board = nav.querySelector('[data-tab="board"]');
    nav.insertBefore(tab, board || null);
    if (window.ByeolI18n) { try { ByeolI18n.applyI18n(tab); } catch (e) {} }
    tab.addEventListener('click', function(){ switchExplore(); });
    /* 아이가 가장 자주 쓰는 순서로 정리: 홈 → 차고 → 별 지도 → 소원 쿠폰 → 학습 */
    var TAB_ORDER = ['home', 'explore', 'board', 'shop', 'learn', 'guardian'];
    Array.prototype.slice.call(nav.children).sort(function(a, b){
      var ia = TAB_ORDER.indexOf(a.getAttribute('data-tab')), ib = TAB_ORDER.indexOf(b.getAttribute('data-tab'));
      if (ia < 0) ia = 99;
      if (ib < 0) ib = 99;
      return ia - ib;
    }).forEach(function(el){ nav.appendChild(el); });
    /* 탭이 5~6개여도 한 줄에 고르게 */
    nav.style.gridTemplateColumns = 'repeat(' + Math.max(4, nav.children.length) + ',1fr)';
    bindGarage();
    render();
  }
  function clickTab(name) {
    var b = document.querySelector('.tab[data-tab="' + name + '"]');
    if (b) b.click();
  }
  function switchExplore() {
    document.querySelectorAll('main.wrap > .panel').forEach(function(p){p.hidden=p.id!=='panelExplore';if(p.id==='panelExplore')p.style.setProperty('display','block','important');else p.style.removeProperty('display');});
    document.querySelectorAll('.tabbar .tab').forEach(function(b){b.classList.toggle('on',b.dataset.tab==='explore');});
    document.body.setAttribute('data-tab','explore');window.scrollTo({top:0,behavior:'smooth'});render();
  }
  function render() {
    loadState();
    ensureCar();
    renderCar();
    renderLevelChip();
    if (garageSub === 'morph') renderMorph();
  }

  /* 차고 상단: 지금 레벨·칭호와 다음 칭호까지 남은 별
     2026-12-06 · 레벨은 차고 맨 위의 긴 레벨 줄(data-bk-level="garage")이 보여 주므로
     헤더의 작은 레벨 칩은 없앴다(중복). */
  function renderLevelChip() {
    var el = document.getElementById('v2LevelChip');
    if (!el) return;
    var info = null;
    try { if (window.ByeolBook && typeof window.ByeolBook.level === 'function') info = window.ByeolBook.level(); } catch (e) {}
    if (!info) { el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('is-max', !info.next);
    el.innerHTML = '<span class="v2-lv-top"><b>Lv.' + info.lv + '</b>' + esc(info.emoji) + ' ' + esc(info.title) + '</span>'
      + '<span class="v2-lv-bar" aria-hidden="true"><i style="width:' + info.pct + '%"></i></span>'
      + '<i>' + (info.next ? '다음 칭호까지 ⭐' + info.remain : '최고 레벨') + '</i>';
  }

  /* 캡슐뽑기·미션에서 새 파츠를 받을 때 (owned 에 넣기만 한다) */
  function grant(type, id) {
    ensureCar();
    var item = carItem(type, id);
    if (!item) return false;
    var key = type + ':' + id;
    if (extra.car.owned.indexOf(key) >= 0) return false;
    extra.car.owned.push(key);
    saveExtra();
    renderStage(); renderParts(true); renderHomeCar();
    return true;
  }
  function ownedItem(type, id) {
    var item = carItem(type, id);
    return !!item && isCarItemOwned(type, item);
  }
  function boot() {
    addStyles(); makeHomeCarCard(); makePanel(); bindGarage();
    if (!document.getElementById('panelExplore')) return;
    window.addEventListener('storage', function(e){ if (e.key === STATE_KEY || e.key === V2_KEY) render(); });
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) render(); });
    document.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('.tab') : null;
      if (b && b.getAttribute('data-tab') === 'home') window.setTimeout(renderHomeCar, 40);
    });
    /* 화면이 가려져 있을 때는 다시 그리지 않는다(배터리). 다시 보이면 visibilitychange 가 한 번 그려 준다 */
    window.setInterval(function(){ if (!document.hidden && document.getElementById('panelExplore') && !drag) render(); }, 3000);
  }
  /* ── 가족 동기화 다리 (index.html 의 syncSnapshot / applySyncBook 이 부른다) ──
     장착한 파츠와 가진 파츠만 맞춘다. '미리 입혀 보기'(preview)는 기기별이라 뺀다.
     한 번도 차를 바꾼 적 없는 기기는 내보내지 않는다(기본 차가 다른 기기의 차를 덮지 않게). */
  var GARAGE_TYPES = ['police', 'paint', 'wheels', 'decal', 'light', 'accessory', 'crew', 'scene'];
  function garageSnapshot() {
    var t = Number(extra.carT) || 0;
    if (!t) return null;
    ensureCar();
    var c = extra.car, out = { t: t };
    GARAGE_TYPES.forEach(function (k) { out[k] = c[k]; });
    out.owned = c.owned.slice().sort();
    return out;
  }
  function applyGarage(g) {
    if (!g || typeof g !== 'object') return;
    var t = Number(g.t) || 0;
    if (!t) return;
    ensureCar();
    var c = extra.car;
    carQuiet++;
    try {
      if (Array.isArray(g.owned)) {
        g.owned.forEach(function (k) {
          if (typeof k === 'string' && k.length <= 40 && /^(police|paint|wheels|decal|light|accessory|crew|scene):[A-Za-z0-9_-]+$/.test(k) && c.owned.indexOf(k) < 0) c.owned.push(k);
        });
      }
      if (t >= (Number(extra.carT) || 0)) {
        GARAGE_TYPES.forEach(function (k) { if (typeof g[k] === 'string' && carItem(k, g[k])) c[k] = g[k]; });
        extra.carT = t;
      }
      ensureCar();
      saveExtra();
    } finally { carQuiet--; }
    if (document.getElementById('panelExplore') && !drag) render();
    renderHomeCar();
  }
  window.ByeolGarage = {
    snapshot: garageSnapshot, apply: applyGarage,
    grant: grant, owned: ownedItem, catalog: catalog, thumb: thumb,
    unlockLevel: itemLevel, isLevelLocked: function (type, id) { return isLevelLocked(type, carItem(type, id)); },
    level: levelNow, refresh: function () { render(); renderHomeCar(); }
  };

  function wait() {
    if (document.getElementById('main') && document.querySelector('.tabbar-inner')) boot();
    else setTimeout(wait, 80);
  }
  wait();
})();
