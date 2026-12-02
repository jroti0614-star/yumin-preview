package kr.yumin.studyroom

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import org.json.JSONObject

/**
 * Reads battery state from the Android device hosting this WebView.
 * No browser APIs or guardian-phone data are used.
 */
class BatteryInfoProvider(context: Context) {
    private val appContext = context.applicationContext

    fun getBatteryInfo(): String = try {
        val manager = appContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        var level = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        } else {
            -1
        }

        val batteryIntent = appContext.registerReceiver(
            null,
            IntentFilter(Intent.ACTION_BATTERY_CHANGED)
        )

        if (level !in 0..100 && batteryIntent != null) {
            val raw = batteryIntent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = batteryIntent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
            if (raw >= 0 && scale > 0) level = (raw * 100) / scale
        }

        if (level !in 0..100) {
            JSONObject()
                .put("ok", false)
                .put("error", "battery_unavailable")
                .toString()
        } else {
            val status = batteryIntent?.getIntExtra(
                BatteryManager.EXTRA_STATUS,
                BatteryManager.BATTERY_STATUS_UNKNOWN
            ) ?: BatteryManager.BATTERY_STATUS_UNKNOWN
            val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                status == BatteryManager.BATTERY_STATUS_FULL

            JSONObject()
                .put("ok", true)
                .put("level", level)
                .put("charging", charging)
                .put("status", status)
                .put("updatedAt", System.currentTimeMillis())
                .toString()
        }
    } catch (_: Exception) {
        JSONObject()
            .put("ok", false)
            .put("error", "battery_read_failed")
            .toString()
    }
}
