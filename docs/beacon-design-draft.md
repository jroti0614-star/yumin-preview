# 별별 탐험대 · BYO BLE 비콘 설계 초안

> 상태: **Phase 1(웹 규격) 반영 완료 · 설계 초안** — `settings.beacon`(부모 설정)·`book.beacon`(태블릿 현재 상태)의 정규화·보존·병합이 `sync.js`와 `parent.html normalize()`에 반영됐습니다(web-build `20261228-02`). **부모 화면 UI·알림 푸시 `kind`(Edge Function)·안드로이드 변경·실기기 스캔은 아직 미반영**입니다.
> Phase 0: `settings.plan: "free"` 자리 확보(`sync.js`, web-build `20261228-01`).
> 기준일: 2026-12-28
> 근거 문서: 구글 드라이브 `Byeol Kids/04_QA기획/2026-12-27_ByeolKids_비콘플러스_최종기획서.md` (id `1xky5sN25PNYCWcrHl9m4o2jX8veyd32o`)
> 근거 코드: `yumin-preview/sync.js`, `yumin-preview/parent.html`, `yumin-preview/supabase/functions/send-parent-push/index.ts`, `yumin-lanucher/app/src/main/AndroidManifest.xml`, `yumin-lanucher/app/src/main/java/com/yumin/launcher/FamilyWatchService.kt`

---

## 1. 개요

### 1.1 목적

- **기본 런처는 평생 무료**로 두고, DB/설정에 `plan: "free"` 자리만 미리 확보한다. 기존 기능(눈 보호·차고 꾸미기·별 지도·도래·기본 부모 제어)은 잠그지 않으며 아이 화면에 유료/업그레이드 배너를 띄우지 않는다.
- 집 Wi-Fi 귀가 감지(`"아빠/엄마 왔다!"` 아이 화면 알림)는 **제외(기본 OFF)**.
- 별도 하드웨어 구매 없이, 아이 가방·매일 챙기는 물건에 붙이는 **BYO iBeacon(BLE) 1개**와 태블릿 블루투스만으로 3가지 기능을 제공한다. 부모용 비콘·NFC는 필요 없다(샤오신 패드 프로 13 등 NFC 미지원 기기 호환).

### 1.2 확정 / 제외 / 미확정 구분

| 구분 | 항목 |
|---|---|
| **[확정]** 평생 무료 기본판 | 눈 보호, 차고 꾸미기, 별 지도, 도래, 기본 부모 제어(시간 제한, 원격 화면 끄기, 부모 화면 기본 상태 확인). 기존 기능 잠금·유료 배너 없음. `plan: "free"` 필드만 확보. |
| **[확정]** 비콘 기능 3종 (`비콘 기능 활성화` 토글, **기본 OFF**) | ① 혼자 귀가 안심 알림 ② 일정 연동 출발 지연 알림 ③ 마법 열쇠 / 근접 인사 |
| **[확정]** 하드웨어 전제 | iBeacon(BLE)만 개인 구매, 부모용 비콘 불필요, NFC 불필요. 태블릿은 아이 가방 비콘 **1개**를 감지하는 구조 |
| **[확정] 1차 실기기 (2026-12-28)** | **ConkMile DX-CP35** (알리익스프레스) — 단품 `₩6,620` 무료배송(테스트 편의로 3개 묶음 `₩11,650`, 개당 약 `₩3,883`으로 장바구니 교체·결제 대기), 예상 도착 1/5~11일. BLE 5.1 `DA14531`, CR2032 교체형, iBeacon/Eddystone, iOS `DX-SMART` 앱으로 설정 |
| **[확정] 등록 시 모델명 표시 (2026-12-28)** | BLE 광고 패킷에 `deviceName`이 실려 오면 자동 표시(표시 전용 `settings.beacon.deviceName`에 보관, 매칭에는 미사용). 없으면 `이름 없음 (끝 4자리)`로 표시하고 부모가 직접 별명(`label`)을 입력 — `끝 4자리`는 원본 UUID가 아니라 `idHash`의 마지막 4글자 |
| **[확정] 비콘 방해금지 시간대 (2026-12-28)** | 기존 사용자 방해금지 `22:00~07:00`을 비콘 알림에도 그대로 적용(`quietStart`/`quietEnd` 기본값). 이 시간에는 푸시하지 않고 상태만 기록 |
| **[확정] 부모 폰 위젯 제외 (2026-12-28)** | 위젯 없이 먼저 진행한다. iOS `WidgetKit` 하루 40~70회 갱신·라이브 액티비티 8시간 제약 때문에 레드팀 검토(뮤즈 `seq 912`·토토 Cue `seq 913`)는 보류, 위젯은 Phase 3 뒤 별도 검토 |
| **[확정]** 연령 범위 | 유아(3~5세): 기본 런처 + 선택형 `'집에 있음 / 외출 중'` 재실 배지. 초등 저학년: 귀가 안심·출발 지연 알림 메인 대상 |
| **[확정]** 안정성·개인정보 기준 | 하트비트(오프라인 표시), 비콘 마지막 감지 시각 표시, Doze/제조사 절전 대응, GPS·출입 이력 미저장(현재 상태만 덮어쓰기), 비콘 ID 해시/최소 저장, 가족 RLS 잠금, `neverForLocation` 선언, 만 14세 미만 법정대리인(부모) 동의, 아이 앱 내 결제 유도 금지 |
| **[제외]** | 집 Wi-Fi `"아빠/엄마 왔다!"` 아이 화면 알림(승현 님 피드백으로 제외/기본 OFF), 알림장 사진 자동 읽기(AI API), 자잘한 루틴 체크리스트 |
| **[케이 참고 의견 — 미확정]** | 귀가 3분 연속 감지·출발 3분 이상 연속 미감지 디바운스(내부 수치 숨김), 부모 귀가를 아이 알림 대신 부모 폰 조용한 리포트(외부 30분 이상·하루 1회 쿨다운·0분/심야 미발송)로 전환, 알림 액션 버튼 5종 검토(`지금 화면 끄기` 주머니 오터치/갈등 위험, `직접 확인함` 문구, 부부 동시 클릭 방지 요청 ID 선착순 1회, iOS `authenticationRequired`·4~6자·실패 피드백), 귀가 재알림 시간 선택(`10 / 20 / 30분`), 출발 지연 알림에 비콘 부착 안내 문구(가방 고리형/매일 챙기는 물건) |
| **[미확정 · 레드팀 보류]** | 부모 폰 위젯 세부 방향(홈 화면 원탭 리모컨 위젯 `+10분 허용`·`부르기`·`지금 보기` + 상태 변경 푸시 1통 등) — **위젯 없이 먼저 진행** 확정에 따라 Phase 3 이후 재검토 |
| **[미확정]** | 케이 참고 의견의 반영 범위(아래 행), 비콘 도착·실기기 수신 검증 뒤 Phase 2(Android) 착수 시점 |

### 1.3 기존 구조 위에 얹는 원칙

- 서버는 기존 `family_state` 한 행(`id`, `book`, `settings`, `updated_at`, `book_updated_at`, `settings_updated_at`)을 그대로 쓴다. **새 테이블·새 RLS 정책 없이** `settings.beacon`(부모가 씀)과 `book.beacon`(태블릿이 씀)만 추가한다.
- 태블릿의 상시 감시는 이미 있는 `FamilyWatchService`(포그라운드 `specialUse` 서비스, 7초 폴링·20초 presence 기록)가 그대로 맡고, 그 안에 **비콘 스캐너 모듈**을 조건부로 붙인다. 두 번째 상시 포그라운드 서비스를 만들지 않는다.
- 부모 폰 알림은 기존 `notifyParent()` → `send-parent-push` Edge Function 경로를 쓴다. 이 함수는 알림 문구·URL을 **서버 소유(COPY 화이트리스트)** 로만 보내므로, 비콘용 `kind`를 COPY에 추가한다(현재 `habit`·`coupon`·`promise`·`test` 4종뿐).
- Phase 1(웹 규격)은 `sync.js`·`parent.html normalize()`·`index.html` 캐시버스터만 손댔다. **아이 화면·부모 화면에 새 비콘 UI(토글·카드·버튼)는 아직 없다**(`parent.html`은 값을 보존만 하고 화면에 그리지 않는다). APK(`yumin-lanucher/`)와 Supabase Edge Function 배포는 이번 범위 밖이다.

---

## 2. 데이터 구조

### 2.1 `settings.plan` — Phase 0로 반영 완료

- `sync.js` `DEFAULTS`에 `plan: 'free'` 추가(주석: 무료 기본판·추후 확장 자리 확보, 기존 기능은 잠그지 않는다).
- `normalizeSettings(s)`에서 `s.plan`이 문자열이고 `/^[a-z][a-z0-9_-]{0,19}$/`에 맞으면 그대로, 아니면 `'free'`로 보존.
- 이 필드는 **표시·잠금에 쓰지 않는다.** 지금은 값만 저장·보존한다.

> ✅ **Phase 1 반영 완료(2026-12-28)**: `parent.html`의 `normalize()`(3512행 부근)에 `plan` 보존과 `beacon` 정규화(`normalizeBeacon(b)`)를 추가했다. 부모 폰이 설정을 저장해도 서버 사본의 `plan`·`beacon`이 빠지지 않는다. `plan`은 지금처럼 저장·보존만 하고 표시·잠금에는 쓰지 않는다.

### 2.2 `settings.beacon` — 부모 설정 (Phase 1 웹 규격 **반영 완료**)

`sync.js` `DEFAULTS.beacon` + `normalizeBeacon(b)`로 정규화하고(`normalizeSettings(s).beacon`), `parent.html`의 `normalizeBeacon(b)`도 같은 규칙으로 `beacon`을 보존한다. **화면 노출·스캔은 없다**(기본 `enabled: false`).

```json
"beacon": {
  "enabled": false,              // '비콘 기능 활성화' 토글 (기본 OFF)
  "idHash": "",                  // 비콘 식별 해시만 저장 — base64url 22자 (원본 UUID/major/minor 미저장)
  "deviceName": "",              // BLE 광고의 deviceName (있을 때만 · 표시 전용 ≤ 32자 · 매칭 미사용)
  "label": "유민이 가방",         // 부모가 붙이는 별명 (≤ 20자)
  "pairedAt": 0,                 // 비콘 등록 시각 (epoch ms)
  "consentAt": 0,                // 만 14세 미만 법정대리인(부모) 동의 시각 (epoch ms)
  "consentVersion": "",
  "awayMin": 30,                 // 외출 인정 최소 시간(분) — 10~120, 기본 30
  "returnNudgeMin": 20,          // '나 왔어!' 미입력 재알림(분) — 10/20/30만 (케이 참고 의견 · 기본 초안 값, 미승인)
  "departureOn": true,           // 일정 연동 출발 지연 알림 사용
  "departures": [                // 출발 일정 (최대 8개, 부모가 직접 등록)
    { "id": "d1", "label": "학교", "time": "08:10", "days": [1, 3, 5], "date": "", "enabled": true }
  ],
  "magicOn": false,              // 마법 열쇠 / 근접 인사 — 기본 OFF
  "quietStart": "22:00",         // 알림 무발송 시작 (확정: 사용자 방해금지 22:00~07:00 그대로 적용)
  "quietEnd": "07:00",
  "muteDate": "",                // '오늘만 끄기' 날짜 (YYYY-MM-DD) — 그날 하루만 출발 지연 알림 무발송
  "updatedAt": 0
}
```

- **표시 이름 규칙(확정 2026-12-28)**: 등록 화면 표시 순서는 `label` → `deviceName` → `이름 없음 (끝 4자리)`.
  - BLE 광고 패킷에 `deviceName`이 실려 오면 그 값을 자동으로 보여 주고 `settings.beacon.deviceName`에 보관한다(최대 32자, 제어문자·`<`·`>` 제거). **표시 전용이며 매칭에는 절대 쓰지 않는다**(매칭은 `idHash`만).
  - `deviceName`이 없으면(표준 iBeacon 패킷에는 모델명 칸이 없음) `이름 없음 (끝 4자리)`로 표시하고, 부모가 직접 별명(`label`, 예: `유민이 가방`)을 입력한다. `끝 4자리`는 원본 UUID가 아니라 **`idHash`의 마지막 4글자**(`idHash.slice(-4)`)다 — 원본 식별자는 저장하지 않으므로 해시 끝에서만 구분한다.
- `days`는 0=일~6=토, `date`가 있으면 그 날짜 하루만(일회성) 일정.
- `idHash` 계산(제안): `base64url(sha256("byeol-beacon-v1|" + familyId + "|" + uuid소문자 + "|" + major + "|" + minor)).slice(0, 22)`.
  - 스캔 때마다 광고 패킷(iBeacon 0x004C manufacturer data)에서 같은 해시를 계산해 `idHash`와 비교만 한다. **원본 UUID·major·minor는 서버에도, 로그에도, SharedPreferences에도 저장하지 않는다**(로컬에도 해시만 저장).
- **정규화 규칙(Phase 1 반영, `sync.js`·`parent.html` 동일)**:
  - `enabled`는 `true`일 때만 true, 기본 false. `magicOn`도 `true`일 때만 true, 기본 false. `departureOn`은 false일 때만 false, 기본 true.
  - `idHash`는 `/^[A-Za-z0-9_-]{22}$/`만 허용. 원본 UUID 문자열(36자·하이픈)·23자 이상·숫자·배열 등은 `''`로 버린다.
  - `deviceName` 32자·`label` 20자·`consentVersion` 20자 제한(제어문자·`<`·`>` 제거·trim).
  - `awayMin` 10~120 정수, `returnNudgeMin`은 `{10,20,30}`만(그 밖은 20).
  - `departures`는 최대 8개. 항목은 `{id, label, time, days, date, enabled}` — `time` `HH:MM`, `date` `YYYY-MM-DD`(월 01~12·일 01~31), `days` 0~6 중복 제거·정렬. `time`이 틀리거나 `days`·`date`가 모두 비면 버리고, `id`는 영문·숫자·`_`·`-` 최대 24자(없으면 `d1`… 부여), 중복 id는 뒤 항목 무시.
  - `quietStart`/`quietEnd` `HH:MM`만(기본 `22:00`/`07:00`), `muteDate` `YYYY-MM-DD`만(아니면 `''`), `pairedAt`·`consentAt`·`updatedAt` ≥0 정수.
  - `s.beacon`이 없거나 배열·문자열·숫자여도 위 기본 객체를 새로 만든다. `enabled`가 false여도 다른 필드는 보존하되 스캔은 돌지 않는다.

### 2.3 `book.beacon` — 태블릿 현재 상태 (Phase 1 웹 규격 **반영 완료**)

"기록"이 아니라 **현재 상태 한 덩어리**다. 서버에는 항상 최신 값만 덮어쓰고 이력(배열·로그)을 남기지 않는다. **Phase 1에서는 `sync.js`의 `cleanBeaconState()`/`mergeBeaconState()`가 `mergeBook`에서 이 값을 보존·병합만 한다**(양쪽에 없으면 키를 만들지 않는다 — 기존 사용자 문서 그대로). 실제로 쓰는 것은 Phase 2의 안드로이드(`FamilyWatchService`)다.

```json
"beacon": {
  "state": "home",               // "home" | "away" | "unknown" (스캔 시작 직후·해석 불가는 unknown)
  "stateSince": "2026-12-28T08:42:00+09:00",   // 현재 상태가 시작된 시각 (하나만)
  "lastSeenAt": "2026-12-28T08:41:30+09:00",   // 비콘 마지막 감지 시각 (배터리 방전 오인 방지)
  "lastRssi": -62,               // 마지막 신호 세기 (정수, 0~-100)
  "awayNotifiedAt": "2026-12-28T09:12:00+09:00",  // 이번 귀가 건 부모 알림을 보낸 시각 (''이면 미발송)
  "nudgeSentAt": "2026-12-28T09:32:00+09:00",     // 재알림 보낸 시각 (''이면 미발송)
  "returnAck": { "date": "2026-12-28", "at": "2026-12-28T08:45:10+09:00" }, // 아이 '나 왔어!' 확인 (없으면 null)
  "departureNotified": { "date": "2026-12-28", "id": "d1", "at": "2026-12-28T08:10:05+09:00" }, // 출발 지연 알림 1회 보장 (없으면 null)
  "lastGreetAt": "2026-12-28T16:20:00+09:00",  // 마법 열쇠 연출 마지막 시각 (쿨다운용, ''이면 없음)
  "scanOk": true,                // 스캔이 실제로 돌고 있는지
  "scanReason": "",              // "", "permission" | "bt_off" | "unsupported" | "no_hash"
  "tabletAt": "2026-12-28T08:45:00+09:00",     // 태블릿 생존 신호 (하트비트)
  "consentAck": "2026-12-27T21:00:00+09:00"    // 부모 동의 시각을 태블릿이 확인한 값
}
```

- **하트비트**: 기존 `book.presence.updatedAt`(화면 앞 10초·화면 뒤 FamilyWatchService 20초 기록)이 이미 생존 신호다. 부모 화면은 기존처럼 75초 넘게 갱신이 없으면 `오프라인`으로 표시하고, 비콘 카드에는 `"태블릿 오프라인 · 마지막 연결 N분 전"`과 `"비콘 마지막 감지 N시간 전"`을 함께 보여 준다. `tabletAt`은 비콘 상태를 올릴 때 같이 갱신한다.
- **정규화·병합 규칙(Phase 1 반영, `sync.js`)**: 시각은 ISO 문자열로 통일하고 빈 문자열 `''`이면 아직 없음(알림 미발송), `returnAck`·`departureNotified`는 없으면 `null`. `state`는 `home|away|unknown`만(그 밖은 `unknown`), `scanReason`은 `''|permission|bt_off|unsupported|no_hash`만, `lastRssi`는 0~-100 정수(그 밖은 0), `tabletAt`·`stateSince`·`lastSeenAt`이 모두 없으면 잘못된 값으로 보고 버린다. 병합은 `tabletAt`(없으면 `stateSince`→`lastSeenAt`)이 더 새로운 문서의 상태(`state`·`stateSince`·`lastSeenAt`·`lastRssi`·`scanOk`·`scanReason`·`tabletAt`)를 쓰고, `awayNotifiedAt`·`nudgeSentAt`·`lastGreetAt`·`consentAck`는 더 늦은 시각, `returnAck`·`departureNotified`는 더 최신 항목을 남긴다("최신 우선" 방식).

### 2.4 알림(푸시) `kind` 추가 (초안 — **미반영**, Edge Function 배포는 Phase 2/3에서)

`send-parent-push`의 `COPY`에 추가할 종류(문구는 서버 소유):

| kind | 언제 | 문구(안) |
|---|---|---|
| `beaconReturn` | 외출 → 귀가 확정 | "🏠 유민이가 집에 온 것 같아요" / "가방 비콘이 다시 잡혔어요. '나 왔어!'를 눌렀는지 확인해 주세요." |
| `beaconNudge` | 귀가 N분 뒤 '나 왔어!' 미입력 | "🏠 아직 '나 왔어!'를 누르지 않았어요" |
| `beaconDeparture` | 출발 시각인데 아직 집(비콘 감지 중) | "⏰ 아직 집에 있어요" / "출발 시간이 지났어요. 태블릿으로 불러 주세요." |
| `beaconTest` | 설정 화면 "알림 시험" | 기존 `test` 재사용 가능 |

---

## 3. 3종 기능 동작 흐름과 엣지 케이스

### 3.0 공통 상태 기계 (태블릿)

디바운스 상수는 **코드 내부에만** 두고 설정 화면에 노출하지 않는다(케이 참고 의견, 수치는 제안값):

```
CONTINUE_HOME_MS = 180_000   // 3분 연속 감지 → home 확정
CONTINUE_AWAY_MS = 180_000   // 3분 연속 미감지 → away 확정
GAP_TOLERANCE_MS = 60_000    // 광고 1~2건 건너뜀 허용
NEAR_RSSI        = -65       // '가까움' 기준 (마법 열쇠)
```

- 시작 시 상태는 `unknown`(저장된 마지막 상태·시각이 있으면 복원).
- `home → away`: 마지막 감지 이후 3분 넘게 광고가 없을 때만. 시작 직후 비콘이 없을 때(아이가 이미 가방을 들고 나간 뒤 태블릿을 켠 경우)는 **`unknown`으로 남고 귀가 알림의 "외출"로 치지 않는다**.
- `away → home`: 3분 연속 감지로 확정. 이때 `away`였던 시간이 `awayMin`(기본 30분) 이상이고 방해금지 시간이 아니면 **귀가 안심 알림**.
- 상태 변화가 없으면 서버 PATCH는 `lastSeenAt`만 30초~1분 간격으로 갱신(쓰기 최소화).

### 3.1 기능 1 — 혼자 귀가 안심 알림

1. (외출) 아이가 비콘 단 가방을 들고 나감 → 3분 연속 미감지 → `state: "away"`, `stateSince` 기록. 부모 알림 없음(가벼운 리포트 안은 케이 참고 의견으로 보류).
2. (귀가) 30분 이상 뒤 비콘 재감지 → 3분 연속 감지 → `state: "home"`.
3. 태블릿: `away`였던 시간 ≥ `awayMin`이면
   - 부모 폰에 `beaconReturn` 푸시 1통(`awayNotifiedAt` 기록),
   - 아이 화면(런처가 앞에 있을 때)에 **`나 왔어!`** 큰 버튼 카드 표시. 누르면 `returnAck` 기록 → 부모 화면 카드에 "유민이가 나 왔어요!" 표시(추가 푸시 없음).
4. 재알림: 귀가 알림을 보낸 뒤 `returnNudgeMin`(10/20/30분, 기본 20) 안에 `returnAck`가 없으면 `beaconNudge` 1통(`nudgeSentAt`). **같은 귀가 건에서 재알림은 최대 1통.**
5. 쿨다운: 같은 날 같은 외출 건 중복 금지(하루 여러 번 외출한다면 각각 1통씩은 가능하되 3시간 내 연속 푸시 없음). 방해금지(22:00~07:00 — **확정**, `settings.beacon.quietStart/quietEnd`)에는 푸시하지 않고 상태만 기록, 다음날 아침 부모 화면 카드에 "어젯밤 21:50 귀가" 표시.
6. 유아(3~5세) 모드: 부모 동의하에 `나 왔어!` 카드 대신 조용한 재실 배지(`집에 있음 / 외출 중`)만 표시.

### 3.2 기능 2 — 일정 연동 출발 지연 알림

1. 부모가 `parent.html`에서 출발 일정을 등록(`label`, `time`, `days`/`date`).
2. 태블릿 `FamilyWatchService`가 매 폴링(7초)마다 오늘 요일에 해당하는 일정을 확인하고, `time`이 된 순간에만 판정한다(서버 시각 기준, 기기 시계 오차 보정 포함):
   - `state === "home"`(또는 `lastSeenAt`이 3분 이내) **그리고** `muteDate !== 오늘` **그리고** `departureNotified`(오늘·그 일정) 없음 → `beaconDeparture` 푸시. "아직 집에 있어요".
   - `state === "away"` 이거나 `lastSeenAt`이 오래됨 → **무알림(제시간 출발)**.
   - 방해금지 시간·`quiet` → 무알림.
3. 부모 1탭 액션(부모 화면 카드에서):
   - `🔊 태블릿으로 부르기`: 기존 `remoteCommand`(kind `praise`/`voice`)를 기록 → FamilyWatchService가 7초 안에 처리(기존 "유민이 부르기" 경로 재사용).
   - `오늘만 끄기`: `settings.beacon.muteDate = 오늘` — 오늘 남은 출발 일정 무알림.
4. 부착 안내 문구(케이 참고 의견): `parent.html` 설정 화면에 "비콘은 가방 고리나 매일 챙기는 물건에 붙여 주세요. 다른 가방을 메고 나가면 오인할 수 있어요." 표시.
5. 알림 1회 보장: `departureNotified`에 `(date, id)`를 기록해 같은 일정으로 두 번 보내지 않는다.

### 3.3 기능 3 — 마법 열쇠 / 근접 인사

- `magicOn`이 true이고 비콘이 **새로 가까워졌을 때**(`NEAR_RSSI` 이상 3연속 광고, 그리고 마지막 `lastGreetAt`에서 30분 이상 지남) 런처에 로컬 연출 이벤트를 보낸다:
  - 도래 인사 반응, 비밀 차 시동음·전조등 반짝, 짧은 비밀 사운드 중 하나(무작위 또는 시간대별).
- 태블릿 로컬에서만 처리하고 부모 알림·서버 이력은 남기지 않는다(`lastGreetAt` 하나만). 아이가 다른 앱을 보고 있으면 연출은 건너뛰고 런처로 돌아왔을 때가 아니라 그냥 넘긴다(방해 금지).
- 런처 웹과의 연결은 기존 NativeBridge 패턴(웹 → `AndroidBridge` 메서드)으로 이벤트 큐 하나를 추가하는 수준으로 한다.

### 3.4 엣지 케이스

| 상황 | 동작 |
|---|---|
| **태블릿 오프라인** | 상태 PATCH 실패 → 로컬에 상태 유지, 재연결 시 최신 상태 한 번에 PATCH. 부모 화면은 presence 경과 시간으로 `오프라인 · 마지막 연결 N분 전` 표시. 오프라인 동안 놓친 귀가 알림은 **복구 후 10분 이내일 때만** 보내고 그 뒤면 부모 화면 카드에만 반영. |
| **화면 꺼짐 / Doze** | 기존 `FamilyWatchService`의 `specialUse` FGS가 스캔을 유지한다. `SCAN_MODE_LOW_POWER`(duty cycle) 기본, 화면 켜짐·스캔 이벤트 수신 시에만 짧게 `SCAN_MODE_BALANCED`. 제조사(ZUI) 절전이 죽이면 7초 폴링과 `START_STICKY`로 재시작되지만, **설정 화면에서 배터리 최적화 제외·자동 시작 허용 안내**(딥링크)를 띄운다. 실기기에서 8시간 방치 검증. |
| **비콘 배터리 방전** | 광고가 끊김 → `lastSeenAt`이 계속 오래됨. 부모 화면에 `"비콘 마지막 감지: N시간 전"`을 항상 표시하고, `home`인데 24시간 넘게 감지가 없으면 `"비콘 배터리를 확인해 주세요"` 경고. `lastSeenAt`이 오래된 상태를 "출발함"으로 오인하지 않도록 판정에서 `away`가 아니라 **`unknown`(확인 불가)** 으로 취급한다. |
| **블루투스 꺼짐/권한 없음** | 스캔 시작 실패 → `book.beacon.scanOk: false`, `scanReason: "bt_off" | "permission"` → 부모 화면에 `"태블릿에서 비콘 스캔이 꺼져 있어요"` 안내 + 설정 안내. 이 상태에서는 귀가·출발 알림을 보내지 않는다(오인 방지). |
| **맞벌이 부부 동시 조작** | 부부가 같은 순간 `오늘만 끄기`·`부르기`를 누르는 경우: 부모 화면이 바뀐 필드만 PATCH(기존 2026-12-18 B-1 방식)하고, **요청 ID + 선착순 1회** 규칙(케이 참고 의견)으로 `remoteCommand.id` 비교·`updated_at` 낙관 잠금처럼 **조건부 PATCH(0행 응답 → 최신 상태 새로고침)** 로 처리한다. 먼저 누른 쪽만 적용, 뒤에 누른 부모에게는 "이미 처리됨" 표시(iOS `authenticationRequired`·4~6자·실패 피드백은 참고 의견). "지금 화면 끄기"는 주머니 오터치·갈등 위험이 있어 1탭 액션에 넣지 않는 안이 검토 중. |
| **앱 재시작·재부팅** | SharedPreferences에 `state`, `stateSince`, `lastSeenAt`, `awayNotified`만 저장해 복원. 재부팅 중 `away→home`이 일어났으면 시작 후 첫 3분 연속 감지 때 귀가로 판정하되 `stateSince`(마지막 외출 시각)이 있으면 외출 시간으로 계산한다. |
| **기기 시계 오차·자정 경계** | 일정 판정은 날짜 경계에서 시간대(Asia/Seoul) 기준 `HH:MM`; `date`/`muteDate`는 로컬 날짜. 외출 시간은 경과 ms로 계산(시계 변경 영향 최소화). |
| **같은 비콘을 여러 대가 볼 때** | 가족당 태블릿 1대 기준(현재 구조와 동일). 부모 폰은 스캔하지 않는다. |
| **NFC 미지원 기기 / 블루투스 없는 기기** | `<uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />`. 지원 안 되면 `비콘 기능 활성화` 토글을 숨기고 `scanReason: "unsupported"`. |

---

## 4. 안드로이드 권한·서비스 구조

### 4.1 기존 구조 요약 (근거 코드)

- `AndroidManifest.xml`: `minSdk = 24`, `compileSdk/targetSdk = 34`. 현재 포그라운드 서비스는 `ReturnOverlayService`·`FamilyWatchService`(`specialUse`), `EyeGuardService`(`camera`) 3개. 권한: INTERNET, PACKAGE_USAGE_STATS, ACCESS_NETWORK_STATE, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, USE_BIOMETRIC, REQUEST_INSTALL_PACKAGES, SYSTEM_ALERT_WINDOW, FOREGROUND_SERVICE(+SPECIAL_USE/CAMERA), VIBRATE, POST_NOTIFICATIONS, CAMERA. **블루투스·위치 권한은 아직 없음.**
- `FamilyWatchService.kt`(약 1,612줄):
  - 7초마다 `family_state.settings` 한 줄 GET (`INTERVAL_MS = 7_000`), 화면 꺼짐 `IDLE_MS = 30_000`, 실패 `RETRY_MS = 15_000`, 인증 실패 `AUTH_IDLE_MS = 60_000`.
  - `applySettings()`가 `screenOffAt`, `remoteCommand`, `remoteLock`, `maxVolumePct`, `eyeNearCm`, `eyeIntervalSec`, `ytEndAction`을 처리.
  - 웹이 뒤에 있을 때 20초마다 `book.presence` PATCH(`PRESENCE_MS = 20_000`, `updated_at` 낙관 잠금). `buildPresence()`가 `state`, `activity`, `battery`, `app` 버전, `watch`를 싣는다.
  - `maybeRefreshToken`으로 열쇠 갱신, 네트워크 복구 콜백(`registerNetworkRecovery`, `ACTION_WAKE`), `START_STICKY`.
  - `showCallOverlay()` 오버레이, TTS, `playClip()` 등 알림 연출 인프라 있음.
- `sync.js`: 로그인 후 10초(`POLL_MS`)마다 설정을 내려받고 1.5초(`PUSH_DELAY`) 뒤 올림. `watchConfig()`가 서비스에 URL·anonKey·familyId·토큰을 넘김. `notifyParent()`가 `send-parent-push`를 호출.

### 4.2 추가할 매니페스트 선언 (초안, **미반영**)

```xml
<!-- 비콘(BLE) — 위치 없이 스캔(neverForLocation). GPS·위치 권한은 쓰지 않는다 -->
<uses-permission android:name="android.permission.BLUETOOTH_SCAN"
    android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />
```

- `BLUETOOTH_SCAN`·`BLUETOOTH_CONNECT`는 **Android 12(API 31) 이상**에서만 의미가 있다. API 24~30에서 BLE 스캔은 `ACCESS_FINE_LOCATION`이 강제되어 개인정보 기준과 충돌하므로, **비콘 기능은 API 31 이상에서만 켠다**(그 아래 기기는 토글 숨김·`unsupported`). 샤오신 패드 프로 13(ZUI, Android 13+ 추정)은 해당.
- `neverForLocation`을 쓰면 `ScanResult`의 위치 파생 정보(비콘 위치 추정)를 쓰지 않겠다는 선언이므로, iBeacon 광고 패킷의 제조사 데이터(0x004C) 파싱만 하고 `BluetoothAdapter` 위치 API는 부르지 않는다.
- `FamilyWatchService`는 이미 `FOREGROUND_SERVICE_SPECIAL_USE` 선언이 있어 새 서비스 타입 추가 없이 스캔을 붙인다. 단 Play 정책상 서브타입 설명(`PROPERTY_SPECIAL_USE_FGS_SUBTYPE`)에 비콘 근접 감지를 한 줄 추가한다:
  `"...and BLE beacon proximity for the child's bag safety (no location)."`

### 4.3 서비스 내부 모듈 구조 (제안)

새 파일 `BeaconWatch.kt` (FamilyWatchService가 소유·호출):

```
BeaconWatch(
  ctx, prefs, onStateChanged(state, reason)
)
- start(idHash, familyId): BluetoothLeScanner.startScan(filters=[], settings=LOW_POWER, cb)
- stop(): stopScan
- onScanResult: manufacturerSpecificData(0x004C) → [02 15 | uuid16 | major2 | minor2 | txPower1]
      → hash 계산 → idHash 일치하면 lastSeenAt=now, lastRssi=rssi 갱신
      → 디바운스(3분) 상태 기계 → onStateChanged("home"|"away"|"unknown")
- 권한 확인: BLUETOOTH_SCAN(31+) && BluetoothAdapter.isEnabled(BLUETOOTH_CONNECT) 실패 시 reason 반환
- 상태는 SharedPreferences(KEY_BEACON_STATE JSON)에 현재 값만 저장
```

- FamilyWatchService 통합 지점:
  1. `applySettings()`에서 `settings.beacon.enabled`·`idHash` 변경을 감지해 `BeaconWatch.start/stop` (enabled=false면 스캔·상태 갱신 모두 정지, `book.beacon`은 남겨 두어 부모 화면에 "꺼짐" 표시).
  2. 20초 presence 쓰기(`maybeWritePresence`) 때 `book.beacon` 한 덩어리를 같이 PATCH(웹이 앞에 있을 때는 웹 `sync.js`가 같은 구조로 기록).
  3. 상태 전이(`away→home` 등) 시 `notifyParent('beaconReturn', …)` 호출(또는 Edge Function 직접 POST — 기존 `httpCall` 재사용).
  4. 출발 일정 판정은 7초 폴링 안에서 분 단위 비교(이미 도는 타이머 재사용, 추가 알람 없음).
  5. 마법 열쇠 이벤트는 로컬 플래그 + 브리지 이벤트로 웹에 전달.
- **배터리**: 20초 서버 쓰기는 기존하고, 비콘은 광고가 ~1초마다 오므로 "상태가 바뀐 뒤 첫 몇 초" 빼고는 콜백을 `lastSeenAt`만 갱신하도록 최소화. 스캔 duty cycle은 LOW_POWER 기본, 하루 배터리 소모 실측 검증.

### 4.4 권한 요청·안내 흐름 (보호자 화면)

1. 보호자 잠금 뒤 `비콘 기능 활성화` 토글 ON → 부모 동의 체크(만 14세 미만 법정대리인 동의, `consentAt` 기록) → Android 12+ 권한 요청 `BLUETOOTH_SCAN`+`BLUETOOTH_CONNECT`(런타임).
2. `비콘 등록`: 15초 스캔 → 잡힌 iBeacon 목록(신호 세기 순) → 하나 선택 → `idHash` 저장 → `pairedAt`.
   - **표시 이름(확정 2026-12-28)**: 광고 패킷에 `deviceName`이 실려 오면 그 이름을 자동으로 보여 주고 `settings.beacon.deviceName`에 보관한다(없으면 빈 문자열). 없으면 `이름 없음 (끝 4자리)`(`idHash` 마지막 4글자)로 보여 주고, 부모가 직접 별명(`label`, 예: `유민이 가방`, ≤ 20자)을 입력한다. 화면 표시 순서는 `label` → `deviceName` → `이름 없음 (끝 4자리)`.
   - 1차 실기기 `ConkMile DX-CP35`는 iOS `DX-SMART` 앱에서 iBeacon(UUID·major·minor·송신 세기)을 설정한 뒤 태블릿으로 스캔한다. 실제 `deviceName` 광고 여부는 도착 후 확인(없으면 `이름 없음 (끝 4자리)` + 별명 경로).
3. 배터리 최적화 안내: `설정 → 앱 → 배터리 최적화 → 제외`(+ ZUI는 `자동 시작 허용`·`백그라운드 실행 잠금 해제`) — 딥링크 `ACTION_APPLICATION_DETAILS_SETTINGS`, 가능하면 `ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`. `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` 직접 요청은 Play 정책상 피한다.
4. `알림 시험` 버튼: `beaconTest` 푸시 1통.

---

## 5. 개인정보·결제 정책 체크리스트

| 항목 | 기준 | 설계 반영 |
|---|---|---|
| GPS | 위치 권한·위치 API 미사용 | `neverForLocation`, `ACCESS_FINE_LOCATION` 미선언, API 31+ 전용 |
| 이력 | 출입 이력 미저장 | `book.beacon`은 현재 상태 한 덩어리만 덮어쓰기(배열 없음) |
| 비콘 ID | 해시·최소 저장 | 서버·로컬 모두 `idHash`만, 원본 UUID/major/minor 미저장, 로그 미기록 |
| 가족 잠금 | 기존 `family_state` RLS 유지 | 새 테이블 없음. `settings.beacon`은 부모 계정 쓰기, `book.beacon`은 태블릿 쓰기(기존 write guard 통과) |
| 동의 | 만 14세 미만 법정대리인(부모) 동의 | `consentAt`/`consentVersion` 저장, `privacy.html`에 비콘 데이터 항목 추가(Phase 3) |
| 알림 | 방해금지 22:00~07:00 무푸시 (**확정**) | `quietStart/quietEnd` 기본값 22:00/07:00, 심야엔 상태만 기록 |
| 결제 | 아이 앱 화면 내 결제 유도 금지(Google Play) | `index.html`에 배너·결제·업그레이드 UI 없음. `plan`은 저장만. 부모용 안내는 `parent.html`에서만 |
| 평생 무료 | 기존 기능 잠금 없음 | `plan`으로 기능 분기하는 코드 없음. 기존 기능은 `plan` 무관하게 동작 |
| 권한 최소 | 블루투스 2종만 추가 | Wi-Fi 스캔·위치 권한 미추가(집 Wi-Fi 기능 제외와 일관) |

---

## 6. 단계별 구현·실기기 검증 로드맵 (샤오신 패드 프로 13 기준)

### Phase 0 — `plan: "free"` 자리 확보 (완료, 2026-12-28)
- `sync.js` `DEFAULTS.plan: 'free'` + `normalizeSettings` 보존 규칙.
- `web-build.json` `20261228-01`.
- 검증: `node --check`, `normalizeSettings` 테스트(미지정/잘못된 값 → `free`, `free`·`beacon_plus` 보존), GitHub Pages 배포 후 라이브 확인.

### Phase 1 — 데이터 규격·동기화 (웹만 · Android 변경 없음) — **완료, 2026-12-28 (web-build `20261228-02`)**
- `sync.js`: `DEFAULTS.beacon` 기본값(`enabled:false`, `magicOn:false`, `quietStart/End 22:00/07:00` 등) + `normalizeBeacon(b)` — `normalizeSettings(s).beacon`에 적용. `cleanBeaconState(b)`/`mergeBeaconState(a,b)`를 `mergeBook`에 추가해 `book.beacon`을 보존·병합(양쪽에 없으면 키를 만들지 않음). 기존 `settings` 저장·병합 경로(`pushSettings`·`settings()`·`setLocalSettings`)가 `plan`·`beacon`을 잃지 않음 확인.
- `parent.html`: `normalize()`에 `plan`·`beacon` 보존 추가(`normalizeBeacon(b)` — `sync.js`와 같은 규칙). **새 UI·토글 없음.**
- `index.html`: `sync.js?v=20261228-02` 캐시버스터 갱신. `web-build.json` `20261228-02`.
- 검증: `node --check sync.js`, `parent.html`·`index.html` 인라인 `<script>` 6/6 문법 OK, 단위 테스트 123/123 통과(기본값 생성·기존 필드 보존·UUID/긴 문자열/배열 등 잘못된 `beacon` 방어·`departures` 최대 8·`book.beacon` 병합·`parent.html normalize()` 보존·멱등성), GitHub Pages 배포 success, 라이브 HTTP 200 확인.
- **이월(아직 미반영)**: `send-parent-push` COPY에 `beaconReturn`·`beaconNudge`·`beaconDeparture` 추가(서버 배포) → Phase 2/3에서. 부모 화면 비콘 카드 골격 → Phase 3.

### Phase 2 — Android 비콘 감지
- 매니페스트 권한·feature·FGS 서브타입 문구 추가 → `BeaconWatch.kt` → `FamilyWatchService` 통합(스캔 시작/중지, 상태 기계, `book.beacon` PATCH, 푸시, 출발 일정 판정, 마법 열쇠 이벤트).
- 1차 실기기 `ConkMile DX-CP35` 도착 후 iOS `DX-SMART` 앱으로 iBeacon 설정(UUID·major·minor·송신 세기) → 태블릿 스캔 확인, `deviceName` 광고 여부 실측.
- 보호자 화면: 토글·동의·권한·비콘 등록 스캔(표시 이름 규칙 적용)·배터리 안내.
- **실기기 검증(샤오신 패드 프로 13, ZUI)**:
  1. 권한 거부/허용/블루투스 OFF 각각의 `scanReason` 표시.
  2. 다른 폰의 iBeacon 광고 앱(또는 실제 구매 비콘)으로 등록 → 3분 감지/3분 미감지 전이.
  3. 화면 꺼짐 8시간·Doze 방치 후 스캔 유지·배터리 소모 실측.
  4. 앱 강제 종료·재부팅 후 상태 복원, `START_STICKY` 재시작.
  5. 비콘 배터리 분리(광고 중단) → `lastSeenAt` 경과·오인 없음.

### Phase 3 — 부모 화면·알림
- `parent.html` 비콘 카드: 현재 상태, 비콘 마지막 감지 시각, 태블릿 마지막 연결·오프라인, `나 왔어!` 확인 여부, `🔊 태블릿으로 부르기` / `오늘만 끄기` 1탭, 일정(출발) 목록 편집, 재알림 `10/20/30분`, 부착 안내 문구, "알림 시험".
- **위젯은 이번 범위에서 제외**(확정 — 위젯 없이 먼저 진행). 위젯(원탭 리모컨 + 상태 변경 푸시 1통)은 Phase 3 뒤 별도 검토.
- **종단 검증 시나리오**: ① 외출 30분 후 귀가 → 알림 + `나 왔어!` ② 미입력 시 N분 뒤 재알림 1회 ③ 출발 시각에 집 → 알림 + 부르기/오늘만 끄기 ④ 제시간 출발 → 무알림 ⑤ 비콘 방전 → lastSeen 표시·오인 없음 ⑥ 태블릿 오프라인 표기 ⑦ 부부 동시 클릭 1회만 ⑧ 22~07시 무발송 ⑨ `plan` 값이 부모 저장·태블릿 동기화 뒤에도 `'free'` 보존 ⑩ 기존 무료 기능(눈 보호·차고·별 지도·도래·부모 제어)이 비콘 OFF·ON 모두에서 그대로 동작.
- APK 빌드·OTA는 별도 지시대로(이번 범위 아님).

---

## 7. 미결정 항목 (정준영 님 확인 필요)

### 7.1 확정되어 닫은 항목 (2026-12-28)
- **부모 폰 위젯**: 위젯 없이 먼저 진행(제외). 위젯 세부 방향은 Phase 3 뒤 별도 검토.
- **비콘 방해금지 시간대**: 기존 `22:00~07:00`을 비콘 알림에도 그대로 적용.
- **등록 시 모델명 표시**: BLE 광고 `deviceName` 있으면 자동 표시, 없으면 `이름 없음 (끝 4자리)` + 부모 별명(`label`).
- **1차 테스트 비콘**: 알리익스프레스 `ConkMile DX-CP35` (단품 `₩6,620` / 3개 묶음 `₩11,650`, CR2032 교체형, iBeacon/Eddystone, iOS `DX-SMART`). 아직 결제 전 장바구니 상태, 예상 도착 1/5~11일.

### 7.2 아직 미결정 (Phase 2 진입 전에 확인)
1. **케이 참고 의견 반영 범위** *(참고 의견이며 승현 님 본인 의견 아님 — 코드에는 아래 "기본 초안 값"만 들어가 있음)*
   - **기본 초안 제안(미승인)**: 디바운스 3분/3분(코드 내부 상수, 화면 숨김), 귀가 재알림 `10/20/30분` 옵션(`settings.beacon.returnNudgeMin` 허용값 `{10,20,30}`, 기본 20), 부모 귀가를 아이 화면 대신 부모 폰 조용한 리포트(외부 30분 이상·하루 1회 쿨다운·심야 무발송), 비콘 부착 안내 문구(가방 고리형/매일 챙기는 물건), 알림 액션 5종(`지금 화면 끄기` 제외 권장, `직접 확인함`·부부 동시 클릭 선착순 1회·iOS 실패 피드백).
   - 이 중 무엇을 Phase 2/3에 실제로 넣을지 정하면 된다. 현재 웹 규격에는 `returnNudgeMin` 필드와 기본값만 자리 잡혀 있고, 디바운스·리포트·액션 버튼 동작은 구현 전이다.
2. **Phase 2 착수 시점·APK 재빌드** — 비콘 도착(예상 1/5~11)과 샤오신 패드 프로 13 수신률·`deviceName` 광고 여부 실측 뒤. `send-parent-push` COPY 추가·Edge Function 배포도 이때 함께.
3. **`yumin-lanucher` APK·Supabase Edge Function 배포는 별도 승인 후** — 이번 Phase 1에서는 손대지 않았다.
