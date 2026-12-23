/* 별별 탐험대 2.0 · 아이용 탐험 본부
   기존 학습 기록(byeol-tamheomdae-v3)을 읽기만 하며, 별/쿠폰/학습 데이터를 변경하지 않습니다.
   그림책과 미션 보조 기록은 별도 키에 저장합니다.
   2026-11-29: 차고를 텍스트 버튼에서 '이미지 파츠를 붙이고 떼고 교체하는 조립 차고'로 개편.
   2026-12-06: 차체(프레임)와 색상(도색)을 나누고, 스티커를 빼고, 지붕·뒤쪽 입체 장비와
               큰 바퀴를 더했다. 장갑차도 바퀴·장비·색을 붙일 수 있고, 변신 자동차는
               레벨(Lv.2~Lv.4)을 넘으면 열린다. */
(function () {
  'use strict';
  var STATE_KEY = 'byeol-tamheomdae-v3';
  var V2_KEY = 'byeol-v2-child';
  var ASSET = 'assets/garage/';

  /* ── 무대 좌표 ─────────────────────────────────────────
     무대는 CSS 비율 1377×790, 차체 그림은 1200×631(모든 차체가 같은 크기)이다.
     그림 안의 점(px)을 무대 %로 바꿔 파츠를 붙인다. object-fit:contain 과 같은 계산. */
  var STAGE_W = 1377, STAGE_H = 790;
  var IMG_W = 1200, IMG_H = 631;
  var BK = Math.min(STAGE_W / IMG_W, STAGE_H / IMG_H);
  var BOX = (STAGE_W - IMG_W * BK) / 2;
  var BOY = (STAGE_H - IMG_H * BK) / 2;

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
    return JSON.stringify([c.police, c.frame, c.paint, c.wheelPaint, c.customColor, c.wheels, c.accRoof, c.accRear, c.light, c.crew, c.scene,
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
  /* 조사 자리표시자(을(를)·이(가)·은(는)·(으)로)를 앞 글자 받침에 맞게 바꾼다.
     예: '소방차을(를) 붙였어요' → '소방차를 붙였어요', '물대포을(를)' → '물대포를'.
     한글이 아닌 글자로 끝나면 받침 없는 쪽(를/가/는/로)을 쓴다. */
  function fixJosa(s) {
    return String(s == null ? '' : s).replace(/(.)(을\(를\)|이\(가\)|은\(는\)|\(으\)로)/g, function (m, ch, j) {
      var code = ch.charCodeAt(0);
      var batchim = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 !== 0;
      var rieul = code >= 0xAC00 && code <= 0xD7A3 && (code - 0xAC00) % 28 === 8;
      var pick = j === '을(를)' ? (batchim ? '을' : '를')
        : j === '이(가)' ? (batchim ? '이' : '가')
        : j === '은(는)' ? (batchim ? '은' : '는')
        : (batchim && !rieul ? '으로' : '로');
      return ch + pick;
    });
  }
  /* 화면 문구는 i18n 사전을 먼저 본다. 사전에 없으면 넘겨준 한국어(fb). */
  function T(key, fb, vars) {
    try {
      if (window.ByeolI18n && typeof window.ByeolI18n.t === 'function') {
        var s = window.ByeolI18n.t(key, vars);
        if (s && s !== key) return fixJosa(s);
      }
    } catch (e) {}
    var out = fb == null ? key : fb;
    if (vars) {
      out = String(out).replace(/\{(\w+)\}/g, function (m, k) {
        return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
      });
    }
    return fixJosa(out);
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
     차체(프레임)별 붙이는 자리
     · wheels.rear/front : 바퀴 가운데(cx, cy)와 바퀴 반지름(r)
     · roof              : 지붕 장비를 얹는 자리(밑동 가운데 x, 밑동 y)
     · rear              : 뒤쪽 장비를 다는 자리
     · light             : 경광등 밑동 자리
     · cabin             : 대원이 앉는 운전석 창문 상자(무대 %)
     ───────────────────────────────────────────────────── */
  var FRAMES = {
    /* 2026-12-08 · 차체를 3D 게임 토이 스타일로 다시 뽑았다. 좌표는 차체 그림(1000×574) 안의 픽셀,
       cabin 만 무대 %(옛 1377×790 기준)다. 그림·바퀴·경광등·지붕 장비·대원 자리가 모두 이 좌표로 맞는다.
       2026-12-08(2) · 경광등을 지붕 가장 평평한 구간의 한가운데로 옮기고 수평으로 앉혔다(rot 없음).
       소방차·픽업은 운전석 캡 지붕, 나머지는 루프 한가운데. 지붕 장비(roof)는 경광등과 겹치지 않게
       뒤쪽 지붕·탱크 위·짐칸으로 물렸다(지붕이 짧은 순찰차·고속도로·스포츠카·우주차는 뒤로 겹침).
       2026-12-10 · 바퀴를 그림마다 다시 쟀다. 차체 그림의 휠 아치(투명하게 뚫린 구멍) 경계를
       픽셀로 훑어 원을 맞추고, 아치 꼭대기(apex)에 타이어 윗선이 1.5px 아래로 들어오게 앉혔다.
       r 은 '타이어 바깥 반지름'(그림 픽셀)이다. 아치가 둥근 차는 맞춘 원의 반지름을, 아치가
       넓고 각진 차(SUV·픽업)는 아치 벌어진 폭의 93%를 쓴다. top 은 차가 그림 안에서 가장 높은 y.
       cy+r = 그 차의 바퀴 밑동(바닥에 닿는 높이). */
    /* 2026-12-20 · 전 차체 바퀴 자리를 '도색 휀더 아치 개구부 경계'(아치 안쪽 어두운 웰 그림자 띠 제외)로
       다시 쟀다(body-<차체>-white.webp 2000×1148 → 1000×574). SUV와 같은 기준: 타이어 윗선 = 아치 꼭대기
       1.5px 아래(cy−r = apex+1.5), 원은 휀더 안쪽 경계에 최대한 붙는 크기(r). fire만 예외 — 회색 크롬
       휀더 트림은 도색이 아니라 부품이라 트림 안쪽 구멍(투명 구멍) 경계를 잰다(트림이 가려지지 않게).
       suv(216.0/780.0, 472.5, 97.0)와 armor.front·fire.rear은 이미 맞아(±2px) 그대로 둠. */
    patrol: {
      label: '순찰차', icon: '🚓', scale: 0.875, top: 120,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 220.0, cy: 465.0, r: 90.5 }, front: { cx: 780.5, cy: 464.5, r: 90.0 } },
      cabin: { left: 47.19, top: 26.82, width: 14.9, height: 16.02, zoom: 79.7, shift: 0 },
      roof: { cx: 375, by: 124, x0: 302, x1: 540 },
      rear: { cx: 144, by: 278.8 },
      light: { cx: 421, by: 124 }
    },
    swat: {
      label: '특공 밴', icon: '🛡️', scale: 0.868, top: 96,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 195.3, cy: 494.8, r: 106.3 }, front: { cx: 787.0, cy: 484.3, r: 99.8 } },
      /* 2026-12-09 · 운전석 창문(그림 621~754 × 177~264) 안에 대원이 또렷하게 앉도록.
         창틀 안쪽 유리 반짝임이 불투명해 얼굴 아래를 가리던 것을 그림에서 지우고,
         창문 안쪽(88px)에 맞춰 대원 자리를 잡았다. */
      cabin: { left: 61.69, top: 30.84, width: 11.13, height: 15.33, zoom: 78, shift: 0 },
      roof: { cx: 249, by: 99, x0: 80, x1: 720 },
      rear: { cx: 146.6, by: 262.5 },
      light: { cx: 403, by: 100 }
    },
    highway: {
      label: '고속도로 순찰차', icon: '🛣️', scale: 0.874, top: 177,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 219.3, cy: 403.0, r: 85.0 }, front: { cx: 790.5, cy: 407.8, r: 85.3 } },
      cabin: { left: 37.62, top: 35.87, width: 14.9, height: 11.72, zoom: 58.3, shift: 0 },
      roof: { cx: 455, by: 184, x0: 385, x1: 510 },
      rear: { cx: 144.2, by: 293.8 },
      light: { cx: 446, by: 181 }
    },
    sports: {
      label: '스포츠카', icon: '🏎️', scale: 0.874, top: 152,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 193.3, cy: 449.8, r: 102.8 }, front: { cx: 781.3, cy: 441.8, r: 93.3 } },
      cabin: { left: 36.55, top: 35.36, width: 14.9, height: 14.37, zoom: 71.5, shift: 8 },
      roof: { cx: 435, by: 158, x0: 363, x1: 497 },
      rear: { cx: 144.2, by: 294.5 },
      light: { cx: 430, by: 156 }
    },
    suv: {
      label: '오프로드 SUV', icon: '🚙', scale: 0.868, top: 99,
      img: { w: 1000, h: 574 },
      /* 2026-12-19(2) · 바퀴 싱크 다시 수정 — SUV 차체는 휠 아치 안쪽에 두꺼운 '어두운 웰 그림자'(불투명)가
         있어서, 투명 구멍(알파 0) 경계만 재면 아치보다 24px쯤 안쪽·오른쪽으로 치우친 값을 얻는다.
         이번엔 '노란 휀더 안쪽 경계'(아치 개구부)를 픽셀로 쟀다(body-suv-*.webp 2000×1148 → 1000×574 좌표):
         · 아치 꼭대기 y=374(좌우 동일), 개구부 폭은 아래로 넓어져 y≈479에서 rear 109~326.5(중심 217.5),
           front 671.5~883.5(중심 777.5). y=440 중간 중심은 rear 216.0 / front 780.0, 폭 190 / 185.
         · 타이어 윗선이 아치 꼭대기 1.5px 아래로 들어오게 cy=472.5, r=97.0(cy-r=375.5, cy+r=569.5).
           y=440 좌우 여백 rear 3.6/3.6px, front 1.1/1.1px으로 좌우 대칭에 가깝게 앉는다. */
      wheels: { rear: { cx: 216.0, cy: 472.5, r: 97.0 }, front: { cx: 780.0, cy: 472.5, r: 97.0 } },
      cabin: { left: 49.35, top: 26.54, width: 12.58, height: 17.29, zoom: 101.9, shift: 0 },
      roof: { cx: 210, by: 100, x0: 110, x1: 620 },
      rear: { cx: 146.6, by: 270.9 },
      light: { cx: 364, by: 103 }
    },
    armor: {
      label: '경찰 장갑차', icon: '🚐', scale: 0.874, top: 105,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 240.8, cy: 465.3, r: 105.8 }, front: { cx: 719.9, cy: 463.4, r: 104.4 } },
      cabin: { left: 64.94, top: 29.05, width: 14.11, height: 16.93, zoom: 88.9, shift: 4 },
      roof: { cx: 143, by: 108, x0: 85, x1: 510 },
      rear: { cx: 144.4, by: 273.3 },
      light: { cx: 298, by: 111 }
    },
    fire: {
      label: '소방차', icon: '🚒', scale: 0.835, top: 101,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 243.0, cy: 478.5, r: 80.5 }, front: { cx: 733.5, cy: 477.8, r: 92.3 } },
      cabin: { left: 75.1, top: 30.98, width: 10.28, height: 17.52, zoom: 126.3, shift: 0 },
      roof: { cx: 350, by: 103, x0: 65, x1: 575 },
      rear: { cx: 160.3, by: 274.7 },
      light: { cx: 735, by: 123 }
    },
    ambulance: {
      label: '구급차', icon: '🚑', scale: 0.714, top: 100,
      img: { w: 1000, h: 574 },
      /* 2026-12-20 · 아치 개구부 꼭대기 y=401, 안쪽 휀더 경계 원에 맞춤: rear cx 277.0 r 73.3(상단 402.5),
         front cx 733.8 r 76.8. 예전 r 86 은 웰 그림자 띠까지 포함한 투명 구멍 폭에서 나온 값이라 컸다. */
      wheels: { rear: { cx: 277.0, cy: 475.8, r: 73.3 }, front: { cx: 733.8, cy: 479.3, r: 76.8 } },
      cabin: { left: 56.21, top: 31.67, width: 12.17, height: 17.39, zoom: 105.9, shift: 0 },
      roof: { cx: 253, by: 102, x0: 180, x1: 630 },
      rear: { cx: 209.1, by: 272.7 },
      light: { cx: 406, by: 104 }
    },
    bus: {
      label: '순찰 버스', icon: '🚌', scale: 0.874, top: 129,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 223.0, cy: 467.3, r: 75.8 }, front: { cx: 783.8, cy: 468.8, r: 77.3 } },
      cabin: { left: 68.3, top: 33.96, width: 11.27, height: 15.86, zoom: 104.3, shift: 0 },
      roof: { cx: 326, by: 132, x0: 60, x1: 895 },
      rear: { cx: 144.2, by: 286.1 },
      light: { cx: 480, by: 133 }
    },
    truck: {
      label: '픽업 트럭', icon: '🛻', scale: 0.874, top: 135,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 208.5, cy: 489.5, r: 102.5 }, front: { cx: 783.8, cy: 494.0, r: 106.0 } },
      cabin: { left: 44.62, top: 32.03, width: 14.85, height: 17.25, zoom: 86.1, shift: 0 },
      roof: { cx: 205, by: 270, x0: 45, x1: 355 },
      rear: { cx: 144.2, by: 306.2 },
      light: { cx: 496, by: 139 }
    },
    space: {
      label: '우주 탐사차', icon: '🛸', scale: 0.874, top: 114,
      img: { w: 1000, h: 574 },
      wheels: { rear: { cx: 223.0, cy: 483.0, r: 109.5 }, front: { cx: 766.7, cy: 501.3, r: 106.8 } },
      cabin: { left: 60.8, top: 35.4, width: 19.6, height: 21.4, zoom: 56, shift: 8 },
      roof: { cx: 414, by: 116, x0: 342, x1: 497 },
      rear: { cx: 144.4, by: 297.7 },
      light: { cx: 419, by: 117 }
    }
  };
  /* 그림 안의 점 → 무대 % (차체 그림마다 크기가 다를 수 있어 frame 을 받는다)
     2026-12-07 · 풀스크린 게임 차고에서는 무대가 화면마다 달라지므로,
     그때그때 잰 무대 크기로 같은 계산(object-fit:contain)을 한다. */
  function imgOf(f) { return (FRAMES[f] && FRAMES[f].img) || { w: IMG_W, h: IMG_H }; }
  function stageSize() {
    var st = document.getElementById('v2Stage');
    var w = st ? st.clientWidth : 0, h = st ? st.clientHeight : 0;
    if (!w || !h) return { w: STAGE_W, h: STAGE_H };
    return { w: w, h: h };
  }
  /* ── 2026-12-10 · 차를 배경 바닥(바닥선)에 딱 앉힌다 ─────────────────────
     배경 그림 9장 모두 '무대 높이의 88%' 선이 차가 서는 바닥이고, 장면 그림 스스로도
     높이의 88%가 바닥이다. 그래서 장면 그림은 object-position:center 88% 로 그 88% 선을
     무대 88% 선에 맞추고, 차는 **바퀴 밑동(그림 좌표의 cy+r)이 무대 높이 88%에 닿게** 앉힌다.
     차체 그림마다 바퀴 밑동 높이가 조금씩 달라서(그림이 서로 다른 크기·위치로 그려져 있다)
     그 차의 값을 그대로 써야, 어느 차를 골라도 바퀴가 같은 바닥선에 선다.
     세로·가로 어느 화면 비율에서도 같은 식(object-fit:contain)으로 계산한다. */
  var V2_GROUND_Y = 0.88;
  function wheelBottomPx() {
    var F = FRAMES[frameOf()] || FRAMES.patrol;
    var w = F.wheels || {};
    /* 바퀴 그림은 타이어 반지름에 WHEEL_GROW를 곱해 그린다(placeStyle).
       접지 계산이 r만 쓰면 몬스터 바퀴(1.14)의 타이어 밑동이 바닥선보다
       약 0.14r 아래로 내려간다. 지금 바퀴(미리보기 포함)의 배율을 반영한다. */
    var wt = extra.car && extra.car.wheels;
    var pv = extra.car && extra.car.preview;
    if (pv && pv.type === 'wheels' && WHEEL_GROW[pv.value]) wt = pv.value;
    var grow = (wt && WHEEL_GROW[wt]) || 1;
    var front = w.front ? w.front.cy + w.front.r * grow : 0;
    var rear = w.rear ? w.rear.cy + w.rear.r * grow : 0;
    return Math.max(front, rear) || 541;
  }
  function carTopPx() {
    var F = FRAMES[frameOf()] || FRAMES.patrol;
    return typeof F.top === 'number' ? F.top : 100;
  }
  /* 차 위끝 — 지붕에 얹힌 경광등이 지붕보다 위로 솟으므로 그것까지 포함한 y */
  var LIGHT_ART_H = 264 / 920;   /* 경광등 그림(920×264) 세로/가로 */
  /* 지붕 장비 그림 세로/가로 — 물대포(1808×1236)·프로펠러(1808×926)·짐칸(1040×434).
     경광등보다 훨씬 키가 커서, 머리 공간 계산에 넣지 않으면 무대 위로 잘려
     프로펠러 날개가 안 보이거나 물대포가 차체에 묻혀 보였다. */
  var GEAR_ART_H = { cannon: 1236 / 1808, rotor: 926 / 1808, cargo: 434 / 1040 };
  function carHeadPx() {
    var t = carTopPx();
    var F = FRAMES[frameOf()] || FRAMES.patrol;
    var lt = extra.car && extra.car.light;
    if (lt && lt !== 'none' && F.light) {
      var wl = Math.round((LIGHT_W[lt] || 166) * (F.scale || 1));
      t = Math.min(t, F.light.by - wl * LIGHT_ART_H);
    }
    var gt = extra.car && extra.car.accRoof;
    var pv = extra.car && extra.car.preview;
    if (pv && pv.type === 'accRoof') gt = pv.value;
    if (gt && gt !== 'none' && F.roof && GEAR.accRoof[gt]) {
      var wg = Math.round(GEAR.accRoof[gt].w * (F.scale || 1));
      t = Math.min(t, F.roof.by - wg * (GEAR_ART_H[gt] || 0.5));
    }
    return t;
  }
  /* 홈 미니카(.v2-mini)는 무대 크기가 따로라 늘 1377×790 기준 상자로 계산한다 */
  var geomBoxOverride = null;
  function geomBox() { return geomBoxOverride || stageSize(); }
  function boxOfIm(im) {
    var m = geomBox();
    var k = Math.min(m.w / im.w, m.h / im.h);
    var g = wheelBottomPx();
    /* 바닥선(88%)보다 위에 차가 다 들어가야 한다. 세로 무대처럼 무대가 차 그림보다
       길쭉하면(높이 기준으로 꽉 차면) 지붕 위 경광등까지 올릴 자리가 없어 잘린다.
       그때만 차를 조금 줄인다(가로·세로 같이 줄어 비율은 그대로). */
    var head = carHeadPx();
    var room = V2_GROUND_Y * m.h - 10;
    if (g > head && room > 0) k = Math.min(k, room / (g - head));
    var ox = (m.w - im.w * k) / 2;
    var oy = V2_GROUND_Y * m.h - g * k;
    var lo = 2 - carHeadPx() * k;                /* 차 위끝(경광등까지)이 잘리지 않게 */
    var hi = Math.max(lo, m.h - g * k - 1);      /* 바퀴가 무대 아래로 빠지지 않게 */
    return { k: k, ox: ox, oy: Math.max(lo, Math.min(hi, oy)), w: m.w, h: m.h };
  }
  /* 차체 그림 상자(left/top/width/height)를 무대 %로 — object-fit:contain 대신 같은 값을 직접 준다 */
  function bodyGeometry(f) {
    var im = imgOf(f), b = boxOfIm(im);
    return 'left:' + pct(b.ox, b.w) + ';top:' + pct(b.oy, b.h)
      + ';width:' + pct(im.w * b.k, b.w) + ';height:' + pct(im.h * b.k, b.h) + ';object-fit:fill;';
  }
  function pctXIm(im, px) { var b = boxOfIm(im); return ((b.ox + px * b.k) / b.w * 100).toFixed(3) + '%'; }
  function pctYIm(im, py) { var b = boxOfIm(im); return ((b.oy + py * b.k) / b.h * 100).toFixed(3) + '%'; }
  function pctWIm(im, w) { var b = boxOfIm(im); return (w * b.k / b.w * 100).toFixed(3) + '%'; }
  function pctHIm(im, h) { var b = boxOfIm(im); return (h * b.k / b.h * 100).toFixed(3) + '%'; }
  function pctX(f, px) { return pctXIm(imgOf(f), px); }
  function pctY(f, py) { return pctYIm(imgOf(f), py); }
  function pctW(f, w) { return pctWIm(imgOf(f), w); }
  function pctH(f, h) { return pctHIm(imgOf(f), h); }
  function bottomOf(f, by) { var b = boxOfIm(imgOf(f)); return ((b.h - (b.oy + by * b.k)) / b.h * 100).toFixed(3) + '%'; }
  function pct(v, total) { return (v / total * 100).toFixed(2) + '%'; }

  /* ── 파츠 크기 표 (차체 그림 1200px 기준 너비) ─────────────── */
  var GEAR = {
    accRoof: {
      cargo:  { w: 171, rot: -3 },
      cannon: { w: 190, rot: 0 },
      rotor:  { w: 280, rot: 0 }
    },
    accRear: {
      spoiler: { w: 144, rot: -16 },
      antenna: { w: 26, rot: 0 },
      rocket:  { w: 215, rot: -4, flip: true }
    }
  };
  var LIGHT_W = { redblue: 166, gold: 170, rainbow: 168, flash: 172, star: 176, laser: 174 };
  /* 큰 바퀴는 아치보다 조금 더 키운다(몬스터 트럭 느낌). 나머지는 아치에 맞춘 크기 그대로. */
  var WHEEL_GROW = { standard: 1, sport: 1, offroad: 1.02, swat: 1.02, thunder: 1, turbo: 1, monster: 1.14, neon: 1, gold: 1 };
  /* 바퀴 그림에서 타이어가 차지하는 가로 비율(가장자리 투명 여백을 뺀 값).
     2026-12-10 · 이 보정을 빼먹어 타이어가 아치보다 3~4% 작게 보였다. */
  var WHEEL_TIRE_W = { standard: 0.964, sport: 0.964, offroad: 0.964, swat: 0.970, thunder: 0.991, turbo: 0.988, monster: 0.991, neon: 0.991, gold: 0.991 };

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
      .v2-stage{position:relative;width:100%;aspect-ratio:1377 / 724;touch-action:manipulation;transition:background .25s;--v2-gy:88}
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
      /* 2026-12-10 · 바퀴 밑동이 닿는 바닥선(--v2-gy, 무대 높이 88%) 바로 아래에 그림자를 깐다.
         예전엔 무대 맨 아래(bottom:0)에 깔려 차와 그림자가 떨어져 '차가 떠 있는' 것처럼 보였다. */
      .v2-stage::before{content:"";position:absolute;left:9%;right:9%;top:calc(var(--v2-gy, 88) * 1% - 3.2%);bottom:auto;height:6.4%;border-radius:50%;background:radial-gradient(ellipse at center,#3d337033,#3d337000 70%);z-index:1}
      .v2-stage::after{content:"";position:absolute;left:4%;right:4%;bottom:14%;height:3px;border-radius:99px;background:linear-gradient(90deg,#0000,#c9d3ea,#0000)}
      .v2-body{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;z-index:3;pointer-events:none;user-select:none;-webkit-user-drag:none}
      /* 색상 '없음'(투명 차체)은 윤곽 그림자를 줘서 깨진 그림이 아니라 유리 차로 읽히게 한다 */
      .v2-stage[data-paint="none"] .v2-body{filter:contrast(1.15) saturate(1.1) drop-shadow(0 2px 3px #2b3a5e66) drop-shadow(0 0 1px #2b3a5e88)}
      .v2-lay{position:absolute;user-select:none;-webkit-user-drag:none;transition:filter .15s}
      .v2-lay img{display:block;width:100%;height:auto;pointer-events:none;-webkit-user-drag:none;user-select:none}
      /* 2026-12-10 · 바퀴를 차체(z-index:3) 앞으로 올린다. 뒤에 있으면 아치 위쪽이 차체에 가려
         타이어 윗부분이 잘려 보였다. 바퀴는 차체를 덮고, 차체는 아치 안쪽이 보인다. */
      .v2-z-wheels{z-index:4}.v2-z-accessory{z-index:5}.v2-z-light{z-index:6}
      /* 2026-12-10 · 지붕 장비·경광등도 무대에서 끌 수 있는데 touch-action이
         바퀴 레이어에만 있어, 터치로 끌 때 페이지 스크롤이 시작돼 드래그가
         pointercancel로 끝났다. 바퀴와 같은 규칙을 준다. */
      .v2-stage .v2-lay[data-slot],.v2-stage .v2-lay[data-part="accRoof"],.v2-stage .v2-lay[data-part="light"]{cursor:grab;touch-action:none}
      .v2-stage .v2-lay[data-slot]:active,.v2-stage .v2-lay[data-part="accRoof"]:active,.v2-stage .v2-lay[data-part="light"]:active{cursor:grabbing}
      .v2-lay.is-pop img{animation:v2Pop .42s cubic-bezier(.34,1.56,.64,1)}
      @keyframes v2Pop{0%{transform:scale(.55) rotate(-6deg)}62%{transform:scale(1.12) rotate(2deg)}100%{transform:scale(1) rotate(0)}}
      .v2-lay.is-ghost-src{opacity:.22}
      .v2-detach{position:absolute;top:-7px;right:-7px;width:26px;height:26px;border-radius:999px;border:2px solid #fff;background:#ff6b81;color:#fff;font-size:14px;font-weight:900;line-height:1;padding:0;box-shadow:0 3px 8px #b3244840;cursor:pointer;z-index:9;display:none;place-items:center;align-items:center;justify-content:center}
      .v2-stage[data-cat="wheels"] .v2-lay[data-part="wheels"] .v2-detach,
      .v2-stage[data-cat="light"] .v2-lay[data-part="light"] .v2-detach,
      .v2-stage[data-cat="accessory"] .v2-lay[data-part="accessory"] .v2-detach{display:grid}
      .v2-stage .v2-lay[data-slot="rear"] .v2-detach{display:none!important}
      .v2-detach:active{transform:scale(.92)}

      /* 드롭 존 하이라이트 */
      .v2-zone{position:absolute;z-index:8;pointer-events:none;opacity:0;transition:opacity .16s;border:3px dashed #7d6cf0;background:#8c7af522;border-radius:16px}
      .v2-zone.on{opacity:1;animation:v2Zone .9s ease-in-out infinite}
      .v2-zone.is-empty{opacity:0}
      .v2-stage[data-cat="wheels"] .v2-zone[data-zone="wheels"].is-empty,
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
      .v2-stage::before{height:7%;top:calc(var(--v2-gy, 88) * 1% - 3.5%);bottom:auto;background:radial-gradient(ellipse at center,#263d6429,#263d6400 72%)}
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
      /* 2026-12-10 · 장면 그림의 88% 선(바닥)을 무대 88% 선에 맞춘다 — 차 바퀴가 서는 자리와 같다 */
      .v2-scene-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 88%;z-index:0;pointer-events:none;user-select:none;-webkit-user-drag:none;display:block}
      .v2-scene-art{display:none!important}
      .v2-stage::after{display:none}
      /* 바퀴 밑동이 닿는 바닥선(무대 높이 88%)에 접지 그림자를 놓아 어떤 배경에서도 뜨지 않게 한다.
         2026-12-10 · bottom:8.4% 고정값을 --v2-gy 로 바꿔 바퀴 밑동과 정확히 같은 선을 쓰게 했다. */
      .v2-stage::before{left:5%;right:5%;top:calc(var(--v2-gy, 88) * 1% - 3.5%);bottom:auto;height:7%;
        background:radial-gradient(ellipse at center,#101c3040 0%,#101c3020 45%,#101c3000 72%)}
      /* 탑승 대원: 운전석 창문 상자에 맞춰 잘라 앉힌다 */
      /* 2026-12-08 · 창문을 투명 유리로 뚫었으므로 대원은 차체(z-index:3) 뒤에 앉는다.
         창틀이 앞에서 덮어 주니 곡선 창문에서도 네모로 잘리지 않는다. */
      .v2-cabin{position:absolute;z-index:2;overflow:visible;pointer-events:none}
      .v2-cabin img{position:absolute;left:50%;top:0;transform:translateX(-50%);height:auto;max-width:none;display:block;filter:drop-shadow(0 2px 2px #17233a55)}
      /* 변신 차량(특수·로봇)은 차체가 그림 한 장이라 대원을 위에 두고 창 모양으로만 오려 둔다 */
      .v2-stage[data-police="special"] .v2-cabin{z-index:4;overflow:hidden;border-radius:40% 44% 10% 8% / 46% 52% 8% 8%}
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
    ` + `
      /* ── 2026-12-06 조립식 파츠(차체·도색·입체 장비) 개편 ───────────── */
      .v2-garage-head>div:first-child{min-width:0}
      .v2-book-btn{white-space:nowrap}
      .v2-z-accRear{z-index:4}
      .v2-z-accRoof{z-index:5}
      /* 그림에 바퀴가 그려진 차체(장갑차)는 붙인 바퀴가 그 위로 덮이게 한다 */
      .v2-stage[data-baked="1"] .v2-z-wheels{z-index:4}
      .v2-stage[data-cat="accRoof"] .v2-lay[data-part="accRoof"] .v2-detach,
      .v2-stage[data-cat="accRear"] .v2-lay[data-part="accRear"] .v2-detach,
      .v2-stage[data-cat="accessory"] .v2-lay[data-part="accRoof"] .v2-detach,
      .v2-stage[data-cat="accessory"] .v2-lay[data-part="accRear"] .v2-detach{display:grid}
      /* 변신 차량은 4단계까지 — 순찰차가 아닐 때는 큰 그림 한 장으로 보여 준다 */
      .v2-stage:not([data-police="patrol"]) .v2-stage-hero{display:block}
      .v2-stage:not([data-police="patrol"]) .v2-body,
      .v2-stage:not([data-police="patrol"]) .v2-lay,
      .v2-stage:not([data-police="patrol"]) .v2-zone,
      .v2-stage:not([data-police="patrol"]) .v2-cabin{display:none!important}
      .v2-stage:not([data-police="patrol"]) .v2-stage-badge{display:block}
      .v2-stage[data-police="ladder"] .v2-stage-badge{background:linear-gradient(135deg,#1f6fd0,#4fb3ef)}
      .v2-stage[data-police="ladder"] .v2-companion,
      .v2-stage[data-frame="armor"] .v2-companion{display:block}
      /* 색상 카드: 물감 동그라미 */
      .v2-swatch{display:grid;place-items:center;width:100%;height:100%}
      .v2-swatch i{display:block;width:52px;height:52px;border-radius:50%;border:3px solid #fff;box-shadow:0 3px 8px #2b235022,inset 0 -7px 10px #0000001f,inset 0 5px 9px #ffffffaa}
      /* 장비 카드: 지붕/뒤 표시 */
      .v2-part-card .v2-slot{position:absolute;left:6px;top:6px;font-style:normal;font-size:9.5px;font-weight:800;color:#5b4bd6;background:#efeaff;border-radius:99px;padding:2px 6px;line-height:1.2}
      .v2-morph-card .v2-morph-lv{font-size:10.5px;font-weight:800;color:#8a83a8;margin-top:-2px}
      .v2-morph-card.locked .v2-morph-state{background:#fff3e0;color:#a9701c}
      .v2-morph-card .v2-morph-art{height:132px}
      @media(max-width:520px){.v2-morph-card .v2-morph-art{height:104px}}
    ` + `
      /* ══════════════════════════════════════════════════════════════
         2026-12-07 · 게임 차고지
         · 차고 탭 허브: 완성된 차 + 큰 [🎨 차고 꾸미기] 버튼
         · 풀스크린 차고: 상단 스텝 알약 → 큰 쇼룸 → 하단 파츠 독(‹ 이전 · 다음 →)
         ══════════════════════════════════════════════════════════════ */
      .v2-bench{display:block;margin-top:10px}
      .v2-hub{display:flex;flex-direction:column;gap:12px}
      .v2-hub .v2-stage-wrap{border-radius:26px}
      .v2-hub .v2-detach{display:none!important}
      .v2-hub .v2-stage .v2-lay[data-slot],.v2-hub .v2-stage .v2-lay[data-part="accRoof"],.v2-hub .v2-stage .v2-lay[data-part="light"]{cursor:default}
      .v2-open-garage{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:clamp(52px,7vh,64px);border:0;border-radius:20px;
        background:linear-gradient(135deg,#6c4df6,#8b6bff 58%,#a78bfa);color:#fff;font-family:var(--display);font-weight:400;
        font-size:clamp(16px,2.1vw,20px);letter-spacing:-.3px;box-shadow:0 10px 24px #6a4bf540,inset 0 1px 0 #ffffff59;cursor:pointer}
      .v2-open-garage:active{transform:translateY(1px) scale(.995)}
      .v2-open-garage span{font-size:1.2em;line-height:1}
      .v2-hub .v2-car-message{margin:0;text-align:center}
      /* 넓은 화면: 차고 탭에서는 차·큰 버튼이 한 화면에 들어오게 쇼룸 높이를 잡아 준다 */
      @media(min-width:900px){.v2-hub .v2-stage{aspect-ratio:auto;height:clamp(240px,32vh,430px)}}
      .v2-parts[hidden]{display:none!important}
      /* 미리보기(아직 안 가진 파츠)일 때만 보이는 장착 줄 */
      .v2-car-actions[hidden]{display:none!important}

      /* 바깥을 덮는 풀스크린 차고 */
      body.v2-fs-lock{overflow:hidden!important}
      .v2-fs{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;overflow:hidden;
        background:linear-gradient(180deg,#eef3ff 0%,#e6edfc 52%,#dee6f8 100%);touch-action:manipulation}
      .v2-fs[hidden]{display:none!important}
      .v2-fs-top{position:relative;z-index:3;flex:0 0 auto;display:flex;align-items:center;gap:clamp(8px,1vw,14px);
        padding:clamp(8px,1.3vh,14px) clamp(10px,1.5vw,22px) clamp(3px,.7vh,7px)}
      .v2-fs-close{flex:0 0 auto;width:clamp(46px,6.4vh,60px);height:clamp(46px,6.4vh,60px);border-radius:50%;border:2px solid #fff;
        background:#ffffffdd;color:#5f4bd8;font-size:clamp(19px,2.5vh,26px);font-weight:900;line-height:1;padding:0;
        display:grid;place-items:center;box-shadow:0 6px 18px #34466b26;cursor:pointer}
      .v2-fs-close:active{transform:scale(.94)}
      /* 2026-12-08 쿠폰 알약은 감춘다 — 파츠가 모두 열려 있어 쓰지 않고, 그 폭을 단계 바에 내준다 */
      .v2-fs-coupon{display:none!important}

      /* 상단 스텝 알약 바 */
      .v2-fs-steps{flex:1 1 auto;min-width:0;display:flex;align-items:center;justify-content:flex-start;gap:clamp(4px,.72vw,10px);flex-wrap:nowrap;
        overflow-x:auto!important;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding:4px 2px}
      .v2-fs-steps::-webkit-scrollbar{display:none}
      /* 좁아도 가운데 정렬은 유지하고, 넘칠 때만 가로로 밀린다 */
      .v2-fs-steps::before,.v2-fs-steps::after{content:'';flex:0 0 auto;margin:auto}
      .v2-step{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:clamp(3px,.45vw,7px);border:2px solid #e5e9f7;background:#ffffffd9;border-radius:999px;
        min-height:clamp(50px,8.2vh,72px);padding:clamp(4px,.9vh,9px) clamp(12px,1.45vw,21px) clamp(4px,.9vh,9px) clamp(5px,1.1vh,11px);
        color:#5b668f;font-family:var(--display);font-weight:400;font-size:clamp(12.5px,1.3vw,16.6px);
        line-height:1;cursor:pointer;box-shadow:0 3px 10px #3b4a6b14;transition:transform .12s,box-shadow .16s,border-color .16s,color .16s}
      .v2-step:active{transform:scale(.97)}
      .v2-step b{font-weight:400;white-space:nowrap}
      .v2-step-no{display:grid;place-items:center;flex:0 0 auto;width:clamp(30px,4.4vh,40px);height:clamp(30px,4.4vh,40px);border-radius:50%;
        background:#eceffb;color:#7683ab;font-style:normal;font-size:clamp(13px,1.65vh,17px);font-weight:900;font-family:var(--display)}
      .v2-step-ico{font-size:clamp(19px,3vh,26px);line-height:1}
      /* 2026-12-09 · 단계 알약의 3D PNG 아이콘은 글자보다 조금 크게(숫자 원과 같은 높이) */
      .v2-step-ico .ico3d{width:22px;height:22px;vertical-align:middle}
      .v2-step.on{border-color:#8b6bf8;background:#fff;color:#4634bd;box-shadow:0 0 0 3px #a78bfa30,0 8px 20px #7c5cf02e}
      .v2-step.on .v2-step-no{background:linear-gradient(140deg,#8b6bf8,#6b3fe8);color:#fff;box-shadow:0 2px 6px #6b3fe84d}
      .v2-step.is-done{border-color:#e2dcff;background:#fbf9ff;color:#6a5ab8}
      .v2-step.is-done .v2-step-no{background:#ede7ff;color:#6a4bd6}
      .v2-step-sep{flex:0 0 auto;color:#bfc8e2;font-size:clamp(9px,1vw,13px);letter-spacing:1px;font-weight:900}

      /* 가운데 큰 차고 쇼룸 */
      .v2-fs-stage{position:relative;flex:1 1 auto;min-height:0;margin:0 clamp(10px,1.5vw,22px);overflow:hidden;
        border-radius:clamp(16px,2.2vw,30px);background:#dbe6f7;box-shadow:inset 0 0 0 1px #ffffffb0,0 16px 36px #2d44701c}
      .v2-fs-stage > .v2-stage{position:absolute;inset:0;width:100%;height:100%;aspect-ratio:auto;border-radius:0}
      /* 2026-12-10 · 배경별로 손으로 맞추던 object-position(58%/32%/52%)은 없앴다.
         이제 모든 장면이 '자기 높이의 88% = 바닥'이고, 차도 무대 88%에 서므로 배경을 따로 밀지 않는다. */

      /* 하단 파츠 독 */
      .v2-fs-dock{position:relative;z-index:3;flex:0 0 auto;display:flex;align-items:stretch;gap:clamp(8px,1vw,14px);
        margin:clamp(9px,1.4vh,15px) clamp(10px,1.5vw,22px) clamp(11px,1.9vh,22px);padding:clamp(9px,1.4vh,15px);
        border-radius:clamp(22px,2.3vw,32px);border:1px solid #fff;
        background:linear-gradient(180deg,#f6f8ff 0%,#e9eefd 60%,#e2e8fb 100%);box-shadow:0 14px 32px #2f47901c,inset 0 1px 0 #fff}
      .v2-dock-tray{flex:1 1 auto;min-width:0;display:flex;align-items:stretch;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      .v2-dock-tray::-webkit-scrollbar{display:none}
      .v2-fs-dock .v2-part-list{display:flex;align-items:stretch;gap:clamp(8px,1vw,14px);padding:2px;margin:auto 0}
      .v2-fs-dock .v2-part-list.is-short{width:100%;justify-content:center}
      .v2-fs-dock .v2-part-list.is-note{width:100%}
      .v2-fs-dock .v2-part-card{flex:0 0 auto;width:clamp(104px,12.2vw,172px);min-height:0;height:auto;aspect-ratio:1 / 1;
        border-radius:clamp(18px,1.8vw,26px);padding:clamp(6px,.9vh,10px) 5px clamp(5px,.75vh,9px);gap:3px;justify-content:flex-start;touch-action:pan-x;scroll-snap-align:center;
        border-width:2px;box-shadow:0 2px 6px #3b4a6b0d}
      .v2-fs-dock .v2-part-card.on{border-color:#8b6bf8;background:#fbf9ff;box-shadow:0 0 0 3px #a78bfa35,0 10px 22px #7d5cf030}
      .v2-fs-dock .v2-pc-img{position:relative;height:auto;flex:1 1 0;min-height:0;width:100%;padding:2px;overflow:hidden;border-radius:12px;display:flex;align-items:center;justify-content:center}
      .v2-fs-dock .v2-pc-img img{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);max-height:none;max-width:none;object-fit:contain}
      .v2-fs-dock .v2-pc-img img.v2-thumb-contain,.v2-fs-dock .v2-pc-img img.v2-thumb-crew{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);max-height:none;object-fit:contain}
      /* 2026-12-09 · 배경 카드: img 에 width/height:auto 를 주면 고유 비율 높이로만 그려져
         (327×188 vs 상자 327×304) 위쪽에 띠처럼 붙고 아래가 비어 보인다 → 상자를 꽉 채우고 cover 로 자른다. */
      .v2-fs-dock .v2-pc-img img.v2-thumb-cover{position:absolute;left:2px;top:2px;width:calc(100% - 4px);height:calc(100% - 4px);object-fit:cover;object-position:center 58%;border-radius:9px}
      .v2-fs-dock .v2-pc-img .v2-none{font-size:clamp(20px,3vh,30px)}
      .v2-fs-dock .v2-swatch i{width:clamp(42px,9.4vh,90px);height:clamp(42px,9.4vh,90px)}
      .v2-fs-dock .v2-part-card b{display:block;width:100%;text-align:center;font-size:clamp(11px,1.15vw,15px);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;min-height:0;flex:0 0 auto}
      .v2-fs-dock .v2-pc-badge{flex:0 0 auto;font-size:clamp(8.5px,.9vw,10px);padding:2px 6px}
      /* 독에서는 그림과 이름만 — 장착·보유 표시는 테두리 강조로 대신한다(시안처럼 깔끔하게) */
      .v2-fs-dock .v2-pc-badge.is-on,.v2-fs-dock .v2-pc-badge.is-own,.v2-fs-dock .v2-pc-badge.is-none{display:none}
      .v2-fs-dock .v2-hero-note{padding:12px 14px;min-height:0;height:100%;justify-content:center}
      .v2-dock-nav{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;
        border:0;border-radius:clamp(14px,1.5vw,22px);font-family:var(--display);font-weight:400;cursor:pointer;padding:2px 4px}
      .v2-dock-nav b{font-weight:400;font-size:clamp(12px,1.2vw,15px);line-height:1.1}
      .v2-dock-prev{width:clamp(58px,6.6vw,100px);background:#ffffffb8;color:#6f6a8c;box-shadow:inset 0 0 0 1px #e2e7f6}
      .v2-dock-prev span{font-size:clamp(26px,3.4vh,36px);line-height:1}
      .v2-dock-prev[hidden]{display:none!important}
      .v2-dock-prev:active{transform:scale(.97)}
      .v2-dock-next{width:clamp(104px,12.2vw,172px);color:#fff;background:linear-gradient(160deg,#815df8 0%,#6a3fe8 55%,#5a2fd6 100%);
        box-shadow:0 10px 22px #6039e047,inset 0 1px 0 #ffffff4a}
      .v2-dock-next span{font-size:clamp(34px,5vh,56px);line-height:1;font-weight:700}
      .v2-dock-next b{font-size:clamp(13px,1.35vw,18px)}
      .v2-dock-next:active{transform:scale(.98)}
      .v2-dock-next.is-done{background:linear-gradient(160deg,#4bd59a 0%,#22b478 60%,#159c66 100%);box-shadow:0 10px 22px #1fa06b4d,inset 0 1px 0 #ffffff5c}
      .v2-dock-next.is-done span{font-size:clamp(26px,3.6vh,40px)}
      .v2-dock-next.is-done b{font-size:clamp(13px,1.4vw,18px);white-space:nowrap}

      /* 완성 토스트 + 색종이 */
      .v2-fs-toast{position:absolute;left:50%;bottom:clamp(180px,26vh,250px);transform:translate(-50%,10px);z-index:8;pointer-events:none;
        max-width:86%;padding:10px 18px;border-radius:999px;background:#2b2350ee;color:#fff;font-size:clamp(12px,1.4vw,14.5px);font-weight:800;
        text-align:center;opacity:0;transition:opacity .22s,transform .22s;box-shadow:0 10px 24px #1b14403d}
      .v2-fs-toast.show{opacity:1;transform:translate(-50%,0)}
      .v2-fs-fx{position:absolute;inset:0;z-index:7;pointer-events:none;overflow:hidden}
      .v2-cf{position:absolute;top:-16px;width:9px;height:14px;border-radius:3px;opacity:.95;animation:v2CfFall linear forwards}
      @keyframes v2CfFall{0%{transform:translateY(-20px) rotate(0)}100%{transform:translateY(105vh) rotate(620deg)}}
      /* 차체 단계 색 팔레트 — 만 3~4세도 손가락으로 누르기 좋게 큰 동그라미(46~52px) */
      .v2-fs-palette{position:absolute;z-index:8;display:grid;grid-template-columns:repeat(5,auto);justify-content:center;
        align-items:center;gap:10px;padding:10px;
        border-radius:24px;background:#fffffff2;border:1px solid #fff;box-shadow:0 10px 26px #2f479033;
        -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);left:50%;transform:translateX(-50%);
        bottom:8px;max-width:calc(100% - 16px)}
      .v2-fs-palette[hidden]{display:none!important}
      .v2-pal{position:relative;width:52px;height:52px;border-radius:50%;border:2px solid #fff;
        padding:0;cursor:pointer;display:grid;place-items:center;box-shadow:0 3px 8px #263d6433;
        transition:transform .12s,box-shadow .16s}
      .v2-pal:active{transform:scale(.94)}
      .v2-pal.on{box-shadow:0 0 0 4px #8b6bf8,0 4px 12px #6b3fe84d}
      .v2-pal i{display:block;width:100%;height:100%;border-radius:50%}
      /* 2026-12-09 · 맨 앞 '없음' 칸: 도색을 지운 유리 느낌(점선 테두리 + 비치는 무늬) */
      .v2-pal.is-none{background:linear-gradient(140deg,#ffffff8c 0%,#dbe9ff6b 48%,#ffffff5c 100%);
        border:2px dashed #a99cf0;box-shadow:inset 0 0 7px #ffffffcc,0 3px 8px #263d6433}
      .v2-pal.is-none i{background:repeating-linear-gradient(45deg,#ffffff8c 0 5px,#cfdfff52 5px 10px)}
      .v2-pal.is-none.on{box-shadow:0 0 0 4px #8b6bf8,0 4px 12px #6b3fe84d}
      /* 2026-12-09 · RGB 고르는 칸을 걷어내고 '무지개색' 도장 칸으로 */
      .v2-pal.is-rainbow{background:conic-gradient(from 210deg,#ff3b30,#ff9500,#ffd60a,#34c759,#32ade6,#2a4bff,#8a2be2,#ff2d9b,#ff3b30)}
      .v2-pal.is-rainbow i{background:transparent}
      @media (orientation:landscape){
        /* 2026-12-09 · 태블릿 가로: 왼쪽(무대 + 5×2 색 팔레트) / 오른쪽(단계 제목·2열 카드·이전·다음) */
        .v2-fs{display:grid;grid-template-columns:minmax(0,1.62fr) minmax(300px,1fr);
          grid-template-rows:auto minmax(0,1fr);grid-template-areas:"top top" "stage dock";
          column-gap:12px;padding:0 14px 14px;box-sizing:border-box}
        .v2-fs-top{grid-area:top;padding-top:10px}
        .v2-fs-stage{grid-area:stage;display:flex;flex-direction:column;gap:8px;margin:0;min-height:0;
          background:transparent;box-shadow:none;border-radius:0;overflow:visible}
        .v2-fs-stage > .v2-stage{position:relative;inset:auto;flex:1 1 auto;width:100%;height:auto;min-height:0;
          border-radius:24px;overflow:hidden;background:#dbe6f7;
          box-shadow:0 12px 28px #2d447022,inset 0 0 0 1px #ffffffb0}
        .v2-fs-palette{position:relative;left:auto;right:auto;top:auto;bottom:auto;transform:none;
          width:100%;max-width:none;grid-template-columns:repeat(5,1fr);gap:10px;padding:12px;
          border-radius:22px;background:#fff;border:1px solid #eef1fb;box-shadow:0 8px 22px #2d44701a;
          -webkit-backdrop-filter:none;backdrop-filter:none}
        .v2-pal{justify-self:center;width:54px;height:54px}
        /* 오른쪽 패널: 제목 + 1/5 · 2열 카드 · 이전/다음 */
        .v2-fs-dock{grid-area:dock;margin:0;display:grid;grid-template-columns:auto 1fr;
          grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"head head" "tray tray" "prev next";
          gap:9px;padding:12px;border-radius:24px;max-height:none;overflow:hidden}
        .v2-fs-dockhead{grid-area:head}
        /* 위 세로 규칙(가로 스크롤 시절)의 양끝 페이드 마스크가 남아 있으면
           세로 스크롤 트레이 내용이 검게/안 보이게 렌더링될 수 있어 여기서 끈다 */
        .v2-dock-tray{grid-area:tray;display:block;overflow-y:auto;overflow-x:hidden;min-height:0;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
          -webkit-mask-image:none;mask-image:none}
        .v2-fs-dock .v2-part-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:0;padding:0}
        .v2-fs-dock .v2-part-list.is-short,.v2-fs-dock .v2-part-list.is-note{width:auto;justify-content:stretch}
        .v2-fs-dock .v2-part-card{width:100%;aspect-ratio:1 / 1;border-radius:18px;padding:7px 5px 6px;touch-action:pan-y}
        .v2-fs-dock .v2-part-card b{font-size:clamp(11px,1.05vw,14px)}
        .v2-dock-prev{grid-area:prev;width:60px;flex-direction:row;min-height:56px;border-radius:18px;padding:0}
        .v2-dock-prev b{display:none}
        .v2-dock-prev span{font-size:26px}
        .v2-dock-next{grid-area:next;width:auto;flex-direction:row;gap:10px;min-height:56px;border-radius:18px;padding:0 14px}
        .v2-dock-next span{font-size:26px}
        .v2-dock-next b{font-size:15px}
        .v2-fs-toast{bottom:auto;top:12%}
      }
      /* 단계 제목 + 몇 번째 단계인지 (가로 패널에서만 보인다) */
      .v2-fs-dockhead{display:none;align-items:center;justify-content:space-between;gap:8px;
        padding:2px 4px 4px;font-family:var(--display);color:#3c3364}
      .v2-fs-dockhead b{font-weight:400;font-size:clamp(15px,1.5vw,19px)}
      .v2-fs-dockhead em{font-style:normal;font-weight:800;font-size:12px;color:#6c4df6;
        background:#efeaff;border-radius:999px;padding:4px 10px}
      @media (orientation:landscape){.v2-fs-dockhead{display:flex}}
      @media(prefers-reduced-motion:reduce){.v2-cf{display:none}.v2-fs-toast{transition:none}}

      @media(max-width:1100px) and (min-width:821px){
        /* 좁은 태블릿에서는 좌우 간격을 좀 덜어 단계 알약이 다 보이게 */
        .v2-step-sep{display:none}
        .v2-fs-steps{gap:4px}
        .v2-step{padding-right:11px}
      }
      @media(max-width:820px){
        .v2-step b{display:none}
        .v2-step{min-height:44px;padding:5px 11px 5px 5px;gap:4px}
        .v2-step-sep{display:none}
        .v2-fs-steps{gap:4px}
        .v2-fs-coupon{display:none}
        .v2-step-no{width:28px;height:28px;font-size:12.5px}
        .v2-step-ico{font-size:19px}
      }
      @media(max-width:620px){
        .v2-fs-top{padding:8px 7px 3px;gap:6px}
        .v2-fs-stage{margin:0 7px;border-radius:18px}
        .v2-fs-dock{margin:9px 7px 11px;padding:8px;border-radius:18px;gap:6px}
        .v2-fs-dock .v2-part-card{width:82px;aspect-ratio:1 / 1;border-radius:16px;padding:5px 4px 4px}
        .v2-fs-dock .v2-part-card b{font-size:11px}
        .v2-fs-dock .v2-swatch i{width:44px;height:44px}
        .v2-dock-prev{width:52px}.v2-dock-prev b{display:none}.v2-dock-prev span{font-size:26px}
        .v2-dock-next{width:86px}.v2-dock-next span{font-size:32px}.v2-dock-next b{font-size:12.5px}
        .v2-fs-close{width:44px;height:44px;font-size:20px}
        .v2-step-no{width:26px;height:26px;font-size:12px}
        .v2-step-ico{font-size:18px}
        .v2-step{min-height:42px;padding:4px 9px 4px 4px;gap:3px}
        .v2-fs-steps{gap:3px}
        .v2-fs-toast{bottom:130px;font-size:12.5px;padding:9px 15px}
        .v2-hub .v2-stage-wrap{border-width:4px;border-radius:20px}
      }

      /* ── 세로 화면(폰·태블릿 세로) 2026-12-08 ─────────────────────────
         가로에서는 한 줄로 늘어놓던 단계 알약이 세로에서는 1·7단계가 잘리고 이름까지 사라진다.
         세로에서만 4+3 두 줄로 펼쳐 7단계가 이름과 함께 다 보이게 하되,
         아이폰 사파리처럼 주소창·홈 바에 화면 높이를 빼앗기는 경우에도 아래 독이 잘리지 않게 컴팩트하게 잡는다.
         2026-12-08 2차: 쿠폰 알약을 빼고 닫기 버튼을 쇼룸 위로 띄워 단계 바가 두 줄로 꽉 차게, 독은 더 납작하게. */
      @media (orientation:portrait){
        /* 아이폰: 주소창을 뺀 실제 높이(dvh) + 노치·홈 바 안전 영역만큼 비운다 */
        .v2-fs{height:100vh;height:100dvh;max-height:100dvh;box-sizing:border-box;
          padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}
        .v2-fs-top{flex-wrap:wrap;align-items:center;column-gap:0;row-gap:5px;
          padding:6px 9px 0}
        /* 닫기 버튼은 단계 바 아래 쇼룸 왼쪽 위에 떠 있게 — 첫 줄을 단계에 내준다 */
        .v2-fs-close{order:9;position:absolute;top:calc(100% + 5px);left:9px;z-index:12;
          width:clamp(34px,9vw,40px);height:clamp(34px,9vw,40px);font-size:clamp(15px,4.2vw,18px);
          background:#ffffffee;box-shadow:0 4px 14px #34466b3d}
        /* 단계 알약: 8칸 격자에 2칸씩 → 첫 줄 4개, 둘째 줄 3개를 가운데로 */
        .v2-fs-steps{order:3;flex:1 1 100%;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));
          gap:5px;overflow:visible!important;padding:0 1px}
        .v2-fs-steps::before,.v2-fs-steps::after{display:none}
        .v2-step{grid-column:span 2;justify-self:stretch;min-height:clamp(34px,4.4vh,38px);
          padding:3px 4px;gap:clamp(2px,.7vw,3px);min-width:0}
        .v2-step b{display:inline;min-width:0;overflow:hidden;text-overflow:ellipsis;
          font-size:clamp(10px,2.65vw,12px)}
        .v2-step-no{width:clamp(16px,4.3vw,21px);height:clamp(16px,4.3vw,21px);font-size:clamp(9.5px,2.4vw,11.5px)}
        .v2-step-ico{font-size:clamp(12px,3.4vw,15px)}
        .v2-step-sep{display:none}
        /* 5단계는 3+2 — 둘째 줄 두 알약을 가운데로 */
        .v2-step[data-step="3"]{grid-column:2 / span 2}
        .v2-step[data-step="4"]{grid-column:4 / span 2}
        .v2-fs-palette{gap:5px;padding:6px 8px;bottom:6px}
        .v2-pal{width:30px;height:30px}

        .v2-fs-stage{margin:7px 9px 0;border-radius:18px}

        /* 아래 파츠 독: 높이 88~96px — 카드가 3장 이상 보이게 납작하게 */
        .v2-fs-dock{margin:7px 9px 9px;padding:6px 7px;border-radius:16px;gap:5px}
        /* 옆 카드가 잘려 보이지 않게 트레이 양끝을 부드럽게 녹인다 */
        .v2-fs-dock .v2-dock-tray{-webkit-mask-image:linear-gradient(90deg,#0000 0,#000 7px,#000 calc(100% - 7px),#0000 100%);
          mask-image:linear-gradient(90deg,#0000 0,#000 7px,#000 calc(100% - 7px),#0000 100%)}
        .v2-fs-dock .v2-part-card{width:clamp(70px,19vw,76px);aspect-ratio:1 / 1;
          border-radius:14px;padding:4px 3px 5px}
        .v2-fs-dock .v2-part-card b{font-size:clamp(9.5px,2.5vw,11px)}
        .v2-fs-dock .v2-swatch i{width:clamp(38px,10.5vw,46px);height:clamp(38px,10.5vw,46px)}
        .v2-dock-prev{width:clamp(38px,10vw,42px);border-radius:13px;gap:1px}
        .v2-dock-prev b{display:block;font-size:clamp(8.5px,2.2vw,10px)}
        .v2-dock-prev span{font-size:clamp(17px,4.6vw,21px)}
        .v2-dock-next{width:clamp(60px,16vw,66px);border-radius:13px;gap:1px}
        .v2-dock-next span{font-size:clamp(19px,5.2vw,24px)}
        .v2-dock-next b{font-size:clamp(10px,2.7vw,12px)}
        .v2-dock-next.is-done span{font-size:clamp(17px,4.6vw,21px)}
        /* 안전 영역만큼 독이 올라와 있어 토스트도 그만큼 함께 올린다 */
        .v2-fs-toast{bottom:calc(clamp(150px,23vh,178px) + env(safe-area-inset-bottom,0px));
          font-size:12px;padding:8px 14px}
      }

      /* ══════════════════════════════════════════════════════════════
         2026-12-09 · 폰 세로 차고지 — 정준영 님 레퍼런스 비율
         · 상단: ✕ + 1차체 … 5배경 한 줄(넘치면 가로로 밀림)
         · 가운데: 둥근 무대 카드
         · 색 팔레트: 무대 아래 흰 카드에 5×2, 큼직한 동그라미
         · 아래: 3열 파츠 카드 + 고정 바(← 이전 · 다음 단계로 →)
         (가로 화면 비율은 그대로 둔다 — 이 규칙은 세로에서만)
         ══════════════════════════════════════════════════════════════ */
      @media (orientation:portrait){
        .v2-fs-top{flex-wrap:nowrap;align-items:center;gap:8px;
          padding:calc(6px + env(safe-area-inset-top,0px)) 10px 2px;overflow:hidden}
        .v2-fs-close{position:static;order:0;flex:0 0 auto;width:40px;height:40px;font-size:18px}
        .v2-fs-steps{order:1;flex:1 1 auto;display:flex;flex-wrap:nowrap;gap:5px;
          overflow-x:auto!important;overflow-y:hidden;justify-content:flex-start;padding:2px 2px 5px}
        .v2-fs-steps::before,.v2-fs-steps::after{display:none}
        .v2-step{grid-column:auto;justify-self:auto;min-height:40px;min-width:0;
          padding:4px 11px 4px 5px;gap:5px}
        .v2-step b{display:inline;font-size:12.5px;max-width:none}
        .v2-step-no{width:26px;height:26px;font-size:12px}
        .v2-step-ico{font-size:17px}

        /* 무대 카드 + 그 아래 색 팔레트 카드 */
        .v2-fs-stage{display:flex;flex-direction:column;justify-content:center;gap:7px;flex:1 1 auto;min-height:0;
          margin:4px 9px 0;background:transparent;box-shadow:none;border-radius:0;overflow:visible}
        .v2-fs-stage > .v2-stage{position:relative;inset:auto;flex:0 1 auto;width:100%;height:auto;aspect-ratio:1377 / 724;max-height:100%;min-height:0;
          border-radius:20px;overflow:hidden;background:#dbe6f7;
          box-shadow:0 10px 24px #2d447022,inset 0 0 0 1px #ffffffb0}
        .v2-fs-palette{position:relative;left:auto;right:auto;top:auto;bottom:auto;transform:none;
          width:100%;max-width:none;grid-template-columns:repeat(5,1fr);gap:9px;padding:11px 10px;
          border-radius:22px;background:#fff;border:1px solid #eef1fb;box-shadow:0 8px 22px #2d44701a;
          -webkit-backdrop-filter:none;backdrop-filter:none}
        .v2-pal{justify-self:center;width:52px;height:52px}

        /* 아래 파츠: 3열 카드 + 고정 바(이전 · 다음) */
        .v2-fs-dock{display:grid;grid-template-columns:auto 1fr;grid-template-rows:minmax(0,1fr) auto;
          grid-template-areas:"tray tray" "prev next";gap:8px;
          margin:7px 9px calc(8px + env(safe-area-inset-bottom,0px));padding:9px;
          border-radius:22px;height:44vh;max-height:44vh;overflow:hidden}
        /* 위 세로 규칙(가로 스크롤 시절)의 양끝 페이드 마스크가 남아 있으면
           세로 스크롤 트레이 내용이 검게/안 보이게 렌더링될 수 있어 여기서 끈다 */
        .v2-dock-tray{grid-area:tray;display:block;overflow-y:auto;overflow-x:hidden;min-height:0;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
          -webkit-mask-image:none;mask-image:none}
        .v2-fs-dock .v2-part-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
          gap:8px;margin:0;padding:0}
        .v2-fs-dock .v2-part-list.is-short,.v2-fs-dock .v2-part-list.is-note{width:auto;justify-content:stretch}
        .v2-fs-dock .v2-part-card{width:100%;aspect-ratio:1 / 1;border-radius:16px;padding:6px 4px 5px;touch-action:pan-y;
          background:#fff;color:#4a4468}
        .v2-fs-dock .v2-pc-img{background:#eef2fb}
        .v2-fs-dock .v2-part-card b{font-size:11.5px}
        .v2-fs-dock .v2-swatch i{width:46px;height:46px}
        .v2-dock-prev{grid-area:prev;width:96px;flex-direction:row;gap:6px;
          min-height:52px;border-radius:16px;padding:0 12px}
        .v2-dock-prev b{display:block;font-size:13px}
        .v2-dock-prev span{font-size:20px;line-height:1}
        .v2-dock-next{grid-area:next;width:auto;flex-direction:row;gap:10px;
          min-height:52px;border-radius:16px;padding:0 14px}
        .v2-dock-next span{font-size:24px}
        .v2-dock-next b{font-size:15px;white-space:nowrap}
        .v2-dock-next.is-done span{font-size:22px}
        .v2-fs-toast{bottom:auto;top:calc(10% + env(safe-area-inset-top,0px));font-size:12.5px;z-index:9}
      }
    `;
    var st=document.createElement('style');st.id='byeolV2Style';st.textContent=css;document.head.appendChild(st);
  }

  /* ── 차 상태 ──────────────────────────────────── */
  var COLOR_IDS = ['blue', 'red', 'yellow', 'mint', 'black', 'white', 'purple', 'pink'];
  /* 2026-12-09 · 색 팔레트 맨 앞 '없음' = 도색을 지운 차체(유리처럼 비친다). 처음 상태의 선택이다.
     차체 버튼(차종 그림)은 색과 상관없이 늘 흰 차로 그린다.
     '없음'을 흰 차처럼 보이게 하고 싶으면 CLEAR_BODY_ALPHA 를 1 로 올리고,
     더 투명하게 하고 싶으면 0.25 쪽으로 내리면 된다(지금 0.40). */
  var PAINT_NONE = 'none';
  /* 2026-12-09 · RGB 컬러피커 대신 '무지개색' 한 칸(맨 끝)을 둔다 */
  var PAINT_RAINBOW = 'rainbow';
  var CLEAR_BODY_ALPHA = 0.40;
  var PAINT_IDS = [PAINT_NONE].concat(COLOR_IDS).concat([PAINT_RAINBOW]);
  function isPaintId(p) { return PAINT_IDS.indexOf(p) >= 0; }
  var LEGACY_FRAME = { swat: 1, highway: 1, armor: 1 };
  /* 옛 '경찰 헬기' 차체는 바퀴·경광등이 붙지 않아 '순찰 버스'로 바꿨다(2026-12-08). */
  var LEGACY_FRAME_ALIAS = { heli: 'bus' };
  var LEGACY_GEAR = { spoiler: 'accRear', antenna: 'accRear', cargo: 'accRoof' };
  function migrateCar(c) {
    if (!c.frame) {
      var p = String(c.paint || PAINT_NONE);
      if (LEGACY_FRAME[p]) { c.frame = p; c.paint = p === 'heli' ? 'white' : 'blue'; }
      else { c.frame = 'patrol'; if (!isPaintId(p)) c.paint = PAINT_NONE; }
    }
    if (LEGACY_FRAME_ALIAS[c.frame]) c.frame = LEGACY_FRAME_ALIAS[c.frame];
    if (!FRAMES[c.frame]) c.frame = 'patrol';
    /* 2026-12-09 · RGB 컬러피커를 없앴다 — 예전에 고른 'custom' 도색은 무지개색으로 옮긴다 */
    if (c.paint === 'custom') c.paint = PAINT_RAINBOW;
    if (!isPaintId(c.paint)) c.paint = PAINT_NONE;
    /* 2026-12-09 · 기본 도색이 '없음'이 됐다. 예전 기본값(파랑)이 그대로 남은 저장값만 한 번 옮기고,
       아이가 직접 색을 고른 저장값(paintPicked)은 절대 건드리지 않는다. */
    if (c.paintPicked !== true && c.paint === 'blue') c.paint = PAINT_NONE;
    /* 2026-12-09 · 기본 배경은 '정비소'(base). 잘못된 값만 되돌리고, 아이가 고른 배경(scenePicked)은 둔다. */
    if (!c.scene || (typeof SCENE_IDS !== 'undefined' && SCENE_IDS.indexOf(c.scene) < 0)) c.scene = 'base';
    /* 2026-12-08 · 변신 자동차를 없앴다 — 어떤 저장값이든 직접 조립한 순찰차로 돌린다 */
    c.police = 'patrol';
    if (typeof c.customColor !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c.customColor)) c.customColor = '';
    /* 2026-12-08 이전: 경광등과 지붕 장비가 함께 켜져 있었다 — 지붕 자리는 하나만 남긴다 */
    if (c.light && c.light !== 'none' && c.accRoof && c.accRoof !== 'none') c.light = 'none';
    if (c.accRoof === undefined && c.accRear === undefined) {
      var a = String(c.accessory || 'none');
      c.accRear = LEGACY_GEAR[a] === 'accRear' ? a : 'none';
      c.accRoof = LEGACY_GEAR[a] === 'accRoof' ? a : 'none';
    }
    /* 2026-12-09 · 바퀴 색(휠 허브만 칠하기) 저장값. 기본은 '없음'=은색 휠 그대로 */
    if (!isPaintId(c.wheelPaint)) c.wheelPaint = PAINT_NONE;
    delete c.accessory;   /* 2026-12-06 이전의 한 칸 장비 */
    delete c.decal;       /* 2026-12-06 스티커 장식 제거 */
  }
  function ensureCar() {
    if (!extra.car || typeof extra.car !== 'object') extra.car = {};
    var c = extra.car;
    migrateCar(c);
    if (!c.paint) c.paint = PAINT_NONE;
    if (!c.frame) c.frame = 'patrol';
    if (!c.wheels) c.wheels = 'standard';
    if (!c.accRoof) c.accRoof = 'none';
    if (!c.accRear) c.accRear = 'none';
    if (!c.light) c.light = 'redblue';
    if (!isPaintId(c.wheelPaint)) c.wheelPaint = PAINT_NONE;
    if (typeof c.customColor !== 'string') c.customColor = '';
    /* 2026-12-01 이전 저장값: 납작한 2D 대원(rescuer·bunny)은 3D 대원으로 옮긴다 */
    if (c.crew === 'rescuer') c.crew = 'robot';
    if (c.crew === 'bunny') c.crew = 'fairy';
    if (!c.crew) c.crew = 'dorae';
    if (!c.scene) c.scene = 'base';
    if (typeof SCENE_IDS !== 'undefined' && SCENE_IDS.indexOf(c.scene) < 0) c.scene = 'base';
    c.police = 'patrol';
    var always = ['police:patrol', 'frame:patrol', 'paint:none', 'paint:blue', 'wheels:standard', 'wheels:none',
      'light:redblue', 'light:none', 'accRoof:none', 'accRear:none',
      'crew:dorae', 'crew:none', 'scene:base'];
    if (!Array.isArray(c.owned)) {
      c.owned = always.slice();
      var n = completedLessons();
      if (n >= 3) c.owned.push('paint:red');
      if (n >= 6) c.owned.push('paint:yellow');
      if (n >= 4) c.owned.push('wheels:sport');
      ['police:patrol', 'frame:' + c.frame, 'paint:' + c.paint, 'wheels:' + c.wheels, 'light:' + c.light,
        'accRoof:' + c.accRoof, 'accRear:' + c.accRear].forEach(function (key) {
        if (c.owned.indexOf(key) < 0) c.owned.push(key);
      });
      carQuiet++; try { saveExtra(); } finally { carQuiet--; }
    }
    var grown = false;
    always.forEach(function(key){ if (c.owned.indexOf(key) < 0) { c.owned.push(key); grown = true; } });
    /* 옛 파츠 이름(색상 안에 있던 차종)을 새 차체 이름으로 옮긴다 */
    ['swat', 'highway', 'armor'].forEach(function (f) {
      var old = 'paint:' + f;
      if (c.owned.indexOf(old) >= 0) {
        if (c.owned.indexOf('frame:' + f) < 0) { c.owned.push('frame:' + f); grown = true; }
      }
    });
    ['police', 'frame', 'paint', 'wheels', 'light', 'accRoof', 'accRear', 'crew', 'scene'].forEach(function (t) {
      var key = t + ':' + c[t];
      if (key.slice(-5) !== ':none' && c.owned.indexOf(key) < 0) { c.owned.push(key); grown = true; }
    });
    if (grown) { carQuiet++; try { saveExtra(); } finally { carQuiet--; } }
    /* 2026-12-23 · 새로 시작하는 기기(비로그인 방문 포함)에는 모든 파츠를 미리 갖고 있지 않게 한다.
       예전 2026-12-02의 '쿠폰 없이 전부 해금' 자동 지급은 별 0개·미션 0/3인데 ‘모은 친구 69/77’·전 차종 보유로
       보여 데이터가 서로 맞지 않았다. 이미 해금된 기기(localStorage의 owned·unlockAll)는 그대로 유지되고,
       새 기기는 기본 장비에서 시작해 미션·캡슐 뽑기로 하나씩 모은다. */
  }
  /* ── 레벨 ─────────────────────────────────────────────
     레벨은 별(경험치)로 오르고, 별을 쓰면 내려갈 수 있다. 그래서 '한 번 올라간 레벨'을
     extra.lvTop 에 남겨 두고, 변신 자동차는 그 레벨로 연다(연 차가 다시 잠기지 않게). */
  function levelNow() {
    try {
      if (window.ByeolBook && typeof window.ByeolBook.level === 'function') return Number(window.ByeolBook.level().lv) || 1;
    } catch (e) {}
    return 1;
  }
  function maxLevel() {
    var lv = levelNow();
    var top = Math.max(1, Number(extra.lvTop) || 1);
    if (lv > top) { extra.lvTop = lv; try { saveExtra(); } catch (e) {} top = lv; }
    return top;
  }
  function itemLevel(type, id) {
    var it = carItem(type, id);
    return it ? (Number(it.unlockLevel) || 1) : 1;
  }
  function isLevelLocked(type, item) {
    if (!item || isCarItemOwned(type, item)) return false;
    return maxLevel() < (Number(item.unlockLevel) || 1);
  }
  function morphOpened(it) {
    if (!it) return false;
    if ((extra.car && extra.car.police) === it.id) return true;
    if ((extra.morphOpen || []).indexOf(it.id) >= 0) return true;
    return maxLevel() >= (Number(it.unlockLevel) || 1);
  }
  function markMorphOpen(id) {
    if (!Array.isArray(extra.morphOpen)) extra.morphOpen = [];
    if (extra.morphOpen.indexOf(id) < 0) { extra.morphOpen.push(id); saveExtra(); }
  }

  function L(slot, id, ko) { return T('kid.garage.p.' + slot + '.' + id, ko); }
  function carOptions() {
    return {
      police: [
        { id: 'patrol',  label: L('police', 'patrol', '1단계 순찰차'), price: 0, icon: '🚓', unlockLevel: 1 },
        { id: 'special', label: L('police', 'special', '2단계 특수 경찰차'), price: 0, icon: '🚔', unlockLevel: 2 },
        { id: 'ladder',  label: L('police', 'ladder', '3단계 사다리 구조차'), price: 0, icon: '🚒', unlockLevel: 3 },
        { id: 'robot',   label: L('police', 'robot', '4단계 변신 로봇'), price: 0, icon: '🤖', unlockLevel: 4 }
      ],
      frame: [
        { id: 'patrol',    label: L('frame', 'patrol', '순찰차'), price: 0, icon: '🚓', unlockLevel: 1 },
        { id: 'swat',      label: L('frame', 'swat', '특공 밴'), price: 0, icon: '🛡️', unlockLevel: 1 },
        { id: 'highway',   label: L('frame', 'highway', '고속도로 순찰차'), price: 0, icon: '🛣️', unlockLevel: 1 },
        { id: 'sports',    label: L('frame', 'sports', '스포츠카'), price: 0, icon: '🏎️', unlockLevel: 1 },
        { id: 'suv',       label: L('frame', 'suv', '오프로드 SUV'), price: 0, icon: '🚙', unlockLevel: 1 },
        { id: 'armor',     label: L('frame', 'armor', '경찰 장갑차'), price: 0, icon: '🚐', unlockLevel: 1 },
        { id: 'fire',      label: L('frame', 'fire', '소방차'), price: 0, icon: '🚒', unlockLevel: 1 },
        { id: 'ambulance', label: L('frame', 'ambulance', '구급차'), price: 0, icon: '🚑', unlockLevel: 1 },
        { id: 'bus',       label: L('frame', 'bus', '순찰 버스'), price: 0, icon: '🚌', unlockLevel: 1 },
        { id: 'truck',     label: L('frame', 'truck', '픽업 트럭'), price: 0, icon: '🛻', unlockLevel: 1 },
        { id: 'space',     label: L('frame', 'space', '우주 탐사차'), price: 0, icon: '🛸', unlockLevel: 1 }
      ],
      paint: [
        { id: 'blue',   label: L('paint', 'blue', '파랑'), price: 0, unlockLevel: 1 },
        { id: 'red',    label: L('paint', 'red', '빨강'), price: 0, unlockLevel: 1 },
        { id: 'yellow', label: L('paint', 'yellow', '노랑'), price: 0, unlockLevel: 1 },
        { id: 'mint',   label: L('paint', 'mint', '민트'), price: 0, unlockLevel: 1 },
        { id: 'black',  label: L('paint', 'black', '검정'), price: 0, unlockLevel: 1 },
        { id: 'white',  label: L('paint', 'white', '하양'), price: 0, unlockLevel: 1 },
        { id: 'purple', label: L('paint', 'purple', '보라'), price: 0, unlockLevel: 1 },
        { id: 'pink',   label: L('paint', 'pink', '분홍'), price: 0, unlockLevel: 1 }
      ],
      /* 2026-12-10 · 바퀴 색도 도색과 같은 색 목록이다. carOptions에 없으면
         applyGarage의 carItem 검사가 항상 실패해 받아온 휠 색이 적용되지 않았다. */
      wheelPaint: [
        { id: 'none',   label: L('wheelPaint', 'none', '없음'), price: 0, unlockLevel: 1 },
        { id: 'blue',   label: L('wheelPaint', 'blue', '파랑'), price: 0, unlockLevel: 1 },
        { id: 'red',    label: L('wheelPaint', 'red', '빨강'), price: 0, unlockLevel: 1 },
        { id: 'yellow', label: L('wheelPaint', 'yellow', '노랑'), price: 0, unlockLevel: 1 },
        { id: 'mint',   label: L('wheelPaint', 'mint', '민트'), price: 0, unlockLevel: 1 },
        { id: 'black',  label: L('wheelPaint', 'black', '검정'), price: 0, unlockLevel: 1 },
        { id: 'white',  label: L('wheelPaint', 'white', '하양'), price: 0, unlockLevel: 1 },
        { id: 'purple', label: L('wheelPaint', 'purple', '보라'), price: 0, unlockLevel: 1 },
        { id: 'pink',   label: L('wheelPaint', 'pink', '분홍'), price: 0, unlockLevel: 1 },
        { id: 'rainbow', label: L('wheelPaint', 'rainbow', '무지개색'), price: 0, unlockLevel: 1 }
      ],
      wheels: [
        { id: 'none',     label: L('wheels', 'none', '바퀴 빼기'), price: 0, icon: '⭕', unlockLevel: 1 },
        { id: 'standard', label: L('wheels', 'standard', '기본 바퀴'), price: 0, icon: '⚙️', unlockLevel: 1 },
        { id: 'sport',    label: L('wheels', 'sport', '스포츠 바퀴'), price: 0, icon: '🏎️', unlockLevel: 1 },
        { id: 'offroad',  label: L('wheels', 'offroad', '험로 바퀴'), price: 0, icon: '🛞', unlockLevel: 1 },
        { id: 'swat',     label: L('wheels', 'swat', '특공 험로 바퀴'), price: 0, icon: '🛞', unlockLevel: 1 },
        { id: 'thunder',  label: L('wheels', 'thunder', '번개 휠'), price: 0, icon: '⚡', unlockLevel: 1 },
        { id: 'turbo',    label: L('wheels', 'turbo', '경찰 본부 터보 바퀴'), price: 0, icon: '🌀', unlockLevel: 1 },
        { id: 'monster',  label: L('wheels', 'monster', '몬스터 트럭 바퀴'), price: 0, icon: '🦖', unlockLevel: 1 },
        { id: 'neon',     label: L('wheels', 'neon', '네온 바퀴'), price: 0, icon: '💠', unlockLevel: 1 },
        { id: 'gold',     label: L('wheels', 'gold', '골드 바퀴'), price: 0, icon: '🏅', unlockLevel: 1 }
      ],
      light: [
        { id: 'none',    label: L('light', 'none', '경광등 빼기'), price: 0, icon: '⭕', unlockLevel: 1 },
        { id: 'redblue', label: L('light', 'redblue', '빨강·파랑 경광등'), price: 0, icon: '🚨', unlockLevel: 1 },
        { id: 'gold',    label: L('light', 'gold', '황금 경광등'), price: 0, icon: '✨', unlockLevel: 1 },
        { id: 'rainbow', label: L('light', 'rainbow', '무지개 경광등'), price: 0, icon: '🌈', unlockLevel: 1 },
        { id: 'flash',   label: L('light', 'flash', '빨강·파랑 고속 플래시'), price: 0, icon: '🚨', unlockLevel: 1 },
        { id: 'star',    label: L('light', 'star', '황금 별빛 사이렌'), price: 0, icon: '🌟', unlockLevel: 1 },
        { id: 'laser',   label: L('light', 'laser', '경찰 특공 레이저 경광등'), price: 0, icon: '🔆', unlockLevel: 1 }
      ],
      /* 장비는 두 칸이다 — 지붕(accRoof)과 뒤(accRear)에 하나씩 */
      accRoof: [
        { id: 'none',   label: L('accRoof', 'none', '지붕 비우기'), price: 0, icon: '⭕', unlockLevel: 1 },
        { id: 'cargo',  label: L('accRoof', 'cargo', '구조 장비 상자'), price: 0, icon: '🧰', unlockLevel: 1 },
        { id: 'cannon', label: L('accRoof', 'cannon', '물대포'), price: 0, icon: '💦', unlockLevel: 1 },
        { id: 'rotor',  label: L('accRoof', 'rotor', '지붕 프로펠러'), price: 0, icon: '🚁', unlockLevel: 1 }
      ],
      accRear: [
        { id: 'none',    label: L('accRear', 'none', '뒤 비우기'), price: 0, icon: '⭕', unlockLevel: 1 },
        { id: 'spoiler', label: L('accRear', 'spoiler', '레이싱 스포일러'), price: 0, icon: '🏁', unlockLevel: 1 },
        { id: 'antenna', label: L('accRear', 'antenna', '통신 안테나'), price: 0, icon: '📡', unlockLevel: 1 },
        { id: 'rocket',  label: L('accRear', 'rocket', '로켓 부스터'), price: 0, icon: '🚀', unlockLevel: 1 }
      ],
      crew: [
        { id: 'none',  label: L('crew', 'none', '대원 쉬기'), price: 0, icon: '➖', unlockLevel: 1 },
        { id: 'dorae', label: L('crew', 'dorae', '도래'), price: 0, icon: '🐾', unlockLevel: 1 },
        { id: 'robot', label: L('crew', 'robot', '꼬마 변신 로봇'), price: 0, icon: '🤖', unlockLevel: 1 },
        { id: 'block', label: L('crew', 'block', '네모 블록 친구'), price: 0, icon: '🧱', unlockLevel: 1 },
        { id: 'fairy', label: L('crew', 'fairy', '반짝 별 요정'), price: 0, icon: '🧚', unlockLevel: 1 },
        { id: 'cop',   label: L('crew', 'cop', '경찰관 도래'), price: 0, icon: '👮', unlockLevel: 1 },
        { id: 'lulu',  label: L('crew', 'lulu', '순찰 고양이 루루'), price: 0, icon: '🐱', unlockLevel: 1 },
        { id: 'bbobbo', label: L('crew', 'bbobbo', '경찰 로봇 삐뽀'), price: 0, icon: '🤖', unlockLevel: 1 }
      ],
      scene: [
        { id: 'base',      label: L('scene', 'base', '정비소'), price: 0, icon: '🌟', unlockLevel: 1 },
        { id: 'police',    label: L('scene', 'police', '경찰 본부 기지'), price: 0, icon: '🚨', unlockLevel: 1 },
        { id: 'road',      label: L('scene', 'road', '동네 도로'), price: 0, icon: '🏡', unlockLevel: 1 },
        { id: 'forest',    label: L('scene', 'forest', '초록 숲'), price: 0, icon: '🌳', unlockLevel: 1 },
        { id: 'ocean',     label: L('scene', 'ocean', '푸른 바다'), price: 0, icon: '🌊', unlockLevel: 1 },
        { id: 'night',     label: L('scene', 'night', '밤하늘 별길'), price: 0, icon: '🌌', unlockLevel: 1 },
        { id: 'hq',        label: L('scene', 'hq', '별별 경찰 본부'), price: 0, icon: '🚨', unlockLevel: 1 },
        { id: 'nightcity', label: L('scene', 'nightcity', '심야 순찰 도시'), price: 0, icon: '🌃', unlockLevel: 1 },
        { id: 'space',     label: L('scene', 'space', '우주 경찰 기지'), price: 0, icon: '🌌', unlockLevel: 1 }
      ]
    };
  }
  var GARAGE_TYPES = ['police', 'frame', 'paint', 'wheels', 'wheelPaint', 'light', 'accRoof', 'accRear', 'crew', 'scene'];
  function carTypes() { return GARAGE_TYPES; }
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
    if (type === 'police') return ASSET + (id === 'patrol' ? 'body-patrol-blue.webp' : 'police-' + id + '.webp');
    if (type === 'frame') return ASSET + 'body-' + (FRAMES[id] ? id : 'patrol') + '-white.webp';
    if (type === 'paint') return ASSET + 'body-patrol-' + (id === PAINT_NONE ? 'white' : (COLOR_IDS.indexOf(id) >= 0 ? id : 'blue')) + '.webp';
    if (type === 'accRoof' || type === 'accRear') return ASSET + 'accessory-' + id + '.webp';
    return ASSET + assetOf(type, id);
  }
  function carItem(type, id) {
    var opts = carOptions()[type] || [];
    for (var i = 0; i < opts.length; i++) if (opts[i].id === id) return opts[i];
    return null;
  }
  function isCarItemOwned(type, item) { ensureCar(); return extra.car.owned.indexOf(type + ':' + item.id) >= 0; }
  function ticketBalance() {
    try { return window.__byeol && window.__byeol.mapState ? Number(window.__byeol.mapState().tickets) || 0 : 0; }
    catch (e) { return 0; }
  }
  function equippedCar() {
    ensureCar();
    var c = extra.car;
    return { police: c.police, frame: c.frame, paint: c.paint, customColor: c.customColor || '', wheels: c.wheels,
      wheelPaint: c.wheelPaint || PAINT_NONE,
      accRoof: c.accRoof, accRear: c.accRear, light: c.light, crew: c.crew, scene: c.scene };
  }
  function shownCar() {
    var s = equippedCar(), p = extra.car.preview;
    if (p && p.type && Object.prototype.hasOwnProperty.call(s, p.type)) s[p.type] = p.value;
    return s;
  }

  /* ── 소리 · 애니메이션 ─────────────────────────── */
  var actx = null;
  function soundOn() { return extra.garageSound !== false; }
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
    Array.prototype.forEach.call(els, function (el) {
      el.classList.remove('is-pop');
      void el.offsetWidth;
      el.classList.add('is-pop');
      window.setTimeout(function () { el.classList.remove('is-pop'); }, 480);
    });
  }
  function say(text, ok) {
    var box = document.getElementById('v2CarMessage');
    if (box) {
      box.textContent = text || '';
      box.classList.toggle('ok', !!ok);
    }
    if (isGarageFsOpen()) fsToast(text);
  }

  /* ── 스테이지 그리기 ───────────────────────────── */
  /* ── 차체 색 ─────────────────────────────────────
     기본 8색과 '없음(투명)', '무지개색'은 미리 만들어 둔 그림(body-<차>-clear/rainbow.webp)을 쓴다.
     그림이 아직 없는 차체만 아래의 캔버스 틴트로 그 자리에서 만든다(예전 RGB 색 경로). */
  var tintCache = {}, tintBusy = {}, TINT_CB = [];
  function hexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16);
    if (!isFinite(n)) return [255, 122, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function bodySrc(frame, paint, custom) {
    var f = FRAMES[frame] ? frame : 'patrol';
    if (paint === PAINT_NONE) {
      var clear = tintCache[f + '|@none'];
      return clear || (ASSET + 'body-' + f + '-clear.webp');
    }
    if (paint === PAINT_RAINBOW) {
      var rb = tintCache[f + '|@rainbow'];
      return rb || (ASSET + 'body-' + f + '-rainbow.webp');
    }
    if (paint === 'custom' && custom) {
      var hit = tintCache[f + '|' + String(custom).toLowerCase()];
      if (hit) return hit;
      return ASSET + 'body-' + f + '-white.webp';
    }
    return ASSET + 'body-' + f + '-' + (COLOR_IDS.indexOf(paint) >= 0 ? paint : 'blue') + '.webp';
  }

  /* ── 도장 마스크 ─────────────────────────────────
     흰 차체와 파랑 차체를 1000×574 로 줄여 픽셀을 비교해 '도장이 칠해진 부분'만 골라 둔다.
     · 비교는 1000×574 에서만 한다(차체 그림이 2배라도 230만 픽셀 루프를 돌지 않게).
     · 96줄씩 나눠 setTimeout 으로 돌려 페이지가 뜨는 동안 메인 스레드를 잡지 않는다.
     · 경계는 diff 10~34 를 smoothstep 으로 이어 붙이고 한 번 부드럽게 해 거칠게 뭉치지 않게.
     결과는 차체별로 한 번만 만들어 캐시한다(색만 바꿀 때 다시 계산하지 않는다). */
  var maskCache = {}, maskWait = {};
  function bodyMask(frame, cb) {
    var f = FRAMES[frame] ? frame : 'patrol';
    if (maskCache[f]) { if (cb) cb(maskCache[f]); return; }
    if (maskWait[f]) { if (cb) maskWait[f].push(cb); return; }
    maskWait[f] = cb ? [cb] : [];
    function finish() {
      var jobs = maskWait[f] || [];
      maskWait[f] = null;
      jobs.forEach(function (j) { try { j(maskCache[f]); } catch (e) {} });
    }
    var MW = 1000, MH = 574;
    var white = new Image(), blue = new Image(), left = 2;
    function done() {
      if (--left) return;
      try {
        var cw = document.createElement('canvas'); cw.width = MW; cw.height = MH;
        var g1 = cw.getContext('2d'); g1.drawImage(white, 0, 0, MW, MH);
        var cb2 = document.createElement('canvas'); cb2.width = MW; cb2.height = MH;
        var g2 = cb2.getContext('2d'); g2.drawImage(blue, 0, 0, MW, MH);
        var d1 = g1.getImageData(0, 0, MW, MH), d2 = g2.getImageData(0, 0, MW, MH);
        var p1 = d1.data, p2 = d2.data;
        var out = g1.createImageData(MW, MH), po = out.data;
        var y = 0, ROWS = 96;
        function chunk() {
          var end = y + ROWS < MH ? y + ROWS : MH;
          for (; y < end; y++) {
            var s = y * MW * 4;
            for (var i = s; i < s + MW * 4; i += 4) {
              var m = 0;
              if (p1[i + 3] > 8) {
                var diff = Math.max(Math.abs(p1[i] - p2[i]), Math.abs(p1[i + 1] - p2[i + 1]), Math.abs(p1[i + 2] - p2[i + 2]));
                var t = (diff - 10) / 24;
                if (t > 0) { t = t > 1 ? 1 : t; m = t * t * (3 - 2 * t); }
              }
              po[i] = 255; po[i + 1] = 255; po[i + 2] = 255; po[i + 3] = (m * 255) | 0;
            }
          }
          if (y < MH) { setTimeout(chunk, 0); return; }
          g1.putImageData(out, 0, 0);
          try {
            var sm = document.createElement('canvas');
            sm.width = MW / 2; sm.height = MH / 2;
            sm.getContext('2d').drawImage(cw, 0, 0, MW / 2, MH / 2);
            var cw2 = document.createElement('canvas'); cw2.width = MW; cw2.height = MH;
            cw2.getContext('2d').drawImage(sm, 0, 0, MW, MH);
            maskCache[f] = cw2;
          } catch (e2) { maskCache[f] = cw; }
          finish();
        }
        setTimeout(chunk, 0);
      } catch (e) {
        maskCache[f] = null;
        finish();
      }
    }
    white.onload = done; white.onerror = done;
    blue.onload = done; blue.onerror = done;
    white.src = ASSET + 'body-' + f + '-white.webp';
    blue.src = ASSET + 'body-' + f + '-blue.webp';
  }

  /* 마스크를 써서 차체 그림을 다시 그린다. 결과는 원본 해상도(2000×1148) 그대로.
     그림 위에 그리는 일만 해서 픽셀 루프가 없다 — 태블릿에서도 화면이 멈추지 않는다. */
  function paintJob(key, frame, cb, paintFn) {
    var f = FRAMES[frame] ? frame : 'patrol';
    if (tintCache[key]) return;               /* 이미 만든 그림이 있다 */
    if (tintBusy[key]) { if (cb) TINT_CB.push({ key: key, cb: cb }); return; }
    tintBusy[key] = true;
    if (cb) TINT_CB.push({ key: key, cb: cb });
    bodyMask(f, function (mask) {
      if (!mask) {
        tintBusy[key] = false;
        var none = TINT_CB.filter(function (j) { return j.key === key; });
        TINT_CB = TINT_CB.filter(function (j) { return j.key !== key; });
        none.forEach(function (j) { try { j.cb(null); } catch (e) {} });
        return;
      }
      var white = new Image();
      white.onload = white.onerror = function () {
        var url = null;
        try {
          if (!white.naturalWidth) throw new Error('no image');
          var W = white.naturalWidth, H = white.naturalHeight;
          var cw = document.createElement('canvas'); cw.width = W; cw.height = H;
          var g = cw.getContext('2d');
          g.drawImage(white, 0, 0, W, H);
          paintFn(g, white, mask, W, H);
          url = cw.toDataURL('image/webp', 0.92);
          if (!url || url.indexOf('data:image/webp') !== 0) url = cw.toDataURL('image/png');
        } catch (e) { url = null; }
        if (url) tintCache[key] = url;
        tintBusy[key] = false;
        var jobs = TINT_CB.filter(function (j) { return j.key === key; });
        TINT_CB = TINT_CB.filter(function (j) { return j.key !== key; });
        jobs.forEach(function (j) { try { j.cb(url); } catch (e) {} });
      };
      white.src = ASSET + 'body-' + f + '-white.webp';
    });
  }

  /* '없음': 도장이 칠해진 부분만 alpha 를 낮춰 유리처럼 비치게 한다 */
  function ensureClearBody(frame, cb) {
    var f = FRAMES[frame] ? frame : 'patrol';
    paintJob(f + '|@none', f, cb, function (g, white, mask, W, H) {
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 1 - CLEAR_BODY_ALPHA;
      g.drawImage(mask, 0, 0, W, H);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    });
  }
  /* 예전 RGB 색(저장값에만 남아 있을 수 있다) — 도장 부분에만 색을 곱한다 */
  function ensureTinted(frame, hex, cb) {
    var f = FRAMES[frame] ? frame : 'patrol';
    var key = f + '|' + String(hex).toLowerCase();
    paintJob(key, f, cb, function (g, white, mask, W, H) {
      var lay = document.createElement('canvas'); lay.width = W; lay.height = H;
      var lg = lay.getContext('2d');
      lg.drawImage(white, 0, 0, W, H);
      lg.globalCompositeOperation = 'multiply';
      lg.fillStyle = hex;
      lg.fillRect(0, 0, W, H);
      lg.globalCompositeOperation = 'destination-in';
      lg.drawImage(mask, 0, 0, W, H);
      lg.globalCompositeOperation = 'source-over';
      g.drawImage(lay, 0, 0);
    });
  }
  /* '무지개색': 도장 부분에만 빨-주-노-초-파-남-보 그라데이션을 곱한다(그림이 없을 때 쓰는 대비책) */
  function ensureRainbowBody(frame, cb) {
    var f = FRAMES[frame] ? frame : 'patrol';
    paintJob(f + '|@rainbow', f, cb, function (g, white, mask, W, H) {
      var lay = document.createElement('canvas'); lay.width = W; lay.height = H;
      var lg = lay.getContext('2d');
      lg.drawImage(white, 0, 0, W, H);
      lg.globalCompositeOperation = 'multiply';
      var grd = lg.createLinearGradient(0, H * 0.18, W, H * 0.82);
      ['#ff2d2d', '#ff8c00', '#ffd400', '#43d94b', '#00b7ff', '#2a4bff', '#9628eb'].forEach(function (c, i) {
        grd.addColorStop(i / 6, c);
      });
      lg.fillStyle = grd;
      lg.fillRect(0, 0, W, H);
      lg.globalCompositeOperation = 'destination-in';
      lg.drawImage(mask, 0, 0, W, H);
      lg.globalCompositeOperation = 'source-over';
      g.drawImage(lay, 0, 0);
    });
  }

  function assetOf(cat, value) {
    if (cat === 'accRoof' || cat === 'accRear') return 'accessory-' + value + '.webp';
    return (cat === 'paint' ? 'paint-' : cat + '-') + value + '.webp';
  }
  /* 바퀴 그림: 카드·기본은 은색(wheels-<모양>.webp), 색을 고르면 허브만 칠한 그림 */
  var WHEEL_IDS = ['standard', 'sport', 'offroad', 'swat', 'thunder', 'turbo', 'monster', 'neon', 'gold'];
  function wheelSrc(id, paint) {
    var w = WHEEL_IDS.indexOf(id) >= 0 ? id : 'standard';
    var p = paint !== undefined ? paint : ((extra.car && extra.car.wheelPaint) || PAINT_NONE);
    if (p === PAINT_NONE || !isPaintId(p)) return ASSET + 'wheels-' + w + '.webp';
    return ASSET + 'wheels-' + w + '-' + p + '.webp';
  }
  function frameOf() {
    /* 차체를 미리보기 중이면 기하학(바퀴·지붕·경광등 자리, 바닥선)도 미리보기
       프레임을 기준으로 계산한다. 미리보기 차체 그림 위에 장착 중인 차체의
       좌표가 얹히면 위치가 어긋나 보였기 때문이다. */
    var p = extra.car && extra.car.preview;
    if (p && p.type === 'frame' && FRAMES[p.value]) return p.value;
    var f = (extra.car && extra.car.frame) || 'patrol';
    return FRAMES[f] ? f : 'patrol';
  }
  function placeStyle(cat, value, slot) {
    var f = frameOf(), F = FRAMES[f];
    if (cat === 'wheels') {
      if (!F.wheels) return '';
      var A = slot === 'front' ? F.wheels.front : F.wheels.rear;
      /* A.r 은 '타이어 바깥 반지름'. 그림 폭 = (2r×배율) / 타이어 비율 → 타이어 지름이 정확히 2r */
      var w = A.r * 2 * (WHEEL_GROW[value] || 1) / (WHEEL_TIRE_W[value] || 0.97);
      return 'left:' + pctX(f, A.cx - w / 2) + ';width:' + pctW(f, w) + ';top:' + pctY(f, A.cy) + ';transform:translateY(-50%);';
    }
    if (cat === 'light') {
      if (!F.light) return '';
      var wl = Math.round((LIGHT_W[value] || 166) * (F.scale || 1));
      /* 2026-12-08 · 늘 -4도로 기울여 붙이던 것을 뺐다. 그림 자체가 곧은데 기울여서
         '삐뚤다'는 지적을 받았다. 차체별로 기울여야 하면 F.light.rot 에 넣는다. */
      var lrot = F.light.rot || 0;
      return 'left:' + pctX(f, F.light.cx - wl / 2) + ';width:' + pctW(f, wl) + ';bottom:' + bottomOf(f, F.light.by) + ';'
        + (lrot ? 'transform:rotate(' + lrot + 'deg);' : '');
    }
    if (cat === 'accRoof' || cat === 'accRear') {
      var G = (GEAR[cat] || {})[value];
      var A2 = (G && G.at && G.at[f]) || (cat === 'accRoof' ? F.roof : F.rear);
      if (!A2 || !G) return '';
      var w2 = Math.round(G.w * (F.scale || 1));
      /* 2026-12-08 · 지붕 폭보다 넓은 장비(프로펠러 280 등)는 지붕 밖 허공에 뜬다.
         지붕에 앉을 수 있는 구간(x0~x1) 안으로 가운데를 당겨 준다. */
      var gx = A2.cx;
      if (A2.x0 != null && A2.x1 != null) gx = Math.min(Math.max(gx, A2.x0 + w2 / 2), A2.x1 - w2 / 2);
      var tr = (G.rot ? 'rotate(' + G.rot + 'deg)' : '') + (G.flip ? ' scaleX(-1)' : '');
      return 'left:' + pctX(f, gx - w2 / 2) + ';width:' + pctW(f, w2) + ';bottom:' + bottomOf(f, A2.by) + ';' + (tr ? 'transform:' + tr + ';' : '');
    }
    return '';
  }
  function layerEl(cat, slot) {
    if (cat === 'wheels') return document.querySelector('.v2-stage .v2-lay[data-part="wheels"][data-slot="' + slot + '"]');
    return document.querySelector('.v2-stage .v2-lay[data-part="' + cat + '"]');
  }
  function paintLayer(el, cat, value, slot) {
    var img = el.querySelector('img');
    var style = placeStyle(cat, value, slot);
    if (value === 'none' || !style) { el.hidden = true; el.style.display = 'none'; return; }
    el.hidden = false;
    el.setAttribute('style', style + 'display:block;');
    var src = cat === 'wheels' ? wheelSrc(value) : ASSET + assetOf(cat, value);
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }
  function sceneMarkup(scene) {
    var id = SCENE_IDS.indexOf(scene) >= 0 ? scene : 'base';
    return '<img class="v2-scene-img" src="' + ASSET + 'scene-' + id + '.webp" alt="" draggable="false">';
  }
  var SCENE_IDS = ['base', 'police', 'road', 'night', 'forest', 'ocean', 'hq', 'nightcity', 'space'];
  var CREW_IDS = ['dorae', 'robot', 'block', 'fairy', 'cop', 'lulu', 'bbobbo'];
  function crewSrc(crew) {
    return CREW_IDS.indexOf(crew) >= 0 ? ASSET + 'crew-' + crew + '.webp' : '';
  }
  /* 대원 자리(box)는 옛 1377×790 무대 기준 %로 적혀 있다.
     지금 무대가 더 크든 작든 그림 안 같은 자리에 앉도록 그림 픽셀 → 지금 무대 %로 다시 바꾼다. */
  var LEGACY_W = 1377, LEGACY_H = 790;
  var HERO_SPECIAL_IMG = { w: 1353, h: 857 };
  function legacyBoxToImg(box, im) {
    var k = Math.min(LEGACY_W / im.w, LEGACY_H / im.h);
    var ox = (LEGACY_W - im.w * k) / 2, oy = (LEGACY_H - im.h * k) / 2;
    return {
      x: (box.left / 100 * LEGACY_W - ox) / k,
      y: (box.top / 100 * LEGACY_H - oy) / k,
      w: (box.width / 100 * LEGACY_W) / k,
      h: (box.height / 100 * LEGACY_H) / k
    };
  }
  function crewBoxMarkup(crew, box, fname, boxIm) {
    var src = crewSrc(crew);
    if (!src || !box) return '';
    var im = boxIm || imgOf(fname || frameOf());
    var r = legacyBoxToImg(box, im);
    return '<div class="v2-cabin" data-crew="' + crew + '" style="left:' + pctXIm(im, r.x) + ';top:' + pctYIm(im, r.y) + ';width:' + pctWIm(im, r.w) + ';height:' + pctHIm(im, r.h) + '">'
      + '<img src="' + src + '" alt="" draggable="false" style="width:' + box.zoom + '%;margin-top:' + box.shift + '%">'
      + '</div>';
  }
  function crewStandMarkup(crew) {
    var src = crewSrc(crew);
    if (!src) return '';
    return '<div class="v2-companion" data-crew="' + crew + '"><img src="' + src + '" alt="" draggable="false"></div>';
  }
  var MODEL_CABIN = { special: { left: 43.7, top: 25.8, width: 10.3, height: 17.2, zoom: 108, shift: -4 } };
  function modelLabel(model) {
    if (!model || model === 'patrol') return '';
    return T('kid.garage.model.' + model, '');
  }
  function heroSrc(model) {
    if (model === 'special') return ASSET + 'police-special.webp';
    if (model === 'ladder') return ASSET + 'police-ladder.webp';
    if (model === 'robot') return ASSET + 'police-robot.webp';
    return '';
  }
  /* 2026-12-18(C-3) · 그림이 없는 차종은 <img> 를 아예 그리지 않는다.
     src="" 는 브라우저가 현재 페이지를 그림으로 다시 받아 오는 헛요청을 만든다. */
  function heroImgMarkup(model) {
    var src = heroSrc(model);
    return src ? '<img class="v2-stage-hero-img" src="' + src + '" alt="">' : '';
  }
  var modelLast = 'patrol';
  function evolveFlash(stage) {
    if (!stage) return;
    stage.classList.remove('is-evolve');
    void stage.offsetWidth;
    stage.classList.add('is-evolve');
    window.setTimeout(function () { stage.classList.remove('is-evolve'); }, 1000);
  }
  function renderStage() {
    var s = shownCar();
    var stage = document.getElementById('v2Stage');
    var model = s.police || 'patrol';
    var fname = FRAMES[s.frame] ? s.frame : 'patrol';
    var F = FRAMES[fname];
    if (stage) {
      stage.setAttribute('data-scene', s.scene || 'base');
      stage.setAttribute('data-police', model);
      stage.setAttribute('data-frame', fname);
      stage.setAttribute('data-paint', s.paint || 'blue');
      stage.setAttribute('data-baked', F.wheels && F.baked && F.baked.wheels ? '1' : '0');
    }
    var sceneImg = stage && stage.querySelector ? stage.querySelector('.v2-scene-img') : null;
    if (sceneImg) {
      var ssrc = ASSET + 'scene-' + (SCENE_IDS.indexOf(s.scene) >= 0 ? s.scene : 'base') + '.webp';
      if (sceneImg.getAttribute('src') !== ssrc) sceneImg.setAttribute('src', ssrc);
    }
    var body = document.getElementById('v2BodyLayer');
    if (body) {
      var cc = (extra.car && extra.car.customColor) || '';
      var src = bodySrc(fname, s.paint, cc);
      if (body.getAttribute('src') !== src) body.setAttribute('src', src);
      /* 2026-12-23 · 차체 이름에 맞는 대체 텍스트 (소방차인데 '순찰차'로 남지 않게) */
      var fIt = carItem('frame', fname);
      var fLabel = fIt ? fIt.label : T('kid.garage.frameLabel', '자동차');
      var altTxt = T('kid.garage.stageAlt', '{name} 출동 차량', { name: fLabel });
      if (body.getAttribute('alt') !== altTxt) body.setAttribute('alt', altTxt);
      /* 2026-12-10 · 차체 그림을 boxOfIm 이 계산한 상자(left/top/width/height)에 그대로 그린다.
         바퀴 밑동이 무대 높이 88%(바닥선)에 닿고, 화면 비율(가로·세로)이 달라도 같은 식으로 앉는다.
         object-position 으로 미는 예전 방식은 그림과 무대 비율이 같을 때 아무 효과가 없었다. */
      if (stage) {
        var im0 = imgOf(fname), b0 = boxOfIm(im0), m0 = geomBox();
        body.style.left = pct(b0.ox, m0.w);
        body.style.top = pct(b0.oy, m0.h);
        body.style.width = pct(im0.w * b0.k, m0.w);
        body.style.height = pct(im0.h * b0.k, m0.h);
        body.style.objectFit = 'fill';
        stage.style.setProperty('--v2-gy', (V2_GROUND_Y * 100).toFixed(2));
      }
      if (s.paint === 'custom' && cc) {
        ensureTinted(fname, cc, function () { renderStage(); renderParts(true); renderHomeCar(); });
      }
      /* 2026-12-09 · '없음'·'무지개'는 미리 만든 그림(body-<차>-clear/rainbow.webp)을 바로 쓴다.
         그림을 못 찾았을 때만 그 자리에서 캔버스로 만드는 예전 길로 돌아간다. */
      body.onerror = function () {
        if (s.paint === PAINT_NONE) ensureClearBody(fname, function (u) { if (u) renderStage(); });
        else if (s.paint === PAINT_RAINBOW) ensureRainbowBody(fname, function (u) { if (u) renderStage(); });
      };
    }
    ['rear', 'front'].forEach(function (slot) {
      var el = layerEl('wheels', slot);
      if (!el) return;
      if (!F.wheels) { el.hidden = true; el.style.display = 'none'; return; }
      paintLayer(el, 'wheels', s.wheels, slot);
    });
    ['accRoof', 'light'].forEach(function (cat) {
      var el = layerEl(cat);
      if (!el) return;
      paintLayer(el, cat, s[cat], null);
    });
    /* 반투명 드롭 존 위치 */
    positionZones(F, s);
    var rider = document.getElementById('v2CrewRider');
    if (rider) {
      /* 변신 차량은 차체와 상관없이 그 차의 창문에 앉힌다(로봇·사다리차는 옆에 선다) */
      var stand = model === 'robot' || model === 'ladder' || (model === 'patrol' && !F.cabin);
      var box = model === 'special' ? MODEL_CABIN.special : (model === 'patrol' ? F.cabin : null);
      var boxIm = model === 'special' ? HERO_SPECIAL_IMG : null;
      var crewHtml = stand ? crewStandMarkup(s.crew) : crewBoxMarkup(s.crew, box, fname, boxIm);
      var m = stageSize();
      var crewKey = model + '|' + fname + '|' + s.crew + '|' + Math.round(m.w) + 'x' + Math.round(m.h);
      if (rider.dataset.key !== crewKey) {
        rider.dataset.key = crewKey;
        rider.innerHTML = crewHtml;
      }
    }
    var hero = document.getElementById('v2HeroImg');
    if (hero) {
      var hs = heroSrc(model);
      if (hs) { if (hero.getAttribute('src') !== hs) hero.setAttribute('src', hs); }
      else if (hero.hasAttribute('src')) hero.removeAttribute('src');   /* 빈 그림으로 되돌릴 때는 속성을 지운다(C-3) */
    }
    var badge = document.getElementById('v2StageBadge');
    if (badge) badge.textContent = modelLabel(model);
    if (model !== modelLast) {
      if (model !== 'patrol') evolveFlash(stage);
      modelLast = model;
    }
    var bal = document.getElementById('v2CouponBalance');
    if (bal) bal.textContent = '🎟️ ' + T('kid.garage.couponCount', '소원 쿠폰 {n}장', { n: ticketBalance() });
    ['wheels', 'accRoof', 'light'].forEach(function (cat) {
      var nodes = document.querySelectorAll('.v2-zone[data-zone="' + cat + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('is-empty', s[cat] === 'none');
    });
    renderHomeCar();
    renderAction();
    renderSteps();
  }
  function positionZones(F, s) {
    var f = frameOf();
    if (F.wheels) {
      [['rear', F.wheels.rear], ['front', F.wheels.front]].forEach(function (p) {
        var zone = document.querySelector('.v2-zone[data-zone="wheels"][data-slot="' + p[0] + '"]');
        if (!zone) return;
        var A = p[1], w = A.r * 2 * 1.5;
        zone.style.left = pctX(f, A.cx - w / 2);
        zone.style.width = pctW(f, w);
        zone.style.top = pctY(f, A.cy - w / 2);
        zone.style.height = pctH(f, w * 0.829);
      });
    }
    var zr = document.getElementById('v2ZoneRoof');
    if (zr) {
      if (!F.roof) { zr.style.display = 'none'; }
      else { zr.style.display = ''; zr.style.left = pctX(f, F.roof.cx - 130); zr.style.width = pctW(f, 260); zr.style.top = pctY(f, F.roof.by - 150); zr.style.height = pctH(f, 165); }
    }
    var zl = document.getElementById('v2ZoneLight');
    if (zl) {
      if (!F.light) { zl.style.display = 'none'; }
      else { zl.style.display = ''; zl.style.left = pctX(f, F.light.cx - 110); zl.style.width = pctW(f, 220); zl.style.top = pctY(f, F.light.by - 80); zl.style.height = pctH(f, 105); }
    }
  }

  function renderAction() {
    var c = extra.car, p = c.preview;
    var btn = document.getElementById('v2CarAction'), reset = document.getElementById('v2CarReset');
    if (!btn) return;
    /* 2026-12-07 · 게임 차고에서는 카드를 톡 누르면 바로 붙는다.
       그래서 '장착하기' 줄은 미리보기(아직 안 가진 파츠)일 때만 보여 준다. */
    var actWrap = btn.parentNode;
    if (actWrap && actWrap.classList && actWrap.classList.contains('v2-car-actions')) {
      actWrap.hidden = !(p && carItem(p.type, p.value));
    }
    /* 변신 차량에서는 부품 미리보기가 없다. 대신 순찰차로 돌아가는 버튼을 준다. */
    if ((c.police || 'patrol') !== 'patrol' && !p) {
      btn.disabled = false;
      btn.dataset.mode = 'back';
      btn.textContent = T('kid.garage.backToPatrol', '🚓 순찰차로 돌아가 부품 붙이기');
      if (reset) reset.disabled = true;
      return;
    }
    btn.dataset.mode = 'apply';
    if (!p || !carItem(p.type, p.value)) {
      btn.disabled = true;
      btn.textContent = T('kid.garage.pickPart', '부품을 골라 차에 붙여 보세요');
      if (reset) reset.disabled = true;
      return;
    }
    var item = carItem(p.type, p.value);
    var owned = isCarItemOwned(p.type, item);
    if (owned) {
      btn.disabled = false;
      btn.textContent = '✓ ' + T('kid.garage.applyPart', '{name} 장착하기', { name: item.label });
    } else if (isLevelLocked(p.type, item)) {
      btn.disabled = true;
      btn.textContent = '🔒 ' + T('kid.garage.unlockAt', 'Lv.{lv} 달성 시 열림', { lv: item.unlockLevel });
    } else {
      btn.disabled = ticketBalance() < item.price;
      btn.textContent = '🎟️ ' + T('kid.garage.buyPart', '쿠폰 {n}장으로 구매하고 붙이기', { n: item.price });
    }
    if (reset) reset.disabled = false;
  }

  /* ── 붙이기 · 떼기 ─────────────────────────────── */
  /* 변신 단계는 '붙였어요'보다 '변신' 말이 자연스럽다 */
  function actWord(type, item) {
    if (type !== 'police') return T('kid.garage.attached', '{name}을(를) 붙였어요.', { name: item.label });
    if (item.id === 'patrol') return T('kid.garage.backPatrolMsg', '1단계 순찰차로 돌아왔어요.');
    return T('kid.garage.morphDone', '{name}로 변신했어요!', { name: item.label });
  }
  function attachPart(type, value) {
    ensureCar();
    var c = extra.car, item = carItem(type, value);
    if (!item) return;
    if (value === 'none') { detachPart(type); return; }
    if (type === 'police' && item.id !== 'patrol' && !morphOpened(item)) {
      say(T('kid.garage.morphLockMsg', 'Lv.{lv} 달성 시 {name}이(가) 열려요! 별을 모아 레벨을 올려 봐요!',
        { lv: item.unlockLevel, name: item.label }), false);
      return;
    }
    if (type !== 'police' && isLevelLocked(type, item)) {
      say(T('kid.garage.lockMsg', 'Lv.{lv} 달성 시 {name}이(가) 열려요. 별을 모아 레벨을 올려 봐요!',
        { lv: item.unlockLevel, name: item.label }), false);
      return;
    }
    if (!isCarItemOwned(type, item)) {
      /* 아직 없는 부품은 차에 미리 얹어만 보여 주고, 사는 것은 버튼으로 한 번 더 고르게 한다 */
      c.preview = { type: type, value: value };
      saveExtra(); renderStage(); renderParts(true);
      if (item.price > ticketBalance()) {
        say(T('kid.garage.needCoupon', '쿠폰이 {n}장 필요해요. 지금은 {have}장이 있어요.', { n: item.price, have: ticketBalance() }), false);
      } else {
        say(T('kid.garage.previewMsg', '미리보기예요. 쿠폰 {n}장으로 붙일 수 있어요.', { n: item.price }), false);
        var b = document.getElementById('v2CarAction');
        if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
      }
      return;
    }
    c.preview = null;
    var same = c[type] === value;
    c[type] = value;
    /* 아이가 직접 고른 배경 — 기본값 이행에서 건드리지 않는다 */
    if (type === 'scene') c.scenePicked = true;
    /* 아이가 직접 고른 도색 — 기본값 이행(migrateCar)이 파랑을 지우지 않게 한다 */
    if (type === 'paint') c.paintPicked = true;
    /* 지붕 위에는 하나만 — 경광등을 고르면 지붕 장비를, 지붕 장비를 고르면 경광등을 내린다 */
    if (type === 'light') c.accRoof = 'none';
    if (type === 'accRoof') c.light = 'none';
    if (type === 'police') markMorphOpen(item.id);
    saveExtra(); renderStage(); renderParts(true);
    if (!same) {
      clack(false);
      if (type === 'wheels') { pop('wheels'); } else if (type === 'police') { /* 무대 전체가 바뀐다 */ } else pop(type);
      say(T('kid.garage.click', '착! ', 'Click! ') + actWord(type, item), true);
    } else {
      say(T('kid.garage.alreadyOn', '{name}은(는) 이미 붙어 있어요.', { name: item.label }));
    }
  }
  function detachPart(type) {
    ensureCar();
    var c = extra.car;
    if (type === 'paint' || type === 'frame') return;
    if (type === 'light' || type === 'accRoof') { c.light = 'none'; c.accRoof = 'none'; }
    if (c.preview && c.preview.type === type) { c.preview = null; saveExtra(); renderStage(); renderParts(true); say(T('kid.garage.previewCancel', '미리보기를 취소했어요.')); return; }
    if (c[type] === 'none') return;
    c[type] = 'none';
    saveExtra(); renderStage(); renderParts(true);
    clack(true);
    say(T('kid.garage.detached', '뗐어요. 다른 파츠로 바꿔 붙일 수 있어요.'));
  }
  function applyCarSelection() {
    ensureCar();
    var c = extra.car, p = c.preview;
    if (!p) return;
    var item = carItem(p.type, p.value);
    if (!item) return;
    if (isLevelLocked(p.type, item)) {
      say(T('kid.garage.lockMsg', 'Lv.{lv} 달성 시 {name}이(가) 열려요. 별을 모아 레벨을 올려 봐요!',
        { lv: item.unlockLevel, name: item.label }), false);
      return;
    }
    if (isCarItemOwned(p.type, item)) {
      c.preview = null;
      if (c[p.type] !== item.id) { c[p.type] = item.id; }
      if (p.type === 'paint') c.paintPicked = true;   /* 미리보기로 고른 파랑도 직접 고른 값이다 */
      if (p.type === 'light') c.accRoof = 'none';
      if (p.type === 'accRoof') c.light = 'none';
      saveExtra(); renderStage(); renderParts(true);
      clack(false);
      if (p.type !== 'paint' && p.type !== 'frame') pop(p.type === 'wheels' ? 'wheels' : p.type);
      say(T('kid.garage.click', '착! ', 'Click! ') + T('kid.garage.attached', '{name}을(를) 붙였어요.', { name: item.label }), true);
      return;
    }
    if (ticketBalance() < item.price) { say(T('kid.garage.noCoupon', '쿠폰이 모자라요.'), false); return; }
    var result = window.__byeol && window.__byeol.spendTickets ? window.__byeol.spendTickets(item.price) : { ok: false };
    if (!result || !result.ok) { renderStage(); return; }
    var key = p.type + ':' + item.id;
    if (c.owned.indexOf(key) < 0) c.owned.push(key);
    c[p.type] = item.id; c.preview = null;
    if (p.type === 'paint') c.paintPicked = true;   /* 쿠폰으로 얻어 붙인 파랑도 직접 고른 값이다 */
    if (p.type === 'light') c.accRoof = 'none';
    if (p.type === 'accRoof') c.light = 'none';
    if (p.type === 'police') markMorphOpen(item.id);
    saveExtra(); renderStage(); renderParts(true);
    clack(false);
    if (p.type !== 'paint' && p.type !== 'frame') pop(p.type === 'wheels' ? 'wheels' : p.type);
    say('🎉 ' + T('kid.garage.got', '{name}을(를) 얻어서 내 차에 붙였어요!', { name: item.label }), true);
  }

  /* ── 파츠 보관함 ───────────────────────────────── */
  var CAT_LABEL = { frame: '차체', paint: '색상', wheels: '바퀴', light: '경광등', accessory: '장비', crew: '대원', scene: '배경' };
  var CAT_ICON = { frame: '🚙', paint: '🎨', wheels: '🛞', light: '🚨', accessory: '🧰', crew: '🧑‍🚒', scene: '🌄' };
  var CAT_ORDER = ['frame', 'crew', 'accessory', 'wheels', 'scene'];
  var CAT_KEY = { frame: 'kid.garage.catFrame', paint: 'kid.garage.catPaint', wheels: 'kid.garage.catWheels',
    light: 'kid.garage.catLight', accessory: 'kid.garage.catGear', crew: 'kid.garage.catCrew', scene: 'kid.garage.catScene' };
  function catName(cat) { return T(CAT_KEY[cat] || cat, CAT_LABEL[cat] || cat); }
  /* 보관함 한 칸에 보여 줄 목록 (장비는 지붕·뒤를 한 줄로) */
  function listOf(tab) {
    if (tab !== 'accessory') return (carOptions()[tab] || []).map(function (it) { return { slot: tab, it: it }; });
    /* 2026-12-08 · 지붕 위 한 자리를 경광등과 지붕 장비가 나눠 쓴다(한 번에 하나만).
       그래서 장비 칸 목록은 [장비 빼기] + 경광등들 + 지붕 장비들 한 줄이다. */
    var out = [{ slot: 'light', it: { id: 'none', label: T('kid.garage.gearNone', '장비 빼기'), price: 0, icon: '⭕', unlockLevel: 1 } }];
    (carOptions().light || []).forEach(function (it) { if (it.id !== 'none') out.push({ slot: 'light', it: it }); });
    (carOptions().accRoof || []).forEach(function (it) { if (it.id !== 'none') out.push({ slot: 'accRoof', it: it }); });
    return out;
  }
  var COLORS = { blue: '#2b6ee0', red: '#e0303c', yellow: '#f7c024', mint: '#43d6b5',
    black: '#2a2c33', white: '#f2f2f5', purple: '#8a5de8', pink: '#f79ab6' };
  function partPic(tab, slot, it, paintNow) {
    if (tab === 'paint') {
      if (it.id === PAINT_RAINBOW) {
        return '<span class="v2-swatch"><i style="background:conic-gradient(from 210deg,#ff3b30,#ff9500,#ffd60a,#34c759,#32ade6,#2a4bff,#8a2be2,#ff2d9b,#ff3b30)"></i></span>';
      }
      return '<span class="v2-swatch"><i style="background:' + (COLORS[it.id] || '#ccc') + '"></i></span>';
    }
    if (tab === 'frame') {
      /* 2026-12-09 · 차체(차종) 버튼 그림은 지금 칠한 색과 상관없이 늘 흰 차로 고정한다 */
      return '<img class="v2-thumb-contain" src="' + ASSET + 'body-' + (FRAMES[it.id] ? it.id : 'patrol') + '-white.webp" alt="" draggable="false">';
    }
    if (tab === 'crew') {
      return '<img class="v2-thumb-crew" src="' + ASSET + 'crew-' + it.id + '.webp" alt="" draggable="false">';
    }
    if (tab === 'scene') {
      return '<img class="v2-thumb-cover" src="' + ASSET + 'scene-' + it.id + '.webp" alt="" draggable="false">';
    }
    if (tab === 'police') {
      return '<img class="v2-thumb-contain" src="' + thumb('police', it.id) + '" alt="" draggable="false">';
    }
    return '<img src="' + ASSET + assetOf(slot, it.id) + '" alt="" draggable="false">';
  }
  function renderParts(force) {
    var list = document.getElementById('v2PartList');
    var cats = document.getElementById('v2Cats');
    if (!list || !cats) return;
    var tab = extra.garageTab && CAT_LABEL[extra.garageTab] ? extra.garageTab : 'frame';
    if (tab === 'police') tab = 'frame';
    var stageEl = document.getElementById('v2Stage');
    if (stageEl) stageEl.setAttribute('data-cat', tab);
    ensureCar();
    var s = equippedCar(), p = extra.car.preview;
    var shown = shownCar();
    var rows = listOf(tab);
    var sig = tab + '|' + (s.police || 'patrol') + '|' + s.frame + '|' + s.paint + '|' + extra.car.owned.join(',') + '|' +
      JSON.stringify(s) + '|' + (p ? p.type + ':' + p.value : '') + '|' + ticketBalance() + '|lv' + maxLevel() +
      '|' + (window.ByeolI18n ? window.ByeolI18n.getLang() : 'ko');
    if (cats.dataset.sig !== tab + '|' + (window.ByeolI18n ? window.ByeolI18n.getLang() : 'ko')) {
      cats.innerHTML = CAT_ORDER.map(function (cat) {
        return '<button type="button" class="v2-cat' + (cat === tab ? ' on' : '') + '" data-cat="' + cat + '"><span aria-hidden="true">' + CAT_ICON[cat] + '</span>' + esc(catName(cat)) + '</button>';
      }).join('');
      cats.dataset.sig = tab + '|' + (window.ByeolI18n ? window.ByeolI18n.getLang() : 'ko');
    }
    if (!force && list.dataset.sig === sig) return;
    list.dataset.sig = sig;

    var model = s.police || 'patrol';
    var partTabs = { frame: 1, paint: 1, wheels: 1, light: 1, accRoof: 1, accRear: 1, accessory: 1 };
    /* 변신 차량(2~4단계)은 차체·바퀴·장비를 붙이는 무대가 아니다. 순찰차로 돌아가라고 알려 준다. */
    if (model !== 'patrol' && partTabs[tab]) {
      list.classList.add('is-note');
      list.innerHTML = '<button type="button" class="v2-hero-note" data-jump="morph">'
        + '<b>' + esc(modelLabel(model) || T('kid.garage.morphCar', '변신 자동차')) + '</b>'
        + '<span>' + esc(T('kid.garage.morphOnlyPatrol', '차체·바퀴·장비는 1단계 순찰차에서 붙이고 뗄 수 있어요.')) + '</span>'
        + '<em>' + esc(T('kid.garage.morphGoBack', '순찰차로 바꾸기 ›')) + '</em>'
        + '</button>';
      return;
    }
    list.classList.remove('is-note');
    /* 헬기: 바퀴·장비·경광등 자리가 없다 — 알려 주기만 한다 */
    var F = FRAMES[s.frame] || FRAMES.patrol;
    var noSlot = (tab === 'wheels' && !F.wheels) || (tab === 'accessory' && !F.roof && !F.light);
    if (noSlot) {
      var what = tab === 'wheels' ? T('kid.garage.wheels', '바퀴') : tab === 'light' ? T('kid.garage.light', '경광등') : T('kid.garage.accessory', '장비');
      list.classList.add('is-note');
      list.innerHTML = '<button type="button" class="v2-hero-note" data-jump="frame">'
        + '<b>' + esc(T('kid.garage.noSlotTitle', '{name}에는 {what}를 달 자리가 없어요', { name: carItem('frame', s.frame) ? carItem('frame', s.frame).label : '', what: what })) + '</b>'
        + '<span>' + esc(T('kid.garage.noSlotBody', '차체에서 다른 차를 골라 보세요.')) + '</span>'
        + '<em>' + esc(T('kid.garage.pickFrame', '차체에서 차 고르기 ›')) + '</em>'
        + '</button>';
      return;
    }
    list.innerHTML = rows.map(function (row) {
      var slot = row.slot, item = row.it;
      var owned = isCarItemOwned(slot, item);
      var on = (slot === 'light' && item.id === 'none')
        ? (shown.light === 'none' && shown.accRoof === 'none')
        : shown[slot] === item.id;
      var previewing = p && p.type === slot && p.value === item.id;
      var lvLock = !owned && maxLevel() < (Number(item.unlockLevel) || 1);
      var noneTxt = T('kid.garage.noneBadge', '없음');
      var badge = owned ? (on ? (item.id === 'none' ? noneTxt : T('kid.garage.onBadge', '장착')) : T('kid.garage.ownBadge', '보유'))
        : (lvLock ? ('🔒 ' + T('kid.garage.lvShort', 'Lv.{lv}', { lv: item.unlockLevel })) : ('🎟️ ' + item.price));
      var badgeClass = owned ? (on ? (item.id === 'none' ? 'is-none' : 'is-on') : 'is-own') : (lvLock ? 'is-lvlock' : 'is-locked');
      var pic = item.id === 'none'
        ? '<span class="v2-none" aria-hidden="true">∅</span>'
        : partPic(tab, slot, item, s.paint);
      return '<button type="button" class="v2-part-card' + (on ? ' on' : '') + (owned ? '' : ' locked') + (lvLock ? ' lv-lock' : '') + '" data-type="' + slot + '" data-value="' + item.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc(item.label) + '">'
        + '<span class="v2-pc-img">' + pic + '</span>'
        + '<b>' + esc(item.label) + '</b>'
        + '<i class="v2-pc-badge ' + badgeClass + '">' + (previewing ? T('kid.garage.previewBadge', '미리보기') : badge) + '</i>'
        + '</button>';
    }).join('');
    if (isGarageFsOpen()) requestAnimationFrame(centerDockCard);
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
    else if (cfg.type === 'police') ghostSrc = thumb('police', cfg.value);
    else if (cfg.type === 'frame') ghostSrc = ASSET + 'body-' + (FRAMES[cfg.value] ? cfg.value : 'patrol') + '-white.webp';
    else if (cfg.type === 'paint') ghostSrc = '';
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
        window.setTimeout(function () { lay.classList.remove('is-pop'); }, 480);
        extra.garageTab = (cfg.type === 'accRoof' || cfg.type === 'accRear') ? 'accessory' : cfg.type;
        saveExtra();
        renderParts(true);
        return;
      }
      /* 톡 누르기 = 드래그와 똑같이 붙이기/미리보기 */
      zonesFor(cfg.type, true);
      window.setTimeout(function () { zonesFor(cfg.type, false); }, 620);
      attachPart(cfg.type, cfg.value);
      return;
    }
    if (!inside) {
      if (cfg.el && cfg.type !== 'paint' && cfg.type !== 'frame') { detachPart(cfg.type); }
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
     순찰차 → 특수 경찰차 → 사다리 구조차 → 변신 로봇.
     레벨(Lv.2~Lv.4)이 되면 열리고, 한 번 연 차는 레벨이 내려가도 계속 탈 수 있다. */
  var garageSub = 'deco';
  function morphCards() {
    var s = equippedCar();
    var cur = s.police || 'patrol';
    return carOptions().police.map(function (it) {
      var on = cur === it.id;
      var open = morphOpened(it);
      var lv = Number(it.unlockLevel) || 1;
      var state = on ? T('kid.garage.morphUsing', '사용 중')
        : (!open ? T('kid.garage.unlockAt', 'Lv.{lv} 달성 시 열림', { lv: lv }) : T('kid.garage.morphDo', '변신하기'));
      return '<button type="button" class="v2-morph-card' + (on ? ' on' : '') + (open ? '' : ' locked') + '"'
        + ' data-morph="' + it.id + '"' + (on ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>'
        + '<span class="v2-morph-art"><img src="' + thumb('police', it.id) + '" alt=""></span>'
        + '<b>' + esc(it.label) + '</b>'
        + '<span class="v2-morph-lv">Lv.' + lv + '</span>'
        + '<span class="v2-morph-state">' + esc(state) + '</span>'
        + '</button>';
    }).join('');
  }
  function renderMorph() {
    var list = document.getElementById('v2MorphList');
    if (!list) return;   /* 변신 자동차 목록은 제거됨 */
    var html = morphCards();
    if (list.innerHTML !== html) list.innerHTML = html;
  }
  function setGarageSub(name) {
    garageSub = 'deco';   /* 변신 자동차 탭 제거 — 늘 차고 꾸미기 */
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

  /* ── 게임 차고지: 스텝 · 파츠 독 · 풀스크린 (2026-12-07) ─────────
     아이가 게임처럼 한 단계씩 고른다: 차체(색까지) → 바퀴 → 장비(경광등 포함) → 대원 → 배경.
     2026-12-08 · 색상은 차체 단계의 쇼룸 색 팔레트로, 경광등은 지붕 장비와 한 칸(장비)로 합쳤다.
     차고 탭은 완성된 차를 보여 주고, [🎨 차고 꾸미기]를 누르면 이 풀스크린 창이 열린다. */
  var STEP_DEFS = [
    { tab: 'frame',     key: 'kid.garage.catFrame',  ko: '차체', icon: '🚗', icon3d: 'car' },
    { tab: 'wheels',    key: 'kid.garage.catWheels', ko: '바퀴', icon: '🛞' },
    { tab: 'accessory', key: 'kid.garage.catGear',   ko: '장비', icon: '🧰' },
    { tab: 'crew',      key: 'kid.garage.catCrew',   ko: '대원', icon: '🐶', icon3d: 'puppy' },
    { tab: 'scene',     key: 'kid.garage.catScene',  ko: '배경', icon: '🖼️' }
  ];
  function stepIndex() {
    var tab = extra.garageTab === 'police' ? 'frame' : extra.garageTab;
    for (var i = 0; i < STEP_DEFS.length; i++) if (STEP_DEFS[i].tab === tab) return i;
    return 0;
  }
  function garageFsEl() { return document.getElementById('v2GarageFs'); }
  function isGarageFsOpen() { var el = garageFsEl(); return !!(el && !el.hidden); }

  function renderSteps() {
    var box = document.getElementById('v2Steps');
    if (!box) return;
    var cur = stepIndex();
    var lang = window.ByeolI18n ? window.ByeolI18n.getLang() : 'ko';
    var sig = cur + '|' + lang;
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = STEP_DEFS.map(function (st, i) {
        var name = T(st.key, st.ko);
        return (i ? '<span class="v2-step-sep" aria-hidden="true">···</span>' : '')
          + '<button type="button" class="v2-step' + (i === cur ? ' on' : '') + (i < cur ? ' is-done' : '') + '"'
          + ' data-step="' + i + '" role="tab" aria-selected="' + (i === cur ? 'true' : 'false') + '"'
          + ' aria-label="' + (i + 1) + ' ' + esc(name) + '">'
          + '<i class="v2-step-no">' + (i + 1) + '</i>'
          + '<span class="v2-step-ico" aria-hidden="true">' + ((st.icon3d && window.ico3d) ? window.ico3d(st.icon3d) : st.icon) + '</span>'
          + '<b>' + esc(name) + '</b></button>';
      }).join('');
      requestAnimationFrame(function () { centerStepPill(); centerDockCard(); });
    }
    renderPalette();
    /* 오른쪽 패널 머리말: 지금 단계 이름 + 몇 번째/전체 */
    var dt = document.getElementById('v2DockTitle');
    var dc = document.getElementById('v2DockCount');
    if (dt) dt.textContent = T(STEP_DEFS[cur].key, STEP_DEFS[cur].ko);
    if (dc) dc.textContent = (cur + 1) + '/' + STEP_DEFS.length;
    var next = document.getElementById('v2StepNext');
    if (next) {
      var last = cur >= STEP_DEFS.length - 1;
      /* 2026-12-22 · 언어까지 서명에 넣는다 — 한국어로 먼저 그린 버튼 글이 영어로 바뀌지 않던 문제 */
      var nextSig = String(last) + '|' + lang;
      if (next.dataset.last !== nextSig) {
        next.dataset.last = nextSig;
        next.classList.toggle('is-done', last);
        next.innerHTML = last
          ? '<span aria-hidden="true">🎉</span><b>' + esc(T('kid.garage.done', '완성!')) + '</b>'
          : '<span aria-hidden="true">→</span><b>' + esc(T('kid.garage.next', '다음')) + '</b>';
      }
      next.setAttribute('aria-label', last ? T('kid.garage.doneAria', '차고 완성하고 나가기') : T('kid.garage.nextAria', '다음 단계로'));
    }
    var prev = document.getElementById('v2StepPrev');
    if (prev) {
      prev.hidden = cur === 0;
      var prevSig = 'prev|' + lang;
      if (prev.dataset.lang !== prevSig) {
        prev.dataset.lang = prevSig;
        prev.innerHTML = '<span aria-hidden="true">‹</span><b>' + esc(T('kid.garage.prev', '이전')) + '</b>';
      }
    }
    var coupon = document.getElementById('v2FsCoupon');
    if (coupon) coupon.textContent = '🎟️ ' + T('kid.garage.couponShort', '쿠폰 {n}장', { n: ticketBalance() });
  }
  function setStepTab(tab) {
    extra.garageTab = tab;
    saveExtra();
    renderSteps();
    renderParts(true);
    requestAnimationFrame(function () { centerStepPill(); centerDockCard(); });
  }
  function goStep(i) {
    if (i < 0) i = 0;
    if (i > STEP_DEFS.length - 1) i = STEP_DEFS.length - 1;
    if (i === stepIndex()) { renderParts(true); return; }
    clack(false);
    setStepTab(STEP_DEFS[i].tab);
  }
  /* ── 색 팔레트 — 차체(1단계)에서는 차 색, 바퀴(2단계)에서는 휠 색 ──
     2026-12-09 · 5×2 큰 동그라미(만 3~4세 손가락 기준). 바퀴는 '모양'만 카드에서 고르고
     색은 여기서 고른 색이 허브·림(검은 타이어 제외)에만 입혀진다. */
  function paletteTarget() {
    var i = stepIndex();
    if (i === 0) return 'paint';
    if (i === 1) return 'wheelPaint';
    return null;
  }
  function renderPalette() {
    var box = document.getElementById('v2FsPalette');
    if (!box) return;
    var target = paletteTarget();
    box.hidden = !target;
    if (!target) return;
    var s = shownCar();
    var cur = target === 'wheelPaint' ? (s.wheelPaint || PAINT_NONE) : s.paint;
    var sig = target + '|' + cur + '|' + (window.ByeolI18n ? window.ByeolI18n.getLang() : 'ko');
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    var names = { none: T('kid.garage.p.paint.none', '없음'), blue: T('kid.garage.p.paint.blue', '파랑'),
      red: T('kid.garage.p.paint.red', '빨강'), yellow: T('kid.garage.p.paint.yellow', '노랑'),
      mint: T('kid.garage.p.paint.mint', '민트'), black: T('kid.garage.p.paint.black', '검정'),
      white: T('kid.garage.p.paint.white', '하양'), purple: T('kid.garage.p.paint.purple', '보라'),
      pink: T('kid.garage.p.paint.pink', '분홍'), rainbow: T('kid.garage.p.paint.rainbow', '무지개색') };
    box.setAttribute('aria-label', target === 'wheelPaint'
      ? T('kid.garage.wheelColor', '바퀴 색') : T('kid.garage.carColor', '차 색'));
    box.innerHTML = PAINT_IDS.map(function (id) {
      var on = cur === id;
      var none = id === PAINT_NONE;
      var rainbow = id === PAINT_RAINBOW;
      return '<button type="button" class="v2-pal' + (none ? ' is-none' : '') + (rainbow ? ' is-rainbow' : '') + (on ? ' on' : '') + '" data-paint="' + id + '"'
        + ' aria-label="' + esc(names[id] || id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"'
        + (none || rainbow ? '' : ' style="background:' + (COLORS[id] || '#ccc') + '"') + '><i></i></button>';
    }).join('');
  }
  /* 팔레트에서 고른 색 — 지금 단계에 맞는 곳에 넣는다 */
  function pickPaint(id) {
    if (!isPaintId(id)) return;
    if (paletteTarget() === 'wheelPaint') setWheelPaint(id);
    else setPaint(id);
  }
  function setWheelPaint(id) {
    if (!isPaintId(id)) return;
    ensureCar();
    var c = extra.car;
    var same = c.wheelPaint === id;
    c.wheelPaint = id;
    c.preview = null;
    saveExtra();
    renderStage(); renderPalette(); renderParts(true); renderHomeCar();
    if (!same) {
      clack(false);
      if (id === PAINT_NONE) say(T('kid.garage.wheelPaint.none', '바퀴 색을 원래 은색으로 돌렸어요'), true);
      else if (id === PAINT_RAINBOW) say(T('kid.garage.wheelPaint.rainbow', '바퀴를 무지개색으로 칠했어요!'), true);
      else say(T('kid.garage.wheelPaintMsg', '바퀴를 {name}(으)로 칠했어요!', {
        name: T('kid.garage.p.paint.' + id, id)
      }), true);
    }
  }
  function setPaint(id) {
    if (!isPaintId(id)) return;
    ensureCar();
    var c = extra.car;
    var same = c.paint === id;
    c.paint = id;
    c.paintPicked = true;              /* 아이가 직접 고른 색 — 기본값 이행에서 건드리지 않는다 */
    c.preview = null;
    saveExtra(); renderStage(); renderPalette(); renderParts(true);
    if (!same) {
      clack(false);
      if (id === PAINT_NONE) {
        say(T('kid.garage.paint.none', '색을 지웠어요! 투명 차가 됐어요'), true);
      } else if (id === PAINT_RAINBOW) {
        say(T('kid.garage.paintRainbow', '무지개색으로 칠했어요!'), true);
      } else {
        var names = { blue: '파랑', red: '빨강', yellow: '노랑', mint: '민트', black: '검정', white: '하양', purple: '보라', pink: '분홍' };
        say(T('kid.garage.paintMsg', '차 색을 {name}(으)로 칠했어요!', { name: names[id] || id }), true);
      }
    }
  }
  /* 지금 단계 알약이 상단 바 가운데로 오게 (좁은 화면에서 옆으로 밀려 있을 때) */
  function centerStepPill() {
    var box = document.getElementById('v2Steps');
    if (!box) return;
    var on = box.querySelector('.v2-step.on');
    if (!on) return;
    if (box.scrollWidth <= box.clientWidth + 2) { box.scrollLeft = 0; return; }
    var br = box.getBoundingClientRect(), or = on.getBoundingClientRect();
    var left = box.scrollLeft + (or.left - br.left) - (br.width - or.width) / 2;
    try { box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); }
    catch (e) { box.scrollLeft = Math.max(0, left); }
  }
  /* 지금 고른 카드가 독 가운데로 오게 (아이가 어디를 보고 있는지 알게) */
  function centerDockCard() {
    var tray = document.getElementById('v2DockTray');
    if (!tray) return;
    var list = tray.querySelector('.v2-part-list');
    if (list) {
      /* 카드가 적게 남으면 시안처럼 독 가운데로 모은다 */
      list.classList.remove('is-short');
      if (list.scrollWidth <= tray.clientWidth - 4) list.classList.add('is-short');
    }
    /* 2026-12-09 · 폰 세로는 3열 그리드(세로 스크롤)라 가로로 밀 것이 없다 */
    if (tray.scrollWidth <= tray.clientWidth + 2) return;
    var on = tray.querySelector('.v2-part-card.on') || tray.querySelector('.v2-part-card');
    if (!on) return;
    /* offsetLeft 는 독(offsetParent) 기준이라 트레이 스크롤과 어긋난다 — 화면 좌표로 계산한다 */
    var tr = tray.getBoundingClientRect(), or = on.getBoundingClientRect();
    var left = tray.scrollLeft + (or.left - tr.left) - (tr.width - or.width) / 2;
    try { tray.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); }
    catch (e) { tray.scrollLeft = Math.max(0, left); }
  }
  function fsToast(text) {
    var box = document.getElementById('v2FsToast');
    if (!box || !text) return;
    box.textContent = text;
    box.classList.add('show');
    if (fsToast.timer) clearTimeout(fsToast.timer);
    fsToast.timer = setTimeout(function () { box.classList.remove('show'); }, 1800);
  }
  function fsConfetti() {
    var fx = document.getElementById('v2FsFx');
    if (!fx) return;
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}
    var colors = ['#ffb940', '#ff8fb1', '#8c6eff', '#4cc9a4', '#ffd34d', '#6fc3f7'];
    for (var i = 0; i < 34; i++) {
      var el = document.createElement('i');
      el.className = 'v2-cf';
      el.style.left = (3 + Math.random() * 94) + '%';
      el.style.background = colors[i % colors.length];
      el.style.width = (6 + Math.random() * 6).toFixed(0) + 'px';
      el.style.height = (10 + Math.random() * 9).toFixed(0) + 'px';
      el.style.animationDuration = (1.1 + Math.random() * 1.1).toFixed(2) + 's';
      el.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      fx.appendChild(el);
      (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 2800); })(el);
    }
  }
  function buildGarageFs() {
    if (garageFsEl()) return;
    var el = document.createElement('div');
    el.id = 'v2GarageFs';
    el.className = 'v2-fs';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '게임 차고지');
    el.innerHTML = ''
      + '<div class="v2-fs-top">'
      + '  <button type="button" class="v2-fs-close" id="v2FsClose" aria-label="차고 닫기">✕</button>'
      + '  <div class="v2-fs-steps" id="v2Steps" role="tablist" aria-label="차고 단계"></div>'
      + '  <strong class="v2-fs-coupon" id="v2FsCoupon">🎟️ 쿠폰 0장</strong>'
      + '</div>'
      + '<div class="v2-fs-stage" id="v2FsStageSlot"></div>'
      + '<div class="v2-fs-dock">'
      + '  <div class="v2-fs-dockhead"><b id="v2DockTitle">차체</b><em id="v2DockCount">1/5</em></div>'
      + '  <button type="button" class="v2-dock-nav v2-dock-prev" id="v2StepPrev" aria-label="이전 단계" hidden><span aria-hidden="true">‹</span><b>' + esc(T('kid.garage.prev', '이전')) + '</b></button>'
      + '  <div class="v2-dock-tray" id="v2DockTray"></div>'
      + '  <button type="button" class="v2-dock-nav v2-dock-next" id="v2StepNext" aria-label="다음 단계"><span aria-hidden="true">→</span><b>' + esc(T('kid.garage.next', '다음')) + '</b></button>'
      + '</div>'
      + '<div class="v2-fs-toast" id="v2FsToast" role="status" aria-live="polite"></div>'
      + '<div class="v2-fs-fx" id="v2FsFx" aria-hidden="true"></div>';
    document.body.appendChild(el);

    el.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var pal = t.closest('.v2-pal[data-paint]');
      if (pal) { pickPaint(pal.getAttribute('data-paint')); return; }
      var step = t.closest('.v2-step');
      if (step) { goStep(Number(step.getAttribute('data-step'))); return; }
      if (t.closest('#v2FsClose')) { closeGarageFs(); return; }
      if (t.closest('#v2StepPrev')) { goStep(stepIndex() - 1); return; }
      if (t.closest('#v2StepNext')) {
        if (stepIndex() >= STEP_DEFS.length - 1) finishGarage();
        else goStep(stepIndex() + 1);
      }
    });
  }
  function openGarageFs() {
    buildGarageFs();
    var el = garageFsEl();
    if (!el) return;
    var slot = document.getElementById('v2FsStageSlot');
    var tray = document.getElementById('v2DockTray');
    var stage = document.getElementById('v2Stage');
    var list = document.getElementById('v2PartList');
    if (slot && stage) slot.appendChild(stage);
    if (slot) {
      var pal = document.getElementById('v2FsPalette');
      if (!pal) {
        pal = document.createElement('div');
        pal.id = 'v2FsPalette';
        pal.className = 'v2-fs-palette';
        pal.hidden = true;
      }
      slot.appendChild(pal);
    }
    if (tray && list) tray.appendChild(list);
    el.hidden = false;
    document.body.classList.add('v2-fs-lock');
    /* 게임처럼 언제나 1단계(차체)부터 */
    extra.garageTab = 'frame';
    saveExtra();
    renderSteps();
    renderParts(true);
    requestAnimationFrame(function () { renderStage(); renderSteps(); centerStepPill(); centerDockCard(); });
    setTimeout(function () { renderStage(); centerDockCard(); }, 80);
    var close = document.getElementById('v2FsClose');
    if (close) { try { close.focus({ preventScroll: true }); } catch (e) {} }
  }
  function closeGarageFs() {
    var el = garageFsEl();
    if (!el || el.hidden) return;
    var hub = document.getElementById('v2HubStage');
    var tray = document.getElementById('v2PartsTray');
    var stage = document.getElementById('v2Stage');
    var list = document.getElementById('v2PartList');
    if (hub && stage) hub.appendChild(stage);
    if (tray && list) tray.appendChild(list);
    el.hidden = true;
    document.body.classList.remove('v2-fs-lock');
    renderStage();
    setTimeout(renderStage, 80);
  }
  function finishGarage() {
    var msg = T('kid.garage.doneToast', '완성! 🎉 멋진 내 차가 완성됐어요');
    fsConfetti();
    fsToast(msg);
    clack(false);
    say(msg, true);
    setTimeout(function () { closeGarageFs(); }, 1300);
  }

  function bindGarage() {
    var stage = document.getElementById('v2Stage');
    var list = document.getElementById('v2PartList');
    var cats = document.getElementById('v2Cats');
    if (!stage || !list || !cats) return;
    if (!stage.dataset.bound) {
      stage.dataset.bound = '1';
      stage.addEventListener('pointerdown', function (e) {
        /* 차고 탭의 미리보기에서는 끌지 않는다 — 풀스크린 차고에서만 부품을 뗀다 */
        if (!isGarageFsOpen()) return;
        if (e.target.closest('.v2-detach')) return;
        var lay = e.target.closest('.v2-lay');
        if (!lay || lay.hidden) return;
        var cat = lay.getAttribute('data-part');
        if (!cat || cat === 'paint' || cat === 'frame') return;
        var value = shownCar()[cat];
        if (!value || value === 'none') return;
        e.preventDefault();
        startPointer(e, { type: cat, value: value, el: lay, slot: lay.getAttribute('data-slot') });
      });
      stage.addEventListener('click', function (e) {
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
      list.addEventListener('pointerdown', function (e) {
        var card = e.target.closest('.v2-part-card');
        if (!card) return;
        /* 2026-12-10 · 풀스크린 차고 트레이는 세로 스크롤이 우선 — 드래그 고스트를 띄우지 않고 탭일 때만 장착 */
        if (card.closest('.v2-dock-tray')) {
          if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
          var x0 = e.clientX, y0 = e.clientY, pid = e.pointerId;
          var tp = card.getAttribute('data-type'), val = card.getAttribute('data-value');
          var done = false;
          function clean() {
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', clean);
          }
          function onUp(ev) {
            if (done || (pid !== undefined && ev.pointerId !== pid)) return;
            done = true; clean();
            if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) <= 12) {
              attachPart(tp, val);
            }
          }
          document.addEventListener('pointerup', onUp);
          document.addEventListener('pointercancel', clean);
          return;
        }
        e.preventDefault();
        startPointer(e, { type: card.getAttribute('data-type'), value: card.getAttribute('data-value'), el: null });
      });
      list.addEventListener('click', function (e) {
        var note = e.target.closest('.v2-hero-note');
        if (!note) return;
        if (note.getAttribute('data-jump') === 'morph') {
          if (isGarageFsOpen()) closeGarageFs();
          setGarageSub('morph');
          return;
        }
        setStepTab(note.getAttribute('data-jump') || 'frame');
      });
    }
    if (!cats.dataset.bound) {
      cats.dataset.bound = '1';
      cats.addEventListener('click', function (e) {
        var b = e.target.closest('.v2-cat');
        if (!b) return;
        setStepTab(b.getAttribute('data-cat'));
      });
    }
    var openBtn = document.getElementById('v2OpenGarage');
    if (openBtn && !openBtn.dataset.bound) {
      openBtn.dataset.bound = '1';
      openBtn.addEventListener('click', openGarageFs);
    }
    if (!document.documentElement.dataset.v2FsEsc) {
      document.documentElement.dataset.v2FsEsc = '1';
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isGarageFsOpen()) closeGarageFs();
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
      snd.addEventListener('click', function () {
        extra.garageSound = !soundOn();
        saveExtra();
        snd.textContent = soundOn() ? '🔊' : '🔇';
        if (soundOn()) clack(false);
      });
    }
    var action = document.getElementById('v2CarAction');
    if (action && !action.dataset.bound) {
      action.dataset.bound = '1';
      action.addEventListener('click', function () {
        if (action.dataset.mode === 'back') {
          ensureCar();
          extra.car.police = 'patrol';
          extra.car.preview = null;
          saveExtra(); renderStage(); renderParts(true); renderMorph();
          say(T('kid.garage.backPatrolMsg2', '1단계 순찰차로 돌아왔어요. 부품을 골라 붙여 보세요.'), true);
          return;
        }
        applyCarSelection();
      });
    }
    var reset = document.getElementById('v2CarReset');
    if (reset && !reset.dataset.bound) {
      reset.dataset.bound = '1';
      reset.addEventListener('click', function () {
        extra.car.preview = null; saveExtra(); renderStage(); renderParts(true);
        say(T('kid.garage.resetMsg', '처음 상태로 돌아왔어요.'));
      });
    }
  }

  /* ── 홈 미니카 ─────────────────────────────────── */
  function miniCarHTML() {
    /* 홈 미니카는 자기 무대 크기가 따로지만 비율은 1377×790 그대로다.
       2026-12-10 · 차를 바닥선에 앉히는 계산(boxOfIm)을 기준 상자로 돌려, 미니카도 같은 자리에 놓는다. */
    geomBoxOverride = { w: STAGE_W, h: STAGE_H };
    try { return miniCarHTML0(); } finally { geomBoxOverride = null; }
  }
  function miniCarHTML0() {
    var s = equippedCar();
    var model = s.police || 'patrol';
    var F = FRAMES[s.frame] || FRAMES.patrol;
    if (model === 'special') {
      return '<div class="v2-mini v2-stage" data-scene="' + esc(s.scene || 'base') + '" data-police="' + model + '" aria-hidden="true">'
        + sceneMarkup(s.scene)
        + '<div class="v2-stage-hero">' + heroImgMarkup(model) + '</div>'
        + crewBoxMarkup(s.crew, MODEL_CABIN.special, null, HERO_SPECIAL_IMG)
        + '</div>';
    }
    if (model !== 'patrol') {
      return '<div class="v2-mini v2-stage" data-scene="' + esc(s.scene || 'base') + '" data-police="' + model + '" aria-hidden="true">'
        + sceneMarkup(s.scene)
        + '<div class="v2-stage-hero">' + heroImgMarkup(model) + '</div>'
        + crewStandMarkup(s.crew)
        + '</div>';
    }
    var out = '';
    if (s.wheels !== 'none' && F.wheels) {
      out += '<div class="v2-lay v2-z-wheels" style="' + placeStyle('wheels', s.wheels, 'rear') + '"><img src="' + wheelSrc(s.wheels) + '" alt=""></div>';
      out += '<div class="v2-lay v2-z-wheels" style="' + placeStyle('wheels', s.wheels, 'front') + '"><img src="' + wheelSrc(s.wheels) + '" alt=""></div>';
    }
    out += sceneMarkup(s.scene);
    out += '<img class="v2-body" style="' + bodyGeometry(s.frame) + '" src="' + bodySrc(s.frame, s.paint, s.customColor) + '" alt="">';
    if (s.paint === 'custom' && s.customColor) ensureTinted(s.frame, s.customColor, function () { renderHomeCar(); });
    out += F.cabin ? crewBoxMarkup(s.crew, F.cabin, s.frame) : crewStandMarkup(s.crew);
    ['accRoof', 'light'].forEach(function (cat) {
      var v = s[cat];
      if (!v || v === 'none') return;
      var st = placeStyle(cat, v, null);
      if (!st) return;
      out += '<div class="v2-lay v2-z-' + cat + '" style="' + st + '"><img src="' + ASSET + assetOf(cat, v) + '" alt=""></div>';
    });
    return '<div class="v2-mini v2-stage" data-scene="' + esc(s.scene || 'base') + '" data-frame="' + s.frame + '" aria-hidden="true">' + out + '</div>';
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
      var pItem = carItem('frame', s.frame);
      parts.push(model === 'patrol' ? (pItem ? pItem.label : '내 차') : (modelLabel(model) || (pItem ? pItem.label : '')));
      if (model !== 'patrol') {
        if (s.crew !== 'none') { var c0 = carItem('crew', s.crew); if (c0) parts.push(c0.label); }
        var sc0 = carItem('scene', s.scene); if (sc0 && s.scene !== 'base') parts.push(sc0.label);
        desc.textContent = parts.join(' · ');
        return;
      }
      var pa = carItem('paint', s.paint); if (pa) parts.push(pa.label);
      if (s.wheels !== 'none') { var w = carItem('wheels', s.wheels); if (w) parts.push(w.label); }
      if (s.light !== 'none') { var l = carItem('light', s.light); if (l) parts.push(l.label); }
      ['accRoof'].forEach(function (k) {
        if (s[k] !== 'none') { var a = carItem(k, s[k]); if (a) parts.push(a.label); }
      });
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
    var wheelZone = function (slot) {
      return '<div class="v2-zone" data-zone="wheels" data-slot="' + slot + '"></div>';
    };
    return ''
      + '<div class="v2-zone" data-zone="paint" style="left:2%;right:2%;top:16%;bottom:6%"></div>'
      + wheelZone('rear') + wheelZone('front')
      + '<div class="v2-zone" data-zone="accRoof" id="v2ZoneRoof"></div>'
      + '<div class="v2-zone" data-zone="light" id="v2ZoneLight"></div>'
      + sceneMarkup('base')
      + '<img class="v2-body" id="v2BodyLayer" style="' + bodyGeometry(frameOf()) + '" src="' + ASSET + 'body-patrol-white.webp" alt="" draggable="false">'
      + '<div class="v2-stage-hero"><img class="v2-stage-hero-img" id="v2HeroImg" alt="" draggable="false"></div>'
      + '<span class="v2-stage-badge" id="v2StageBadge"></span>'
      + '<div id="v2CrewRider"></div>'
      + '<div class="v2-lay v2-z-wheels" data-part="wheels" data-slot="rear"><img alt="" draggable="false"></div>'
      + '<div class="v2-lay v2-z-wheels" data-part="wheels" data-slot="front"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="바퀴 떼기">×</button></div>'
      + '<div class="v2-lay v2-z-accRoof" data-part="accRoof"><img alt="" draggable="false"><button type="button" class="v2-detach" aria-label="지붕 장비 떼기">×</button></div>'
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
          <div><h2 data-i18n="kid.garage.title">🚓 나만의 차고</h2><p data-i18n="kid.garage.sub">한 단계씩 골라서 나만의 출동 차를 완성해요</p></div>
          <div class="v2-garage-tools"><strong class="v2-coupon" id="v2CouponBalance">🎟️ 소원 쿠폰 0장</strong><button type="button" class="v2-snd" id="v2Sound" aria-label="소리 켜기/끄기">🔊</button></div>
        </div>
        <!-- 2026-12-08 · 변신 자동차(특수·로봇) 화면은 없앴다. 차고는 직접 조립한 차 한 대만 쓴다. -->
        <div class="v2-bench" data-v2pane="deco">
          <div class="v2-hub">
            <div class="v2-stage-wrap" id="v2HubStage"><div class="v2-stage" id="v2Stage">${stageMarkup()}</div></div>
            <button class="v2-open-garage" id="v2OpenGarage" type="button" data-i18n="kid.garage.openGarage">🎨 차고 꾸미기</button>
            <p class="v2-car-message" id="v2CarMessage" aria-live="polite" data-i18n="kid.garage.hubMsg">완성한 내 차를 한 단계씩 바꿔 볼 수 있어요.</p>
            <div class="v2-car-actions" hidden>
              <button class="v2-btn" id="v2CarAction" type="button">부품을 골라 차에 붙여 보세요</button>
              <button class="v2-btn secondary" id="v2CarReset" type="button" disabled>미리보기 취소</button>
            </div>
          </div>
          <div class="v2-parts" id="v2PartsTray" hidden>
            <div class="v2-cats" id="v2Cats" role="tablist" aria-label="부품 종류"></div>
            <div class="v2-part-list" id="v2PartList" role="group" aria-label="부품 보관함"></div>
            <p class="v2-hint" data-i18n="kid.garage.dragHint">부품을 손가락으로 끌어다 차에 놓으면 착! 하고 붙어요. 차에 붙은 부품을 바깥으로 끌거나 ×를 누르면 떨어져요.</p>
          </div>
        </div>
      </div>`;
    main.appendChild(panel);
    /* 다국어(i18n) 뼈대 · 차고도 런처 UI라 고른 언어로 그린다 */
    if (window.ByeolI18n) { try { ByeolI18n.applyI18n(panel); } catch (e) {} }
    var tab = document.createElement('button'); tab.className = 'tab'; tab.type = 'button'; tab.dataset.tab = 'explore'; tab.innerHTML = '<span aria-hidden="true">🚓</span><b data-i18n="kid.tab.garage">차고</b>';
    var board = nav.querySelector('[data-tab="board"]');
    nav.insertBefore(tab, board || null);
    if (window.ByeolI18n) { try { ByeolI18n.applyI18n(tab); } catch (e) {} }
    tab.addEventListener('click', function () { switchExplore(); });
    /* 아이가 가장 자주 쓰는 순서로 정리: 홈 → 차고 → 별 지도 → 소원 쿠폰 → 학습 */
    var TAB_ORDER = ['home', 'explore', 'board', 'shop', 'guardian']; /* 학습 탭 제거됨 */
    Array.prototype.slice.call(nav.children).sort(function (a, b) {
      var ia = TAB_ORDER.indexOf(a.getAttribute('data-tab')), ib = TAB_ORDER.indexOf(b.getAttribute('data-tab'));
      if (ia < 0) ia = 99;
      if (ib < 0) ib = 99;
      return ia - ib;
    }).forEach(function (el) { nav.appendChild(el); });
    nav.style.gridTemplateColumns = 'repeat(' + Math.max(4, nav.children.length) + ',1fr)';
    bindGarage();
    render();
  }
  function clickTab(name) {
    var b = document.querySelector('.tab[data-tab="' + name + '"]');
    if (b) b.click();
  }
  function switchExplore() {
    document.querySelectorAll('main.wrap > .panel').forEach(function (p) { p.hidden = p.id !== 'panelExplore'; if (p.id === 'panelExplore') p.style.setProperty('display', 'block', 'important'); else p.style.removeProperty('display'); });
    document.querySelectorAll('.tabbar .tab').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === 'explore'); });
    document.body.setAttribute('data-tab', 'explore'); window.scrollTo({ top: 0, behavior: 'smooth' }); render();
  }
  function render() {
    loadState();
    ensureCar();
    renderCar();
    renderLevelChip();
    if (garageSub === 'morph') renderMorph(); else renderParts(true);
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
    addStyles(); makeHomeCarCard(); makePanel(); bindGarage(); buildGarageFs();
    if (!document.getElementById('panelExplore')) return;
    /* 풀스크린 차고가 열린 채 화면이 돌아가면 무대 크기가 바뀌므로 다시 그린다 */
    var rsTimer = 0;
    window.addEventListener('resize', function () {
      if (!isGarageFsOpen()) return;
      if (rsTimer) clearTimeout(rsTimer);
      rsTimer = setTimeout(function () { renderStage(); centerStepPill(); centerDockCard(); }, 120);
    });
    window.addEventListener('orientationchange', function () {
      if (!isGarageFsOpen()) return;
      setTimeout(function () { renderStage(); }, 220);
    });
    window.addEventListener('storage', function (e) { if (e.key === STATE_KEY || e.key === V2_KEY) render(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(); });
    document.addEventListener('byeor:langchange', function () {
      var panel = document.getElementById('panelExplore');
      if (panel && window.ByeolI18n) { try { ByeolI18n.applyI18n(panel); } catch (e) {} }
      var cats = document.getElementById('v2Cats');
      if (cats) cats.dataset.sig = '';
      renderParts(true); renderMorph(); renderStage();
    });
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.tab') : null;
      if (b && b.getAttribute('data-tab') === 'home') window.setTimeout(renderHomeCar, 40);
    });
    /* 화면이 가려져 있을 때는 다시 그리지 않는다(배터리). 다시 보이면 visibilitychange 가 한 번 그려 준다 */
    window.setInterval(function () { if (!document.hidden && document.getElementById('panelExplore') && !drag) render(); }, 3000);
  }
  /* ── 가족 동기화 다리 (index.html 의 syncSnapshot / applySyncBook 이 부른다) ──
     장착한 파츠와 가진 파츠만 맞춘다. '미리 입혀 보기'(preview)는 기기별이라 뺀다.
     한 번도 차를 바꾼 적 없는 기기는 내보내지 않는다(기본 차가 다른 기기의 차를 덮지 않게). */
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
          if (typeof k === 'string' && k.length <= 40 && /^(police|frame|paint|wheels|wheelPaint|light|accRoof|accRear|crew|scene):[A-Za-z0-9_-]+$/.test(k) && c.owned.indexOf(k) < 0) c.owned.push(k);
        });
      }
      if (t >= (Number(extra.carT) || 0)) {
        GARAGE_TYPES.forEach(function (k) {
          if (typeof g[k] === 'string' && carItem(k, g[k])) {
            c[k] = g[k];
            /* 다른 기기에서 온 도색은 직접 고른 값이라 기본값 이행이 파랑을 지우지 않게 한다 */
            if (k === 'paint') c.paintPicked = true;
          }
        });
        extra.carT = t;
      }
      migrateCar(c);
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
