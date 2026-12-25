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
    val bundleUrl: String,
    val sha256: String,
    val releaseNotes: String,
    val apkDownloadUrl: String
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
            obj.optString("otaVersion", "1.0.0") to obj.optInt("otaVersionCode", 1)
        } catch (_: Exception) {
            "1.0.0" to 1
        }
    }

    fun getInstalledOtaVersion(): Pair<String, Int> {
        val (bundledVer, bundledCode) = getBundledMeta()
        val savedCode = prefs.getInt(KEY_OTA_CODE, 0)
        val savedVer = prefs.getString(KEY_OTA_VER, null)
        // If APK ships a newer bundled version than cached OTA, prefer bundled version automatically
        if (bundledCode > savedCode || !File(currentBundleDir, "index.html").exists()) {
            return bundledVer to bundledCode
        }
        return (savedVer ?: bundledVer) to savedCode
    }

    fun hasActiveOtaDir(): Boolean {
        val (_, bundledCode) = getBundledMeta()
        val savedCode = prefs.getInt(KEY_OTA_CODE, 0)
        return savedCode >= bundledCode && File(currentBundleDir, "index.html").exists()
    }

    fun getActiveRootDir(): File? {
        return if (hasActiveOtaDir()) currentBundleDir else null
    }

    fun buildStatusJson(
        updateAvailable: Boolean = false,
        apkUpgradeRequired: Boolean = false,
        checking: Boolean = false,
        downloading: Boolean = false,
        message: String? = null
    ): String {
        val (ver, code) = getInstalledOtaVersion()
        val obj = JSONObject()
        obj.put("isAndroid", true)
        obj.put("apkVersionName", BuildConfig.VERSION_NAME)
        obj.put("apkVersionCode", BuildConfig.VERSION_CODE)
        obj.put("otaVersion", ver)
        obj.put("otaVersionCode", code)
        obj.put("updateAvailable", updateAvailable)
        obj.put("apkUpgradeRequired", apkUpgradeRequired)
        obj.put("checking", checking)
        obj.put("downloading", downloading)
        lastCheckedManifest?.let {
            obj.put("latestOtaVersion", it.otaVersion)
            obj.put("releaseNotes", it.releaseNotes)
        }
        if (message != null) obj.put("message", message)
        return obj.toString()
    }

    fun checkForUpdate(manifestUrl: String): String {
        val safeUrl = manifestUrl.trim().ifEmpty { DEFAULT_MANIFEST_URL }
        if (!safeUrl.startsWith("https://")) {
            return buildStatusJson(message = "Manifest URL must use HTTPS.")
        }
        return try {
            val sep = if (safeUrl.contains("?")) "&" else "?"
            val conn = (URL("${safeUrl}${sep}t=${System.currentTimeMillis()}").openConnection() as HttpURLConnection).apply {
                connectTimeout = 8000
                readTimeout = 8000
                useCaches = false
                setRequestProperty("Accept", "application/json")
            }
            val code = conn.responseCode
            if (code !in 200..299) {
                conn.disconnect()
                return buildStatusJson(message = "GitHub manifest check failed (HTTP $code).")
            }
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            conn.disconnect()

            val json = JSONObject(body)
            val manifest = OtaManifest(
                otaVersion = json.getString("otaVersion"),
                otaVersionCode = json.getInt("otaVersionCode"),
                minApkVersionCode = json.optInt("minApkVersionCode", 1),
                bundleUrl = json.getString("bundleUrl"),
                sha256 = json.getString("sha256").lowercase(),
                releaseNotes = json.optString("releaseNotes", ""),
                apkDownloadUrl = json.optString("apkDownloadUrl", "")
            )
            lastCheckedManifest = manifest

            if (manifest.minApkVersionCode > BuildConfig.VERSION_CODE) {
                return buildStatusJson(
                    updateAvailable = false,
                    apkUpgradeRequired = true,
                    message = "Major native update! Build/install new APK for v${manifest.otaVersion}."
                )
            }

            val (_, installedCode) = getInstalledOtaVersion()
            if (manifest.otaVersionCode > installedCode) {
                buildStatusJson(
                    updateAvailable = true,
                    message = "Live update v${manifest.otaVersion} ready (${manifest.releaseNotes})."
                )
            } else {
                buildStatusJson(message = "Up to date (v${manifest.otaVersion}).")
            }
        } catch (e: Exception) {
            buildStatusJson(message = "Offline / unable to reach GitHub: ${e.javaClass.simpleName}")
        }
    }

    fun downloadAndApplyUpdate(): Pair<Boolean, String> {
        val manifest = lastCheckedManifest
            ?: return false to buildStatusJson(message = "Check for updates first.")

        if (manifest.minApkVersionCode > BuildConfig.VERSION_CODE) {
            return false to buildStatusJson(
                apkUpgradeRequired = true,
                message = "New APK build required for this version."
            )
        }
        if (!manifest.bundleUrl.startsWith("https://")) {
            return false to buildStatusJson(message = "Bundle URL must use HTTPS.")
        }

        val tempZip = File(context.cacheDir, "apex_ota_bundle.zip")
        return try {
            // 1. Download bundle.zip
            val conn = (URL("${manifest.bundleUrl}?t=${System.currentTimeMillis()}").openConnection() as HttpURLConnection).apply {
                connectTimeout = 15000
                readTimeout = 30000
                useCaches = false
            }
            if (conn.responseCode !in 200..299) {
                conn.disconnect()
                return false to buildStatusJson(updateAvailable = true, message = "Download failed (HTTP ${conn.responseCode}).")
            }
            conn.inputStream.use { input ->
                FileOutputStream(tempZip).use { output ->
                    input.copyTo(output)
                }
            }
            conn.disconnect()

            // 2. Verify SHA-256 checksum
            val actualHash = sha256Hex(tempZip)
            if (manifest.sha256.isNotEmpty() && actualHash != manifest.sha256) {
                tempZip.delete()
                return false to buildStatusJson(updateAvailable = true, message = "Integrity check failed (SHA-256 mismatch).")
            }

            // 3. Extract safely to stagingDir (zip-slip guarded)
            if (stagingDir.exists()) stagingDir.deleteRecursively()
            stagingDir.mkdirs()
            val canonicalRoot = stagingDir.canonicalPath + File.separator

            ZipInputStream(BufferedInputStream(FileInputStream(tempZip))).use { zis ->
                var entry = zis.nextEntry
                while (entry != null) {
                    val outFile = File(stagingDir, entry.name)
                    if (!outFile.canonicalPath.startsWith(canonicalRoot)) {
                        throw SecurityException("Blocked unsafe zip entry: ${entry.name}")
                    }
                    if (entry.isDirectory) {
                        outFile.mkdirs()
                    } else {
                        outFile.parentFile?.mkdirs()
                        FileOutputStream(outFile).use { fos ->
                            zis.copyTo(fos)
                        }
                    }
                    zis.closeEntry()
                    entry = zis.nextEntry
                }
            }
            tempZip.delete()

            if (!File(stagingDir, "index.html").exists()) {
                stagingDir.deleteRecursively()
                return false to buildStatusJson(updateAvailable = true, message = "Invalid OTA bundle (missing index.html).")
            }

            // 4. Atomic swap with backup rollback safety
            otaRoot.mkdirs()
            if (backupDir.exists()) backupDir.deleteRecursively()
            if (currentBundleDir.exists()) currentBundleDir.renameTo(backupDir)
            val moved = stagingDir.renameTo(currentBundleDir)
            if (!moved) {
                if (backupDir.exists()) backupDir.renameTo(currentBundleDir)
                return false to buildStatusJson(updateAvailable = true, message = "Failed to swap OTA directory.")
            }
            if (backupDir.exists()) backupDir.deleteRecursively()

            // 5. Persist installed OTA metadata
            prefs.edit()
                .putString(KEY_OTA_VER, manifest.otaVersion)
                .putInt(KEY_OTA_CODE, manifest.otaVersionCode)
                .apply()

            true to buildStatusJson(message = "Updated live to v${manifest.otaVersion}!")
        } catch (e: Exception) {
            tempZip.delete()
            if (stagingDir.exists()) stagingDir.deleteRecursively()
            false to buildStatusJson(updateAvailable = true, message = "OTA apply error: ${e.message}")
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
        const val DEFAULT_MANIFEST_URL = "https://raw.githubusercontent.com/mmpoddas/APEX27/main/ota/manifest.json"
        private const val KEY_OTA_VER = "installed_ota_version"
        private const val KEY_OTA_CODE = "installed_ota_code"
    }
}
