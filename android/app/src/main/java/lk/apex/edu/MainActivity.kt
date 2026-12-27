package lk.apex.edu

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import com.airbnb.lottie.LottieAnimationView
import com.airbnb.lottie.LottieDrawable
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.net.URLConnection
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var splashOverlay: LinearLayout
    private lateinit var splashStatus: TextView
    private lateinit var splashProgress: ProgressBar
    private lateinit var lottieView: LottieAnimationView
    private lateinit var otaManager: OtaUpdateManager
    private lateinit var assetLoader: WebViewAssetLoader

    private val ioExecutor = Executors.newSingleThreadExecutor()
    private var pendingExportJson: String? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var splashDismissed = false
    private var pendingApkStatusJson: String? = null

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            PinnedStatusService.startOrRefresh(this, refreshFromDb = true)
        }
    }

    private val exportJsonLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        val json = pendingExportJson
        pendingExportJson = null
        if (uri != null && json != null) {
            try {
                contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray(Charsets.UTF_8)) }
                emitToast("Backup saved to storage!")
            } catch (_: Exception) {
                emitToast("Could not save backup.")
            }
        }
    }

    private val importJsonLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            try {
                val text = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                if (text != null) {
                    val quoted = JSONObject.quote(text)
                    runOnUiThread {
                        webView.evaluateJavascript("window.__apexImportCallback && window.__apexImportCallback($quoted);", null)
                    }
                }
            } catch (_: Exception) {
                emitToast("Could not read backup file.")
            }
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        val cb = filePathCallback
        filePathCallback = null
        cb?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Seamless pure white native status bar & navigation bar with dark icons
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }
        window.statusBarColor = Color.WHITE
        window.navigationBarColor = Color.WHITE

        AlarmReceiver.ensureChannel(this)
        PinnedStatusService.ensureChannel(this)
        LiveTimerService.ensureChannel(this)
        intent?.getStringExtra(LiveTimerService.EXTRA_OPEN_TAB)?.let { tab ->
            LiveTimerService.setPendingOpenTab(this, tab)
        }
        LiveTimerService.onExternalStateChange = {
            emitTimerSync()
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            PinnedStatusService.startOrRefresh(this, refreshFromDb = true)
            LiveTimerService.restoreIfRunning(this)
        }

        otaManager = OtaUpdateManager(this)
        assetLoader = buildAssetLoader()

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.WHITE)
        }

        // Native-feeling WebView: smooth GPU scrolling, NO text selection popup, NO scrollbars
        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#F7F9FC"))
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            isNestedScrollingEnabled = true
            isFocusable = true
            isFocusableInTouchMode = true
            setOnLongClickListener { true }
            isHapticFeedbackEnabled = true

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = false
                allowContentAccess = true
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                textZoom = 100
            }

            addJavascriptInterface(ApexBridge(this@MainActivity, otaManager), "ApexNative")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    pendingApkStatusJson?.let { status ->
                        emitOtaStatus(status)
                        pendingApkStatusJson = null
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    callback: ValueCallback<Array<Uri>>?,
                    params: FileChooserParams?
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback
                    val types = params?.acceptTypes?.filter { it.isNotBlank() }?.toTypedArray() ?: arrayOf("image/*")
                    fileChooserLauncher.launch(types.ifEmpty { arrayOf("*/*") })
                    return true
                }
            }
        }

        // Build crisp Native Launch Splash with user's custom Lottie animation
        splashOverlay = buildLottieSplash()

        rootContainer.addView(webView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        rootContainer.addView(splashOverlay, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(rootContainer)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.__apexHandleBack ? window.__apexHandleBack() : false") { res ->
                    if (res != "true") {
                        finish()
                    }
                }
            }
        })

        // Start native launch flow: check & auto-apply silent updates during Lottie splash!
        startLaunchSequence()
    }

    private fun buildLottieSplash(): LinearLayout {
        val density = resources.displayMetrics.density
        lottieView = LottieAnimationView(this).apply {
            setAnimation(R.raw.apex27_loading)
            repeatCount = LottieDrawable.INFINITE
            playAnimation()
        }

        val title = TextView(this).apply {
            text = "APEX 27"
            textSize = 24f
            typeface = Typeface.create("sans-serif-black", Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
            gravity = Gravity.CENTER
        }

        splashStatus = TextView(this).apply {
            text = "Preparing your workspace…"
            textSize = 13f
            setTextColor(Color.parseColor("#64748B"))
            gravity = Gravity.CENTER
            setPadding(0, (8 * density).toInt(), 0, (16 * density).toInt())
        }

        splashProgress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            isIndeterminate = false
            max = 100
            progress = 0
            visibility = View.INVISIBLE
        }

        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.WHITE)
            setPadding((36 * density).toInt(), 0, (36 * density).toInt(), 0)
            isClickable = true
            isFocusable = true
            addView(lottieView, LinearLayout.LayoutParams((200 * density).toInt(), (200 * density).toInt()))
            addView(title, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            addView(splashStatus, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            addView(splashProgress, LinearLayout.LayoutParams((180 * density).toInt(), (6 * density).toInt()))
        }
    }

    private fun startLaunchSequence() {
        val startedAt = System.currentTimeMillis()
        ioExecutor.execute {
            val (manifest, statusJson) = otaManager.checkForUpdate(timeoutMs = 3500)

            if (otaManager.needsBundleUpdate(manifest)) {
                // AliExpress-style seamless AUTO-UPDATE right inside the Lottie splash!
                runOnUiThread {
                    splashStatus.text = "Updating APEX 27 to v${manifest!!.otaVersion}…"
                    splashProgress.visibility = View.VISIBLE
                }
                otaManager.downloadAndApplyUpdate { pct ->
                    runOnUiThread { splashProgress.progress = pct }
                }
            } else if (otaManager.needsApkUpdate(manifest)) {
                // Save APK upgrade alert so the in-app popup shows right after opening!
                pendingApkStatusJson = statusJson
            }

            // Keep Lottie prism visible briefly so transition feels smooth & intentional
            val elapsed = System.currentTimeMillis() - startedAt
            val remain = (900L - elapsed).coerceAtLeast(0L)
            if (remain > 0) Thread.sleep(remain)

            runOnUiThread {
                webView.loadUrl(APP_URL)
                dismissSplash()
            }
        }
    }

    private fun dismissSplash() {
        if (splashDismissed) return
        splashDismissed = true
        splashOverlay.postDelayed({
            splashOverlay.animate()
                .alpha(0f)
                .setDuration(260)
                .withEndAction {
                    lottieView.cancelAnimation()
                    splashOverlay.visibility = View.GONE
                }
                .start()
        }, 250)
    }

    private fun buildAssetLoader(): WebViewAssetLoader {
        val fallback = WebViewAssetLoader.AssetsPathHandler(this)
        val hybrid = WebViewAssetLoader.PathHandler { path ->
            val clean = path.trimStart('/').ifEmpty { "index.html" }
            val activeDir: File? = otaManager.getActiveRootDir()
            if (activeDir != null) {
                val target = File(activeDir, clean)
                if (target.exists() && target.isFile && target.canonicalPath.startsWith(activeDir.canonicalPath)) {
                    return@PathHandler WebResourceResponse(guessMime(clean), "UTF-8", FileInputStream(target))
                }
            }
            fallback.handle("www/$clean")
        }
        return WebViewAssetLoader.Builder().addPathHandler("/", hybrid).build()
    }

    private fun guessMime(path: String): String = when {
        path.endsWith(".html") -> "text/html"
        path.endsWith(".js") || path.endsWith(".mjs") -> "application/javascript"
        path.endsWith(".css") -> "text/css"
        path.endsWith(".json") -> "application/json"
        path.endsWith(".svg") -> "image/svg+xml"
        path.endsWith(".png") -> "image/png"
        path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
        path.endsWith(".woff2") -> "font/woff2"
        path.endsWith(".woff") -> "font/woff"
        path.endsWith(".ttf") -> "font/ttf"
        else -> URLConnection.guessContentTypeFromName(path) ?: "application/octet-stream"
    }

    fun performManualUpdateCheck() {
        ioExecutor.execute {
            val (_, statusJson) = otaManager.checkForUpdate(timeoutMs = 7000)
            emitOtaStatus(statusJson)
        }
    }

    fun performOtaApply() {
        ioExecutor.execute {
            val (ok, statusJson) = otaManager.downloadAndApplyUpdate { pct ->
                emitOtaStatus(otaManager.buildStatusJson(updateAvailable = true, downloading = true, downloadProgress = pct, message = "Downloading update…"))
            }
            emitOtaStatus(statusJson)
            if (ok) {
                runOnUiThread {
                    webView.clearCache(true)
                    webView.loadUrl(APP_URL)
                }
            }
        }
    }

    fun performApkDownloadAndInstall() {
        ioExecutor.execute {
            emitOtaStatus(otaManager.buildStatusJson(apkUpgradeRequired = true, downloading = true, downloadProgress = 2, message = "Downloading new APK…"))
            val apkFile = otaManager.downloadApkFile { pct ->
                emitOtaStatus(otaManager.buildStatusJson(apkUpgradeRequired = true, downloading = true, downloadProgress = pct, message = "Downloading APK ($pct%)…"))
            }
            if (apkFile == null || !apkFile.exists()) {
                emitOtaStatus(otaManager.buildStatusJson(apkUpgradeRequired = true, downloading = false, message = "Download failed. Please try again."))
                return@execute
            }
            emitOtaStatus(otaManager.buildStatusJson(apkUpgradeRequired = true, downloading = false, downloadProgress = 100, message = "Opening installer…"))
            runOnUiThread { launchApkInstaller(apkFile) }
        }
    }

    private fun launchApkInstaller(apkFile: File) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
                emitToast("Allow 'Install unknown apps' to update.")
                startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                return
            }
            val apkUri = FileProvider.getUriForFile(this, "$packageName.fileprovider", apkFile)
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(installIntent)
        } catch (_: Exception) {
            emitToast("Could not open APK installer.")
        }
    }

    fun startJsonExport(json: String, filename: String) {
        pendingExportJson = json
        runOnUiThread { exportJsonLauncher.launch(filename) }
    }

    fun startJsonImport() {
        runOnUiThread { importJsonLauncher.launch(arrayOf("application/json", "text/plain", "*/*")) }
    }

    private fun emitOtaStatus(statusJson: String) {
        runOnUiThread {
            webView.evaluateJavascript("window.__apexOtaCallback && window.__apexOtaCallback($statusJson);", null)
        }
    }

    private fun emitToast(message: String) {
        val quoted = JSONObject.quote(message)
        runOnUiThread {
            webView.evaluateJavascript("window.__apexToastCallback && window.__apexToastCallback($quoted);", null)
        }
    }

    private fun emitTimerSync() {
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript("window.__apexTimerSync && window.__apexTimerSync();", null)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        intent.getStringExtra(LiveTimerService.EXTRA_OPEN_TAB)?.let { tab ->
            LiveTimerService.setPendingOpenTab(this, tab)
            emitTimerSync()
        }
    }

    override fun onResume() {
        super.onResume()
        emitTimerSync()
    }

    override fun onDestroy() {
        LiveTimerService.onExternalStateChange = null
        ioExecutor.shutdownNow()
        super.onDestroy()
    }

    companion object {
        private const val APP_URL = "https://appassets.androidplatform.net/index.html"
    }
}
