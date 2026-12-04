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
      'kid.external.title': '📚 외부 앱 학습 보상',
      'kid.external.hint': '학습 앱에서 공부한 뒤 돌아오면 사용 시간을 확인해요.',
      'kid.reward.title': '유튜브 키즈',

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
      'kid.guardian.sub': '인터넷 · 계정 · 앱 업데이트 · 화면 고정',
      'kid.guardian.noteTitle': '상세 관리는 부모님 폰에서 해요',
      'kid.guardian.noteBody': '시간 제한·취침 잠금·유튜브 키즈 시간·별 선물·약속 쿠폰·앱 연결은 부모님 폰 화면(<b>parent.html</b>)에서 한 번에 바꿔요. 이 태블릿에는 아이가 만져서는 안 되는 <b>기기 설정만</b> 남겼어요.',
      'kid.guardian.parentLink': '부모님 폰 주소 복사',
      'kid.guardian.quick': '지금 바로 제어',
      'kid.guardian.pinTile': '화면 고정',
      'kid.guardian.pinHint': '태블릿 앱에서만 켤 수 있어요',
      'kid.guardian.netTile': '인터넷 연결',
      'kid.guardian.peekTile': '부모님 폰 화면 보기',
      'kid.guardian.castTile': 'TV 화면 연결',
      'kid.guardian.castHint': '거실 TV로 크게 보기',
      'kid.guardian.netCheck': '다시 확인',
      'kid.guardian.castOpen': 'TV 연결 열기',
      'kid.guardian.eyeTitle': '눈 보호 (화면 거리 경고)',
      'kid.guardian.eyeBody': '<span class="kid-name">유민이</span>가 화면에 얼굴을 너무 가까이 대면 도래가 나와서 <b>한 걸음 뒤로 물러나 볼까요?</b> 하고 알려 줘요. 10초에 한 번 얼굴이 얼마나 크게 보이는지만 확인하고, 사진은 <b>저장하거나 보내지 않아요</b>. 켜고 끄는 것은 부모님 폰 <b>시간·취침</b> 탭에서 해요.',
      'kid.guardian.eyeState': '지금 상태',
      'kid.guardian.eyeAllow': '카메라 허용',
      'kid.guardian.acctTitle': '계정',
      'kid.guardian.acctBody': '부모님 폰과 <b>같은 계정</b>으로 로그인하면 별·진도·쿠폰이 하나로 이어져요. 로그인하지 않아도 이 태블릿은 그대로 쓸 수 있어요.',
      'kid.guardian.famTitle': '가족 연결 · 동기화',
      'kid.guardian.famBadge': '부모님 폰과 기록 맞추기',
      'kid.guardian.updTitle': '앱 업데이트',
      'kid.guardian.updBadge': '확인 중',
      'kid.guardian.updBody': '태블릿에 깔린 앱 버전을 확인하고, 새 버전이 있으면 여기서 바로 내려받아 설치해요. 화면은 웹에서 자동으로 새로 받아요. <b>원격 자동 업데이트</b>는 부모님 폰에서도 실행할 수 있어요.',
      'kid.guardian.updCheck': '앱 업데이트 확인',
      'kid.guardian.updAuto': '지금 원격 자동 업데이트',
      'kid.guardian.langTitle': '언어 / Language',
      'kid.guardian.langBody': '태블릿에 보이는 안내 글자를 한국어와 English 중에서 고를 수 있어요. 유민이 학습 화면은 한국어 그대로예요.',

      /* 태블릿 · 차고(byeol-v2.js 가 그리는 화면) */
      'kid.garage.title': '🚓 나만의 차고',
      'kid.garage.sub': '부품 그림을 차에 톡 붙이고, 밖으로 끌어서 떼 보세요',
      'kid.garage.open': '차고 열기 ›',
      'kid.garage.desc': '내 차를 꾸며 보세요!',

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
      'parent.qtLock': '지금 잠금',
      'parent.qtCall': '유민이 부르기',
      'parent.qtCallSub': '6가지 중 골라 보내요',
      'parent.qtPeek': '지금 화면 보기',
      'parent.qtPeekSub': '한 장 찍어 와요',

      /* 부모님 폰 · 로그인 */
      'parent.login.title': '부모님 로그인',
      'parent.login.hint': '태블릿에서 처음 로그인한 것과 <b>같은 계정</b>으로 들어오면 유민이 기록이 바로 이어져요.',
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

      /* 부모님 폰 · 가족 연결 */
      'parent.join.title': '우리 집 태블릿 연결',
      'parent.join.hint': '태블릿 <b>보호자 → 기기 설정 → 가족 연결</b>에 있는 6자리를 넣고, 내가 <b>엄마</b>인지 <b>아빠</b>인지 골라 주세요. 한 번만 하면 다음부터는 내 아이디로 들어와도 자동으로 이어져요.',
      'parent.join.code': '가족 연결 코드 (6자리)',
      'parent.join.role': '내 역할',
      'parent.join.name': '이름 (선택)',
      'parent.join.connect': '연결하기',
      'parent.join.foot': '엄마·아빠가 각자 자기 아이디로 로그인하면, 호출·목소리·알림이 누가 보냈는지 자동으로 구분돼요.',

      /* 부모님 폰 · 호출·칭찬 */
      'parent.call.habitTitle': '생활 미션 확인',
      'parent.call.habitHint': '유민이가 <b>다 했어요</b>를 눌렀어요. 잘했으면 별 1개를 주세요. 승인하면 유민이 태블릿에 별과 오늘 미션 기록이 바로 반영돼요.',
      'parent.call.cardTitle': '유민이 부르기',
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
      'parent.praise.hint': '태블릿에 칭찬 도장이 쾅 찍히고 폭죽이 터져요. 보너스 별은 바로 유민이 별이 돼요.',
      'parent.praise.bonus': '보너스 별',
      'parent.praise.stamp': '칭찬 도장 쾅!',
      'parent.voice.title': '목소리 한마디 보내기',
      'parent.voice.hint': '짧게 녹음해 바로 보내요. 저장하지 않고 한 번만 들려줘요. (최대 5초)',
      'parent.voice.rec': '녹음',
      'parent.voice.stop': '중지',
      'parent.voice.preview': '미리 듣기',
      'parent.voice.send': '보내기',

      /* 부모님 폰 · 시간·취침 */
      'parent.time.sleepTitle': '사용 시간 제한 · 취침',
      'parent.time.sleepHint': '정한 시간에는 태블릿에 잠금 화면이 떠서 학습·앱 실행이 막혀요. 끝나기 5분·1분 전에 도래가 미리 알려 줘요.',
      'parent.time.lockOn': '시간 제한 켜기',
      'parent.time.lockStart': '잠금 시작',
      'parent.time.lockEnd': '잠금 끝',
      'parent.time.volTitle': '소리 크기 제한',
      'parent.time.ytTitle': '유튜브 키즈',
      'parent.time.mapTitle': '별 지도',
      'parent.time.eyeTitle': '눈 보호',
      'parent.time.eyeHintShort': '화면 거리 경고',
      'parent.time.eyeTitleHtml': '눈 보호 <small>화면 거리 경고</small>',
      'parent.wish.promiseTitle': '약속 쿠폰',
      'parent.wish.voiceTitle': '엄마 · 아빠 목소리',

      /* 부모님 폰 · 앱·계정 */
      'parent.acct.pushTitle': '잠금화면 알림',
      'parent.acct.slotTitle': '홈 화면 앱 연결',
      'parent.acct.updTitle': '태블릿 앱 업데이트',
      'parent.acct.mgmtTitle': '태블릿 앱 관리',
      'parent.acct.lockTitle': '부모님 화면 잠금',
      'parent.acct.roleTitle': '가족 연결 · 내 역할',
      'parent.acct.cardTitle': '계정',
      'parent.acct.refresh': '새로고침',
      'parent.acct.password': '비밀번호 변경',
      'parent.acct.langTitle': '언어 / Language',
      'parent.acct.langHint': '부모님 폰 화면의 안내 글자를 한국어와 English 중에서 고를 수 있어요. 유민이 태블릿의 학습 화면은 한국어 그대로예요.',

      /* 부모님 폰 · 프리미엄 팝업 */
      'parent.premium.title': '별별 탐험대 프리미엄',
      'parent.premium.sub': '요금제와 준비 중인 기능을 확인해요',
      'parent.premium.roadmap': '프리미엄 기능 로드맵',
      'parent.premium.saveClose': '저장하고 닫기',
      'parent.group.call': '생활 미션 · 칭찬 · 목소리',
      'parent.group.time': '시간 · 소리 · 영상 · 눈 보호',
      'parent.group.wish': '약속 쿠폰 · 목소리',
      'parent.group.acct': '알림 · 앱 연결 · 계정',
      'parent.group.report': '최근 30일 사용 기록',
      'parent.group.default': '세부 설정',
      'parent.rep.monthTitle': '이번 달 사용',
      'parent.rep.daysTitle': '날짜별 자세히',
      'parent.rep.monthsTitle': '월별',
      'parent.rep.total': '총 사용',
      'parent.rep.days': '출석일',
      'parent.rep.edu': '<i style="background:#4cc47c"></i>교육·학습',
      'parent.rep.video': '<i style="background:#f4765c"></i>유튜브·영상',
      'parent.rep.other': '<i style="background:#cfc9e8"></i>기타',
      'parent.rep.more': '지난 30일 모두 보기'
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
      'kid.external.title': '📚 Learning reward from other apps',
      'kid.external.hint': 'Come back after studying in a learning app and we will check the time.',
      'kid.reward.title': 'YouTube Kids',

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
      'kid.guardian.sub': 'Internet · Account · App updates · Screen pinning',
      'kid.guardian.noteTitle': 'Detailed controls are on the parent phone',
      'kid.guardian.noteBody': 'Time limits, bedtime lock, YouTube Kids time, star gifts, promise coupons and app links are all set on the parent phone (<b>parent.html</b>). Only <b>device settings</b> that a child must not touch are left on this tablet.',
      'kid.guardian.parentLink': 'Copy parent phone address',
      'kid.guardian.quick': 'Quick controls',
      'kid.guardian.pinTile': 'Screen pinning',
      'kid.guardian.pinHint': 'Can only be turned on in the tablet app',
      'kid.guardian.netTile': 'Internet',
      'kid.guardian.peekTile': 'View parent phone screen',
      'kid.guardian.castTile': 'Cast to TV',
      'kid.guardian.castHint': 'Watch bigger on the living room TV',
      'kid.guardian.netCheck': 'Check again',
      'kid.guardian.castOpen': 'Open TV connection',
      'kid.guardian.eyeTitle': 'Eye protection (distance warning)',
      'kid.guardian.eyeBody': 'When <span class="kid-name">Yumin</span> holds the screen too close to the face, Dorae appears and asks <b>Shall we step back one step?</b> It only checks every 10 seconds how large the face looks, and photos are <b>never saved or sent</b>. Turn it on or off on the parent phone, <b>Time · Bedtime</b> tab.',
      'kid.guardian.eyeState': 'Status',
      'kid.guardian.eyeAllow': 'Allow camera',
      'kid.guardian.acctTitle': 'Account',
      'kid.guardian.acctBody': 'Sign in with the <b>same account</b> as the parent phone and stars, progress and coupons carry over. This tablet still works without signing in.',
      'kid.guardian.famTitle': 'Family link · Sync',
      'kid.guardian.famBadge': 'Match records with the parent phone',
      'kid.guardian.updTitle': 'App update',
      'kid.guardian.updBadge': 'Checking',
      'kid.guardian.updBody': 'Check the app version on this tablet and download a new version right here. The web screen updates itself. <b>Remote auto update</b> can also be started from the parent phone.',
      'kid.guardian.updCheck': 'Check for updates',
      'kid.guardian.updAuto': 'Remote auto update now',
      'kid.guardian.langTitle': 'Language / 언어',
      'kid.guardian.langBody': 'Choose the language of the guidance text on this tablet. Yumin\u2019s learning screens stay in Korean.',

      /* tablet · garage */
      'kid.garage.title': '🚓 My garage',
      'kid.garage.sub': 'Tap a part picture to put it on the car, or drag it out to take it off',
      'kid.garage.open': 'Open garage ›',
      'kid.garage.desc': 'Decorate your own car!',

      /* parent phone */
      'parent.headTitle': 'Byeol Exploration Team · Parents',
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
      'parent.qtLock': 'Lock now',
      'parent.qtCall': 'Call Yumin',
      'parent.qtCallSub': 'Pick one of 6 messages',
      'parent.qtPeek': 'See screen now',
      'parent.qtPeekSub': 'Takes one snapshot',

      /* parent · login */
      'parent.login.title': 'Parent sign-in',
      'parent.login.hint': 'Sign in with the <b>same account</b> first used on the tablet and Yumin\u2019s records continue here right away.',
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

      /* parent · family link */
      'parent.join.title': 'Connect our tablet',
      'parent.join.hint': 'Enter the 6-digit code from the tablet under <b>Parents → Device settings → Family link</b>, then choose whether you are <b>Mom</b> or <b>Dad</b>. You only do this once; next time your account connects automatically.',
      'parent.join.code': 'Family code (6 digits)',
      'parent.join.role': 'My role',
      'parent.join.name': 'Name (optional)',
      'parent.join.connect': 'Connect',
      'parent.join.foot': 'When Mom and Dad each sign in with their own account, calls, voice messages and notifications show who sent them.',

      /* parent · call & praise */
      'parent.call.habitTitle': 'Daily mission check',
      'parent.call.habitHint': 'Yumin pressed <b>All done</b>. Give one star if it was done well. Approving adds the star and today\u2019s mission record to the tablet right away.',
      'parent.call.cardTitle': 'Call Yumin',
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
      'parent.praise.hint': 'A praise stamp lands on the tablet with fireworks. Bonus stars become Yumin\u2019s stars right away.',
      'parent.praise.bonus': 'Bonus stars',
      'parent.praise.stamp': 'Stamp praise!',
      'parent.voice.title': 'Send a voice note',
      'parent.voice.hint': 'Record briefly and send right away. Not saved, played only once. (max 5 seconds)',
      'parent.voice.rec': 'Record',
      'parent.voice.stop': 'Stop',
      'parent.voice.preview': 'Preview',
      'parent.voice.send': 'Send',

      /* parent · time */
      'parent.time.sleepTitle': 'Usage time limit · Bedtime',
      'parent.time.sleepHint': 'At the set time a lock screen appears on the tablet and learning and apps are blocked. Dorae gives a heads-up 5 and 1 minutes before.',
      'parent.time.lockOn': 'Turn on time limit',
      'parent.time.lockStart': 'Lock starts',
      'parent.time.lockEnd': 'Lock ends',
      'parent.time.volTitle': 'Volume limit',
      'parent.time.ytTitle': 'YouTube Kids',
      'parent.time.mapTitle': 'Star map',
      'parent.time.eyeTitle': 'Eye protection',
      'parent.time.eyeHintShort': 'Distance warning',
      'parent.time.eyeTitleHtml': 'Eye protection <small>Distance warning</small>',
      'parent.wish.promiseTitle': 'Promise coupons',
      'parent.wish.voiceTitle': 'Mom · Dad voice',

      /* parent · app & account */
      'parent.acct.pushTitle': 'Lock screen alerts',
      'parent.acct.slotTitle': 'Home screen app links',
      'parent.acct.updTitle': 'Tablet app update',
      'parent.acct.mgmtTitle': 'Tablet app management',
      'parent.acct.lockTitle': 'Parent screen lock',
      'parent.acct.roleTitle': 'Family link · My role',
      'parent.acct.cardTitle': 'Account',
      'parent.acct.refresh': 'Refresh',
      'parent.acct.password': 'Change password',
      'parent.acct.langTitle': 'Language / 언어',
      'parent.acct.langHint': 'Choose the language of the parent phone screen. Learning screens on Yumin\u2019s tablet stay in Korean.',

      /* parent · premium sheet */
      'parent.premium.title': 'Byeol Exploration Team Premium',
      'parent.premium.sub': 'Check plans and features in preparation',
      'parent.premium.roadmap': 'Premium roadmap',
      'parent.premium.saveClose': 'Save and close',
      'parent.group.call': 'Missions · Praise · Voice',
      'parent.group.time': 'Time · Sound · Video · Eye care',
      'parent.group.wish': 'Promise coupons · Voice',
      'parent.group.acct': 'Alerts · App links · Account',
      'parent.group.report': 'Usage in the last 30 days',
      'parent.group.default': 'Settings',
      'parent.rep.monthTitle': 'This month',
      'parent.rep.daysTitle': 'Day by day',
      'parent.rep.monthsTitle': 'Monthly',
      'parent.rep.total': 'Total time',
      'parent.rep.days': 'Days used',
      'parent.rep.edu': '<i style="background:#4cc47c"></i>Learning',
      'parent.rep.video': '<i style="background:#f4765c"></i>Video',
      'parent.rep.other': '<i style="background:#cfc9e8"></i>Other',
      'parent.rep.more': 'Show all 30 days'
    }
  };


  /* ── 부모님 폰 카드 안내문(원문 HTML 그대로) ───────────────── */
  var HINTS = {
    ko: {
      "parent.hint.push": "유민이가 <b>생활 미션</b>을 끝냈다고 하거나 <b>소원·약속 쿠폰</b>을 열면 이 폰의 잠금화면에 알림이 와요. 아이폰은 <b>홈 화면에 추가한 이 앱</b>에서만 알림이 와요(iOS 16.4 이상).",
      "parent.hint.slot": "태블릿 홈의 <b>한글 · 수학 · 언어 · 도서관</b> 칸과 <b>유튜브 키즈</b> 보상에 열 앱을 골라요. 태블릿이 보낸 설치 앱 목록에서 고르면 1분 안에 적용돼요.",
      "parent.hint.upd": "태블릿에 깔린 별별 탐험대 앱 버전을 확인하고, 새 버전이 있으면 태블릿이 직접 내려받아 설치해요. <b>태블릿 자동 업데이트 실행</b>을 누르면 기기 소유자(키오스크) 태블릿은 확인 창 없이 바로 설치하고 앱이 다시 켜져요. (이번 버전은 태블릿에서 한 번만 직접 설치하면 돼요.)",
      "parent.hint.mgmt": "<b>숨기기</b>는 아이 화면(홈·앱 서랍)에서만 감추고, <b>제거</b>는 태블릿에서 앱을 지워요.",
      "parent.hint.lock": "유민이가 이 폰을 열어 부모님 화면을 건드리지 못하게 <b>Face ID·지문</b> 또는 <b>4자리 PIN</b>으로 잠가요. 잠금은 지금 이 기기(브라우저)에만 걸려요.",
      "parent.hint.role": "우리 집 태블릿과 같은 기록을 쓰고, 호출·목소리·알림에 <b>내 이름(아빠/엄마)</b>이 자동으로 붙어요.",
      "parent.hint.vol": "태블릿에서 볼륨을 올려도 <b>이 크기를 넘지 않아요.</b> 아이가 유튜브 키즈에서 볼륨 키를 눌러도 1~2초 안에 다시 줄어요.",
      "parent.hint.yt": "학습을 마치면 열리는 보상이에요. 바꾼 값은 태블릿이 1분 안에 받아 가요.",
      "parent.hint.eye": "태블릿 전면 카메라로 <b>10초에 한 번</b> 얼굴이 얼마나 크게 보이는지만 살펴보고, <b>30cm 안쪽</b>으로 너무 가까워지면 도래가 나와 <b>“너무 가까워요! 한 걸음 뒤로 물러나 볼까요?”</b> 하고 알려 줘요. 사진은 <b>저장하거나 보내지 않고</b> 바로 지워요.",
      "parent.hint.promise": "“별 10개 모으면 아이스크림”처럼 현실 약속을 정해 두면, 유민이 <b>소원 쿠폰</b> 탭에서 진행률을 보며 모아요. 다 모으면 부모님께 알려요.",
      "parent.hint.report": "태블릿이 보낸 최근 30일 기록이에요. 10분마다 새로 받아요.",
    },
    en: {
      "parent.hint.push": "When Yumin says she finished a <b>daily mission</b> or opens a <b>wish or promise coupon</b>, a notification comes to this phone’s lock screen. On iPhone, notifications come only from <b>this app added to the Home Screen</b> (iOS 16.4 or later).",
      "parent.hint.slot": "Choose which app opens from the <b>Korean · Math · Language · Library</b> tiles and the <b>YouTube Kids</b> reward on the tablet home. Pick from the installed apps the tablet sent and it applies within a minute.",
      "parent.hint.upd": "Check the Byeol Explorers app version on the tablet and, when a new version is ready, the tablet downloads and installs it. Press <b>Run tablet auto update</b> and a device-owner (kiosk) tablet installs right away without a confirmation dialog and restarts the app. (For this version, install once on the tablet by hand.)",
      "parent.hint.mgmt": "<b>Hide</b> only removes an app from the child’s screen (home and app drawer); <b>Remove</b> deletes it from the tablet.",
      "parent.hint.lock": "Lock the parent screen with <b>Face ID · fingerprint</b> or a <b>4-digit PIN</b> so Yumin cannot change it if she opens this phone. The lock applies only to this device (browser).",
      "parent.hint.role": "Share the same records as our tablet. <b>Your name (Mom/Dad)</b> is added automatically to calls, voice messages and notifications.",
      "parent.hint.vol": "Even if the volume is raised on the tablet, <b>it will not go above this level.</b> If your child presses the volume key in YouTube Kids, it drops back within 1–2 seconds.",
      "parent.hint.yt": "This is the reward that opens after finishing learning. The tablet picks up a changed value within a minute.",
      "parent.hint.eye": "The tablet’s front camera checks <b>once every 10 seconds</b> only how large the face looks, and when the face comes closer than <b>30 cm</b> Dorae appears and says <b>“Too close! Shall we step back one step?”</b>. Photos are <b>not saved or sent</b> and are deleted right away.",
      "parent.hint.promise": "Set a real-life promise such as “10 stars for ice cream” and Yumin collects stars while watching the progress in the <b>Wish coupons</b> tab. When it is complete, she can tell you.",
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
      + 'html[data-lang="en"] [data-i18n],html[data-lang="en"] [data-i18n-html]{overflow-wrap:anywhere;word-break:keep-all}'
      + 'html[data-lang="en"] .tab b,html[data-lang="en"] .gq-name,html[data-lang="en"] .qt-name,'
      + 'html[data-lang="en"] .sa-title,html[data-lang="en"] .label,html[data-lang="en"] .chipbtn,'
      + 'html[data-lang="en"] .btn,html[data-lang="en"] .mini{line-height:1.15}'
      + 'html[data-lang="en"] .tab b{font-size:11.5px;letter-spacing:-.01em}'
      + 'html[data-lang="en"] .qt-name,html[data-lang="en"] .gq-name{font-size:.95em}';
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
    '켜짐 · 조용한 화면 캡처 가능': 'On · silent screen capture ready',
    '꺼짐 · 한 번만 켜 주세요': 'Off · please turn it on once',
    '켜짐 · 학습 잠금': 'On · learning locked',
    '화면 보기 권한 켜기': 'Allow screen view',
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

  function trNode(node) {
    if (!node || node.nodeType !== 3) return;
    var p = node.parentNode;
    if (!p || /^(script|style|textarea|title)$/i.test(p.nodeName || '')) return;
    var raw = node.nodeValue;
    if (!raw) return;
    var key = raw.trim();
    if (!key) return;
    if (current === 'en') {
      var en = STATUS_EN[key];
      if (!en && /^\d+\s*개$/.test(key)) en = key.replace(/\s*개$/, '');
      if (en && node.__koText !== raw) {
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
