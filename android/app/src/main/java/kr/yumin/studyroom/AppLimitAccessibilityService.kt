package kr.yumin.studyroom

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Counts foreground app time only; does not read screen text or typed content. */
class AppLimitAccessibilityService : AccessibilityService() {
    private val prefs by lazy { getSharedPreferences("guardian_settings", MODE_PRIVATE) }
    private var foregroundPackage: String? = null
    private var foregroundSince = 0L
    private var lastBlockedPackage = ""
    private var lastBlockedAt = 0L
    private val handler = Handler(Looper.getMainLooper())

    private val ticker = object : Runnable {
        override fun run() {
            accountForegroundTime()
            handler.postDelayed(this, 5_000L)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        handler.post(ticker)
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString()?.takeIf { it.isNotBlank() } ?: return
        accountForegroundTime()
        foregroundPackage = pkg
        foregroundSince = SystemClock.elapsedRealtime()
        enforceLimit(pkg)
    }

    override fun onInterrupt() { accountForegroundTime() }

    override fun onDestroy() {
        accountForegroundTime()
        handler.removeCallbacks(ticker)
        super.onDestroy()
    }

    private fun usageKey(): String =
        "app_usage_" + SimpleDateFormat("yyyyMMdd", Locale.KOREA).format(Date())

    private fun usageMap(): JSONObject = try {
        JSONObject(prefs.getString(usageKey(), "{}") ?: "{}")
    } catch (_: Exception) { JSONObject() }

    private fun accountForegroundTime() {
        val pkg = foregroundPackage ?: return
        val now = SystemClock.elapsedRealtime()
        if (foregroundSince <= 0L || now <= foregroundSince) return
        val seconds = ((now - foregroundSince) / 1000L).toInt()
        foregroundSince = now
        if (seconds <= 0 || pkg == packageName || prefs.getBoolean("parent_mode", false)) return
        val usage = usageMap()
        usage.put(pkg, usage.optInt(pkg, 0) + seconds)
        prefs.edit().putString(usageKey(), usage.toString()).apply()
        enforceLimit(pkg)
    }

    private fun enforceLimit(pkg: String) {
        if (pkg == packageName || prefs.getBoolean("parent_mode", false)) return
        val limits = try { JSONObject(prefs.getString("app_time_limits", "{}") ?: "{}") }
            catch (_: Exception) { JSONObject() }
        val limitMinutes = limits.optInt(pkg, 0)
        if (limitMinutes <= 0 || usageMap().optInt(pkg, 0) < limitMinutes * 60) return

        val now = SystemClock.elapsedRealtime()
        if (lastBlockedPackage == pkg && now - lastBlockedAt < 5_000L) return
        lastBlockedPackage = pkg
        lastBlockedAt = now
        performGlobalAction(GLOBAL_ACTION_HOME)

        val label = try {
            packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
        } catch (_: Exception) { pkg }
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("app_limit_exceeded", true)
            putExtra("app_limit_package", pkg)
            putExtra("app_limit_label", label)
            putExtra("app_limit_minutes", limitMinutes)
        }
        try { startActivity(intent) } catch (_: Exception) { }
    }
}
