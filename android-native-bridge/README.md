# Android 배터리 브리지 통합 초안

이 폴더는 기존 Android 네이티브 앱에 배터리 조회 기능을 합치기 위한 **통합용 소스 초안**입니다. 현재 저장소에는 Android Studio 프로젝트(Gradle, Manifest, 기존 WebView 브리지 클래스)가 없어 이 파일만으로 APK를 빌드하거나 기기에서 동작을 검증할 수 없습니다.

## 웹 런처가 기대하는 반환값

기존 `index.html`은 `window.YuminLauncherBridge.getBatteryInfo()`를 동기 호출하고, JSON 문자열에서 다음 필드를 읽습니다.

- `ok`: 조회 성공 여부
- `level`: 0~100 정수
- `charging`: 충전 중이면 `true`
- `updatedAt`: Unix epoch 밀리초

## 통합 방법

1. 기존 Android 프로젝트의 WebView 브리지 클래스에 `BatteryInfoProvider`를 연결합니다.
2. 기존 브리지 객체에 아래 메서드를 추가합니다. `context`는 기존 브리지에서 보유한 Android `Context`를 사용합니다.

```kotlin
@JavascriptInterface
fun getBatteryInfo(): String {
    return BatteryInfoProvider(context).getBatteryInfo()
}
```

3. 기존 `addJavascriptInterface(existingBridge, "YuminLauncherBridge")` 등록은 그대로 유지합니다. 새 객체를 같은 이름으로 중복 등록하지 마세요.
4. 기존 JS는 이미 20초 캐시를 두고 presence heartbeat 시 배터리 값을 읽으므로, 별도 1초 폴링이나 상시 백그라운드 루프는 추가하지 않습니다.
5. 실제 APK 빌드 후 충전 중/미충전, 0~100% 범위, 부모앱 동기화 여부를 기기에서 확인합니다.

## 주의

- 이 초안은 기존 브리지의 패키지명, 클래스명, 생성자 및 Gradle 설정을 알 수 없는 상태에서 작성한 독립 helper입니다.
- Android 프로젝트에 통합하고 빌드한 상태가 아닙니다.
- 기존 브리지 소스와 Android Studio 프로젝트를 확보하면 프로젝트 구조에 맞춰 실제 메서드로 병합해야 합니다.
