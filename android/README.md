# 유민공부방 Android 잠금형 런처 (개발 중)

## 현재 구현 범위
- Android HOME 런처 등록
- 기존 학습 웹앱 표시
- Device Admin Receiver 등록
- Device Owner인 경우 Lock Task 허용 목록 설정
- Device Owner인 경우 키오스크 잠금 자동 진입
- 기본 잠금 상태에서 상태 표시줄/알림창/홈/최근 앱 기능 비활성화
- WebView 브리지 `YuminLauncherBridge.getBatteryInfo()`로 태블릿 배터리 잔량·충전 상태 제공
- 자녀 앱 실행은 Kotlin의 `approvedChildPackages` 목록에 포함된 패키지만 허용

## 빌드
GitHub Actions의 `Android APK Build` 워크플로는 개발 확인용 debug APK를 만듭니다. 이 APK는 OTA 배포용이 아닙니다.

### OTA 배포 서명 키 설정
OTA 업데이트는 설치된 앱과 새 APK의 서명이 같아야 합니다. GitHub 저장소의 Settings → Secrets and variables → Actions에 아래 4개 Repository secret을 등록해야 합니다.

- `ANDROID_KEYSTORE_BASE64`: 보호자가 보관하는 release keystore 파일의 Base64 문자열
- `ANDROID_KEY_ALIAS`: keystore의 alias
- `ANDROID_KEY_PASSWORD`: alias 비밀번호
- `ANDROID_STORE_PASSWORD`: keystore 비밀번호

keystore는 한 번 만들면 계속 같은 파일을 사용해야 합니다. 분실하면 기존 설치 앱 위에 업데이트할 수 없으므로 별도 안전한 장소에 백업합니다. 비밀번호와 keystore 파일을 Git 저장소에 커밋하지 마세요.

macOS/Linux에서 Base64 값은 `base64 -w 0 yumin-release.jks`로 만들 수 있습니다. macOS에서 `-w 0` 옵션이 지원되지 않으면 `base64 yumin-release.jks | tr -d '\\n'`를 사용합니다.

위 secrets가 등록된 뒤 `v2.1.0` 같은 태그를 push하면 `Android OTA Release` 워크플로가 동일 키로 서명한 release APK와 SHA-256 manifest를 GitHub Release에 게시합니다. secrets가 없으면 배포를 안전하게 중단합니다.

기존에 설치된 debug APK는 release 키와 서명이 다르므로 첫 정식 서명 전환 시 기존 앱 위에 바로 업데이트되지 않을 수 있습니다. 데이터 백업과 재설치 전환 계획을 먼저 세우세요.

## 중요: 설치만으로 완전 잠금이 되지 않습니다
Lock Task 키오스크 잠금은 앱을 설치하거나 기본 홈 앱으로 선택하는 것만으로 활성화되지 않습니다. 이 앱을 Android **Device Owner(기기 소유자)** 로 프로비저닝해야 합니다.

Device Owner 지정은 보통 태블릿 초기 설정 단계에서 진행해야 하며, 이미 설정을 마친 기기에서는 초기화가 필요할 수 있습니다. 초기화하면 태블릿의 데이터가 삭제될 수 있으므로, 보호자 확인과 백업 없이 진행하지 마세요.

## Device Owner 프로비저닝 (보호자가 직접 진행)
1. 태블릿 데이터를 백업합니다.
2. Android SDK Platform Tools가 설치된 PC에서 USB 디버깅을 준비합니다.
3. 새로 초기화한 태블릿을 초기 설정하고, 사용자 계정 등록 전에 USB 디버깅으로 연결합니다.
4. APK를 설치한 뒤 아래 명령을 실행합니다.

```bash
adb install app-debug.apk
adb shell dpm set-device-owner kr.yumin.studyroom/.YuminDeviceAdminReceiver
```

5. 성공 메시지가 확인된 뒤 유민공부방을 실행하고 잠금 동작을 시험합니다.

기기 제조사/OS 버전에 따라 프로비저닝 절차와 제한이 다를 수 있습니다. 이 명령을 실행하기 전에 실제 태블릿의 Android 버전과 설정 상태를 확인해야 합니다.

## 허용 앱 추가
`MainActivity.kt`의 `approvedChildPackages`에 태블릿에 설치된 아동용 앱의 정확한 패키지명을 추가해야 합니다. 허용 목록에 없는 앱은 키오스크 모드에서 실행되지 않습니다. YouTube Kids 패키지는 기본 예시로 포함되어 있으며, 기기에 설치되어 있을 때만 Android 잠금 허용 목록에 추가됩니다.

## OTA 업데이트 동작
- 앱은 GitHub 최신 Release의 `yumin-update.json`을 확인합니다.
- versionCode가 더 높은 경우 APK URL과 SHA-256을 반환합니다.
- APK를 내려받은 뒤 SHA-256을 검증하고 Android 패키지 설치 확인 화면을 엽니다.
- 일반 Android 앱은 사용자 승인 없이 자기 자신을 조용히 업데이트할 수 없습니다. Device Owner/관리형 배포 조건을 별도로 충족하지 않는 한 설치 확인이 필요합니다.

## 최초 실행 보호자 설정
- 앱 첫 실행 시 보호자 초기 설정 안내를 한 번 표시합니다.
- 보호자 PIN을 등록하면 초기 설정 완료 상태를 기기에 저장하고 보호자 모드로 전환합니다.
- 초기 안내에서 Device Owner 등록 여부를 표시합니다. 미등록 상태에서는 완전한 키오스크 잠금이 보장되지 않습니다.
- MediaProjection 화면 캡처 권한은 일회성 세션 권한이며 최초 설정 때 한 번 허용한다고 영구 보관되지 않습니다. 새 화면 공유 세션을 시작할 때 Android 시스템 확인이 다시 필요할 수 있습니다.
- 따라서 보호자가 태블릿에서 시스템 확인을 직접 처리해야 할 수 있습니다. 어린이가 승인하도록 유도하거나 시스템 보안 확인을 우회하지 않습니다.

## 실시간 화면 공유 진행 상태
- 부모 앱의 `실시간 화면 보기 요청` 버튼이 가족 설정 동기화로 태블릿에 요청을 전달합니다.
- 태블릿은 요청을 받으면 Android `MediaProjectionManager` 시스템 동의 창을 표시합니다.
- 보호자가 태블릿에서 허용/취소를 직접 선택하고, 결과를 WebView에 돌려줍니다.
- **현재는 화면 캡처 권한 승인 흐름까지만 연결되어 있습니다. 화면 영상 전송, 부모 앱 영상 재생, 원격 터치 조작은 아직 구현되지 않았습니다.**
- 실제 영상 연결에는 MediaProjection foreground service, WebRTC PeerConnection, 가족 계정별 비공개 signaling 채널(RLS 포함), TURN relay, 세션 만료·종료 처리가 추가로 필요합니다.
- 화면 공유는 요청 시마다 태블릿 시스템 동의를 받아야 하며, 몰래 또는 무단으로 화면을 캡처하지 않습니다.

## 아직 구현하지 않은 항목
- 하루 총 사용 2시간 및 영상 30분 제한
- 밤 10시 자동 잠금/해제 스케줄
- 보호자 전용 PIN 해제/설정 화면
- 기기 재부팅 후 잠금 자동 복구 검증
- 샤오신패드 실기기 호환성 테스트
- 부모앱에서 태블릿 배터리 실시간 수신·표시 확인
- WebRTC 실시간 화면 공유 및 부모 앱 수신 UI
- 부모 앱에서 실시간 터치 조작

이 항목들은 키오스크 기본 동작을 실기기에서 확인한 뒤 추가합니다.
