package lk.apex.edu

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.HapticFeedbackConstants
import android.view.WindowManager
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.Calendar
import java.util.concurrent.Executors

class ApexBridge(
    private val activity: MainActivity,
    private val otaManager: OtaUpdateManager
) {
    private val storageExecutor = Executors.newSingleThreadExecutor()
    private val dbFile = File(activity.filesDir, "apex27_database.json")
    private val dbTempFile = File(activity.filesDir, "apex27_database.tmp")
    private val mirrorFile = File(activity.filesDir, "apex27_backup_mirror.json")
    private val imagesDir = File(activity.filesDir, "vault_images").apply { mkdirs() }

    // ==================== NATIVE FILE STORAGE ====================

    @JavascriptInterface
    fun loadNativeState(): String {
        return try {
            when {
                dbFile.exists() && dbFile.length() > 10 -> dbFile.readText(Charsets.UTF_8)
                mirrorFile.exists() && mirrorFile.length() > 10 -> mirrorFile.readText(Charsets.UTF_8)
                else -> ""
            }
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun saveNativeState(json: String) {
        if (json.isBlank()) return
        storageExecutor.execute {
            try {
                // Atomic write: temp -> fsync -> rename so sudden power loss never corrupts data
                FileOutputStream(dbTempFile).use { fos ->
                    fos.write(json.toByteArray(Charsets.UTF_8))
                    fos.flush()
                    fos.fd.sync()
                }
                if (!dbTempFile.renameTo(dbFile)) {
                    dbFile.writeText(json, Charsets.UTF_8)
                    dbTempFile.delete()
                }
                mirrorFile.writeText(json, Charsets.UTF_8)
            } catch (_: Exception) {
                try {
                    dbTempFile.delete()
                } catch (_: Exception) {
                }
            }
        }
    }

    @JavascriptInterface
    fun saveMirrorBackup(json: String) {
        saveNativeState(json)
    }

    @JavascriptInterface
    fun saveNativeImage(id: String, dataUrl: String) {
        val safeId = id.replace(Regex("[^a-zA-Z0-9_-]"), "")
        if (safeId.isEmpty() || dataUrl.isBlank()) return
        storageExecutor.execute {
            try {
                File(imagesDir, "$safeId.img").writeText(dataUrl, Charsets.UTF_8)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun loadNativeImage(id: String): String {
        val safeId = id.replace(Regex("[^a-zA-Z0-9_-]"), "")
        val f = File(imagesDir, "$safeId.img")
        return if (f.exists()) {
            try {
                f.readText(Charsets.UTF_8)
            } catch (_: Exception) {
                ""
            }
        } else {
            ""
        }
    }

    @JavascriptInterface
    fun getAllNativeImageIds(): String {
        val arr = JSONArray()
        imagesDir.listFiles()?.forEach { f ->
            if (f.name.endsWith(".img")) {
                arr.put(f.name.removeSuffix(".img"))
            }
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun getStorageInfo(): String {
        var bytes = 0L
        if (dbFile.exists()) bytes += dbFile.length()
        imagesDir.listFiles()?.forEach { bytes += it.length() }
        val imgCount = imagesDir.listFiles()?.count { it.name.endsWith(".img") } ?: 0
        return JSONObject().apply {
            put("bytes", bytes)
            put("kb", (bytes / 1024.0))
            put("images", imgCount)
            put("nativeBacked", true)
        }.toString()
    }

    // ==================== UPDATES (CLEAN / NO URL EXPOSED) ====================

    @JavascriptInterface
    fun getAppInfo(): String {
        return otaManager.buildStatusJson()
    }

    @JavascriptInterface
    fun checkOtaUpdate(@Suppress("UNUSED_PARAMETER") ignored: String) {
        activity.performManualUpdateCheck()
    }

    @JavascriptInterface
    fun applyOtaUpdate() {
        activity.performOtaApply()
    }

    @JavascriptInterface
    fun downloadAndInstallApk() {
        activity.performApkDownloadAndInstall()
    }

    // ==================== NATIVE DEVICE UTILITIES ====================

    @JavascriptInterface
    fun hapticTick() {
        activity.runOnUiThread {
            try {
                activity.window.decorView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun scheduleDailyReminder(hour: Int, minute: Int, enabled: Boolean) {
        val am = activity.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(activity, AlarmReceiver::class.java).apply {
            putExtra(AlarmReceiver.EXTRA_TITLE, "APEX 27 — Midnight Audit")
            putExtra(AlarmReceiver.EXTRA_BODY, "Log today’s Maths, Physics & Chemistry hours before midnight.")
            putExtra(AlarmReceiver.EXTRA_ID, 2355)
        }
        val pi = PendingIntent.getBroadcast(
            activity, 2355, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        am.cancel(pi)
        if (!enabled) return

        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }
        am.setInexactRepeating(AlarmManager.RTC_WAKEUP, cal.timeInMillis, AlarmManager.INTERVAL_DAY, pi)
    }

    @JavascriptInterface
    fun scheduleTimerAlarm(secondsFromNow: Int, title: String, body: String, id: Int) {
        if (secondsFromNow <= 0) return
        val am = activity.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(activity, AlarmReceiver::class.java).apply {
            putExtra(AlarmReceiver.EXTRA_TITLE, title)
            putExtra(AlarmReceiver.EXTRA_BODY, body)
            putExtra(AlarmReceiver.EXTRA_ID, id)
        }
        val pi = PendingIntent.getBroadcast(
            activity, id, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val triggerAt = System.currentTimeMillis() + secondsFromNow * 1000L
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
            }
        } catch (_: SecurityException) {
            am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
        }
    }

    @JavascriptInterface
    fun cancelTimerAlarm(id: Int) {
        val am = activity.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = PendingIntent.getBroadcast(
            activity, id, Intent(activity, AlarmReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        am.cancel(pi)
    }

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
        activity.runOnUiThread {
            if (enabled) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    @JavascriptInterface
    fun vibrate(ms: Long) {
        try {
            val dur = ms.coerceIn(20L, 2000L)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = activity.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vm.defaultVibrator.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    v.vibrate(dur)
                }
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun playAlertTone() {
        try {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            RingtoneManager.getRingtone(activity, uri)?.play()
        } catch (_: Exception) {
        }
        vibrate(400)
    }

    @JavascriptInterface
    fun exportJsonFile(json: String, filename: String) {
        activity.startJsonExport(json, filename)
    }

    @JavascriptInterface
    fun requestImportJsonFile() {
        activity.startJsonImport()
    }

    @JavascriptInterface
    fun updatePinnedNotification(
        title: String,
        body: String,
        bigText: String,
        progressCurrent: Int,
        progressMax: Int,
        enabled: Boolean
    ) {
        PinnedStatusService.updateAndStart(
            activity,
            title,
            body,
            bigText,
            progressCurrent,
            progressMax,
            enabled
        )
    }

    @JavascriptInterface
    fun syncLiveStopwatch(json: String) {
        LiveTimerService.syncStopwatch(activity, json)
    }

    @JavascriptInterface
    fun syncLiveFocusTimer(json: String) {
        LiveTimerService.syncFocusTimer(activity, json)
    }

    @JavascriptInterface
    fun getLiveTimersJson(): String {
        return LiveTimerService.getCombinedStateJson(activity)
    }

    @JavascriptInterface
    fun openExternalUrl(url: String) {
        if (!url.startsWith("https://")) return
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (_: Exception) {
            }
        }
    }
}
