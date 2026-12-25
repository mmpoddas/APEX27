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
import android.view.WindowManager
import android.webkit.JavascriptInterface
import java.io.File
import java.util.Calendar

class ApexBridge(
    private val activity: MainActivity,
    private val otaManager: OtaUpdateManager
) {

    @JavascriptInterface
    fun getAppInfo(): String {
        return otaManager.buildStatusJson()
    }

    @JavascriptInterface
    fun checkOtaUpdate(repoUrl: String) {
        activity.performOtaCheck(repoUrl)
    }

    @JavascriptInterface
    fun applyOtaUpdate() {
        activity.performOtaApply()
    }

    @JavascriptInterface
    fun scheduleDailyReminder(hour: Int, minute: Int, enabled: Boolean) {
        val am = activity.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(activity, AlarmReceiver::class.java).apply {
            putExtra(AlarmReceiver.EXTRA_TITLE, "APEX 27 — Midnight Log Check!")
            putExtra(AlarmReceiver.EXTRA_BODY, "Log today’s Maths, Physics & Chemistry hours. Never miss 2 days!")
            putExtra(AlarmReceiver.EXTRA_ID, 2355)
        }
        val pi = PendingIntent.getBroadcast(
            activity,
            2355,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        am.cancel(pi)
        if (!enabled) return

        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }
        am.setInexactRepeating(
            AlarmManager.RTC_WAKEUP,
            cal.timeInMillis,
            AlarmManager.INTERVAL_DAY,
            pi
        )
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
            activity,
            id,
            intent,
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
        val intent = Intent(activity, AlarmReceiver::class.java)
        val pi = PendingIntent.getBroadcast(
            activity,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        am.cancel(pi)
    }

    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
        activity.runOnUiThread {
            if (enabled) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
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
            val r = RingtoneManager.getRingtone(activity, uri)
            r?.play()
        } catch (_: Exception) {
        }
        vibrate(400)
    }

    @JavascriptInterface
    fun saveMirrorBackup(json: String) {
        try {
            File(activity.filesDir, "apex27_backup_mirror.json").writeText(json)
        } catch (_: Exception) {
        }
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
