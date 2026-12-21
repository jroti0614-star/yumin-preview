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
     2) localStorage['byeor_lang']
     3) 기본값 ko
   navigator.language 는 'byeor_lang_browser' 로 적어만 두고 화면 언어를 바꾸지
   않는다. 유민이 태블릿·부모님 폰의 기본 사용성을 건드리지 않기 위해서다.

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
      'kid.home.cheerSuffix': ' 응원 한마디',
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

      /* 태블릿 · 보호자(기기 설정 = 부모 제어) */
      'kid.guardian.title': '보호자 · 기기 설정',
      'kid.guardian.sub': '인터넷 · 계정 · 앱 업데이트',
      'kid.guardian.noteTitle': '상세 관리는 부모님 폰에서 해요',
      'kid.guardian.noteBody': '시간 제한·취침 잠금·유튜브 키즈 시간·별 선물·약속 쿠폰·앱 연결은 부모님 폰 화면(<b>parent.html</b>)에서 한 번에 바꿔요. 이 태블릿에는 아이가 만져서는 안 되는 <b>기기 설정만</b> 남겼어요.',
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
      'kid.guardian.updBody': '태블릿에 깔린 앱 버전을 확인하고, 새 버전이 있으면 여기서 바로 내려받아 설치해요. 화면은 웹에서 자동으로 새로 받아요. <b>원격 자동 업데이트</b>는 부모님 폰에서도 실행할 수 있어요.',
      'kid.guardian.updCheck': '앱 업데이트 확인',
      'kid.guardian.updAuto': '지금 원격 자동 업데이트',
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
      'parent.qtLock': '태블릿 화면 잠금',
      'parent.qtLockSub2': '학습·앱 쉬게 하기',
      'parent.qtCall': '아이 부르기',
      'parent.qtCallSub': '6가지 중 골라 보내요',

      /* 부모님 폰 · 로그인 */
      'parent.login.title': '부모님 로그인',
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
      'parent.premium.sub': '요금제와 준비 중인 기능을 확인해요',
      'parent.premium.roadmap': '프리미엄 기능 로드맵',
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

      /* tablet · parents (device settings) */
      'kid.guardian.title': 'Parents · Device settings',
      'kid.guardian.sub': 'Internet · Account · App updates',
      'kid.guardian.noteTitle': 'Detailed controls are on the parent phone',
      'kid.guardian.noteBody': 'Time limits, bedtime lock, YouTube Kids time, star gifts, promise coupons and app links are all set on the parent phone (<b>parent.html</b>). Only <b>device settings</b> that a child must not touch are left on this tablet.',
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
      'kid.guardian.updBody': 'Check the app version on this tablet and download a new version right here. The web screen updates itself. <b>Remote auto update</b> can also be started from the parent phone.',
      'kid.guardian.updCheck': 'Check for updates',
      'kid.guardian.updAuto': 'Remote auto update now',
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
      'parent.qtLock': 'Tablet screen lock',
      'parent.qtLockSub2': 'Let learning & apps rest',
      'parent.qtCall': 'Call the child',
      'parent.qtCallSub': 'Pick one of 6 messages',

      /* parent · login */
      'parent.login.title': 'Parent sign-in',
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
      'parent.premium.sub': 'Check plans and features in preparation',
      'parent.premium.roadmap': 'Premium roadmap',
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

  function detect() {
    var url = fromUrl();
    if (url) { try { localStorage.setItem(STORE_KEY, url); } catch (e) {} return url; }
    var saved = fromStore();
    if (saved) return saved;
    try {
      if (!localStorage.getItem('byeor_lang_browser')) {
        localStorage.setItem('byeor_lang_browser', navigator.language || '');
      }
    } catch (e) {}
    return 'ko';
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
    if (el.innerHTML !== value) el.innerHTML = value;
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
    "로 부모님 폰에서 parent.html 을 열고 아래 8자리 코드를 넣으면 이 태블릿에 연결돼요. 코드는 15분 동안만 쓸 수 있어요. 연결하면 호출·목소리·알림이": " open parent.html on their phone and enter the 8-digit code below to link this tablet. The code works for 15 minutes. Then calls, voice and alerts are",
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
    "을 열어 같은 계정으로 들어옵니다.": " open it and sign in with the same account.",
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
    [/^모은 친구 (\d+) \/ (\d+)$/, function (m) { return 'Collected ' + m[1] + ' / ' + m[2]; }],
    [/^(\d+) \/ (\d+)개$/, function (m) { return m[1] + ' / ' + m[2]; }],
    [/^오늘 생활 별 (\d+) \/ (\d+)$/, function (m) { return 'Daily stars today ' + m[1] + ' / ' + m[2]; }],
    [/^오늘 (\d+)\/(\d+)$/, function (m) { return 'Today ' + m[1] + '/' + m[2]; }],
    [/^캡슐 티켓 (\d+)장 — 보물상자에서 모아요$/, function (m) { return m[1] + ' capsule tickets — collect them from treasure chests'; }],
    [/^캡슐 티켓 (\d+)장$/, function (m) { return 'Capsule tickets: ' + m[1]; }],
    [/^아직 못 만난 친구 (\d+)명$/, function (m) { return m[1] + ' friends still to meet'; }],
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
      if (en !== null && en !== undefined && node.__koText !== raw) {
        node.__koText = raw;
        node.nodeValue = raw.replace(key, en);
      }
    } else if (node.__koText) {
      node.nodeValue = node.__koText;
      node.__koText = null;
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
        if (m.addedNodes) {
          for (var j = 0; j < m.addedNodes.length; j++) pendingNodes.push(m.addedNodes[j]);
        }
      }
      if (!pendingNodes.length || pendingRaf) return;
      pendingRaf = (window.requestAnimationFrame || setTimeout)(flushPending);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function setLang(code, opts) {
    var next = normalize(code);
    var changed = next !== current;
    current = next;
    try { localStorage.setItem(STORE_KEY, next); } catch (e) {}
    markRoot();
    applyI18n(document);
    try { trEl(document.body); } catch (e) {}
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

  /* 화면 안내 문구를 지금 언어 목소리로 읽는다.
     학습 음성(퀴즈·문제 읽기)은 부르지 않는다 — 그쪽은 늘 한국어 고정이다. */
  function speakUi(text) {
    if (!text) return false;
    var lang = getTtsLang();
    var speak = window.__byeolSpeak;
    if (typeof speak === 'function') {
      try { speak(text, lang); return true; } catch (e) {}
    }
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(String(text));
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
    languages: languages,
    dict: DICT,
    has: function (key) { return !!(DICT.ko[key]); }
  };

  markRoot();

  function boot() {
    markRoot();
    applyI18n(document);
    try { trEl(document.body); } catch (e) {}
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
