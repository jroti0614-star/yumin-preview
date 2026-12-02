# 별별 탐험대 보안 점검 기록

> 점검 범위: `main` 웹 부모 앱/동기화 코드와 `android-launcher` 네이티브 앱의 정적 코드 검토.
> 이 문서는 코드 검토 기록이며, 실제 침투 테스트·Supabase 운영 DB 정책 확인·실기기 검증을 완료했다는 뜻은 아닙니다.

## 이번 반영

- [x] 태블릿 보호자 PIN 신규 저장을 PBKDF2-HMAC-SHA256(120,000회, 16바이트 난수 salt)로 변경
- [x] 기존 SHA-256 PIN은 올바른 PIN으로 처음 인증할 때 PBKDF2 형식으로 자동 업그레이드
- [x] PIN 5회 실패 시 점진적 잠금(30초 → 1분 → 5분 → 15분)
- [x] Android WebView 최상위/프레임 탐색 허용 범위를 HTTPS, 기본 포트, `jroti0614-star.github.io/yumin-preview` 경로로 제한
- [x] PIN이 암호화 저장된다는 부정확한 안내를 해시 저장 안내로 수정
- [x] Android 앱은 `allowBackup=false`, `usesCleartextTraffic=false` 설정 사용
- [x] Android WebView의 mixed content를 전면 차단하고 file URL에서 다른 파일/출처로 접근하는 설정을 비활성화
- [x] WebView의 서드파티 쿠키 수용 비활성화
- [x] WebView 내 TLS 인증서 오류는 사용자 우회 없이 즉시 연결 취소
- [x] 미디어 자동 재생은 사용자 동작을 요구
- [x] WebView 최상위 문서가 허용된 HTTPS 출처에서 로딩된 동안에만 네이티브 브리지 메서드 호출 허용
- [x] 최상위 페이지 이동 시작 시 브리지 권한을 우선 해제하고, 허용된 페이지 로딩 완료 후에만 재허용
- [x] 네이티브 브리지의 18개 메서드 각각에서 신뢰 페이지 상태를 확인하는 방어 로직 추가

## WebMessageListener 전환 진행 상황 (2026-12-02)

- [x] AndroidX WebKit 1.18.0 의존성 추가 및 Android 빌드 성공 확인
- [x] `YuminNativeBridge`를 `https://jroti0614-star.github.io` 출처 규칙으로 등록
- [x] 수신 메시지에서 `isMainFrame`, `sourceOrigin`의 HTTPS/host/port, 현재 페이지의 허용 경로 재검증
- [x] 메시지 크기 제한(16 KiB), 요청 ID 길이 제한, 메서드 allowlist, 인자 타입/길이 검사 및 오류 응답 추가
- [x] 네이티브 dispatcher에 기존 기능 메서드 연결
- [x] 웹에 Promise 기반 `yuminNativeRequest` 클라이언트 및 `YuminSecureBridge` facade 추가
- [x] 보호자 태블릿 상태 화면의 배터리/기기 정보 조회를 새 비동기 브리지로 이전
- [x] 설치 앱 목록·홈 슬롯 앱 실행·앱 서랍 앱 실행·배터리 presence·사용량 조회를 비동기 보안 브리지로 이전
- [x] 보호자 앱 선택/서랍의 비동기 렌더링과 시작 시 앱 목록 사전 조회
- [x] 보호자 상태 화면의 앱 정보·배터리 조회 및 권한 설정 화면 열기 이전
- [x] OTA 확인/설치 요청을 Promise 기반 보안 브리지로 이전
- [x] 원격 화면 끄기 명령을 비동기 보안 브리지로 이전
- [x] 동기 snapshot은 비동기 네이티브 호출을 직접 실행하지 않고 캐시만 사용
- [x] 기존 `addJavascriptInterface` 등록 제거 (어노테이션이 붙은 내부 메서드는 dispatcher 내부에서만 사용)
- [x] Android WebMessageListener 미지원 WebView에서는 레거시 브리지 없이 네이티브 기능이 비활성화되는 fail-closed 구조
- [x] 홈 학습 슬롯 앱 실행을 Promise 기반 보안 브리지로 이전
- [x] 보상 앱(시청 앱) 실행을 Promise 기반 보안 브리지로 이전
- [x] 보호자 앱 선택기의 설치 앱 목록 조회를 비동기 보안 브리지로 이전
- [x] 보호자 앱 서랍의 설치 앱 목록 조회 및 앱 실행을 보안 브리지로 이전
- [x] 보호자 네트워크 설정 바로가기의 앱 검색/실행을 보안 브리지로 이전
- [x] 사용량 리포트 및 기기 정보 조회를 비동기 보안 브리지로 이전하고 동기 snapshot은 캐시만 사용
- [x] 앱 목록·사용량·기기 정보의 시작 시 비동기 사전 조회 추가
- [x] 부모 앱 원격 기기 설정(볼륨 상한, 설치 차단, 앱 숨김/삭제 요청)을 새 비동기 브리지로 이전
- [x] 앱별 사용 시간 제한 설정 전달을 새 비동기 브리지로 이전
- [x] 원격 화면 끄기 요청을 새 비동기 브리지로 이전
- [x] OTA 확인/설치 흐름을 새 비동기 브리지로 이전
- [x] 기존 동기 `callBridge` 공통 래퍼 제거

- [ ] 실기기에서 태블릿 배터리, 앱 실행, 사용량, 보호자 설정, iframe/외부 출처 차단 검증


현재 남은 이전 대상에는 부모 앱 원격 설정 적용(볼륨/설치 차단/숨김/삭제/앱 시간 제한), 화면 끄기, OTA 업데이트, 화면 공유 동의, 접근성/사용 기록 설정 화면 열기, 음성/TTS 관련 레거시 브리지 호출이 포함됩니다. 이 항목들은 동기 반환값과 사용자 확인 흐름을 함께 다뤄야 하므로 기능별 이전 후에만 기존 `addJavascriptInterface`를 제거합니다.

Android 빌드 run `46821487125`는 성공했습니다. 웹 배포 run `46823066630`은 `main`의 OTA 비동기 전환 커밋에서 build/deploy 모두 성공했습니다. 새 메시지 브리지의 기능 연결은 코드 단계이며, 아직 실제 태블릿에서 동작 검증한 상태가 아닙니다. 기존 동기 브리지는 호환성 때문에 남아 있으므로 보안 전환 완료로 표시하지 않습니다.

## 추가 확인 및 조치 필요

### 높음 — Supabase 권한 정책 미검증

웹 코드에서 `family_state` 테이블과 `byeol_my_family` RPC를 사용하지만, 현재 저장소에서 운영 DB의 RLS 정책 및 함수 정의를 확인할 수 없습니다.

운영 Supabase에서 다음을 직접 확인해야 합니다.

- `family_state`의 SELECT/INSERT/UPDATE가 로그인한 사용자와 해당 가족 구성원에게만 허용되는지
- 가족 ID를 요청 본문이나 URL에서 바꿔 다른 가족 행을 읽거나 덮어쓸 수 없는지
- `byeol_my_family`가 호출자의 `auth.uid()`를 기준으로만 가족 정보를 반환하는지
- SECURITY DEFINER 함수라면 고정된 `search_path`와 최소 권한을 사용하는지
- 브라우저에 노출된 키가 publishable/anon 키인지, service-role 키가 아닌지

### 추가 조치 — WebView 네트워크 경계

Android WebView에서 혼합 콘텐츠, file URL 상호 접근, 서드파티 쿠키를 비활성화하고 TLS 인증서 오류를 항상 취소하도록 강화했습니다. 이 조치는 네트워크 및 웹 콘텐츠 공격면을 줄이지만, JavaScript 브리지의 프레임별 호출 출처를 검증하는 대체 수단은 아닙니다.

### 높음 — WebView JavaScript 브리지

현재 적용된 최상위 페이지 신뢰 상태 확인은 탐색 변경 및 로딩 중 호출을 차단하는 추가 방어층입니다. 다만 `addJavascriptInterface`는 호출 프레임의 출처를 개별 전달하지 않으므로, 최종 구조로 남겨두면 안 됩니다.

**추가 정적 점검 결과:** Android 네이티브 브리지의 실제 메서드와 `main/index.html`에서 검사/호출하는 메서드 목록이 완전히 일치하지 않습니다. 또한 웹 코드에는 즉시 반환값을 사용하는 동기 호출이 있어, 비동기 메시지 브리지로 한 번에 교체하면 배터리·사용 기록·앱 실행·보호자 설정 UI가 깨질 수 있습니다. 따라서 기존 호출부를 먼저 기능별로 분류하고 비동기화한 뒤 교체해야 합니다.

**호출부 대조 기록 (2026-12-02):**

- `main/index.html`의 공통 래퍼는 `callBridge(name, args)`이며, 동기 반환값을 그대로 돌려줍니다. 따라서 Promise를 반환하는 새 API로 바꾸려면 호출부도 함께 비동기화해야 합니다.
- 정적 검색에서 공통 래퍼를 통한 호출이 확인된 기능은 설치 앱 조회, 앱 실행, 앱 정보 조회, 화면 잠금, 업데이트 확인, 화면 공유 권한 요청, 볼륨 조절, 앱 설치 차단, 앱 숨김, 앱 삭제, 앱별 사용 시간 제한 저장입니다.
- 추가로 브리지 객체를 변수에 담아 호출하는 코드가 있어 문자열 검색만으로 전체 사용처를 확정할 수 없습니다. 전환 전에 호출부 단위로 재검색하고 기능별 수동 검토가 필요합니다.
- AndroidX WebKit 공식 문서상 `WebMessageListener`는 허용 출처 규칙과 `sourceOrigin`, `isMainFrame`을 제공합니다. 등록 출처는 `https://jroti0614-star.github.io` 하나로 고정하고, 수신부에서도 `isMainFrame == true`, 정확한 scheme/host/port, 허용 경로를 재검증해야 합니다. iframe에도 허용 출처 객체가 주입될 수 있으므로 허용 출처만 설정하고 끝내면 안 됩니다.
- 확인한 AndroidX WebKit 안정 버전은 1.18.0입니다. 구형 Android System WebView에서 기능 미지원 시에는 기존 브리지로 조용히 후퇴하지 않고 네이티브 기능을 비활성화하는 fail-closed 동작이 필요합니다.
**마이그레이션 순서:**

1. 웹/네이티브 브리지 메서드 목록과 각 반환값·호출 시점을 대조하고, 사용되지 않거나 미구현된 API를 구분합니다.
2. AndroidX WebKit `WebMessageListener`를 정확한 HTTPS 출처 규칙으로 등록하고, 수신 시 `isMainFrame` 및 `sourceOrigin`을 모두 확인합니다.
3. 요청 ID/메서드/인자를 검증하는 메시지 프로토콜을 만들고, 네이티브 응답은 요청 ID와 연결합니다.
4. 동기 호출부를 Promise 기반으로 단계별 이전하고, 각 기능을 테스트한 뒤 해당 구간의 `addJavascriptInterface` 사용을 제거합니다.
5. 모든 호출부 이전과 실기기 확인이 끝나면 `addJavascriptInterface` 자체를 완전히 삭제합니다.

중간 단계에서는 기존 브리지를 유지하되 신뢰 페이지 확인을 계속 적용합니다. 이전이 완료되기 전에는 브리지 프레임 격리가 완성됐다고 간주하지 않습니다. 외부 iframe은 계속 차단하고, 브리지 메서드별 입력 검증과 최소 권한 원칙을 유지합니다.

### 중간 — 부모 앱 세션 저장

부모 앱은 Supabase 세션을 브라우저 `localStorage`에 저장합니다. 정적 웹 앱에서 흔히 쓰이는 방식이지만, XSS가 발생하면 토큰 탈취 위험이 있습니다.

- 서버/태블릿/사용자 입력값을 HTML 문자열로 직접 삽입하지 않도록 점검
- `innerHTML` 사용 지점은 정적 템플릿인지, 외부 데이터가 섞이는지 개별 검토
- 가능한 CSP 강화 및 세션 만료/재인증 정책 검토

### 중간 — 부모 앱 PIN은 계정 인증 수단이 아님

부모 앱의 브라우저 PIN은 해당 브라우저 화면을 가리는 편의 잠금입니다. 개발자 도구나 로컬 저장소 조작을 막는 보안 경계로 취급하면 안 됩니다. 실제 원격 명령 권한은 Supabase 인증과 RLS로 통제해야 합니다.

### 중간 — OTA 무결성

APK SHA-256 검사는 다운로드 파일 손상을 탐지하지만, manifest와 APK가 같은 GitHub Release에서 함께 바뀌면 SHA-256만으로 게시자 신원을 독립 검증하지는 못합니다. Android 패키지 설치 과정의 앱 서명 일치 검사가 최종 방어선이므로, release keystore를 오프라인 백업하고 GitHub Actions secret을 최소 인원만 관리해야 합니다. 향후 manifest 서명 검증도 고려합니다.

### 낮음/기능 미완성 — 프리미엄 권한

현재 프리미엄 테스트 권한은 브라우저 로컬 저장 방식입니다. 실제 유료 기능의 권한 판단에 사용하면 안 되며, 출시 전 서버에서 사용자/구독 상태를 검증해야 합니다.

## 점검 범위 밖

- Supabase 운영 프로젝트의 RLS/함수/로그 설정
- GitHub 저장소 권한, Actions secrets 실제 등록 상태 및 keystore 보관 상태
- 실기기에서의 접근성 서비스·Device Owner·WebView 브리지 악용 테스트
- 실제 OTA APK의 인증서 지문 검증


## 추가 마이그레이션 확인 (2026-12-02)

- `main` 브랜치 커밋 `a28f0d1`에서 OTA 업데이트 확인/설치 버튼도 새 Promise 기반 브리지로 이전했습니다.
- 관련 GitHub Actions run `46823066630`의 build, deploy, report-build-status 작업이 모두 성공했습니다.
- 홈 슬롯/보상 앱 실행, 앱 선택기/앱 서랍, 네트워크 설정 앱 실행, 기기 상태 조회, 앱 목록/사용량 사전 조회, 사용 기록/접근성 설정 화면 열기, 원격 화면 끄기도 현재 `YuminSecureBridge`를 사용하도록 전환된 상태입니다.
- 남은 `YuminLauncherBridge` 참조에는 음성/TTS, 보호자 인증 또는 아직 네이티브 구현이 확인되지 않은 기능 감지 코드가 섞여 있습니다. 실제 Kotlin 브리지 메서드와 하나씩 대조한 뒤 제거해야 합니다.
- 이 작업은 코드와 GitHub Pages 배포 확인이며, 실제 Xiaoxin Pad 태블릿에서 앱 실행·배터리·사용량·원격 명령을 검증한 것은 아닙니다.


## 원격 기기 설정 검증 강화 (2026-12-02)

- [x] WebMessageListener dispatcher에서 메서드별 인자 개수를 고정하고, 누락/초과 인자를 거부
- [x] 앱 실행 결과를 네이티브에서 Boolean으로 반환하도록 변경하고, 보호자 허용 앱 목록 및 설치 여부를 실행 전에 확인
- [x] 앱 숨김/삭제 요청의 패키지 이름 형식을 네이티브에서 검증하고 런처 자체 패키지 대상 요청 차단
- [x] 앱별 사용 제한 JSON 입력 크기를 8 KiB로 제한
- [ ] Android 빌드 결과 확인 및 실기기에서 각 원격 설정 동작 확인

이번 수정은 잘못된 형식의 메시지와 패키지 문자열을 거부하는 방어층입니다. 부모 앱 인증·가족 권한(RLS) 검증을 대체하지 않으며, 실기기에서 Device Owner 권한이 없는 경우의 UI 안내도 별도 확인이 필요합니다.


## 레거시 JS 인터페이스 제거 (2026-12-02)

- `MainActivity`에서 `webView.addJavascriptInterface(...) 등록을 제거했습니다.
- 웹의 실제 구현 메서드 호출은 `YuminSecureBridge`로 이전되어 있는지 검색했습니다. 기존 `YuminLauncherBridge` 참조 중 TTS, 생체 인증, 앱 아이콘, 외부 학습 보상, 화면 고정 등은 현재 Kotlin 브리지에 구현이 없는 기능 감지/폴백 코드로 확인했습니다.
- Google 로그인 환경 감지는 레거시 객체 존재 여부 대신 `YuminSecureBridge.available()`를 사용하도록 바꿨습니다.
- WebMessageListener 미지원 환경에서는 브리지 객체가 제공되지 않으므로 `available()`가 false가 되고, 네이티브 기능을 웹 미리보기 수준으로 제한합니다. 기존 JavaScript 인터페이스로 후퇴하지 않습니다.
- Android 빌드 run `46823738423`은 현재 실행 중이며, 성공 여부를 확인한 뒤 이 변경을 완료 처리해야 합니다.


## 가족 연결 및 부모 푸시 보안 보완 (2026-12-02)

### 코드에 반영한 항목

- [x] 가족 연결 코드는 Web Crypto 기반 난수(모듈로 편향 제거)로 생성하고 15분 후 만료되도록 클라이언트 발급/조회와 SQL 정의를 함께 수정
- [x] 유효한 가족 연결 코드는 트랜잭션에서 잠금 후 소비하여 재사용 방지
- [x] 잘못된 코드 5회 시도 시 계정별 15분 잠금 기록 추가
- [x] 계정별 advisory transaction lock으로 동시에 들어오는 코드 추측 시도 직렬화
- [x] 보호자 화면에 코드 만료 및 임시 잠금 안내 추가
- [x] 부모 푸시 함수의 CORS를 GitHub Pages 앱 출처로 제한하고 임의 Origin 거부
- [x] 푸시 발신자 ID는 JWT payload 디코딩을 신뢰하지 않고 Supabase Auth 사용자 조회로 확인
- [x] 푸시 구독 endpoint는 HTTPS 및 알려진 브라우저 푸시 사업자 호스트만 허용
- [x] 푸시 요청 본문을 스트림에서 8 KiB까지만 읽도록 제한하고, 알림 문구/클릭 URL을 서버 고정값으로 제한

### 아직 적용·검증되지 않은 항목

- [ ] Supabase 운영 DB에 가족 연결 SQL 변경 적용
- [ ] 실제 DB에서 RLS 정책, 함수 권한, 초대 코드 만료/1회 소비/5회 잠금 테스트
- [ ] Edge Function 운영 배포 및 실제 런타임 검증
- [x] GitHub Actions에서 deno check supabase/functions/send-parent-push/index.ts 타입 검사 통과 (run 46832538298)
- [ ] 실제 브라우저에서 부모 푸시 수신 및 iOS/Android 푸시 endpoint 호환 확인

**접속 상태:** Supabase 연결 목록 조회 결과 현재 이 세션에서 접근 가능한 프로젝트가 0개였습니다. 따라서 운영 DB를 조회하거나 SQL을 적용할 수 없었고, Edge Function도 배포하지 않았습니다. 변경은 GitHub 소스에만 반영된 상태입니다. 실제 운영 적용 전에는 Supabase 프로젝트 연결이 필요합니다.

**추가 위험:** 현재 family_state는 가족 구성원이 공유하는 설정 JSON 행입니다. 기존 RLS 정책이 permissive 방식으로 누적되어 있을 수 있으므로, 실제 운영 DB의 전체 정책을 조회하기 전에는 특정 가족 외 접근이 차단된다고 단정하지 않습니다. 부모 역할(mom/dad)에 따라 쓰기 권한을 분리하는 것도 아직 서버에서 강제하지 않습니다.

## 메시지 브리지 프로토콜 추가 검증 (2026-12-02)

- [x] WebMessageListener에서 페이지 탐색 중 신뢰 상태 플래그까지 함께 확인
- [x] 요청 ID를 1~80자의 영문/숫자/밑줄/하이픈 형식으로 제한
- [x] 메서드 이름 형식과 args 배열 형식을 검증하고, 잘못된 인자 배열을 거부
- [x] 성공/검증 오류 응답에 요청 ID를 포함해 웹 Promise가 오류 응답을 정상적으로 매칭하도록 보완
- [ ] Android 빌드 성공 확인 및 실기기에서 탐색 중 호출/잘못된 메시지/외부 iframe 호출 거부 확인

이 검증은 메시지 파싱과 호출 문맥을 강화하는 조치입니다. 허용된 웹 출처에서 XSS가 발생하는 경우까지 차단하지는 않으므로, 서버 측 가족 권한(RLS), 재인증, 원격 명령별 사용자 확인은 별도 보안 경계로 유지해야 합니다.

## 화면 고정 보안 브리지 이전 (2026-12-02)

- [x] `@JavascriptInterface` 어노테이션 18개와 관련 import 제거
- [x] 기존 `addJavascriptInterface` 등록 및 구형 JavaScript 인터페이스 사용 경로 제거 확인
- [x] 화면 고정 시작/해제 메서드 `setScreenPinning`를 WebMessageListener dispatcher에 추가
- [x] 부모 앱 화면 고정 버튼과 취침 시간 안내 버튼을 Promise 기반 `YuminSecureBridge`로 이전
- [x] 화면 고정 요청 후 `getAppInfo`로 실제 lock-task 상태를 다시 읽어 UI 반영
- [ ] 빌드 완료 후 실기기에서 Device Owner 모드와 일반 화면 고정 확인 창을 각각 테스트

일반 모드에서는 Android 시스템의 화면 고정 확인 창이 표시될 수 있습니다. Device Owner 모드에서는 등록된 키오스크 정책을 사용합니다. 코드 빌드 성공만으로 기기 정책 권한이나 실제 화면 고정 성공을 보증하지 않습니다.


## SQL 소스 정합성 수정 및 CI 타입 검사 (2026-12-02)

- [x] 가족 연결 SQL 파일에서 중간에 잘린 family_invites 테이블 선언과 뒤섞인 중복 SQL을 전체 정의로 재작성
- [x] 초대 코드 6자리 제약, 15분 만료, 계정별 실패 기록 테이블과 RLS/권한을 한 파일에서 일관되게 정의
- [x] 다섯 번째 실패 요청에서 즉시 rate-limited 응답을 반환하도록 수정
- [x] Supabase Edge Function용 Deno 2 타입 검사 워크플로 추가
- [x] 첫 타입 검사에서 발견된 WebCrypto/fetch Uint8Array 타입 오류를 소유 ArrayBuffer 복사 헬퍼로 수정
- [x] 최신 Deno 타입 검사 성공 (run 46832538298)
- [ ] SQL을 실제 PostgreSQL/Supabase DB에 적용해 문법 및 정책 테스트
- [ ] Pages 배포 성공 확인 (최신 run 46832535244 실행 중 확인 시점)

중요: SQL 수정과 Deno 타입 검사는 GitHub 소스/CI에만 반영되었습니다. Supabase 프로젝트 연결이 확인되지 않아 실제 DB 마이그레이션과 Edge Function 배포는 하지 않았습니다. 타입 검사는 컴파일 정합성만 확인하며, 푸시 발송 암호화의 실제 브라우저 호환성까지 검증하지 않습니다.


## 가족 원격 제어 서버 측 검증 (2026-12-02)

- [x] family_state INSERT/UPDATE 트리거에서 auth.uid()를 확인하고 family_members의 실제 mom/dad 소속을 재검증
- [x] 기존 permissive RLS 정책이 누적되어 있어도 다른 가족 행의 쓰기를 트리거에서 거부
- [x] family_state 행 ID 변경과 행 삭제를 차단
- [x] remoteCommand 종류(preset/praise/voice), 호출 프리셋 allowlist, 요청 ID, 텍스트/이모지 길이, 별 개수, 생성 시각을 DB에서 검증
- [x] OTA/화면 공유/앱 제거 요청의 필수 식별자와 패키지 형식 검증
- [x] 부모 푸시 Edge Function이 family_state를 읽기 전에 호출자의 family_members 소속과 mom/dad 역할을 별도 조회
- [x] family_members/family_invites Data API 권한을 명시적으로 부여하고 RLS 정책으로 행 접근 제한
- [x] Deno 타입 검사 및 격리된 PostgreSQL 16에서 가족 SQL 적용 테스트 통과 (run 46833437442)
- [ ] 운영 Supabase에서 RLS 정책 전체 점검 및 실제 가족 계정으로 원격 명령 테스트
- [ ] 운영 Supabase에 SQL 적용 및 Edge Function 배포

현재 mom/dad는 동등한 보호자 권한으로 처리합니다. 역할별로 서로 다른 권한을 주는 정책은 제품 요구가 정해지지 않아 임의로 차등 적용하지 않았습니다. SQL 트리거는 쓰기를 보호하지만, family_state의 기존 SELECT 정책 전체를 대체하지 않으므로 읽기 정책의 운영 DB 점검은 여전히 필요합니다.

- [x] CI 회귀 테스트에서 정상 부모 호출 허용, 다른 가족 행 쓰기 거부(legacy permissive 정책 추가 상황 포함), 허용 목록 밖 호출 프리셋 거부 확인 (run 46833747906)
