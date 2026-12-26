package lk.apex.edu

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

class PinnedStatusService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, true)
        if (!enabled) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }

        // Refresh text directly from DB if requested (boot / midnight / swipe repost) or when prefs are empty
        val forceDbRefresh = intent?.getBooleanExtra(EXTRA_REFRESH_FROM_DB, false) == true
        if (forceDbRefresh || prefs.getString(KEY_TITLE, null).isNullOrBlank()) {
            refreshPrefsFromDatabase(this)
        }

        val notif = buildNotification(this)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                ServiceCompat.startForeground(
                    this,
                    NOTIFICATION_ID,
                    notif,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(NOTIFICATION_ID, notif)
            }
        } catch (_: Exception) {
            // Fallback regular ongoing notification if system restricts FGS start transiently
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIFICATION_ID, notif)
        }

        scheduleMidnightRollover(this)
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.getBoolean(KEY_ENABLED, true)) {
            val am = getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val restartIntent = Intent(this, PinnedStatusReceiver::class.java).apply {
                action = PinnedStatusReceiver.ACTION_REPOST
            }
            val pi = PendingIntent.getBroadcast(
                this,
                REQ_RESTART,
                restartIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            am.set(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 1200L, pi)
        }
        super.onTaskRemoved(rootIntent)
    }

    companion object {
        const val CHANNEL_ID = "apex27_pinned_status"
        const val NOTIFICATION_ID = 2727
        const val PREFS_NAME = "apex27_pinned_prefs"
        const val KEY_ENABLED = "pinned_enabled"
        const val KEY_TITLE = "pinned_title"
        const val KEY_BODY = "pinned_body"
        const val KEY_BIG_TEXT = "pinned_big_text"
        const val KEY_PROGRESS_CURR = "pinned_prog_curr"
        const val KEY_PROGRESS_MAX = "pinned_prog_max"
        const val EXTRA_REFRESH_FROM_DB = "refresh_from_db"
        private const val REQ_LAUNCH = 2701
        private const val REQ_REPOST = 2702
        private const val REQ_MIDNIGHT = 2703
        private const val REQ_RESTART = 2704

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                    val ch = NotificationChannel(
                        CHANNEL_ID,
                        "APEX 27 Pinned Daily Counter",
                        NotificationManager.IMPORTANCE_LOW
                    ).apply {
                        description = "Persistent status bar tracker showing today’s hours and days left to A/L Exam."
                        setShowBadge(false)
                        enableVibration(false)
                        enableLights(false)
                        setSound(null, null)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                    nm.createNotificationChannel(ch)
                }
            }
        }

        fun updateAndStart(
            context: Context,
            title: String,
            body: String,
            bigText: String,
            progressCurrent: Int,
            progressMax: Int,
            enabled: Boolean
        ) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().apply {
                putBoolean(KEY_ENABLED, enabled)
                putString(KEY_TITLE, title)
                putString(KEY_BODY, body)
                putString(KEY_BIG_TEXT, bigText)
                putInt(KEY_PROGRESS_CURR, progressCurrent.coerceAtLeast(0))
                putInt(KEY_PROGRESS_MAX, progressMax.coerceAtLeast(1))
                apply()
            }

            if (enabled) {
                startOrRefresh(context, refreshFromDb = false)
            } else {
                val stopIntent = Intent(context, PinnedStatusService::class.java)
                context.stopService(stopIntent)
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.cancel(NOTIFICATION_ID)
            }
        }

        fun startOrRefresh(context: Context, refreshFromDb: Boolean) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            if (!prefs.getBoolean(KEY_ENABLED, true)) return
            ensureChannel(context)
            val svcIntent = Intent(context, PinnedStatusService::class.java).apply {
                putExtra(EXTRA_REFRESH_FROM_DB, refreshFromDb)
            }
            try {
                ContextCompat.startForegroundService(context, svcIntent)
            } catch (_: Exception) {
                // On strict background start limits (Android 12+), still refresh via NotificationManager
                if (refreshFromDb) refreshPrefsFromDatabase(context)
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.notify(NOTIFICATION_ID, buildNotification(context))
            }
        }

        fun buildNotification(context: Context): Notification {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val title = prefs.getString(KEY_TITLE, "APEX 27 • 2027 A3 Mission") ?: "APEX 27"
            val body = prefs.getString(KEY_BODY, "Open APEX 27 to log today’s hours.") ?: ""
            val bigText = prefs.getString(KEY_BIG_TEXT, body) ?: body
            val progCurr = prefs.getInt(KEY_PROGRESS_CURR, 0)
            val progMax = prefs.getInt(KEY_PROGRESS_MAX, 120).coerceAtLeast(1)

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val launchPi = PendingIntent.getActivity(
                context, REQ_LAUNCH, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            // Instant re-post when user tries to swipe away on Android 14+
            val repostIntent = Intent(context, PinnedStatusReceiver::class.java).apply {
                action = PinnedStatusReceiver.ACTION_REPOST
            }
            val repostPi = PendingIntent.getBroadcast(
                context, REQ_REPOST, repostIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            return NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_apex27)
                .setColor(ContextCompat.getColor(context, R.color.primary_blue))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
                .setProgress(progMax, progCurr.coerceIn(0, progMax), false)
                .setOngoing(true)
                .setAutoCancel(false)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_STATUS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(launchPi)
                .setDeleteIntent(repostPi)
                .build()
        }

        fun refreshPrefsFromDatabase(context: Context) {
            try {
                val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
                val todayStr = fmt.format(Date())
                val examDate = fmt.parse("2027-08-01") ?: Date()
                val sylDate = fmt.parse("2027-06-30") ?: Date()
                val todayDate = fmt.parse(todayStr) ?: Date()
                val daysLeft = ((examDate.time - todayDate.time) / 86400000L).coerceAtLeast(0).toInt()
                val sylLeft = ((sylDate.time - todayDate.time) / 86400000L).coerceAtLeast(0).toInt()

                var lang = "si"
                var target = 12.0
                var threshold = 6.0
                var startStr = "2026-12-26"
                var includeClass = true
                var todaySelf = 0.0
                var todayClass = 0.0
                var todayTotal = 0.0
                var missed = 0

                val dbFile = File(context.filesDir, "apex27_database.json")
                if (dbFile.exists() && dbFile.length() > 10) {
                    val root = JSONObject(dbFile.readText(Charsets.UTF_8))
                    val settings = root.optJSONObject("settings")
                    if (settings != null) {
                        lang = settings.optString("language", "si")
                        target = settings.optDouble("dailyTargetHours", 12.0).coerceAtLeast(1.0)
                        threshold = settings.optDouble("recoveryThresholdHours", 6.0)
                        startStr = settings.optString("missionStartDate", "2026-12-26")
                        includeClass = settings.optBoolean("streakCountsClassHours", true)
                    }

                    val logs = root.optJSONArray("studyLogs")
                    val logHoursByDate = HashMap<String, Double>()
                    if (logs != null) {
                        for (i in 0 until logs.length()) {
                            val l = logs.optJSONObject(i) ?: continue
                            val dt = l.optString("date", "")
                            val tot = l.optDouble("mathsHours", 0.0) +
                                l.optDouble("physicsHours", 0.0) +
                                l.optDouble("chemistryHours", 0.0)
                            val cls = l.optDouble("classHours", 0.0).coerceAtMost(tot)
                            val slf = if (l.has("selfHours")) l.optDouble("selfHours", tot - cls) else (tot - cls).coerceAtLeast(0.0)
                            logHoursByDate[dt] = if (includeClass) tot else slf
                            if (dt == todayStr) {
                                todayTotal = tot
                                todayClass = cls
                                todaySelf = slf
                            }
                        }
                    }

                    val startCal = Calendar.getInstance().apply {
                        time = fmt.parse(startStr) ?: todayDate
                    }
                    for (d in 0 until 218) {
                        val ds = fmt.format(startCal.time)
                        if (ds >= todayStr) break
                        if ((logHoursByDate[ds] ?: 0.0) < threshold) missed++
                        startCal.add(Calendar.DAY_OF_YEAR, 1)
                    }
                }

                val startParsed = fmt.parse(startStr) ?: todayDate
                val dayNum = (((todayDate.time - startParsed.time) / 86400000L).toInt() + 1).coerceIn(1, 218)
                val eff = if (includeClass) todayTotal else todaySelf

                val title = if (lang == "si") {
                    "APEX 27 • දින $dayNum/218 • තව දින $daysLeft"
                } else {
                    "APEX 27 • Day $dayNum/218 • ${daysLeft}d left"
                }
                val body = if (lang == "si") {
                    String.format(Locale.US, "අද: තනියම %.1fh • පන්ති %.1fh (මුළු %.1fh/%.0fh)", todaySelf, todayClass, todayTotal, target)
                } else {
                    String.format(Locale.US, "Today: Self %.1fh • Class %.1fh (%.1fh/%.0fh)", todaySelf, todayClass, todayTotal, target)
                }
                val bigText = if (lang == "si") {
                    "$body\nජූනි 30: දින $sylLeft • මග හැරුණු (රතු): $missed • 2026 FFF → 2027 A3!"
                } else {
                    "$body\nJun 30: ${sylLeft}d • Red Missed: $missed • 2026 FFF → 2027 A3!"
                }

                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit().apply {
                    putString(KEY_TITLE, title)
                    putString(KEY_BODY, body)
                    putString(KEY_BIG_TEXT, bigText)
                    putInt(KEY_PROGRESS_CURR, (eff * 10).toInt().coerceAtLeast(0))
                    putInt(KEY_PROGRESS_MAX, (target * 10).toInt().coerceAtLeast(10))
                    apply()
                }
            } catch (_: Exception) {
                // Keep previously saved text if DB parse fails
            }
        }

        fun scheduleMidnightRollover(context: Context) {
            try {
                val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
                val cal = Calendar.getInstance().apply {
                    add(Calendar.DAY_OF_YEAR, 1)
                    set(Calendar.HOUR_OF_DAY, 0)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 5)
                    set(Calendar.MILLISECOND, 0)
                }
                val intent = Intent(context, PinnedStatusReceiver::class.java).apply {
                    action = PinnedStatusReceiver.ACTION_MIDNIGHT
                }
                val pi = PendingIntent.getBroadcast(
                    context, REQ_MIDNIGHT, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pi)
            } catch (_: Exception) {
            }
        }
    }
}
