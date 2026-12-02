package com.yumin.launcher.bridge

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import org.json.JSONObject

/**
 * Battery data provider for the existing YuminLauncherBridge.
 *
 * Merge getBatteryInfo() into the existing @JavascriptInterface bridge class;
 * do not register this helper as a second object with the same JS name.
 */
class BatteryInfoProvider(context: Context) {
    private val appContext = context.applicationContext

    fun getBatteryInfo(): String {
        return try {
            val batteryManager =
                appContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager

            var level = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            } else {
                -1
            }

            val intent = appContext.registerReceiver(
                null,
                IntentFilter(Intent.ACTION_BATTERY_CHANGED)
            )

            if (level !in 0..100 && intent != null) {
                val rawLevel = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
                if (rawLevel >= 0 && scale > 0) {
                    level = (rawLevel * 100) / scale
                }
            }

            if (level !in 0..100) {
                JSONObject().put("ok", false).put("error", "battery_unavailable").toString()
            } else {
                val status = intent?.getIntExtra(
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
        } catch (e: Exception) {
            JSONObject()
                .put("ok", false)
                .put("error", "battery_read_failed")
                .toString()
        }
    }
}
