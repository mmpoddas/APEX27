package lk.apex.edu

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PinnedStatusReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        when (action) {
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            ACTION_MIDNIGHT -> {
                PinnedStatusService.startOrRefresh(context, refreshFromDb = true)
                LiveTimerService.restoreIfRunning(context)
            }
            ACTION_REPOST -> {
                // Re-pin immediately if user swiped away on Android 14+ or app task was removed
                PinnedStatusService.startOrRefresh(context, refreshFromDb = false)
                LiveTimerService.restoreIfRunning(context)
            }
        }
    }

    companion object {
        const val ACTION_REPOST = "lk.apex.edu.ACTION_REPOST_PINNED"
        const val ACTION_MIDNIGHT = "lk.apex.edu.ACTION_MIDNIGHT_ROLLOVER"
    }
}
