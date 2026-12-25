package lk.apex.edu

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.net.URLConnection
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var otaManager: OtaUpdateManager
    private lateinit var assetLoader: WebViewAssetLoader
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var pendingExportJson: String? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* optional */ }

    private val exportJsonLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        val json = pendingExportJson
        pendingExportJson = null
        if (uri != null && json != null) {
            try {
                contentResolver.openOutputStream(uri)?.use { os ->
                    os.write(json.toByteArray(Charsets.UTF_8))
                }
                emitToast("Backup saved successfully!")
            } catch (e: Exception) {
                emitToast("Export failed: ${e.message}")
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
            } catch (e: Exception) {
                emitToast("Import failed: ${e.message}")
            }
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        val cb = filePathCallback
        filePathCallback = null
        if (uri != null) {
            cb?.onReceiveValue(arrayOf(uri))
        } else {
            cb?.onReceiveValue(null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#070A12")
        window.navigationBarColor = Color.parseColor("#070A12")

        AlarmReceiver.ensureChannel(this)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        otaManager = OtaUpdateManager(this)
        assetLoader = buildAssetLoader()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B0F19"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.setSupportZoom(false)
            settings.builtInZoomControls = false

            addJavascriptInterface(ApexBridge(this@MainActivity, otaManager), "ApexNative")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    // Silent background check for AliExpress-style GitHub OTA updates after UI loads!
                    performOtaCheck(OtaUpdateManager.DEFAULT_MANIFEST_URL)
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
                    val types = params?.acceptTypes?.filter { it.isNotBlank() }?.toTypedArray()
                        ?: arrayOf("image/*")
                    fileChooserLauncher.launch(types.ifEmpty { arrayOf("*/*") })
                    return true
                }
            }
        }

        setContentView(webView)
        webView.loadUrl(APP_URL)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    private fun buildAssetLoader(): WebViewAssetLoader {
        // Serves active OTA bundle if present; otherwise falls back cleanly to APK's built-in assets/www/
        // Keeps identical origin (https://appassets.androidplatform.net) so IndexedDB & LocalStorage survive every OTA update!
        val fallbackHandler = WebViewAssetLoader.AssetsPathHandler(this)
        val hybridHandler = WebViewAssetLoader.PathHandler { path ->
            val cleanPath = path.trimStart('/').ifEmpty { "index.html" }
            val activeDir: File? = otaManager.getActiveRootDir()
            if (activeDir != null) {
                val target = File(activeDir, cleanPath)
                if (target.exists() && target.isFile && target.canonicalPath.startsWith(activeDir.canonicalPath)) {
                    val mime = guessMime(cleanPath)
                    return@PathHandler WebResourceResponse(mime, "UTF-8", FileInputStream(target))
                }
            }
            fallbackHandler.handle("www/$cleanPath")
        }

        return WebViewAssetLoader.Builder()
            .addPathHandler("/", hybridHandler)
            .build()
    }

    private fun guessMime(path: String): String {
        return when {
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
    }

    fun performOtaCheck(manifestUrl: String) {
        ioExecutor.execute {
            val statusJson = otaManager.checkForUpdate(manifestUrl)
            runOnUiThread {
                webView.evaluateJavascript("window.__apexOtaCallback && window.__apexOtaCallback($statusJson);", null)
            }
        }
    }

    fun performOtaApply() {
        ioExecutor.execute {
            val (ok, statusJson) = otaManager.downloadAndApplyUpdate()
            runOnUiThread {
                webView.evaluateJavascript("window.__apexOtaCallback && window.__apexOtaCallback($statusJson);", null)
                if (ok) {
                    webView.clearCache(true)
                    webView.loadUrl(APP_URL)
                }
            }
        }
    }

    fun startJsonExport(json: String, filename: String) {
        pendingExportJson = json
        runOnUiThread {
            exportJsonLauncher.launch(filename)
        }
    }

    fun startJsonImport() {
        runOnUiThread {
            importJsonLauncher.launch(arrayOf("application/json", "text/plain", "*/*"))
        }
    }

    private fun emitToast(message: String) {
        val quoted = JSONObject.quote(message)
        runOnUiThread {
            webView.evaluateJavascript("window.__apexToastCallback && window.__apexToastCallback($quoted);", null)
        }
    }

    override fun onDestroy() {
        ioExecutor.shutdownNow()
        super.onDestroy()
    }

    companion object {
        private const val APP_URL = "https://appassets.androidplatform.net/index.html"
    }
}
