/* ══════════════════════════════════════════════════════════════════
   별별 탐험대 · 다국어(i18n) 뼈대  ·  i18n.js
   ------------------------------------------------------------------
   기본 언어는 한국어(ko)이고, 지금은 영어(en)를 '뼈대'로만 갖고 있다.
   · 학습 화면(퀴즈·한글/수학/영어 문제·학습 음성·학습 데이터)은 이 파일과
     무관하다. 학습 쪽 코드는 data-i18n 을 하나도 달지 않았고, 이 파일이
     학습 문구를 바꾸는 일도 없다. 학습은 늘 한국어 그대로다.
   · 한국어 상태에서는 이 파일이 화면 글자를 다시 쓰지 않는다(원래 HTML 그대로).
     영어로 바꿨다가 되돌리면 처음 HTML 글자로 정확히 되돌린다.

   언어 정하는 순서 (detect)
     1) 주소에 붙은 ?lang=ko|en   (테스트·공유용, 고른 값은 저장한다)
     2) localStorage['byeor_lang']  (사용자가 직접 고른 값)
     3) 기기 언어 자동 감지 — navigator.language(없으면 navigator.languages[0])가
        ko 로 시작하면 ko, 그 밖(en·en-US·ja 등)은 en, 값이 없거나 오류면 ko
   고른 기기 언어는 'byeor_lang_browser' 로 적어만 둔다(진단용).

   쓰는 법
     ByeolI18n.t('kid.tab.home')                 → 지금 언어의 문구
     ByeolI18n.t('kid.home.starsNext', {n: 3})   → {n} 자리에 값 넣기
     ByeolI18n.getLang() / setLang('en'|'ko')
     ByeolI18n.applyI18n(root)                   → 그 아래 data-i18n 일괄 적용
     ByeolI18n.getTtsLang()                      → 'ko-KR' | 'en-US'
     ByeolI18n.speakUi('문구')                    → 화면 안내용 음성(학습 음성 아님)

   HTML 에서 쓰는 속성
     data-i18n="key"              글자(textContent) 바꾸기
     data-i18n-html="key"         안쪽 HTML 바꾸기(<b> 등이 섞인 문장)
     data-i18n-placeholder="key"  input placeholder
     data-i18n-aria="key"         aria-label
     data-i18n-title="key"        title(툴팁)
     data-lang-set="ko|en"        누르면 그 언어로 바뀌는 버튼

   언어가 바뀌면 document 에서 'byeor:langchange' 이벤트가 뜬다
   (detail.lang). JS 로 그린 화면(차고 등)은 이 이벤트를 듣고 applyI18n 을
   다시 부르면 된다.
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  if (window.ByeolI18n && window.ByeolI18n.__ready) return;

  var STORE_KEY = 'byeor_lang';
  var SUPPORTED = ['ko', 'en'];
  var LANGS = [
    { code: 'ko', label: '한국어', tts: 'ko-KR' },
    { code: 'en', label: 'English', tts: 'en-US' }
  ];

  /* ── 사전 ─────────────────────────────────────────────────────────
     ko 는 화면에 있던 문구 그대로다. en 은 같은 뜻의 자연스러운 영어. */
  var DICT = {
    ko: {
      /* 공통 */
      'common.close': '닫기',
      'common.cancel': '취소',
      'common.save': '저장',
      'common.settings': '설정',
      'common.saveClose': '저장하고 닫기',
      'common.login': '로그인',
      'common.logout': '로그아웃',
      'common.language': '언어',
      'common.languageNote': '학습 화면은 한국어 그대로예요',

      /* 태블릿 · 상단 바 */
      'kid.tagline': '배움이 즐거운 작은 우주',
      'kid.homeAria': '홈으로',
      'kid.drawer': '앱 서랍',
      'kid.drawerAria': '앱 서랍 열기',
      'kid.guardian': '보호자',
      'kid.guardianAria': '보호자 메뉴 열기',
      'kid.starUnit': '개',

      /* 태블릿 · 홈 */
      'kid.home.sub': '오늘 열고 싶은 앱을 콕 눌러 봐요',
      'kid.home.starTitle': '오늘 모은 별',
      'kid.home.starTitleHtml': '<span aria-hidden="true">⭐</span> 오늘 모은 별',
      'kid.home.cheerFrom': '엄마 · 아빠가 응원해요',
      'kid.home.cheerSuffix': '에게 응원 한마디',
      'kid.external.title': '📚 외부 앱 학습 보상',
      'kid.external.hint': '학습 앱에서 공부한 뒤 돌아오면 사용 시간을 확인해요.',
      'kid.reward.title': '유튜브 키즈',
      /* 2026-12-18 · 영어 모드에 한국어가 남던 곳 (C-1) */
      'kid.home.lessonDone': '학습 {label} · 별 +1',
      'kid.home.lessonNext': '학습 {label} → 별 1개',
      'kid.home.lessonTitle': '학습 2회를 채우면 별 1개를 받아요',
      'kid.shop.couponHint': '부모님과 정한 약속도, 내가 직접 고른 소원도 모은 소원 쿠폰으로 열 수 있어요.',
      'kid.book.lifeSub': '오늘 미션 {done} / {total}',
      'kid.book.lifeStarGot': ' · 별 받았어요 ⭐',
      'kid.book.lifeNoteAll': '부모님이 확인해 주면 오늘 미션에 세어요. 다섯 개를 모두 하면 별 1개를 받아요!',
      'kid.book.lifeNoteStar': '부모님이 확인해 주면 별 1개를 받아요!',
      'kid.book.lifeNoteFull': '오늘 생활 별은 다 모았어요. 미션은 계속 할 수 있어요!',
      'kid.wish.bannerTitle': '이번 주 소원 카드를 골라 주세요',
      'kid.wish.bannerBtn': '이번 주 소원 카드 고르기',

      /* 태블릿 · 하단 탭 */
      'kid.tab.home': '홈',
      'kid.tab.garage': '차고',
      'kid.tab.board': '별 지도',
      'kid.tab.shop': '소원 쿠폰',
      'kid.tab.guardian': '보호자',

      /* 태블릿 · 팝업 */
      'kid.launch.title': '아직 연결된 앱이 없어요',
      'kid.rewardModal.picks': '4살에게 좋은 채널',
      'kid.pick.title': '앱 고르기',
      'kid.pick.search': '앱 이름으로 찾기',
      'kid.pick.searchAria': '연결할 앱 검색',
      'kid.pin.title': '🔒 보호자 확인',
      'kid.pin.sub': '어른만 풀 수 있는 문제예요. 답을 적어 주세요.',
      'kid.pin.ok': '확인',

      /* 로그인 화면 · 비로그인 이용 안내 (2026-12-23 · web-build 20261223-01) */
      'kid.login.skipNote': '로그인 없이도 바로 쓸 수 있어요. 부모 폰 원격 제어·호출·기록 백업은 로그인 후 사용 가능해요.',

      /* 태블릿 · 보호자(기기 설정 = 부모 제어) */
      'kid.guardian.title': '보호자 · 기기 설정',
      'kid.guardian.sub': '인터넷 · 계정 · 앱 업데이트',
      'kid.guardian.noteTitle': '상세 관리는 부모님 폰에서 해요',
      'kid.guardian.noteBody': '시간 제한·취침 잠금·유튜브 키즈 시간·별 선물·약속 쿠폰·앱 연결은 부모님 폰 화면에서 한 번에 바꿔요. 이 태블릿에는 아이가 만져서는 안 되는 <b>기기 설정만</b> 남겼어요.',
      'kid.guardian.parentLink': '부모님 폰 주소 복사',
      'kid.guardian.quick': '지금 바로 제어',
      'kid.guardian.netTile': '인터넷 연결',
      'kid.guardian.netCheck': '다시 확인',
      'kid.guardian.drawerTitle': '전체 앱 서랍',
      'kid.guardian.drawerHint': '설치된 앱 열기',
      'kid.guardian.drawerOpen': '서랍 열기',
      'kid.guardian.setupPermBody': '새 태블릿에서는 두 가지를 한 번만 켜 주세요. <b>기본 홈 앱</b>으로 고르면 홈 버튼을 눌러도 별별 탐험대로 돌아와요. <b>다른 앱 위에 표시</b>를 허용하면 학습 앱 위의 ‘← 공부방’ 버튼과 눈 보호 경고가 제대로 떠요. 아이 홈 화면에는 이 버튼이 보이지 않아요.',
      'kid.guardian.eyeTitle': '눈 보호 (화면 거리 경고)',
      'kid.guardian.eyeBody': '<span class="kid-name">아이</span>가 화면에 얼굴을 너무 가까이 대면 도래가 나와서 <b>한 걸음 뒤로 물러나 볼까요?</b> 하고 알려 줘요. 1분에 한 번 얼굴이 얼마나 크게 보이는지만 확인하고, 사진은 <b>저장하거나 보내지 않아요</b>. 켜고 끄는 것은 부모님 폰 <b>시간·취침</b> 탭에서 해요.',
      'kid.guardian.eyeState': '지금 상태',
      'kid.guardian.eyeAllow': '카메라 허용',
      'kid.guardian.acctTitle': '계정',
      'kid.guardian.acctBody': '부모님 폰과 <b>같은 계정</b>으로 로그인하면 별·진도·쿠폰이 하나로 이어져요. 로그인하지 않아도 이 태블릿은 그대로 쓸 수 있어요.',
      'kid.guardian.famTitle': '가족 연결 · 동기화',
      'kid.guardian.famBadge': '부모님 폰과 기록 맞추기',
      'kid.guardian.updTitle': '앱 업데이트',
      'kid.guardian.starResetTitle': '모은 별 초기화',
      'kid.guardian.starResetBody': '지금 가지고 있는 별과 선물 별, 별 지도에 붙인 별을 <b>0으로</b> 되돌려요. 학습 진도·소원 쿠폰·도감은 그대로 남아요. 누르면 태블릿과 부모님 폰에 함께 적용돼요.',
      'kid.guardian.starResetGo': '모은 별 초기화',
      'kid.guardian.updBadge': '확인 중',
      'kid.guardian.updBody': '태블릿에 깔린 앱 버전을 확인하고, 새 버전이 있으면 여기서 바로 내려받아 설치해요. 화면은 웹에서 자동으로 새로 받아요.',
      'kid.guardian.updCheck': '앱 업데이트 확인',
      'kid.guardian.updAuto': '지금 원격 자동 업데이트',
      'kid.guardian.groupDevice': '기기 · 보호',
      'kid.guardian.groupDisplay': '화면 · 잠금',
      'kid.guardian.groupAccount': '계정 · 업데이트',
      'kid.guardian.groupReset': '초기화',
      'kid.guardian.langTitle': '언어 / Language',
      'kid.guardian.langBody': '태블릿에 보이는 안내 글자를 한국어와 English 중에서 고를 수 있어요. 학습 화면은 한국어 그대로예요.',
      'kid.guardian.bgTitle': '배경색',
      'kid.guardian.bgBody': '태블릿 바탕색을 골라요. 색 동그라미를 누르면 바로 바뀌고, 부모님 폰에서도 같은 색을 고를 수 있어요. 학습 화면은 그대로예요.',
      'kid.guardian.bg.mint': '민트',
      'kid.guardian.bg.sky': '하늘',
      'kid.guardian.bg.lavender': '라벤더',
      'kid.guardian.bg.cream': '크림',
      'kid.guardian.bg.peach': '피치',
      'kid.guardian.bg.white': '화이트',
      'kid.guardian.bgSet': '{name} 배경으로 바꿨어요',

      /* 태블릿 · 차고(byeol-v2.js 가 그리는 화면) */
      'kid.garage.title': '🚓 나만의 차고',
      'kid.garage.sub': '부품 그림을 차에 톡 붙이고, 밖으로 끌어서 떼 보세요',
      'kid.garage.open': '차고 열기 ›',
      'kid.garage.desc': '내 차를 꾸며 보세요!',
      'kid.garage.decoTab': '차고 꾸미기',
      'kid.garage.morphTab': '변신 자동차',
      'kid.garage.morphHint': '변신 자동차를 고르면 차가 그 모습으로 바뀌어요. 색·바퀴·경광등은 \'차고 꾸미기\'에서 붙여요.',
      'kid.garage.morphUsing': '사용 중',
      'kid.garage.morphDo': '변신하기',
      'kid.garage.morphFrom': 'Lv.{lv}부터',
      'kid.garage.morphTickets': '장',

      /* 부모님 폰 */
      'parent.headTitle': '별별 탐험대 · 부모님',
      'parent.premium': '프리미엄',
      'parent.sumStars': '모은 별',
      'parent.sumMap': '별 지도',
      'parent.sumLearn': '오늘 학습',
      'parent.sumCoupon': '소원 쿠폰',
      'parent.tab.call': '호출·칭찬',
      'parent.tab.time': '시간·취침',
      'parent.tab.wish': '쿠폰·목소리',
      'parent.tab.acct': '앱·계정',
      'parent.tab.report': '리포트',
      'parent.quickTitle': '지금 바로 제어',
      'parent.qtScreenOff': '화면 끄기',
      'parent.qtScreenOffSub': '태블릿 화면만 꺼요',
      'parent.qtScreenOffCountdown': '화면 끄기까지 {n}초',
      'parent.qtScreenOffCountdownSub': '5초가 지나면 태블릿 화면을 꺼요 · 지금 누르면 취소돼요',
      'parent.qtScreenOffCounting': '{n}초 뒤 꺼져요…',
      'parent.qtScreenOffCancel': '취소',
      'parent.qtScreenOffCancelled': '화면 끄기를 취소했어요',
      'parent.qtScreenOffOffline': '오프라인 상태에서는 2분이 지난 요청이 태블릿에서 실행되지 않을 수 있어요. 연결된 뒤 다시 눌러 주세요.',
      /* 2026-12-25 · 화면 끄기 요청 보냄 / 태블릿 확인 / 실패·응답 없음 분리 */
      'parent.qtScreenOffWaiting': '요청 보냄 · 태블릿 확인 대기 중…',
      'parent.qtScreenOffOk': '태블릿 화면 끔 확인',
      'parent.qtScreenOffFail': '화면 끄기 실패 · 다시 눌러 주세요',
      'parent.qtScreenOffUnsupported': '이 태블릿에서는 화면을 끌 수 없어요',
      'parent.qtScreenOffExpired': '응답 없음 · 다시 눌러 주세요',
      'parent.qtScreenOffSent': '화면 끄기 요청을 보냈어요 · 태블릿 확인을 기다리는 중',
      'parent.qtScreenOffSavedOffline': '화면 끄기를 저장했어요 · 태블릿이 2분 안에 연결되면 전달돼요',
      'parent.qtScreenOffDone': '태블릿 화면을 껐어요',
      'parent.qtLock': '태블릿 화면 잠금',
      'parent.qtLockSub2': '학습·앱 쉬게 하기',
      'parent.qtCall': '아이 부르기',
      'parent.qtCallSub': '6가지 중 골라 보내요',

      /* 부모님 폰 · 로그인 */
      'parent.login.title': '부모님 로그인',
      'parent.login.langAria': '언어 선택',
      'parent.login.hint': '태블릿에서 처음 로그인한 것과 <b>같은 계정</b>으로 들어오면 아이 기록이 바로 이어져요.',
      'parent.login.kakao': '카카오톡으로 로그인',
      'parent.login.google': 'Google로 로그인',
      'parent.login.orEmail': '또는 이메일로',
      'parent.login.email': '이메일',
      'parent.login.password': '비밀번호',
      'parent.login.emailPh': '이메일 주소 입력',
      'parent.login.passwordPh': '부모 계정 비밀번호',
      'parent.login.submit': '로그인',
      'parent.login.signup': '회원가입',
      'parent.login.foot': '부모님 폰에서만 쓰는 화면이에요.',
      /* 부모님 폰 · 로그인 없이 샘플로 둘러보기 (2026-12-25) */
      'parent.login.sample': '로그인 없이 샘플로 둘러보기',
      'parent.login.sampleNote': '가짜 샘플 데이터로 부모님 화면을 미리 둘러볼 수 있어요. 실제 기록이나 기기와는 연결되지 않아요.',
      'parent.sample.banner': '샘플 체험 중 · 실제 기기에는 저장되지 않아요',
      'parent.sample.exit': '로그인 화면으로',
      'parent.sample.head': '샘플 둘러보기 · 저장 안 됨',
      'parent.sample.acctWho': '샘플 둘러보기 화면이에요 · 실제 계정과 기록에는 저장되지 않아요',
      'parent.sample.roleWho': '샘플 체험 중 · 실제 가족 연결과는 상관없어요',

      /* 부모님 폰 · 신규 로그인 아이 정보 게이트 (2026-12-05) */
      'parent.childGate.title': '아이 정보를 알려 주세요',
      'parent.childGate.sub': '이름과 생년월일은 처음 한 번만 넣으면 돼요.',
      'parent.childGate.name': '아이 이름',
      'parent.childGate.namePh': '아이 이름',
      'parent.childGate.birth': '생년월일',
      'parent.childGate.yearAria': '태어난 연도',
      'parent.childGate.monthAria': '태어난 월',
      'parent.childGate.dayAria': '태어난 일',
      'parent.childGate.year': '년',
      'parent.childGate.month': '월',
      'parent.childGate.day': '일',
      'parent.childGate.yearOpt': '{n}년',
      'parent.childGate.monthOpt': '{n}월',
      'parent.childGate.dayOpt': '{n}일',
      'parent.childGate.hint': '넣은 정보는 우리 가족 기록에 저장돼 다른 폰에서 로그인해도 다시 묻지 않아요.',
      'parent.childGate.save': '저장하고 시작하기',
      'parent.childGate.needName': '아이 이름을 적어 주세요.',
      'parent.childGate.needBirth': '생년월일을 끝까지 골라 주세요.',
      'parent.childGate.saving': '저장하는 중…',
      'parent.childGate.saved': '{name} 정보를 저장했어요.',
      'parent.childGate.savedLocal': '이 기기에 저장했어요. 인터넷이 되면 가족 기록에도 올릴게요.',

      /* 부모님 폰 · 가족 연결 */
      'parent.join.title': '우리 집 태블릿 연결',
      'parent.join.hint': '태블릿 <b>보호자 → 기기 설정 → 가족 연결</b>에 있는 8자리 코드(15분 안에)를 넣고, 내가 <b>엄마</b>인지 <b>아빠</b>인지 골라 주세요. 한 번만 하면 다음부터는 내 아이디로 들어와도 자동으로 이어져요.',
      'parent.join.code': '가족 연결 코드 (8자리)',
      'parent.join.role': '내 역할',
      'parent.join.name': '이름 (선택)',
      'parent.join.connect': '연결하기',
      'parent.join.foot': '엄마·아빠가 각자 자기 아이디로 로그인하면, 호출·목소리·알림이 누가 보냈는지 자동으로 구분돼요.',

      /* 부모님 폰 · 호출·칭찬 */
      'parent.call.habitTitle': '생활 미션 확인',
      'parent.call.habitHint': '아이가 <b>다 했어요</b>를 눌렀어요. 확인해 주세요. 승인하면 태블릿의 오늘 미션 기록에 바로 들어가고, <b>오늘 생활 미션 다섯 개를 모두 하면 별 1개</b>가 들어가요.',
      'parent.call.cardTitle': '아이 부르기',
      'parent.call.cardHint': '누르면 태블릿에 도래가 나타나고, <b>녹음해 둔 엄마·아빠 목소리</b>로 알려 줘요. 목소리가 없으면 다정한 목소리로 읽어 줘요.',
      'parent.call.meal': '밥 먹자',
      'parent.call.mealSub': '식탁으로 출동!',
      'parent.call.brush': '양치하자',
      'parent.call.brushSub': '이를 반짝반짝',
      'parent.call.bed': '잘 시간이야',
      'parent.call.bedSub': '꿈나라 출발',
      'parent.call.come': '이리 와',
      'parent.call.comeSub': '안아 줄게',
      'parent.call.clean': '정리하자',
      'parent.call.cleanSub': '장난감 정리',
      'parent.call.wash': '씻자',
      'parent.call.washSub': '따뜻하게 씻고',
      'parent.call.sender': '보내는 사람',
      'parent.praise.title': '칭찬 도장',
      'parent.praise.hint': '태블릿에 칭찬 도장이 쾅 찍히고 폭죽이 터져요. 보너스 별은 바로 아이의 별이 돼요.',
      'parent.praise.bonus': '보너스 별',
      'parent.praise.stamp': '칭찬 도장 쾅!',
      'parent.voice.title': '목소리 한마디 보내기',
      'parent.voice.hint': '짧게 녹음해 바로 보내요. 저장하지 않고 한 번만 들려줘요. (최대 5초)',
      'parent.voice.rec': '녹음',
      'parent.voice.stop': '중지',
      'parent.voice.preview': '미리 듣기',
      'parent.voice.send': '보내기',

      /* 부모님 폰 · 시간·취침 */
      'parent.time.sleepTitle': '취침·휴식 시간 제한',
      'parent.time.sleepHint': '정한 시간에는 태블릿에 잠금 화면이 떠서 학습·앱 실행이 막혀요. 끝나기 5분·1분 전에 도래가 미리 알려 줘요.',
      'parent.time.lockOn': '시간 제한 켜기',
      'parent.time.lockStart': '제한 시작',
      'parent.time.lockEnd': '제한 끝',
      'parent.time.volTitle': '소리 크기 제한',
      'parent.time.ytTitle': '유튜브 키즈',
      /* v0.9.66 · 유튜브 보상 시간이 끝났을 때 동작 */
      'parent.yt.endAction': '시간 끝나면',
      'parent.yt.endActionSub': '유튜브 키즈 보상 시간이 끝났을 때',
      'parent.yt.endScreenOff': '화면 끄기 (기본)',
      'parent.yt.endLock': '잠금 화면',
      'parent.yt.endHome': '공부방 복귀만',
      'parent.yt.endHint': '기기 관리자 권한이 없는 태블릿에선 ‘화면 끄기’ 대신 잠금 화면으로 자동 전환돼요.',
      'parent.time.mapTitle': '별 지도',
      'parent.time.eyeTitle': '눈 보호',
      'parent.time.eyeHintShort': '화면 거리 경고',
      'parent.time.eyeTitleHtml': '눈 보호 <small>화면 거리 경고</small>',
      'parent.eye.nearLabel': '거리 기준',
      'parent.eye.nearHint': '가까울수록 얼굴을 더 가까이 대야 경고해요',
      'parent.eye.near25': '가까이 25cm',
      'parent.eye.near30': '보통 30cm',
      'parent.eye.near35': '멀리 35cm',
      'parent.eye.intervalLabel': '감지 주기',
      'parent.eye.intervalHint': '간격이 짧으면 빨리 잡지만 상단 카메라 표시등·상태바가 자주 뜰 수 있어요',
      'parent.eye.intervalAria': '눈 보호 감지 주기',
      'parent.eye.interval10': '10초',
      'parent.eye.interval30': '30초',
      'parent.eye.interval60': '60초',
      'parent.wish.promiseTitle': '약속 쿠폰',
      'parent.wish.voiceTitle': '엄마 · 아빠 목소리',

      /* 부모님 폰 · 앱·계정 */
      'parent.acct.pushTitle': '잠금화면 알림',
      'parent.acct.slotTitle': '홈 화면 앱 연결',
      'parent.acct.updTitle': '태블릿 앱 업데이트',
      'parent.acct.mgmtTitle': '태블릿 앱 관리',
      'parent.acct.lockTitle': '부모님 앱 비밀번호',
      'parent.acct.roleTitle': '가족 연결 · 내 역할',
      'parent.acct.cardTitle': '계정',
      'parent.acct.refresh': '새로고침',
      'parent.acct.password': '비밀번호 변경',
      'parent.acct.langTitle': '언어 / Language',
      'parent.acct.langHint': '부모님 폰 화면의 안내 글자를 한국어와 English 중에서 고를 수 있어요. 태블릿의 학습 화면은 한국어 그대로예요.',
      'parent.acct.tabBgTitle': '태블릿 배경색',
      'parent.acct.tabBgHint': '태블릿 바탕색을 여기서 바꿔요. 색 동그라미를 누르면 태블릿이 1분 안에 새 배경으로 바뀌고, 태블릿 보호자 설정에서도 같은 색을 고를 수 있어요. 학습 화면은 그대로예요.',
      'parent.acct.pbgTitle': '부모님 앱 배경색',
      'parent.acct.pbgHint': '이 폰의 부모님 화면 바탕색만 따로 골라요. 태블릿 배경과는 상관없고, 이 폰에만 저장돼요.',
      'parent.acct.tabBgSaved': '태블릿이 1분 안에 새 배경으로 바뀌어요.',
      'parent.acct.tabBgToast': '{name} 배경으로 바뀌어요',
      'parent.acct.savingNow': '저장하는 중…',
      'parent.acct.tabBgNoFam': '태블릿과 가족 연결을 한 뒤에 바꿀 수 있어요.',
      'parent.acct.bgFailed': '저장하지 못했어요. 다시 시도해 주세요.',
      'parent.acct.pbgSaved': '이 폰의 배경을 바꿨어요.',

      /* 2026-12-18 · 앱 목록 상태 · 목록 다시 받기 */
      'parent.apps.refresh': '목록 다시 받기',
      'parent.apps.lastAt': '태블릿에서 마지막으로 받은 목록: {time} · 앱 {n}개',
      'parent.apps.lastAtNoTime': '태블릿에서 받은 목록: 앱 {n}개 · 받은 시각은 아직 없어요',
      'parent.apps.emptyLine': '태블릿에서 받은 목록이 비어 있어요 · {time}',
      'parent.apps.noneLine': '태블릿에서 앱 목록을 아직 받지 못했어요.',
      'parent.apps.warnStale': '24시간 넘게 새 목록을 받지 못했어요. 태블릿이 꺼져 있거나 인터넷에 연결돼 있지 않을 수 있어요 — 아래 ‘목록 다시 받기’를 눌러 주세요.',
      'parent.apps.warnEmpty': '태블릿이 보낸 목록이 비어 있어요. 태블릿에 실행할 수 있는 앱이 있는지 확인해 주세요.',
      'parent.apps.warnNone': '태블릿에서 앱 목록을 아직 받지 못했어요. 태블릿이 이 계정에 로그인·가족 연결돼 있는지, 앱이 켜져 있는지 확인하고 ‘목록 다시 받기’를 눌러 주세요.',
      'parent.apps.warnNoTime': '받은 시각을 아직 알 수 없어요. 태블릿이 연결되면 새 시각으로 채워져요.',
      'parent.apps.msgSent': '태블릿에 목록을 다시 보내 달라고 했어요 · 잠시 기다려 주세요…',
      'parent.apps.msgOffline': '태블릿이 지금 오프라인이에요 · 태블릿 연결 후 자동 반영돼요',
      'parent.apps.msgDone': '목록을 새로 받았어요 · 앱 {n}개',
      'parent.apps.msgFail': '요청을 보내지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.',
      'parent.apps.toastSent': '태블릿에 앱 목록을 다시 보내 달라고 했어요',
      'parent.apps.toastOffline': '태블릿 연결 후 자동 반영돼요',
      'parent.apps.needLogin': '먼저 로그인해 주세요',

      'parent.bg.white_pastel': '화이트 파스텔',
      'parent.bg.mint': '민트',
      'parent.bg.sky': '하늘',
      'parent.bg.lavender': '라벤더',
      'parent.bg.cream': '크림',
      'parent.bg.peach': '피치',
      'parent.bg.white': '화이트',

      /* 부모님 폰 · 프리미엄 팝업 */
      'parent.premium.title': '별별 탐험대 프리미엄',
      'parent.premium.sub': '평생 무료 기본판과 준비 중인 비콘 플러스 기능을 확인해요',
      'parent.premium.roadmap': '요금제와 기능 안내',
      'parent.premium.saveClose': '저장하고 닫기',
      'parent.group.call': '생활 미션 · 칭찬 · 목소리',
      'parent.group.time': '시간 · 소리 · 영상 · 눈 보호',
      'parent.group.wish': '약속 쿠폰 · 목소리',
      'parent.group.acct': '알림 · 앱 연결 · 계정',
      'parent.group.report': '사용 리포트',
      'parent.group.default': '세부 설정',
      'parent.rep.monthTitle': '이번 달 사용',
      'parent.rep.daysTitle': '날짜별 자세히',
      'parent.rep.monthsTitle': '월별',
      'parent.rep.total': '총 사용',
      'parent.rep.days': '출석일',
      'parent.rep.edu': '<i style="background:#4cc47c"></i>교육·학습',
      'parent.rep.video': '<i style="background:#f4765c"></i>유튜브·영상',
      'parent.rep.other': '<i style="background:#cfc9e8"></i>기타',
      'parent.rep.more': '지난 30일 모두 보기',
      /* 2026-12-05 · 리포트 보강 — 이번 주 · 또래 기준 · 앱별 · 눈 보호 */
      'parent.rep.weekTitle': '최근 7일 한눈에',
      'parent.rep.weekHint': '최근 7일 동안의 기록이에요. 막대 하나가 하루고, 점선은 하루 60분 기준이에요.',
      'parent.rep.weekTotalLabel': '최근 7일 모두 쓴 시간',
      'parent.rep.weekLearnDays': '학습한 날',
      'parent.rep.weekVideoDays': '영상 본 날',
      'parent.rep.weekPromiseDays': '약속 달성',
      'parent.rep.benchTitle': '또래 권장 기준과 비교',
      'parent.rep.benchHint': '또래에게 권하는 화면 시간과 나란히 놓고 봐요. 다른 집 아이들의 실제 기록이 아니라, 널리 쓰이는 <b>권장 기준</b>이에요.',
      'parent.rep.benchNote': '권장 기준은 세계보건기구(WHO, 만 2~4세)와 미국소아과학회(AAP, 만 2~5세)가 권하는 <b>하루 화면 60분 이내</b>예요. 학습과 영상의 비율은 정해진 권고가 없어 <b>우리 집 목표(학습 50% 이상)</b>로 보여 줘요.',
      'parent.rep.appsTitle': '앱별 사용 시간',
      'parent.rep.rangeToday': '오늘',
      'parent.rep.rangeWeek': '최근 7일',
      'parent.rep.eyeTitle': '눈 보호 기록',
      'parent.rep.eyeHint': '화면에 <b>30cm 안쪽</b>으로 가까워질 때마다 도래가 알려 준 횟수예요. 하루에 몇 번 알려 줬는지 볼 수 있어요.',
      'parent.rep.minUnit': '분',
      'parent.rep.dayUnit': '{n}일',
      'parent.rep.daysBadge14': '14일',
      'parent.rep.daysBadge30': '30일',
      'parent.rep.monthsBadge': '{n}개월',
      'parent.rep.daysHint': '최근 {n}일 · 어떤 앱을 몇 분 썼는지',
      'parent.rep.moreLess': '최근 14일만 보기',
      'parent.rep.monthSub': '출석 {d}일 · 교육 {e} / 유튜브 {v}',
      'parent.rep.ratioLine': '교육 {e}% · 유튜브·영상 {v}% · 기타 {o}%',
      'parent.rep.noMonthYet': '이번 달 기록이 아직 없어요.',
      'parent.rep.noUsage': '아직 사용 기록이 없어요. 태블릿을 켜 두면 10분 안에 채워져요.',
      'parent.rep.noMonths': '월별 기록이 아직 없어요.',
      'parent.rep.noDays': '기록이 아직 없어요.',
      'parent.rep.noAppsThatDay': '앱별 기록 없음',
      'parent.rep.needAccess': '태블릿에서 사용 정보 접근이 꺼져 있어요. 태블릿 설정 > 앱 > 특별한 접근 > 사용 정보 접근에서 허용해 주세요.',
      'parent.rep.lastAt': '마지막 기록 {t}',
      'parent.rep.diffSame': '지난주와 비슷해요',
      'parent.rep.diffLess': '지난주보다 {n} 적어요',
      'parent.rep.diffMore': '지난주보다 {n} 많아요',
      'parent.rep.weekBest': '가장 많이 쓴 날 · {d} {t}',
      'parent.rep.weekNoData': '이번 주 기록이 아직 없어요. 태블릿을 켜 두면 채워져요.',
      'parent.rep.guide60': '60분',
      'parent.rep.benchScreen': '하루 화면 시간',
      'parent.rep.benchVideo': '하루 영상 시간',
      'parent.rep.benchLearn': '학습 비중',
      'parent.rep.benchVsMin': '/ 기준 {n}분',
      'parent.rep.benchVsPct': '/ 목표 {n}%',
      'parent.rep.within': '기준 안',
      'parent.rep.overBy': '기준보다 {n} 많아요',
      'parent.rep.goalMet': '목표 달성',
      'parent.rep.goalShort': '목표보다 {n}%p 낮아요',
      'parent.rep.appCatEdu': '학습',
      'parent.rep.appCatVideo': '영상',
      'parent.rep.appCatOther': '기타',
      'parent.rep.appShare': '전체의 {n}%',
      'parent.rep.appDays': '{n}일 사용',
      'parent.rep.appMore': '+{n}개 더 · 합계 {t}',
      'parent.rep.appNone': '앱별 기록이 아직 없어요. 태블릿에서 20초 넘게 쓴 앱부터 쌓여요.',
      'parent.rep.appsNote': '20초 넘게 쓴 앱만 세요. 태블릿이 10분마다 새로 보내요.',
      'parent.rep.top1': '1위 {n} {t}',
      'parent.rep.eyeBadgeN': '이번 주 {n}회',
      'parent.rep.eyeBadgePre': '기록 전',
      'parent.rep.eyeBest': '가장 많았던 날 · {d} · {n}회',
      'parent.rep.eyeNone': '이번 주에는 30cm 안쪽으로 가까워진 알림이 없었어요.',
      'parent.rep.eyeOff': '태블릿에서 눈 보호를 켜면 알림 횟수가 여기에 쌓여요.',
      'parent.rep.eyeNoHist': '태블릿이 새 버전으로 기록을 보내면 여기에 쌓여요.',
      'parent.rep.eyeNow': '지금 화면 거리 약 {n}cm',
      'parent.rep.eyeLast': '마지막으로 잰 화면 거리 약 {n}cm · {t} · {ago}',
      'parent.rep.eyeLastNoTime': '마지막으로 잰 화면 거리 약 {n}cm',
      'parent.rep.eyePaused': '태블릿에서 눈 보호가 꺼져 있어요.',
      'parent.rep.eyePerm': '태블릿 카메라 권한이 없어 재지 못해요.'
    },

    en: {
      /* common */
      'common.close': 'Close',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.settings': 'Settings',
      'common.saveClose': 'Save and close',
      'common.login': 'Log in',
      'common.logout': 'Log out',
      'common.language': 'Language',
      'common.languageNote': 'Learning screens stay in Korean',

      /* tablet · top bar */
      'kid.tagline': 'A little universe where learning is fun',
      'kid.homeAria': 'Go to home',
      'kid.drawer': 'App drawer',
      'kid.drawerAria': 'Open app drawer',
      'kid.guardian': 'Parents',
      'kid.guardianAria': 'Open parent menu',
      'kid.starUnit': 'stars',

      /* tablet · home */
      'kid.home.sub': 'Tap the app you want to open today',
      'kid.home.starTitle': 'Stars collected today',
      'kid.home.starTitleHtml': '<span aria-hidden="true">⭐</span> Stars today',
      'kid.home.cheerFrom': 'Cheering from Mom & Dad',
      'kid.home.cheerSuffix': '’s cheer',
      'kid.external.title': '📚 Learning reward from other apps',
      'kid.external.hint': 'Come back after studying in a learning app and we will check the time.',
      'kid.reward.title': 'YouTube Kids',
      /* 2026-12-18 · Korean text that stayed in English mode (C-1) */
      'kid.home.lessonDone': 'Learning {label} · +1 star',
      'kid.home.lessonNext': 'Learning {label} → 1 star',
      'kid.home.lessonTitle': 'Finish 2 learning sessions to get 1 star',
      'kid.shop.couponHint': 'Open a promise you set with your parents or a wish you picked yourself with the wish coupons you collect.',
      'kid.book.lifeSub': 'Today\u2019s missions {done} / {total}',
      'kid.book.lifeStarGot': ' · star collected ⭐',
      'kid.book.lifeNoteAll': 'It counts once a parent checks it. Finish all five and you get 1 star!',
      'kid.book.lifeNoteStar': 'You get 1 star once a parent checks it!',
      'kid.book.lifeNoteFull': 'You collected all of today\u2019s daily stars. You can keep doing missions!',
      'kid.wish.bannerTitle': 'Pick this week\u2019s wish card',
      'kid.wish.bannerBtn': 'Choose this week\u2019s wish card',

      /* tablet · tabs */
      'kid.tab.home': 'Home',
      'kid.tab.garage': 'Garage',
      'kid.tab.board': 'Star map',
      'kid.tab.shop': 'Wish coupons',
      'kid.tab.guardian': 'Parents',

      /* tablet · popups */
      'kid.launch.title': 'No apps connected yet',
      'kid.rewardModal.picks': 'Good channels for a 4-year-old',
      'kid.pick.title': 'Choose an app',
      'kid.pick.search': 'Search by app name',
      'kid.pick.searchAria': 'Search apps to connect',
      'kid.pin.title': '🔒 Parents only',
      'kid.pin.sub': 'This is a question only adults can answer. Please type the answer.',
      'kid.pin.ok': 'OK',
      'kid.login.skipNote': 'You can start without signing in. Remote parent controls, alerts, and cloud backup require signing in.',

      /* tablet · parents (device settings) */
      'kid.guardian.title': 'Parents · Device settings',
      'kid.guardian.sub': 'Internet · Account · App updates',
      'kid.guardian.noteTitle': 'Detailed controls are on the parent phone',
      'kid.guardian.noteBody': 'Time limits, bedtime lock, YouTube Kids time, star gifts, promise coupons and app links are all set on the parent phone. Only <b>device settings</b> that a child must not touch are left on this tablet.',
      'kid.guardian.parentLink': 'Copy parent phone address',
      'kid.guardian.quick': 'Quick controls',
      'kid.guardian.netTile': 'Internet',
      'kid.guardian.netCheck': 'Check again',
      'kid.guardian.drawerTitle': 'All apps drawer',
      'kid.guardian.drawerHint': 'Open an installed app',
      'kid.guardian.drawerOpen': 'Open drawer',
      'kid.guardian.setupPermBody': 'On a new tablet, turn on these two once. Set <b>Default home app</b> so the Home button returns to Byeol Explorers. Allow <b>Display over other apps</b> so the “← Study room” button and eye-protection warning appear above study apps. These buttons never show on the child’s home screen.',
      'kid.guardian.eyeTitle': 'Eye protection (distance warning)',
      'kid.guardian.eyeBody': 'When <span class="kid-name">the child</span> holds the screen too close to the face, Dorae appears and asks <b>Shall we step back one step?</b> It only checks once a minute how large the face looks, and photos are <b>never saved or sent</b>. Turn it on or off on the parent phone, <b>Time · Bedtime</b> tab.',
      'kid.guardian.eyeState': 'Status',
      'kid.guardian.eyeAllow': 'Allow camera',
      'kid.guardian.acctTitle': 'Account',
      'kid.guardian.acctBody': 'Sign in with the <b>same account</b> as the parent phone and stars, progress and coupons carry over. This tablet still works without signing in.',
      'kid.guardian.famTitle': 'Family link · Sync',
      'kid.guardian.famBadge': 'Match records with the parent phone',
      'kid.guardian.updTitle': 'App update',
      'kid.guardian.starResetTitle': 'Reset collected stars',
      'kid.guardian.starResetBody': 'Sets the stars you have, gift stars and stars placed on the star map back to <b>0</b>. Learning progress, wish coupons and the collection stay. It applies to the tablet and the parent phone together.',
      'kid.guardian.starResetGo': 'Reset collected stars',
      'kid.guardian.updBadge': 'Checking',
      'kid.guardian.updBody': 'Check the app version on this tablet and download a new version right here. The web screen updates itself.',
      'kid.guardian.updCheck': 'Check for updates',
      'kid.guardian.updAuto': 'Remote auto update now',
      'kid.guardian.groupDevice': 'Device · Protection',
      'kid.guardian.groupDisplay': 'Display · Lock',
      'kid.guardian.groupAccount': 'Account · Updates',
      'kid.guardian.groupReset': 'Reset',
      'kid.guardian.langTitle': 'Language',
      'kid.guardian.langBody': 'Choose the language of the guidance text on this tablet. Learning screens stay in Korean.',
      'kid.guardian.bgTitle': 'Background color',
      'kid.guardian.bgBody': 'Choose the tablet background. Tap a color and it changes right away; the parent phone can pick the same color too. Learning screens stay the same.',
      'kid.guardian.bg.mint': 'Mint',
      'kid.guardian.bg.sky': 'Sky',
      'kid.guardian.bg.lavender': 'Lavender',
      'kid.guardian.bg.cream': 'Cream',
      'kid.guardian.bg.peach': 'Peach',
      'kid.guardian.bg.white': 'White',
      'kid.guardian.bgSet': '{name} background applied',

      /* tablet · garage */
      'kid.garage.title': '🚓 My garage',
      'kid.garage.sub': 'Tap a part picture to put it on the car, or drag it out to take it off',
      'kid.garage.open': 'Open garage ›',
      'kid.garage.desc': 'Decorate your own car!',
      'kid.garage.decoTab': 'Decorate garage',
      'kid.garage.morphTab': 'Transforming cars',
      'kid.garage.morphHint': 'Pick a transforming car and the car changes to it. Colors, wheels and lights are attached in Decorate garage.',
      'kid.garage.morphUsing': 'In use',
      'kid.garage.morphDo': 'Transform',
      'kid.garage.morphFrom': 'From Lv.{lv}',
      'kid.garage.morphTickets': ' tickets',

      /* parent phone */
      'parent.headTitle': 'Byeol Explorers · Parents',
      'parent.premium': 'Premium',
      'parent.sumStars': 'Stars',
      'parent.sumMap': 'Star map',
      'parent.sumLearn': 'Studied today',
      'parent.sumCoupon': 'Wish coupons',
      'parent.tab.call': 'Calls',
      'parent.tab.time': 'Limits',
      'parent.tab.wish': 'Coupons',
      'parent.tab.acct': 'Account',
      'parent.tab.report': 'Report',
      'parent.quickTitle': 'Quick controls',
      'parent.qtScreenOff': 'Screen off',
      'parent.qtScreenOffSub': 'Turns off the tablet screen only',
      'parent.qtScreenOffCountdown': 'Screen off in {n}s',
      'parent.qtScreenOffCountdownSub': 'The tablet screen turns off after 5 seconds · Cancel now to stop it',
      'parent.qtScreenOffCounting': 'Off in {n}s…',
      'parent.qtScreenOffCancel': 'Cancel',
      'parent.qtScreenOffCancelled': 'Screen off cancelled',
      'parent.qtScreenOffOffline': 'While offline, a request older than 2 minutes may not run on the tablet. Please tap again once it is connected.',
      /* 2026-12-25 · screen-off request sent / tablet confirmed / failed or no response */
      'parent.qtScreenOffWaiting': 'Request sent · Waiting for the tablet to confirm…',
      'parent.qtScreenOffOk': 'Confirmed · tablet screen turned off',
      'parent.qtScreenOffFail': 'Screen off failed · Please tap again',
      'parent.qtScreenOffUnsupported': 'Screen off isn’t available on this tablet',
      'parent.qtScreenOffExpired': 'No response · Please tap again',
      'parent.qtScreenOffSent': 'Screen-off request sent · Waiting for the tablet to confirm',
      'parent.qtScreenOffSavedOffline': 'Screen off saved · delivered if the tablet connects within 2 minutes',
      'parent.qtScreenOffDone': 'Turned off the tablet screen',
      'parent.qtLock': 'Tablet screen lock',
      'parent.qtLockSub2': 'Let learning & apps rest',
      'parent.qtCall': 'Call the child',
      'parent.qtCallSub': 'Pick one of 6 messages',

      /* parent · login */
      'parent.login.title': 'Parent sign-in',
      'parent.login.langAria': 'Choose language',
      'parent.login.hint': 'Sign in with the <b>same account</b> first used on the tablet and your child\u2019s records continue here right away.',
      'parent.login.kakao': 'Continue with KakaoTalk',
      'parent.login.google': 'Continue with Google',
      'parent.login.orEmail': 'or with email',
      'parent.login.email': 'Email',
      'parent.login.password': 'Password',
      'parent.login.emailPh': 'Enter email address',
      'parent.login.passwordPh': 'Parent account password',
      'parent.login.submit': 'Log in',
      'parent.login.signup': 'Sign up',
      'parent.login.foot': 'This screen is for the parent phone only.',
      /* parent · look around with a sample (2026-12-25) */
      'parent.login.sample': 'Look around with a sample',
      'parent.login.sampleNote': 'Preview the parent screen with pretend sample data. Nothing connects to your real records or device.',
      'parent.sample.banner': 'Sample preview · Nothing is saved to your real device',
      'parent.sample.exit': 'Back to sign-in',
      'parent.sample.head': 'Sample preview · not saved',
      'parent.sample.acctWho': 'Sample preview screen · nothing is saved to your real account or records',
      'parent.sample.roleWho': 'Sample preview · Not connected to any real family',

      /* parent · first-login child profile gate (2026-12-05) */
      'parent.childGate.title': 'Tell us about your child',
      'parent.childGate.sub': 'You only enter the name and birthday once.',
      'parent.childGate.name': 'Child\u2019s name',
      'parent.childGate.namePh': 'Child\u2019s name',
      'parent.childGate.birth': 'Date of birth',
      'parent.childGate.yearAria': 'Birth year',
      'parent.childGate.monthAria': 'Birth month',
      'parent.childGate.dayAria': 'Birth day',
      'parent.childGate.year': 'Year',
      'parent.childGate.month': 'Month',
      'parent.childGate.day': 'Day',
      'parent.childGate.yearOpt': '{n}',
      'parent.childGate.monthOpt': '{n}',
      'parent.childGate.dayOpt': '{n}',
      'parent.childGate.hint': 'Saved to your family record, so other phones that sign in won\u2019t ask again.',
      'parent.childGate.save': 'Save and start',
      'parent.childGate.needName': 'Please enter your child\u2019s name.',
      'parent.childGate.needBirth': 'Please choose the full date of birth.',
      'parent.childGate.saving': 'Saving\u2026',
      'parent.childGate.saved': 'Saved {name}\u2019s details.',
      'parent.childGate.savedLocal': 'Saved on this phone. We\u2019ll add it to your family record when you are online.',

      /* parent · family link */
      'parent.join.title': 'Connect our tablet',
      'parent.join.hint': 'Enter the 8-digit code from the tablet under <b>Parents → Device settings → Family link</b> (it lasts 15 minutes), then choose whether you are <b>Mom</b> or <b>Dad</b>. You only do this once; next time your account connects automatically.',
      'parent.join.code': 'Family code (8 digits)',
      'parent.join.role': 'My role',
      'parent.join.name': 'Name (optional)',
      'parent.join.connect': 'Connect',
      'parent.join.foot': 'When Mom and Dad each sign in with their own account, calls, voice messages and notifications show who sent them.',

      /* parent · call & praise */
      'parent.call.habitTitle': 'Daily mission check',
      'parent.call.habitHint': 'The child pressed <b>All done</b>. Please check it. Approving adds it to today\u2019s missions on the tablet, and <b>all five daily missions earn one star</b>.',
      'parent.call.cardTitle': 'Call the child',
      'parent.call.cardHint': 'Dorae appears on the tablet and speaks with the <b>recorded voice of Mom or Dad</b>. Without a recording, a warm voice reads it.',
      'parent.call.meal': 'Meal time',
      'parent.call.mealSub': 'To the table!',
      'parent.call.brush': 'Brush teeth',
      'parent.call.brushSub': 'Sparkling teeth',
      'parent.call.bed': 'Bedtime',
      'parent.call.bedSub': 'Off to dreamland',
      'parent.call.come': 'Come here',
      'parent.call.comeSub': 'A big hug',
      'parent.call.clean': 'Tidy up',
      'parent.call.cleanSub': 'Toys away',
      'parent.call.wash': 'Wash up',
      'parent.call.washSub': 'Warm wash',
      'parent.call.sender': 'From',
      'parent.praise.title': 'Praise stamp',
      'parent.praise.hint': 'A praise stamp lands on the tablet with fireworks. Bonus stars are added to the child\u2019s stars right away.',
      'parent.praise.bonus': 'Bonus stars',
      'parent.praise.stamp': 'Stamp praise!',
      'parent.voice.title': 'Send a voice note',
      'parent.voice.hint': 'Record briefly and send right away. Not saved, played only once. (max 5 seconds)',
      'parent.voice.rec': 'Record',
      'parent.voice.stop': 'Stop',
      'parent.voice.preview': 'Preview',
      'parent.voice.send': 'Send',

      /* parent · time */
      'parent.time.sleepTitle': 'Bedtime & rest limits',
      'parent.time.sleepHint': 'At the set time a lock screen appears on the tablet and learning and apps are blocked. Dorae gives a heads-up 5 and 1 minutes before.',
      'parent.time.lockOn': 'Turn on time limit',
      'parent.time.lockStart': 'Limit starts',
      'parent.time.lockEnd': 'Limit ends',
      'parent.time.volTitle': 'Volume limit',
      'parent.time.ytTitle': 'YouTube Kids',
      /* v0.9.66 · what to do when the YouTube reward time ends */
      'parent.yt.endAction': 'When time ends',
      'parent.yt.endActionSub': 'When the YouTube Kids reward time is over',
      'parent.yt.endScreenOff': 'Screen off (default)',
      'parent.yt.endLock': 'Lock screen',
      'parent.yt.endHome': 'Study room only',
      'parent.yt.endHint': 'On a tablet without device-admin permission, “Screen off” switches to the lock screen automatically.',
      'parent.time.mapTitle': 'Star map',
      'parent.time.eyeTitle': 'Eye protection',
      'parent.time.eyeHintShort': 'Distance warning',
      'parent.time.eyeTitleHtml': 'Eye protection <small>Distance warning</small>',
      'parent.eye.nearLabel': 'Distance threshold',
      'parent.eye.nearHint': 'The nearer the setting, the closer she must lean to get a warning',
      'parent.eye.near25': 'Near 25 cm',
      'parent.eye.near30': 'Normal 30 cm',
      'parent.eye.near35': 'Far 35 cm',
      'parent.eye.intervalLabel': 'Check interval',
      'parent.eye.intervalHint': 'A shorter interval catches her sooner, but the camera indicator and status bar may appear more often',
      'parent.eye.intervalAria': 'Eye protection check interval',
      'parent.eye.interval10': '10s',
      'parent.eye.interval30': '30s',
      'parent.eye.interval60': '60s',
      'parent.wish.promiseTitle': 'Promise coupons',
      'parent.wish.voiceTitle': 'Mom · Dad voice',

      /* parent · app & account */
      'parent.acct.pushTitle': 'Lock screen alerts',
      'parent.acct.slotTitle': 'Home screen app links',
      'parent.acct.updTitle': 'Tablet app update',
      'parent.acct.mgmtTitle': 'Tablet app management',
      'parent.acct.lockTitle': 'Parent app password',
      'parent.acct.roleTitle': 'Family link · My role',
      'parent.acct.cardTitle': 'Account',
      'parent.acct.refresh': 'Refresh',
      'parent.acct.password': 'Change password',
      'parent.acct.langTitle': 'Language',
      'parent.acct.langHint': 'Choose the language of the parent phone screen. Learning screens on the tablet stay in Korean.',
      'parent.acct.tabBgTitle': 'Tablet background',
      'parent.acct.tabBgHint': 'Change the tablet background here. Tap a color and the tablet switches within a minute; the tablet\u2019s guardian settings can pick the same color too. Learning screens stay the same.',
      'parent.acct.pbgTitle': 'Parent app background',
      'parent.acct.pbgHint': 'Choose the background of this parent phone only. It does not affect the tablet and is saved on this phone alone.',
      'parent.acct.tabBgSaved': 'The tablet switches to the new background within a minute.',
      'parent.acct.tabBgToast': '{name} background applied',
      'parent.acct.savingNow': 'Saving…',
      'parent.acct.tabBgNoFam': 'Connect the family first, then you can change it.',
      'parent.acct.bgFailed': 'Could not save. Please try again.',
      'parent.acct.pbgSaved': 'Changed the background on this phone.',

      /* 2026-12-18 · app list status · request list again */
      'parent.apps.refresh': 'Request list again',
      'parent.apps.lastAt': 'Last list received from tablet: {time} · {n} apps',
      'parent.apps.lastAtNoTime': 'List received from tablet: {n} apps · time not recorded yet',
      'parent.apps.emptyLine': 'The list received from the tablet is empty · {time}',
      'parent.apps.noneLine': 'No app list received from the tablet yet.',
      'parent.apps.warnStale': 'No new list for over 24 hours. The tablet may be off or offline — tap ‘Request list again’ below.',
      'parent.apps.warnEmpty': 'The list the tablet sent is empty. Check whether the tablet has any launchable apps.',
      'parent.apps.warnNone': 'No app list has arrived from the tablet yet. Check that the tablet is signed in and linked to this family, then tap ‘Request list again’.',
      'parent.apps.warnNoTime': 'The time the list was received is not recorded yet. It fills in when the tablet connects.',
      'parent.apps.msgSent': 'Asked the tablet to send the list again · please wait…',
      'parent.apps.msgOffline': 'The tablet is offline now · it updates automatically once connected',
      'parent.apps.msgDone': 'New list received · {n} apps',
      'parent.apps.msgFail': 'Couldn’t send the request. Check the internet and tap again.',
      'parent.apps.toastSent': 'Asked the tablet to resend the app list',
      'parent.apps.toastOffline': 'Updates automatically once the tablet connects',
      'parent.apps.needLogin': 'Please sign in first',

      'parent.bg.white_pastel': 'White pastel',
      'parent.bg.mint': 'Mint',
      'parent.bg.sky': 'Sky',
      'parent.bg.lavender': 'Lavender',
      'parent.bg.cream': 'Cream',
      'parent.bg.peach': 'Peach',
      'parent.bg.white': 'White',

      /* parent · premium sheet */
      'parent.premium.title': 'Byeol Exploration Team Premium',
      'parent.premium.sub': 'Check the lifetime-free basics and the coming Beacon Plus features',
      'parent.premium.roadmap': 'Plans and features',
      'parent.premium.saveClose': 'Save and close',
      'parent.group.call': 'Missions · Praise · Voice',
      'parent.group.time': 'Time · Sound · Video · Eye care',
      'parent.group.wish': 'Promise coupons · Voice',
      'parent.group.acct': 'Alerts · App links · Account',
      'parent.group.report': 'Usage report',
      'parent.group.default': 'Settings',
      'parent.rep.monthTitle': 'This month',
      'parent.rep.daysTitle': 'Day by day',
      'parent.rep.monthsTitle': 'Monthly',
      'parent.rep.total': 'Total time',
      'parent.rep.days': 'Days used',
      'parent.rep.edu': '<i style="background:#4cc47c"></i>Learning',
      'parent.rep.video': '<i style="background:#f4765c"></i>Video',
      'parent.rep.other': '<i style="background:#cfc9e8"></i>Other',
      'parent.rep.more': 'Show all 30 days',
      'parent.rep.weekTitle': 'Last 7 days at a glance',
      'parent.rep.weekHint': 'The last 7 days. Each bar is one day and the dashed line is the 60-minute-a-day guide.',
      'parent.rep.weekTotalLabel': 'Total time in the last 7 days',
      'parent.rep.weekLearnDays': 'Learning days',
      'parent.rep.weekVideoDays': 'Video days',
      'parent.rep.weekPromiseDays': 'Promise days',
      'parent.rep.benchTitle': 'How this compares',
      'parent.rep.benchHint': 'We put the screen time recommended for this age beside ours. It is the widely used <b>guideline</b>, not other children’s actual records.',
      'parent.rep.benchNote': 'The guideline comes from the WHO (ages 2–4) and the AAP (ages 2–5): <b>no more than 60 minutes of screen time a day</b>. There is no official learning-to-video ratio, so this shows <b>our family goal (50% or more learning)</b>.',
      'parent.rep.appsTitle': 'Time by app',
      'parent.rep.rangeToday': 'Today',
      'parent.rep.rangeWeek': 'Last 7 days',
      'parent.rep.eyeTitle': 'Eye-care record',
      'parent.rep.eyeHint': 'How many times Dorae warned her for leaning closer than <b>30 cm</b>. You can see the count for each day.',
      'parent.rep.minUnit': ' min',
      'parent.rep.dayUnit': '{n} d',
      'parent.rep.daysBadge14': '14 days',
      'parent.rep.daysBadge30': '30 days',
      'parent.rep.monthsBadge': '{n} mo',
      'parent.rep.daysHint': 'Last {n} days · which app for how long',
      'parent.rep.moreLess': 'Show only 14 days',
      'parent.rep.monthSub': '{d} days · learning {e} / video {v}',
      'parent.rep.ratioLine': 'Learning {e}% · Video {v}% · Other {o}%',
      'parent.rep.noMonthYet': 'No records yet this month.',
      'parent.rep.noUsage': 'No usage records yet. Keep the tablet on and it fills in within 10 minutes.',
      'parent.rep.noMonths': 'No monthly records yet.',
      'parent.rep.noDays': 'No records yet.',
      'parent.rep.noAppsThatDay': 'No app records',
      'parent.rep.needAccess': 'Usage access is off on the tablet. Allow it in Settings > Apps > Special access > Usage access.',
      'parent.rep.lastAt': 'Last record {t}',
      'parent.rep.diffSame': 'About the same as last week',
      'parent.rep.diffLess': '{n} less than last week',
      'parent.rep.diffMore': '{n} more than last week',
      'parent.rep.weekBest': 'Busiest day · {d}, {t}',
      'parent.rep.weekNoData': 'No records yet this week. Keep the tablet on and they fill in.',
      'parent.rep.guide60': '60 min',
      'parent.rep.benchScreen': 'Screen time per day',
      'parent.rep.benchVideo': 'Video per day',
      'parent.rep.benchLearn': 'Learning share',
      'parent.rep.benchVsMin': '/ guide {n} min',
      'parent.rep.benchVsPct': '/ goal {n}%',
      'parent.rep.within': 'Within guide',
      'parent.rep.overBy': '{n} over the guide',
      'parent.rep.goalMet': 'Goal met',
      'parent.rep.goalShort': '{n} points below goal',
      'parent.rep.appCatEdu': 'Learning',
      'parent.rep.appCatVideo': 'Video',
      'parent.rep.appCatOther': 'Other',
      'parent.rep.appShare': '{n}% of total',
      'parent.rep.appDays': 'used on {n} days',
      'parent.rep.appMore': '+{n} more · {t} total',
      'parent.rep.appNone': 'No app records yet. Apps used more than 20 seconds start to appear.',
      'parent.rep.appsNote': 'Only apps used more than 20 seconds are counted. The tablet refreshes every 10 minutes.',
      'parent.rep.top1': '#1 {n} {t}',
      'parent.rep.eyeBadgeN': '{n}× this week',
      'parent.rep.eyeBadgePre': 'No record yet',
      'parent.rep.eyeBest': 'Most on {d} · {n}×',
      'parent.rep.eyeNone': 'No too-close warnings this week.',
      'parent.rep.eyeOff': 'Turn on eye care on the tablet and the warnings will be counted here.',
      'parent.rep.eyeNoHist': 'They will appear here once the tablet sends the new record.',
      'parent.rep.eyeNow': 'About {n} cm from the screen now',
      'parent.rep.eyeLast': 'Last measured screen distance: about {n} cm · {t} · {ago}',
      'parent.rep.eyeLastNoTime': 'Last measured screen distance: about {n} cm',
      'parent.rep.eyePaused': 'Eye care is off on the tablet.',
      'parent.rep.eyePerm': 'No camera permission on the tablet, so it cannot measure.'
    }
  };



  /* ── 차고 · 조립식 파츠(차체·도색·입체 장비) ───────────────────
     2026-12-06 차고를 '차체 + 색상 + 장비 + 바퀴' 조립식으로 바꾸면서
     부품 이름과 안내 문구를 한/영으로 함께 넣는다. */
  var GARAGE_PARTS = {
    'police.patrol':  ['1단계 순찰차', 'Step 1 patrol car'],
    'police.special': ['2단계 특수 경찰차', 'Step 2 special police car'],
    'police.ladder':  ['3단계 사다리 구조차', 'Step 3 ladder truck'],
    'police.robot':   ['4단계 변신 로봇', 'Step 4 robot mode'],
    'frame.patrol':    ['순찰차', 'Patrol car'],
    'frame.swat':      ['특공 밴', 'SWAT van'],
    'frame.highway':   ['고속도로 순찰차', 'Highway patrol car'],
    'frame.sports':    ['스포츠카', 'Sports car'],
    'frame.suv':       ['오프로드 SUV', 'Off-road SUV'],
    'frame.armor':     ['경찰 장갑차', 'Police armored car'],
    'frame.fire':      ['소방차', 'Fire truck'],
    'frame.ambulance': ['구급차', 'Ambulance'],
    'frame.bus':       ['순찰 버스', 'Patrol bus'],
    'frame.truck':     ['픽업 트럭', 'Pickup truck'],
    'frame.space':     ['우주 탐사차', 'Space rover'],
    'paint.none':     ['없음', 'None'],
    'paint.blue':     ['파랑', 'Blue'],
    'paint.red':      ['빨강', 'Red'],
    'paint.yellow':   ['노랑', 'Yellow'],
    'paint.mint':     ['민트', 'Mint'],
    'paint.black':    ['검정', 'Black'],
    'paint.white':    ['하양', 'White'],
    'paint.purple':   ['보라', 'Purple'],
    'paint.pink':     ['분홍', 'Pink'],
    'wheels.none':    ['바퀴 빼기', 'No wheels'],
    'wheels.standard':['기본 바퀴', 'Standard wheels'],
    'wheels.sport':   ['스포츠 바퀴', 'Sport wheels'],
    'wheels.offroad': ['험로 바퀴', 'Off-road wheels'],
    'wheels.swat':    ['특공 험로 바퀴', 'SWAT off-road wheels'],
    'wheels.thunder': ['번개 휠', 'Lightning wheels'],
    'wheels.turbo':   ['경찰 본부 터보 바퀴', 'HQ turbo wheels'],
    'wheels.monster': ['몬스터 트럭 바퀴', 'Monster truck wheels'],
    'wheels.neon':    ['네온 바퀴', 'Neon wheels'],
    'wheels.gold':    ['골드 바퀴', 'Gold wheels'],
    'light.none':     ['경광등 빼기', 'No siren'],
    'light.redblue':  ['빨강·파랑 경광등', 'Red and blue siren'],
    'light.gold':     ['황금 경광등', 'Golden siren'],
    'light.rainbow':  ['무지개 경광등', 'Rainbow siren'],
    'light.flash':    ['빨강·파랑 고속 플래시', 'Fast red and blue flash'],
    'light.star':     ['황금 별빛 사이렌', 'Golden starlight siren'],
    'light.laser':    ['경찰 특공 레이저 경광등', 'Tactical laser siren'],
    'accRoof.none':   ['지붕 비우기', 'Clear the roof'],
    'accRoof.cargo':  ['구조 장비 상자', 'Rescue gear box'],
    'accRoof.cannon': ['물대포', 'Water cannon'],
    'accRoof.rotor':  ['지붕 프로펠러', 'Roof propeller'],
    'accRear.none':   ['뒤 비우기', 'Clear the rear'],
    'accRear.spoiler':['레이싱 스포일러', 'Racing spoiler'],
    'accRear.antenna':['통신 안테나', 'Radio antenna'],
    'accRear.rocket': ['로켓 부스터', 'Rocket booster'],
    'crew.none':      ['대원 쉬기', 'Crew rests'],
    'crew.dorae':     ['도래', 'Dorae'],
    'crew.robot':     ['꼬마 변신 로봇', 'Little robot'],
    'crew.block':     ['네모 블록 친구', 'Block friend'],
    'crew.fairy':     ['반짝 별 요정', 'Star fairy'],
    'crew.cop':       ['경찰관 도래', 'Officer Dorae'],
    'crew.lulu':      ['순찰 고양이 루루', 'Patrol cat Lulu'],
    'crew.bbobbo':    ['경찰 로봇 삐뽀', 'Police robot Bbobbo'],
    'scene.base':     ['정비소', 'Repair shop'],
    'scene.police':   ['경찰 본부 기지', 'Police HQ base'],
    'scene.road':     ['동네 도로', 'Neighborhood road'],
    'scene.forest':   ['초록 숲', 'Green forest'],
    'scene.ocean':    ['푸른 바다', 'Blue ocean'],
    'scene.night':    ['밤하늘 별길', 'Night sky road'],
    'scene.hq':       ['별별 경찰 본부', 'Byeolbyeol police HQ'],
    'scene.nightcity':['심야 순찰 도시', 'Midnight patrol city'],
    'scene.space':    ['우주 경찰 기지', 'Space police base']
  };
  var GARAGE_UI = {
    'kid.garage.sub':        ['한 단계씩 골라서 나만의 출동 차를 완성해요', 'Pick one step at a time and finish your own rescue car'],
    'kid.garage.subOld':     ['차체를 고르고, 색을 칠하고, 큰 장비를 붙여 보세요', 'Pick a body, paint it, then snap on big gear'],
    'kid.garage.openGarage': ['🎨 차고 꾸미기', '🎨 Decorate garage'],
    'kid.garage.hubMsg':     ['완성한 내 차를 한 단계씩 바꿔 볼 수 있어요.', 'You can change your finished car one step at a time.'],
    'kid.garage.next':       ['다음', 'Next'],
    'kid.garage.prev':       ['이전', 'Back'],
    'kid.garage.done':       ['완성!', 'Done!'],
    'kid.garage.doneToast':  ['완성! 🎉 멋진 내 차가 완성됐어요', 'Done! 🎉 Your car is ready'],
    'kid.garage.nextAria':   ['다음 단계로', 'Go to the next step'],
    'kid.garage.doneAria':   ['차고 완성하고 나가기', 'Finish the garage and leave'],
    'kid.garage.couponShort':['쿠폰 {n}장', '{n} tickets'],
    'kid.garage.dragHint':   ['부품을 손가락으로 끌어다 차에 놓으면 착! 하고 붙어요. 차에 붙은 부품을 바깥으로 끌거나 ×를 누르면 떨어져요.',
                              'Drag a part onto the car and it snaps on. Drag a part off the car or press × to take it off.'],
    'kid.garage.morphHint':  ['레벨이 오르면 변신 자동차가 열려요. 한 번 열린 차는 계속 탈 수 있어요. 색·바퀴·장비는 \'차고 꾸미기\'에서 붙여요.',
                              'Transforming cars unlock as your level goes up. Once opened, a car stays open. Colors, wheels and gear are attached in Decorate garage.'],
    'kid.garage.catFrame':   ['차체', 'Body'],
    'kid.garage.catPaint':   ['색상', 'Color'],
    'kid.garage.catWheels':  ['바퀴', 'Wheels'],
    'kid.garage.catLight':   ['경광등', 'Siren'],
    'kid.garage.catGear':    ['장비', 'Gear'],
    'kid.garage.catCrew':    ['대원', 'Crew'],
    'kid.garage.catScene':   ['배경', 'Scene'],
    'kid.garage.model.special': ['2단계 · 특수 경찰차', 'Step 2 · Special police car'],
    'kid.garage.model.ladder':  ['3단계 · 사다리 구조차', 'Step 3 · Ladder truck'],
    'kid.garage.model.robot':   ['4단계 · 변신 로봇', 'Step 4 · Robot mode'],
    'kid.garage.couponCount': ['소원 쿠폰 {n}장', 'Wish coupons ×{n}'],
    'kid.garage.unlockAt':   ['Lv.{lv} 달성 시 열림', 'Unlocks at Lv.{lv}'],
    'kid.garage.slotRoof':   ['지붕', 'Roof'],
    'kid.garage.slotRear':   ['뒤', 'Rear'],
    'kid.garage.backToPatrol': ['🚓 순찰차로 돌아가 부품 붙이기', '🚓 Back to the patrol car to add parts'],
    'kid.garage.pickPart':   ['부품을 골라 차에 붙여 보세요', 'Pick a part to put on your car'],
    'kid.garage.applyPart':  ['{name} 장착하기', 'Put on {name}'],
    'kid.garage.buyPart':    ['쿠폰 {n}장으로 구매하고 붙이기', 'Buy with {n} tickets and put on'],
    'kid.garage.attached':   ['{name}을(를) 붙였어요.', '{name} is on.'],
    'kid.garage.backPatrolMsg':  ['1단계 순찰차로 돌아왔어요.', 'Back to the step 1 patrol car.'],
    'kid.garage.backPatrolMsg2': ['1단계 순찰차로 돌아왔어요. 부품을 골라 붙여 보세요.', 'Back to the step 1 patrol car. Pick a part and put it on.'],
    'kid.garage.morphDone':  ['{name}로 변신했어요!', 'You transformed into {name}!'],
    'kid.garage.morphLockMsg': ['Lv.{lv} 달성 시 {name}이(가) 열려요! 별을 모아 레벨을 올려 봐요!', 'Reach Lv.{lv} to unlock {name}! Collect stars to level up!'],
    'kid.garage.lockMsg':    ['Lv.{lv} 달성 시 {name}이(가) 열려요. 별을 모아 레벨을 올려 봐요!', 'Reach Lv.{lv} to unlock {name}. Collect stars to level up!'],
    'kid.garage.needCoupon': ['쿠폰이 {n}장 필요해요. 지금은 {have}장이 있어요.', 'It needs {n} tickets. You have {have}.'],
    'kid.garage.previewMsg': ['미리보기예요. 쿠폰 {n}장으로 붙일 수 있어요.', 'This is a preview. You can put it on with {n} tickets.'],
    'kid.garage.alreadyOn':  ['{name}은(는) 이미 붙어 있어요.', '{name} is already on.'],
    'kid.garage.previewCancel': ['미리보기를 취소했어요.', 'Preview cancelled.'],
    'kid.garage.detached':   ['뗐어요. 다른 파츠로 바꿔 붙일 수 있어요.', 'Took it off. You can put on a different part.'],
    'kid.garage.noCoupon':   ['쿠폰이 모자라요.', 'Not enough tickets.'],
    'kid.garage.got':        ['{name}을(를) 얻어서 내 차에 붙였어요!', 'You got {name} and put it on your car!'],
    'kid.garage.noneBadge':  ['없음', 'None'],
    'kid.garage.gearNone':   ['장비 빼기', 'Remove gear'],
    'kid.garage.paint.none':  ['색을 지웠어요! 투명 차가 됐어요', 'Paint cleared! Your car is see-through now.'],
    'kid.garage.paintMsg':    ['차 색을 {name}(으)로 칠했어요!', 'Painted your car {name}!'],
    'kid.garage.paintRainbow': ['무지개색으로 칠했어요!', 'Painted your car rainbow!'],
    'kid.garage.p.paint.rainbow': ['무지개색', 'Rainbow'],
    'kid.garage.carColor':    ['차 색', 'Car color'],
    'kid.garage.wheelColor':  ['바퀴 색', 'Wheel color'],
    'kid.garage.wheelPaintMsg': ['바퀴를 {name}(으)로 칠했어요!', 'Painted the wheels {name}!'],
    'kid.garage.wheelPaint.none': ['바퀴 색을 원래 은색으로 돌렸어요', 'Wheels are back to silver.'],
    'kid.garage.wheelPaint.rainbow': ['바퀴를 무지개색으로 칠했어요!', 'Painted the wheels rainbow!'],
    'kid.garage.paintCustom':  ['내가 고른 색으로 칠했어요!', 'Painted with your own color!'],
    'kid.garage.onBadge':    ['장착', 'On'],
    'kid.garage.ownBadge':   ['보유', 'Owned'],
    'kid.garage.lvShort':    ['Lv.{lv}', 'Lv.{lv}'],
    'kid.garage.previewBadge': ['미리보기', 'Preview'],
    'kid.garage.morphCar':   ['변신 자동차', 'Transforming car'],
    'kid.garage.morphOnlyPatrol': ['차체·바퀴·장비는 1단계 순찰차에서 붙이고 뗄 수 있어요.', 'Body, wheels and gear are attached on the step 1 patrol car.'],
    'kid.garage.morphGoBack': ['순찰차로 바꾸기 ›', 'Switch to the patrol car ›'],
    'kid.garage.noSlotTitle': ['{name}에는 {what} 자리가 없어요', '{name} has no place for {what}'],
    'kid.garage.noSlotBody': ['차체에서 다른 차를 골라 보세요.', 'Pick another car in Body.'],
    'kid.garage.pickFrame':  ['차체에서 차 고르기 ›', 'Pick a car in Body ›'],
    'kid.garage.wheels':     ['바퀴', 'wheels'],
    'kid.garage.light':      ['경광등', 'siren'],
    'kid.garage.accessory':  ['장비', 'gear'],
    'kid.garage.resetMsg':   ['처음 상태로 돌아왔어요.', 'Back to the start.'],
    'kid.garage.click':      ['착! ', 'Click! ']
  };
  /* 차고 화면 문구는 2026-12-06 개편에 맞춰 새 문장으로 바꾼다(예전 문장 덮어쓰기) */
  Object.keys(GARAGE_UI).forEach(function (k) {
    DICT.ko[k] = GARAGE_UI[k][0];
    DICT.en[k] = GARAGE_UI[k][1];
  });
  Object.keys(GARAGE_PARTS).forEach(function (k) {
    DICT.ko['kid.garage.p.' + k] = GARAGE_PARTS[k][0];
    DICT.en['kid.garage.p.' + k] = GARAGE_PARTS[k][1];
  });

  /* ── 부모님 폰 카드 안내문(원문 HTML 그대로) ───────────────── */
  var HINTS = {
    ko: {
      "parent.hint.push": "아이가 <b>생활 미션</b>을 끝냈다고 하거나 <b>소원·약속 쿠폰</b>을 열면 이 폰의 잠금화면에 알림이 와요. 아이폰은 <b>홈 화면에 추가한 이 앱</b>에서만 알림이 와요(iOS 16.4 이상).",
      "parent.hint.slot": "태블릿 홈의 <b>한글 · 수학 · 언어 · 도서관</b> 칸과 <b>유튜브 키즈</b> 보상에 열 앱을 골라요. 태블릿이 보낸 설치 앱 목록에서 고르면 1분 안에 적용돼요.",
      "parent.hint.upd": "태블릿에 깔린 별별 탐험대 앱 버전을 확인하고, 새 버전이 있으면 태블릿이 직접 내려받아 설치해요. <b>태블릿 자동 업데이트 실행</b>을 누르면 기기 소유자(키오스크) 태블릿은 확인 창 없이 바로 설치하고 앱이 다시 켜져요. (이번 버전은 태블릿에서 한 번만 직접 설치하면 돼요.)",
      "parent.hint.mgmt": "<b>숨기기</b>는 아이 화면(홈·앱 서랍)에서만 감추고, <b>제거</b>는 태블릿에서 앱을 지워요.",
      "parent.hint.lock": "아이가 이 폰을 열어 부모님 화면을 건드리지 못하게 <b>Face ID·지문</b> 또는 <b>4자리 PIN</b>으로 잠가요. 잠금은 지금 이 기기(브라우저)에만 걸려요.",
      "parent.hint.role": "우리 집 태블릿과 같은 기록을 쓰고, 호출·목소리·알림에 <b>내 이름(아빠/엄마)</b>이 자동으로 붙어요.",
      "parent.hint.vol": "태블릿에서 볼륨을 올려도 <b>이 크기를 넘지 않아요.</b> 아이가 유튜브 키즈에서 볼륨 키를 눌러도 1~2초 안에 다시 줄어요.",
      "parent.hint.yt": "학습을 마치면 열리는 보상이에요. 바꾼 값은 태블릿이 1분 안에 받아 가요.",
      "parent.hint.eye": "태블릿 전면 카메라로 얼마나 가까이 붙었는지만 살펴보고(사진은 저장하지 않아요), <b>고른 거리보다 가까워지면</b> 도래가 나와 <b>“너무 가까워요! 한 걸음 뒤로 물러나 볼까요?”</b> 하고 알려 줘요. 사진은 <b>저장하거나 보내지 않고</b> 바로 지워요.",
      "parent.hint.promise": "“소원 쿠폰 1장 모으면 아이스크림”처럼 현실 약속을 정해 두면, 아이가 <b>소원 쿠폰</b> 탭에서 가진 쿠폰으로 약속을 열어요. 열면 이 화면 ‘아이가 연 약속’에 바로 떠요.",
      "parent.hint.report": "태블릿이 보낸 최근 30일 기록이에요. 10분마다 새로 받아요.",
    },
    en: {
      "parent.hint.push": "When the child says they finished a <b>daily mission</b> or opens a <b>wish or promise coupon</b>, a notification comes to this phone’s lock screen. On iPhone, notifications come only from <b>this app added to the Home Screen</b> (iOS 16.4 or later).",
      "parent.hint.slot": "Choose which app opens from the <b>Korean · Math · Language · Library</b> tiles and the <b>YouTube Kids</b> reward on the tablet home. Pick from the installed apps the tablet sent and it applies within a minute.",
      "parent.hint.upd": "Check the Byeol Explorers app version on the tablet and, when a new version is ready, the tablet downloads and installs it. Press <b>Run tablet auto update</b> and a device-owner (kiosk) tablet installs right away without a confirmation dialog and restarts the app. (For this version, install once on the tablet by hand.)",
      "parent.hint.mgmt": "<b>Hide</b> only removes an app from the child’s screen (home and app drawer); <b>Remove</b> deletes it from the tablet.",
      "parent.hint.lock": "Lock the parent screen with <b>Face ID · fingerprint</b> or a <b>4-digit PIN</b> so the child cannot change it if they open this phone. The lock applies only to this device (browser).",
      "parent.hint.role": "Share the same records as our tablet. <b>Your name (Mom/Dad)</b> is added automatically to calls, voice messages and notifications.",
      "parent.hint.vol": "Even if the volume is raised on the tablet, <b>it will not go above this level.</b> If your child presses the volume key in YouTube Kids, it drops back within 1–2 seconds.",
      "parent.hint.yt": "This is the reward that opens after finishing learning. The tablet picks up a changed value within a minute.",
      "parent.hint.eye": "The tablet’s front camera only checks how close the face is (photos are not saved). When the face comes closer than <b>the distance you chose</b>, Dorae appears and says <b>“Too close! Shall we step back one step?”</b>. Photos are <b>not saved or sent</b> and are deleted right away.",
      "parent.hint.promise": "Set a real-life promise such as “one wish coupon for ice cream” and the child opens it with their wish coupons in the <b>Wish coupons</b> tab. It appears right away under ‘Promises opened’ here.",
      "parent.hint.report": "These are the last 30 days of records sent by the tablet. They refresh every 10 minutes.",
    }
  };
  for (var _lg in HINTS) { for (var _k in HINTS[_lg]) { DICT[_lg][_k] = HINTS[_lg][_k]; } }

  /* ── 언어 고르기 ─────────────────────────────────────────────── */
  function normalize(code) {
    var c = String(code || '').toLowerCase().slice(0, 2);
    return SUPPORTED.indexOf(c) >= 0 ? c : 'ko';
  }

  function fromUrl() {
    try {
      var m = /[?&]lang=([A-Za-z-]+)/.exec(location.search);
      if (!m) return '';
      var v = String(m[1]).toLowerCase();
      if (v.indexOf('ko') === 0) return 'ko';
      if (v.indexOf('en') === 0) return 'en';
    } catch (e) {}
    return '';
  }

  function fromStore() {
    try {
      var v = localStorage.getItem(STORE_KEY);
      return v ? normalize(v) : '';
    } catch (e) { return ''; }
  }

  function fromBrowser() {
    var nav = '';
    try {
      nav = navigator.language || (navigator.languages && navigator.languages[0]) || '';
      if (!localStorage.getItem('byeor_lang_browser')) {
        localStorage.setItem('byeor_lang_browser', String(nav));
      }
    } catch (e) { nav = ''; }
    nav = String(nav || '').toLowerCase();
    if (!nav) return 'ko';
    return nav.indexOf('ko') === 0 ? 'ko' : 'en';
  }

  function detect() {
    var url = fromUrl();
    if (url) { try { localStorage.setItem(STORE_KEY, url); } catch (e) {} return url; }
    var saved = fromStore();
    if (saved) return saved;
    return fromBrowser();
  }

  var current = detect();

  /* ── t() ────────────────────────────────────────────────────── */
  function lookup(lang, key) {
    var table = DICT[lang] || {};
    if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    var fallback = DICT.ko;
    if (Object.prototype.hasOwnProperty.call(fallback, key)) return fallback[key];
    return '';
  }

  function t(key, vars) {
    var s = lookup(current, key);
    if (!s) s = lookup('ko', key) || String(key);
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
      });
    }
    return s;
  }

  /* ── DOM 적용 ───────────────────────────────────────────────── */
  function remember(el) {
    if (!el.__i18nOrig) {
      el.__i18nOrig = {
        text: el.textContent,
        html: el.innerHTML,
        placeholder: el.getAttribute('placeholder'),
        aria: el.getAttribute('aria-label'),
        title: el.getAttribute('title')
      };
    }
    return el.__i18nOrig;
  }

  function setText(el) {
    var key = el.getAttribute('data-i18n');
    var o = remember(el);
    var value = current === 'ko' ? o.text : lookup(current, key);
    if (value == null || value === '') return;
    if (el.textContent !== value) el.textContent = value;
  }

  function setHtml(el) {
    var key = el.getAttribute('data-i18n-html');
    var o = remember(el);
    var value = current === 'ko' ? o.html : lookup(current, key);
    if (value == null || value === '') return;
    if (el.innerHTML !== value) {
      el.innerHTML = value;
      try { if (typeof window.applyIco3d === 'function') window.applyIco3d(el); } catch (e) {}
    }
  }

  function setAttr(el, attr, dataAttr) {
    var key = el.getAttribute(dataAttr);
    var o = remember(el);
    var value = current === 'ko' ? o[attr === 'placeholder' ? 'placeholder' : attr === 'aria-label' ? 'aria' : 'title'] : lookup(current, key);
    if (value == null || value === '') return;
    el.setAttribute(attr, value);
  }

  /* 영어로 바꿀 때 글자가 길어져 잘리지 않게 하는 최소 보정.
     (레이아웃을 바꾸지 않고 줄바꿈만 허용한다) */
  var STYLE_ID = 'byeolI18nStyle';
  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = ''
      + 'html[data-lang="en"] [data-i18n],html[data-lang="en"] [data-i18n-html]{overflow-wrap:break-word;word-break:normal;hyphens:none}'
      + 'html[data-lang="en"] .tab b,html[data-lang="en"] .gq-name,html[data-lang="en"] .qt-name,'
      + 'html[data-lang="en"] .sa-title,html[data-lang="en"] .label,html[data-lang="en"] .chipbtn,'
      + 'html[data-lang="en"] .btn,html[data-lang="en"] .mini{line-height:1.15}'
      + 'html[data-lang="en"] .top-actions{flex:0 1 auto;min-width:0}'
      + 'html[data-lang="en"] .top-adult b{min-width:0;overflow:hidden;text-overflow:ellipsis}'
      + '@media (max-width:560px){html[data-lang="en"] .top-adult b{display:none}'
      + 'html[data-lang="en"] .top-adult{padding:8px 10px}'
      + 'html[data-lang="en"] .star-pill .unit{display:none}'
      + 'html[data-lang="en"] .star-pill{padding:7px 10px;gap:4px}}'
      + 'html[data-lang="en"] .brand-text{min-width:0}'
      + 'html[data-lang="en"] .brand-text strong{font-size:16px;letter-spacing:-.3px;white-space:normal;overflow-wrap:break-word;word-break:normal}'
      + 'html[data-lang="en"] .brand-text small{font-size:10px;line-height:1.3;overflow-wrap:break-word;word-break:normal}'
      + 'html[data-lang="en"] .tab b{font-size:11.5px;letter-spacing:-.01em}'
      + 'html[data-lang="en"] .qt-name,html[data-lang="en"] .gq-name{font-size:.95em}'
      /* 차고 — 영어 이름이 길어 좁은 칸에서 잘리던 곳 */
      + 'html[data-lang="en"] .v2-cat{font-size:10.5px;letter-spacing:-.35px;padding-left:5px;padding-right:5px}'
      + 'html[data-lang="en"] .v2-part-card b{min-width:0;max-width:100%;font-size:10px;line-height:1.1;white-space:normal;overflow-wrap:anywhere}'
      + 'html[data-lang="en"] .v2-part-card{min-height:112px}'
      + 'html[data-lang="en"] .v2-homecar-copy small{overflow-wrap:anywhere}'
      /* 하단 탭 — 영어 이름이 두 줄이 되어도 아이콘과 겹치지 않게 */
      + 'html[data-lang="en"] .tabbar .tab b{font-size:11px;line-height:1.1;white-space:normal}'
      /* 보호자 퀵 타일 — 영어 배지가 카드 밖으로 넘치지 않게 한 줄 더 쓴다 */
      + 'html[data-lang="en"] .gq-top{flex-wrap:wrap;row-gap:3px}'
      + 'html[data-lang="en"] .gq .sa-badge{font-size:9.5px;padding:2px 7px}'
      /* 도감 카드 이름 — 영어는 두 줄까지 (넘치면 …) */
      + 'html[data-lang="en"] .bk-bc b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;'
      + 'white-space:normal;text-overflow:clip;overflow-wrap:anywhere;font-size:9.5px;line-height:1.15}'
      + 'html[data-lang="en"] .bk-bc{min-height:0}';
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function applyI18n(root) {
    var scope = root || document;
    if (!scope || !scope.querySelectorAll) return;
    ensureStyle();
    var nodes = scope.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) setText(nodes[i]);
    nodes = scope.querySelectorAll('[data-i18n-html]');
    for (var j = 0; j < nodes.length; j++) setHtml(nodes[j]);
    nodes = scope.querySelectorAll('[data-i18n-placeholder]');
    for (var k = 0; k < nodes.length; k++) setAttr(nodes[k], 'placeholder', 'data-i18n-placeholder');
    nodes = scope.querySelectorAll('[data-i18n-aria]');
    for (var l = 0; l < nodes.length; l++) setAttr(nodes[l], 'aria-label', 'data-i18n-aria');
    nodes = scope.querySelectorAll('[data-i18n-title]');
    for (var m = 0; m < nodes.length; m++) setAttr(nodes[m], 'title', 'data-i18n-title');
    syncPickers(scope);
    syncLangBadges(scope);
  }

  /* 언어 선택 줄 오른쪽 배지(한국어 / English)를 지금 언어에 맞춘다.
     data-lang-badge 를 단 요소는 어디에 있든 같이 맞춰진다. */
  function langLabel(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i].label;
    return LANGS[0].label;
  }
  function syncLangBadges(scope) {
    var nodes = (scope || document).querySelectorAll('[data-lang-badge]');
    for (var i = 0; i < nodes.length; i++) {
      var label = langLabel(current);
      if (nodes[i].textContent !== label) nodes[i].textContent = label;
      nodes[i].setAttribute('data-lang-now', current);
    }
  }

  /* 언어 고르기 버튼(data-lang-set)의 켜짐 표시를 지금 언어에 맞춘다 */
  function syncPickers(scope) {
    var nodes = (scope || document).querySelectorAll('[data-lang-set]');
    for (var i = 0; i < nodes.length; i++) {
      var on = nodes[i].getAttribute('data-lang-set') === current;
      nodes[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) nodes[i].classList.add('on');
      else nodes[i].classList.remove('on');
    }
  }

  function markRoot() {
    var html = document.documentElement;
    html.setAttribute('data-lang', current);
    html.setAttribute('lang', current === 'en' ? 'en' : 'ko');
  }

  /* ── 상태 문구(JS 가 그때그때 쓰는 짧은 글) ────────────────────
     화면 글자를 JS 가 새로 쓰는 자리(예: '태블릿 앱에서만 켤 수 있어요')는
     data-i18n 으로 묶을 수 없다. 그래서 여기 적어 둔 '똑같은 문장'만
     영어로 바꿔 준다. 목록에 없는 글은 건드리지 않고, 한국어 상태에서는
     아예 아무것도 하지 않는다(기본 화면 100% 그대로).
     학습 화면 문구는 이 목록에 없다 — 학습은 늘 한국어다. */
  var STATUS_EN = {
    '세부 기기 설정 · 누르면 팝업으로 열려요': 'Device settings · tap to open',
    '태블릿 앱에서만 켤 수 있어요': 'Only available in the tablet app',
    '웹 미리보기 · 앱에서만 쓸 수 있어요': 'Web preview · only available in the app',
    '웹 미리보기': 'Web preview',
    '앱에서만': 'App only',
    '태블릿 앱에서 확인할 수 있어요': 'Check in the tablet app',
    '설정됨 · 기본 홈 앱이에요': 'Set · this is the home app',
    '아직 기본 홈 앱이 아니에요': 'Not the home app yet',
    '앱을 업데이트하면 바꿀 수 있어요': 'Update the app to change this',
    '확인할 수 없어요': 'Can’t check right now',
    '허용됨 · 다른 앱 위에 잘 떠요': 'Allowed · appears over other apps',
    '아직 허용되지 않았어요': 'Not allowed yet',
    '앱을 업데이트하면 켤 수 있어요': 'Update the app to allow this',
    '설정 완료': 'All set',
    '1개 남음': '1 left',
    '2개 필요': '2 to set',
    '앱 업데이트 필요': 'App update needed',
    '기본 홈 앱으로 설정됐어요.': 'Set as the default home app.',
    '다른 앱 위에 표시 권한을 허용했어요.': 'Display over other apps is allowed.',
    '기본 홈 앱 선택 화면을 열었어요. 목록에서 별별 탐험대를 고른 뒤 돌아와 주세요.': 'Opened the home app screen. Choose Byeol Explorers and come back.',
    '설정 화면을 열지 못했어요. 태블릿 설정 > 앱 > 기본 앱에서 별별 탐험대를 골라 주세요.': 'Couldn’t open the screen. Choose Byeol Explorers in Settings > Apps > Default apps.',
    '‘다른 앱 위에 표시’ 화면을 열었어요. 별별 탐험대를 허용으로 바꾸고 돌아와 주세요.': 'Opened “Display over other apps”. Allow Byeol Explorers and come back.',
    '설정 화면을 열지 못했어요. 태블릿 설정 > 앱 > 특수 권한 > 다른 앱 위에 표시에서 별별 탐험대를 허용해 주세요.': 'Couldn’t open the screen. Allow Byeol Explorers in Settings > Apps > Special access > Display over other apps.',
    '태블릿 앱을 최신 버전으로 업데이트하면 이 버튼을 쓸 수 있어요.': 'Update the tablet app to the latest version to use this button.',
    '켜짐 · 조용한 화면 캡처 가능': 'On · silent screen capture ready',
    '꺼짐 · 한 번만 켜 주세요': 'Off · please turn it on once',
    '켜짐 · 학습 잠금': 'On · learning locked',
    '권한 설정 열기': 'Open permission settings',
    '연결됨 · 좋음': 'Connected · Good',
    '앱에서 켜기': 'Turn on in app',
    '켜기': 'Turn on',
    '끄기': 'Turn off',
    '확인 중': 'Checking',
    '확인 중…': 'Checking…',
    '미연결': 'Not linked',
    '연결하기 ›': 'Connect ›',
    '앱 열기 ›': 'Open app ›',
    '안내': 'Details',
    '보호자 탭에서 연결하기': 'Connect from the Parents tab',
    '보호자 탭에서 연결할 앱을 골라 주세요.': 'Choose apps to connect in the Parents tab.',
    '미로그인': 'Signed out',
    '켜짐': 'On',
    '꺼짐': 'Off',
    '차단됨': 'Blocked',
    '허용됨': 'Allowed',
    '지원 안 함': 'Not supported',
    '잠금 중': 'Locked',
    '제한 없음': 'No limit',
    '연결됨': 'Connected',
    '아직 저장하지 않았어요': 'Not saved yet',
    '로그인하지 않았어요': 'Not signed in',
    '로그인하지 않았어요 (이 기기에만 저장 중)': 'Not signed in (saved on this device only)',
    '로그인이 만료됐어요 (다시 로그인해 주세요)': 'Your sign-in expired (please sign in again)',
    '카카오 · 구글 · 이메일 로그인': 'Kakao · Google · Email sign-in',
    '카카오 로그인됨': 'Signed in with Kakao',
    '구글 로그인됨': 'Signed in with Google',
    '이메일 로그인됨': 'Signed in with email',
    '로그인됨': 'Signed in',
    '상세 관리는 부모님 폰에서 해요': 'Detailed controls are on the parent phone'
  };

  /* ── 화면 문구 사전 (한국어 → English) ────────────────────────────
     HTML/JS 가 화면에 그대로 내놓은 한국어 문장과 '똑같을 때만' 영어로 바꾼다.
     · 영어(current==='en')일 때만 동작한다. 한국어 화면은 이 표를 보지 않는다.
     · 학습 화면(#quizSheet·#panelLearn)은 trEl 이 아예 건드리지 않는다.
     · 숫자가 섞여 매번 달라지는 문장은 아래 PATTERNS_EN 이 맞춰 본다. */
  var TEXT_EN = {
    "별별 탐험대": "Byeol Explorers",
    "로그인하면 별·진도·쿠폰 기록이": "Sign in and your stars, progress and coupons",
    "다른 기기에서도 그대로 이어져요.": "carry over to other devices.",
    "카카오톡으로 시작하기": "Continue with KakaoTalk",
    "Google로 시작하기": "Continue with Google",
    "또는 이메일로": "or with email",
    "이메일": "Email",
    "비밀번호": "Password",
    "로그인": "Log in",
    "회원가입": "Sign up",
    "로그인 없이 바로 시작하기": "Start without signing in",
    "누구의 탐험인지 먼저 알려 주세요. 다음부터는 바로 시작해요.": "Tell us whose adventure this is. Next time we start right away.",
    "아이 이름": "Child's name",
    "생년월일": "Birthday",
    "년": "Year",
    "월": "Month",
    "일": "Day",
    "생년월일을 넣으면 만 나이로 학습 난이도를 맞춰요.": "The birthday sets the learning level to the right age.",
    "시작하기": "Start",
    "로그인 없이": "No sign-in",
    "엄마의 별 선물이 도착했어!": "A star gift from Mom arrived!",
    "받기": "Accept",
    "반짝 새싹": "Sparkling Sprout",
    "도감 ›": "Collection ›",
    "나의 출동 차량": "My patrol car",
    "한글": "Hangul",
    "수학": "Math",
    "언어": "Words",
    "도서관": "Library",
    "아이": "child",
    "응원 한마디": "A cheer for you",
    "안녕!": "Hello!",
    "별 지도": "Star map",
    "오늘": "Today",
    "오늘도 신나게 시작해 볼까?": "Shall we start today with a bang?",
    "오늘도 반짝반짝 빛나고 있어!": "Shining brightly today too!",
    "엄마 · 아빠가 응원해요": "Cheering from Mom & Dad",
    "✨ 오늘의 추천": "✨ Today’s pick",
    "이번 주는 한글 별 · 영어 별을 집중해서 만나 볼까?": "This week let’s focus on Hangul and Words",
    "이번 주": "This week",
    "🌟 별 지도": "🌟 Star map",
    "3~4세 (입문)": "3–4 (starter)",
    "1단계 · 기초": "Stage 1 · Basic",
    "🔒 난이도는 보호자 탭에서 바꿔요": "🔒 Change the level in the Parents tab",
    "🚓 이야기 구조대 출동!": "🚓 Story Rescue Squad out!",
    "1화 · 사라진 아기 토끼": "Ep. 1 · The missing baby rabbit",
    "이야기 다음엔 별 학습!": "After the story, star learning!",
    "구조대 이야기에서 만난 글자와 숫자를 아래 과목에서 이어서 연습해요.": "Practise the letters and numbers from the story in the subjects below.",
    "과목을 고르면 지금 하던 강이 바로 열려요": "Pick a subject to open the lesson you were on",
    "강을 하나 마치면 ⭐ 1개를 받아요 · 별 지도 14칸을 채우면 소원 쿠폰 1장을 받아요": "Finish a lesson for ⭐ 1 · Fill all 14 star map spots for 1 wish coupon",
    "오늘 모은 별": "Stars today",
    "별을 하나씩 붙여 14번 보물 상자까지 길을 이어요": "Place stars one by one to reach treasure box 14",
    "붙일 별": "Stars to place",
    "퀴즈로 별을 모아요": "Earn stars with quizzes",
    "별이 없어요! 퀴즈를 풀어 별을 모아 와요": "No stars yet! Solve quizzes to collect stars",
    "한 번에 붙이기": "Place all at once",
    "남은 별": "Stars left",
    "개": "",
    "완주 보상: 소원 쿠폰 1장 🎟️": "Finish reward: 1 wish coupon 🎟️",
    "14칸을 다 채우면 소원 쿠폰 1장을 받아요 (퀴즈로 모은 별·선물 받은 별 모두 붙일 수 있어요)": "Fill all 14 spots to get 1 wish coupon (quiz stars and gift stars can both be placed)",
    "오늘의 미션": "Today’s missions",
    "보물상자에서는 배지·피규어와": "Treasure chests give badges, figures and",
    "캡슐 티켓": "capsule tickets",
    "을 받아요. 캡슐 뽑기는 티켓으로 돌려요!": ". Capsule draws use tickets!",
    "오늘 학습 1강 마치기": "Finish 1 lesson today",
    "생활 출동 미션 1번 하기": "Do 1 daily mission",
    "도래 쓰다듬기 5번": "Pet Dorae 5 times",
    "오늘의 보물상자": "Today’s treasure chest",
    "미션 3개를 다 하면 열려요": "Opens when all 3 missions are done",
    "대기": "Waiting",
    "이번 주 미션": "This week’s missions",
    "이번 주 학습 5강": "5 lessons this week",
    "이번 주 생활 미션 5번": "5 daily missions this week",
    "이번 주 별 8개 모으기": "Collect 8 stars this week",
    "이번 주 보물상자": "This week’s treasure chest",
    "이번 주 미션 3개를 다 하면 열려요": "Opens when all 3 weekly missions are done",
    "생활 출동 미션": "Daily missions",
    "도래가 같이 응원해요. 30초만 지나면": "Dorae cheers you on. After 30 seconds press",
    "다 했어요": "All done",
    "를 누를 수 있어요!": "!",
    "양치 대장": "Brushing Captain",
    "손 씻기 요정": "Hand-wash Fairy",
    "장난감 정리": "Toy tidy-up",
    "이불 정리": "Make the bed",
    "옷 정리": "Fold clothes",
    "시작": "Start",
    "획득": "Owned",
    "아직": "Locked",
    "보유": "Owned",
    "장착": "On",
    "없음": "None",
    "다음 칭호까지": "to next title",
    "소원 쿠폰함": "Wish coupons",
    "별 지도를 완주해 받은 소원 쿠폰으로 소원을 열어요": "Use wish coupons from the star map to open wishes",
    "캡슐 뽑기": "Capsule draw",
    "안 나온 친구만 나오는": "A gentle draw with no duplicates —",
    "중복 없는 착한 뽑기": "only new friends",
    "예요. 캡슐 티켓": ". Capsule tickets:",
    "1장": "1",
    "으로 한 번!": " for one draw!",
    "미션을 다 채우면 보물상자에서": "Fill the missions and treasure chests give",
    "을 받아요 (오늘 1장 · 이번 주 2장)": " (1 today · 2 this week)",
    "🤝 우리 집 약속 쿠폰": "🤝 Our promise coupons",
    "없어요": "None",
    "부모님과 정한 소원 쿠폰 목표야. 소원 쿠폰을 모으면 약속을 열 수 있어!": "These are wish-coupon goals set with your parents. Collect wish coupons to open a promise!",
    "아직 약속 쿠폰이 없어요. 부모님 폰에서 소원 쿠폰 목표를 정해 주시면 여기에 보여요!": "No promise coupons yet. When a parent sets a wish-coupon goal on their phone, it shows up here!",
    "부모님께 알렸어요 · 확인을 기다려요": "Sent to your parents · waiting for their OK",
    "부모님께 알리기": "Tell your parents",
    "소원 쿠폰 1장 받기": "Get 1 wish coupon",
    "아이가 이만큼의 소원 쿠폰을 모으면 약속을 열 수 있어요": "The child can open this promise once they have this many wish coupons",
    "소원 쿠폰이 부족해요": "Not enough wish coupons",
    "이번 주 소원": "This week’s wish",
    "이번 주 소원 후보": "This week’s wish choices",
    "가진 소원 쿠폰": "Wish coupons you have",
    "소원 쿠폰": "Wish coupons",
    "장": "",
    "발급!": "Issued!",
    "아빠랑 목마 타기 2번": "Piggyback with Dad ×2",
    "달콤한 간식 타임": "Sweet snack time",
    "그림책 2권 더 읽기": "Read 2 more picture books",
    "보드게임 · 물감 놀이": "Board game · painting",
    "주말 나들이 대장": "Weekend outing leader",
    "여행": "Family trip",
    "가족 여행": "Family trip",
    "소원 열기": "Open wish",
    "부품을 골라 차에 붙여 보세요": "Pick a part to put on the car",
    "미리보기 취소": "Cancel preview",
    "보유한 부품은 언제든 다시 붙였다 뗐다 할 수 있어요.": "You can take any part you own on and off anytime.",
    "색상": "Colors",
    "대원": "Crew",
    "진화": "Evolution",
    "장비": "Gear",
    "바퀴": "Wheels",
    "경광등": "Lights",
    "스티커": "Stickers",
    "배경": "Scenes",
    "파란 순찰차": "Blue patrol car",
    "빨간 구조차": "Red rescue car",
    "노란 안전차": "Yellow safety car",
    "분홍 드림카": "Pink dream car",
    "검정 야간차": "Black night car",
    "특공 경찰차": "SWAT police car",
    "고속도로 순찰차": "Highway patrol car",
    "경찰 장갑차": "Police armored car",
    "경찰 헬기": "Police helicopter",
    "1단계 순찰차": "Stage 1 patrol car",
    "2단계 특수 경찰차": "Stage 2 special police car",
    "3단계 변신 로봇": "Stage 3 robot",
    "1단계": "Stage 1",
    "2단계": "Stage 2",
    "3단계": "Stage 3",
    "순찰차": "Patrol car",
    "특수 경찰차": "Special police car",
    "변신 경찰 로봇": "Transforming police robot",
    "순찰차로 돌아가 부품 붙이기": "Back to patrol car to attach parts",
    "🚓 순찰차로 돌아가 부품 붙이기": "🚓 Back to patrol car",
    "기본 바퀴": "Standard wheels",
    "스포츠 바퀴": "Sport wheels",
    "험로 바퀴": "Off-road wheels",
    "특공 험로 바퀴": "SWAT off-road wheels",
    "번개 휠": "Lightning wheels",
    "경찰 본부 터보 바퀴": "HQ turbo wheels",
    "바퀴 빼기": "No wheels",
    "별 스티커": "Star sticker",
    "번개 스티커": "Lightning sticker",
    "무지개 스티커": "Rainbow sticker",
    "발바닥 스티커": "Paw sticker",
    "스티커 빼기": "No sticker",
    "빨강·파랑 경광등": "Red & blue lights",
    "황금 경광등": "Gold lights",
    "무지개 경광등": "Rainbow lights",
    "빨강·파랑 고속 플래시": "Red & blue fast flash",
    "황금 별빛 사이렌": "Golden star siren",
    "경찰 특공 레이저 경광등": "SWAT laser lights",
    "경광등 빼기": "No lights",
    "기본 지붕": "Standard roof",
    "레이싱 스포일러": "Racing spoiler",
    "통신 안테나": "Radio antenna",
    "구조 장비": "Rescue gear",
    "대원 쉬기": "No crew",
    "도래": "Dorae",
    "꼬마 변신 로봇": "Mini robot",
    "네모 블록 친구": "Block buddy",
    "반짝 별 요정": "Star fairy",
    "경찰관 도래": "Officer Dorae",
    "순찰 고양이 루루": "Patrol cat Lulu",
    "경찰 로봇 삐뽀": "Police robot Beepo",
    "별빛 차고": "Starlight garage",
    "경찰 본부 기지": "Police HQ base",
    "동네 도로": "Neighborhood road",
    "초록 숲": "Green forest",
    "푸른 바다": "Blue sea",
    "밤하늘 별길": "Night sky path",
    "별별 경찰 본부": "Byeol police HQ",
    "심야 순찰 도시": "Midnight patrol city",
    "우주 경찰 기지": "Space police base",
    "부품을 손가락으로 끌어다 차에 놓으면 착! 하고 붙어요. 차에 붙은 부품을 바깥으로 끌거나": "Drag a part onto the car and it clicks on. Drag a part off the car or press",
    "를 누르면 떨어져요.": " to remove it.",
    "별별 도감": "Byeol collection",
    "만난 친구는 카드가 되고, 아직 못 만난 친구는 그림자로 남아요.": "Friends you meet become cards; the rest stay as shadows.",
    "전체": "All",
    "차고 파츠": "Garage parts",
    "경찰차·배경": "Police & scenes",
    "피규어·배지": "Figures & badges",
    "양치 대장 배지": "Brushing badge",
    "손 씻기 요정 배지": "Hand-wash badge",
    "정리왕 배지": "Tidy-up badge",
    "이불 정리사 배지": "Bed-making badge",
    "옷 정리 달인 배지": "Clothes badge",
    "황금 도래 피규어": "Gold Dorae figure",
    "밤하늘 별 수집가": "Night star collector",
    "별빛 로켓 피규어": "Starlight rocket figure",
    "꼬마 순찰대": "Little Patrol",
    "별빛 대원": "Starlight Ranger",
    "용감한 구조대원": "Brave Rescuer",
    "명예 경찰관": "Honorary Officer",
    "별빛 수호대": "Starlight Guard",
    "2단계 · 특수 경찰차예요": "This is a Stage 2 special police car",
    "3단계 · 변신 경찰 로봇예요": "This is a Stage 3 transforming police robot",
    "색·바퀴·스티커·경광등·장비는 1단계 순찰차에서 붙이고 뗄 수 있어요.": "Colors, wheels, stickers, lights and gear can be attached on the Stage 1 patrol car.",
    "경찰차 진화에서 순찰차로 바꾸기 ›": "Switch to the patrol car in Car evolution ›",
    "최고 레벨": "Max level",
    "다음 칭호까지": "To next title",
    "은하 구조대장": "Galaxy Rescue Chief",
    "우주 사령관": "Space Commander",
    "전설의 탐험대장": "Legendary Captain",
    "별들의 왕": "King of Stars",
    "유튜브 키즈": "YouTube Kids",
    "학습을 2번 마치면 저절로 열려요.": "Opens by itself after 2 learning sessions.",
    "닫기": "Close",
    "유튜브 키즈 열기 (20분)": "Open YouTube Kids (20 min)",
    "설치된 앱에서 골라 주세요.": "Choose from the installed apps.",
    "확인": "OK",
    "확인 중": "Checking",
    "태블릿 설정 열기": "Open tablet settings",
    "Language / 언어": "Language",
    "지금 상태": "Status",
    "가족 연결 코드": "Family link code",
    "마지막 동기화": "Last sync",
    "부모 설정": "Parent settings",
    "지금 동기화": "Sync now",
    "비밀번호 변경": "Change password",
    "새 비밀번호 (8자 이상)": "New password (8+ characters)",
    "새 비밀번호 확인": "Confirm new password",
    "변경 저장": "Save change",
    "취소": "Cancel",
    "유튜브 키즈 하루 횟수": "YouTube Kids per day",
    "하루 횟수를 다 채우면 그날은 학습을 더 해도 유튜브 키즈가 열리지 않아요.": "Once the daily count is used, more learning will not open YouTube Kids that day.",
    "앱 버전 확인 중…": "Checking app version…",
    "지금 설치": "Install now",
    "1년 맞춤 학습 관리": "1-year learning plan",
    "100편 교육과정, 영역별 학습 수준, 자동 난이도 조절과 복습 기록을 확인해요.": "See the 100-episode curriculum, level by area, auto difficulty and review records.",
    "학습 관리 열기 →": "Open learning center →",
    "오늘의 기록": "Today’s record",
    "모은 별": "Stars",
    "선물 별": "Gift stars",
    "이번 주 집중 과목 (2개 선택)": "Focus subjects this week (pick 2)",
    "학습 탭": "Learning tab",
    "오늘의 추천": "Today’s picks",
    "에 이 두 과목이 한 주 동안 고정으로 나와요. 아이가 두 과목을 차례로 하면 오늘 보상(2회)도 저절로 채워져요.": " shows these two subjects for a week. Doing both also fills the 2 daily rewards.",
    "한글 별": "Hangul",
    "수학 별": "Math",
    "영어 별": "Words",
    "그림 별": "Picture",
    "자동 추천으로 되돌리기": "Back to auto picks",
    "다른 과목을 누르면 먼저 고른 과목이 빠지고 새 과목이 들어와요. 다음 주가 되면 주차에 맞춰 자동으로 다시 골라요.": "Picking another subject drops the first one. Next week it picks again automatically.",
    "아이 정보": "Child info",
    "생년월일을 넣으면 만 나이·개월이 자동으로 계산돼요.": "The birthday sets the age in years and months automatically.",
    "연령대 (학습 난이도 기준)": "Age group (learning level)",
    "5~6세 (기초)": "5–6 (basic)",
    "7+세 (심화)": "7+ (advanced)",
    "난이도 (24강 커리큘럼이 난이도마다 따로 있어요)": "Level (each level has its own 24 lessons)",
    "2단계 · 발전": "Stage 2 · Growth",
    "3단계 · 도전": "Stage 3 · Challenge",
    "저장": "Save",
    "바뀐 내용이 있어요. 저장을 눌러 주세요.": "You have unsaved changes. Press Save.",
    "진도 설정 (테스트용)": "Progress (for testing)",
    "아이가 지금까지 푼 강을 확인하고, 원하는 강을 바로 열어 볼 수 있어요.": "See the lessons done so far and open any lesson right away.",
    "강 바로 열기": "Open a lesson",
    "열기": "Open",
    "모든 강 미리보기 열기": "Unlock all lessons",
    "하루 별 모으기 상한": "Daily star limit",
    "아이가 퀴즈로 하루에 모을 수 있는 별 개수예요. 상한을 다 채워도 강은 계속 열리고, 별만 더 안 쌓여요.": "Stars the child can earn from quizzes a day. Lessons still open after the limit; only stars stop.",
    "별 지도에 붙이는 것은 한도가 없어, 가진 별은 모두 바로 붙일 수 있어요.": "Placing stars on the map has no limit — every star you have can be placed.",
    "하루 1개": "1 a day",
    "하루 2개": "2 a day",
    "하루 3개": "3 a day",
    "제한 없음 (테스트용)": "No limit (testing)",
    "별 선물하기": "Send a star gift",
    "별 개수": "Stars",
    "보내는 사람": "From",
    "엄마": "Mom",
    "아빠": "Dad",
    "응원 문구": "Cheer message",
    "별 선물 보내기": "Send star gift",
    "소원 목록 만들기": "Make a wish list",
    "소원 이름과 필요한 소원 쿠폰 장수를 정해 우리 집 쿠폰함에 넣어요.": "Name a wish and how many wish coupons it needs.",
    "소원 이름": "Wish name",
    "필요한 소원 쿠폰": "Wish coupons needed",
    "＋ 소원 추가": "+ Add wish",
    "아이가 연 소원 쿠폰": "Wish coupons opened",
    "보호자 앱 서랍": "Parent app drawer",
    "앱 서랍을 열었어요. 앱을 누르면 바로 실행돼요.": "App drawer opened. Tap an app to launch it.",
    "태블릿 앱에서만 열 수 있어요. 별별 탐험대 앱에서 눌러 주세요.": "This opens only in the tablet app. Please tap it in the Byeol Byeol app.",
    "앱 서랍을 열지 못했어요. 앱을 다시 시작한 뒤 눌러 주세요.": "Couldn’t open the app drawer. Restart the app and tap again.",
    "기본 런처로 나가지 않고": "without leaving the launcher,",
    "홈 4칸에 넣을 앱을 정하는 곳이고, 이 서랍은 어른이 쓰는 전체 앱 목록이에요.": "sets the apps for the 4 home tiles; this drawer lists every app for adults.",
    "앱을 누르면 기본 런처를 거치지 않고 바로 열려요.": "Tap an app to open it without the default launcher.",
    "태블릿 화면 잠금": "Tablet screen lock",
    "학습·앱 쉬게 하기": "Let learning & apps rest",
    "취침·휴식 시간 제한": "Bedtime & rest limits",
    "제한 시작": "Limit starts",
    "제한 끝": "Limit ends",
    "부모님 앱 비밀번호": "Parent app password",
    "켜짐 · 학습·앱 쉼": "On · learning & apps resting",
    "보호자 잠금": "Parent lock",
    "기본 홈 · 화면 위 표시": "Default home · Display over other apps",
    "기본 홈 앱": "Default home app",
    "다른 앱 위에 표시": "Display over other apps",
    "기본 홈 앱 설정": "Choose home app",
    "권한 켜기": "Allow permission",
    "지문": "fingerprint",
    "이나": "or",
    "화면 잠금(PIN·패턴)": "screen lock (PIN or pattern)",
    "지금 방식": "Current method",
    "사용 시간 제한": "Time limit",
    "꺼짐": "Off",
    "켜짐": "On",
    "사용 시간 제한이 꺼져 있어요": "Time limit is off",
    "켜 두면 정한 시간마다 잠겨요.": "Turn it on to lock at the set time.",
    "켜기": "Turn on",
    "끝": "End",
    "사용 시간 제한이 꺼져 있어요. 켜면 정한 시간에 홈·학습·보상이 잠겨요.": "Time limit is off. Turn it on to lock home, learning and rewards at the set time.",
    "런처 앱 연결": "Launcher app links",
    "홈 4칸": "4 home tiles",
    "한글 · 수학 · 언어 · 도서관": "Hangul · Math · Words · Library",
    "앱 고르기": "Choose an app",
    "따라 말하기 녹음": "Repeat-along recordings",
    "별 기록 초기화": "Reset star records",
    "모은 별·별 지도·진도·쿠폰 기록을 모두 지우고 처음부터 시작해요.": "Erase all stars, star map, progress and coupons and start over.",
    "기록 초기화": "Reset records",
    "축하합니다!": "Congratulations!",
    "별 1개를 받았어요.": "You got 1 star.",
    "별 지도에 붙이러 가기": "Place on map",
    "다음 강": "Next lesson",
    "오늘의 탐험 마무리까지": "Until today’s adventure ends",
    "곧 끝날 시간이야. 정리할 준비를 해 보자!": "It’s almost time. Let’s get ready to tidy up!",
    "너무 가까워요! 👀": "Too close! 👀",
    "한 걸음 뒤로 물러나 볼까요?": "Shall we step back one step?",
    "거리가 멀어지면 저절로 사라져요": "This goes away when you move back",
    "지금은 쉬는 시간이야": "It’s break time now",
    "부모님이 지금은 쉬는 시간으로 정했어요": "A parent set this as break time",
    "부모님 폰에서 다시 열어 줄 수 있어요": "A parent can open it again from their phone",
    "파란 순찰차 · 기본 바퀴 · 빨강·파랑 경광등 · 도래": "Blue patrol car · Standard wheels · Red & blue lights · Dorae",
    "현재 무료 등급이에요. 테스트 활성화로 프리미엄 권한 구조를 확인할 수 있어요.": "You are on the free plan. Activate the test to see how premium permissions work.",
    "무기한": "No expiry",
    "테스트 권한은 로그인 계정별로 이 기기에만 저장됩니다.": "Test access is saved per account on this device only.",
    "새로고침": "Refresh",
    "엄마·아빠가": "Mom and Dad",
    "각자 자기 아이디": "each with their own account",
    "로 부모님 폰에서 부모님 앱을 열고 아래 8자리 코드를 넣으면 이 태블릿에 연결돼요. 코드는 15분 동안만 쓸 수 있어요. 연결하면 호출·목소리·알림이": " open the parent app on their phone and enter the 8-digit code below to link this tablet. The code works for 15 minutes. Then calls, voice and alerts are",
    "아빠/엄마로 자동 구분": "marked Mom or Dad automatically",
    "되고, 아이 요청 알림이 두 폰 모두에 와요.": ", and the child’s requests reach both phones.",
    "복사": "Copy",
    "먼저 이 태블릿에서 로그인하면 코드가 만들어져요.": "Sign in on this tablet first and the code is created.",
    "가족 동기화 · 부모 폰 제어": "Family sync · Parent phone control",
    "처음 화면에서 로그인한 계정이 그대로 가족 동기화 계정이 돼요. 같은 계정으로 부모님 폰에서": "The account signed in at first becomes the family sync account. With the same account on the parent phone, open",
    "을 열면 아이의 별·기록이 하나로 이어지고, 부모님 폰에서 유튜브 시청 시간·잠금을 바꿀 수 있어요. 연결하지 않아도 이 태블릿은 그대로 쓸 수 있어요.": " and the child’s stars and records carry over, and YouTube time and locks can be changed from the parent phone. This tablet works without linking too.",
    "아직 연결하지 않았어요 (이 태블릿에만 저장 중)": "Not connected yet (saved on this tablet only)",
    "부모 이메일": "Parent email",
    "보기": "Show",
    "처음 로그인한 계정으로 자동 연결돼요. 다른 계정으로 연결하려면 여기서 로그인하세요. 부모님 폰에서는": "Links automatically to the first account. To use another account, sign in here. On the parent phone,",
    "을 열어 같은 계정으로 들어옵니다.": " and sign in with the same account.",
    "로그아웃": "Log out",
    "아이가 퀴즈로 하루에 모을 수 있는 별 개수예요. 상한을 다 채워도 강은 계속 열리고, 별만 더 안 쌓여요. (기본 하루 2개)": "Stars the child can earn from quizzes a day. Lessons still open after the limit; only stars stop. (default 2 a day)",
    "보낸 별은 아이 홈에 \"○○의 별 선물이 도착했어!\"로 떠요. 선물한 별은 하루 모으기 상한과 상관없이 아이 별로 따로 쌓여요.": "A sent star appears on the child home as \"A star gift from ○○ arrived!\" Gift stars build up separately from the daily limit.",
    "어른이 잠깐 다른 앱(설정·플레이스토어·브라우저 등)을 써야 할 때,": "When an adult needs another app for a moment (Settings, Play Store, browser…),",
    "여기서 바로 열어요. 위의 '런처 앱 연결'은": "open it right here. 'Launcher app links' above is",
    "보호자 탭은 태블릿에서도 매번 새로 나오는": "On the tablet too, the Parents tab always asks a new",
    "어른 확인 산수 문제": "adult math question",
    "어른 확인 문제": "Adult question",
    "(두 자릿수 덧셈·구구단)로 열려요. 아이가 스스로 풀기 어려워 보호자 화면에 들어오지 못해요.": " (two-digit addition or times tables). Kids cannot easily solve it, so they cannot open the parent screen.",
    "어른 확인 문제로 열림": "Opens with the adult question",
    "시험 모드(?quiz=0) · 잠금 없이 열림": "Test mode (?quiz=0) · opens without lock",
    "정한 시간에는 홈·학습·별 지도·소원 쿠폰·유튜브 키즈 보상이 모두 잠기고,": "At the set time the home, learning, star map, wish coupons and YouTube Kids reward all lock,",
    "화면에는 잠금 화면만 보여요. 잠금 중에는 학습 기록·별·쿠폰이 줄지 않아요.": "and only the lock screen shows. Nothing is lost while locked.",
    "홈 화면의": "Connect apps for the",
    "칸과": " tiles and the",
    "보상에 열 앱을 연결해요.": "YouTube Kids reward.",
    "를 누르면 태블릿에 설치된 앱이 아이콘으로 나오고, 한 번 누르면 바로 연결돼요.": " shows the apps installed on the tablet as icons; one tap links it.",
    "한 번 연결하면 내 역할(아빠/엄마)이 자동으로 선택돼요.": "Once linked, your role (Mom or Dad) is selected automatically.",
    "아직 녹음하지 않았어요.": "Nothing recorded yet.",
    "화면 끄기": "Screen off",
    "와": " and ",
    "지금 바로 잠금": "Lock now",
    "은 위쪽": " are in ",
    "지금 바로 제어": "Quick controls",
    "에서 한 번에 할 수 있어요. 둘은 달라요 — 화면 끄기는 학습을 막지 않고 화면만 끄고, 잠금은 학습·앱 실행을 막아요.": " at the top. They differ — Screen off only turns the screen off without stopping learning; Lock also blocks learning and apps.",
    "제한 해제": "No limit",
    "100% (제한 없음)": "100% (no limit)",
    "한 번에 보는 시간": "Session length",
    "5분 단위로 조절": "Adjust in 5-minute steps",
    "오늘만 연장": "Extend today only",
    "지금 보고 있으면 바로 늘어나요": "Applies right away if watching now",
    "+10분": "+10 min",
    "+20분": "+20 min",
    "하루 시청 횟수": "Sessions per day",
    "다 채우면 그날은 더 열리지 않아요": "No more opens that day once used up",
    "보상 조건": "Reward condition",
    "학습 몇 회를 마치면 열지": "Learning sessions needed to open",
    "하루에 모을 수 있는 별": "Stars per day",
    "0이면 제한 없음 · 별 지도에 붙이는 것은 제한 없음": "0 means no limit · placing stars on the map is unlimited",
    "눈 보호 켜기": "Eye protection",
    "기본 켜짐 · 화면이 꺼져 있거나 취침 시간에는 쉬어요": "On by default · pauses when the screen is off or at bedtime",
    "태블릿 상태 확인 중…": "Checking tablet status…",
    "처음 한 번은 태블릿에서": "First time, on the tablet",
    "카메라 권한": "camera permission",
    "을 허용해야 해요. 태블릿 > 보호자 > 기기 설정 > 눈 보호에서 허용할 수 있어요.": " must be allowed. Allow it on the tablet under Parents > Device settings > Eye protection.",
    "새 약속 만들기": "New promise",
    "약속 이름": "Promise name",
    "필요한 별": "Stars needed",
    "지금부터 이만큼 더 모으면 돼요": "Collect this many more stars from now",
    "＋ 약속 추가": "+ Add promise",
    "아이가 연 약속": "Promises opened",
    "아직 연 약속이 없어요.": "No promises opened yet.",
    "한 번 저장해 두면 호출·칭찬·취침 때 태블릿이 이 목소리로 말해요. 저장하지 않으면 다정한 목소리(TTS)로 읽어 줘요.": "Save once and the tablet speaks with this voice for calls, praise and bedtime. Without a recording a warm TTS voice reads it.",
    "엄마 목소리": "Mom’s voice",
    "녹음": "Record",
    "듣기": "Play",
    "아빠 목소리": "Dad’s voice",
    "한국어": "Korean",
    "알림이 차단되어 있어요 · 아이폰 설정 > 알림에서 별별 탐험대를 허용해 주세요.": "Notifications are blocked · Allow Byeol Explorers in iPhone Settings > Notifications.",
    "알림 켜기": "Turn on notifications",
    "테스트 알림": "Test notification",
    "업데이트 확인": "Check for update",
    "태블릿 자동 업데이트 실행": "Run tablet auto update",
    "새 앱 설치 막기": "Block new app installs",
    "마켓·APK 설치를 막아요": "Blocks market and APK installs",
    "설치된 앱 관리": "Manage installed apps",
    "숨기기 · 제거": "Hide · Remove",
    "앱 찾기": "Find apps",
    "화면 잠금": "Screen lock",
    "꺼져 있어요 · 켜면 이 기기에서만 잠겨요": "Off · when on, locks this device only",
    "아직 연결하지 않았어요": "Not connected yet",
    "로그인하지 않았어요 (기록을 보려면 로그인해 주세요)": "Signed out (sign in to see records)",
    "유튜브": "YouTube",
    "최근 14일 · 어떤 앱을 몇 분 썼는지": "Last 14 days · minutes per app",
    "별별 탐험대 프리미엄": "Byeol Explorers Premium",
    "요금제와 준비 중인 기능을 확인해요": "Check plans and features in preparation",
    "평생 무료 기본판과 준비 중인 비콘 플러스 기능을 확인해요": "Check the lifetime-free basics and the coming Beacon Plus features",
    "요금제와 기능 안내": "Plans and features",
    "평생 무료 기본판": "Free basics, forever",
    "눈 보호 · 차고 · 별 지도 · 도래 · 기본 부모 제어": "Eye care · Garage · Star map · Dorae · Basic parent controls",
    "혼자 귀가 안심 알림": "Solo home-arrival alert",
    "가방 비콘 감지 · 재실 배지 · 부모 알림": "Bag beacon detection · At-home badge · Parent alert",
    "일정 연동 출발 지연 알림": "Schedule-based late-departure alert",
    "정해진 시간 미출발 시 부모 알림": "Alerts the parent if not left at the set time",
    "마법 열쇠 · 근접 인사": "Magic key · Proximity greeting",
    "아이 가까이 올 때 맞춤 인사": "A custom greeting when the child comes close",
    "비콘 플러스는 별도 허브·NFC 없이 개인 구매한 iBeacon(BLE) 1개와 태블릿 블루투스로 동작하며, GPS·출입 이력은 저장하지 않아요. (집 Wi-Fi 귀가 알림·알림장 AI 읽기 제외)": "Beacon Plus works with one personally purchased iBeacon (BLE) and the tablet's Bluetooth — no hub or NFC needed. GPS and entry history are not stored. (Home Wi-Fi arrival alerts and AI reading of school notes are not included.)",
    "기본 런처는 평생 무료로 이용할 수 있어요. 비콘 플러스(유료) 기능은 준비 중이에요.": "The basic launcher is free forever. Beacon Plus (paid) features are coming soon.",
    "무료 이용 중": "Free plan",
    "보호자 통합 관리 기능을 준비하고 있어요.": "Unified parent controls are in preparation.",
    "이용 등급": "Plan",
    "이용 기간": "Period",
    "프리미엄 기능 로드맵": "Premium feature roadmap",
    "자녀 보호 고급 설정": "Advanced parental controls",
    "요일별 시간표 · 앱별 제한 · 원격 잠금": "Weekly schedule · per-app limits · remote lock",
    "준비 중": "In preparation",
    "기기 상태 모니터링": "Device status monitoring",
    "배터리 · 저장공간 · 네트워크": "Battery · storage · network",
    "원격 관리": "Remote management",
    "화면 공유 · 권한 기반 원격 지원": "Screen sharing · permission-based remote help",
    "개발 예정": "Planned",
    "업데이트 관리": "Update management",
    "OTA 확인 · 원격 자동 설치": "OTA check · remote auto install",
    "지원": "Support",
    "현재 프리미엄 활성화는 이 부모 기기에서만 적용되는 개발·테스트용입니다. 실제 결제나 서버 인증은 연결되어 있지 않아요.": "Premium activation now is for development and testing on this parent device only. No real payment or server check is connected.",
    "테스트용 프리미엄 활성화": "Activate test premium",
    "테스트 해제": "Remove test",
    "부모님 화면이 잠겨 있어요": "The parent screen is locked",
    "Face ID 또는 지문으로 열어 주세요.": "Open with Face ID or your fingerprint.",
    "Face ID / 지문으로 열기": "Open with Face ID / fingerprint",
    "지우기": "Clear",
    "PIN으로 열기": "Open with PIN",
    "태블릿 지금 화면": "Tablet screen now",
    "보통 3~10초 걸려요.": "Usually takes 3–10 seconds.",
    "사진은 부모님 폰에서만 보여요. 새로 찍으면 이전 사진은 지워지고, 태블릿에는 아무 흔적도 남지 않아요.": "The photo shows only on the parent phone. A new one replaces it and nothing is left on the tablet.",
    "설정": "Settings",
    "저장하고 닫기": "Save and close",
    "배터리 –": "Battery –",
    "오늘 사용 – · 마지막 확인 –": "Today – · last seen –",
    "태블릿이 꺼져 있거나 인터넷이 없어요. 마지막으로 본 상태를 보여 드려요.": "The tablet is off or has no internet. Showing the last known state.",
    "태블릿 상태 확인 중": "Checking tablet status",
    "완주 보상: 소원 쿠폰 1장": "Finish reward: 1 wish coupon",
    "보호자 확인이 필요해요.": "A parent check is needed.",
    "학습 2회 완료 시 20분 열려요": "Opens for 20 min after 2 learning sessions",
    "로그인 전": "Signed out",
    "부모님 계정으로 로그인하면 아이 기록이 여기로 이어져요.": "Sign in with the parent account and your child’s records appear here.",
    "바꾼 값은 태블릿이 화면에 떠 있는 동안 약 10초마다, 또는 앱을 다시 열 때 적용돼요.": "Changes apply on the tablet about every 10 seconds while its screen is on, or when the app reopens.",
    "태블릿이 꺼져 있어도 다음에 켜질 때 이 값으로 시작해요.": "If the tablet is off, it starts with these values next time.",
    "태블릿 설정에서": "In the tablet settings,",
    "사용 정보 접근": "Usage access",
    "을 허용해야 시간이 쌓여요.": "must be allowed to record time.",
    "허용하지 않으면 리포트가 비어 있어요.": "Without it the report stays empty.",
    "태블릿이 꺼져 있어요": "The tablet is off",

    /* ── 2026-12-06 · 영어 화면에 남아 있던 한국어 보완 ── */
    "오늘은 끝": "Done for today",
    "오늘 유튜브 키즈 시청을 모두 마쳤어요": "All of today’s YouTube Kids time is done",
    "선물 3개": "Gifts 3",
    "캡슐 티켓 1장으로 뽑기": "Draw with 1 capsule ticket",
    "오늘 모은 별": "Stars today",
    "오늘의 보물상자를 열었어요": "You opened today’s treasure chest",
    "이번 주 보물상자를 열었어요": "You opened this week’s treasure chest",
    "생활 출동 미션 1번 하기": "Do 1 daily mission",
    "도래 쓰다듬기 5번": "Pet Dorae 5 times",
    "오늘 학습 1강 마치기": "Finish 1 lesson today",
    "미션 3개를 다 하면 열려요": "Opens when all 3 missions are done",
    "이번 주 미션 3개를 다 하면 열려요": "Opens when all 3 weekly missions are done",
    "이번 주 학습 5강": "5 lessons this week",
    "이번 주 생활 미션 5번": "5 daily missions this week",
    "이번 주 별 8개 모으기": "Collect 8 stars this week",
    "완료": "done",
    /* 눈 보호 켜기/끄기 (태블릿 보호자 설정) */
    "눈 보호 켜기 / 끄기": "Eye protection on / off",
    "켜짐": "On",
    "꺼짐": "Off",
    "끄기": "Turn off",
    "켜기": "Turn on",
    "눈 보호를 켰어요": "Eye protection is on",
    "눈 보호를 껐어요": "Eye protection is off",
    "부모님 폰에서 꺼져 있어요": "Turned off on the parent phone",
    "카메라 권한이 필요해요": "Camera permission needed",
    "켜짐 · 다른 앱 위에 표시 권한이 없어요": "On · needs permission to show over other apps",
    "켜짐 · 지금 가까워요": "On · too close right now",
    "켜짐 · 1분마다 살펴보는 중": "On · checking every minute",
    /* 삭제 버튼 */
    "삭제": "Delete",
    "지금은 웹 미리보기예요": "This is the web preview",
    "태블릿 앱에서 열면 버전을 확인해요": "Open the tablet app to check the version",
    /* 모은 별 초기화 */
    "모은 별 초기화": "Reset collected stars",
    "한 번 더 누르면 별이 0이 돼요": "Tap again to set stars to 0",
    "학습 진도·소원 쿠폰은 그대로 남아요.": "Learning progress and wish coupons stay.",
    /* 가족 연결 끊기 */
    "연결 끊기": "Disconnect",
    "정말 끊기": "Disconnect now",
    "연결을 끊었어요": "Disconnected",
    "이 태블릿과 연결된 부모님 폰을 모두 끊을까요?": "Disconnect every parent phone linked to this tablet?",
    "한 번 더 누르면 끊겨요": "Tap again to disconnect",
    "연결을 끊었어요. 태블릿의 새 코드로 다시 연결할 수 있어요.": "Disconnected. You can link again with the tablet’s new code.",
    "연결을 끊었어요": "Disconnected",
    "연결을 끊는 중…": "Disconnecting…",
    "이 폰을 우리 집 태블릿 가족 연결에서 끊을까요? 태블릿의 별·기록은 그대로 남아요.": "Unlink this phone from the family connection? The tablet’s stars and records stay.",
    "이 태블릿과 연결된 부모님 폰을 모두 끊을까요? 별·기록은 그대로 남아요.": "Disconnect every parent phone linked to this tablet? Stars and records stay.",
    "연결을 끊지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.": "Couldn’t disconnect. Check the internet and tap again.",
    "연결된 가족이 없어요.": "No linked family.",
    "먼저 로그인해 주세요.": "Please sign in first.",
    "이 계정으로는 끊을 수 없어요. 부모님 폰에서 끊어 주세요.": "This account can’t disconnect. Please disconnect on the parent phone.",
    "먼저 이 태블릿에서 로그인해 주세요.": "Please sign in on this tablet first.",
    "별·선물 별·별 지도에 붙인 별을 0으로 · 학습 진도와 쿠폰은 그대로": "Stars, gift stars and placed stars to 0 · learning progress and coupons stay",
    "별·선물 별·별 지도에 붙인 별을 0으로 되돌려요. 학습 진도와 쿠폰은 그대로예요.": "This sets stars, gift stars and placed stars to 0. Learning progress and coupons stay.",
    "초기화하는 중…": "Resetting…",
    "모은 별을 0으로 되돌렸어요. 태블릿에도 곧 반영돼요.": "Stars are back to 0. The tablet will reflect it shortly.",
    "모은 별을 초기화했어요": "Collected stars reset",
    "초기화하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.": "Couldn’t reset. Check the internet and tap again.",
    "별 11개를 0으로 되돌렸어요. 태블릿과 부모님 폰에 곧 반영돼요.": "Stars reset to 0. The tablet and parent phone will reflect it shortly.",
    "이미 모은 별이 0개였어요.": "Collected stars were already 0.",
  };

  var MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOW_KO = '일월화수목금토';

  /* 매번 숫자가 달라지는 문장 — 위에서부터 차례로 맞춰 본다 */
  var PATTERNS_EN = [
    /* ── 2026-12-07 · 부모님 보너스·앱 서랍 ── */
    [/^🎬 부모님이 유튜브 키즈 시간을 (\d+)분 늘렸어요$/, function (m) {
      return '🎬 A parent added ' + m[1] + ' more minutes of YouTube Kids';
    }],
    [/^🎬 부모님이 유튜브 키즈 시간을 (\d+)분 다시 열어 줬어요$/, function (m) {
      return '🎬 A parent reopened ' + m[1] + ' minutes of YouTube Kids';
    }],
    [/^이어서 열기 \((\d+)분 남음\)$/, function (m) {
      return 'Open again (' + m[1] + ' min left)';
    }],
    /* ── 2026-12-07 · 약속 쿠폰을 '소원 쿠폰 장수' 기준으로 바꾼 문구 ── */
    [/^소원 쿠폰 (\d+)장 중 (\d+)장 · (\d+)장 더 모으면 돼요$/, function (m) {
      return 'Wish coupons ' + m[2] + ' / ' + m[1] + ' · ' + m[3] + ' more to go';
    }],
    [/^소원 쿠폰 (\d+)장을 다 모았어! 부모님께 알려 봐$/, function (m) {
      return 'You have all ' + m[1] + ' wish coupons! Tell your parents';
    }],
    [/^(\d+) \/ (\d+)장$/, function (m) { return m[1] + ' / ' + m[2] + ' coupons'; }],
    [/^소원 쿠폰 (\d+)장 필요$/, function (m) { return 'Need ' + m[1] + ' wish coupons'; }],
    [/^📣 부모님께 약속 쿠폰을 알렸어요! 소원 쿠폰 (\d+)장을 썼어요\.$/, function (m) {
      return '📣 Told your parents about the promise! Used ' + m[1] + ' wish coupons.';
    }],
    [/^소원 쿠폰 (\d+) \/ (\d+)장 · (\d+)장 남음$/, function (m) {
      return 'Wish coupons ' + m[1] + ' / ' + m[2] + ' · ' + m[3] + ' to go';
    }],
    [/^받음 · 지난번에 소원 쿠폰 (\d+)장으로 열었어요$/, function (m) {
      return 'Done · opened last time with ' + m[1] + ' wish coupons';
    }],
    [/^지금 열 수 있어요 · (.+?) 소원 쿠폰 (\d+)장을 모았어요$/, function (m) {
      return 'Ready now · ' + m[1] + ' has ' + m[2] + ' wish coupons';
    }],
    [/^소원 쿠폰 (\d+)장이 더 필요해요!$/, function (m) { return 'You need ' + m[1] + ' more wish coupons!'; }],
    /* ── 2026-12-06 · 영어 화면에 남아 있던 한국어 문구(숫자가 섞인 것) ── */
    [/^🎟️? ?캡슐 티켓 (\d+)장으로 뽑기$/, function (m) { return 'Draw with ' + m[1] + ' capsule ticket' + (m[1] === '1' ? '' : 's'); }],
    [/^오늘 모은 별: (\d+)개 · 🎁 선물 별 (\d+)개$/, function (m) {
      return 'Stars today: ' + m[1] + ' · 🎁 Gift stars ' + m[2];
    }],
    [/^오늘 모은 별: (\d+) \/ (\d+)개 · 🎁 선물 별 (\d+)개$/, function (m) {
      return 'Stars today: ' + m[1] + ' / ' + m[2] + ' · 🎁 Gift stars ' + m[3];
    }],
    [/^⭐ (\d+)개 \(선물 (\d+)개\)$/, function (m) { return '⭐ ' + m[1] + ' (gifts ' + m[2] + ')'; }],
    [/^⭐ 별을 손가락으로 끌어다 (\d+)번 별자리에 놓아 봐요!$/, function (m) {
      return '⭐ Drag a star to spot ' + m[1] + ' on the map!';
    }],
    [/^이번 주 보물상자를 열었어요 \(티켓 (\d+)장\)$/, function (m) {
      return 'You opened this week’s treasure chest (' + m[1] + ' tickets)';
    }],
    [/^오늘 보물상자를 열었어요 \(티켓 (\d+)장\)$/, function (m) {
      return 'You opened today’s treasure chest (' + m[1] + ' tickets)';
    }],
    [/^(.+) 사용시간을 측정하고 있어요\. 앱을 켜 둔 채로 다른 일을 하면 시간이 쌓이지 않아요\.$/, function (m) {
      return 'Measuring how long ' + m[1] + ' is used. If you switch to something else with the app still open, that time is not counted.';
    }],
    [/^(\d+)분 학습 후 돌아오기$/, function (m) { return 'Come back after ' + m[1] + ' min of learning'; }],
    [/^선물 (\d+)개$/, function (m) { return 'Gifts ' + m[1]; }],
    [/^선물 별 (\d+)개$/, function (m) { return 'Gift stars ' + m[1]; }],
    [/^지금 쓸 수 있는 별: (\d+)개 \(선물 별 (\d+)개 포함\) · 별 지도에 붙인 별: (\d+) \/ (\d+)$/, function (m) {
      return 'Stars available now: ' + m[1] + ' (incl. ' + m[2] + ' gift stars) · On the star map: ' + m[3] + ' / ' + m[4];
    }],
    [/^지금 쓸 수 있는 별: (\d+)개 · 별 지도에 붙인 별: (\d+) \/ (\d+)$/, function (m) {
      return 'Stars available now: ' + m[1] + ' · On the star map: ' + m[2] + ' / ' + m[3];
    }],
    [/^(\d+)개 앱$/, function (m) { return m[1] + ' apps'; }],
    [/^(.+) 반가워! 탐험을 시작해 볼까\?$/, function (m) {
      var nm = m[1];
      if (Object.prototype.hasOwnProperty.call(TEXT_EN, nm)) nm = TEXT_EN[nm];
      else {
        var base = nm.replace(/[아야]$/, '');
        nm = Object.prototype.hasOwnProperty.call(TEXT_EN, base) ? TEXT_EN[base] : base;
      }
      return 'Hi ' + nm + '! Shall we start exploring?';
    }],
    [/^별 (\d+)개를 0으로 되돌렸어요\. 태블릿과 부모님 폰에 곧 반영돼요\.$/, function (m) {
      return 'Reset ' + m[1] + ' stars to 0. The tablet and parent phone will reflect it shortly.';
    }],
    [/^한 번 더 누르면 (.+) 앱을 지워요\. 학습 기록에는 영향이 없어요\.$/, function (m) {
      return 'Tap again to delete ' + m[1] + '. Learning records are not affected.';
    }],
    [/^(.+) 삭제를 요청했어요…$/, function (m) { return 'Asked to delete ' + m[1] + '…'; }],
    [/^삭제하지 못했어요 \((.+)\)$/, function (m) { return 'Couldn’t delete (' + m[1] + ')'; }],
    /* 날짜 */
    [/^(\d{1,2})월 (\d{1,2})일 ([일월화수목금토])요일$/, function (m) {
      return DOW_EN[DOW_KO.indexOf(m[3])] + ', ' + MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]);
    }],
    [/^(Good morning|Good evening|Good night|Hello), ([\uac00-\ud7a3]+)!$/, function (m) {
      return m[1] + ', ' + (Object.prototype.hasOwnProperty.call(TEXT_EN, m[2]) ? TEXT_EN[m[2]] : m[2]) + '!';
    }],
    [/^(\d{1,2})월 (\d{1,2})일$/, function (m) {
      return MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]);
    }],
    [/^마지막 확인 (\d{1,2}):(\d{2})$/, function (m) { return 'Last seen ' + m[1] + ':' + m[2]; }],
    /* 별·칸·개·명·장·회·분 세는 말 */
    [/^오늘 모은 별: (\d+) \/ (\d+)개$/, function (m) { return 'Stars today: ' + m[1] + ' / ' + m[2]; }],
    [/^\(오늘 모은 별: (\d+) \/ (\d+)개\)$/, function (m) { return '(Stars today: ' + m[1] + ' / ' + m[2] + ')'; }],
    [/^\(오늘 모은 별: (\d+)개\)$/, function (m) { return '(Stars today: ' + m[1] + ')'; }],
    [/^오늘 모은 별: (\d+)개$/, function (m) { return 'Stars today: ' + m[1]; }],
    [/^별 지도 (\d+) \/ (\d+)칸 ?(·)?\s*$/, function (m) { return 'Star map ' + m[1] + ' / ' + m[2] + (m[3] ? ' · ' : ''); }],
    [/^소원 쿠폰까지 (\d+)개$/, function (m) { return m[1] + ' more to a wish coupon'; }],
    [/^소원 쿠폰을 받았어!$/, function () { return 'You earned a wish coupon!'; }],
    [/^🎁 선물 (\d+)개 ?·?\s*$/, function (m) { return '🎁 Gifts ' + m[1] + ' · '; }],
    [/^(\d+) \/ (\d+)개$/, function (m) { return m[1] + ' / ' + m[2]; }],
    [/^(\d+) \/ (\d+)칸$/, function (m) { return m[1] + ' / ' + m[2]; }],
    [/^(\d+) \/ (\d+) 완료$/, function (m) { return m[1] + ' / ' + m[2] + ' done'; }],
    [/^(\d+) \/ (\d+)분$/, function (m) { return m[1] + ' / ' + m[2] + ' min'; }],
    [/^(\d+) \/ (\d+)개$/, function (m) { return m[1] + ' / ' + m[2]; }],
    [/^오늘 생활 별 (\d+) \/ (\d+)$/, function (m) { return 'Daily stars today ' + m[1] + ' / ' + m[2]; }],
    [/^오늘 (\d+)\/(\d+)$/, function (m) { return 'Today ' + m[1] + '/' + m[2]; }],
    [/^캡슐 티켓 (\d+)장 — 보물상자에서 모아요$/, function (m) { return m[1] + ' capsule tickets — collect them from treasure chests'; }],
    [/^캡슐 티켓 (\d+)장$/, function (m) { return 'Capsule tickets: ' + m[1]; }],
    [/^소원 쿠폰 (\d+)장$/, function (m) { return 'Wish coupons ' + m[1]; }],
    [/^🎟️ 소원 쿠폰 (\d+)장$/, function (m) { return '🎟️ Wish coupons ' + m[1]; }],
    [/^(\d+)장 필요 · 지금 (\d+)장$/, function (m) { return 'Needs ' + m[1] + ' · you have ' + m[2]; }],
    [/^(\d+)장 필요$/, function (m) { return 'Needs ' + m[1]; }],
    [/^다음 칭호 ‘(.+)’까지 별 (\d+)개$/, function (m) { return m[2] + ' stars to the next title, ' + (TEXT_EN[m[1]] || m[1]); }],
    [/^Lv\.(\d+) (.+)$/, function (m) { return 'Lv.' + m[1] + ' ' + (TEXT_EN[m[2]] || m[2]); }],
    [/^다음 칭호까지 ⭐(\d+)$/, function (m) { return '⭐' + m[1] + ' to next title'; }],
    [/^별 (\d+)개가 들어 있어요$/, function (m) { return 'It holds ' + m[1] + ' stars'; }],
    [/^학습 (\d+)회 완료 시 열려요 \(현재 (\d+)\/(\d+)\)$/, function (m) {
      return 'Opens after ' + m[1] + ' learning sessions (' + m[2] + '/' + m[3] + ' now)';
    }],
    [/^학습 (\d+)회 완료 시 (\d+)분 열려요 \(현재 (\d+)\/(\d+)\)$/, function (m) {
      return 'Opens after ' + m[1] + ' learning sessions (' + m[3] + '/' + m[4] + ' now) · ' + m[2] + ' min';
    }],
    [/^하루 (\d+)개$/, function (m) { return m[1] + ' a day'; }],
    /* 단위만 있는 글 */
    [/^(\d+(?:\.\d+)?)분$/, function (m) { return m[1] + ' min'; }],
    [/^(\d+(?:\.\d+)?)시간$/, function (m) { return m[1] + ' h'; }],
    [/^(\d+)초$/, function (m) { return m[1] + ' s'; }],
    [/^(\d+)개$/, function (m) { return m[1]; }],
    [/^(\d+)장$/, function (m) { return m[1]; }],
    [/^(\d+)명$/, function (m) { return m[1]; }],
    [/^(\d+)회$/, function (m) { return m[1] + '×'; }],
    [/^(\d+)칸$/, function (m) { return m[1]; }],
    /* 보내는 사람 */
    [/^(.+)의 별 선물이 도착했어!$/, function (m) { return 'A star gift from ' + (TEXT_EN[m[1]] || m[1]) + ' arrived!'; }],
    /* 이모지 + 이름 (예: '🛡️ 별빛 수호대' → '🛡️ Starlight Guard') */
    [/^([^\sA-Za-z0-9가-힣]+) (.+)$/, function (m) { var t = TEXT_EN[m[2]]; return t ? m[1] + ' ' + t : ''; }],
    [/^(.+)로 보냄$/, function (m) { return 'Sent by ' + (TEXT_EN[m[1]] || m[1]); }],
    /* ' · ' 로 이은 이름 (차고 설명 등) — 조각마다 사전에 있으면 바꾼다 */
    [/^(.* · .*)$/, function (m) {
      var parts = m[1].split(' · ');
      var out = [], hit = 0;
      for (var i = 0; i < parts.length; i++) {
        var q = parts[i].trim();
        if (Object.prototype.hasOwnProperty.call(TEXT_EN, q)) { out.push(TEXT_EN[q]); hit++; }
        else out.push(q);
      }
      return hit ? out.join(' · ') : '';
    }]
  ];

  /* ══ 2026-12-21 · 영어 전환 시 남던 한국어 전수 보완 (아이앱 · 부모앱) ══════
     기존 DICT/TEXT_EN/PATTERNS_EN 은 그대로 두고, 새 문구만 덧붙인다. */
  var EXTRA_DICT = {
    /* 아이앱 · 보호자 잠금 카드 */
    'kid.guardlock.title': ['보호자 잠금', 'Parent lock'],
    'kid.guardlock.hint': ['보호자 탭에 들어갈 때 물어보는 잠금 방식이에요. <b>산수 문제</b>(기본) 또는 이 태블릿에만 저장되는 <b>4자리 PIN</b> 중에서 고를 수 있어요. 취소하거나 뒤로 가면 언제든 아이 화면으로 돌아가요.', 'This is the lock asked when entering the Parents tab. Choose <b>Math quiz</b> (default) or a <b>4-digit PIN</b> stored only on this tablet. Cancel or go back to return to the child screen anytime.'],
    'kid.guardlock.methodsAria': ['보호자 잠금 방식', 'Parent lock method'],
    'kid.guardlock.quiz': ['산수 문제', 'Math quiz'],
    'kid.guardlock.pin': ['4자리 PIN', '4-digit PIN'],
    'kid.guardlock.newPin': ['새 4자리 PIN (숫자 4자리)', 'New 4-digit PIN (4 digits)'],
    'kid.guardlock.newPin2': ['새 PIN 한 번 더', 'New PIN again'],
    'kid.guardlock.pinSave': ['PIN 저장하고 사용하기', 'Save PIN and use it'],
    'kid.guardlock.bioTitle': ['지문으로 열기', 'Open with fingerprint'],
    'kid.guardlock.bioHint': ['기본은 꺼져 있어요. 켜면 잠금 확인 창에 [지문으로 열기] 버튼이 생겨요. 지문은 이 기기에 등록된 지문만 쓰고, 시스템 PIN·패턴 창은 띄우지 않아요.', 'Off by default. When on, an [Open with fingerprint] button appears in the lock dialog. It uses only fingerprints registered on this device and never shows the system PIN or pattern screen.'],
    /* 생활 미션 진행 화면 안내 문장 */
    'kid.book.lifeRunNote': ['도래가 같이 응원해요. 30초만 지나면 <b>다 했어요</b>를 누를 수 있어요!', 'Dorae is cheering along. After 30 seconds you can press <b>All done</b>!']
  };
  for (var _ek in EXTRA_DICT) { DICT.ko[_ek] = EXTRA_DICT[_ek][0]; DICT.en[_ek] = EXTRA_DICT[_ek][1]; }

  var TEXT_EN_EXTRA = {
    /* ── 아이앱 · 홈·도래·위젯 ── */
    "안녕! 나는 도래야": "Hi! I'm Dorae",
    "쓰다듬어 줘서 고마워!": "Thanks for petting me!",
    "별을 모아 소원을 이루자!": "Collect stars and make a wish come true!",
    "다시 고르기": "Choose again",
    "아직 연 소원이 없어요. 별 지도를 완주해 소원 쿠폰을 모아 보세요!": "No opened wishes yet. Complete the star map to collect wish coupons!",
    "보는 중": "Watching",
    "빈칸": "blank",
    /* ── 아이앱 · 로그인 ── */
    "이메일을 넣어 주세요.": "Please enter your email.",
    "비밀번호를 넣어 주세요.": "Please enter your password.",
    "이메일 형식을 확인해 주세요.": "Please check your email format.",
    "이미 가입된 이메일이에요. 비밀번호로 로그인해 주세요.": "This email is already registered. Please log in with your password.",
    "이메일 또는 비밀번호가 맞지 않아요.": "Email or password is incorrect.",
    "메일 확인이 아직이에요. 받은 메일의 확인 링크를 먼저 눌러 주세요.": "Email not confirmed yet. Please tap the confirmation link in your email first.",
    "메일을 너무 많이 보냈어요. 잠시 뒤 다시 시도해 주세요.": "Too many emails sent. Please try again in a moment.",
    "비밀번호는 6자 이상으로 정해 주세요.": "Please set a password of at least 6 characters.",
    "지금은 새 가입을 받지 않고 있어요.": "Sign-ups are not open right now.",
    "카카오 로그인이 아직 준비되지 않았어요. 잠시 뒤 다시 시도해 주세요.": "Kakao sign-in is not ready yet. Please try again in a moment.",
    "로그인이 만료됐어요. 다시 로그인해 주세요.": "Your sign-in expired. Please log in again.",
    "로그인하지 못했어요. 잠시 뒤 다시 해 보세요.": "Couldn’t sign in. Please try again in a moment.",
    "로그인 기능을 불러오지 못했어요. 새로고침해 주세요.": "Couldn’t load the sign-in feature. Please refresh.",
    "가입 요청을 보냈어요. 받으신 메일의 확인 링크를 누른 뒤 위에서 다시 로그인해 주세요.": "Sign-up request sent. Open the link in your email, then log in again above.",
    "카카오 로그인을 시작하지 못했어요.": "Couldn’t start Kakao sign-in.",
    "구글 로그인은 태블릿 앱 화면에서는 열리지 않아요(구글 정책). 폰 브라우저에서 로그인하시거나 카카오·이메일로 시작해 주세요.": "Google sign-in cannot open inside the tablet app (Google policy). Sign in from a phone browser, or start with Kakao or email.",
    "가입하는 중…": "Signing up…",
    "로그인하는 중…": "Signing in…",
    "카카오 로그인 화면으로 이동 중…": "Opening the Kakao sign-in screen…",
    "구글 로그인 화면으로 이동 중…": "Opening the Google sign-in screen…",
    "카카오 로그인 화면으로 이동 중…": "Opening the Kakao sign-in screen…",
    "구글 로그인을 시작하지 못했어요.": "Couldn’t start Google sign-in.",
    "로그인했어요": "Signed in",
    "로그아웃했어요": "Signed out",
    "로그인 화면으로 이동 중…": "Moving to the sign-in screen…",
    "비밀번호 보기": "Show password",
    "비밀번호 숨기기": "Hide password",
    /* ── 아이앱 · 보호자 잠금 / PIN ── */
    "👆 지문으로 열기": "👆 Open with fingerprint",
    "지문으로 열기": "Open with fingerprint",
    "산수 문제": "Math quiz",
    "4자리 PIN": "4-digit PIN",
    "보호자 잠금": "Parent lock",
    "새 4자리 PIN (숫자 4자리)": "New 4-digit PIN (4 digits)",
    "새 PIN 한 번 더": "New PIN again",
    "PIN 저장하고 사용하기": "Save PIN and use it",
    "PIN 변경 저장": "Save new PIN",
    "보호자 확인": "Parents only",
    "🔒 보호자 확인": "🔒 Parents only",
    "🔒 보호자 PIN": "🔒 Parent PIN",
    "보호자가 정해 둔 4자리 PIN을 입력해 주세요.": "Enter the 4-digit PIN set by a parent.",
    "보호자 PIN 4자리": "4-digit parent PIN",
    "문제의 답": "Answer",
    "어른만 풀 수 있는 문제예요. 답을 적어 주세요.": "This is a question only adults can answer. Please type the answer.",
    "정답이 아니에요. 새 문제로 다시 풀어 볼까요?": "That’s not right. Shall we try a new question?",
    "다시 시도할 수 있어요.": "You can try again.",
    "PIN 4자리를 입력해 주세요.": "Please enter the 4-digit PIN.",
    "새 PIN을 두 번 입력하고 저장하면 바뀌어요.": "Enter the new PIN twice and save to change it.",
    "4자리 PIN을 두 번 입력하고 저장해 주세요.": "Enter a 4-digit PIN twice and save.",
    "산수 문제로 열려요. (기본)": "Opens with a math quiz. (default)",
    "PIN은 숫자 4자리로 정해 주세요.": "Please set a 4-digit number PIN.",
    "두 번 입력한 PIN이 서로 달라요.": "The two PINs do not match.",
    "4자리 PIN으로 바뀌었어요. 다음부터 보호자 탭에서 이 PIN을 물어봐요. (부모님 앱에서 초기화할 수 있어요)": "Changed to a 4-digit PIN. From now on the Parents tab asks for this PIN. (You can reset it in the parent app.)",
    "보호자 잠금을 4자리 PIN으로 바꿨어요": "Changed the parent lock to a 4-digit PIN",
    "부모님이 태블릿 PIN을 초기화했어요. 산수 문제로 열려요.": "A parent reset the tablet PIN. It opens with a math quiz now.",
    "지문으로 열기를 껐어요.": "Fingerprint unlock turned off.",
    "기기에 지문을 먼저 등록해 주세요.": "Please register a fingerprint on this device first.",
    "이 기기에서는 지문을 쓸 수 없어요.": "Fingerprint is not available on this device.",
    "지문으로 열기는 태블릿 앱에서만 쓸 수 있어요.": "Fingerprint unlock only works in the tablet app.",
    "기본은 꺼져 있어요. 켜면 잠금 확인 창에 [지문으로 열기] 버튼이 생겨요. 지문은 이 기기에 등록된 지문만 쓰고, 시스템 PIN·패턴 창은 띄우지 않아요.": "Off by default. When on, an [Open with fingerprint] button appears in the lock dialog. It uses only fingerprints registered on this device and never shows the system PIN or pattern screen.",
    "이 기기에 등록된 지문이 없어서 지금은 쓸 수 없어요. 태블릿 설정에서 지문을 먼저 등록해 주세요.": "No fingerprint is registered on this device, so it can’t be used now. Please register a fingerprint in tablet settings first.",
    "시험 모드(?quiz=0) · 잠금 없이 열림": "Test mode (?quiz=0) · opens without lock",
    "잠금을 풀려면 어른 확인이 필요해요. 문제를 풀어 주세요.": "Parent confirmation is needed to unlock. Please solve the question.",
    "보호자 확인이 필요해요.": "Parent confirmation is needed.",
    /* ── 아이앱 · 잠금 화면 / 유튜브 종료 잠금 ── */
    "유튜브 키즈 시간": "YouTube Kids time",
    "남은 시간만큼 보고, 끝나면 스스로 끄자!": "Watch for the time left, then turn it off yourself!",
    "곧 끝날 시간이야~ 정리 준비하자!": "Almost time! Get ready to wrap up!",
    "5분 남았어. 마무리할 준비를 해 보자!": "5 minutes left. Let’s get ready to finish!",
    "30초 남았어! 마지막으로 정리하자.": "30 seconds left! Let’s finish up.",
    "5분 뒤에 탐험이 끝나. 천천히 마무리하자!": "The adventure ends in 5 minutes. Let’s wind down slowly!",
    "남은 시간을 보면서 놀고, 끝나기 전에 정리해 보자.": "Play while watching the time left, and tidy up before it ends.",
    "곧 끝날 시간이야. 정리할 준비를 해 보자!": "Almost time. Get ready to wrap up!",
    "오늘의 탐험 마무리까지": "Until today’s adventure ends",
    "🌙 탐험 마무리까지": "🌙 Until the adventure ends",
    "🎬 유튜브 키즈 시간": "🎬 YouTube Kids time",
    "지금은 자는 시간이야": "It’s bedtime now",
    "오늘도 참 잘했어. 푹 자고 내일 또 만나!": "Great job today. Sleep well and see you tomorrow!",
    "보호자 해제": "Unlock (parent)",
    "부모님 해제": "Parent unlock",
    "보호자 화면": "Parents screen",
    "부모님 폰에서 시간 제한을 끄거나 시간을 바꾸면 풀려요.": "Turn off the time limit or change the time on the parent phone to unlock.",
    "오늘 유튜브 시간이 끝났어요!": "YouTube time is over for today!",
    "지금은 쉬는 시간이에요": "It’s break time now",
    "유튜브 키즈 보상 시간이 끝났어요. 오늘도 잘했어요!": "The YouTube Kids reward time is over. Great job today!",
    "부모님이 태블릿을 잠갔어요. 부모님 폰 > 태블릿 화면 잠금에서 풀 수 있어요.": "A parent locked the tablet. You can unlock it on the parent phone > Tablet screen lock.",
    "쉬러 가볼까요? 다음엔 학습을 마치면 또 볼 수 있어요.": "Shall we take a break? You can watch again after finishing learning next time.",
    "부모님이 잠금을 풀면 바로 열려요.": "It opens as soon as a parent unlocks it.",
    "부모님 확인으로 풀거나, 부모님 폰에서 시간을 늘려 주면 다시 볼 수 있어요.": "Unlock it with parent confirmation, or add time on the parent phone to watch again.",
    "보호자 확인으로 잠금을 풀었어요. 오늘도 잘했어요!": "Unlocked with parent confirmation. Great job today!",
    "보호자 해제 · 이번 잠금 시간만 풀려요": "Parent unlock · only this lock period is unlocked",
    "지금은 잠금 시간이 아니에요.": "It’s not lock time right now.",
    "지금은 잠금 시간이 아니에요": "It’s not lock time right now",
    "지금 잠금 시간이에요": "It’s lock time now",
    "지금은 잠금을 풀었어요": "Unlocked for now",
    "보호자 확인으로 이번 잠금만 풀려 있어요.": "Unlocked for this lock period only with parent confirmation.",
    "시작과 끝 시각이 같아요": "Start and end time are the same",
    "두 시각을 다르게 정해 주세요.": "Please set two different times.",
    "시작과 끝 시각을 다르게 정해 주세요.": "Please set different start and end times.",
    "시작과 끝 시각이 같으면 잠그지 않아요.": "If start and end are the same, it won’t lock.",
    "사용 시간 제한을 껐어요.": "Time limit turned off.",
    "사용 시간 제한이 꺼져 있어요": "Time limit is off",
    "켜 두면 정한 시간마다 잠겨요.": "Turn it on to lock at the set times.",
    "사용 시간 제한이 꺼져 있어요. 켜면 정한 시간에 홈·학습·보상이 잠겨요.": "Time limit is off. Turn it on to lock home, learning and rewards at the set time.",
    "켜기": "Turn on",
    "끄기": "Turn off",
    /* ── 아이앱 · 눈 보호 안내 ── */
    "거리가 멀어지면 저절로 사라져요 · 떨어질 때까지 화면을 누를 수 없어요": "It disappears on its own when you move back · you can’t touch the screen until then",
    /* ── 아이앱 · 주간 소원 카드 ── */
    "🌠 별의 소원 카드": "🌠 Star wish cards",
    "마음에 드는 카드를 한 번 누르면 이번 주 소원으로 바로 정해져요!": "Tap a card you like once and it becomes this week’s wish!",
    "카드를 한 번 누르면 바로 정해져요!": "Tap a card once to choose it!",
    "카드가 순서대로 열리고 있어요...": "The cards are opening one by one...",
    "별 지도를 다 채우면 소원 쿠폰함에서 원하는 소원을 고를 수 있어요!": "Complete the star map and you can choose a wish from the wish coupons!",
    "부모님이 이번 주 소원 후보를 아직 고르지 않았어요. ‘소원 쿠폰 1장 받기’ 카드를 눌러도 돼요!": "Parents haven’t picked this week’s wish options yet. You can tap the ‘Get 1 wish coupon’ card!",
    "마음에 드는 카드를 한 번 눌러 정해 주세요!": "Tap a card you like once to choose it!",
    "소원 쿠폰 1장을 받았어요! 소원 쿠폰함에서 원하는 소원을 골라 보세요 🎟️": "You got 1 wish coupon! Pick a wish in the Wish coupons tab 🎟️",
    "이번 주 소원을 이뤘어요! 부모님이 확인해 주세요 🎉": "This week’s wish came true! Please have a parent check 🎉",
    "별빛으로 이루는 작은 소원": "A small wish made of starlight",
    "좋아!": "Great!",
    "소원으로 정했어!": " chosen as a wish!",
    "이번 주 소원:": "This week’s wish:",
    "첫 번째 별빛 카드가 열립니다!": "The first starlight card opens!",
    "두 번째 별빛 카드!": "Second starlight card!",
    "마지막 별빛 카드!": "Last starlight card!",
    "· 다 채우면 소원 쿠폰 1장을 받아요!": "· Complete it to get 1 wish coupon!",
    "· 다 채우면 이 소원이 바로 이뤄져요!": "· Complete it and this wish comes true!",
    /* ── 아이앱 · 보호자 화면 (기기 설정) ── */
    "개인정보 처리방침": "Privacy Policy",
    "이용약관": "Terms of Service",
    "오픈소스 고지": "Open Source Notices",
    "지금 원격 자동 업데이트": "Remote auto update now",
    "자동 업데이트 중…": "Auto updating…",
    "지금 설치": "Install now",
    "앱 버전 확인 중…": "Checking app version…",
    "지금 쓸 수 있는 별": "Stars available now",
    "지금은 웹 미리보기예요": "This is the web preview",
    "태블릿 앱에서 열면 버전을 확인해요": "Open in the tablet app to check the version",
    "음성 안내: 준비됐어요.": "Voice guide: ready.",
    "음성 안내: 한국어 목소리가 없어 다른 목소리로 읽어요. 태블릿 설정 > 음성 합성(TTS)에서 한국어 음성 데이터를 설치하면 제대로 들려요.": "Voice guide: Korean voice is missing, so it reads with another voice. Install Korean voice data in tablet Settings > Text-to-speech to hear it properly.",
    "음성 안내: 음성 엔진을 준비하고 있어요…": "Voice guide: preparing the voice engine…",
    "음성 안내: 이 태블릿에서 음성 엔진을 찾지 못했어요. Play 스토어에서 ‘Google 음성 서비스(Google TTS)’를 설치하고 한국어를 추가한 뒤 앱을 다시 열어 주세요.": "Voice guide: no voice engine found on this tablet. Install ‘Google Speech Services (Google TTS)’ from Play Store, add Korean, then reopen the app.",
    "세부 기기 설정 · 누르면 팝업으로 열려요": "Device settings · tap to open",
    /* ── 아이앱 · 앱 업데이트 상태 ── */
    "태블릿 앱에서만 실행할 수 있어요": "Only available in the tablet app",
    "태블릿 앱에서만 자동 업데이트할 수 있어요": "Auto update is only available in the tablet app",
    "태블릿 앱에서만 확인할 수 있어요": "Check in the tablet app",
    "웹 미리보기에서는 업데이트를 확인할 수 없어요. 태블릿 앱에서 열어 주세요.": "Update check is not available in the web preview. Please open it in the tablet app.",
    "웹 미리보기에서는 자동 업데이트를 할 수 없어요. 태블릿 앱에서 열어 주세요.": "Auto update is not available in the web preview. Please open it in the tablet app.",
    "확인이 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.": "The check is taking longer. Please try again in a moment.",
    "지금은 확인할 수 없어요.": "Can’t check right now.",
    "업데이트 확인 중 문제가 생겼어요.": "Something went wrong while checking for updates.",
    "지금은 설치할 수 없어요.": "Can’t install right now.",
    "업데이트 정보를 읽지 못했어요. 잠시 뒤 다시 확인해 주세요.": "Couldn’t read the update info. Please check again in a moment.",
    "업데이트를 확인하지 못했어요. 인터넷 연결을 확인해 주세요.": "Couldn’t check for updates. Please check your internet connection.",
    "업데이트를 확인하지 못했어요": "Couldn’t check for updates",
    "업데이트 정보를 읽지 못했어요": "Couldn’t read the update info",
    "새 버전을 내려받는 중이에요…": "Downloading the new version…",
    "설치 화면을 열었어요. 화면 안내에 따라 설치해 주세요.": "Opened the install screen. Please follow the on-screen guide to install.",
    "설정에서 이 앱의 ‘알 수 없는 앱 설치’를 허용한 뒤 다시 눌러 주세요.": "Allow ‘Install unknown apps’ for this app in Settings, then tap again.",
    "설치 파일을 준비하지 못했어요.": "Couldn’t prepare the install file.",
    "설치 파일을 준비하고 있어요…": "Preparing the install file…",
    "새 버전이 있는지 확인하는 중이에요…": "Checking whether a new version is available…",
    "새 버전을 확인하고 있어요…": "Checking for a new version…",
    "새 버전을 확인하는 중이에요…": "Checking for a new version…",
    "새 버전을 내려받는 중이에요…": "Downloading the new version…",
    "설치 화면을 여는 중이에요…": "Opening the install screen…",
    "설치하는 중이에요… 확인 창 없이 설치해요": "Installing… installing without a confirmation dialog",
    "설치하는 중이에요…": "Installing…",
    "태블릿 화면에서 설치를 한 번만 확인해 주세요.": "Please confirm the install once on the tablet screen.",
    "태블릿 설정에서 이 앱의 ‘알 수 없는 앱 설치’를 허용해 주세요.": "Please allow ‘Install unknown apps’ for this app in tablet settings.",
    "이미 업데이트를 진행하고 있어요.": "An update is already in progress.",
    "업데이트에 실패했어요.": "The update failed.",
    "업데이트가 멈춘 것 같아요. 잠시 뒤 다시 시도해 주세요.": "The update seems stuck. Please try again in a moment.",
    "업데이트가 끝나지 않았어요. 다시 시도해 주세요.": "The update didn’t finish. Please try again.",
    "업데이트가 끝나지 않았어요": "The update didn’t finish",
    "부모님 폰에서 원격 자동 업데이트를 시작했어요…": "Started remote auto update from the parent phone…",
    "업데이트를 시작하지 못했어요.": "Couldn’t start the update.",
    "지금은 확인할 수 없어요": "Can’t check right now",
    /* ── 아이앱 · 앱 실행 타일 / 연결 안내 ── */
    "아직 연결된 앱이 없어요": "No apps connected yet",
    "보호자 탭에서 연결할 앱을 골라 주세요.": "Choose apps to connect in the Parents tab.",
    "확인": "OK",
    "여는 중…": "Opening…",
    "보호자 탭에서 연결하기": "Connect in the Parents tab",
    "한글": "Hangul",
    "수학": "Math",
    "언어": "Words",
    "도서관": "Library",
    "유튜브 키즈": "YouTube Kids",
    "유튜브 키즈 (보상)": "YouTube Kids (reward)",
    "아직 연결 안 했어요": "Not linked yet",
    "앱 연결": "App links",
    /* ── 아이앱 · 보호자 화면 퀵 타일 / 인터넷 ── */
    "인터넷 연결": "Internet",
    "아주 느림": "Very slow",
    "느림": "Slow",
    "보통": "Fair",
    "좋음": "Good",
    "와이파이": "Wi-Fi",
    "유선": "Wired",
    "모바일 데이터": "Mobile data",
    "인터넷이 끊겨 있어요": "Internet is disconnected",
    "인터넷이 끊겨 있어요. 태블릿 설정에서 와이파이를 확인해 주세요.": "Internet is disconnected. Please check Wi-Fi in tablet settings.",
    "인터넷을 확인하는 중…": "Checking the internet…",
    "인터넷에 연결되지 않아요. 와이파이를 확인해 주세요.": "Not connected to the internet. Please check Wi-Fi.",
    "인터넷 연결됨 · 계정 로그인은 되어 있지 않아요": "Internet connected · not signed in to an account",
    "태블릿 설정 열기": "Open tablet settings",
    "기본 홈 · 화면 위 표시": "Default home · Display over apps",
    "기본 홈 앱": "Default home app",
    "다른 앱 위에 표시": "Display over other apps",
    "기본 홈 앱 설정": "Set default home app",
    "권한 켜기": "Allow permission",
    /* ── 아이앱 · 생활 미션 진행 화면 ── */
    "그만하기": "Stop",
    "다 했어요! ⭐": "All done! ⭐",
    "우와! 다 했어요! [다 했어요]를 눌러요!": "Wow! All done! Tap [All done]!",
    "시간은 다 됐어요. 이어서 [다 했어요]를 누를 수 있어요.": "Time is up. You can now tap [All done].",
    "계속하기": "Continue",
    "처음부터": "Start over",
    "부모님이 다시 해 보자고 했어요": "A parent asked you to try again",
    "확인 대기": "Waiting for check",
    "치카치카! 위아래로 반짝반짝 닦아 봐요!": "Brush, brush! Scrub up and down till it shines!",
    "비누로 보글보글! 손가락 사이까지 씻어요!": "Bubbles with soap! Wash between your fingers!",
    "장난감을 제자리에 쏙쏙! 같이 정리해요!": "Put the toys back in place! Let’s tidy up together!",
    "이불을 반듯하게 펴 볼까요? 쫙!": "Let’s smooth the blanket straight. Stretch!",
    "옷을 가지런히 개어서 서랍에 넣어요!": "Fold the clothes neatly and put them in the drawer!",
    "생활 미션 모두 완료!": "All daily missions complete!",
    /* ── 아이앱 · 도래 / 잡담 ── */
    "도래야": "Dorae",
    /* ── 아이앱 · 스터디 관리(숨은 옛 패널) — 혹시 열려도 한국어가 남지 않게 ── */
    "진도 초기화": "Reset progress",
    "아직 아이가 보낸 요청이 없어요.": "No requests sent yet.",
    "지금 쓸 수 있는 별": "Stars available now"
  };
  var TEXT_EN_EXTRA2 = {
    /* ── 2026-12-21 · 접근성 레이블(aria-label·title·placeholder·alt) ── */
    "기기 설정": "Device settings",
    "도래와 인사하기": "Say hi to Dorae",
    "메인 탭": "Main tabs",
    "배경색": "Background color",
    "법적 고지 및 안내": "Legal notices and info",
    "법적 고지 문서": "Legal documents",
    "별별 탐험대 로그인": "Byeol Explorers sign-in",
    "붙일 수 있는 별": "Stars to place",
    "숫자 키패드": "Number keypad",
    "아이 생년월일": "Child’s birthday",
    "오늘의 미션과 보물상자": "Today’s missions and treasure chest",
    "오늘의 위젯": "Today’s widgets",
    "오늘의 보물상자": "Today’s treasure chest",
    "이번 주 보물상자": "This week’s treasure chest",
    "처음 시작하기": "Getting started",
    "태어난 연도": "Birth year",
    "태어난 월": "Birth month",
    "태어난 일": "Birth day",
    "한 글자 지우기": "Delete one digit",
    "홈 런처": "Home",
    "6자 이상": "6+ characters",
    "부모 계정 비밀번호": "Parent account password",
    "부모 이메일": "Parent email",
    "예) 아이 이름": "e.g. child’s name",
    "닫기": "Close",
    "도래": "Dorae",
    "생활 출동 미션": "Daily missions",
    "소원 쿠폰함": "Wish coupons",
    "별 지도": "Star map",
    "지금 바로 제어": "Quick controls",
    "언어": "Language",
    "연결할 앱 목록": "Apps to connect",
    "한글에 연결할 앱": "App for Hangul",
    "수학에 연결할 앱": "App for Math",
    "언어에 연결할 앱": "App for Words",
    "도서관에 연결할 앱": "App for Library",
    "유튜브 키즈 (보상)에 연결할 앱": "App for YouTube Kids (reward)",
    "유튜브 키즈 하루 횟수": "YouTube Kids daily sessions",
    "도래도 같이 갈래!": "Dorae wants to come along too!",
    "알림이 차단되어 있어요 · 아이폰 설정 > 알림에서 별별 탐험대를 허용해 주세요.": "Notifications are blocked · Allow Byeol Explorers in iPhone Settings > Notifications."
  };
  for (var _tk2 in TEXT_EN_EXTRA2) TEXT_EN[_tk2] = TEXT_EN_EXTRA2[_tk2];
  var PATTERNS_EXTRA2 = [
    [/^도래도 (.+)이랑 같이 갈래!$/, function (m) { return 'Dorae wants to come along with ' + (TEXT_EN[m[1]] || TEXT_EN[m[1] + '이'] || m[1]) + ' too!'; }],
    [/^도래도 (.+)랑 같이 갈래!$/, function (m) { return 'Dorae wants to come along with ' + (TEXT_EN[m[1]] || m[1]) + ' too!'; }],
    [/^지금 쓸 수 있는 별 · 오늘 학습 별 (\d+)\/(\d+)$/, function (m) { return 'Stars available now · Stars today ' + m[1] + '/' + m[2]; }],
    [/^지금 쓸 수 있는 별: (\d+)개$/, function (m) { return 'Stars available now: ' + m[1]; }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA2.concat(PATTERNS_EN);
  for (var _tk in TEXT_EN_EXTRA) TEXT_EN[_tk] = TEXT_EN_EXTRA[_tk];

  PATTERNS_EN = [
    /* ── 2026-12-21 · 아이앱 숫자·날짜·조립 문장 ── */
    [/^(\d{4})년$/, function (m) { return m[1]; }],
    [/^(\d{1,2})월$/, function (m) { return MON_EN[Number(m[1]) - 1]; }],
    [/^(\d{1,2})일$/, function (m) { return String(Number(m[1])); }],
    [/^(\d+)개 \(선물 (\d+)개\)$/, function (m) { return m[1] + ' (' + m[2] + ' gift' + (m[2] === '1' ? '' : 's') + ')'; }],
    [/^선물 (\d+)개\s*·?\s*$/, function (m) { return 'Gifts ' + m[1] + ' · '; }],
    [/^오늘 모은 별: (\d+) \/ (\d+)개\s*·?\s*$/, function (m) { return 'Stars today: ' + m[1] + ' / ' + m[2]; }],
    [/^오늘 모은 별: (\d+)개\s*·?\s*$/, function (m) { return 'Stars today: ' + m[1]; }],
    [/^별을 손가락으로 끌어다 (\d+)번 별자리에 놓아 봐요!$/, function (m) { return 'Drag a star to spot ' + m[1] + ' on the star map!'; }],
    [/^별 스티커 (\d+) 붙이기$/, function (m) { return 'Place star sticker ' + m[1]; }],
    [/^(\d+)번 별자리 별 있음$/, function (m) { return 'Star spot ' + m[1] + ' · star placed'; }],
    [/^(\d+)번 별자리 비어 있음$/, function (m) { return 'Star spot ' + m[1] + ' · empty'; }],
    [/^(.+) · 연결된 앱 없음$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' · no app connected'; }],
    [/^(.+) 보는 중 · 시간이 다 되면 저절로 잠겨요$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' is on · it locks by itself when time is up'; }],
    [/^(.+) 보는 중이에요\.$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' is being watched.'; }],
    [/^(.+) 칸에 열 앱을 연결해 주세요\. 보호자 탭에서 고를 수 있어요\.$/, function (m) { return 'Connect an app for the ' + (TEXT_EN[m[1]] || m[1]) + ' slot. You can choose it in the Parents tab.'; }],
    [/^(.+) 앱을 열지 못했어요$/, function (m) { return 'Couldn’t open ' + m[1]; }],
    [/^(.+) 앱이 설치되어 있는지 확인해 주세요\. 보호자 탭 > 앱 연결에서 이 칸에 다른 앱을 연결할 수도 있어요\.$/, function (m) { return 'Check that ' + m[1] + ' is installed on the tablet. You can also link another app to this slot in Parents tab > App links.'; }],
    [/^(.+) 앱이 설치되어 있는지 확인해 주세요\. 보호자 탭 > 앱 연결에서 이 칸에 연결할 수도 있어요\. \(보상은 그대로 남아 있어요\)$/, function (m) { return 'Check that ' + m[1] + ' is installed on the tablet. You can also link it to this slot in Parents tab > App links. (The reward stays.)'; }],
    [/^(.+) 앱이 삭제되었는지 확인해 주세요\. 목록을 새로 불러오면 지금 설치된 앱만 보여요\.$/, function (m) { return 'Check whether ' + m[1] + ' was removed. Reload the list to see only the apps installed now.'; }],
    [/^(.+) 실행 중\.\.\.$/, function (m) { return 'Opening ' + m[1] + '…'; }],
    [/^(.+) 칸에 연결할 앱$/, function (m) { return 'App for ' + (TEXT_EN[m[1]] || m[1]); }],
    [/^(.+)에 연결할 앱$/, function (m) { return 'App for ' + (TEXT_EN[m[1]] || m[1]); }],
    [/^별별 탐험대 소원 카드 (\d+)$/, function (m) { return 'Byeol Explorers wish card ' + m[1]; }],
    [/^지금 쓸 수 있는 별 · 오늘 학습 별 (\d+)\/(\d+)$/, function (m) { return 'Stars available now · Stars today ' + m[1] + '/' + m[2]; }],
    [/^별별 탐험대 운영자 · 시행일 (\d{4})년 (\d{1,2})월 (\d{1,2})일$/, function (m) { return 'Byeol Explorers · Effective ' + MON_EN[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1]; }],
    [/^설치된 버전 v(.+)$/, function (m) { return 'Installed version v' + m[1]; }],
    [/^버전 번호 (\d+)$/, function (m) { return 'Version code ' + m[1]; }],
    [/^음성 안내: 준비됐어요( \(.+\))?\.$/, function (m) { return 'Voice guide: ready' + (m[1] || '') + '.'; }],
    [/^이번 주 (\d{1,2})월 (\d{1,2})일 ~ (\d{1,2})월 (\d{1,2})일 · 주차에 맞춰 자동으로 골랐어요$/, function (m) {
      return 'This week ' + MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]) + ' – ' + MON_EN[Number(m[3]) - 1] + ' ' + Number(m[4]) + ' · picked automatically for the week';
    }],
    [/^만 (\d+)세$/, function (m) { return 'Age ' + m[1]; }],
    [/^만 (\d+)세 \((\d+)개월\) · (.+) 난이도$/, function (m) { return 'Age ' + m[1] + ' (' + m[2] + ' months) · ' + (TEXT_EN[m[3]] || m[3]) + ' level'; }],
    [/^(\d+) \/ (\d+)강 완료 · 다음 (\d+)강$/, function (m) { return m[1] + ' / ' + m[2] + ' lessons done · next lesson ' + m[3]; }],
    [/^지금 (.+)가 가진 선물 별: (\d+)개$/, function (m) { var nm = (m[1] === '아이' || m[1] === '아이야') ? 'your child' : (TEXT_EN[m[1]] || m[1]); return 'Gift stars for ' + nm + ': ' + m[2]; }],
    [/^(\d+) \/ (\d+)칸 연결$/, function (m) { return m[1] + ' / ' + m[2] + ' slots linked'; }],
    [/^지금부터 (\d{2}:\d{2})까지 잠겨요\.$/, function (m) { return 'Locked from now until ' + m[1] + '.'; }],
    [/^켰어요 · 다음 잠금은 (.+)부터예요\.$/, function (m) { return 'On · next lock starts at ' + m[1] + '.'; }],
    [/^까지 (.+) 남았어$/, function (m) {
      var s = String(m[1]).replace(/시간/g, 'h').replace(/분/g, 'min').replace(/초/g, 's');
      return ' — ' + s.replace(/\s+/g, ' ').trim() + ' left';
    }],
    [/^(\d{2}:\d{2})에 풀려요 · (.+) 남음$/, function (m) {
      var s = String(m[2]).replace(/시간/g, 'h').replace(/분/g, 'min').replace(/초/g, 's');
      return 'Unlocks at ' + m[1] + ' · ' + s.trim() + ' left';
    }],
    [/^매일 (\d{2}:\d{2}) ~ (\d{2}:\d{2})에는 별별 탐험대가 잠겨요\.$/, function (m) { return 'Byeol Explorers is locked every day from ' + m[1] + ' to ' + m[2] + '.'; }],
    [/^Lv\.(\d+) 레벨 업!$/, function (m) { return 'Lv.' + m[1] + ' Level up!'; }],
    [/^새 칭호 ‘(.+)’을 받았어요!$/, function (m) { return 'New title: ' + (TEXT_EN[m[1]] || m[1]) + '!'; }],
    [/^주소: (.+) \(길게 눌러 복사해 주세요\)$/, function (m) { return 'Address: ' + m[1] + ' (press and hold to copy)'; }],
    [/^부모님 폰 주소를 복사했어요: (.+)$/, function (m) { return 'Copied the parent phone address: ' + m[1]; }],
    [/^(\d+)초 후 완료 가능$/, function (m) { return 'Done in ' + m[1] + 's'; }],
    [/^⏳ (\d+)초 후 완료 가능$/, function (m) { return '⏳ Done in ' + m[1] + 's'; }],
    [/^남은 시간 (.+) · 처음부터 다시 해도 돼요\.$/, function (m) { return m[1] + ' left · you can also start over.'; }],
    [/^하던 (.+) 미션이 있었어요$/, function (m) { return 'You had a ' + (TEXT_EN[m[1]] || m[1]) + ' mission in progress'; }],
    [/^(.+)분$/, function (m) { return m[1] + ' min'; }],
    [/^(.+)분 · 오늘 (\d+)번$/, function (m) { return m[1] + ' min · today ' + m[2] + '×'; }],
    [/^(.+)분 · 확인 대기$/, function (m) { return m[1] + ' min · waiting for check'; }],
    [/^(.+)분 · 오늘 (\d+)번 · 확인 대기$/, function (m) { return m[1] + ' min · today ' + m[2] + '× · waiting for check'; }],
    [/^도래: “(.+)”$/, function (m) { return 'Dorae: “' + (TEXT_EN[m[1]] || m[1]) + '”'; }],
    [/^도래: “도래: “(.+)””$/, function (m) { return 'Dorae: “' + (TEXT_EN[m[1]] || m[1]) + '”'; }],
    [/^(.+) 완료! 오늘 미션 (\d+) \/ (\d+) — 모두 하면 별 1개예요\.$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' done! Today’s missions ' + m[2] + ' / ' + m[3] + ' — finish all for 1 star.'; }],
    [/^오늘 생활 미션 (\d+)개를 다 했어요! 별 1개를 받았어요\.$/, function (m) { return 'You finished all ' + m[1] + ' daily missions today! You got 1 star.'; }],
    [/^오늘 생활 미션 (\d+)개를 다 했어요! 별은 내일 또 받아요\.$/, function (m) { return 'You finished all ' + m[1] + ' daily missions today! You can earn a star again tomorrow.'; }],
    [/^생활 미션을 모두 했어요! 별 한 개를 받았어요!$/, function () { return 'You finished all daily missions! You got 1 star!'; }],
    [/^(.+) 완료! 오늘 미션 (\d+)개 했어요\.$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' done! Today’s missions: ' + m[2] + ' done.'; }],
    /* 보호자 잠금 — ‘산수 문제/4자리 PIN’ 이 섞인 문장 */
    [/^이 기기에서는 지문으로 열기를 지원하지 않아요\. (.+?)(?:으로|로) 열어요\.$/, function (m) { return 'Fingerprint unlock isn’t supported on this device. Open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^지문으로 열기는 태블릿 앱에서만 쓸 수 있어요\. 지금은 (.+?)(?:으로|로) 열려요\.$/, function (m) { return 'Fingerprint unlock only works in the tablet app. Open with ' + (TEXT_EN[m[1]] || m[1]) + ' for now.'; }],
    [/^기본은 꺼져 있어요\. 켜면 잠금 확인 창에 \[지문으로 열기\] 버튼이 생겨요\. 지문은 이 기기에 등록된 지문만 쓰고, 시스템 PIN·패턴 창은 띄우지 않아요\. 지금 켜져 있어요 — 지문을 취소하거나 실패하면 (.+?)(?:으로|로) 열 수 있어요\.$/, function (m) { return 'Off by default. When on, an [Open with fingerprint] button appears in the lock dialog. It uses only fingerprints registered on this device and never shows the system PIN or pattern screen. It is on now — if fingerprint is cancelled or fails, you can open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^지문으로 열기를 켰어요\. 지문 대신 (.+?)(?:으로도|로도) 언제든 열 수 있어요\.$/, function (m) { return 'Fingerprint unlock turned on. You can always open with ' + (TEXT_EN[m[1]] || m[1]) + ' instead of fingerprint.'; }],
    [/^이 기기에서는 지문으로 열 수 없어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Fingerprint unlock isn’t available on this device. Please open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^지문 창을 열지 못했어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Couldn’t open the fingerprint prompt. Please open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^지문 인증을 취소했어요\. (.+?)(?:으로도|로도) 열 수 있어요\.$/, function (m) { return 'Fingerprint cancelled. You can also open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^지문 인증을 할 수 없어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Fingerprint authentication isn’t available. Please open with ' + (TEXT_EN[m[1]] || m[1]) + '.'; }],
    [/^3번 연속 틀려서 잠시 쉬어요\. (\d+)초 뒤에 다시 할 수 있어요\. \(취소하면 나갈 수 있어요\)$/, function (m) { return 'Wrong 3 times in a row, resting a moment. You can try again in ' + m[1] + ' s. (Cancel to exit)'; }],
    [/^PIN이 맞지 않아요\. 다시 입력해 주세요\. \((\d+)번 더 틀리면 10초 쉬어요\)$/, function (m) { return 'Wrong PIN. Please try again. (' + m[1] + ' more miss rests for 10 seconds)'; }],
    /* 앱 업데이트 */
    [/^새 버전 v(.+)이 있어요\. \(지금 v(.+)\)( · .+)?$/, function (m) { return 'A new version v' + m[1] + ' is available. (now v' + m[2] + ')' + (m[3] || ''); }],
    [/^지금이 최신 버전이에요\. \(v(.+)\)$/, function (m) { return 'This is the latest version. (v' + m[1] + ')'; }],
    [/^지금이 최신 버전이에요$/, function () { return 'This is the latest version'; }],
    [/^새 버전 v(.+)을\(를\) 찾았어요\. 내려받을게요\.$/, function (m) { return 'Found a new version v' + m[1] + '. Downloading now.'; }],
    [/^새 버전을 내려받는 중이에요… (\d+)%$/, function (m) { return 'Downloading the new version… ' + m[1] + '%'; }],
    [/^업데이트를 마쳤어요( · v(.+))?\. 잠시 뒤 앱이 다시 켜져요\.$/, function (m) { return 'Update finished' + (m[2] ? ' · v' + m[2] : '') + '. The app will restart in a moment.'; }],
    [/^v(.+) 설치$/, function (m) { return 'Install v' + m[1]; }],
    [/^버전 번호 (\d+)$/, function (m) { return 'Version code ' + m[1]; }]
  ].concat(PATTERNS_EN);

  /* ══ 2026-12-21 · 부모앱(parent.html) 영어 잔여 문구 전수 보완 ══════════ */
  var PARENT_DICT = {
    'parent.join.ownerHint': ['이 계정은 태블릿과 <b>같은 계정</b>이에요. 코드 없이 역할만 골라 주세요.', 'This account is the <b>same account</b> as the tablet. Just pick your role — no code needed.'],
    'parent.wish.weekTitle': ['이번 주 소원', 'This week’s wish'],
    'parent.wish.weekHint': ['이번 주에 실제로 해줄 수 있는 소원 <b>2개</b>를 골라 주세요. 아이 태블릿에는 고른 2개와 함께 <b><span data-ico3d="ticket" aria-hidden="true"></span> 소원 쿠폰 1장 받기</b> 카드가 한 장 더 나와, 3장 중 하나를 직접 골라요.', 'Pick <b>2 wishes</b> you can really do this week. On the child’s tablet, along with the 2 you picked, a <b>Get 1 wish coupon</b> card appears too — so the child picks one of 3 cards.'],
    'parent.wish.weekBullets': ['· 일반 소원 카드를 고르면 별 지도 14칸을 완주했을 때 그 소원이 바로 이뤄져요.<br>· 소원 쿠폰 카드를 고르면 완주 때 소원 쿠폰 1장을 받아, 쿠폰함에서 원하는 소원을 직접 골라요.', '· If you pick a regular wish card, that wish comes true when the child completes the 14 star map spots.<br>· If you pick the wish coupon card, the child gets 1 wish coupon on completion and chooses a wish from the coupon box.'],
    'parent.wish.weekSave': ['이번 주 소원 후보 저장', 'Save this week’s wish options'],
    'parent.wish.guideCopy': ['한 주 동안 기다린 보상은 <b>부모님 부담은 작고 아이에게는 특별한 경험</b>이면 좋아요. 비싼 선물보다 평소보다 조금 더 누리는 시간, 함께하는 놀이처럼 오래 기억될 약속을 골라 보세요. 아래 추천을 누르면 이름과 필요한 소원 쿠폰 장수가 자동으로 입력돼요. 소원 쿠폰은 별 지도 14칸을 완주할 때 1장씩 생겨요.', 'A reward awaited all week is best when it is <b>light on parents and special for the child</b>. Choose a promise that will be remembered — a little extra time than usual, or play together, rather than an expensive gift. Tap a suggestion below to fill in the name and the wish coupons needed. A wish coupon is earned each time the child completes all 14 star map spots.'],
    'parent.wish.voiceHint': ['한 번 저장해 두면 <b>호출·칭찬·취침</b> 때 태블릿이 이 목소리로 말해요. 저장하지 않으면 다정한 목소리(TTS)로 읽어 줘요.', 'Once saved, the tablet speaks in this voice for <b>calls, praise and bedtime</b>. Without a recording it reads with a friendly voice (TTS).'],
    'parent.tabletlock.title': ['태블릿 보호자 잠금', 'Tablet parent lock'],
    'parent.tabletlock.hint': ['태블릿 보호자 탭에 들어갈 때 묻는 잠금이에요. 태블릿 보호자 화면에서 <b>산수 문제</b>(기본) 또는 <b>앱 자체 4자리 PIN</b>을 고를 수 있고, <b>지문으로 열기</b>는 따로 켤 수 있어요.', 'This is the lock asked when entering the Parents tab on the tablet. On the tablet’s Parents screen you can choose <b>Math quiz</b> (default) or the app’s own <b>4-digit PIN</b>, and turn on <b>Open with fingerprint</b> separately.'],
    'parent.tabletlock.reset': ['태블릿 PIN 초기화', 'Reset tablet PIN'],
    'parent.lock.label': ['앱 비밀번호', 'App password'],
    'parent.lock.pinLabel': ['백업 PIN (숫자 4자리)', 'Backup PIN (4 digits)'],
    'parent.lock.pinAgain': ['PIN 한 번 더', 'PIN again'],
    'parent.lock.bioBtn': ['Face ID / 지문 등록하고 켜기', 'Register Face ID / fingerprint and turn on'],
    'parent.lock.pinOnlyBtn': ['PIN만으로 켜기', 'Turn on with PIN only'],
    'parent.lock.nowBtn': ['지금 잠그기', 'Lock now'],
    'parent.lock.offBtn': ['잠금 끄기', 'Turn lock off'],
    'parent.mgmt.blockLabel': ['새 앱 설치 막기', 'Block new app installs'],
    'parent.mgmt.blockSub': ['마켓·APK 설치를 막아요', 'Blocks store and APK installs'],
    'parent.mgmt.battLabel': ['저전력 알림 기준', 'Low battery alert level'],
    'parent.mgmt.battSub': ['배터리가 이 아래로 내려가면 부모님 화면에 방전 주기당 한 번 알려요', 'When the battery drops below this, the parent screen is notified once per discharge cycle']
  };
  for (var _pk in PARENT_DICT) { DICT.ko[_pk] = PARENT_DICT[_pk][0]; DICT.en[_pk] = PARENT_DICT[_pk][1]; }

  var PARENT_TEXT_EN = {
    /* ── 부모앱 · 이번 주 소원 / 약속 ── */
    "이번 주 소원 후보": "This week’s wish options",
    "이번 주 소원 후보 저장": "Save this week’s wish options",
    "별별 탐험대 · 주간 소원 쿠폰 TIP": "Byeol Explorers · Weekly wish coupon tips",
    "새 약속 만들기": "Create a new promise",
    "약속 이름": "Promise name",
    "필요한 소원 쿠폰": "Wish coupons needed",
    "아이가 이만큼의 소원 쿠폰을 모으면 약속을 열 수 있어요": "Your child can open the promise once they collect this many wish coupons",
    "＋ 약속 추가": "＋ Add promise",
    "아이가 연 약속": "Promises opened by your child",
    "아직 연 약속이 없어요.": "No promises opened yet.",
    "아직 처리할 약속이 없어요.": "No promises to handle yet.",
    "약속 이름을 적어 주세요.": "Please enter a promise name.",
    "약속은 8개까지 정할 수 있어요.": "You can set up to 8 promises.",
    "추천 약속을 골랐어요. 가족 일정에 맞게 이름과 필요한 소원 쿠폰 장수를 바꿔도 돼요.": "Suggestion picked. Change the name and the wish coupons needed to fit your family.",
    "소원 후보는 2개까지 고를 수 있어요. 하나를 빼고 다른 소원을 골라 주세요.": "You can pick up to 2 wish options. Remove one and pick another.",
    "이번 주 소원 후보를 2개 골라 주세요.": "Please pick 2 wish options for this week.",
    "그림책 3권 더": "3 more picture books",
    "이불 텐트 놀이": "Blanket tent play",
    "영상 30분 더": "30 more minutes of video",
    "간식 1개 고르기": "Pick one snack",
    "저녁 메뉴 정하기": "Pick the dinner menu",
    "경찰차·소방차 구경": "See police cars and fire trucks",
    "놀이터 30분 더": "30 more minutes at the playground",
    "작은 선물 고르기": "Pick a small gift",
    "시간·특권 · 소원 쿠폰 1장": "Time · privilege · 1 wish coupon",
    "소소한 간식 · 소원 쿠폰 1장": "A small snack · 1 wish coupon",
    "소소한 선택 · 소원 쿠폰 1장": "A small choice · 1 wish coupon",
    "주말 특별 외출 · 소원 쿠폰 2장": "Weekend outing · 2 wish coupons",
    "주말 특별 외출 · 소원 쿠폰 1장": "Weekend outing · 1 wish coupon",
    "작은 장난감 · 소원 쿠폰 2장": "A small toy · 2 wish coupons",
    "간식 직접 고르기": "Pick your own snack",
    "편의점에서 하나 고르기": "Choose one at the convenience store",
    "거실에서 함께 놀기": "Play together in the living room",
    "그림책 더 읽기": "Read more picture books",
    "자기 전 책 3권": "3 books before bed",
    "놀이터 더 놀기": "More playground time",
    "주말에 30분 더": "30 more minutes on weekends",
    "가족 보드게임": "Family board game",
    "함께 게임 한 판": "Play one game together",
    "저녁 메뉴 고르기": "Pick the dinner menu",
    "주말 메뉴 직접 선택": "Pick the weekend menu yourself",
    "완료 기록 비우기": "Clear completed records",
    "완료 처리": "Mark done",
    "반려": "Send back",
    "반려 · 다시 하기": "Send back · try again",
    "사용 완료": "Used",
    "확인 요청": "Check request",
    "완료": "Done",
    "다시 하기": "Try again",
    "아직 없음": "None yet",
    "쿠폰": "Coupon",
    "소원": "Wish",
    "약속": "Promise",
    /* ── 부모앱 · 목소리 ── */
    "엄마 목소리": "Mom’s voice",
    "아빠 목소리": "Dad’s voice",
    "엄마 · 아빠 목소리": "Mom · Dad voice",
    "녹음": "Record",
    "듣기": "Play",
    "저장": "Save",
    "삭제": "Delete",
    "녹음 전": "Not recorded",
    "저장됨": "Saved",
    "아직 저장하지 않았어요": "Not saved yet",
    "녹음 완료! 들어 보고 저장해 주세요.": "Recording complete! Listen and save.",
    "녹음 중…": "Recording…",
    "녹음하고 있어요…": "Recording…",
    "녹음을 지웠어요": "Recording deleted",
    "먼저 녹음해 주세요": "Please record first",
    "전송에 실패했어요. 다시 보내 주세요.": "Couldn’t send. Please try again.",
    "먼저 로그인해 주세요": "Please log in first",
    "먼저 부모님 계정으로 로그인해 주세요.": "Please log in with the parent account first.",
    "먼저 로그인해 주세요.": "Please log in first.",
    /* ── 부모앱 · 상태 / 배지 ── */
    "저장하지 못한 변경이 있어요": "Changes not saved yet",
    "다시 저장": "Save again",
    "변경 버리기": "Discard changes",
    "충전이 필요해요": "Charging needed",
    "확인했어요": "Got it",
    "화면 끄기까지 5초": "Screen off in 5 s",
    "5초가 지나면 태블릿 화면을 꺼요 · 지금 누르면 취소돼요": "The tablet screen turns off in 5 s · tap now to cancel",
    "같은 시각이면 시간 제한이 적용되지 않아요": "If start and end are the same, the time limit is not applied",
    "상태 확인 불가": "Status unavailable",
    "확인 중…": "Checking…",
    "확인 전": "Not checked",
    "연결 전": "Not linked",
    "미연결": "Not linked",
    "아직 연결 안 했어요": "Not linked yet",
    "설치 허용": "Install allowed",
    "설치 차단": "Install blocked",
    "숨기기": "Hide",
    "보이기": "Show",
    "앱 비밀번호": "App password",
    "앱 고르기": "Choose an app",
    "목록 기다리는 중": "Waiting for the list",
    "이메일 로그인": "Email sign-in",
    "로그인 전": "Signed out",
    "카카오 로그인": "Kakao sign-in",
    "구글 로그인": "Google sign-in",
    "로그인": "Log in",
    "로그아웃": "Log out",
    "로그아웃했어요": "Signed out",
    "새로고침": "Refresh",
    "새로고침 중…": "Refreshing…",
    "새로고침하고 있어요…": "Refreshing…",
    "새로고침했어요": "Refreshed",
    "새로고침하지 못했어요. 인터넷을 확인해 주세요.": "Couldn’t refresh. Please check the internet.",
    "이미 새로고침하고 있어요": "Already refreshing",
    "배터리 알 수 없음": "Battery unknown",
    "배터리 –": "Battery –",
    "태블릿이 꺼져 있어요": "The tablet is off",
    "버전 확인 전": "Not checked yet",
    "아직 업데이트를 확인하지 않았어요.": "Update hasn’t been checked yet.",
    "업데이트 확인": "Check for updates",
    "새 버전이 있어요: v": "New version available: v",
    "지금이 최신이에요": "This is the latest version",
    "업데이트를 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.": "Couldn’t check for updates. Please try again in a moment.",
    "업데이트를 확인하지 못했어요": "Couldn’t check for updates",
    "태블릿이 업데이트를 확인하는 중이에요…": "The tablet is checking for updates…",
    "태블릿에 확인을 보냈어요 · 잠시 기다려 주세요…": "Sent a check to the tablet · please wait a moment…",
    "태블릿에 자동 업데이트를 보냈어요 · 잠시 기다려 주세요…": "Sent auto update to the tablet · please wait a moment…",
    "태블릿에 자동 업데이트를 보냈어요 · 내려받는 동안 잠시 기다려 주세요…": "Sent auto update to the tablet · please wait while it downloads…",
    "태블릿이 아직 답하지 않았어요 · 태블릿이 켜져 있고 인터넷이 되는지 확인해 주세요.": "The tablet hasn’t answered yet · check that it is on and connected to the internet.",
    "태블릿 상태를 아직 받지 못했어요. 태블릿을 켜 두면 잠시 뒤 채워져요.": "Haven’t received tablet status yet. Keep the tablet on and it will fill in soon.",
    "태블릿에서 앱 목록을 아직 받지 못했어요. 태블릿을 켜 두면 잠시 뒤 채워져요.": "Haven’t received the app list from the tablet yet. Keep it on and it will fill in soon.",
    "태블릿이 앱 목록을 아직 보내지 않았어요. 태블릿을 켜 두면 잠시 뒤 채워져요.": "The tablet hasn’t sent the app list yet. Keep it on and it will fill in soon.",
    "오늘 사용 기록 없음": "No usage record today",
    "오늘 사용 – · 태블릿 마지막 확인 –": "Today’s usage – · Tablet last seen –",
    "적용 대기 중 · 태블릿 마지막 접속 아직 없음": "Waiting to apply · tablet hasn’t connected yet",
    "전송됨 · 태블릿이 받아 가는 중": "Sent · the tablet is receiving it",
    "태블릿 적용됨": "Applied on tablet",
    "지금 방식: 산수 문제(기본)": "Current method: Math quiz (default)",
    "지금 방식: 산수 문제(기본) · 지문으로 열기 꺼짐": "Current method: Math quiz (default) · fingerprint unlock off",
    "지금 방식: 산수 문제(기본) · 지문으로 열기 켜짐": "Current method: Math quiz (default) · fingerprint unlock on",
    "지금 방식: 앱 자체 4자리 PIN(기본) · 지문으로 열기 꺼짐": "Current method: app’s own 4-digit PIN · fingerprint unlock off",
    "지금 방식: 앱 자체 4자리 PIN · 지문으로 열기 꺼짐": "Current method: app’s own 4-digit PIN · fingerprint unlock off",
    "지금 방식: 앱 자체 4자리 PIN · 지문으로 열기 켜짐": "Current method: app’s own 4-digit PIN · fingerprint unlock on",
    "지금 방식: 앱 자체 4자리 PIN · 지문으로 열기 꺼짐 — PIN을 잊었거나 바꾸고 싶으면 아래 초기화를 눌러 주세요.": "Current method: app’s own 4-digit PIN · fingerprint unlock off — if you forgot or want to change the PIN, press Reset below.",
    "지금 방식: 앱 자체 4자리 PIN · 지문으로 열기 켜짐 — PIN을 잊었거나 바꾸고 싶으면 아래 초기화를 눌러 주세요.": "Current method: app’s own 4-digit PIN · fingerprint unlock on — if you forgot or want to change the PIN, press Reset below.",
    "앱 자체 4자리 PIN": "app’s own 4-digit PIN",
    "4자리 PIN": "4-digit PIN",
    "산수 문제": "Math quiz",
    "산수 문제(기본)": "Math quiz (default)",
    "지문으로 열기": "Open with fingerprint",
    "지문으로 열기 꺼짐": "fingerprint unlock off",
    "지문으로 열기 켜짐": "fingerprint unlock on",
    "켜짐": "On",
    "꺼짐": "Off",
    "켜기": "Turn on",
    "끄기": "Turn off",
    "알림 켜기": "Turn on alerts",
    "알림 끄기": "Turn off alerts",
    "켜짐 · 이 폰으로 잠금화면 알림이 와요.": "On · lock-screen alerts come to this phone.",
    "꺼짐 · 알림을 켜면 잠금화면에 와요.": "Off · turn on alerts to get them on the lock screen.",
    "이 브라우저는 잠금화면 알림을 지원하지 않아요.": "This browser doesn’t support lock-screen alerts.",
    "알림이 차단되어 있어요 · 아이폰 설정 > 알림에서 별별 탐험대를 허용해 주세요.": "Notifications are blocked · Allow Byeol Explorers in iPhone Settings > Notifications.",
    "테스트 알림": "Test notification",
    "태블릿 화면 잠금": "Tablet screen lock",
    "화면 끄기": "Screen off",
    "시간 제한 적용 안 됨": "Time limit not applied",
    "저녁 메뉴": "Dinner menu",
    "소리 크기": "Volume",
    "앱 숨기기": "Hide apps",
    "설치된 앱 관리": "Installed apps",
    "앱 찾기": "Find app",
    "찾는 앱이 없어요.": "No matching app.",
    "요일별 시간표 · 앱별 제한": "Weekly schedule · per-app limits",
    "이 앱은 런처 칸에 연결되어 있어요": "This app is linked to a launcher slot",
    "숨기기 계속": "Hide anyway",
    "자녀 보호 고급 설정": "Advanced parental controls",
    "준비 중": "Coming soon",
    "새 앱 설치 막기": "Block new app installs",
    "마켓·APK 설치를 막아요": "Blocks store and APK installs",
    "저전력 알림 기준": "Low battery alert level",
    "배터리가 이 아래로 내려가면 부모님 화면에 방전 주기당 한 번 알려요": "When the battery drops below this, the parent screen is notified once per discharge cycle",
    "앱 이름이나 패키지 이름": "App name or package name",
    "예) 아이스크림 먹기": "e.g. Ice cream",
    "새 비밀번호": "New password",
    "새 비밀번호 확인": "Confirm new password",
    "새 비밀번호 8자 이상": "New password (8+ characters)",
    "새 비밀번호 다시 입력": "Enter the new password again",
    "변경 저장": "Save change",
    "새 비밀번호는 8자 이상 입력해 주세요.": "Enter a new password of at least 8 characters.",
    "새 비밀번호가 서로 달라요.": "The new passwords don’t match.",
    "비밀번호를 변경했어요": "Password changed",
    "비밀번호를 변경했어요.": "Password changed.",
    "변경 중…": "Saving…",
    "변경하지 못했어요. 다시 로그인한 뒤 시도해 주세요.": "Couldn’t change. Please sign in again and try.",
    "역할을 바꾸려면 앱·계정 탭에서 바꿔요.": "Change your role in the Apps · Account tab.",
    "내 역할을": "Change my role to",
    "로 보내요": "",
    "역할을 바꾸는 중…": "Changing role…",
    "역할을 바꾸지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn’t change the role. Please try again in a moment.",
    "연결 끊기": "Disconnect",
    "한 번 더 누르면 끊겨요": "Tap again to disconnect",
    "가족 연결을 끊었어요": "Family link disconnected",
    "가족에 연결되지 않았어요 (태블릿의 가족 연결 코드를 넣어 주세요)": "Not linked to a family (enter the tablet’s family link code)",
    "로그인하지 않았어요": "Not signed in",
    "로그인하지 않았어요 (기록을 보려면 로그인해 주세요)": "Not signed in (log in to see records)",
    "아직 연결하지 않았어요": "Not linked yet",
    "로그인 결과를 읽지 못했어요": "Couldn’t read the sign-in result",
    "비밀번호 보기": "Show password",
    "비밀번호 숨기기": "Hide password",
    "어둡게 보기": "Dark mode",
    "밝게 보기": "Light mode",
    "프리미엄": "Premium",
    "무료 이용 중": "On the free plan",
    "무기한": "Unlimited",
    "있는 기능": "included",
    "테스트용 프리미엄을 7일간 활성화했어요.": "Activated test premium for 7 days.",
    "테스트용 프리미엄을 해제했어요.": "Test premium deactivated.",
    /* 접근성 레이블 */
    "부모님 메뉴": "Parent menu",
    "태블릿 상태": "Tablet status",
    "화면 끄기 확인": "Confirm screen off",
    "취침·휴식 시간 제한": "Bedtime · rest time limit",
    "태블릿 최대 볼륨": "Tablet max volume",
    "유튜브 시간이 끝났을 때 동작": "What to do when YouTube time ends",
    "눈 보호": "Eye protection",
    "눈 보호 거리 기준": "Eye protection distance",
    "주간 소원 후보": "Weekly wish options",
    "주간 소원 쿠폰 추천": "Weekly wish coupon suggestions",
    "언어": "Language",
    "태블릿 배경색": "Tablet background",
    "부모님 앱 배경색": "Parent app background",
    "새 앱 설치 막기": "Block new app installs",
    "저전력 알림 기준 낮추기": "Lower low-battery threshold",
    "저전력 알림 기준 높이기": "Raise low-battery threshold",
    "부모님 앱 비밀번호": "Parent app password",
    "요일별 사용 시간": "Usage by day",
    "기간": "Range",
    "법적 고지 및 안내": "Legal notices and info",
    "법적 고지 문서": "Legal documents",
    "PIN 자리": "PIN digits",
    "기록 반려": "Reject record",
    "기록 삭제": "Delete record",
    "한글에 연결할 앱": "App for Hangul",
    "수학에 연결할 앱": "App for Math",
    "언어에 연결할 앱": "App for Words",
    "도서관에 연결할 앱": "App for Library",
    "유튜브 키즈 (보상)에 연결할 앱": "App for YouTube Kids (reward)",
    "엄마 / 아빠": "Mom / Dad",
    "앱 이름이나 패키지 이름": "App name or package name",
    "개인정보 처리방침": "Privacy Policy",
    "이용약관": "Terms of Service",
    "오픈소스 고지": "Open Source Notices",
    "방금": "just now",
    "기록 없음": "no record",
    "하루 넘게 전": "over a day ago",
    "온라인": "Online",
    "오프라인": "Offline",
    "14일": "14 days",
    "30일": "30 days",
    "기준 안": "within range",
    "목표 달성": "Goal met",
    "기록 전": "No record",
    "기록": "Records",
    "앱별 기록 없음": "No per-app records",
    "이번 주 기록이 아직 없어요. 태블릿을 켜 두면 채워져요.": "No records this week yet. Keep the tablet on and it will fill in.",
    "월별 기록이 아직 없어요.": "No monthly records yet.",
    "이번 주에는 30cm 안쪽으로 가까워진 알림이 없었어요.": "No too-close alerts (under 30 cm) this week.",
    "태블릿에서 눈 보호를 켜면 알림 횟수가 여기에 쌓여요.": "When eye protection is on, alerts are counted here.",
    "태블릿이 새 버전으로 기록을 보내면 여기에 쌓여요.": "When the tablet sends records with the new version, they will appear here.",
    "20초 넘게 쓴 앱만 세요. 태블릿이 10분마다 새로 보내요.": "Only apps used over 20 seconds are counted. The tablet sends fresh data every 10 minutes.",
    "최근 30일 · 어떤 앱을 몇 분 썼는지": "Last 30 days · minutes per app",
    "최근 14일 · 어떤 앱을 몇 분 썼는지": "Last 14 days · minutes per app",
    "태블릿이 꺼져 있거나 사용량을 보내지 못했어요. 위 숫자는 마지막으로 받은 표본이에요.": "The tablet is off or couldn’t send usage. The numbers above are the last sample received.",
    "오래된 기록 · 마지막 표본": "Stale record · last sample",
    "태블릿이 꺼져 있거나 인터넷이 없어요. 마지막으로 본 상태를 보여 드려요.": "The tablet is off or has no internet. Showing the last status seen.",
    "하트비트가 끊겨 지금 상태는 알 수 없어요. 위에는 마지막으로 받은 상태를 적었어요.": "The heartbeat stopped, so the current status is unknown. Above is the last status received.",
    "지금은 소리 크기를 제한하지 않아요.": "Volume is not limited right now.",
    "오늘은 연장하지 않았어요.": "No extra time added today.",
    "아직 태블릿에서 확인한 기록이 없어요. 태블릿을 켜 두면 곧 나타나요.": "No record from the tablet yet. Keep it on and it will appear soon.",
    "지금 태블릿이 오프라인이라, 바꾼 값은 바로 받아 가지 못하고 태블릿이 다시 연결될 때 적용돼요.": "The tablet is offline now, so the change will apply when it reconnects.",
    "태블릿이 오프라인이에요. 지금 누른 제어는 바로 닿지 않고, 태블릿이 다시 연결될 때 전달돼요.": "The tablet is offline. Controls pressed now won’t arrive immediately and will be delivered when it reconnects.",
    "아직 고른 후보가 없어요. 소원 후보를 2개 골라 주세요. 지금 고르지 않아도 괜찮아요 — 태블릿에는 언제나 ‘소원 쿠폰 1장 받기’ 카드가 함께 나와요.": "No options picked yet. Pick 2 wish options — it’s okay not to pick now. The tablet always shows a ‘Get 1 wish coupon’ card too.",
    "아직 정한 약속이 없어요. 아래 새 약속 만들기에서 첫 약속을 만들어 주세요.": "No promises set yet. Create your first promise below in Create a new promise.",
    "아이가 아직 소원을 선택하지 않았어요.": "Your child hasn’t picked a wish yet.",
    "아직 저장하지 않았어요. 아래 저장 버튼을 누르면 이번 주 후보 2개 + 소원 쿠폰 카드 1장이 태블릿에 전달돼요.": "Not saved yet. Press Save below and this week’s 2 options + 1 wish coupon card will be sent to the tablet.",
    "태블릿 보호자 잠금": "Tablet parent lock",
    "태블릿 PIN 초기화": "Reset tablet PIN",
    "초기화를 보냈어요 · 태블릿이 동기화되면 산수 문제(기본)로 열려요.": "Reset sent · it will open with a math quiz (default) once the tablet syncs.",
    "초기화를 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.": "Couldn’t send the reset. Please try again in a moment.",
    "태블릿 PIN 초기화를 보냈어요": "Tablet PIN reset sent",
    "이 브라우저에서는 생체인증을 쓸 수 없어 4자리 PIN으로 잠가요.": "This browser can’t use biometrics, so it locks with a 4-digit PIN.",
    "이 기기는 Face ID / 지문을 쓸 수 있어요. 먼저 백업용 4자리 PIN을 정해 주세요.": "This device can use Face ID / fingerprint. First set a backup 4-digit PIN.",
    "4자리 PIN으로 잠겨 있어요": "Locked with a 4-digit PIN",
    "Face ID / 지문 + 4자리 PIN으로 잠겨 있어요": "Locked with Face ID / fingerprint + 4-digit PIN",
    "Face ID / 지문 + 4자리 PIN으로 잠갔어요. [지금 잠그기]를 누르면 바로 잠겨요.": "Locked with Face ID / fingerprint + 4-digit PIN. Press [Lock now] to lock right away.",
    "4자리 PIN으로 잠갔어요. [지금 잠그기]를 누르면 바로 잠겨요.": "Locked with a 4-digit PIN. Press [Lock now] to lock right away.",
    "꺼져 있어요 · 켜면 이 기기에서만 잠겨요": "Off · when on, it locks on this device only",
    "잠그는 중…": "Locking…",
    "잠금을 켜지 못했어요. 다시 시도해 주세요.": "Couldn’t turn on the lock. Please try again.",
    "화면 잠금을 껐어요.": "Screen lock turned off.",
    "잠금 끄기": "Turn lock off",
    "지금 잠그기": "Lock now",
    "PIN은 숫자 4자리로 정해 주세요.": "Please set a 4-digit number PIN.",
    "PIN이 서로 달라요. 다시 입력해 주세요.": "PINs don’t match. Please enter again.",
    "PIN이 맞지 않아요. 다시 입력해 주세요.": "Wrong PIN. Please try again.",
    "PIN을 확인하지 못했어요. 다시 시도해 주세요.": "Couldn’t verify the PIN. Please try again.",
    "4자리 PIN을 입력해 주세요.": "Please enter the 4-digit PIN.",
    "4자리 PIN으로 열어 주세요.": "Please open with the 4-digit PIN.",
    "Face ID 또는 지문으로 열어 주세요. 안 되면 4자리 PIN으로 열 수 있어요.": "Open with Face ID or fingerprint. If that fails, you can use the 4-digit PIN.",
    "이 브라우저에서는 생체인증을 쓸 수 없어요. [PIN만으로 켜기]를 눌러 주세요.": "This browser can’t use biometrics. Press [Turn on with PIN only].",
    "생체인증을 마치지 못했어요. 다시 시도하거나 [PIN만으로 켜기]를 눌러 주세요.": "Biometric check didn’t finish. Try again or press [Turn on with PIN only].",
    "생체인증을 시작하지 못했어요. [PIN만으로 켜기]를 눌러 주세요.": "Couldn’t start biometrics. Press [Turn on with PIN only].",
    "Face ID / 지문을 등록하는 중…": "Registering Face ID / fingerprint…",
    "Face ID / 지문을 확인하는 중…": "Checking Face ID / fingerprint…",
    "사용 정보 접근 꺼짐": "Usage access off",
    "기기 소유자 — 설치 차단·앱 숨김이 실제로 적용돼요.": "Device owner — install blocking and app hiding are actually applied.",
    "이 태블릿은 기기 소유자로 설정되어 있지 않아 설치 차단·앱 숨김이 실제로는 적용되지 않아요(런처 목록에서만 감춰요).": "This tablet is not set as device owner, so install blocking and app hiding don’t actually apply (it only hides in the launcher list).",
    "사용 정보 접근 허용됨 — 사용 시간이 쌓여요.": "Usage access allowed — usage time is tracked.",
    "사용 정보 접근이 꺼져 있어 사용 시간이 비어 있을 수 있어요.": "Usage access is off, so usage time may be empty.",
    "화면 끄기를 취소했어요": "Screen off cancelled",
    "지금 바로 제어": "Quick controls",
    "아이 부르기": "Call your child",
    "화면 끄기": "Screen off",
    "부모님 앱": "Parent app",
    "칭찬 도장": "Praise stamp",
    "호출·칭찬": "Calls · praise",
    "시간·취침": "Time · bedtime",
    "쿠폰·목소리": "Coupons · voice",
    "앱·계정": "Apps · account",
    "리포트": "Report",
    "생활 미션": "Daily mission",
    "앱": "app",
    "모은 별 초기화": "Reset collected stars",
    "모은 별을 초기화했어요": "Reset collected stars",
    "한 번 더 누르면 별이 0이 돼요": "Tap again to set stars to 0",
    "확인": "OK",
    "취소": "Cancel",
    "닫기": "Close",
    "저장하고 닫기": "Save and close",
    "세부 설정": "Detailed settings",
    "아이 이름": "Child’s name",
    "생년월일": "Birthday",
    "태어난 연도": "Birth year",
    "태어난 월": "Birth month",
    "태어난 일": "Birth day",
    "년": "Year",
    "월": "Month",
    "일": "Day",
    "호출을 보냈어요. 태블릿이 온라인이면 10초 안에 울려요.": "Call sent. If the tablet is online, it rings within 10 seconds.",
    "호출을 저장했어요. 태블릿이 다시 연결되면 전달돼요.": "Call saved. It will be delivered when the tablet reconnects.",
    "음성 메시지를 보냈어요. 태블릿이 10초 안에 들려줘요.": "Voice message sent. The tablet plays it within 10 seconds.",
    "음성 메시지를 저장했어요. 태블릿이 다시 연결되면 들려줘요.": "Voice message saved. The tablet plays it when it reconnects.",
    "칭찬 도장을 보냈어요": "Praise stamp sent",
    "칭찬 도장을 저장했어요. 태블릿이 다시 연결되면 전달돼요.": "Praise stamp saved. It will be delivered when the tablet reconnects.",
    "약속 쿠폰을 만들었어요": "Promise coupon created",
    "약속을 사용 완료로 정리했어요": "Marked the promise as used",
    "약속을 지웠어요": "Deleted the promise",
    "이번 주 소원을 사용 완료로 정리했어요": "Marked this week’s wish as used",
    "소원 쿠폰을 사용 완료로 정리했어요": "Marked the wish coupon as used",
    "이번 주 소원 후보를 저장했어요. 태블릿에 전달됩니다.": "Saved this week’s wish options. They will be sent to the tablet.",
    "저장하지 못했던 변경을 다시 저장했어요": "Saved the pending changes again",
    "저장하지 않은 변경을 버렸어요": "Discarded unsaved changes",
    "생활 미션을 확인했어요": "Checked the daily mission",
    "생활 미션을 반려했어요 · 별 없이 다시 도전": "Sent the daily mission back · try again without a star",
    "새 앱 설치 막기를 풀었어요": "New app install blocking is off",
    "이제 태블릿에 새 앱이 설치되지 않아요": "New apps can no longer be installed on the tablet",
    "새 버전으로 업데이트할 수 있어요. 태블릿 앱을 다시 열어 주세요.": "You can update to the new version. Please reopen the tablet app."
  };
  for (var _pt in PARENT_TEXT_EN) TEXT_EN[_pt] = PARENT_TEXT_EN[_pt];

  var PARENT_PATTERNS = [
    [/^(\d+) \/ (\d+)개 선택$/, function (m) { return m[1] + ' / ' + m[2] + ' selected'; }],
    [/^(\d+)개 \+ 쿠폰 1장$/, function (m) { return m[1] + ' + 1 coupon'; }],
    [/^(\d+)분 · 무제한$/, function (m) { return m[1] + ' min · unlimited'; }],
    [/^(\d+)분 · 하루 (\d+)회$/, function (m) { return m[1] + ' min · ' + m[2] + '× a day'; }],
    [/^별 (\d+)\/(\d+) · 하루 (\d+)개$/, function (m) { return 'Stars ' + m[1] + '/' + m[2] + ' · ' + m[3] + ' a day'; }],
    [/^별 (\d+)\/(\d+)$/, function (m) { return 'Stars ' + m[1] + '/' + m[2]; }],
    [/^(.+) \/ (\d+)개$/, function (m) { return m[1] + ' / ' + m[2]; }],
    [/^부모앱 새로고침 (\d{1,2}:\d{2}) · 태블릿과 같은 계정으로 보고 있어요$/, function (m) { return 'Parent app refreshed ' + m[1] + ' · viewing with the same account as the tablet'; }],
    [/^(.+) · (.+) 연결됨 · 가족 기록을 함께 써요$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' · ' + (TEXT_EN[m[2]] || m[2]) + ' connected · sharing family records'; }],
    [/^(.+) 연결됨 · 가족 기록을 함께 써요$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' connected · sharing family records'; }],
    [/^(.+) · 숨김$/, function (m) { return m[1] + ' · hidden'; }],
    [/^(.+) · 지금은 설치되어 있지 않음$/, function (m) { return m[1] + ' · not installed now'; }],
    [/^배터리 (\d+)%( · 충전 중| · 충전 필요)?$/, function (m) {
      return 'Battery ' + m[1] + '%' + (m[2] === ' · 충전 중' ? ' · charging' : (m[2] ? ' · needs charging' : ''));
    }],
    [/^태블릿 배터리 (\d+)% · 충전 중 아님 · 마지막 보고 (\d{1,2}:\d{2}) · 알림 기준 (\d+)% 이하예요\. 충전해 주세요\.$/, function (m) {
      return 'Tablet battery ' + m[1] + '% · not charging · last report ' + m[2] + ' · at or below the ' + m[3] + '% alert level. Please charge.';
    }],
    [/^오프라인이거나 오래된 값이라 지금 잔량과 충전 중 여부는 알 수 없어요\.(?: 마지막 보고 (\d{1,2}:\d{2})(?: · 그때 (\d+)%)?\.)?$/, function (m) {
      return 'Offline or outdated, so the current battery level and charging state are unknown.' + (m[1] ? ' Last report ' + m[1] + (m[2] ? ' · ' + m[2] + '% then' : '') + '.' : '');
    }],
    [/^태블릿 앱 v(.+)$/, function (m) { return 'Tablet app v' + m[1]; }],
    [/^새 버전이 있어요: v(.+)$/, function (m) { return 'New version available: v' + m[1]; }],
    [/^화면 끄기까지 (\d+)초$/, function (m) { return 'Screen off in ' + m[1] + ' s'; }],
    [/^(\d+)초 뒤 꺼져요…$/, function (m) { return 'Off in ' + m[1] + ' s…'; }],
    [/^처리 대기 (\d+)건( · 완료 (\d+)건)?$/, function (m) { return m[1] + ' waiting' + (m[2] ? ' · ' + m[2] + ' done' : ''); }],
    [/^완료 (\d+)건$/, function (m) { return m[1] + ' done'; }],
    [/^완료된 약속·쿠폰 (\d+)건$/, function (m) { return 'Completed promises · coupons ' + m[1]; }],
    [/^· 쿠폰 (\d+)장$/, function (m) { return ' · ' + m[1] + ' coupon' + (m[1] === '1' ? '' : 's'); }],
    [/^쿠폰 (\d+)장$/, function (m) { return m[1] + ' coupon' + (m[1] === '1' ? '' : 's'); }],
    [/^소원 쿠폰 (\d+)장$/, function (m) { return 'Wish coupons ' + m[1]; }],
    [/^(\d+)장$/, function (m) { return m[1]; }],
    [/^(\d+)개$/, function (m) { return m[1]; }],
    [/^(\d+)개월$/, function (m) { return m[1] + ' mo'; }],
    [/^(\d+)시간 전$/, function (m) { return m[1] + ' h ago'; }],
    [/^(\d+)분 전$/, function (m) { return m[1] + ' min ago'; }],
    [/^지금 방식: (.+) · 지문으로 열기 (.+?)( — .+)?$/, function (m) {
      var meth = (m[1] === '앱 자체 4자리 PIN' ? 'app’s own 4-digit PIN' : (m[1] === '산수 문제(기본)' ? 'Math quiz (default)' : (TEXT_EN[m[1]] || m[1])));
      var bio = (m[2] === '켜짐' ? 'on' : 'off');
      return 'Current method: ' + meth + ' · fingerprint unlock ' + bio + (m[3] ? ' — if you forgot or want to change the PIN, press Reset below.' : '');
    }],
    [/^(.+?) 목소리를 저장했어요$/, function (m) { return 'Saved ' + (m[1] === '엄마' ? 'Mom’s' : (m[1] === '아빠' ? 'Dad’s' : m[1] + '’s')) + ' voice'; }],
    [/^(.+?) 목소리를 지웠어요$/, function (m) { return 'Deleted ' + (m[1] === '엄마' ? 'Mom’s' : (m[1] === '아빠' ? 'Dad’s' : m[1] + '’s')) + ' voice'; }],
    [/^오늘 (.+)분 더 연장했어요\.$/, function (m) { return 'Added ' + m[1] + ' more minutes today.'; }],
    [/^오늘 화면 사용 (.+)$/, function (m) { return 'Screen time today ' + m[1]; }],
    [/^태블릿 마지막 확인 (\d{1,2}:\d{2}) · (.+)$/, function (m) { return 'Tablet last seen ' + m[1] + ' · ' + (englishText(m[2]) || m[2]); }],
    [/^태블릿 마지막 확인 (.+)$/, function (m) { return 'Tablet last seen ' + (englishText(m[1]) || m[1]); }],
    [/^(.+) 시청 중 · (.+) \((\d+)분 남음\)$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' watching · ' + (englishText(m[2]) || m[2]) + ' (' + m[3] + ' min left)'; }],
    [/^(.+) 시청 중$/, function (m) { return (TEXT_EN[m[1]] || m[1]) + ' watching'; }],
    [/^(.+)분째$/, function (m) { return m[1] + ' min in'; }],
    [/^방금 시작$/, function () { return 'just started'; }],
    [/^앱 이용 중 · (.+)$/, function (m) { return 'Using app · ' + m[1]; }],
    [/^마지막 확인: 앱 이용 중 · (.+)$/, function (m) { return 'Last seen: using app · ' + m[1]; }],
    [/^온라인 · (.+)$/, function (m) { return 'Online · ' + (TEXT_EN[m[1]] || m[1]); }],
    [/^오프라인 \((.+)\)$/, function (m) { return 'Offline (' + (englishText(m[1]) || m[1]) + ')'; }],
    [/^태블릿에서 (.+) 화면을 보고 있어요$/, function (m) { return 'Tablet is on the ' + (TEXT_EN[m[1]] || m[1]) + ' screen'; }],
    [/^현재 상태 확인 불가 · 마지막으로 (.+) 시청 중$/, function (m) { return 'Current status unknown · last seen watching ' + (TEXT_EN[m[1]] || m[1]); }],
    [/^현재 상태 확인 불가 · 마지막으로 (.+) 앱 이용 중$/, function (m) { return 'Current status unknown · last seen using ' + (TEXT_EN[m[1]] || m[1]) + ' app'; }],
    [/^지금 (.+) 앱을 쓰고 있어요$/, function (m) { return 'Using the ' + (TEXT_EN[m[1]] || m[1]) + ' app now'; }],
    [/^앱 v(.+)$/, function (m) { return 'App v' + m[1]; }],
    [/^적용 대기 중 · 태블릿 마지막 접속 (.+)$/, function (m) { return 'Waiting to apply · tablet last connected ' + (englishText(m[1]) || m[1]); }],
    [/^태블릿 적용됨 · (\d{1,2}:\d{2})$/, function (m) { return 'Applied on tablet · ' + m[1]; }],
    [/^태블릿이 오프라인이에요( \(태블릿 마지막 확인 (.+)\))?\. 지금 누른 제어는 바로 닿지 않고, 태블릿이 다시 연결될 때 전달돼요\.$/, function (m) {
      return 'The tablet is offline' + (m[2] ? ' (tablet last seen ' + (englishText(m[2]) || m[2]) + ')' : '') + '. Controls pressed now won’t arrive immediately and will be delivered when it reconnects.';
    }],
    [/^다른 보호자가 먼저 바꾼 항목은 덮어쓰지 않았어요: (.+)$/, function (m) { return 'Didn’t overwrite items another guardian changed first: ' + m[1]; }],
    [/^저장하지 못한 변경: (.+)$/, function (m) { return 'Unsaved changes: ' + m[1]; }],
    [/^후보를 모두 해제했어요\. 아직 저장하지 않아서 이전에 저장한 (\d+)개 후보가 그대로 태블릿에 전달돼요\. 새 후보를 골라 저장해 주세요\.$/, function (m) {
      return 'All options removed. Since it isn’t saved, the previous ' + m[1] + ' options stay on the tablet. Pick new options and save.';
    }],
    [/^소원 후보를 2개 골라 주세요\. \(지금 (\d+)개\)$/, function (m) { return 'Please pick 2 wish options. (' + m[1] + ' now)'; }],
    [/^이번 주 후보 (\d+)개 \+ 소원 쿠폰 카드 1장이 태블릿에 전달돼요\.$/, function (m) { return 'This week’s ' + m[1] + ' options + 1 wish coupon card are sent to the tablet.'; }],
    [/^아직 저장하지 않았어요\. 아래 저장 버튼을 누르면 이번 주 후보 (\d+)개 \+ 소원 쿠폰 카드 1장이 태블릿에 전달돼요\.$/, function (m) { return 'Not saved yet. Press Save below and this week’s ' + m[1] + ' options + 1 wish coupon card will be sent to the tablet.'; }],
    [/^(.+?) 아직 소원을 선택하지 않았어요\.$/, function (m) { return childEnName(m[1]) + ' hasn’t picked a wish yet.'; }],
    [/^(.+?) 소원 쿠폰 1장을 받았어요\. 소원 쿠폰함에서 원하는 소원을 고르면 아래 ‘아이가 연 약속’에 떠요\.$/, function (m) { return childEnName(m[1]) + ' got 1 wish coupon. When they pick a wish in the Wish coupons tab, it appears under “Promises opened by your child” below.'; }],
    [/^(.+?) "소원 쿠폰 1장 받기" 카드를 골랐어요\. 별 지도를 완주하면 소원 쿠폰 1장이 생겨요\.$/, function (m) { return childEnName(m[1]) + ' picked the “Get 1 wish coupon” card. Completing the star map earns 1 wish coupon.'; }],
    [/^(.+?) "(.+)" 소원을 이뤘어요\. 아래 ‘아이가 연 약속’에서 확인하고 약속을 이뤄 주세요\.$/, function (m) { return childEnName(m[1]) + ' achieved the wish “' + m[2] + '”. Check it under “Promises opened by your child” below and make it happen.'; }],
    [/^(.+?) "(.+)" 소원을 골랐어요\. 별 지도를 완주하면 이 소원이 바로 이뤄져요\.$/, function (m) { return childEnName(m[1]) + ' picked the wish “' + m[2] + '”. Complete the star map and it comes true right away.'; }],
    [/^약속을 만들었어요\. (.+) 소원 쿠폰 탭에 보여요\.$/, function (m) { return 'Promise created. It shows in ' + childEnName(m[1]) + '’s Wish coupons tab.'; }],
    [/^설치된 앱 관리 · (\d+)개( · 숨김 (\d+)개)?$/, function (m) { return 'Installed apps · ' + m[1] + (m[2] ? ' · hidden ' + m[2] : ''); }],
    [/^앱 (\d+)개 중 (\d+)개만 보여요\. 위에서 이름으로 찾아 주세요\.$/, function (m) { return 'Showing only ' + m[2] + ' of ' + m[1] + ' apps. Search by name above.'; }],
    [/^앱 (\d+)개$/, function (m) { return m[1] + ' app' + (m[1] === '1' ? '' : 's'); }],
    [/^(\d+)일 전$/, function (m) { return m[1] + ' days ago'; }],
    [/^최근 (\d+)일 · 어떤 앱을 몇 분 썼는지$/, function (m) { return 'Last ' + m[1] + ' days · minutes per app'; }],
    [/^기준보다 (\d+) 많아요$/, function (m) { return m[1] + ' more than the guide'; }],
    [/^기준보다 (\d+)%p 낮아요$/, function (m) { return m[1] + '%p lower than the guide'; }],
    [/^지난주보다 (\d+) 많아요$/, function (m) { return m[1] + ' more than last week'; }],
    [/^지난주보다 (\d+) 적어요$/, function (m) { return m[1] + ' less than last week'; }],
    [/^지난주와 비슷해요$/, function () { return 'Similar to last week'; }],
    [/^가장 많이 쓴 날 · (.+) (.+)$/, function (m) { return 'Most used day · ' + m[1] + ' ' + m[2]; }],
    [/^가장 많았던 날 · (.+) \((\d+)회\)$/, function (m) { return 'Busiest day · ' + m[1] + ' (' + m[2] + '×)'; }],
    [/^1위 (.+?) (.+)$/, function (m) { return '1st ' + m[1] + ' ' + m[2]; }],
    [/^이번 주 (\d+)회$/, function (m) { return m[1] + '× this week'; }],
    [/^\+(\d+)개 더 · 합계 (.+)$/, function (m) { return '+' + m[1] + ' more · total ' + m[2]; }],
    [/^(\d+)\/(\d+)$/, function (m) { return m[1] + '/' + m[2]; }],
    [/^(.+) 이미 새로고침하고 있어요$/, function (m) { return m[1] + ' already refreshing'; }],
    [/^(.+) 로그인되지 않았어요$/, function (m) { return 'Not signed in with ' + m[1]; }]
  ];

  /* 리드 이름(‘아이가’·‘유민이가’)에서 이름만 떼어 영어 이름으로 */
  function childEnChild(nameWithParticle) {
    var n = String(nameWithParticle || '').trim();
    n = n.replace(/(?:이가|이|가)$/, '');
    return n === '아이' ? 'Your child' : (TEXT_EN[n] || n);
  }
  function childEnName(s) { return childEnChild(s); }

  PATTERNS_EN = PARENT_PATTERNS.concat(PATTERNS_EN);

  /* ══ 2026-12-21 · 추가 상태(차고·보상·유튜브 카운트다운 등) 보완 ══════ */
  var TEXT_EN_EXTRA3 = {
    "부모님 폰에서 잠금을 풀면 바로 열려요.": "Unlock it on the parent phone and it opens right away.",
    "게임 차고지": "Game garage",
    "차고 닫기": "Close garage",
    "차고 단계": "Garage steps",
    "차고": "Garage",
    "부품 보관함": "Parts storage",
    "부품 종류": "Part types",
    "바퀴 떼기": "Remove wheels",
    "지붕 장비 떼기": "Remove roof gear",
    "경광등 떼기": "Remove siren light",
    "캡슐 뽑기": "Capsule draw",
    "소리 켜기/끄기": "Sound on/off",
    "내가 만든 출동 차량": "My patrol car",
    "이전 단계": "Previous step",
    "쉬는 시간": "Break time",
    "오늘 유튜브 키즈 시청을 모두 마쳤어요. 내일 다시 만나요!": "You finished today’s YouTube Kids time. See you tomorrow!",
    /* 보상 채널 이름·설명 */
    "뽀로로": "Pororo",
    "생활 습관·감정 배우기": "Habits · emotions",
    "타요": "Tayo",
    "탈것·친구와 지내기": "Vehicles · getting along",
    "로보카폴리": "Robocar Poli",
    "안전하게 노는 법": "Playing safely",
    "두다다쿵": "Dudada Kong",
    "호기심 자극 그림": "Curious pictures",
    "넘버블럭스": "Numberblocks",
    "수 세기 첫걸음": "First steps in counting",
    "핑크퐁": "Pinkfong",
    "동요로 배우는 말": "Words through songs",
    "페퍼 피그": "Peppa Pig",
    "가족·생활 이야기": "Family · daily life stories",
    "슈퍼 심플 송": "Super Simple Songs",
    "쉬운 영어 동요": "Easy English songs",
    "블루래빗 TV": "Blue Rabbit TV",
    "그림책 읽어 주기": "Picture book read-alouds",
    "수 세기·더하기": "Counting · adding",
    "알파블록스": "Alphablocks",
    "영어 글자·파닉스": "English letters · phonics",
    "옥토넛": "Octonauts",
    "바다 동물·과학": "Sea animals · science",
    "슈퍼윙스": "Super Wings",
    "세계·탈것 이야기": "World · vehicles",
    "코코멜론": "CoComelon",
    "생활 습관·동요": "Habits · songs",
    "EBS 키즈": "EBS Kids",
    "한글·수학 놀이": "Hangul · math play",
    "큰 수·연산 감각": "Big numbers · arithmetic sense",
    "파닉스·읽기": "Phonics · reading",
    "과학 탐구": "Science exploration",
    "사이언스 키즈": "Science Kids",
    "쉬운 실험·원리": "Simple experiments · principles",
    "교과 놀이·탐구": "School play · exploration",
    "브레인 팝": "Brain Pop",
    "규칙 찾기·퀴즈": "Patterns · quizzes"
  };
  for (var _t3 in TEXT_EN_EXTRA3) TEXT_EN[_t3] = TEXT_EN_EXTRA3[_t3];

  var PATTERNS_EXTRA3 = [
    [/^지금 (.+) 보는 중이에요\.$/, function (m) { return 'Watching ' + (TEXT_EN[m[1]] || m[1]) + ' now.'; }],
    [/^학습 (\d+)회를 마쳤어요! (\d+)분 동안 볼 수 있어요\.?$/, function (m) { return 'You finished ' + m[1] + ' learning sessions! You can watch for ' + m[2] + ' minutes.'; }],
    [/^(\d+)살에게 좋은 채널$/, function (m) { return 'Good channels for a ' + m[1] + '-year-old'; }],
    [/^유튜브 키즈가 열렸어요! (\d+)분 동안 볼 수 있어요$/, function (m) { return 'YouTube Kids is open! You can watch for ' + m[1] + ' minutes'; }],
    [/^🎬 유튜브 키즈가 열렸어요! (\d+)분 동안 볼 수 있어요$/, function (m) { return '🎬 YouTube Kids is open! You can watch for ' + m[1] + ' minutes'; }],
    [/^유튜브 키즈 열기 \((\d+)분\)$/, function (m) { return 'Open YouTube Kids (' + m[1] + ' min)'; }],
    [/^(.+) 목소리$/, function (m) { return (m[1] === '엄마' ? 'Mom’s' : (m[1] === '아빠' ? 'Dad’s' : (TEXT_EN[m[1]] || m[1]) + '’s')) + ' voice'; }],
    [/^(.+)로 보냄$/, function (m) { return 'Sent as ' + (m[1] === '엄마' ? 'Mom' : (m[1] === '아빠' ? 'Dad' : (TEXT_EN[m[1]] || m[1]))); }],
    [/^(.+)에게 좋은 채널$/, function (m) { return 'Good channels for ' + (TEXT_EN[m[1]] || m[1]); }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA3.concat(PATTERNS_EN);

  /* ══ 2026-12-21 · 부모앱 온라인 상태·메타 줄·볼륨·슬롯 등 보완 ══ */
  var TEXT_EN_EXTRA4 = {
    "멍! 같이 출동하자!": "Woof! Let’s roll out together!",
    "오늘도 별 모으러 가자!": "Let’s go collect stars again today!",
    "최고야!": "You’re the best!",
    "도래가 부르고 있어!": "Dorae is calling!",
    "음성 메시지가 도착했어!": "A voice message arrived!",
    "도래가 같이 축하해요": "Dorae is celebrating with you",
    "도래가 부모님 목소리를 가져왔어요": "Dorae brought a parent’s voice",
    "가 보냈어요 · 도래가 같이 축하해요": " sent it · Dorae is celebrating with you",
    "가 불렀어요 · 도래가 먼저 달려왔어요": " called · Dorae ran here first",
    "홈": "Home",
    "설정 필요": "Setup needed",
    "작동 확인됨": "Working",
    "카메라": "Camera",
    "다른 앱 위에 표시": "Display over other apps",
    "로그인 계정": "signed-in account",
    "아이가 알렸어요 · 아래 ‘아이가 연 약속’에서 확인해 주세요": "Your child reported it · Check under “Promises opened by your child” below",
    "소리 크기 제한을 풀었어요": "Volume limit removed",
    "제한 없음": "No limit",
    "설치된 앱 관리": "Installed apps",
    "태블릿 소리는": "Tablet volume",
    "앱별 시간": "Time by app",
    "기준": "Guide",
    "눈 보호 기록": "Eye-care record",
    "이번 주": "This week",
    "지난주": "Last week",
    "오늘": "Today",
    "어제": "Yesterday",
    "주말": "Weekend"
  };
  for (var _t4 in TEXT_EN_EXTRA4) TEXT_EN[_t4] = TEXT_EN_EXTRA4[_t4];

  function durEn(seg) {
    return String(seg == null ? '' : seg)
      .replace(/(\d+)\s*시간/g, '$1 h')
      .replace(/(\d+)\s*분/g, '$1 min')
      .replace(/(\d+)\s*초/g, '$1 s');
  }
  function parentSegEn(seg) {
    var s = String(seg || '').trim();
    if (!s) return s;
    if (s.indexOf('오늘 화면 사용 ') === 0) return 'Screen time today ' + durEn(s.slice('오늘 화면 사용 '.length).trim());
    if (s === '오늘 사용 기록 없음') return 'No usage record today';
    if (s === '사용 정보 접근 꺼짐') return 'Usage access off';
    var mm = /^태블릿 마지막 확인 (\d{1,2}:\d{2}) · (.+)$/.exec(s);
    if (mm) return 'Tablet last seen ' + mm[1] + ' · ' + (englishText(mm[2]) || durEn(mm[2]));
    mm = /^태블릿 마지막 확인 (.+)$/.exec(s);
    if (mm) return 'Tablet last seen ' + (englishText(mm[1]) || durEn(mm[1]));
    mm = /^앱 v(.+)$/.exec(s);
    if (mm) return 'App v' + mm[1];
    return englishText(s) || s;
  }

  var PATTERNS_EXTRA4 = [
    [/^(오늘 화면 사용 .+|오늘 사용 기록 없음|태블릿 마지막 확인 .+|사용 정보 접근 꺼짐|앱 v.+)( · (?:오늘 화면 사용 .+|오늘 사용 기록 없음|태블릿 마지막 확인 .+|사용 정보 접근 꺼짐|앱 v.+))+$/, function (m) {
      return m[0].split(' · ').map(parentSegEn).join(' · ');
    }],
    [/^오늘 화면 사용 (.+)$/, function (m) { return 'Screen time today ' + durEn(m[1]); }],
    [/^(기기 소유자 — .+|이 태블릿은 기기 소유자로 .+)\. (.+)$/, function (m) {
      var a = englishText(m[1] + '.'), b = englishText(m[2]);
      return (a || m[1]) + ' ' + (b || m[2]);
    }],
    [/^필요한 권한: (.+) · 태블릿 > 보호자 > 기기 설정 > 눈 보호에서 허용해 주세요\.$/, function (m) {
      var list = m[1].split(',').map(function (x) { x = x.trim(); return TEXT_EN[x] || x; }).join(', ');
      return 'Needed permissions: ' + list + ' · Allow them on the tablet under Parents > Device settings > Eye protection.';
    }],
    [/^마지막 확인 (\d{1,2}:\d{2}) · (.+)$/, function (m) { return 'Last seen ' + m[1] + ' · ' + (englishText(m[2]) || m[2]); }],
    [/^태블릿 소리는 (\d+)% 를 넘지 않아요\.$/, function (m) { return 'Tablet volume won’t go above ' + m[1] + '%.'; }],
    [/^태블릿 소리를 (\d+)% 로 제한했어요$/, function (m) { return 'Limited tablet volume to ' + m[1] + '%'; }],
    [/^태블릿이 보낸 앱 (\d+)개에서 고를 수 있어요\.$/, function (m) { return 'You can pick from ' + m[1] + ' apps sent by the tablet.'; }],
    [/^(\d+)\/(\d+) 연결$/, function (m) { return m[1] + '/' + m[2] + ' linked'; }],
    [/^진행 (\d+)개$/, function (m) { return m[1] + ' in progress'; }],
    [/^(.+) · (카카오|구글|이메일) 로그인$/, function (m) {
      var how = m[2] === '카카오' ? 'Kakao' : (m[2] === '구글' ? 'Google' : 'Email');
      return m[1] + ' · ' + how + ' sign-in';
    }],
    [/^(카카오|구글|이메일) 로그인$/, function (m) {
      var how = m[1] === '카카오' ? 'Kakao' : (m[1] === '구글' ? 'Google' : 'Email');
      return how + ' sign-in';
    }],
    [/^(.+) · (카카오|구글|이메일)$/, function (m) {
      var how = m[2] === '카카오' ? 'Kakao' : (m[2] === '구글' ? 'Google' : 'Email');
      return m[1] + ' · ' + how;
    }],
    [/^(.+) 알렸어요 · 아래 ‘아이가 연 약속’에서 확인해 주세요$/, function (m) { return childEnName(m[1]) + ' reported it · Check under “Promises opened by your child” below'; }],
    [/^(.+?) 아직 소원을 선택하지 않았어요\.$/, function (m) { return childEnName(m[1]) + ' hasn’t picked a wish yet.'; }],
    [/^설치된 앱 관리 · (\d+)개 · 숨김 (\d+)개$/, function (m) { return 'Installed apps · ' + m[1] + ' · hidden ' + m[2]; }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA4.concat(PATTERNS_EN);

  /* ══ 2026-12-21 · 정적 스캔 잔여(죽은 패널·초기 문구·속성) 보완 ══ */
  var TEXT_EN_EXTRA5 = {
    "오늘 모은 별: 0 / 2": "Stars today: 0 / 2",
    "아이가 지금까지 푼 강 기록을 확인할 수 있어요.": "You can check the lessons your child has completed so far.",
    "자체 학습 기능은 제거됐어요. 아래는 예전에 푼 강 기록만 보여 줘요.": "The built-in lessons were removed. Below are only the records of lessons completed before.",
    "따라 말하기에서 보낸 녹음이 여기에 최근 30건까지 저장돼요.": "Recordings sent from repeat-after-me are saved here, up to the latest 30.",
    "아직 저장된 녹음이 없어요. 3단계 강의": "No saved recordings yet. Lesson 3’s",
    "아침까지": "Until morning",
    "남았어": "left",
    "나만의 차량 차고": "My own car garage",
    "난이도 단계": "Difficulty level",
    "연령대": "Age group",
    "이번 주 집중 과목": "This week’s focus",
    "잠금 끝 시각": "Lock end time",
    "잠금 시작 시각": "Lock start time",
    "하루 모으기 상한": "Daily star cap",
    "학습 관리": "Study management",
    "아이야 오늘도 최고!": "You’re the best today too!",
    "예) 아빠랑 목마 타기 2번": "e.g. Piggyback ride with Dad ×2",
    "한 번 더 입력": "Enter again",
    "이전 단계": "Previous step",
    "다음 단계": "Next step",
    "번호": "Number",
    "이번 주 소원 선택만 초기화할까요? 별 지도에 모은 별과 부모님이 등록한 후보는 유지됩니다.": "Reset only this week’s wish choice? Stars collected on the star map and parent options stay.",
    "하던 미션을 이어서 해 볼까요?": "Continue the mission you were doing?",
    "계속하기 / 처음부터": "Continue / Start over",
    "차체": "Body",
    "부품": "Parts",
    "색칠": "Paint",
    "완성": "Done",
    "자기 전 그림책 3권 더": "3 more picture books before bed",
    "거실 이불 텐트 놀이": "Blanket tent play in the living room",
    "유튜브 키즈 30분 더": "30 more minutes of YouTube Kids",
    "편의점 간식 1개 고르기": "Pick one snack at the convenience store",
    "주말 저녁 메뉴 정하기": "Pick the weekend dinner menu",
    "경찰차·소방차 구경 가기": "Go see police cars and fire trucks",
    "놀이터에서 30분 더 놀기": "Play 30 more minutes at the playground",
    "미니카·스티커 1개 고르기": "Pick one toy car or sticker"
  };
  for (var _t5 in TEXT_EN_EXTRA5) TEXT_EN[_t5] = TEXT_EN_EXTRA5[_t5];

  var PATTERNS_EXTRA5 = [
    [/^오늘 모은 별: (\d+) \/ (\d+)$/, function (m) { return 'Stars today: ' + m[1] + '/' + m[2]; }],
    [/^(\d+)시간$/, function (m) { return m[1] + ' h'; }],
    [/^(\d+)분$/, function (m) { return m[1] + ' min'; }],
    [/^(\d+)초$/, function (m) { return m[1] + ' s'; }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA5.concat(PATTERNS_EN);

  /* ══ 2026-12-22 · EN 잔여 5곳 (가족 연결 오류·앱 연결 토스트·소원 카드 배너) ══ */
  var TEXT_EN_EXTRA6 = {
    /* 아이앱 · 보호자 > 가족 연결(동기화) 로그인·비밀번호 오류·상태 */
    "이메일과 비밀번호를 입력해 주세요.": "Please enter your email and password.",
    "로그인 중…": "Signing in…",
    "로그인하지 못했어요.": "Couldn’t sign in.",
    "비밀번호 변경 중…": "Changing password…",
    "비밀번호를 변경하지 못했어요. 다시 로그인한 뒤 시도해 주세요.": "Couldn’t change the password. Please sign in again and try again.",
    "부모 계정 비밀번호를 변경했어요": "Changed the parent account password",
    "로그인이 필요해요": "Please sign in",
    "권한이 없어요 (이 계정의 기록을 열 수 없어요)": "No permission (this account can’t open the records)",
    "동기화하지 못했어요 (오프라인이면 이따 다시)": "Couldn’t sync (try again later if you’re offline)",
    "가족 연결 코드를 만들지 못했어요": "Couldn’t create a family link code",
    "가족 코드를 불러오지 못했어요 (로그인을 다시 확인해 주세요).": "Couldn’t load the family code (please check your sign-in again).",
    "가족 코드를 불러오지 못했어요 (인터넷을 확인해 주세요).": "Couldn’t load the family code (please check your internet).",
    "엄마·아빠 폰에서 부모님 앱을 열고 이 코드를 넣어 주세요. 코드는 15분 동안만 쓸 수 있고 이 태블릿에만 보여요.": "Open the parent app on Mom’s or Dad’s phone and enter this code. The code works for 15 minutes and is shown only on this tablet.",
    "코드를 만드는 중…": "Creating the code…",
    "아직 연결된 부모님이 없어요": "No parent linked yet",
    "👩 엄마": "👩 Mom",
    "👨 아빠": "👨 Dad",
    "연결을 끊었어요. 새 코드로 다시 연결할 수 있어요.": "Disconnected. You can link again with a new code.",
    "코드를 아직 만들지 못했어요. 로그인을 확인해 주세요.": "Couldn’t create the code yet. Please check your sign-in.",
    "동기화하는 중…": "Syncing…",
    "연결됨 · 부모 폰과 같은 기록을 써요": "Connected · Same records as the parent phone",
    "서버 주소가 설정되지 않았어요": "Server address is not set",
    "잠금 없음": "No lock",
    "유튜브 키즈 횟수 제한을 없앴어요": "Removed the YouTube Kids daily limit"
  };
  for (var _t6 in TEXT_EN_EXTRA6) TEXT_EN[_t6] = TEXT_EN_EXTRA6[_t6];

  var PATTERNS_EXTRA6 = [
    /* 아이앱 홈 학습 타일 → 보호자 확인 뒤 앱 연결 안내 토스트 (한글·수학·언어·도서관·유튜브 키즈 보상) */
    [/^(.+?) 칸 앱 연결은 부모님 폰 > 앱·계정에서 바꿔요$/, function (m) {
      return 'Change app links for the ' + (TEXT_EN[m[1]] || m[1]) + ' slot on the parent phone > Apps · account';
    }],
    [/^앱 연결은 부모님 폰 > 앱·계정에서 바꿔요$/, function () {
      return 'Change app links on the parent phone > Apps · account';
    }],
    [/^(.+?) 칸에 (.+?)(?:을|를) 연결했어요\.$/, function (m) {
      return 'Linked ' + m[2] + ' to the ' + (TEXT_EN[m[1]] || m[1]) + ' slot.';
    }],
    [/^(.+?) 칸 연결을 해제했어요\.$/, function (m) {
      return 'Unlinked the ' + (TEXT_EN[m[1]] || m[1]) + ' slot.';
    }],
    [/^(.+?) 연결했어요 ✓$/, function (m) { return m[1] + ' linked ✓'; }],
    /* 가족 연결 패널 토스트(코드 복사·유튜브 횟수) */
    [/^가족 코드 ([0-9]{6,8}) 를 복사했어요$/, function (m) { return 'Copied family code ' + m[1]; }],
    [/^가족 코드: ([0-9]{6,8})$/, function (m) { return 'Family code: ' + m[1]; }],
    [/^유튜브 키즈는 하루 (\d+)회까지 열려요$/, function (m) { return 'YouTube Kids can open up to ' + m[1] + '× a day'; }],
    /* 별 지도 · 이번 주 소원 목표 카드 (기본 ‘소원 쿠폰 1장 받기’ 카드 포함) */
    [/^(.*?)이번 주 소원:\s*(.+)$/, function (m) {
      var pre = String(m[1] || '').trim();
      return (pre ? pre + ' ' : '') + 'This week’s wish: ' + (TEXT_EN[m[2]] || m[2]);
    }],
    [/^별 지도 (\d+) \/ (\d+)(?:칸)? · 다 채우면 소원 쿠폰 1장을 받아요!$/, function (m) {
      return 'Star map ' + m[1] + ' / ' + m[2] + ' · Complete it to get 1 wish coupon!';
    }],
    [/^별 지도 (\d+) \/ (\d+)(?:칸)? · 다 채우면 이 소원이 바로 이뤄져요!$/, function (m) {
      return 'Star map ' + m[1] + ' / ' + m[2] + ' · Complete it and this wish comes true!';
    }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA6.concat(PATTERNS_EN);

  /* ══ 2026-12-22 · 부모앱 시간·오래된 기록 잔여 (web-build 20261221-05) ══
     Report 탭의 사용량 표본 최신성 배지는 JS 가 문장 전체를 한 번에 쓰기 때문에
     조각 사전("오래된 기록 · 마지막 표본")이 아니라 문장 패턴으로 잡는다.
     KO: 오래된 기록 · 마지막 표본 21:06 (561분 전) / 12월 21일 (월) 21:06 (700분 전)
     EN: Stale record · Last sample 21:06 (561 min ago) / Dec 21 (Mon) 21:06 (700 min ago) */
  var STALE_DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var STALE_DOW_KO = ['일', '월', '화', '수', '목', '금', '토'];
  var STALE_MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function staleDateEn(s) {
    if (!s) return '';
    var dm = /^(\d{1,2})월 (\d{1,2})일 \(([일월화수목금토])\)$/.exec(s);
    if (dm) {
      var dow = STALE_DOW_EN[STALE_DOW_KO.indexOf(dm[3])] || '';
      return (STALE_MON_EN[Number(dm[1]) - 1] || '') + ' ' + Number(dm[2]) + ' (' + dow + ')';
    }
    return s;
  }
  var PATTERNS_EXTRA7 = [
    [/^오래된 기록 · 마지막 표본 (?:(\S.*?) )?(\d{1,2}:\d{2}) \((\d+)분 전\)$/, function (m) {
      var d = staleDateEn(m[1] || '');
      return 'Stale record · Last sample ' + (d ? d + ' ' : '') + m[2] + ' (' + m[3] + ' min ago)';
    }],
    /* v0.9.68 · 눈 보호 감지 주기 저장 토스트 */
    [/^감지 주기 (\d+)초로 저장했어요$/, function (m) { return 'Check interval saved: ' + m[1] + ' sec'; }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA7.concat(PATTERNS_EN);

  /* ══ 2026-12-22 · 웹 EN 잔여 전수 정리 (web-build 20261222-03) ══════
     기존 DICT/TEXT_EN/PATTERNS_EN 은 그대로 두고, 새 문구만 덧붙인다. */
  var EXTRA_DICT9 = {
    /* 2026-12-23 · 회원가입 모드·차고 대체 텍스트 (web-build 20261223-03) */
    "kid.login.sub": ["로그인하면 별·진도·쿠폰 기록이<br>다른 기기에서도 그대로 이어져요.", "Log in and your stars, progress, and coupons carry over to other devices."],
    "kid.login.signupSub": ["이메일과 비밀번호(6자 이상)를 정하고 가입하기를 눌러 주세요.<br>가입하면 확인 메일을 보내 드려요.", "Choose an email and a password (6+ characters), then press Sign up.<br>We’ll send you a confirmation email."],
    "kid.login.signupGo": ["가입하기", "Sign up"],
    "kid.login.backToLogin": ["로그인으로 돌아가기", "Back to log in"],
    "kid.login.signupBtn": ["회원가입", "Sign up"],
    "kid.login.signupNote": ["가입하면 받은 메일의 확인 링크를 누른 뒤 로그인해 주세요.", "After signing up, tap the confirmation link in the email, then log in."],
    "kid.login.signupLead": ["이메일과 비밀번호(6자 이상)를 넣고 가입하기를 눌러 주세요.", "Enter your email and a password (6+ characters), then press Sign up."],
    "kid.garage.frameLabel": ["자동차", "car"],
    "kid.garage.stageAlt": ["{name} 출동 차량", "{name} rescue car"],
    "kid.fam.codeTitle": ["🔑 가족 연결 코드", "🔑 Family link code"],
    "kid.fam.codeHint": ["엄마·아빠가 <b>각자 자기 아이디</b>로 부모님 폰에서 부모님 앱을 열고 아래 8자리 코드를 넣으면 이 태블릿에 연결돼요. 코드는 15분 동안만 쓸 수 있어요. 연결하면 호출·목소리·알림이 <b>아빠/엄마로 자동 구분</b>되고, 아이 요청 알림이 두 폰 모두에 와요.", "When Mom or Dad opens the parent app on the parent phone with <b>their own account</b> and enters the 8-digit code below, it links to this tablet. The code works for 15 minutes only. Once linked, calls, voices, and alerts are <b>automatically sorted as Dad/Mom</b>, and the child’s request alerts arrive on both phones."],
    "kid.fam.copy": ["복사", "Copy"],
    "kid.fam.codeState": ["먼저 이 태블릿에서 로그인하면 코드가 만들어져요.", "Sign in on this tablet first and the code will be created."],
    "kid.fam.disconnect": ["연결 끊기", "Unlink"],
    "kid.fam.syncTitle": ["가족 동기화 · 부모 폰 제어", "Family sync · Parent phone controls"],
    "kid.fam.syncHint": ["처음 화면에서 로그인한 계정이 그대로 가족 동기화 계정이 돼요. 같은 계정으로 부모님 폰에서 <b>부모님 앱</b>을 열면 아이의 별·기록이 하나로 이어지고, 부모님 폰에서 유튜브 시청 시간·잠금을 바꿀 수 있어요. 연결하지 않아도 이 태블릿은 그대로 쓸 수 있어요.", "The account signed in on the first screen becomes your family sync account. When you open <b>the parent app</b> on the parent phone with the same account, your child’s stars and records stay in sync, and you can change YouTube time and locks from the parent phone. This tablet works fine even without linking."],
    "kid.fam.state": ["확인 중…", "Checking…"],
    "kid.fam.email": ["부모 이메일", "Parent email"],
    "kid.fam.emailPh": ["부모 이메일", "Parent email"],
    "kid.fam.password": ["비밀번호", "Password"],
    "kid.fam.passPh": ["부모 계정 비밀번호", "Parent account password"],
    "kid.fam.show": ["보기", "Show"],
    "kid.fam.login": ["로그인", "Sign in"],
    "kid.fam.loginHint": ["처음 로그인한 계정으로 자동 연결돼요. 다른 계정으로 연결하려면 여기서 로그인하세요. 부모님 폰에서는 <b>부모님 앱</b>을 열어 같은 계정으로 들어옵니다.", "It links automatically to the account you first signed in with. To link a different account, sign in here. On the parent phone, open <b>the parent app</b> and sign in with the same account."],
    "kid.fam.who": ["로그인", "Signed in"],
    "kid.fam.lastSync": ["마지막 동기화", "Last sync"],
    "kid.fam.parentCfg": ["부모 설정", "Parent settings"],
    "kid.fam.syncNow": ["지금 동기화", "Sync now"],
    "kid.fam.logout": ["로그아웃", "Sign out"],
    "kid.fam.changePw": ["비밀번호 변경", "Change password"],
    "kid.fam.newPw": ["새 비밀번호 (8자 이상)", "New password (8+ characters)"],
    "kid.fam.newPwPh": ["새 비밀번호", "New password"],
    "kid.fam.confirmPw": ["새 비밀번호 확인", "Confirm new password"],
    "kid.fam.confirmPwPh": ["한 번 더 입력", "Enter it again"],
    "kid.fam.savePw": ["변경 저장", "Save change"],
    "kid.fam.cancel": ["취소", "Cancel"],
    "kid.fam.ytMax": ["유튜브 키즈 하루 횟수", "YouTube Kids daily sessions"],
    "kid.fam.ytUnlimited": ["제한 없음", "No limit"],
    "kid.fam.ytAria": ["유튜브 키즈 하루 횟수", "YouTube Kids daily sessions"],
    "kid.fam.yt1": ["1회", "1 time"],
    "kid.fam.yt2": ["2회", "2 times"],
    "kid.fam.yt3": ["3회", "3 times"],
    "kid.fam.ytHint": ["하루 횟수를 다 채우면 그날은 학습을 더 해도 유튜브 키즈가 열리지 않아요.", "Once the daily sessions are used up, YouTube Kids won’t open that day even with more learning."],
    "kid.book.todayNote": ["보물상자에서는 배지·피규어와 <b>캡슐 티켓</b>을 받아요. 캡슐 뽑기는 티켓으로 돌려요!", "Treasure chests give badges, figures, and <b>capsule tickets</b>. Capsule draws use tickets!"],
    "kid.book.capNote": ["안 나온 친구만 나오는 <b>중복 없는 착한 뽑기</b>예요. 캡슐 티켓 <b>{n}장</b>으로 한 번!", "A <b>fair draw with no duplicates</b> — only friends you haven’t met yet. One draw for <b>{n} capsule ticket(s)</b>!"],
    "kid.book.capTip": ["미션을 다 채우면 보물상자에서 <b>캡슐 티켓</b>을 받아요 (오늘 1장 · 이번 주 2장)", "Finish missions to get <b>capsule tickets</b> from treasure chests (1 today · 2 this week)"],
    "kid.book.bookNote": ["만난 친구는 카드가 되고, 아직 못 만난 친구는 그림자로 남아요.", "Friends you meet become cards; friends you haven’t met stay as shadows."],
    "kid.book.lvNext2": ["별을 모아 칭호를 올려 봐요!", "Collect stars to raise your title!"],
    "kid.book.tabsAria": ["도감 종류", "Collection type"],
    "kid.book.lvAria": ["내 레벨과 칭호", "My level and title"],
    "kid.book.capAria": ["캡슐 뽑기", "Capsule draw"]
  };
  for (var _dk9 in EXTRA_DICT9) { DICT.ko[_dk9] = EXTRA_DICT9[_dk9][0]; DICT.en[_dk9] = EXTRA_DICT9[_dk9][1]; }

  function p9_voc(s) {
    s = String(s || '').trim();
    var t = s.replace(/(?:아|야|이|가)$/, '');
    if (s === '친구' || s === '친구야' || s === '아이' || t === '친구' || t === '아이') return 'little explorer';
    if (s === '유민' || s === '유민아' || t === '유민') return 'Yumin';
    /* 2026-12-23 · 영문 이름 뒤에 붙은 한국어 호격('야'·'아')을 떼어 낸다 (Yumin야 → Yumin) */
    if (!/[\uac00-\ud7a3]/.test(s)) return t || s;
    return TEXT_EN[s] || TEXT_EN[t] || t || s;
  }
  function p9_child(s) {
    var n = String(s || '').trim();
    if (n === '친구' || n === '친구가' || n === '아이' || n === '아이가') return 'Your child';
    n = n.replace(/(?:이가|이|가)$/, '');
    if (n === '유민') return 'Yumin';
    return TEXT_EN[n] || n;
  }
  function p9_name(s) {
    var n = String(s || '').trim();
    var base = n.replace(/(?:에게|한테|이가|이|가|를|을|는|은|아|야)$/, '');
    if (n === '아이' || n === '친구' || base === '아이' || base === '친구') return 'your child';
    if (base === '유민' || n === '유민' || n === '유민아') return 'Yumin';
    return TEXT_EN[base] || TEXT_EN[n] || n;
  }
  function p9_role(s) {
    s = String(s || '').trim();
    if (s === '엄마') return 'Mom';
    if (s === '아빠') return 'Dad';
    return TEXT_EN[s] || s;
  }
  function p9_tr(s) {
    var k = String(s == null ? '' : s).trim();
    if (!k) return String(s == null ? '' : s);
    var v = englishText(k);
    return (v === null || v === undefined) ? String(s) : v;
  }
  function p9_act(s) {
    s = String(s || '').trim();
    if (!s || s === '홈 화면') return 'Home';
    if (s === '로그인 화면') return 'sign-in';
    if (s === '첫 설정 중') return 'setup';
    if (s === '쉬는 시간(잠금)') return 'break time (locked)';
    if (s === '차고 구경 중') return 'garage';
    if (s === '별 지도 보는 중') return 'star map';
    if (s === '소원 쿠폰 보는 중') return 'wish coupons';
    if (s === '학습 화면') return 'learning';
    return p9_tr(s).replace(/ 화면$/, '');
  }
  function p9_labels(s) {
    return String(s || '').split(/,\s*/).map(function (x) { return p9_tr(x); }).join(', ');
  }
  function p9_tiles(s) {
    var t = String(s || '').replace(/\s*칸$/, '');
    return t.split(/[·,]/).map(function (x) { return p9_tr(x.trim()); }).join(' · ') + ' tile';
  }
  function p9_days(s) {
    var D = { '일': 'Sun', '월': 'Mon', '화': 'Tue', '수': 'Wed', '목': 'Thu', '금': 'Fri', '토': 'Sat' };
    var t = String(s || '').replace(/요일$/, '');
    return t.split('·').map(function (x) { return D[x] || x; }).join(', ');
  }

  var TEXT_EN_EXTRA9 = {
    "글자 놀이 앱": "Hangul play app",
    "숫자 놀이 앱": "Number play app",
    "말하기 · 영어 앱": "Speaking · English app",
    "그림책 읽기 앱": "Picture book app",
    "보상 · 유튜브 키즈 앱": "Reward · YouTube Kids app",
    "유민": "Yumin",
    "유민아": "Yumin",
    "기초": "Basic",
    "발전": "Growing",
    "도전": "Challenge",
    "내일": "Tomorrow",
    "가까이": "Close",
    "멀리": "Far",
    "받음": "Received",
    "부모님이 약속 쿠폰을 반려했어요. 다음에 다시 알려 보자!": "Mom or Dad declined the promise coupon. Let’s tell them again next time!",
    "부모님이 이번 주 소원을 반려했어요.": "Mom or Dad declined this week’s wish.",
    "🎉 이번 주 소원을 이뤘어요": "🎉 This week’s wish came true",
    "이번 주 소원 달성!": "This week’s wish achieved!",
    "와! 별 지도를 다 채웠어요! 이번 주 소원을 부모님께 전했어요!": "Wow! You filled the whole star map! Your wish for this week was sent to Mom and Dad!",
    "별 지도 완주!": "Star map complete!",
    "별 지도를 다 채워 소원 쿠폰 1장을 받았어요! 소원 쿠폰함에서 원하는 소원을 골라 보세요!": "You filled the whole star map and got 1 wish coupon! Pick the wish you want in Wish coupons!",
    "와! 별 지도를 다 채웠어요! 소원 쿠폰 한 장을 받았어요! 소원 쿠폰함에서 원하는 소원을 골라 보세요!": "Wow! You filled the whole star map! You got one wish coupon! Pick the wish you want in Wish coupons!",
    "14칸을 다 채워 소원 쿠폰 1장을 받았어요! 새 별 지도를 시작해요.": "You filled all 14 spots and got 1 wish coupon! Starting a new star map.",
    "와! 별 지도를 다 채웠어요! 소원 쿠폰 한 장을 받았어요!": "Wow! You filled the whole star map! You got one wish coupon!",
    "자체 학습 기능은 제거됐어요. 외부 학습 앱은 홈에서 열 수 있어요.": "The built-in lessons were removed. You can open external learning apps from Home.",
    "🏆 완주": "🏆 Complete",
    "✓ 오늘 완료": "✓ Done today",
    "▸ 시작하기": "▸ Start",
    "학습 2회를 채우면 별 1개를 받아요": "Complete 2 learning sessions to get 1 star",
    "소원 쿠폰을 받았어요!": "You got a wish coupon!",
    "별이 모자라요! 퀴즈로 별을 모아요 ⭐": "Not enough stars! Collect stars with quizzes ⭐",
    "별이 모자라요. 퀴즈로 별을 모아 봐요!": "Not enough stars. Let’s collect stars with quizzes!",
    "학습을 마쳐서 유튜브 키즈가 열렸어요!": "You finished your learning, so YouTube Kids is open!",
    "시간이 다 되었어요.": "Time is up.",
    "유튜브 키즈 시간 끝!": "YouTube Kids time is over!",
    "설치된 앱 목록을 불러오지 못했어요.": "Couldn’t load the installed app list.",
    "태블릿에서 실행할 수 있는 앱을 찾지 못했어요.": "Couldn’t find any apps that can run on the tablet.",
    "태블릿에 설치된 앱이에요. 한 번 누르면 바로 연결돼요.": "This app is installed on the tablet. Tap once to connect it.",
    "지금은 웹 미리보기라 예시 앱으로 보여요. 태블릿 앱에서는 설치된 앱 전체가 아이콘으로 나와요.": "This is a web preview, so example apps are shown. In the tablet app, all installed apps appear as icons.",
    "그 이름의 앱을 찾지 못했어요.": "Couldn’t find an app with that name.",
    "앱 바꾸기": "Change app",
    "해제": "Disconnect",
    "퀴즈로 별을 모아요 ⭐": "Collect stars with quizzes ⭐",
    "별 지도를 다 채웠어요 🎁": "You filled the whole star map 🎁",
    "별자리 길을 다 채웠어요! 지도 끝 보물 상자가 열렸어요 🎁": "You filled the whole star path! The treasure chest at the end of the map is open 🎁",
    "지도 완주! 소원 쿠폰 1장 🎟️": "Map complete! 1 wish coupon 🎟️",
    "완주 보상: 소원 쿠폰 1장 🎟️": "Completion reward: 1 wish coupon 🎟️",
    "14칸을 다 채웠어요! 소원 쿠폰 1장을 받고 새 별 지도를 시작해요.": "You filled all 14 spots! You got 1 wish coupon and a new star map begins.",
    "별 지도를 다 채웠어요! 🎁": "You filled the whole star map! 🎁",
    "붙일 별이 없어요. 퀴즈로 별을 모아 보세요!": "No stars left to place. Collect more stars with quizzes!",
    "우리 집 약속": "Our family promises",
    "부모님이 받으셨어요! 다음 약속을 시작해요": "Mom or Dad accepted it! Starting the next promise",
    "알렸어요 ✓": "Told them ✓",
    "✔ 받음": "✔ Received",
    "이미 부모님께 알렸어요": "You already told Mom or Dad",
    "소원 쿠폰을 모아서 약속을 열어 봐요!": "Collect wish coupons to open a promise!",
    "약속을 열었어요! 부모님께 알려 드렸어요.": "You opened the promise! Mom or Dad has been told.",
    "🤝 약속 쿠폰을 열었어요": "🤝 Promise coupon opened",
    "아직 연 쿠폰이 없어요. 별 지도를 완주해 소원 쿠폰을 모아 보세요!": "No opened coupons yet. Complete the star map to collect wish coupons!",
    "별 지도를 완주해서 소원 쿠폰을 모아 봐요!": "Complete the star map to collect wish coupons!",
    "✨ 소원 쿠폰 발급!": "✨ Wish coupon issued!",
    "소원 쿠폰이 발급됐어요!": "Your wish coupon is ready!",
    "💌 엄마·아빠에게 전달됨": "💌 Sent to Mom & Dad",
    "🎟️ 소원 쿠폰을 열었어요": "🎟️ Wish coupon opened",
    "승인": "Approve",
    "거절": "Decline",
    "거절됨": "Declined",
    "부모님께 알림": "Waiting for Mom or Dad",
    "전달됨": "Sent",
    "✅ 소원을 승인했어요.": "✅ Approved the wish.",
    "예시 목록에 없는 앱이에요. 태블릿 앱에서는 설치된 앱 전체에서 찾아요.": "This app isn’t in the example list. In the tablet app you can search all installed apps.",
    "앱을 누르면 기본 런처를 거치지 않고 이 런처 위에서 바로 열려요.": "Tapping an app opens it straight over this launcher, without going through the default launcher.",
    "지금은 웹 미리보기라 예시 앱만 보여요. 태블릿 앱에서 열면 설치된 앱 전체가 나오고, 누르면 바로 실행돼요.": "This is a web preview, so only example apps are shown. In the tablet app, all installed apps appear and open with a tap.",
    "수정 저장": "Save changes",
    "쿠폰 이름을 적어 주세요.": "Please enter a coupon name.",
    "＋ 쿠폰 추가": "＋ Add coupon",
    "이 녹음은 다시 들을 수 없어요. 새로 녹음해 주세요.": "This recording can’t be played again. Please record a new one.",
    "아직 저장된 녹음이 없어요. 3단계 강의 🗣️ 따라 말하기에서 보낸 녹음이 여기에 최근 30건까지 저장돼요.": "No saved recordings yet. Up to the latest 30 recordings sent from Step 3 🗣️ Repeat after me are saved here.",
    "저장된 녹음을 불러오는 중이에요...": "Loading saved recordings...",
    "녹음을 지웠어요.": "Recording deleted.",
    "태블릿 앱에서만 설정을 열 수 있어요.": "Settings can be opened only in the tablet app.",
    "태블릿 설정을 열었어요. 와이파이를 확인한 뒤 별별 탐험대로 돌아오세요.": "Opened tablet Settings. Check Wi-Fi, then come back to Byeol Explorers.",
    "설정을 열지 못했어요. 태블릿 설정 > 네트워크에서 확인해 주세요.": "Couldn’t open Settings. Check Settings > Network on the tablet.",
    "끊김": "Offline",
    "가까워요": "Too close",
    "만료": "Expired",
    "연령대는 생년월일에서 자동으로 정해져요.": "The age group is set automatically from the birthday.",
    "이름을 적어 주세요.": "Please enter a name.",
    "아이 정보와 난이도를 저장했어요.": "Saved your child’s info and level.",
    "두 과목은 꼭 있어야 해요. 다른 과목을 누르면 바뀌어요.": "Two subjects are required. Tap another subject to switch.",
    "주차에 맞춘 자동 추천으로 돌아왔어요.": "Back to the automatic weekly suggestion.",
    "하루 제한 없이 별을 모을 수 있어요 (테스트용)": "Stars can be collected with no daily limit (for testing)",
    "앱 업데이트 확인": "Check for app update",
    "지금은 웹 미리보기예요": "This is a web preview",
    "태블릿 앱에서 열면 버전을 확인해요": "open in the tablet app to check the version",
    "태블릿 화면에 뜨는 카메라 허용 창에서 ‘허용’을 눌러 주세요.": "In the camera permission window on the tablet, tap “Allow”.",
    "구글": "Google",
    "아이 이름을 적어 주세요.": "Please enter the child’s name.",
    "생년월일을 넣어 주세요. (만 2~9세)": "Please enter the birthday. (Ages 2–9)",
    "한 번 더 누르면 지워져요": "Tap again to clear",
    "모든 기록을 지웠어요. 이름과 나이를 다시 받아요.": "All records cleared. Please enter the name and age again.",
    "기록을 초기화했어요.": "Records reset.",
    "모은 별을 초기화했어요 (별 0개)": "Collected stars reset (0 stars)",
    "곧 끝날 시간이야. 정리 준비하자!": "Almost time to finish. Let’s get ready to tidy up!",
    "5분 뒤에 유튜브 키즈 시간이 끝나. 정리 준비하자!": "YouTube Kids time ends in 5 minutes. Let’s get ready to tidy up!",
    "30초 남았어. 이제 마무리하자!": "30 seconds left. Let’s wrap up!",
    "오늘 유튜브 시간이 끝났어요! 쉬러 가볼까요?": "Today’s YouTube time is over! Shall we go rest?",
    "보호자 확인으로 잠금을 잠깐 풀었어요. 다음 잠금 시간에는 다시 잠겨요.": "Parent check unlocked it for now. It will lock again at the next lock time.",
    "보호자 확인으로 잠금을 풀었어요. 오늘도 잘했어요.": "Parent check unlocked it. You did well today too.",
    "시작과 끝 시각이 같아서 잠그지 않아요.": "Start and end times are the same, so it won’t lock.",
    "홈 화면": "Home screen",
    "로그인 화면": "Login screen",
    "첫 설정 중": "Setting up",
    "쉬는 시간(잠금)": "Break time (locked)",
    "차고 구경 중": "In the garage",
    "별 지도 보는 중": "Viewing star map",
    "소원 쿠폰 보는 중": "Viewing wish coupons",
    "학습 화면": "Learning screen",
    "화면 꺼짐": "Screen off",
    "🔊 다시 듣기": "🔊 Play again",
    "정말 잘했어! 칭찬 도장 쾅!": "Great job! Praise stamp!",
    "도래가 먼저 달려왔어요": "Dorae ran over first",
    "도래가 부모님 목소리를 가져왔어요": "Dorae brought a voice message from Mom or Dad",
    "부모님 칭찬": "Praise from Mom or Dad",
    "부모님 호출": "Call from Mom or Dad",
    "💌 음성 메시지": "💌 Voice message",
    "📣 부모님 호출": "📣 From Mom or Dad",
    "🎉 칭찬 도장": "🎉 Praise stamp",
    "참 잘했어요!": "Great job!",
    "좋아! 고마워 ❤️": "Yay! Thank you ❤️",
    "알겠어요!": "Okay!",
    "🏅 부모님 칭찬 도장": "🏅 Praise stamp from Mom or Dad",
    "확인 결과를 받지 못했어요. 태블릿 인터넷을 확인하고 다시 눌러 주세요": "Couldn’t get the check result. Check the tablet’s internet and tap again",
    "너무 가까워요! 한 걸음 뒤로 물러나 볼까요?": "Too close! Shall we take one step back?",
    "카메라를 허용해야 눈 보호가 동작해요. 사진은 저장하거나 보내지 않아요.": "Eye protection works when the camera is allowed. Photos are never saved or sent.",
    "민트": "Mint",
    "하늘": "Sky",
    "라벤더": "Lavender",
    "크림": "Cream",
    "피치": "Peach",
    "화이트": "White",
    "업데이트가 필요해요": "Update required",
    "지금 버전은 더 이상 사용할 수 없어요. 새 버전으로 업데이트한 뒤 다시 열어 주세요.": "This version is no longer supported. Please update to the new version and open again.",
    "지금 업데이트": "Update now",
    "업데이트하는 중…": "Updating…",
    "새 버전을 내려받아 설치해요. 잠시만 기다려 주세요.": "Downloading and installing the new version. Please wait a moment.",
    "업데이트 주소를 찾지 못했어요. 부모님께 알려 주세요.": "Couldn’t find the update address. Please tell Mom or Dad.",
    "내려받기 화면을 열어요…": "Opening the download screen…",
    "알 수 없는 오류": "Unknown error",
    "3번 연속 틀려서 10초 동안 잠시 쉬어요. (취소하면 나갈 수 있어요)": "3 wrong tries in a row — taking a 10-second break. (Cancel to leave)",
    "외부 앱 학습 완료! 학습 2회를 채워 별 1개와 유튜브 보상 1회를 받았어요 ⭐": "External app learning complete! You did 2 learning sessions and got 1 star and 1 YouTube reward ⭐",
    "외부 앱 학습 완료! 유튜브 보상 1회가 채워졌어요 (오늘 별은 다 모았어요)": "External app learning complete! 1 YouTube reward filled (you collected all of today’s stars)",
    "안드로이드 태블릿에서는 실제 앱이 바로 열립니다.": "On an Android tablet, the real app opens right away.",
    "4자리 PIN": "4-digit PIN",
    "산수 문제": "Math quiz",
    "산수 문제(기본)": "Math quiz (default)",
    "앱 자체 4자리 PIN": "Built-in 4-digit PIN",
    "지문": "fingerprint",
    "사용 시간 제한이 꺼져 있어요": "Screen time limit is off",
    "켜 두면 정한 시간마다 잠겨요.": "Turn it on to lock at the times you set.",
    "시작과 끝 시각이 같아요": "Start and end times are the same",
    "두 시각을 다르게 정해 주세요.": "Please set two different times.",
    "지금 잠금 시간이에요": "It’s lock time now",
    "지금은 잠금을 풀었어요": "The lock is unlocked for now",
    "보호자 확인으로 이번 잠금만 풀려 있어요.": "Unlocked just for this lock time by a parent check.",
    "지금은 잠금 시간이 아니에요": "It’s not lock time now",
    "사용 시간 제한이 꺼져 있어요. 켜면 정한 시간에 홈·학습·보상이 잠겨요.": "The screen time limit is off. When on, Home, learning, and rewards lock at the times you set.",
    "사용 시간 제한을 껐어요.": "Screen time limit turned off.",
    "시작과 끝 시각을 다르게 정해 주세요.": "Please set different start and end times.",
    "별별 탐험대가 앱 사용시간을 확인하도록 권한을 한 번 켜 주세요.": "Please turn on the permission once so Byeol Explorers can check app usage time.",
    "권한 필요": "Permission needed",
    "측정 권한 켜기": "Turn on usage access",
    "한글·수학 등 연결한 학습 앱을 열고, 공부한 뒤 돌아오세요.": "Open a linked learning app such as Hangul or Math, study, and come back.",
    "학습 앱을 열어 주세요": "Open a learning app",
    "외부 앱": "External app",
    "별 적립 완료": "Stars added",
    "유튜브 보상 적립 중…": "Adding YouTube reward…",
    "별 적립 중…": "Adding stars…",
    "사용 기록 접근 설정을 열지 못했어요.": "Couldn’t open the usage access settings.",
    "Play 스토어": "Play Store",
    "계산기": "Calculator",
    "갤러리": "Gallery",
    "시계": "Clock",
    "생년월일을 넣으면 만 나이·개월과 난이도가 자동으로 맞춰져요": "Enter the birthday and the age in years and months, plus the level, are set automatically.",
    "매일": "Every day",
    "요일": "day(s) of the week",
    "소원 쿠폰": "Wish coupons",
    "사용 리포트": "Usage report",
    "시간 제한": "Screen time limit",
    "제한 시작 시각": "Limit start time",
    "제한 끝 시각": "Limit end time",
    "태블릿 화면 잠금": "Tablet screen lock",
    "유튜브 시간": "YouTube time",
    "유튜브 하루 횟수": "YouTube daily sessions",
    "유튜브 종료 동작": "YouTube end action",
    "보상 조건": "Reward rule",
    "하루 별 상한": "Daily star cap",
    "오늘만 연장": "Today’s bonus",
    "화면 끄기": "Screen off",
    "눈 보호": "Eye protection",
    "태블릿 배경": "Tablet background",
    "소리 크기": "Volume limit",
    "설치 차단": "Installs blocked",
    "앱 숨기기": "Hidden apps",
    "앱 칸 연결": "App tile links",
    "목소리": "Voice",
    "목소리 한마디": "Voice message",
    "약속 쿠폰": "Promise coupons",
    "이번 주 소원 후보": "This week’s wish candidates",
    "알림 구독": "Notification subscription",
    "태블릿 잠금 방식": "Tablet lock method",
    "지문으로 열기": "Fingerprint unlock",
    "태블릿 PIN 초기화": "Tablet PIN reset",
    "배터리 알림 기준": "Low battery alert level",
    "로그인이 만료되어 서버에 보내지 못했어요. 다시 로그인한 뒤 저장해 주세요.": "Your sign-in expired, so it couldn’t be saved to the server. Please sign in again and save.",
    "서버가 저장을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.": "The server didn’t accept the save. Please try again shortly.",
    "인터넷이 끊겨 서버에 보내지 못했어요. 연결을 확인한 뒤 다시 저장해 주세요.": "No internet connection, so it couldn’t be sent to the server. Check your connection and save again.",
    "최신 설정을 확인하는 중…": "Checking the latest settings…",
    "저장했어요 · 태블릿이 10초 안에 받아 가요": "Saved · the tablet picks it up within 10 seconds",
    "로그인이 만료됐어요. 다시 로그인한 뒤 저장해 주세요.": "Your sign-in has expired. Please sign in again and save.",
    "아직 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.": "Couldn’t save yet. Please tap again shortly.",
    "저장하지 않은 변경을 버렸어요. 태블릿에 저장된 값으로 돌아가요.": "Discarded unsaved changes. Going back to the values saved on the tablet.",
    "저장하지 않은 변경을 버리고 태블릿에 저장된 값으로 돌아갔어요.": "Discarded unsaved changes and returned to the values saved on the tablet.",
    "개발자 테스트 권한이 활성화됐어요. 실제 구독이나 결제 상태는 아닙니다.": "Developer test access is on. This is not a real subscription or payment status.",
    "무기한": "Unlimited",
    "테스트 권한 적용됨 · 이 브라우저/기기에서만 유효 · 7일 후 자동 만료": "Test access applied · valid only in this browser/device · expires automatically in 7 days",
    "계정 정보를 읽지 못했어요": "Couldn’t read the account info",
    "로그인이 만료됐어요": "Your sign-in has expired",
    "함께 소원": "Together wish",
    "카카오": "Kakao",
    "이메일": "Email",
    "로그인 계정": "Signed-in account",
    "부모님 폰과 기록 맞추기": "Sync records with the parent phone",
    "시간 제한 적용 안 됨": "Time limit not applied",
    "설치 허용": "Installs allowed",
    "아직 저장하지 않았어요": "Not saved yet",
    "지금 잠금": "Locked now",
    "잠금 없음": "Not locked",
    "유튜브 키즈 횟수 제한을 없앴어요": "Removed the YouTube Kids daily limit",
    "이 브라우저에서는 녹음을 지원하지 않아요. 최신 Safari나 Chrome에서 열어 주세요.": "Recording isn’t supported in this browser. Please open it in the latest Safari or Chrome.",
    "마이크 권한을 기다리는 중…": "Waiting for microphone permission…",
    "녹음 중 문제가 생겼어요. 다시 시도해 주세요.": "Something went wrong while recording. Please try again.",
    "녹음된 소리가 없어요. 마이크 권한을 확인해 주세요.": "No sound was recorded. Please check microphone permission.",
    "녹음이 너무 길어요. 5초 안으로 다시 해 주세요.": "The recording is too long. Please keep it under 5 seconds.",
    "음성 메시지": "Voice message",
    "녹음 파일을 읽지 못했어요.": "Couldn’t read the recording file.",
    "녹음 중… 5초 뒤 자동으로 멈춰요.": "Recording… stops automatically after 5 seconds.",
    "마이크 권한을 허용한 뒤 다시 눌러 주세요.": "Allow microphone permission, then tap again.",
    "미리 듣기를 시작하지 못했어요. 다시 눌러 주세요.": "Couldn’t start the preview. Please tap again.",
    "미리 듣기를 시작하지 못했어요.": "Couldn’t start the preview.",
    "아직 정한 약속이 없어요. 아래 새 약속 만들기에서 첫 약속을 만들어 주세요.": "No promises set yet. Create your first promise in New promise below.",
    "아직 연 약속이 없어요.": "No promises opened yet.",
    "약속 기록을 지웠어요": "Promise record deleted",
    "태블릿에 저장하는 중…": "Saving to the tablet…",
    "로그인이 만료됐어요. 다시 로그인한 뒤 바꿔 주세요.": "Your sign-in has expired. Please sign in again and try again.",
    "저장하지 못했어요. 다시 눌러 주세요.": "Couldn’t save. Please tap again.",
    "태블릿의 보호자 4자리 PIN을 초기화할까요?\n\n태블릿이 동기화되면 PIN이 지워지고 산수 문제(기본)로 돌아갑니다.": "Reset the tablet’s parent 4-digit PIN?\n\nWhen the tablet syncs, the PIN is cleared and it goes back to a math quiz (default).",
    "태블릿이 새 버전을 확인하는 중이에요…": "The tablet is checking for a new version…",
    "태블릿에 설치하는 중이에요… 확인 창 없이 설치해요": "Installing on the tablet… installs without a confirmation window",
    "태블릿 화면에서 설치를 한 번만 확인해 주세요": "Please confirm the install once on the tablet screen",
    "태블릿에서 ‘알 수 없는 앱 설치’를 허용해 주세요": "Please allow “Install unknown apps” on the tablet",
    "태블릿이 이미 업데이트를 진행하고 있어요": "The tablet is already updating",
    "업데이트에 실패했어요. 다시 시도해 주세요.": "Update failed. Please try again.",
    "버전 확인 전": "Version not checked yet",
    "설치하는 중…": "Installing…",
    "확인 중…": "Checking…",
    "최신 버전이에요": "Up to date",
    "태블릿 자동 업데이트 실행": "Run tablet auto update",
    "거리 좋아요": "Good distance",
    "다른 앱 사용 중": "Using another app",
    "다른 앱을 보는 동안은 잠시 쉬어요": "Pausing while another app is open",
    "별별탐험대 화면이라 재지 않아요": "Not measuring on the Byeol Explorers screen",
    "학습 앱 화면에서만 거리를 재요": "Distance is measured only on learning app screens",
    "꺼져 있어요. 켜면 태블릿이 화면과의 거리를 살펴봐요.": "Off. When on, the tablet checks the distance from the screen.",
    "태블릿에서 눈 보호를 껐어요. 켜면 다시 살펴봐요.": "Eye protection is off on the tablet. Turn it on to check again.",
    "태블릿이 오랫동안 상태를 알리지 않았어요. 태블릿이 켜져 있고 인터넷이 되는지 확인해 주세요.": "The tablet hasn’t reported for a long time. Check that it’s on and connected to the internet.",
    "상태 확인 불가": "Status unknown",
    "태블릿에서 눈 보호가 멈춰 있어요. 태블릿 > 보호자 > 기기 설정 > 눈 보호에서 다시 켜 주세요.": "Eye protection is stopped on the tablet. Turn it on again in Tablet > Guardian > Device settings > Eye protection.",
    "지금 가까워요": "Too close now",
    "연결한 학습 앱·영상 화면에서 거리를 살펴보고 있어요. 사진은 저장하지 않아요.": "Checking distance on linked learning and video app screens. Photos are never saved.",
    "화이트 파스텔": "White pastel",
    "오늘은 연장하지 않았어요.": "Not extended today.",
    "녹음 있음": "Recording saved",
    "배터리 알 수 없음": "Battery unknown",
    "충전이 필요해요": "Needs charging",
    "오프라인이거나 오래된 값이라 지금 잔량과 충전 중 여부는 알 수 없어요.": "The tablet is offline or the value is old, so the current battery level and charging state are unknown.",
    "설치된 앱 관리": "Installed apps",
    "앱": "apps",
    "불러오는 중…": "Loading…",
    "아직 태블릿이 동기화하지 않았어요. 태블릿을 켜 두면 이어져요.": "The tablet hasn’t synced yet. Keep it on and it will connect.",
    "불러오지 못했어요 (인터넷을 확인해 주세요).": "Couldn’t load (check your internet connection).",
    "다른 보호자가 먼저 바꾼 항목이라 저장하지 않았어요.": "Another parent changed these items first, so they weren’t saved.",
    "이 로그인이 아직 준비되지 않았어요. 잠시 뒤 다시 시도해 주세요.": "This sign-in isn’t ready yet. Please try again shortly.",
    "내가 엄마인지 아빠인지 골라 주세요.": "Please choose whether you are Mom or Dad.",
    "가족 연결 코드 8자리를 넣어 주세요.": "Please enter the 8-digit family link code.",
    "연결하는 중…": "Connecting…",
    "코드가 맞지 않거나 만료됐어요. 태블릿의 8자리를 다시 확인해 주세요.": "The code is wrong or expired. Please check the 8 digits on the tablet again.",
    "엄마/아빠를 골라 주세요.": "Please choose Mom or Dad.",
    "연결하지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn’t connect. Please try again shortly.",
    "연결하지 못했어요. 코드를 확인하고 다시 해 주세요.": "Couldn’t connect. Check the code and try again.",
    "이 폰으로 잠금화면 알림이 와요": "Lock-screen alerts go to this phone",
    "잠금화면 알림을 꼈어요": "Lock-screen alerts are off",
    "태블릿 설정을 아직 받지 못했어요. 잠시 뒤 다시 눌러 주세요.": "Haven’t received the tablet settings yet. Please tap again shortly.",
    "알림을 켜는 중…": "Turning on notifications…",
    "알림을 허용하지 않았어요. 아이폰 설정 > 알림 > 별별 탐험대에서 허용해 주세요.": "Notifications weren’t allowed. Allow them in iPhone Settings > Notifications > Byeol Explorers.",
    "이 브라우저는 잠금화면 알림을 지원하지 않아요.": "This browser doesn’t support lock-screen notifications.",
    "알림을 켜지 못했어요. 홈 화면에 추가한 앱에서 다시 해 주세요.": "Couldn’t turn on notifications. Please try again from the app added to your Home screen.",
    "잠금화면 알림을 끄는 중…": "Turning off lock-screen notifications…",
    "끄지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn’t turn off. Please try again shortly.",
    "로그인한 뒤에 보낼 수 있어요.": "You can send after signing in.",
    "테스트 알림을 보내는 중…": "Sending a test notification…",
    "테스트 알림": "Test notification",
    "이 알림이 잠금화면에 보이면 설정이 끝났어요!": "If this notification shows on the lock screen, setup is complete!",
    "테스트 알림을 보냈어요. 잠금화면을 확인해 주세요.": "Test notification sent. Please check your lock screen.",
    "아직 알림 구독이 없어요. [알림 켜기]를 먼저 눌러 주세요.": "No notification subscription yet. Please press [Turn on notifications] first.",
    "보내지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn’t send. Please try again shortly.",
    "아이폰에서는 홈 화면에 추가한 앱에서만 알림이 와요. 사파리 공유 → 홈 화면에 추가 후 열어 주세요.": "On iPhone, notifications arrive only in the app added to your Home screen. In Safari, tap Share → Add to Home Screen, then open it.",
    "저장했어요": "Saved",
    "하루 횟수 제한을 풀었어요": "Removed the daily limit",
    "시간이 끝나면 잠금 화면으로 바꿨어요": "Changed: when time is up, go to the lock screen",
    "시간이 끝나면 공부방으로만 돌아가게 했어요": "Changed: when time is up, return only to the study room",
    "시간이 끝나면 화면을 끄게 했어요": "Changed: when time is up, turn off the screen",
    "시간 제한을 껐어요": "Screen time limit turned off",
    "시간 제한을 켰어요": "Screen time limit turned on",
    "잠금 해제를 저장했어요 · 태블릿이 다시 연결되면 풀려요": "Unlock saved · it unlocks when the tablet reconnects",
    "잠금 설정을 저장했어요 · 태블릿이 다시 연결되면 잠겨요": "Lock saved · it locks when the tablet reconnects",
    "잠금을 풀었어요": "Unlocked",
    "지금 태블릿을 잠갔어요": "Locked the tablet now",
    "화면 끄기를 저장했어요 · 태블릿이 2분 안에 연결되면 전달돼요": "Screen off saved · delivered if the tablet connects within 2 minutes",
    "태블릿 화면을 껐어요": "Turned off the tablet screen",
    "화면 끄기 요청을 보냈어요 · 태블릿 확인을 기다리는 중": "Screen-off request sent · Waiting for the tablet to confirm",
    "요청 보냄 · 태블릿 확인 대기 중…": "Request sent · Waiting for the tablet to confirm…",
    "태블릿 화면 끔 확인": "Confirmed · tablet screen turned off",
    "화면 끄기 실패 · 다시 눌러 주세요": "Screen off failed · Please tap again",
    "이 태블릿에서는 화면을 끌 수 없어요": "Screen off isn’t available on this tablet",
    "응답 없음 · 다시 눌러 주세요": "No response · Please tap again",
    "태블릿에 업데이트 확인을 보냈어요": "Sent an update check to the tablet",
    "태블릿에 자동 업데이트를 보냈어요": "Sent the auto update to the tablet",
    "잠금 시작 시각을 바꿨어요": "Changed the lock start time",
    "잠금 끝 시각을 바꿨어요": "Changed the lock end time",
    "호출을 저장했어요 · 태블릿이 다시 연결되면 전달돼요": "Call saved · delivered when the tablet reconnects",
    "호출을 태블릿으로 보냈어요": "Sent the call to the tablet",
    "칭찬 도장을 저장했어요 · 태블릿이 다시 연결되면 전달돼요": "Praise stamp saved · delivered when the tablet reconnects",
    "칭찬 도장을 보냈어요": "Sent the praise stamp",
    "음성 메시지를 저장했어요 · 태블릿이 다시 연결되면 전달돼요": "Voice message saved · delivered when the tablet reconnects",
    "음성 메시지를 보냈어요": "Sent the voice message",
    "편의점에서 간식 하나 직접 고르기": "Pick one snack at the convenience store",
    "거실에 이불 텐트를 만들고 함께 놀기": "Build a blanket tent in the living room and play together",
    "자기 전에 그림책 3권 더 읽기": "Read 3 more picture books before bed",
    "주말에 놀이터에서 30분 더 놀기": "Play 30 more minutes at the playground on the weekend",
    "부모님과 보드게임 한 판 하기": "Play one board game with Mom or Dad",
    "주말 저녁 메뉴 직접 정하기": "Pick the weekend dinner menu yourself",
    "간식 직접 고르기": "Pick a snack",
    "이불 텐트 놀이": "Blanket tent play",
    "그림책 더 읽기": "More picture books",
    "놀이터 더 놀기": "More playground time",
    "가족 보드게임": "Family board game",
    "저녁 메뉴 고르기": "Pick dinner menu",
    "로그인하면 이 메뉴를 쓸 수 있어요.": "Sign in to use this menu.",
    "Face ID / 지문 + 4자리 PIN": "Face ID / fingerprint + 4-digit PIN",
    "Face ID / 지문과 4자리 PIN": "Face ID / fingerprint and 4-digit PIN",
    "저장하지 못했어요": "Couldn’t save",
    "별별 탐험대 부모님": "Byeol Explorers Parent",
    "이 브라우저에서는 생체인증을 쓸 수 없어요. 4자리 PIN으로 열어 주세요.": "Biometric sign-in isn’t available in this browser. Please open with the 4-digit PIN.",
    "생체인증을 시작하지 못했어요. 4자리 PIN으로 열어 주세요.": "Couldn’t start biometric sign-in. Please open with the 4-digit PIN.",
    "생체인증을 마치지 못했어요. 4자리 PIN으로 열어 주세요.": "Couldn’t finish biometric sign-in. Please open with the 4-digit PIN.",
    "지금 잠갔어요. 잠금을 풀어 주세요.": "Locked now. Please unlock.",
    "다시 잠갔어요. 잠금을 풀어 주세요.": "Locked again. Please unlock.",
    "소리 크기 제한을 풀었어요": "Removed the volume limit",
    "확인 요청": "Check request",
    "반려했어요 · 별 없이 태블릿에서 다시 도전해요": "Declined · they can try again on the tablet without a star",
    "오늘도 연장하지 않았어요.": "Not extended today.",
    "태블릿이 꺼져 있어요": "The tablet is off",
    "오늘 사용 기록 없음": "No usage record today",
    "앱을 찾지 못했어요": "App not found",
    "로그인 응답이 비어 있어요": "The sign-in response was empty",
    "이메일과 비밀번호를 넣어 주세요": "Please enter your email and password",
    "비밀번호는 6자 이상으로 정해 주세요": "Please set a password of at least 6 characters",
    "브라우저에서만 로그인할 수 있어요": "Sign-in is available only in the browser",
    "새 비밀번호는 8자 이상이어야 해요": "The new password must be at least 8 characters",
    "세션을 이어 가지 못했어요": "Couldn’t continue the session",
    "세션이 없어요": "No session",
    "부모님이 지금은 쉬는 시간으로 정했어요.": "Mom or Dad set this as break time now.",
    "자는 시간이에요. 부모님이 정한 시간에 다시 열려요.": "It’s bedtime. It opens again at the time Mom or Dad set.",
    "지금은 쉬는 시간이야": "It’s break time now",
    "부모님이 지금은 쉬는 시간으로 정했어요": "Mom or Dad set this as break time now",
    "부모님 폰에서 다시 열어 줄 수 있어요": "Mom or Dad can reopen it from the parent phone",
    "이메일 또는 비밀번호가 맞지 않아요.": "Email or password doesn’t match.",
    "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn’t sign in. Please try again shortly.",
    "코드를 아직 만들지 못했어요. 로그인을 확인해 주세요.": "Couldn’t create the code yet. Please check your sign-in.",
    "제한 없음": "No limit",
    "🌠 별의 소원 카드": "🌠 Star wish cards",
    "마음에 드는 카드를 한 번 누르면 이번 주 소원으로 바로 정해져요!": "Tap a card you like once, and it becomes this week’s wish right away!",
    "카드를 한 번 누르면 바로 정해져요!": "Tap a card once to choose it!",
    "새싹 탐험가": "Sprout Explorer",
    "꼬마 탐험가": "Little Explorer",
    "은하계 대장": "Galaxy Captain",
    "전설의 탐험대": "Legendary Crew",
    "한글 구조 작전": "Hangul Rescue Mission",
    "한글 별에서 새로운 학습 한 강을 완료해요": "Complete one new lesson on the Hangul star",
    "숫자 탐험 작전": "Number Adventure",
    "수학 별에서 새로운 학습 한 강을 완료해요": "Complete one new lesson on the Math star",
    "별빛 지도 정리": "Starlight map tidy",
    "모은 별을 별 지도에 한 개 붙여요": "Place one collected star on the star map",
    "영어 탐험 작전": "English Adventure",
    "영어 별에서 새로운 학습 한 강을 완료해요": "Complete one new lesson on the English star",
    "완성!": "Done!",
    "다음": "Next",
    "이전": "Previous",
    "미리보기": "Preview",
    "사용 중": "In use",
    "변신하기": "Transform",
    "변신 자동차": "Transforming car",
    "장비 빼기": "Remove gear",
    "정비소": "Service shop",
    "내 차": "My car",
    "도감": "Collection",
    "부품을 골라 차에 붙여 보세요": "Pick a part and put it on your car",
    "미리보기 취소": "Cancel preview",
    "완성! 🎉 멋진 내 차가 완성됐어요": "All done! 🎉 Your cool car is complete",
    "1단계 순찰차로 돌아왔어요. 부품을 골라 붙여 보세요.": "Back to the step 1 patrol car. Pick parts and put them on.",
    "처음 상태로 돌아왔어요.": "Back to the starting state.",
    "최고 칭호예요! 정말 대단해요 🎉": "You have the top title! Amazing 🎉",
    "우와! 시간이 다 됐어요! 다 했으면 다 했어요를 눌러요!": "Wow! Time is up! When you’re done, press All done!",
    "부모님께 확인 요청!": "Asking Mom or Dad to check!",
    "부모님께 확인을 부탁했어요! 오늘 미션을 다 하면 별을 받아요.": "Asked Mom or Dad to check! Finish all of today’s missions and you get a star.",
    "🪥 생활 미션 확인해 주세요": "🪥 Please check the daily mission",
    "아직 못 만난 친구": "Friend not met yet",
    "아직 안 만난 친구": "Friend not met yet",
    "내 차고에 들어왔어요!": "It’s in your garage!",
    "도감에 들어왔어요!": "It’s in your collection!",
    "도감을 다 모았어요!": "You collected the whole book!",
    "도감을 다 모았어요 🎉": "You collected the whole book 🎉",
    "캡슐이 통통…": "Shaking the capsule…",
    "도감을 다 모았어요! 정말 대단해요 🎉": "You collected the whole book! Amazing 🎉",
    "캡슐 티켓이 모자라요! 미션 보물상자에서 모아요 🎟️": "Not enough capsule tickets! Collect them from mission treasure chests 🎟️",
    "캡슐 티켓이 모자라요. 오늘·이번 주 미션을 다 채워서 보물상자를 열어 봐요!": "Not enough capsule tickets. Finish today’s and this week’s missions to open treasure chests!",
    "내 레벨과 칭호": "My level and title",
    "별을 모아 칭호를 올려 봐요!": "Collect stars to raise your title!",
    "도감 닫기": "Close collection",
    "도감 ›": "Collection ›",
    "별별 도감 열기": "Open Byeol collection",
    "도감 종류": "Collection type",
    "🎯 오늘의 미션": "🎯 Today’s missions",
    "🌈 이번 주 미션": "🌈 This week’s missions",
    "🪥 생활 출동 미션": "🪥 Daily missions",
    "🎁 캡슐 뽑기": "🎁 Capsule draw",
    "📖 별별 도감": "📖 Byeol collection",
    "그만하기": "Stop",
    "계속하기": "Continue",
    "처음부터": "Start over",
    "부모님이 다시 해 보자고 했어요": "Mom or Dad asked to try again",
    "다 했어요! ⭐": "All done! ⭐",
    "보기": "Show",
    "숨기기": "Hide",
    "아이 화면에서 감췄어요": "Hidden from the child’s screen",
    "아이 화면에 다시 보이게 했어요": "Shown on the child’s screen again",
    "다른 앱": "Another app"
  };
  for (var _tk9 in TEXT_EN_EXTRA9) TEXT_EN[_tk9] = TEXT_EN_EXTRA9[_tk9];

  var PATTERNS_EXTRA9 = [
/* ── 2026-12-22 · 웹 EN 잔여 정리 (index · kid 화면) ── */
[/^(\d+)월 (\d+)일 ~ (\d+)월 (\d+)일$/, function (m) { return MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]) + ' – ' + MON_EN[Number(m[3]) - 1] + ' ' + Number(m[4]); }],
[/^만 (\d+)세 \((\d+)개월\)$/, function (m) { return m[1] + ' years old (' + m[2] + ' months)'; }],
[/^만 (\d+)세$/, function (m) { return m[1] + ' years old'; }],
[/^만 (\d+)세 \((\d+)개월\) · (.+) 난이도로 시작해요\.$/, function (m) { return m[1] + ' years old (' + m[2] + ' months) · Starting at ' + p9_tr(m[3]) + ' level.'; }],
[/^만 (\d+)세 \((\d+)개월\) · (.+) 난이도$/, function (m) { return m[1] + ' years old (' + m[2] + ' months) · ' + p9_tr(m[3]) + ' level'; }],
[/^만 (\d+)세 · 생년월일을 넣으면 개월까지 자동으로 맞춰요$/, function (m) { return m[1] + ' years old · Enter the birthday to set months automatically'; }],
[/^(.+) 난이도로 시작해요\.$/, function (m) { return 'Starting at ' + p9_tr(m[1]) + ' level.'; }],
[/^부모님이 약속 쿠폰을 반려했어요\. 소원 쿠폰 (\d+)장을 돌려받았어요!$/, function (m) { return 'Mom or Dad declined the promise coupon. You got ' + m[1] + ' wish coupon' + (m[1] === '1' ? '' : 's') + ' back!'; }],
[/^↩️ 부모님이 반려한 쿠폰 (\d+)장을 돌려받았어요!$/, function (m) { return '↩️ You got back ' + m[1] + ' coupon' + (m[1] === '1' ? '' : 's') + ' declined by Mom or Dad!'; }],
[/^(.+) 오늘도 최고!$/, function (m) { return 'You’re the best today, ' + p9_voc(m[1]) + '!'; }],
[/^이번 주 소원 · (.+)$/, function (m) { return 'This week’s wish · ' + p9_tr(m[1]); }],
[/^(.+)가 "(.+)" 소원을 이뤘어요\. 확인해 주세요!$/, function (m) { return p9_child(m[1]) + '’s wish “' + m[2] + '” came true. Please check!'; }],
[/^별 지도를 다 채워 "(.+)" 소원을 부모님께 전했어요!$/, function (m) { return 'You filled the whole star map and sent your wish “' + m[1] + '” to Mom and Dad!'; }],
[/^안녕, (.+)!$/, function (m) { return 'Hi, ' + p9_voc(m[1]) + '!'; }],
[/^이번 주는 (.+) · (.+)을 집중해서 만나 볼까\?$/, function (m) { return 'This week, shall we focus on ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]) + '?'; }],
[/^이번 주 (\d+)월 (\d+)일 ~ (\d+)월 (\d+)일( · 보호자가 골랐어요| · 보호자가 직접 골랐어요| · 주차에 맞춰 자동으로 골랐어요)?$/, function (m) {
    var r = MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]) + ' – ' + MON_EN[Number(m[3]) - 1] + ' ' + Number(m[4]);
    var tail = '';
    if (m[5]) tail = (m[5].indexOf('자동') >= 0) ? ' · Picked automatically for this week' : ' · Chosen by a parent';
    return 'This week ' + r + tail;
  }],
[/^(.+) (\d+)강 (오늘 완료|시작하기)$/, function (m) { return p9_tr(m[1]) + ' · Lesson ' + m[2] + ' · ' + (m[3] === '오늘 완료' ? 'Done today' : 'Start'); }],
[/^(.+) · (\d+)강 · ⭐(.+)$/, function (m) { return p9_tr(m[1]) + ' · Lesson ' + m[2] + ' · ⭐' + p9_tr(m[3]); }],
[/^(\d+) \/ (\d+)칸$/, function (m) { return m[1] + ' / ' + m[2] + ' spots'; }],
[/^학습 2회를 채우면 별 1개를 받아요 \(오늘 (.+)\)$/, function (m) { return 'Complete 2 learning sessions to get 1 star (today ' + p9_tr(m[1]) + ')'; }],
[/^별 지도 (\d+) \/ (\d+)칸 ·$/, function (m) { return 'Star map ' + m[1] + ' / ' + m[2] + ' ·'; }],
[/^🎁 선물 (\d+)개 ·$/, function (m) { return '🎁 Gifts ' + m[1] + ' ·'; }],
[/^소원 쿠폰까지 (\d+)개$/, function (m) { return m[1] + ' more to a wish coupon'; }],
[/^(.+) · 연결된 앱 없음$/, function (m) { return p9_tr(m[1]) + ' · No app connected'; }],
[/^(.+) · (.+) 열기$/, function (m) { return p9_tr(m[1]) + ' · Open ' + p9_tr(m[2]); }],
[/^(\d+) \/ (\d+)분$/, function (m) { return m[1] + ' / ' + m[2] + ' min'; }],
[/^(.+) 학습 보상은 이미 받았어요\.$/, function (m) { return p9_tr(m[1]) + ' learning reward was already received.'; }],
[/^(.+) (\d+)분을 마쳤어요\. 오늘 모을 수 있는 별은 다 모았지만 유튜브 보상은 채워 드려요!$/, function (m) { return p9_tr(m[1]) + ' — you finished ' + m[2] + ' minutes. You’ve collected all the stars available today, but your YouTube reward is still filled!'; }],
[/^(.+)에서 실제 화면 사용 (\d+)분을 확인했어요\. 별을 드리고 있어요!$/, function (m) { return 'We checked ' + m[2] + ' minutes of real screen use in ' + p9_tr(m[1]) + '. Giving you stars!'; }],
[/^(.+) 사용시간을 측정하고 있어요\. 앱을 켜 둔 채로 다른 일을 하면 시간이 쌓이지 않아요\.$/, function (m) { return 'Measuring screen time in ' + p9_tr(m[1]) + '. Time doesn’t count if you leave the app open while doing something else.'; }],
[/^(\d+)분 학습 후 돌아오기$/, function (m) { return 'Come back after ' + m[1] + ' min of learning'; }],
[/^(\d+)분 학습 시간이 아직 확인되지 않았어요\.$/, function (m) { return m[1] + ' minutes of learning hasn’t been confirmed yet.'; }],
[/^외부 앱 학습 완료! 학습 (\d+)\/2 — 한 번 더 하면 별 1개예요 ⭐$/, function (m) { return 'External app learning complete! Learning ' + m[1] + '/2 — one more time earns 1 star ⭐'; }],
[/^(.+) 실행 중\.\.\.$/, function (m) { return 'Opening ' + p9_tr(m[1]) + '...'; }],
[/^(.+) 칸에 열 앱을 연결해 주세요\. 보호자 탭에서 고를 수 있어요\.$/, function (m) { return 'Connect an app to the ' + p9_tr(m[1]) + ' tile. You can choose in the Parent tab.'; }],
[/^(.+) 앱을 열지 못했어요$/, function (m) { return 'Couldn’t open ' + p9_tr(m[1]); }],
[/^태블릿에 (.+) 앱이 설치되어 있는지 확인해 주세요\. 보호자 탭 > 앱 연결에서 이 칸에 다른 앱을 연결할 수도 있어요\.$/, function (m) { return 'Check whether ' + p9_tr(m[1]) + ' is installed on the tablet. You can also connect another app to this tile in Parent tab > App links.'; }],
[/^태블릿에 (.+) 앱이 설치되어 있는지 확인해 주세요\. 보호자 탭 > 앱 연결에서 이 칸에 연결할 수도 있어요\. \(보상은 그대로 남아 있어요\)$/, function (m) { return 'Check whether ' + p9_tr(m[1]) + ' is installed on the tablet. You can also connect it to this tile in Parent tab > App links. (Your reward stays.)'; }],
[/^🎬 유튜브 키즈가 열렸어요! (\d+)분 동안 볼 수 있어요$/, function (m) { return '🎬 YouTube Kids is open! You can watch for ' + m[1] + ' minutes'; }],
[/^학습 (\d+)회를 마쳤어요! (\d+)분 동안 볼 수 있어요\.?$/, function (m) { return 'You finished ' + m[1] + ' learning sessions! You can watch for ' + m[2] + ' minutes.'; }],
[/^학습 (\d+)회 완료 시 (\d+)분 열려요 \(현재 (\d+)\/(\d+)\)$/, function (m) { return 'Opens for ' + m[2] + ' minutes after ' + m[1] + ' learning sessions (now ' + m[3] + '/' + m[4] + ')'; }],
[/^학습 (\d+)회 완료 시 열려요 \(현재 (\d+)\/(\d+)\)$/, function (m) { return 'Opens after ' + m[1] + ' learning sessions (now ' + m[2] + '/' + m[3] + ')'; }],
[/^(\d+)분을 다 봤어요\. 다음엔 학습 (\d+)회를 마치면 또 볼 수 있어요\.$/, function (m) { return 'You watched all ' + m[1] + ' minutes. Next time, finish ' + m[2] + ' learning sessions to watch again.'; }],
[/^(\d+)살에게 좋은 채널$/, function (m) { return 'Good channels for a ' + m[1] + '-year-old'; }],
[/^(.+)에게 좋은 채널$/, function (m) { return 'Good channels for ' + p9_tr(m[1]); }],
[/^이어서 열기 \((\d+)분 남음\)$/, function (m) { return 'Continue (' + m[1] + ' min left)'; }],
[/^유튜브 키즈 열기 \((\d+)분\)$/, function (m) { return 'Open YouTube Kids (' + m[1] + ' min)'; }],
[/^(.+) · (\d+)분 시작!$/, function (m) { return p9_tr(m[1]) + ' · Starting ' + m[2] + ' minutes!'; }],
[/^(.+) · 20분 시작!$/, function (m) { return p9_tr(m[1]) + ' · Starting 20 minutes!'; }],
[/^안드로이드 태블릿 앱에서는 (.+)가 바로 열려요\. 지금은 웹 미리보기라 화면만 보여 드려요\.$/, function (m) { return 'In the Android tablet app, ' + p9_tr(m[1]) + ' opens right away. This is a web preview, so you only see the screen.'; }],
[/^(.+) 이십 분 시작! 시간이 다 되면 알려 줄게\.$/, function (m) { return p9_tr(m[1]) + ' — 20 minutes, starting now! I’ll tell you when time is up.'; }],
[/^(.+) 연결했어요 ✓$/, function (m) { return p9_tr(m[1]) + ' connected ✓'; }],
[/^(.+) 칸에 (.+) 연결했어요\.$/, function (m) { return 'Connected ' + p9_tr(m[2]) + ' to the ' + p9_tr(m[1]) + ' tile.'; }],
[/^(.+) 연결하기$/, function (m) { return 'Connect ' + p9_tr(m[1]); }],
[/^(.+) 칸 연결을 해제했어요\.$/, function (m) { return 'Disconnected the ' + p9_tr(m[1]) + ' tile.'; }],
[/^(\d+) \/ (\d+)칸 연결$/, function (m) { return m[1] + ' / ' + m[2] + ' tiles connected'; }],
[/^(.+)의 별 선물이 도착했어!$/, function (m) { return 'A star gift from ' + p9_role(m[1]) + ' arrived!'; }],
[/^별 (\d+)개가 들어 있어요(?: · (.+))?$/, function (m) { return 'It has ' + m[1] + ' star' + (m[1] === '1' ? '' : 's') + (m[2] ? ' · ' + m[2] : ''); }],
[/^(.+) · 🎁 선물 별 (\d+)개$/, function (m) { return p9_tr(m[1]) + ' · 🎁 Gift stars ' + m[2]; }],
[/^별 스티커 (\d+) 붙이기$/, function (m) { return 'Place star sticker ' + m[1]; }],
[/^⭐ (\d+)개(?: \(선물 (\d+)개\))?$/, function (m) { return '⭐ ' + m[1] + (m[2] ? ' (gift ' + m[2] + ')' : ''); }],
[/^(\d+)번 별자리 (별 있음|비어 있음)$/, function (m) { return 'Spot ' + m[1] + ' · ' + (m[2] === '별 있음' ? 'star placed' : 'empty'); }],
[/^별이 없어요! 퀴즈를 풀어 별을 모아 와요 ⭐ \((.+)\)$/, function (m) { return 'No stars! Solve quizzes to collect stars ⭐ (' + p9_tr(m[1]) + ')'; }],
[/^⭐ 별을 손가락으로 끌어다 (\d+)번 별자리에 놓아 봐요!$/, function (m) { return '⭐ Drag a star with your finger and place it on spot ' + m[1] + '!'; }],
[/^이미 붙인 칸이에요! 다음은 (\d+)번이에요 ⭐$/, function (m) { return 'That spot is already filled! Next is number ' + m[1] + ' ⭐'; }],
[/^(\d+)번 칸부터 차례로 붙여요! ⭐$/, function (m) { return 'Fill the spots in order, starting with ' + m[1] + ' ⭐'; }],
[/^쏙! (\d+)번 별자리에 붙었어요!$/, function (m) { return 'Pop! Placed on spot ' + m[1] + '!'; }],
[/^⭐ (\d+)개를 붙였어요!$/, function (m) { return '⭐ You placed ' + m[1] + ' stars!'; }],
[/^소원 쿠폰 (\d+)장을 다 모았어! 부모님께 알려 봐$/, function (m) { return 'You collected all ' + m[1] + ' wish coupons! Tell Mom or Dad'; }],
[/^지난번 약속은 받았어요 · (\d+) \/ (\d+)장 \((\d+)장 더\)$/, function (m) { return 'Last promise was accepted · ' + m[1] + ' / ' + m[2] + ' coupons (' + m[3] + ' more)'; }],
[/^소원 쿠폰 (\d+)장 중 (\d+)장 · (\d+)장 더 모으면 돼요$/, function (m) { return m[2] + ' of ' + m[1] + ' wish coupons · ' + m[3] + ' more to go'; }],
[/^소원 쿠폰이 (\d+)장 더 필요해요!$/, function (m) { return 'You need ' + m[1] + ' more wish coupon' + (m[1] === '1' ? '' : 's') + '!'; }],
[/^📣 부모님께 약속 쿠폰을 알렸어요! 소원 쿠폰 (\d+)장을 썼어요\.$/, function (m) { return '📣 Told Mom or Dad about the promise coupon! Used ' + m[1] + ' wish coupon' + (m[1] === '1' ? '' : 's') + '.'; }],
[/^(.+)가 "(.+)" 약속을 소원 쿠폰 (\d+)장으로 열었어요\. 확인해 주세요!$/, function (m) { return p9_child(m[1]) + '’s promise “' + m[2] + '” was opened with ' + m[3] + ' wish coupon' + (m[3] === '1' ? '' : 's') + '. Please check!'; }],
[/^(\d+)장 필요 · 지금 (\d+)장$/, function (m) { return 'Needs ' + m[1] + ' · you have ' + m[2]; }],
[/^(\d+)장 필요$/, function (m) { return 'Needs ' + m[1]; }],
[/^(.+)가 "(.+)" 소원을 열었어요\. 확인해 주세요!$/, function (m) { return p9_child(m[1]) + '’s wish “' + m[2] + '” is open. Please check!'; }],
[/^↩️ 소원을 취소하고 쿠폰 (\d+)장을 돌려줬어요\.$/, function (m) { return '↩️ Cancelled the wish and returned ' + m[1] + ' coupon' + (m[1] === '1' ? '' : 's') + '.'; }],
[/^(\d+)개 앱$/, function (m) { return m[1] + ' apps'; }],
[/^예시 (\d+)개$/, function (m) { return 'Examples: ' + m[1]; }],
[/^(.+) · 미리보기$/, function (m) { return p9_tr(m[1]) + ' · Preview'; }],
[/^태블릿에서 (.+) 앱이 삭제되었는지 확인해 주세요\. 목록을 새로 불러오면 지금 설치된 앱만 보여요\.$/, function (m) { return 'Check whether ' + p9_tr(m[1]) + ' was removed from the tablet. Reload the list to see only installed apps.'; }],
[/^안드로이드 태블릿 앱에서 열면 (.+) 앱이 바로 실행돼요\. 지금은 웹 미리보기라 실행되지 않아요\.$/, function (m) { return 'In the Android tablet app, ' + p9_tr(m[1]) + ' launches right away. This is a web preview, so it won’t launch.'; }],
[/^지금 (.+)가 가진 선물 별: (\d+)개$/, function (m) { return 'Gift stars for ' + p9_voc(m[1]) + ' now: ' + m[2]; }],
[/^지금 쓸 수 있는 별: (\d+)개(?: \(선물 별 (\d+)개 포함\))?(?: · 별 지도에 붙인 별: (\d+) \/ (\d+))?$/, function (m) {
    var s = 'Stars available now: ' + m[1] + (m[2] ? ' (including ' + m[2] + ' gift stars)' : '');
    if (m[3]) s += ' · Stars placed on star map: ' + m[3] + ' / ' + m[4];
    return s;
  }],
[/^(.+) 수정$/, function (m) { return 'Edit ' + m[1]; }],
[/^"(.+)" 쿠폰을 고치는 중이에요\.$/, function (m) { return 'Editing the “' + m[1] + '” coupon.'; }],
[/^"(.+)" 쿠폰을 지웠어요\.$/, function (m) { return 'Deleted the “' + m[1] + '” coupon.'; }],
[/^"(.+)" 쿠폰을 고쳤어요\.$/, function (m) { return 'Updated the “' + m[1] + '” coupon.'; }],
[/^"(.+)" 쿠폰을 넣었어요!$/, function (m) { return 'Added the “' + m[1] + '” coupon!'; }],
[/^(\d+) \/ (\d+)강 완료 · 다음 (\d+)강$/, function (m) { return m[1] + ' / ' + m[2] + ' lessons done · Next: lesson ' + m[3]; }],
[/^(.+) 진도를 처음으로 되돌렸어요\. \(별은 그대로\)$/, function (m) { return p9_tr(m[1]) + ' progress reset to the start. (Stars unchanged)'; }],
[/^최근 (\d+)건 · 새로고침해도 그대로 남아요 \(최대 30건\)$/, function (m) { return 'Latest ' + m[1] + ' · stays after refresh (up to 30)'; }],
[/^별 (\d+)개를 받았어요! 별 지도에 바로 붙일 수 있어요\.(?: (.+))?$/, function (m) { return 'You got ' + m[1] + ' star' + (m[1] === '1' ? '' : 's') + '! You can place them on the star map right away.' + (m[2] ? ' ' + m[2] : ''); }],
[/^(.+)의 별 선물이 도착했어! 별 (\d+)개를 받았어요!$/, function (m) { return 'A star gift from ' + p9_role(m[1]) + ' arrived! You got ' + m[2] + ' stars!'; }],
[/^(.+) 지금 켜져 있어요 — 지문을 취소하거나 실패하면 (.+?)(?:으로|로) 열 수 있어요\.$/, function (m) { return 'It is on now — if you cancel or fail the fingerprint, you can open with ' + p9_tr(m[2]) + '.'; }],
[/^이 기기에서는 지문으로 열기를 지원하지 않아요\. (.+?)(?:으로|로) 열어요\.$/, function (m) { return 'Fingerprint unlock isn’t supported on this device. Opening with ' + p9_tr(m[1]) + '.'; }],
[/^지문으로 열기는 태블릿 앱에서만 쓸 수 있어요\. 지금은 (.+?)(?:으로|로) 열려요\.$/, function (m) { return 'Fingerprint unlock works only in the tablet app. For now, open with ' + p9_tr(m[1]) + '.'; }],
[/^지문으로 열기를 켰어요\. 지문 대신 (.+?)(?:으로도|로도) 언제든 열 수 있어요\.$/, function (m) { return 'Fingerprint unlock is on. You can also open with ' + p9_tr(m[1]) + ' anytime instead of your fingerprint.'; }],
[/^3번 연속 틀려서 잠시 쉬어요\. (\d+)초 뒤에 다시 할 수 있어요\. \(취소하면 나갈 수 있어요\)$/, function (m) { return '3 wrong tries in a row — taking a short break. Try again in ' + m[1] + ' seconds. (Cancel to leave)'; }],
[/^PIN이 맞지 않아요\. 다시 입력해 주세요\. \((\d+)번 더 틀리면 10초 쉬어요\)$/, function (m) { return 'Wrong PIN. Please try again. (' + m[1] + ' more wrong tries → 10-second break)'; }],
[/^이 기기에서는 지문으로 열 수 없어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Fingerprint unlock isn’t available on this device. Please open with ' + p9_tr(m[1]) + '.'; }],
[/^지문 창을 열지 못했어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Couldn’t open the fingerprint prompt. Please open with ' + p9_tr(m[1]) + '.'; }],
[/^지문 인증을 취소했어요\. (.+?)(?:으로도|로도) 열 수 있어요\.$/, function (m) { return 'Fingerprint check cancelled. You can also open with ' + p9_tr(m[1]) + '.'; }],
[/^지문 인증을 할 수 없어요\. (.+?)(?:으로|로) 열어 주세요\.$/, function (m) { return 'Fingerprint check isn’t available. Please open with ' + p9_tr(m[1]) + '.'; }],
[/^(?:(\S+) 칸 )?앱 연결은 부모님 폰 > 앱·계정에서 바꿔요$/, function (m) { return (m[1] ? p9_tr(m[1]) + ' tile: ' : '') + 'App connections are changed on the parent phone > Apps · Account'; }],
[/^부모님 폰 주소를 복사했어요: (.+)$/, function (m) { return 'Copied the parent phone address: ' + m[1]; }],
[/^주소: (.+) \(길게 눌러 복사해 주세요\)$/, function (m) { return 'Address: ' + m[1] + ' (press and hold to copy)'; }],
[/^저장했어요! (.+)$/, function (m) { return 'Saved! ' + m[1]; }],
[/^이번 주는 (.+) · (.+) 로 바꿨어요\.$/, function (m) { return 'This week changed to ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]) + '.'; }],
[/^이번 주 집중: (.+) · (.+)$/, function (m) { return 'This week’s focus: ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]); }],
[/^자동 추천: (.+) · (.+)$/, function (m) { return 'Auto suggestion: ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]); }],
[/^(.+)의 별 (\d+)개를 보냈어요!$/, function (m) { return 'Sent ' + m[2] + ' stars from ' + p9_role(m[1]) + '!'; }],
[/^퀴즈로 하루 별 (\d+)개까지 모을 수 있어요$/, function (m) { return 'You can collect up to ' + m[1] + ' stars a day with quizzes'; }],
[/^음성 안내: 준비됐어요(?: \((.+)\))?\.$/, function (m) { return 'Voice guide: ready' + (m[1] ? ' (' + m[1] + ')' : '') + '.'; }],
[/^설치된 버전 v(.+)$/, function (m) { return 'Installed version v' + m[1]; }],
[/^버전 번호 (\d+)$/, function (m) { return 'version code ' + m[1]; }],
[/^새 버전 v(.+)이 있어요\. \(지금 v(.+)\)(?: · (.+))?$/, function (m) { return 'New version v' + m[1] + ' is available. (now v' + m[2] + ')' + (m[3] ? ' · ' + m[3] : ''); }],
[/^v(.+) 설치$/, function (m) { return 'Install v' + m[1]; }],
[/^지금이 최신 버전이에요\. \(v(.+)\)$/, function (m) { return 'You’re on the latest version. (v' + m[1] + ')'; }],
[/^(.+)님, 카카오로 로그인했어요$/, function (m) { return 'Signed in with Kakao, ' + m[1]; }],
[/^(.+)님, 로그인했어요$/, function (m) { return 'Signed in, ' + m[1]; }],
[/^(.+) 로그인을 시작하지 못했어요\.$/, function (m) { return 'Couldn’t start ' + p9_tr(m[1]) + ' sign-in.'; }],
[/^(.+) 반가워! 탐험을 시작해 볼까\?$/, function (m) { return 'Welcome, ' + p9_voc(m[1]) + '! Shall we start exploring?'; }],
[/^별 (\d+)개를 0으로 되돌렸어요\. 태블릿과 부모님 폰에 곧 반영돼요\.$/, function (m) { return 'Reset ' + m[1] + ' stars to 0. It will apply on the tablet and parent phone soon.'; }],
[/^(\d+)시간 (\d+)분$/, function (m) { return m[1] + ' hr ' + m[2] + ' min'; }],
[/^(\d+)시간$/, function (m) { return m[1] + ' hr'; }],
[/^오늘 (\d+)분 더 연장했어요\.$/, function (m) { return 'Extended by ' + m[1] + ' minutes today.'; }],
[/^오늘은 연장하지 않았어요\.$/, function (m) { return 'Not extended today.'; }],
[/^매일 (\d{2}:\d{2}) ~ (\d{2}:\d{2})에는 별별 탐험대가 잠겨요\.$/, function (m) { return 'Byeol Explorers locks every day from ' + m[1] + ' to ' + m[2] + '.'; }],
[/^(.+) (\d{2}:\d{2}) ~ (\d{2}:\d{2})에는 별별 탐험대가 잠겨요\.$/, function (m) { return 'Byeol Explorers locks ' + p9_days(m[1]) + ' from ' + m[2] + ' to ' + m[3] + '.'; }],
[/^(.+)까지 (.+) 남았어$/, function (m) { return m[2] + ' left until ' + m[1]; }],
[/^(.+)에 풀려요 · (.+) 남음$/, function (m) { return 'Unlocks at ' + m[1] + ' · ' + m[2] + ' left'; }],
[/^다음 잠금은 (.+)부터예요\.$/, function (m) { return 'Next lock starts ' + p9_tr(m[1]) + '.'; }],
[/^지금부터 (.+)까지 잠겨요\.$/, function (m) { return 'Locked from now until ' + m[1] + '.'; }],
[/^켰어요 · 다음 잠금은 (.+)부터예요\.$/, function (m) { return 'Turned on · next lock starts ' + p9_tr(m[1]) + '.'; }],
[/^(.+) 잠금 중에는 별·기록·쿠폰이 줄지 않아요\.$/, function (m) { return p9_tr(m[1]) + ' While locked, stars, records, and coupons don’t decrease.'; }],
[/^(.+) 학습 중$/, function (m) { return 'Learning ' + p9_tr(m[1]); }],
[/^(.+) 시청 중$/, function (m) { return 'Watching ' + p9_tr(m[1]); }],
[/^(.+) 이용 중$/, function (m) { return 'Using ' + p9_tr(m[1]); }],
[/^(.+)가 칭찬 도장을 쾅 찍었어!$/, function (m) { return p9_role(m[1]) + ' stamped a praise!'; }],
[/^(.+)가 보냈어요 · 도래가 같이 축하해요$/, function (m) { return p9_role(m[1]) + ' sent it · Dorae celebrates too'; }],
[/^(.+)가 불렀어요 · 도래가 먼저 달려왔어요$/, function (m) { return p9_role(m[1]) + ' called · Dorae ran over first'; }],
[/^⭐ 별 \+(\d+) · 별 지도에 붙일 수 있어요$/, function (m) { return '⭐ +' + m[1] + ' stars · can be placed on the star map'; }],
[/^🏅 부모님 칭찬 도장(?: · 별 \+(\d+))?$/, function (m) { return '🏅 Praise stamp from Mom or Dad' + (m[1] ? ' · +' + m[1] + ' stars' : ''); }],
[/^새 버전 v(.+)을\(를\) 찾았어요\. 내려받을게요\.$/, function (m) { return 'Found new version v' + m[1] + '. Downloading.'; }],
[/^업데이트를 마쳤어요(?: · v(.+))?\. 잠시 뒤 앱이 다시 켜져요\.$/, function (m) { return 'Update complete' + (m[1] ? ' · v' + m[1] : '') + '. The app will restart shortly.'; }],
[/^최근: (.+?)(?: · 약 (\d+)cm)?$/, function (m) { return 'Recent: ' + p9_tr(m[1]) + (m[2] ? ' · about ' + m[2] + 'cm' : ''); }],
[/^(.+) 배경으로 바꿨어요$/, function (m) { return 'Changed the background to ' + p9_tr(m[1]) + '.'; }],
[/^🎬 부모님이 유튜브 키즈 시간을 (\d+)분 늘렸어요$/, function (m) { return '🎬 Mom or Dad added ' + m[1] + ' minutes of YouTube Kids time'; }],
[/^🎬 부모님이 유튜브 키즈 시간을 (\d+)분 다시 열어 줬어요$/, function (m) { return '🎬 Mom or Dad reopened ' + m[1] + ' minutes of YouTube Kids time'; }],
[/^유튜브 키즈 (\d+)분이 더 열렸어요!$/, function (m) { return 'YouTube Kids has ' + m[1] + ' more minutes!'; }],
[/^별별 구조대 (\d+)화$/, function (m) { return 'Byeol Rescue Squad Ep. ' + m[1]; }],
[/^⭐ 별별 구조대 별 (\d+)개를 받았어요!$/, function (m) { return '⭐ You got ' + m[1] + ' Byeol Rescue Squad stars!'; }],
[/^지금 버전 (.+) · 필요한 버전 (.+) 이상$/, function (m) { return 'Current version ' + m[1] + ' · version ' + m[2] + ' or higher required'; }],
[/^카카오 로그인을 마치지 못했어요: (.+)$/, function (m) { return 'Couldn’t finish Kakao sign-in: ' + p9_tr(m[1]); }],
[/^(.+) · 약속 쿠폰(?: (\d+)장)?$/, function (m) { return p9_tr(m[1]) + ' · Promise coupon' + (m[2] ? ' (' + m[2] + ')' : ''); }],
[/^(.+) · 이번 주 소원$/, function (m) { return p9_tr(m[1]) + ' · This week’s wish'; }],
[/^(.+) · 소원 쿠폰$/, function (m) { return p9_tr(m[1]) + ' · Wish coupon'; }],
[/^(\d+)장$/, function (m) { return m[1] + ' coupon' + (m[1] === '1' ? '' : 's'); }],
[/^저장하지 못한 변경: (.+)$/, function (m) { return 'Unsaved changes: ' + p9_labels(m[1]); }],
[/^(.+?) 화면에 보이는 값은 아직 태블릿에 적용되지 않았어요\.(?: \((.+?) 시도\))?$/, function (m) { return p9_tr(m[1]) + ' The values shown here haven’t been applied to the tablet yet.' + (m[2] ? ' (tried at ' + p9_tr(m[2]) + ')' : ''); }],
[/^(.+) 항목은 다른 보호자가 먼저 바꿔서 덮어쓰지 않았어요\. 화면에는 지금 서버 값을 보여 드려요\.$/, function (m) { return p9_labels(m[1]) + ' were changed by another parent first, so they weren’t overwritten. The current server values are shown here.'; }],
[/^다른 보호자가 먼저 바꾼 항목은 덮어쓰지 않았어요: (.+)$/, function (m) { return 'Items changed by another parent first were not overwritten: ' + p9_labels(m[1]); }],
[/^(\d{4})\. (\d{1,2})\. (\d{1,2})\.까지$/, function (m) { return 'until ' + MON_EN[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1]; }],
[/^별 (\d+)\/14(?: · 하루 (\d+)개)?$/, function (m) { return 'Stars ' + m[1] + '/14' + (m[2] ? ' · ' + m[2] + ' a day' : ''); }],
[/^(\d{2}:\d{2})~(\d{2}:\d{2})$/, function (m) { return m[1] + '–' + m[2]; }],
[/^(\d+)초$/, function (m) { return m[1] + ' sec'; }],
[/^(\d+)분$/, function (m) { return m[1] + ' min'; }],
[/^(\d+)시간(?: (\d+)분)?$/, function (m) { return m[1] + ' hr' + (m[2] ? ' ' + m[2] + ' min' : ''); }],
[/^(\d+)회$/, function (m) { return m[1] + ' times'; }],
[/^(\d+)월 (\d+)일 \((일|월|화|수|목|금|토)\)$/, function (m) { return MON_EN[Number(m[1]) - 1] + ' ' + Number(m[2]) + ' (' + DOW_EN['일월화수목금토'.indexOf(m[3])] + ')'; }],
[/^(.+?) · 오늘 유튜브 키즈 (\d+)회(?: \/ (\d+)회)?(?: · 지금 보는 중 \(약 (\d+)분 남음\))?(?: · 태블릿 화면 잠금)?$/, function (m) {
    var s = p9_name(m[1]) + ' · YouTube Kids today: ' + m[2] + (m[3] ? ' / ' + m[3] : '');
    if (m[4]) s += ' · watching now (about ' + m[4] + ' min left)';
    if (/잠금$/.test(m[0])) s += ' · Tablet screen lock';
    return s;
  }],
[/^(.+) 시청 중 · (.+?) \((\d+)분 남음\)$/, function (m) { return p9_tr(m[1]) + ' · watching · ' + p9_tr(m[2]) + ' (' + m[3] + ' min left)'; }],
[/^앱 이용 중 · (.+)$/, function (m) { return 'Using app · ' + p9_tr(m[1]); }],
[/^마지막 확인: 앱 이용 중 · (.+)$/, function (m) { return 'Last seen: using an app · ' + p9_tr(m[1]); }],
[/^오프라인 \((.+)\)$/, function (m) { return 'Offline (' + p9_tr(m[1]) + ')'; }],
[/^태블릿이 오프라인이에요(?: \(태블릿 마지막 확인 (.+)\))?\. 지금 누른 제어는 바로 닿지 않고, 태블릿이 다시 연결될 때 전달돼요\.$/, function (m) { return 'The tablet is offline' + (m[1] ? ' (tablet last seen ' + p9_tr(m[1]) + ')' : '') + '. Controls you tap now won’t arrive right away; they are delivered when the tablet reconnects.'; }],
[/^태블릿에서 (.+) 화면을 보고 있어요$/, function (m) { return 'The tablet is on the ' + p9_act(m[1]) + ' screen'; }],
[/^현재 상태 확인 불가 · 마지막으로 (.+) 시청 중$/, function (m) { return 'Can’t check now · last seen watching ' + p9_tr(m[1]); }],
[/^현재 상태 확인 불가 · 마지막으로 (.+) 앱 이용 중$/, function (m) { return 'Can’t check now · last seen using ' + p9_tr(m[1]); }],
[/^지금 (.+) 앱을 쓰고 있어요$/, function (m) { return 'Using ' + p9_tr(m[1]) + ' right now'; }],
[/^오늘 화면 사용 (.+)$/, function (m) { return 'Screen time today: ' + p9_tr(m[1]); }],
[/^태블릿 마지막 확인 (.+?) · (.+)$/, function (m) { return 'Tablet last seen ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]); }],
[/^앱 v(.+)$/, function (m) { return 'App v' + m[1]; }],
[/^적용 대기 중 · 태블릿 마지막 접속 (.+)$/, function (m) { return 'Waiting to apply · tablet last connected ' + p9_tr(m[1]); }],
[/^지금 방식: (.+?) · 지문으로 열기 (켜짐|꺼짐)(?: — (.+))?$/, function (m) { return 'Current method: ' + p9_tr(m[1]) + ' · Fingerprint unlock ' + (m[2] === '켜짐' ? 'on' : 'off') + (m[3] ? ' — ' + p9_tr(m[3]) : ''); }],
[/^지금이 최신이에요 \(v(.+)\)$/, function (m) { return 'Up to date (v' + m[1] + ')'; }],
[/^새 버전을 찾았어요: v(.+?) · 내려받을게요$/, function (m) { return 'New version found: v' + m[1] + ' · Downloading'; }],
[/^태블릿이 새 버전을 내려받는 중이에요… (\d+)%$/, function (m) { return 'The tablet is downloading the new version… ' + m[1] + '%'; }],
[/^업데이트를 마쳤어요(?: · 지금 v(.+?))? · 앱이 다시 켜져요$/, function (m) { return 'Update complete' + (m[1] ? ' · now v' + m[1] : '') + ' · the app restarts'; }],
[/^태블릿 앱 v(.+)$/, function (m) { return 'Tablet app v' + m[1]; }],
[/^새 버전이 있어요: v(.+?) · 태블릿 자동 업데이트 실행을 눌러 주세요\.$/, function (m) { return 'A new version is available: v' + m[1] + ' · Press Run tablet auto update.'; }],
[/^내려받는 중… (\d+)%$/, function (m) { return 'Downloading… ' + m[1] + '%'; }],
[/^마지막 확인 (.+) · (.+)$/, function (m) { return 'Last checked ' + p9_tr(m[1]) + ' · ' + p9_tr(m[2]); }],
[/^필요한 권한: (.+?) · 태블릿 > 보호자 > 기기 설정 > 눈 보호에서 허용해 주세요\.$/, function (m) { return 'Required permissions: ' + p9_tr(m[1]) + ' · Allow in Tablet > Guardian > Device settings > Eye protection.'; }],
[/^최근 거리 약 (\d+)cm$/, function (m) { return 'Recent distance about ' + m[1] + 'cm'; }],
[/^최근: (.+)$/, function (m) { return 'Recent: ' + p9_tr(m[1]); }],
[/^· 하루 (\d+)회$/, function (m) { return ' · ' + m[1] + '× a day'; }],
[/^· 무제한$/, function () { return ' · Unlimited'; }],
[/^진행 (\d+)개$/, function (m) { return m[1] + ' in progress'; }],
[/^(.+?) 알렸어요 · 아래 ‘아이가 연 약속’에서 확인해 주세요$/, function (m) { return p9_name(m[1]) + ' told you · check under ‘Promises your child opened’ below'; }],
[/^받음 · 지난번에 소원 쿠폰 (\d+)장으로 열었어요(?: · 다음까지 (\d+)장)?$/, function (m) { return 'Received · last one opened with ' + m[1] + ' wish coupons' + (m[2] ? ' · ' + m[2] + ' more to the next' : ''); }],
[/^지금 열 수 있어요 · (.+?) 소원 쿠폰 (\d+)장을 모았어요$/, function (m) { return 'Can open now · ' + p9_name(m[1]) + ' collected ' + m[2] + ' wish coupons'; }],
[/^소원 쿠폰 (\d+) \/ (\d+)장 · (\d+)장 남음$/, function (m) { return 'Wish coupons ' + m[1] + ' / ' + m[2] + ' · ' + m[3] + ' left'; }],
[/^처리 대기 (\d+)건(?: · 완료 (\d+)건)?$/, function (m) { return m[1] + ' waiting' + (m[2] ? ' · ' + m[2] + ' done' : ''); }],
[/^완료 (\d+)건$/, function (m) { return m[1] + ' done'; }],
[/^완료된 약속·쿠폰 (\d+)건$/, function (m) { return m[1] + ' completed promise' + (m[1] === '1' ? '' : 's') + '/coupon' + (m[1] === '1' ? '' : 's'); }],
[/^"(.+)" 소원 쿠폰을 반려할까요\?\n\n(.+?)에게 쿠폰 (\d+)장을 돌려주고, 다시 열어 볼 수 있게 해요\.$/, function (m) { return 'Decline the “' + m[1] + '” wish coupon?\n\n' + m[3] + ' coupon' + (m[3] === '1' ? '' : 's') + ' will be returned to ' + p9_name(m[2]) + ' so they can open it again.'; }],
[/^"(.+)" 이번 주 소원을 반려할까요\?\n\n(.+?) 기록에서 지워져요\. 소원 쿠폰은 쓰지 않았어요\.$/, function (m) { return 'Decline this week’s wish “' + m[1] + '”?\n\nIt will be removed from ' + p9_name(m[2]) + '’s records. No wish coupon was used.'; }],
[/^"(.+)" 약속 쿠폰을 반려할까요\?\n\n(.+?)에게 소원 쿠폰 (\d+)장을 돌려주고, 다시 알릴 수 있게 해요\.$/, function (m) { return 'Decline the “' + m[1] + '” promise coupon?\n\n' + m[3] + ' wish coupon' + (m[3] === '1' ? '' : 's') + ' will be returned to ' + p9_name(m[2]) + ' so they can tell you again.'; }],
[/^"(.+)" 반려 · 태블릿에 쿠폰 (\d+)장을 돌려줘요$/, function (m) { return '“' + m[1] + '” declined · ' + m[2] + ' coupon' + (m[2] === '1' ? '' : 's') + ' returned to the tablet'; }],
[/^"(.+)" 반려 · (.+?) 기록에서 지웠어요$/, function (m) { return '“' + m[1] + '” declined · removed from ' + p9_name(m[2]) + '’s records'; }],
[/^"(.+)" 반려 · (.+?) 다시 알릴 수 있어요$/, function (m) { return '“' + m[1] + '” declined · ' + p9_name(m[2]) + ' can tell you again'; }],
[/^완료된 약속·쿠폰 (\d+)건을 지울까요\? 지운 기록은 되돌릴 수 없어요\.$/, function (m) { return 'Delete ' + m[1] + ' completed promise' + (m[1] === '1' ? '' : 's') + '/coupon' + (m[1] === '1' ? '' : 's') + '? Deleted records can’t be restored.'; }],
[/^완료된 기록 (\d+)건을 지웠어요$/, function (m) { return 'Deleted ' + m[1] + ' completed record' + (m[1] === '1' ? '' : 's'); }],
[/^태블릿이 보낸 앱 (\d+)개에서 고를 수 있어요\.$/, function (m) { return 'You can choose from ' + m[1] + ' apps sent by the tablet.'; }],
[/^(.+)에 연결할 앱$/, function (m) { return 'App to connect to ' + p9_tr(m[1]); }],
[/^(.+) 칸에 (.+) 연결했어요$/, function (m) { return 'Connected ' + p9_tr(m[2]) + ' to the ' + p9_tr(m[1]) + ' tile'; }],
[/^(.+) 칸 연결을 풀었어요$/, function (m) { return 'Disconnected the ' + p9_tr(m[1]) + ' tile'; }],
[/^배터리 (\d+)%( · 충전 중| · 충전 필요)?$/, function (m) { return 'Battery ' + m[1] + '%' + (m[2] ? (m[2].indexOf('충전 중') >= 0 ? ' · charging' : ' · needs charging') : ''); }],
[/^태블릿 배터리 (\d+)% · 충전 중 아님 · 마지막 보고 (.+?) · 알림 기준 (\d+)% 이하예요\. 충전해 주세요\.$/, function (m) { return 'Tablet battery ' + m[1] + '% · not charging · last reported ' + p9_tr(m[2]) + ' · at or below the ' + m[3] + '% alert level. Please charge.'; }],
[/^오프라인이거나 오래된 값이라 지금 잔량과 충전 중 여부는 알 수 없어요\.(?: 마지막 보고 (.+?)(?: · 그때 (\d+)%)?\.)?$/, function (m) { return 'The tablet is offline or the value is old, so the current battery level and charging state are unknown.' + (m[1] ? ' Last reported ' + p9_tr(m[1]) + (m[2] ? ' · ' + m[2] + '% then' : '') + '.' : ''); }],
[/^설치된 앱 관리 · (\d+)개(?: · 숨김 (\d+)개)?$/, function (m) { return 'Installed apps · ' + m[1] + (m[2] ? ' · ' + m[2] + ' hidden' : ''); }],
[/^앱 (\d+)개 중 (\d+)개만 보여요\. 위에서 이름으로 찾아 주세요\.$/, function (m) { return 'Showing only ' + m[2] + ' of ' + m[1] + ' apps. Search by name above.'; }],
[/^앱 (\d+)개$/, function (m) { return m[1] + ' apps'; }],
[/^이 앱은 런처 (.+?)에 연결되어 있어요$/, function (m) { return 'This app is linked to the launcher ' + p9_tiles(m[1]); }],
[/^(?:.+ — )?지금 숨기면 이 앱은 실제로 숨겨져 열리지 않을 수 있는데, 런처 (.+?)의 연결은 그대로 남아요\. 연결은 자동으로 풀지 않아요\. 숨기기를 계속할까요\?$/, function (m) { return 'If you hide it now, the app may be hidden and won’t open, but its link to the launcher ' + p9_tiles(m[1]) + ' stays. The link isn’t removed automatically. Continue hiding?'; }],
[/^(.+)에 확인 요청$/, function (m) { return 'Check requested ' + p9_tr(m[1]); }],
[/^(.+) \((\d+)분 전\)$/, function (m) { return p9_tr(m[1]) + ' (' + m[2] + ' min ago)'; }],
[/^부모앱 새로고침 (.+?) · 태블릿과 같은 계정으로 보고 있어요$/, function (m) { return 'Parent app refreshed ' + p9_tr(m[1]) + ' · viewing with the same account as the tablet'; }],
[/^(.+) 연결됨 · 가족 기록을 함께 써요$/, function (m) { return p9_role(m[1]) + ' connected · sharing the family records'; }],
[/^(.+) 목소리를 저장했어요$/, function (m) { return p9_role(m[1]) + ' voice saved'; }],
[/^(.+) 목소리를 지웠어요$/, function (m) { return p9_role(m[1]) + ' voice deleted'; }],
[/^(\d+) \/ 2개 선택$/, function (m) { return m[1] + ' / 2 selected'; }],
[/^(\d+)개 \+ 쿠폰 1장$/, function (m) { return m[1] + ' + 1 coupon'; }],
[/^후보를 모두 해제했어요\. 아직 저장하지 않아서 이전에 저장한 (\d+)개 후보가 그대로 태블릿에 전달돼요\. 새 후보를 골라 저장해 주세요\.$/, function (m) { return 'Cleared all candidates. Not saved yet, so the ' + m[1] + ' previously saved candidates are still sent to the tablet. Pick new candidates and save.'; }],
[/^소원 후보를 2개 골라 주세요\. \(지금 (\d+)개\)$/, function (m) { return 'Please pick 2 wish candidates. (now ' + m[1] + ')'; }],
[/^이번 주 후보 (\d+)개 \+ 소원 쿠폰 카드 1장이 태블릿에 전달돼요\.$/, function (m) { return m[1] + ' candidates this week + 1 wish coupon card will be sent to the tablet.'; }],
[/^아직 저장하지 않았어요\. 아래 저장 버튼을 누르면 이번 주 후보 (\d+)개 \+ 소원 쿠폰 카드 1장이 태블릿에 전달돼요\.$/, function (m) { return 'Not saved yet. Press Save below to send ' + m[1] + ' candidates this week + 1 wish coupon card to the tablet.'; }],
[/^(.+?) 아직 소원을 선택하지 않았어요\.$/, function (m) { return p9_name(m[1]) + ' hasn’t chosen a wish yet.'; }],
[/^(.+?) 소원 쿠폰 1장을 받았어요\. 소원 쿠폰함에서 원하는 소원을 고르면 아래 ‘아이가 연 약속’에 떠요\.$/, function (m) { return p9_name(m[1]) + ' got 1 wish coupon. When they choose a wish in Wish coupons, it appears below under ‘Promises your child opened’.'; }],
[/^(.+?) "소원 쿠폰 1장 받기" 카드를 골랐어요\. 별 지도를 완주하면 소원 쿠폰 1장이 생겨요\.$/, function (m) { return p9_name(m[1]) + ' chose the “Get 1 wish coupon” card. Completing the star map earns 1 wish coupon.'; }],
[/^(.+?) "(.+?)" 소원을 이뤘어요\. 아래 ‘아이가 연 약속’에서 확인하고 약속을 이뤄 주세요\.$/, function (m) { return p9_name(m[1]) + '’s wish “' + m[2] + '” came true. Check below under ‘Promises your child opened’ and make it happen.'; }],
[/^(.+?) "(.+?)" 소원을 골랐어요\. 별 지도를 완주하면 이 소원이 바로 이뤄져요\.$/, function (m) { return p9_name(m[1]) + ' chose the wish “' + m[2] + '”. Completing the star map makes this wish come true.'; }],
[/^약속을 만들었어요\. (.+?) 소원 쿠폰 탭에 보여요\.$/, function (m) { return 'Promise created. ' + p9_name(m[1]) + ' will see it in the Wish coupons tab.'; }],
[/^(.+?)으로 잠겨 있어요$/, function (m) { return 'Locked with ' + p9_tr(m[1]); }],
[/^(.+?)으로 잠갔어요\. \[지금 잠그기\]를 누르면 바로 잠겨요\.$/, function (m) { return 'Locked with ' + p9_tr(m[1]) + '. Press [Lock now] to lock right away.'; }],
[/^로그인을 마치지 못했어요: (.+)$/, function (m) { return 'Couldn’t finish signing in: ' + p9_tr(m[1]); }],
[/^(.+) · 연결됨$/, function (m) { return p9_tr(m[1]) + ' · Connected'; }],
[/^연결됐어요! 이제 (.+)로 보내요$/, function (m) { return 'Connected! Now sending as ' + p9_tr(m[1]); }],
[/^이제 (.+)로 보내요$/, function (m) { return 'Now sending as ' + p9_tr(m[1]); }],
[/^내 역할을 (.+)\(으\)로 바꿨어요\.$/, function (m) { return 'Changed your role to ' + p9_tr(m[1]) + '.'; }],
[/^저전력 알림 기준을 (\d+)%로 바꿨어요$/, function (m) { return 'Changed the low battery alert level to ' + m[1] + '%'; }],
[/^태블릿 소리를 (\d+)% 로 제한했어요$/, function (m) { return 'Limited the tablet volume to ' + m[1] + '%'; }],
[/^태블릿 소리는 (\d+)% 를 넘지 않아요\.$/, function (m) { return 'The tablet volume won’t go above ' + m[1] + '%.'; }],
[/^오늘 (\d+)분으로 늘렸어요$/, function (m) { return 'Extended to ' + m[1] + ' minutes today'; }],
[/^하루 (\d+)회로 저장했어요$/, function (m) { return 'Saved: ' + m[1] + ' time' + (m[1] === '1' ? '' : 's') + ' a day'; }],
[/^감지 주기 (\d+)초로 저장했어요$/, function (m) { return 'Saved detection interval: ' + m[1] + ' seconds'; }],
[/^(.+?) (\d+)cm로 저장했어요$/, function (m) { return 'Saved: ' + p9_tr(m[1]) + ' ' + m[2] + 'cm'; }],
[/^유튜브 (\d+)분(?: \(\+(\d+)분 연장\))? · 학습 (\d+)회 · (지금 잠금|잠금 없음)$/, function (m) { return 'YouTube ' + m[1] + ' min' + (m[2] ? ' (+' + m[2] + ' min bonus)' : '') + ' · Learning ' + m[3] + ' times · ' + (m[4] === '지금 잠금' ? 'Locked now' : 'Not locked'); }],
[/^가족 코드 (.+?) 를 복사했어요$/, function (m) { return 'Copied family code ' + m[1]; }],
[/^가족 코드: (.+)$/, function (m) { return 'Family code: ' + m[1]; }],
[/^유튜브 키즈는 하루 (\d+)회까지 열려요$/, function (m) { return 'YouTube Kids opens up to ' + m[1] + ' time' + (m[1] === '1' ? '' : 's') + ' a day'; }],
[/^하루 (\d+)회$/, function (m) { return m[1] + '× a day'; }],
[/^(.+) ~ (.+) 동안 잠겨요$/, function (m) { return 'Locked from ' + m[1] + ' to ' + m[2]; }],
[/^여러 번 틀려서 잠시 막혔어요\. (\d+)분 뒤에 다시 해 주세요\.$/, function (m) { return 'Too many wrong tries, so it’s paused for now. Please try again in ' + m[1] + ' minutes.'; }],
[/^(.+)가 음성 메시지를 보냈어\. 들어 보자!$/, function (m) { return p9_role(m[1]) + ' sent a voice message. Let’s listen!'; }],
[/^(.+) · 별 \+(\d+)$/, function (m) { return p9_tr(m[1]) + ' · +' + m[2] + ' stars'; }],
[/^저장됨 · (.+)$/, function (m) { return 'Saved · ' + p9_tr(m[1]); }],
[/^(\d{1,2})시 (\d{2})분$/, function (m) { return m[1] + ':' + m[2]; }],
[/^(.+) · 오늘 유튜브 키즈 (\d+)회$/, function (m) { return p9_name(m[1]) + ' · YouTube Kids today: ' + m[2]; }],
[/^다음 칭호 ‘(.+)’까지 별 (\d+)개$/, function (m) { return 'Next title “' + p9_tr(m[1]) + '” in ' + m[2] + ' stars'; }],
[/^Lv\.(\d+) 레벨 업!$/, function (m) { return 'Level up! Lv.' + m[1]; }],
[/^새 칭호 ‘(.+)’을 받았어요!$/, function (m) { return 'You got the new title “' + p9_tr(m[1]) + '”!'; }],
[/^축하해요! 레벨 (\d+)이 되었어요\. 새 칭호는 (.+)이에요!$/, function (m) { return 'Congratulations! You reached level ' + m[1] + '. Your new title is ' + p9_tr(m[2]) + '!'; }],
[/^(\d+) \/ (\d+) 완료$/, function (m) { return m[1] + ' / ' + m[2] + ' done'; }],
[/^오늘 보물상자를 열었어요 \(티켓 (\d+)장\)$/, function (m) { return 'You opened today’s treasure chest (' + m[1] + ' ticket' + (m[1] === '1' ? '' : 's') + ')'; }],
[/^미션을 다 채웠어요! 열어 보세요 \(티켓 (\d+)장\)$/, function (m) { return 'All missions done! Open it (' + m[1] + ' ticket' + (m[1] === '1' ? '' : 's') + ')'; }],
[/^미션 3개를 다 하면 열려요$/, function () { return 'Opens when all 3 missions are done'; }],
[/^이번 주 보물상자를 열었어요 \(티켓 (\d+)장\)$/, function (m) { return 'You opened this week’s treasure chest (' + m[1] + ' ticket' + (m[1] === '1' ? '' : 's') + ')'; }],
[/^이번 주 미션을 다 채웠어요! \(티켓 (\d+)장\)$/, function (m) { return 'All this week’s missions done! (' + m[1] + ' ticket' + (m[1] === '1' ? '' : 's') + ')'; }],
[/^이번 주 미션 3개를 다 하면 열려요$/, function () { return 'Opens when all 3 of this week’s missions are done'; }],
[/^🎟️ 캡슐 티켓 (\d+)장(?:과 (.+?))?를 받았어요!$/, function (m) { return 'You got ' + m[1] + ' capsule ticket' + (m[1] === '1' ? '' : 's') + (m[2] ? ' and ' + p9_tr(m[2]) : '') + '!'; }],
[/^🎁 (이번 주 |오늘의 )?보물상자!$/, function (m) { return '🎁 ' + (m[1] === '이번 주 ' ? 'This week’s' : 'Today’s') + ' treasure chest!'; }],
[/^(이번 주 |오늘의 )?보물상자!$/, function (m) { return (m[1] === '이번 주 ' ? 'This week’s' : 'Today’s') + ' treasure chest!'; }],
[/^보물상자를 열었어요! 캡슐 티켓 (\d+)장(?:과 (.+?))?를 받았어요!$/, function (m) { return 'Opened the treasure chest! You got ' + m[1] + ' capsule ticket' + (m[1] === '1' ? '' : 's') + (m[2] ? ' and ' + p9_tr(m[2]) : '') + '!'; }],
[/^도래: “(.+)”$/, function (m) { return 'Dorae: “' + p9_tr(m[1]) + '”'; }],
[/^⏳ (\d+)초 후 완료 가능$/, function (m) { return '⏳ Ready in ' + m[1] + ' s'; }],
[/^남은 시간 (.+) · 처음부터 다시 해도 돼요\.$/, function (m) { return 'Time left ' + p9_tr(m[1]) + ' · you can also start over from the beginning.'; }],
[/^하던 (.+) 미션이 있었어요$/, function (m) { return 'You had a “' + p9_tr(m[1]) + '” mission in progress'; }],
[/^(\d+(?:\.\d+)?)분( · 오늘 (\d+)번)?$/, function (m) { return m[1] + ' min' + (m[2] ? ' · ' + m[3] + ' times today' : ''); }],
[/^📨 부모님 확인 기다리는 중 — (.+)$/, function (m) { return '📨 Waiting for Mom or Dad to check — ' + m[1]; }],
[/^(.+) 완료를 부모님께 보냈어요\. 오늘 미션 (\d+) \/ (\d+) — 모두 하면 별 1개를 받아요!$/, function (m) { return p9_tr(m[1]) + ' done — sent to Mom or Dad. Today’s missions ' + m[2] + ' / ' + m[3] + ' — finish all to get 1 star!'; }],
[/^아이가 (.+?)을\(를\) 끝냈다고 해요\. 눌러서 확인해 주세요!$/, function (m) { return 'Your child says they finished “' + p9_tr(m[1]) + '”. Tap to check!'; }],
[/^(.+) — 부모님이 다시 해 보자고 했어요\.$/, function (m) { return p9_tr(m[1]) + ' — Mom or Dad asked to try again.'; }],
[/^(.+) 다시 해 볼까요\?$/, function (m) { return 'Shall we try “' + p9_tr(m[1]) + '” again?'; }],
[/^오늘 생활 미션 (\d+)개를 다 했어요! 별 1개를 받았어요\.$/, function (m) { return 'You did all ' + m[1] + ' daily missions today! You got 1 star.'; }],
[/^오늘 생활 미션 (\d+)개를 다 했어요! 별은 내일 또 받아요\.$/, function (m) { return 'You did all ' + m[1] + ' daily missions today! You can earn a star again tomorrow.'; }],
[/^(.+) 완료! 오늘 미션 (\d+) \/ (\d+) — 모두 하면 별 1개예요\.$/, function (m) { return p9_tr(m[1]) + ' done! Today’s missions ' + m[2] + ' / ' + m[3] + ' — finish all for 1 star.'; }],
[/^(.+) 완료! 오늘 미션 (\d+)개 했어요\.$/, function (m) { return p9_tr(m[1]) + ' done! You did ' + m[2] + ' missions today.'; }],
[/^(\d+) \/ (\d+)개$/, function (m) { return m[1] + ' / ' + m[2]; }],
[/^🎟️ 캡슐 티켓 (\d+)장 — 보물상자에서 모아요$/, function (m) { return '🎟️ ' + m[1] + ' capsule ticket' + (m[1] === '1' ? '' : 's') + ' — collect from treasure chests'; }],
[/^🎟️ 캡슐 티켓 (\d+)장으로 뽑기$/, function (m) { return '🎟️ Draw with ' + m[1] + ' capsule ticket' + (m[1] === '1' ? '' : 's'); }],
[/^🎟️ 캡슐 티켓 (\d+)장$/, function (m) { return '🎟️ Capsule tickets ' + m[1]; }],
[/^축하해요! (.+?)를 얻었어요!$/, function (m) { return 'Congratulations! You got ' + p9_tr(m[1]) + '!'; }],
[/^도래가 응원할게요! (.+)$/, function (m) { return 'Dorae is cheering you on! ' + p9_tr(m[1]); }],
[/^🎟️ 쿠폰 (\d+)장$/, function (m) { return '🎟️ ' + m[1] + ' coupon' + (m[1] === '1' ? '' : 's'); }]
  ];
  PATTERNS_EN = PATTERNS_EXTRA9.concat(PATTERNS_EN);
  function englishText(key) {
    if (Object.prototype.hasOwnProperty.call(STATUS_EN, key)) return STATUS_EN[key];
    /* 정확히 같은 문장이 사전에 있으면 숫자 규칙보다 먼저 쓴다(더 구체적인 번역) */
    if (Object.prototype.hasOwnProperty.call(TEXT_EN, key)) return TEXT_EN[key];
    for (var i = 0; i < PATTERNS_EN.length; i++) {
      var m = PATTERNS_EN[i][0].exec(key);
      if (m) {
        var v = PATTERNS_EN[i][1](m);
        if (v) return v;
      }
    }
    if (Object.prototype.hasOwnProperty.call(TEXT_EN, key)) return TEXT_EN[key];
    return null;
  }


  function trNode(node) {
    if (!node || node.nodeType !== 3) return;
    var p = node.parentNode;
    if (!p || /^(script|style|textarea|title)$/i.test(p.nodeName || '')) return;
    var raw = node.nodeValue;
    if (!raw) return;
    var key = raw.trim();
    if (!key) return;
    if (current === 'en') {
      var en = englishText(key);
      if (en !== null && en !== undefined) {
        var out = raw.replace(key, en);
        /* 2026-12-21: JS 가 같은 노드에 한국어를 다시 써도 매번 바꾸게 한다 */
        if (node.nodeValue !== out) {
          node.__koText = raw;
          node.nodeValue = out;
        }
      }
    } else if (node.__koText) {
      node.nodeValue = node.__koText;
      node.__koText = null;
    }
  }

  /* ── 2026-12-21 · placeholder·aria-label·title·alt 속성도 영어로 ──────
     HTML 에 data-i18n-* 를 일일이 붙이지 않아도 화면의 한국어 속성값을 사전으로
     바꿔 준다. 한국어로 되돌리면 처음 값을 그대로 복원한다. */
  var KO_RE = /[\uac00-\ud7a3]/;
  var ATTR_NAMES = ['placeholder', 'aria-label', 'title', 'alt', 'data-preset-title'];
  function trAttrOne(el, attr) {
    if (!el || el.nodeType !== 1 || !el.getAttribute) return;
    var raw = el.getAttribute(attr);
    if (raw == null || raw === '') return;
    if (current === 'en') {
      if (!KO_RE.test(raw)) return;
      var key = raw.trim();
      if (!key) return;
      var en = englishText(key);
      if (en === null || en === undefined || en === '') return;
      var out = raw.replace(key, en);
      if (out === raw) return;
      if (!el.__koAttr) el.__koAttr = {};
      if (!Object.prototype.hasOwnProperty.call(el.__koAttr, attr)) el.__koAttr[attr] = raw;
      el.setAttribute(attr, out);
    } else if (el.__koAttr && Object.prototype.hasOwnProperty.call(el.__koAttr, attr)) {
      var orig = el.__koAttr[attr];
      delete el.__koAttr[attr];
      if (el.getAttribute(attr) !== orig) el.setAttribute(attr, orig);
    }
  }
  function trAttrs(root) {
    if (!root) return;
    if (root.nodeType === 1) {
      for (var a0 = 0; a0 < ATTR_NAMES.length; a0++) trAttrOne(root, ATTR_NAMES[a0]);
    }
    if (!root.querySelectorAll) return;
    var list = root.querySelectorAll('[placeholder],[aria-label],[title],[alt]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      for (var j = 0; j < ATTR_NAMES.length; j++) trAttrOne(el, ATTR_NAMES[j]);
    }
  }

  function trEl(el) {
    if (!el) return;
    if (el.nodeType === 3) { trNode(el); return; }
    if (el.nodeType !== 1) return;
    if (/^(script|style|textarea|title)$/i.test(el.nodeName || '')) return;
    trNode(el.firstChild);
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) trNode(n);
    try { trAttrs(el); } catch (e) {}
  }

  /* JS 가 새로 그리는 글자를 지켜본다 */
  var observer = null, pendingNodes = [], pendingRaf = 0;
  function flushPending() {
    pendingRaf = 0;
    var list = pendingNodes;
    pendingNodes = [];
    for (var i = 0; i < list.length; i++) { try { trEl(list[i]); } catch (e) {} }
  }
  function watchDynamic() {
    if (observer || !window.MutationObserver || !document.body) return;
    observer = new MutationObserver(function (muts) {
      if (current !== 'en') return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') { pendingNodes.push(m.target); continue; }
        if (m.type === 'attributes') { pendingNodes.push(m.target); continue; }
        if (m.addedNodes) {
          for (var j = 0; j < m.addedNodes.length; j++) pendingNodes.push(m.addedNodes[j]);
        }
      }
      if (!pendingNodes.length || pendingRaf) return;
      pendingRaf = setTimeout(flushPending, 0);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR_NAMES });
  }

  /* ── 2026-12-21 · 브라우저 <title> ─────────────────────────────── */
  var bootTitle = (typeof document !== 'undefined' && document.title) ? document.title : '';
  var koTitleSaved = '';
  function isParentPage() {
    try { return /parent\.html?$/i.test(String(location.pathname || '')); } catch (e) { return false; }
  }
  function applyDocTitle() {
    try {
      if (current === 'en') {
        if (document.title && KO_RE.test(document.title)) koTitleSaved = document.title;
        document.title = isParentPage() ? 'Byeol Explorers · Parent' : 'Byeol Explorers';
      } else {
        document.title = koTitleSaved || bootTitle || (isParentPage() ? '별별 탐험대 · 부모님' : '별별 탐험대');
        koTitleSaved = '';
      }
    } catch (e) {}
  }

  function setLang(code, opts) {
    var next = normalize(code);
    var changed = next !== current;
    current = next;
    try { localStorage.setItem(STORE_KEY, next); } catch (e) {}
    markRoot();
    applyI18n(document);
    try { trEl(document.body); } catch (e) {}
    applyDocTitle();
    if (changed || (opts && opts.force)) {
      try {
        document.dispatchEvent(new CustomEvent('byeor:langchange', { detail: { lang: next } }));
      } catch (e) {
        try {
          var ev = document.createEvent('CustomEvent');
          ev.initCustomEvent('byeor:langchange', true, false, { lang: next });
          document.dispatchEvent(ev);
        } catch (e2) {}
      }
    }
    return next;
  }

  function getLang() { return current; }
  function languages() { return LANGS.slice(); }
  function getTtsLang() {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === current) return LANGS[i].tts;
    return 'ko-KR';
  }

  /* 화면의 한국어 문구를 지금 언어로 바꾼다(영어일 때만 · 확인 창·음성 안내용).
     사전에 없으면 넘긴 문구를 그대로 돌려준다. */
  function uiText(text) {
    var s = String(text == null ? '' : text);
    if (current !== 'en') return s;
    var key = s.trim();
    if (!key) return s;
    var en = englishText(key);
    if (en === null || en === undefined || en === '') return s;
    return s.replace(key, en);
  }

  /* 화면 안내 문구를 지금 언어 목소리로 읽는다.
     EN 모드에서는 같은 문구의 영어 번역(사전·패턴)을 en-US 목소리로 읽는다.
     학습 음성(퀴즈·문제 읽기·조각 mp3)은 부르지 않는다 — 그쪽은 늘 한국어 고정이다. */
  function speakUi(text) {
    if (!text) return false;
    var src = String(text);
    var out = uiText(src);
    var lang = getTtsLang();
    if (current === 'en') {
      var translated = out !== src;
      lang = (translated || !KO_RE.test(src)) ? 'en-US' : 'ko-KR';
    }
    var speak = window.__byeolSpeak;
    if (typeof speak === 'function') {
      try { speak(out, lang); return true; } catch (e) {}
    }
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(String(out));
        u.lang = lang;
        window.speechSynthesis.speak(u);
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* data-lang-set 버튼은 어디에 있든 한 곳에서 받는다 */
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document) {
      if (el.getAttribute && el.getAttribute('data-lang-set')) {
        setLang(el.getAttribute('data-lang-set'));
        return;
      }
      el = el.parentNode;
    }
  });

  window.ByeolI18n = {
    __ready: true,
    t: t,
    getLang: getLang,
    setLang: setLang,
    applyI18n: applyI18n,
    translateDynamic: trEl,
    getTtsLang: getTtsLang,
    speakUi: speakUi,
    uiText: uiText,
    languages: languages,
    dict: DICT,
    has: function (key) { return !!(DICT.ko[key]); }
  };

  markRoot();

  function boot() {
    markRoot();
    applyI18n(document);
    try { trEl(document.body); } catch (e) {}
    applyDocTitle();
    watchDynamic();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  /* 다른 스크립트(차고·가족 동기화)가 나중에 그리는 화면까지 한 번 더 */
  window.addEventListener('load', function () { applyI18n(document); try { trEl(document.body); } catch (e) {} watchDynamic(); });
  setTimeout(function () { try { applyI18n(document); trEl(document.body); } catch (e) {} }, 1200);
})();
