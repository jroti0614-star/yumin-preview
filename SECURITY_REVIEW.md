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

이 조치는 최상위 WebView 페이지의 출처 변경 및 로딩 중 브리지 호출을 차단하는 방어층입니다. `addJavascriptInterface` 자체가 프레임별 호출 출처를 전달하지 않는 한계는 남아 있으므로, 향후 AndroidX WebKit `WebMessageListener` 기반의 출처 제한 브리지로 이전하고 XSS/프레임 삽입 방어를 별도 검증해야 합니다.

Android는 `addJavascriptInterface`로 네이티브 기능을 웹 화면에 노출합니다. 탐색 허용 범위를 줄였지만, 이 방식은 호출한 프레임의 출처를 개별 검증하지 못합니다.

- 외부 iframe/서드파티 스크립트가 필요한지와 실제 로드 여부를 추가 확인해야 합니다.
- 가능하면 AndroidX WebKit의 허용 출처 기반 `WebMessageListener`로 브리지를 이전해야 합니다.
- 브리지 메서드는 각자 입력 검증과 최소 권한 원칙을 유지해야 합니다.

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
