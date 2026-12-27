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

class LiveTimerService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureChannel(this)
        val action = intent?.action ?: ACTION_REFRESH

        when (action) {
            ACTION_SW_PAUSE -> handleStopwatchPause(this)
            ACTION_SW_RESUME -> handleStopwatchResume(this)
            ACTION_SW_STOP -> handleStopwatchStop(this)
            ACTION_FOCUS_PAUSE -> handleFocusPause(this)
            ACTION_FOCUS_RESUME -> handleFocusResume(this)
            ACTION_FOCUS_STOP -> handleFocusStop(this)
        }

        val sw = readJson(this, KEY_STOPWATCH)
        val focus = readJson(this, KEY_FOCUS)
        val swActive = isStopwatchNotifActive(sw)
        val focusActive = isFocusNotifActive(focus)

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (!swActive && !focusActive) {
            nm.cancel(NOTIF_ID_SW)
            nm.cancel(NOTIF_ID_FOCUS)
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        // Promote first active timer notification to foreground so Android keeps service alive
        if (swActive && sw != null) {
            val n = buildStopwatchNotification(this, sw)
            startFgCompat(NOTIF_ID_SW, n)
            if (focusActive && focus != null) {
                nm.notify(NOTIF_ID_FOCUS, buildFocusNotification(this, focus))
            } else {
                nm.cancel(NOTIF_ID_FOCUS)
            }
        } else if (focusActive && focus != null) {
            val n = buildFocusNotification(this, focus)
            startFgCompat(NOTIF_ID_FOCUS, n)
            nm.cancel(NOTIF_ID_SW)
        }

        return START_STICKY
    }

    private fun startFgCompat(id: Int, notification: Notification) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                ServiceCompat.startForeground(
                    this, id, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(id, notification)
            }
        } catch (_: Exception) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(id, notification)
        }
    }

    private fun stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(true)
            }
        } catch (_: Exception) {
        }
    }

    companion object {
        const val CHANNEL_ID = "apex27_live_timer"
        const val NOTIF_ID_SW = 2702
        const val NOTIF_ID_FOCUS = 2703
        const val PREFS = "apex27_live_timers"
        const val KEY_STOPWATCH = "stopwatch_json"
        const val KEY_FOCUS = "focus_json"
        const val KEY_OPEN_TAB = "pending_open_tab"
        const val EXTRA_OPEN_TAB = "extra_open_tab"

        const val ACTION_REFRESH = "lk.apex.edu.LIVE_TIMER_REFRESH"
        const val ACTION_SW_PAUSE = "lk.apex.edu.SW_PAUSE"
        const val ACTION_SW_RESUME = "lk.apex.edu.SW_RESUME"
        const val ACTION_SW_STOP = "lk.apex.edu.SW_STOP"
        const val ACTION_FOCUS_PAUSE = "lk.apex.edu.FOCUS_PAUSE"
        const val ACTION_FOCUS_RESUME = "lk.apex.edu.FOCUS_RESUME"
        const val ACTION_FOCUS_STOP = "lk.apex.edu.FOCUS_STOP"

        @Volatile
        var onExternalStateChange: (() -> Unit)? = null

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                    val ch = NotificationChannel(
                        CHANNEL_ID,
                        "APEX 27 Live Stopwatch & Focus Timer",
                        NotificationManager.IMPORTANCE_LOW
                    ).apply {
                        description = "Live background stopwatch & study block countdown controls."
                        setShowBadge(false)
                        enableLights(false)
                        enableVibration(false)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                    nm.createNotificationChannel(ch)
                }
            }
        }

        private fun prefs(context: Context) =
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

        fun readJson(context: Context, key: String): JSONObject? {
            return try {
                val raw = prefs(context).getString(key, null)
                if (raw.isNullOrBlank() || raw == "null") null else JSONObject(raw)
            } catch (_: Exception) {
                null
            }
        }

        fun setPendingOpenTab(context: Context, tab: String?) {
            prefs(context).edit().apply {
                if (tab.isNullOrBlank()) remove(KEY_OPEN_TAB) else putString(KEY_OPEN_TAB, tab)
            }.apply()
        }

        fun consumePendingOpenTab(context: Context): String {
            val p = prefs(context)
            val tab = p.getString(KEY_OPEN_TAB, "") ?: ""
            if (tab.isNotEmpty()) {
                p.edit().remove(KEY_OPEN_TAB).apply()
            }
            return tab
        }

        fun syncStopwatch(context: Context, rawJson: String) {
            val p = prefs(context).edit()
            if (rawJson.isBlank() || rawJson == "null") {
                p.remove(KEY_STOPWATCH)
            } else {
                p.putString(KEY_STOPWATCH, rawJson)
            }
            p.apply()
            dispatchRefresh(context)
        }

        fun syncFocusTimer(context: Context, rawJson: String) {
            val p = prefs(context).edit()
            if (rawJson.isBlank() || rawJson == "null") {
                p.remove(KEY_FOCUS)
            } else {
                p.putString(KEY_FOCUS, rawJson)
            }
            p.apply()
            dispatchRefresh(context)
        }

        fun getCombinedStateJson(context: Context): String {
            val sw = prefs(context).getString(KEY_STOPWATCH, "") ?: ""
            val focus = prefs(context).getString(KEY_FOCUS, "") ?: ""
            val openTab = consumePendingOpenTab(context)
            return JSONObject().apply {
                put("stopwatch", if (sw.isNotBlank() && sw != "null") try { JSONObject(sw) } catch (_: Exception) { JSONObject.NULL } else JSONObject.NULL)
                put("focus", if (focus.isNotBlank() && focus != "null") try { JSONObject(focus) } catch (_: Exception) { JSONObject.NULL } else JSONObject.NULL)
                put("openTab", openTab)
            }.toString()
        }

        fun restoreIfRunning(context: Context) {
            val sw = readJson(context, KEY_STOPWATCH)
            val focus = readJson(context, KEY_FOCUS)
            if (isStopwatchNotifActive(sw) || isFocusNotifActive(focus)) {
                dispatchRefresh(context)
            }
        }

        private fun isStopwatchNotifActive(sw: JSONObject?): Boolean {
            if (sw == null) return false
            val phase = sw.optString("phase", "idle")
            return phase == "running" || phase == "paused"
        }

        private fun isFocusNotifActive(focus: JSONObject?): Boolean {
            if (focus == null) return false
            val phase = focus.optString("phase", "idle")
            if (phase == "paused") return focus.optInt("remainingSec", 0) > 0
            if (phase == "running") {
                val endAt = focus.optLong("endAtMs", 0L)
                return endAt > System.currentTimeMillis()
            }
            return false
        }

        private fun dispatchRefresh(context: Context) {
            ensureChannel(context)
            val swActive = isStopwatchNotifActive(readJson(context, KEY_STOPWATCH))
            val focusActive = isFocusNotifActive(readJson(context, KEY_FOCUS))
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (!swActive && !focusActive) {
                nm.cancel(NOTIF_ID_SW)
                nm.cancel(NOTIF_ID_FOCUS)
                try {
                    context.stopService(Intent(context, LiveTimerService::class.java))
                } catch (_: Exception) {
                }
                return
            }

            val svcIntent = Intent(context, LiveTimerService::class.java).apply {
                action = ACTION_REFRESH
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(svcIntent)
                } else {
                    context.startService(svcIntent)
                }
            } catch (_: Exception) {
                if (swActive) readJson(context, KEY_STOPWATCH)?.let {
                    nm.notify(NOTIF_ID_SW, buildStopwatchNotification(context, it))
                }
                if (focusActive) readJson(context, KEY_FOCUS)?.let {
                    nm.notify(NOTIF_ID_FOCUS, buildFocusNotification(context, it))
                }
            }
        }

        private fun handleStopwatchPause(context: Context) {
            val sw = readJson(context, KEY_STOPWATCH) ?: return
            if (sw.optString("phase") != "running") return
            val now = System.currentTimeMillis()
            val startedAt = sw.optLong("startedAtMs", now)
            val acc = sw.optLong("accumulatedMs", 0L) + (now - startedAt).coerceAtLeast(0L)
            sw.put("phase", "paused")
            sw.put("startedAtMs", JSONObject.NULL)
            sw.put("accumulatedMs", acc)
            sw.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_STOPWATCH, sw.toString()).apply()
            onExternalStateChange?.invoke()
        }

        private fun handleStopwatchResume(context: Context) {
            val sw = readJson(context, KEY_STOPWATCH) ?: return
            if (sw.optString("phase") != "paused") return
            val now = System.currentTimeMillis()
            sw.put("phase", "running")
            sw.put("startedAtMs", now)
            sw.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_STOPWATCH, sw.toString()).apply()
            onExternalStateChange?.invoke()
        }

        private fun handleStopwatchStop(context: Context) {
            val sw = readJson(context, KEY_STOPWATCH) ?: return
            val now = System.currentTimeMillis()
            var acc = sw.optLong("accumulatedMs", 0L)
            if (sw.optString("phase") == "running") {
                val startedAt = sw.optLong("startedAtMs", now)
                acc += (now - startedAt).coerceAtLeast(0L)
            }
            sw.put("phase", "stopped")
            sw.put("startedAtMs", JSONObject.NULL)
            sw.put("accumulatedMs", acc.coerceAtLeast(1000L))
            sw.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_STOPWATCH, sw.toString()).apply()
            onExternalStateChange?.invoke()
        }

        private fun handleFocusPause(context: Context) {
            val f = readJson(context, KEY_FOCUS) ?: return
            if (f.optString("phase") != "running") return
            val now = System.currentTimeMillis()
            val endAt = f.optLong("endAtMs", now)
            val remSec = ((endAt - now) / 1000L).coerceAtLeast(0L).toInt()
            f.put("phase", "paused")
            f.put("endAtMs", JSONObject.NULL)
            f.put("remainingSec", remSec)
            f.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_FOCUS, f.toString()).apply()
            cancelFocusAlarm(context)
            onExternalStateChange?.invoke()
        }

        private fun handleFocusResume(context: Context) {
            val f = readJson(context, KEY_FOCUS) ?: return
            if (f.optString("phase") != "paused") return
            val remSec = f.optInt("remainingSec", 0)
            if (remSec <= 0) return
            val now = System.currentTimeMillis()
            val endAt = now + remSec * 1000L
            f.put("phase", "running")
            f.put("endAtMs", endAt)
            f.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_FOCUS, f.toString()).apply()
            scheduleFocusAlarm(context, endAt, f.optString("label", "Focus Block"))
            onExternalStateChange?.invoke()
        }

        private fun handleFocusStop(context: Context) {
            val f = readJson(context, KEY_FOCUS) ?: return
            val now = System.currentTimeMillis()
            f.put("phase", "idle")
            f.put("endAtMs", JSONObject.NULL)
            f.put("remainingSec", f.optInt("durationSec", 7200))
            f.put("updatedAtMs", now)
            prefs(context).edit().putString(KEY_FOCUS, f.toString()).apply()
            cancelFocusAlarm(context)
            onExternalStateChange?.invoke()
        }

        private fun scheduleFocusAlarm(context: Context, triggerAt: Long, label: String) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply {
                putExtra(AlarmReceiver.EXTRA_TITLE, "APEX 27 — Time Up!")
                putExtra(AlarmReceiver.EXTRA_BODY, "$label finished.")
                putExtra(AlarmReceiver.EXTRA_ID, 101)
            }
            val pi = PendingIntent.getBroadcast(
                context, 101, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
            } catch (_: Exception) {
            }
        }

        private fun cancelFocusAlarm(context: Context) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val pi = PendingIntent.getBroadcast(
                context, 101, Intent(context, AlarmReceiver::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            am.cancel(pi)
        }

        private fun serviceActionPi(context: Context, action: String, reqCode: Int): PendingIntent {
            val i = Intent(context, LiveTimerService::class.java).apply { this.action = action }
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                PendingIntent.getForegroundService(
                    context, reqCode, i,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            } else {
                PendingIntent.getService(
                    context, reqCode, i,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            }
        }

        private fun openTabPi(context: Context, tab: String, reqCode: Int): PendingIntent {
            val i = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(EXTRA_OPEN_TAB, tab)
            }
            return PendingIntent.getActivity(
                context, reqCode, i,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun fmtDuration(sec: Int): String {
            val s = sec.coerceAtLeast(0)
            val h = s / 3600
            val m = (s % 3600) / 60
            val r = s % 60
            return when {
                h > 0 -> String.format("%d:%02d:%02d", h, m, r)
                else -> String.format("%02d:%02d", m, r)
            }
        }

        private fun buildStopwatchNotification(context: Context, sw: JSONObject): Notification {
            val label = sw.optString("label", "Q-Dice Question")
            val phase = sw.optString("phase", "running")
            val targetSec = sw.optInt("targetSec", 144)
            val accMs = sw.optLong("accumulatedMs", 0L)
            val startedAt = sw.optLong("startedAtMs", System.currentTimeMillis())
            val isRunning = phase == "running"
            val elapsedMs = if (isRunning) accMs + (System.currentTimeMillis() - startedAt).coerceAtLeast(0L) else accMs

            val builder = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_apex27)
                .setColor(ContextCompat.getColor(context, R.color.primary_blue))
                .setContentTitle("Q-Dice • $label")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(openTabPi(context, "vault_qdice", 2101))

            if (isRunning) {
                builder
                    .setContentText("Target: ${fmtDuration(targetSec)} • Running in background")
                    .setUsesChronometer(true)
                    .setChronometerCountDown(false)
                    .setShowWhen(true)
                    .setWhen(System.currentTimeMillis() - elapsedMs)
                    .addAction(0, "Pause", serviceActionPi(context, ACTION_SW_PAUSE, 2201))
            } else {
                builder
                    .setContentText("Paused at ${fmtDuration((elapsedMs / 1000L).toInt())} / ${fmtDuration(targetSec)}")
                    .setUsesChronometer(false)
                    .setShowWhen(false)
                    .addAction(0, "Resume", serviceActionPi(context, ACTION_SW_RESUME, 2202))
            }

            builder.addAction(0, "Stop", serviceActionPi(context, ACTION_SW_STOP, 2203))
            return builder.build()
        }

        private fun buildFocusNotification(context: Context, f: JSONObject): Notification {
            val label = f.optString("label", "Focus Block")
            val phase = f.optString("phase", "running")
            val isRunning = phase == "running"
            val endAt = f.optLong("endAtMs", System.currentTimeMillis())
            val remSec = if (isRunning) {
                ((endAt - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L).toInt()
            } else {
                f.optInt("remainingSec", 0)
            }

            val builder = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_apex27)
                .setColor(ContextCompat.getColor(context, R.color.primary_blue))
                .setContentTitle(label)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_PROGRESS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(openTabPi(context, "focus", 2102))

            if (isRunning) {
                builder
                    .setContentText("Focus timer running — stay off your phone!")
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true)
                    .setShowWhen(true)
                    .setWhen(endAt)
                    .addAction(0, "Pause", serviceActionPi(context, ACTION_FOCUS_PAUSE, 2301))
            } else {
                builder
                    .setContentText("Paused • ${fmtDuration(remSec)} remaining")
                    .setUsesChronometer(false)
                    .setShowWhen(false)
                    .addAction(0, "Resume", serviceActionPi(context, ACTION_FOCUS_RESUME, 2302))
            }

            builder.addAction(0, "Stop", serviceActionPi(context, ACTION_FOCUS_STOP, 2303))
            return builder.build()
        }
    }
}
