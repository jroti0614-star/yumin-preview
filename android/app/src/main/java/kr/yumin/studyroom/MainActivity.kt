package kr.yumin.studyroom

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.AlertDialog
import android.app.admin.DevicePolicyManager
import android.app.usage.UsageStatsManager
import android.content.pm.PackageManager
import android.os.Process
import android.provider.Settings
import android.media.AudioManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import org.json.JSONObject
import org.json.JSONArray
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.os.Bundle
import android.os.Build
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.JsResult
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import android.webkit.SslErrorHandler
import android.webkit.CookieManager
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import android.net.http.SslError
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    companion object { private const val REQUEST_SCREEN_CAPTURE = 7104 }
    private lateinit var webView: WebView
    @Volatile private var bridgePageTrusted = false
    private val prefs by lazy { getSharedPreferences("guardian_settings", MODE_PRIVATE) }
    private val nativeBridge by lazy { YuminLauncherBridge() }

    private fun dispatchNativeMessage(raw: String): String {
        var requestId = ""
        fun errorResponse(code: String): String =
            JSONObject().put("id", requestId).put("ok", false).put("error", code).toString()

        if (raw.length > 16_384) return errorResponse("request_too_large")
        return try {
            val request = JSONObject(raw)
            requestId = request.optString("id")
            require(requestId.matches(Regex("^[A-Za-z0-9_-]{1,80}$"))) { "invalid_request_id" }
            val method = request.optString("method")
            require(method.matches(Regex("^[A-Za-z][A-Za-z0-9]{0,63}$"))) { "invalid_method" }
            val args = request.optJSONArray("args") ?: throw IllegalArgumentException("invalid_arguments")
            val expectedArgs = when (method) {
                "launchApp", "installUpdate", "setAppHidden" -> 2
                "setAppTimeLimits", "setMaxVolumePct", "setInstallBlocked", "uninstallApp", "setScreenPinning" -> 1
                "getAppTimeLimits", "getUsageReport", "getInstalledApps",
                "openAccessibilitySettings", "openUsageAccessSettings", "getBatteryInfo",
                "getAppInfo", "checkForUpdate", "requestScreenShareConsent",
                "screenOff", "getPlatform" -> 0
                else -> throw IllegalArgumentException("unknown_method")
            }
            require(args.length() == expectedArgs) { "invalid_argument_count" }
            fun stringArg(index: Int): String {
                val value = args.opt(index)
                require(value is String && value.length <= 4096) { "invalid_argument" }
                return value
            }
            fun boolArg(index: Int): Boolean {
                val value = args.opt(index)
                require(value is Boolean) { "invalid_argument" }
                return value
            }
            fun intArg(index: Int): Int {
                val value = args.opt(index)
                require(value is Number) { "invalid_argument" }
                return value.toInt().coerceIn(0, 100)
            }
            val result: Any? = when (method) {
                "launchApp" -> nativeBridge.launchApp(stringArg(0), stringArg(1))
                "setAppTimeLimits" -> nativeBridge.setAppTimeLimits(stringArg(0))
                "getAppTimeLimits" -> nativeBridge.getAppTimeLimits()
                "getUsageReport" -> nativeBridge.getUsageReport()
                "getInstalledApps" -> nativeBridge.getInstalledApps()
                "openAccessibilitySettings" -> nativeBridge.openAccessibilitySettings()
                "openUsageAccessSettings" -> nativeBridge.openUsageAccessSettings()
                "getBatteryInfo" -> nativeBridge.getBatteryInfo()
                "getAppInfo" -> nativeBridge.getAppInfo()
                "checkForUpdate" -> nativeBridge.checkForUpdate()
                "installUpdate" -> { nativeBridge.installUpdate(stringArg(0), stringArg(1)); true }
                "requestScreenShareConsent" -> nativeBridge.requestScreenShareConsent()
                "screenOff" -> nativeBridge.screenOff()
                "setMaxVolumePct" -> nativeBridge.setMaxVolumePct(intArg(0))
                "setInstallBlocked" -> nativeBridge.setInstallBlocked(boolArg(0))
                "setAppHidden" -> nativeBridge.setAppHidden(stringArg(0), boolArg(1))
                "uninstallApp" -> nativeBridge.uninstallApp(stringArg(0))
                "setScreenPinning" -> nativeBridge.setScreenPinning(boolArg(0))
                "getPlatform" -> nativeBridge.getPlatform()
                else -> throw IllegalArgumentException("unknown_method")
            }
            JSONObject().put("id", requestId).put("ok", true).put("result", result).toString()
        } catch (e: IllegalArgumentException) {
            errorResponse(e.message ?: "invalid_request")
        } catch (_: Exception) {
            errorResponse("native_error")
        }
    }

    private fun isTrustedLauncherUrl(uri: Uri): Boolean {
        val path = uri.path.orEmpty()
        return uri.scheme == "https" &&
            uri.host == "jroti0614-star.github.io" &&
            uri.port == -1 &&
            uri.userInfo == null &&
            (path == "/yumin-preview" || path.startsWith("/yumin-preview/"))
    }

    private val devicePolicyManager by lazy {
        getSystemService(DEVICE_POLICY_SERVICE) as DevicePolicyManager
    }
    private val adminComponent by lazy {
        ComponentName(this, YuminDeviceAdminReceiver::class.java)
    }

    // Add only child-safe apps that are installed on the tablet.
    private val approvedChildPackages = setOf(
        "com.google.android.apps.youtube.kids"
    )

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this)
        webView.setOnLongClickListener {
            showGuardianDialog()
            true
        }
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            mediaPlaybackRequiresUserGesture = true
            safeBrowsingEnabled = true
        }
        // Third-party cookies are unnecessary for the first-party launcher and parent flows.
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false)
        // Origin-restricted bridge only. Unsupported WebView versions fail closed:
        // no legacy JavaScript interface is exposed as a fallback.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(
                webView,
                "YuminNativeBridge",
                setOf("https://jroti0614-star.github.io")
            ) { view, message, sourceOrigin, isMainFrame, replyProxy ->
                val currentUrl = view.url?.let { Uri.parse(it) }
                val originTrusted = sourceOrigin.scheme == "https" &&
                    sourceOrigin.host == "jroti0614-star.github.io" && sourceOrigin.port == -1
                val pageTrusted = bridgePageTrusted && currentUrl?.let { isTrustedLauncherUrl(it) } == true
                if (!isMainFrame || !originTrusted || !pageTrusted) {
                    replyProxy.postMessage(JSONObject().put("ok", false).put("error", "untrusted_context").toString())
                    return@addWebMessageListener
                }
                try {
                    replyProxy.postMessage(dispatchNativeMessage(message.data))
                } catch (_: Exception) {
                    replyProxy.postMessage(JSONObject().put("ok", false).put("error", "invalid_request").toString())
                }
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsConfirm(
                view: WebView?,
                url: String?,
                message: String?,
                result: JsResult
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("유민공부방 확인")
                    .setMessage(message ?: "계속 진행할까요?")
                    .setNegativeButton("취소") { _, _ -> result.cancel() }
                    .setPositiveButton("확인") { _, _ -> result.confirm() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
        }
        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                // Keep native capabilities disabled throughout every navigation.
                bridgePageTrusted = false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                bridgePageTrusted = url?.let { isTrustedLauncherUrl(Uri.parse(it)) } == true
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                // Never let a user bypass certificate errors inside the child launcher.
                handler?.cancel()
                Toast.makeText(this@MainActivity, "보안 인증서를 확인할 수 없어 연결을 차단했어요.", Toast.LENGTH_LONG).show()
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val trustedOrigin = isTrustedLauncherUrl(request.url)
                if (request.isForMainFrame) bridgePageTrusted = false
                if (!trustedOrigin) {
                    Toast.makeText(this@MainActivity, "허용되지 않은 연결이에요.", Toast.LENGTH_SHORT).show()
                }
                return !trustedOrigin
            }
        }

        hideSystemBars()
        if (savedInstanceState == null) {
            webView.loadUrl("https://jroti0614-star.github.io/yumin-preview/")
        } else {
            webView.restoreState(savedInstanceState)
        }
        if (intent?.getBooleanExtra("app_limit_exceeded", false) == true) {
            webView.post { showAppLimitDialog(intent) }
        }

        // First-run guardian setup is shown once, before the child uses the launcher.
        if (!prefs.getBoolean("initial_setup_complete", false)) {
            webView.post { showInitialSetupDialog() }
        }
    }

    @Deprecated("Deprecated in Android API; retained for MediaProjection consent compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_SCREEN_CAPTURE) return
        val payload = JSONObject()
            .put("granted", resultCode == RESULT_OK && data != null)
            .put("message", if (resultCode == RESULT_OK && data != null)
                "화면 공유 권한을 허용했어요. 영상 연결은 아직 준비 중이에요."
            else "화면 공유를 허용하지 않았어요.")
        webView.evaluateJavascript(
            "window.YuminScreenShare && window.YuminScreenShare.onConsentResult(" +
                JSONObject.quote(payload.toString()) + ")",
            null
        )
    }

    private fun requestScreenCaptureConsent() {
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_SCREEN_CAPTURE)
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        if (intent == null) return
        setIntent(intent)
        if (intent.getBooleanExtra("app_limit_exceeded", false)) {
            if (::webView.isInitialized) webView.post { showAppLimitDialog(intent) }
        }
    }

    private fun showAppLimitDialog(intent: Intent) {
        val label = intent.getStringExtra("app_limit_label") ?: "이 앱"
        val minutes = intent.getIntExtra("app_limit_minutes", 0)
        AlertDialog.Builder(this)
            .setTitle("오늘 사용 시간이 끝났어요")
            .setMessage(if (minutes > 0) "$label 하루 사용 시간 ${minutes}분을 모두 사용했어요. 다른 활동을 해볼까요?"
                else "$label 사용 시간이 끝났어요.")
            .setPositiveButton("확인", null)
            .show()
    }

    override fun onResume() {
        super.onResume()
        if (!prefs.getBoolean("parent_mode", false)) {
            enterKioskModeIfProvisioned()
        }
    }

    private fun enterKioskModeIfProvisioned() {
        if (!devicePolicyManager.isDeviceOwnerApp(packageName)) return

        try {
            val installedApprovedPackages = approvedChildPackages.filter { pkg ->
                packageManager.getLaunchIntentForPackage(pkg) != null
            }
            devicePolicyManager.setLockTaskPackages(
                adminComponent,
                (installedApprovedPackages + packageName).toTypedArray()
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                devicePolicyManager.setLockTaskFeatures(
                    adminComponent,
                    DevicePolicyManager.LOCK_TASK_FEATURE_NONE
                )
            }

            val activityManager = getSystemService(ACTIVITY_SERVICE) as ActivityManager
            if (activityManager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_LOCKED) {
                startLockTask()
            }
        } catch (e: SecurityException) {
            Toast.makeText(this, "기기 잠금 설정 권한을 확인해 주세요.", Toast.LENGTH_LONG).show()
        } catch (e: IllegalArgumentException) {
            Toast.makeText(this, "허용 앱 설정을 확인해 주세요.", Toast.LENGTH_LONG).show()
        }
    }

    private fun showInitialSetupDialog() {
        AlertDialog.Builder(this)
            .setTitle("별별 탐험대 처음 설정")
            .setMessage(
                "보호자가 먼저 설정해 주세요.\\n\\n" +
                    "1. 보호자 PIN 만들기\\n" +
                    "2. 기기 잠금 상태 확인하기\\n" +
                    "3. 부모 앱 연결과 원격 기능 점검하기\\n\\n" +
                    "화면 공유는 안드로이드 보안 정책상 새 공유 세션을 시작할 때 시스템 확인이 다시 필요할 수 있습니다. " +
                    "처음 설정만으로 영구 승인되지는 않습니다."
            )
            .setNegativeButton("나중에", null)
            .setPositiveButton("보호자 설정 시작") { _, _ ->
                if (prefs.contains("pin_hash")) {
                    prefs.edit().putBoolean("initial_setup_complete", true).apply()
                    showInitialSetupSummary()
                } else {
                    showPinSetupDialog()
                }
            }
            .show()
    }

    private fun showInitialSetupSummary() {
        val ownerReady = devicePolicyManager.isDeviceOwnerApp(packageName)
        val lockText = if (ownerReady) {
            "기기 소유자 설정: 완료"
        } else {
            "기기 소유자 설정: 아직 안 됨\\n완전한 키오스크 잠금에는 별도 기기 소유자 등록이 필요합니다."
        }
        AlertDialog.Builder(this)
            .setTitle("보호자 초기 설정 안내")
            .setMessage(
                "보호자 PIN이 준비됐습니다.\\n\\n" +
                    lockText + "\\n\\n" +
                    "앱별 하루 사용 시간 제한을 실제로 적용하려면 아래 '앱 제한 권한 설정'에서 별별 탐험대 접근성 서비스를 켜야 합니다. 이 서비스는 앱 이름과 사용 시간만 확인하고 화면 내용이나 입력 정보는 읽지 않습니다.\\n\\n" +
                "실시간 화면 공유는 아직 영상 연결 기능을 개발 중이며, " +
                    "안드로이드 시스템 권한 확인을 새 세션마다 요청할 수 있습니다. " +
                    "유민이가 승인할 필요가 없도록 보호자가 태블릿에서 이 확인을 처리해 주세요.\\n\\n" +
                    "설정을 마친 뒤 보호자 PIN으로 유민이 모드에 전환할 수 있습니다."
            )
            .setNegativeButton("앱 제한 권한 설정") { _, _ ->
                try {
                    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                } catch (_: Exception) {
                    Toast.makeText(this, "접근성 설정 화면을 열지 못했어요.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNeutralButton("사용 시간 권한 설정") { _, _ ->
                try {
                    startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                } catch (_: Exception) {
                    Toast.makeText(this, "설정 화면을 열지 못했어요.", Toast.LENGTH_SHORT).show()
                }
            }
            .setPositiveButton("확인", null)
            .show()
    }

    private fun showGuardianDialog() {
        if (!prefs.contains("pin_hash")) {
            showPinSetupDialog()
            return
        }

        val input = EditText(this).apply {
            hint = "보호자 PIN"
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
        }
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 8, 48, 0)
            addView(input)
        }
        AlertDialog.Builder(this)
            .setTitle("보호자 확인")
            .setMessage("보호자 PIN을 입력해 주세요.")
            .setView(container)
            .setNegativeButton("취소", null)
            .setPositiveButton("확인", null)
            .create().also { dialog ->
                dialog.setOnShowListener {
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                        val entered = input.text.toString()
                        if (verifyPin(entered)) {
                            if (prefs.getBoolean("parent_mode", false)) {
                                showChildModeConfirmation()
                            } else {
                                activateParentMode()
                                dialog.dismiss()
                                if (!hasUsageAccess() || !isAppLimitServiceEnabled()) {
                                    webView.post { showInitialSetupSummary() }
                                }
                            }
                        } else {
                            input.error = "PIN이 일치하지 않습니다."
                        }
                    }
                }
                dialog.show()
            }
    }

    private fun showPinSetupDialog() {
        val first = EditText(this).apply {
            hint = "숫자 4~8자리"
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
        }
        val second = EditText(this).apply {
            hint = "PIN 다시 입력"
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
        }
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 8, 48, 0)
            addView(first)
            addView(second)
        }
        AlertDialog.Builder(this)
            .setTitle("보호자 PIN 만들기")
            .setMessage("처음 한 번만 설정하면 됩니다. PIN 원문은 저장하지 않고, salt를 적용한 PBKDF2 해시로 저장합니다. 반복 입력은 자동으로 잠시 제한됩니다.")
            .setView(container)
            .setNegativeButton("취소", null)
            .setPositiveButton("저장", null)
            .create().also { dialog ->
                dialog.setOnShowListener {
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                        val a = first.text.toString()
                        val b = second.text.toString()
                        if (!a.matches(Regex("\\d{4,8}"))) {
                            first.error = "숫자 4~8자리로 입력해 주세요."
                        } else if (a != b) {
                            second.error = "PIN이 서로 다릅니다."
                        } else {
                            val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
                            prefs.edit()
                                .putString("pin_salt", salt.joinToString("") { "%02x".format(it) })
                                .putString("pin_hash", hashPin(a, salt))
                                .putString("pin_hash_scheme", "pbkdf2-sha256")
                                .putInt("pin_failed_attempts", 0)
                                .putLong("pin_lockout_until", 0L)
                                .putBoolean("initial_setup_complete", true)
                                .apply()
                            Toast.makeText(this, "보호자 PIN이 저장됐습니다.", Toast.LENGTH_LONG).show()
                            activateParentMode()
                            dialog.dismiss()
                            showInitialSetupSummary()
                        }
                    }
                }
                dialog.show()
            }
    }

    private fun verifyPin(pin: String): Boolean {
        if (!pin.matches(Regex("\\d{4,8}"))) return false

        val now = System.currentTimeMillis()
        if (now < prefs.getLong("pin_lockout_until", 0L)) return false

        val saltHex = prefs.getString("pin_salt", null) ?: return false
        val expected = prefs.getString("pin_hash", null) ?: return false
        val salt = try {
            saltHex.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
        } catch (_: Exception) {
            return false
        }
        if (salt.size != 16) return false

        val scheme = prefs.getString("pin_hash_scheme", "legacy-sha256")
        val verified = if (scheme == "pbkdf2-sha256") {
            MessageDigest.isEqual(
                hashPin(pin, salt).toByteArray(Charsets.UTF_8),
                expected.toByteArray(Charsets.UTF_8)
            )
        } else {
            val legacy = legacyHashPin(pin, salt)
            val matches = MessageDigest.isEqual(
                legacy.toByteArray(Charsets.UTF_8),
                expected.toByteArray(Charsets.UTF_8)
            )
            if (matches) {
                // Upgrade existing installations transparently after a successful PIN entry.
                prefs.edit()
                    .putString("pin_hash", hashPin(pin, salt))
                    .putString("pin_hash_scheme", "pbkdf2-sha256")
                    .apply()
            }
            matches
        }

        if (verified) {
            prefs.edit()
                .putInt("pin_failed_attempts", 0)
                .putLong("pin_lockout_until", 0L)
                .putInt("pin_lockout_level", 0)
                .apply()
            return true
        }

        val failures = prefs.getInt("pin_failed_attempts", 0) + 1
        if (failures >= 5) {
            val level = (prefs.getInt("pin_lockout_level", 0) + 1).coerceAtMost(4)
            val lockMillis = when (level) {
                1 -> 30_000L
                2 -> 60_000L
                3 -> 5 * 60_000L
                else -> 15 * 60_000L
            }
            prefs.edit()
                .putInt("pin_failed_attempts", 0)
                .putInt("pin_lockout_level", level)
                .putLong("pin_lockout_until", now + lockMillis)
                .apply()
        } else {
            prefs.edit().putInt("pin_failed_attempts", failures).apply()
        }
        return false
    }

    private fun legacyHashPin(pin: String, salt: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = digest.digest(salt + pin.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private fun hashPin(pin: String, salt: ByteArray): String {
        val spec = PBEKeySpec(pin.toCharArray(), salt, 120_000, 256)
        return try {
            val encoded = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec).encoded
            encoded.joinToString("") { "%02x".format(it) }
        } finally {
            spec.clearPassword()
        }
    }

    private fun activateParentMode() {
        prefs.edit().putBoolean("parent_mode", true).apply()
        val manager = getSystemService(ACTIVITY_SERVICE) as ActivityManager
        if (manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE) {
            stopLockTask()
        }
        hideSystemBars()
        Toast.makeText(this, "보호자 모드입니다. 태블릿 설정과 다른 앱을 사용할 수 있어요.", Toast.LENGTH_LONG).show()
    }

    private fun showChildModeConfirmation() {
        AlertDialog.Builder(this)
            .setTitle("유민이 모드로 전환")
            .setMessage("보호자 모드를 종료하고 유민이 공부방 잠금을 다시 시작할까요?")
            .setNegativeButton("취소", null)
            .setPositiveButton("전환") { _, _ ->
                prefs.edit().putBoolean("parent_mode", false).apply()
                enterKioskModeIfProvisioned()
                Toast.makeText(this, "유민이 모드로 전환했습니다.", Toast.LENGTH_SHORT).show()
            }
            .show()
    }

    private fun hideSystemBars() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            )
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    override fun onBackPressed() {
        val activityManager = getSystemService(ACTIVITY_SERVICE) as ActivityManager
        val locked = activityManager.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_LOCKED
        if (locked) return

        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            moveTaskToBack(true)
        }
    }

    private fun usageCategory(pkg: String): String {
        val p = pkg.lowercase(Locale.ROOT)
        return when {
            p.contains("youtube") || p.contains("netflix") || p.contains("disney")
                || p.contains("tving") || p.contains("wavve") || p.contains("video") -> "video"
            p.contains("learn") || p.contains("edu") || p.contains("hangul")
                || p.contains("math") || p.contains("reading") || p.contains("wink")
                || p.contains("toto") || p.contains("study") -> "edu"
            else -> "other"
        }
    }

    private fun isAppLimitServiceEnabled(): Boolean {
        return try {
            val enabled = Settings.Secure.getString(
                contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            ) ?: return false
            val component = ComponentName(this, AppLimitAccessibilityService::class.java).flattenToString()
            enabled.split(':').any { it.equals(component, ignoreCase = true) }
        } catch (_: Exception) {
            false
        }
    }

    private fun hasUsageAccess(): Boolean {
        return try {
            val appOps = getSystemService(APP_OPS_SERVICE) as AppOpsManager
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                packageName
            ) == AppOpsManager.MODE_ALLOWED
        } catch (_: Exception) {
            false
        }
    }

    inner class YuminLauncherBridge {
        fun launchApp(packageName: String, appName: String): Boolean {
            if (!bridgePageTrusted || packageName !in approvedChildPackages) return false
            val launchIntent = try {
                packageManager.getLaunchIntentForPackage(packageName)
            } catch (_: Exception) {
                null
            } ?: return false

            runOnUiThread {
                try {
                    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launchIntent)
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(this@MainActivity, "$appName 앱을 실행하지 못했어요.", Toast.LENGTH_SHORT).show()
                } catch (_: SecurityException) {
                    Toast.makeText(this@MainActivity, "$appName 앱 실행이 차단됐어요.", Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }

        /**
         * Returns battery state from this Android tablet only.
         * The WebView parent page must never substitute the guardian phone's battery.
         */
        fun setAppTimeLimits(json: String): Boolean {
            if (!bridgePageTrusted || json.length > 8192) return false

            return try {
                val incoming = JSONObject(json)
                val clean = JSONObject()
                val keys = incoming.keys()
                var count = 0
                while (keys.hasNext() && count < 80) {
                    val pkg = keys.next()
                    if (!pkg.matches(Regex("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+"))) continue
                    val minutes = incoming.optInt(pkg, 0).coerceIn(0, 360)
                    if (minutes > 0) clean.put(pkg, minutes)
                    count++
                }
                prefs.edit().putString("app_time_limits", clean.toString()).apply()
                true
            } catch (_: Exception) {
                false
            }
        }
        fun getAppTimeLimits(): String {
            if (!bridgePageTrusted) return ""

            return prefs.getString("app_time_limits", "{}") ?: "{}"
        }
        fun getUsageReport(): String {
            if (!bridgePageTrusted) return ""

            val now = System.currentTimeMillis()
            val start = now - 30L * 24L * 60L * 60L * 1000L
            val result = JSONObject()
                .put("hasUsageAccess", hasUsageAccess())
                .put("appLimitServiceEnabled", isAppLimitServiceEnabled())
                .put("generatedAt", now)
                .put("days", org.json.JSONArray())
                .put("months", org.json.JSONArray())
            if (!hasUsageAccess()) return result.toString()

            return try {
                val manager = getSystemService(USAGE_STATS_SERVICE) as UsageStatsManager
                val daily = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, now)
                val dayMap = linkedMapOf<String, MutableMap<String, Any>>()
                val appNames = mutableMapOf<String, String>()
                val dateFmt = SimpleDateFormat("yyyy-MM-dd", Locale.KOREA)
                val monthFmt = SimpleDateFormat("yyyy-MM", Locale.KOREA)

                daily.forEach { stat ->
                    val pkg = stat.packageName ?: return@forEach
                    if (pkg == packageName || stat.totalTimeInForeground <= 0L) return@forEach
                    val seconds = (stat.totalTimeInForeground / 1000L).toInt()
                    if (seconds <= 0) return@forEach
                    val dayKey = dateFmt.format(Date(stat.firstTimeStamp))
                    val bucket = dayMap.getOrPut(dayKey) {
                        mutableMapOf(
                            "total" to 0, "edu" to 0, "video" to 0, "other" to 0,
                            "apps" to mutableMapOf<String, Int>()
                        )
                    }
                    @Suppress("UNCHECKED_CAST")
                    val appTotals = bucket["apps"] as MutableMap<String, Int>
                    appTotals[pkg] = (appTotals[pkg] ?: 0) + seconds
                    bucket["total"] = (bucket["total"] as Int) + seconds
                    val category = usageCategory(pkg)
                    bucket[category] = (bucket[category] as Int) + seconds
                    if (!appNames.containsKey(pkg)) {
                        appNames[pkg] = try {
                            packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
                        } catch (_: Exception) { pkg }
                    }
                }

                val monthMap = linkedMapOf<String, MutableMap<String, Int>>()
                val daysJson = org.json.JSONArray()
                dayMap.toSortedMap(compareByDescending { it }).forEach { (dayKey, bucket) ->
                    val monthKey = dayKey.substring(0, 7)
                    val month = monthMap.getOrPut(monthKey) {
                        mutableMapOf("total" to 0, "edu" to 0, "video" to 0, "other" to 0, "days" to 0)
                    }
                    listOf("total", "edu", "video", "other").forEach { key ->
                        val value = bucket[key] as Int
                        month[key] = (month[key] ?: 0) + value
                    }
                    month["days"] = (month["days"] ?: 0) + 1
                    val appsJson = org.json.JSONArray()
                    @Suppress("UNCHECKED_CAST")
                    val appTotals = bucket["apps"] as MutableMap<String, Int>
                    appTotals.entries.sortedByDescending { it.value }.forEach { entry ->
                        appsJson.put(
                            JSONObject()
                                .put("p", entry.key)
                                .put("n", appNames[entry.key] ?: entry.key)
                                .put("s", entry.value)
                                .put("c", usageCategory(entry.key))
                        )
                    }
                    daysJson.put(
                        JSONObject()
                            .put("d", dayKey)
                            .put("total", bucket["total"] as Int)
                            .put("edu", bucket["edu"] as Int)
                            .put("video", bucket["video"] as Int)
                            .put("other", bucket["other"] as Int)
                            .put("apps", appsJson)
                    )
                }
                val monthsJson = org.json.JSONArray()
                monthMap.toSortedMap(compareByDescending { it }).forEach { (monthKey, values) ->
                    monthsJson.put(
                        JSONObject()
                            .put("m", monthKey)
                            .put("total", values["total"] ?: 0)
                            .put("edu", values["edu"] ?: 0)
                            .put("video", values["video"] ?: 0)
                            .put("other", values["other"] ?: 0)
                            .put("days", values["days"] ?: 0)
                    )
                }
                result.put("days", daysJson).put("months", monthsJson).toString()
            } catch (_: Exception) {
                result.put("error", "usage_query_failed").toString()
            }
        }
        fun getInstalledApps(): String {
            if (!bridgePageTrusted) return ""

            val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val apps = packageManager.queryIntentActivities(intent, 0)
                .mapNotNull { info ->
                    val pkg = info.activityInfo?.packageName ?: return@mapNotNull null
                    if (pkg == packageName) return@mapNotNull null
                    val label = info.loadLabel(packageManager)?.toString()?.trim().orEmpty()
                    if (label.isBlank()) return@mapNotNull null
                    JSONObject().put("pkg", pkg).put("label", label)
                }
                .distinctBy { it.optString("pkg") }
                .sortedBy { it.optString("label") }
            val result = org.json.JSONArray()
            apps.forEach { result.put(it) }
            return result.toString()
        }
        fun openAccessibilitySettings(): Boolean {
            if (!bridgePageTrusted) return false

            return try {
                val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                true
            } catch (_: Exception) {
                false
            }
        }
        fun openUsageAccessSettings(): Boolean {
            if (!bridgePageTrusted) return false

            return try {
                val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                true
            } catch (_: Exception) {
                false
            }
        }
        fun getBatteryInfo(): String {
            if (!bridgePageTrusted) return ""

            return BatteryInfoProvider(this@MainActivity).getBatteryInfo()
        }
        fun getAppInfo(): String {
            if (!bridgePageTrusted) return ""

            val packageInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                packageManager.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                packageManager.getPackageInfo(packageName, 0)
            }
            val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                packageInfo.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                packageInfo.versionCode.toLong()
            }
            return JSONObject()
                .put("versionName", packageInfo.versionName ?: "")
                .put("versionCode", versionCode)
                .put("isDeviceOwner", devicePolicyManager.isDeviceOwnerApp(packageName))
                .put("hasUsageAccess", hasUsageAccess())
                .put("screenPinned", (getSystemService(ACTIVITY_SERVICE) as ActivityManager).lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE)
                .toString()
        }
        fun checkForUpdate(): Boolean {
            if (!bridgePageTrusted) return false

            NativeUpdateManager(this@MainActivity).check { result ->
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.YuminUpdate && window.YuminUpdate.onCheckResult(" +
                            JSONObject.quote(result) + ")",
                        null
                    )
                }
            }
            return true
        }
        fun installUpdate(url: String, sha256: String) {
            if (!bridgePageTrusted) return

            NativeUpdateManager(this@MainActivity).install(url, sha256) { result ->
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.YuminUpdate && window.YuminUpdate.onInstallState(" +
                            JSONObject.quote(result) + ")",
                        null
                    )
                }
            }
        }
        fun requestScreenShareConsent(): Boolean {
            if (!bridgePageTrusted) return false

            runOnUiThread { requestScreenCaptureConsent() }
            return true
        }
        fun screenOff(): Boolean {
            if (!bridgePageTrusted) return false

            if (!devicePolicyManager.isAdminActive(adminComponent)) return false
            return try {
                devicePolicyManager.lockNow()
                true
            } catch (_: SecurityException) {
                false
            }
        }
        fun setMaxVolumePct(percent: Int): Boolean {
            if (!bridgePageTrusted) return false

            val audio = getSystemService(AUDIO_SERVICE) as AudioManager
            val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            val target = (max * percent.coerceIn(0, 100)) / 100
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
            return true
        }
        fun setInstallBlocked(blocked: Boolean): String {
            if (!bridgePageTrusted) return ""

            if (!devicePolicyManager.isDeviceOwnerApp(packageName)) {
                return JSONObject().put("ok", false).put("error", "device_owner_required").toString()
            }
            return try {
                if (blocked) {
                    devicePolicyManager.addUserRestriction(adminComponent, android.os.UserManager.DISALLOW_INSTALL_APPS)
                } else {
                    devicePolicyManager.clearUserRestriction(adminComponent, android.os.UserManager.DISALLOW_INSTALL_APPS)
                }
                JSONObject().put("ok", true).toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false).put("error", e.javaClass.simpleName).toString()
            }
        }
        fun setAppHidden(packageToHide: String, hidden: Boolean): Boolean {
            if (!bridgePageTrusted) return false

            if (!devicePolicyManager.isDeviceOwnerApp(packageName) ||
                packageToHide == packageName ||
                !packageToHide.matches(Regex("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+"))) return false
            return try {
                devicePolicyManager.setApplicationHidden(adminComponent, packageToHide, hidden)
            } catch (_: Exception) {
                false
            }
        }
        fun uninstallApp(packageToRemove: String): Boolean {
            if (!bridgePageTrusted) return false

            if (packageToRemove == packageName ||
                !packageToRemove.matches(Regex("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+"))) return false
            return try {
                val intent = Intent(Intent.ACTION_DELETE, Uri.parse("package:$packageToRemove"))
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(intent)
                true
            } catch (_: Exception) {
                false
            }
        }
        fun setScreenPinning(enabled: Boolean): Boolean {
            if (!bridgePageTrusted) return false
            val manager = getSystemService(ACTIVITY_SERVICE) as ActivityManager
            if (enabled && manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE) return true
            if (!enabled && manager.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_NONE) return true

            runOnUiThread {
                try {
                    if (enabled) {
                        if (devicePolicyManager.isDeviceOwnerApp(packageName)) {
                            enterKioskModeIfProvisioned()
                        } else {
                            startLockTask()
                        }
                    } else {
                        stopLockTask()
                    }
                } catch (_: SecurityException) {
                    Toast.makeText(this@MainActivity, "화면 고정 권한을 확인해 주세요.", Toast.LENGTH_SHORT).show()
                } catch (_: IllegalStateException) {
                    Toast.makeText(this@MainActivity, "화면 고정을 변경할 수 없어요.", Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }

        fun getPlatform(): String = if (bridgePageTrusted) "android" else ""
    }
}