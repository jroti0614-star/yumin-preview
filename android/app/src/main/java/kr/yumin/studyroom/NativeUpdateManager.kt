package kr.yumin.studyroom

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import android.content.pm.PackageManager
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * GitHub Releases based updater. Installation is always handed to Android's
 * package installer; this class never silently installs or bypasses approval.
 */
class NativeUpdateManager(private val context: Context) {
    private val executor = Executors.newSingleThreadExecutor()
    private val apiUrl = "https://api.github.com/repos/jroti0614-star/yumin-preview/releases/latest"
    private val prefs = context.getSharedPreferences("native_update", Context.MODE_PRIVATE)

    fun check(callback: (String) -> Unit) {
        executor.execute {
            val result = try {
                val release = getJson(apiUrl)
                val manifestAsset = release.getJSONArray("assets").let { assets ->
                    (0 until assets.length()).map { assets.getJSONObject(it) }
                        .firstOrNull { it.optString("name") == "yumin-update.json" }
                } ?: throw IllegalStateException("업데이트 정보 파일이 릴리스에 없어요.")
                val manifest = getJson(manifestAsset.getString("browser_download_url"))
                val info = context.packageManager.getPackageInfo(context.packageName, 0)
                @Suppress("DEPRECATION")
                val currentCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
                val latestCode = manifest.optLong("versionCode", -1)
                if (latestCode <= 0) throw IllegalStateException("버전 번호가 올바르지 않아요.")
                JSONObject()
                    .put("ok", true)
                    .put("currentVersionName", info.versionName ?: "")
                    .put("latestVersionName", manifest.optString("versionName"))
                    .put("hasUpdate", latestCode > currentCode)
                    .put("apkUrl", manifest.optString("apkUrl"))
                    .put("sha256", manifest.optString("sha256"))
                    .put("notes", manifest.optString("notes"))
                    .toString()
            } catch (e: Exception) {
                JSONObject().put("ok", false)
                    .put("error", e.message ?: "업데이트 확인에 실패했어요.")
                    .toString()
            }
            callback(result)
        }
    }

    fun install(apkUrl: String, expectedSha256: String, callback: (String) -> Unit) {
        if (!apkUrl.startsWith("https://github.com/") && !apkUrl.startsWith("https://release-assets.githubusercontent.com/")) {
            callback(state("error", "허용되지 않은 업데이트 주소예요."))
            return
        }
        if (!expectedSha256.matches(Regex("(?i)^[a-f0-9]{64}$"))) {
            callback(state("error", "업데이트 파일의 검증 정보가 없거나 올바르지 않아요."))
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            callback(state("permission", "설정에서 이 앱의 알 수 없는 앱 설치를 허용해 주세요."))
            try {
                val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
            } catch (_: Exception) {}
            return
        }

        callback(state("checking", "업데이트 파일을 준비하고 있어요."))
        val request = DownloadManager.Request(Uri.parse(apkUrl))
            .setTitle("유민공부방 업데이트")
            .setDescription("새 버전을 내려받고 있어요.")
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, "yumin-studyroom-update.apk")
        val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val downloadId = try { manager.enqueue(request) } catch (e: Exception) {
            callback(state("error", e.message ?: "다운로드를 시작하지 못했어요."))
            return
        }
        prefs.edit().putLong("download_id", downloadId).putString("expected_sha256", expectedSha256.lowercase()).apply()
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context?, intent: Intent?) {
                if (intent?.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) != downloadId) return
                try { context.unregisterReceiver(this) } catch (_: Exception) {}
                executor.execute {
                    try {
                        val query = DownloadManager.Query().setFilterById(downloadId)
                        val cursor = manager.query(query)
                        val status = cursor.use {
                            if (!it.moveToFirst()) -1 else it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                        }
                        if (status != DownloadManager.STATUS_SUCCESSFUL) {
                            callback(state("error", "업데이트 다운로드에 실패했어요."))
                            return@execute
                        }
                        val file = File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "yumin-studyroom-update.apk")
                        val actual = sha256(file)
                        val expected = prefs.getString("expected_sha256", "") ?: ""
                        if (!actual.equals(expected, ignoreCase = true)) {
                            file.delete()
                            callback(state("error", "업데이트 파일 검증에 실패했어요. 다시 내려받아 주세요."))
                            return@execute
                        }
                        val uri = manager.getUriForDownloadedFile(downloadId)
                            ?: throw IllegalStateException("설치 파일 주소를 확인할 수 없어요.")
                        val installIntent = Intent(Intent.ACTION_VIEW)
                            .setDataAndType(uri, "application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        context.startActivity(installIntent)
                        callback(state("ready", "안드로이드 설치 확인 화면을 열었어요."))
                    } catch (e: Exception) {
                        callback(state("error", e.message ?: "설치 화면을 열지 못했어요."))
                    }
                }
            }
        }
        val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
        if (Build.VERSION.SDK_INT >= 33) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            context.registerReceiver(receiver, filter)
        }
        callback(state("downloading", "다운로드를 시작했어요."))
    }

    private fun getJson(address: String): JSONObject {
        val connection = URL(address).openConnection() as HttpURLConnection
        connection.connectTimeout = 12000
        connection.readTimeout = 12000
        connection.setRequestProperty("Accept", "application/vnd.github+json")
        connection.setRequestProperty("User-Agent", "YuminStudyRoom-Android")
        return try {
            if (connection.responseCode !in 200..299) throw IllegalStateException("업데이트 서버 응답 오류: HTTP ${connection.responseCode}")
            JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        } finally { connection.disconnect() }
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(8192)
            while (true) {
                val count = input.read(buffer)
                if (count <= 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun state(phase: String, message: String): String =
        JSONObject().put("phase", phase).put("message", message).toString()
}
