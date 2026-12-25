package lk.apex.edu

import android.content.Context
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.zip.ZipInputStream

data class OtaManifest(
    val otaVersion: String,
    val otaVersionCode: Int,
    val minApkVersionCode: Int,
    val latestApkVersionCode: Int,
    val latestApkVersionName: String,
    val bundleUrl: String,
    val sha256: String,
    val releaseNotes: String,
    val apkDirectUrl: String
)

class OtaUpdateManager(private val context: Context) {

    private val prefs = context.getSharedPreferences("apex27_ota_prefs", Context.MODE_PRIVATE)
    private val otaRoot = File(context.filesDir, "ota")
    val currentBundleDir = File(otaRoot, "current")
    private val stagingDir = File(otaRoot, "staging")
    private val backupDir = File(otaRoot, "backup")

    @Volatile
    var lastCheckedManifest: OtaManifest? = null
        private set

    fun getBundledMeta(): Pair<String, Int> {
        return try {
            val raw = context.assets.open("www/ota-meta.json").bufferedReader().use { it.readText() }
            val obj = JSONObject(raw)
            obj.optString("otaVersion", BuildConfig.VERSION_NAME) to obj.optInt("otaVersionCode", 1)
        } catch (_: Exception) {
            BuildConfig.VERSION_NAME to 1
        }
    }

    fun getInstalledOtaVersion(): Pair<String, Int> {
        val (bundledVer, bundledCode) = getBundledMeta()
        val savedCode = prefs.getInt(KEY_OTA_CODE, 0)
        val savedVer = prefs.getString(KEY_OTA_VER, null)
        if (bundledCode > savedCode || !File(currentBundleDir, "index.html").exists()) {
            return bundledVer to bundledCode
        }
        return (savedVer ?: bundledVer) to savedCode
    }

    fun getActiveRootDir(): File? {
        val (_, bundledCode) = getBundledMeta()
        val savedCode = prefs.getInt(KEY_OTA_CODE, 0)
        return if (savedCode >= bundledCode && File(currentBundleDir, "index.html").exists()) {
            currentBundleDir
        } else {
            null
        }
    }

    fun buildStatusJson(
        updateAvailable: Boolean = false,
        apkUpgradeRequired: Boolean = false,
        checking: Boolean = false,
        downloading: Boolean = false,
        downloadProgress: Int = 0,
        message: String? = null
    ): String {
        val (ver, code) = getInstalledOtaVersion()
        return JSONObject().apply {
            put("isAndroid", true)
            put("apkVersionName", BuildConfig.VERSION_NAME)
            put("apkVersionCode", BuildConfig.VERSION_CODE)
            put("otaVersion", ver)
            put("otaVersionCode", code)
            put("updateAvailable", updateAvailable)
            put("apkUpgradeRequired", apkUpgradeRequired)
            put("checking", checking)
            put("downloading", downloading)
            put("downloadProgress", downloadProgress)
            lastCheckedManifest?.let {
                put("latestOtaVersion", if (apkUpgradeRequired) it.latestApkVersionName else it.otaVersion)
                put("releaseNotes", it.releaseNotes)
                put("hasDirectApk", it.apkDirectUrl.startsWith("https://"))
            }
            if (message != null) put("message", message)
        }.toString()
    }

    fun checkForUpdate(timeoutMs: Int = 4500): Pair<OtaManifest?, String> {
        return try {
            val conn = (URL("$DEFAULT_MANIFEST_URL?t=${System.currentTimeMillis()}").openConnection() as HttpURLConnection).apply {
                connectTimeout = timeoutMs
                readTimeout = timeoutMs
                useCaches = false
                setRequestProperty("Accept", "application/json")
            }
            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                return null to buildStatusJson(message = "You're offline. Using saved version.")
            }
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            conn.disconnect()

            val json = JSONObject(body)
            val manifest = OtaManifest(
                otaVersion = json.getString("otaVersion"),
                otaVersionCode = json.getInt("otaVersionCode"),
                minApkVersionCode = json.optInt("minApkVersionCode", 1),
                latestApkVersionCode = json.optInt("latestApkVersionCode", json.optInt("minApkVersionCode", 1)),
                latestApkVersionName = json.optString("latestApkVersionName", json.getString("otaVersion")),
                bundleUrl = json.getString("bundleUrl"),
                sha256 = json.getString("sha256").lowercase(),
                releaseNotes = json.optString("releaseNotes", "Improvements and bug fixes."),
                apkDirectUrl = json.optString("apkDirectUrl", "")
            )
            lastCheckedManifest = manifest

            if (manifest.minApkVersionCode > BuildConfig.VERSION_CODE ||
                manifest.latestApkVersionCode > BuildConfig.VERSION_CODE
            ) {
                return manifest to buildStatusJson(
                    apkUpgradeRequired = true,
                    message = "New app version v${manifest.latestApkVersionName} is available."
                )
            }

            val (_, installedCode) = getInstalledOtaVersion()
            if (manifest.otaVersionCode > installedCode) {
                manifest to buildStatusJson(
                    updateAvailable = true,
                    message = "Update v${manifest.otaVersion} is ready."
                )
            } else {
                manifest to buildStatusJson(message = "You're on the latest version (v${manifest.otaVersion}).")
            }
        } catch (_: Exception) {
            null to buildStatusJson(message = "No internet connection.")
        }
    }

    fun needsBundleUpdate(manifest: OtaManifest?): Boolean {
        if (manifest == null) return false
        if (manifest.minApkVersionCode > BuildConfig.VERSION_CODE) return false
        if (manifest.latestApkVersionCode > BuildConfig.VERSION_CODE) return false
        val (_, installedCode) = getInstalledOtaVersion()
        return manifest.otaVersionCode > installedCode
    }

    fun needsApkUpdate(manifest: OtaManifest?): Boolean {
        if (manifest == null) return false
        return manifest.minApkVersionCode > BuildConfig.VERSION_CODE ||
            manifest.latestApkVersionCode > BuildConfig.VERSION_CODE
    }

    fun downloadAndApplyUpdate(onProgress: (Int) -> Unit = {}): Pair<Boolean, String> {
        val manifest = lastCheckedManifest
            ?: return false to buildStatusJson(message = "Check for updates first.")

        if (needsApkUpdate(manifest)) {
            return false to buildStatusJson(apkUpgradeRequired = true, message = "Please install the new app version.")
        }
        if (!manifest.bundleUrl.startsWith("https://")) {
            return false to buildStatusJson(message = "Invalid update address.")
        }

        val tempZip = File(context.cacheDir, "apex_ota_bundle.zip")
        return try {
            val conn = (URL("${manifest.bundleUrl}?t=${System.currentTimeMillis()}").openConnection() as HttpURLConnection).apply {
                connectTimeout = 15000
                readTimeout = 30000
                useCaches = false
            }
            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                return false to buildStatusJson(updateAvailable = true, message = "Download failed. Try again.")
            }
            val totalLen = conn.contentLength.coerceAtLeast(1)
            conn.inputStream.use { input ->
                FileOutputStream(tempZip).use { output ->
                    val buf = ByteArray(8192)
                    var readTotal = 0L
                    var read = input.read(buf)
                    while (read != -1) {
                        output.write(buf, 0, read)
                        readTotal += read
                        onProgress(((readTotal * 90) / totalLen).toInt().coerceIn(5, 90))
                        read = input.read(buf)
                    }
                }
            }
            conn.disconnect()

            val actualHash = sha256Hex(tempZip)
            if (manifest.sha256.isNotEmpty() && actualHash != manifest.sha256) {
                tempZip.delete()
                return false to buildStatusJson(updateAvailable = true, message = "Update verification failed.")
            }

            if (stagingDir.exists()) stagingDir.deleteRecursively()
            stagingDir.mkdirs()
            val canonicalRoot = stagingDir.canonicalPath + File.separator

            ZipInputStream(BufferedInputStream(FileInputStream(tempZip))).use { zis ->
                var entry = zis.nextEntry
                while (entry != null) {
                    val outFile = File(stagingDir, entry.name)
                    if (!outFile.canonicalPath.startsWith(canonicalRoot)) {
                        throw SecurityException("Unsafe zip entry blocked")
                    }
                    if (entry.isDirectory) {
                        outFile.mkdirs()
                    } else {
                        outFile.parentFile?.mkdirs()
                        FileOutputStream(outFile).use { fos -> zis.copyTo(fos) }
                    }
                    zis.closeEntry()
                    entry = zis.nextEntry
                }
            }
            tempZip.delete()

            if (!File(stagingDir, "index.html").exists()) {
                stagingDir.deleteRecursively()
                return false to buildStatusJson(updateAvailable = true, message = "Invalid update package.")
            }

            otaRoot.mkdirs()
            if (backupDir.exists()) backupDir.deleteRecursively()
            if (currentBundleDir.exists()) currentBundleDir.renameTo(backupDir)
            if (!stagingDir.renameTo(currentBundleDir)) {
                if (backupDir.exists()) backupDir.renameTo(currentBundleDir)
                return false to buildStatusJson(updateAvailable = true, message = "Could not apply update.")
            }
            if (backupDir.exists()) backupDir.deleteRecursively()

            prefs.edit()
                .putString(KEY_OTA_VER, manifest.otaVersion)
                .putInt(KEY_OTA_CODE, manifest.otaVersionCode)
                .apply()

            onProgress(100)
            true to buildStatusJson(message = "Updated to v${manifest.otaVersion}!")
        } catch (_: Exception) {
            tempZip.delete()
            if (stagingDir.exists()) stagingDir.deleteRecursively()
            false to buildStatusJson(updateAvailable = true, message = "Update failed. Check your connection.")
        }
    }

    fun downloadApkFile(onProgress: (Int) -> Unit): File? {
        val urlStr = lastCheckedManifest?.apkDirectUrl.orEmpty()
        if (!urlStr.startsWith("https://")) return null

        val dir = File(context.cacheDir, "apk_updates").apply { mkdirs() }
        val outApk = File(dir, "APEX27-update.apk")
        if (outApk.exists()) outApk.delete()

        return try {
            var currentUrl = urlStr
            var conn: HttpURLConnection? = null
            repeat(5) {
                conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 15000
                    readTimeout = 45000
                }
                val code = conn!!.responseCode
                if (code in 301..308) {
                    currentUrl = conn!!.getHeaderField("Location") ?: return null
                    conn!!.disconnect()
                } else {
                    if (code !in 200..299) {
                        conn!!.disconnect()
                        return null
                    }
                    val total = conn!!.contentLength.coerceAtLeast(1)
                    conn!!.inputStream.use { input ->
                        FileOutputStream(outApk).use { output ->
                            val buf = ByteArray(16384)
                            var downloaded = 0L
                            var n = input.read(buf)
                            while (n != -1) {
                                output.write(buf, 0, n)
                                downloaded += n
                                onProgress(((downloaded * 100) / total).toInt().coerceIn(1, 99))
                                n = input.read(buf)
                            }
                        }
                    }
                    conn!!.disconnect()
                    onProgress(100)
                    return outApk
                }
            }
            null
        } catch (_: Exception) {
            if (outApk.exists()) outApk.delete()
            null
        }
    }

    private fun sha256Hex(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        FileInputStream(file).use { fis ->
            val buf = ByteArray(8192)
            var read = fis.read(buf)
            while (read != -1) {
                digest.update(buf, 0, read)
                read = fis.read(buf)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    companion object {
        // Internal update endpoint (never exposed inside app UI)
        const val DEFAULT_MANIFEST_URL = "https://raw.githubusercontent.com/mmpoddas/APEX27/main/ota/manifest.json"
        private const val KEY_OTA_VER = "installed_ota_version"
        private const val KEY_OTA_CODE = "installed_ota_code"
    }
}
