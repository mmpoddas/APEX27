import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const DIST_DIR = path.resolve('web/dist');
const ANDROID_ASSETS_DIR = path.resolve('android/app/src/main/assets/www');
const OTA_DIR = path.resolve('ota');
const BUNDLE_ZIP = path.join(OTA_DIR, 'bundle.zip');
const MANIFEST_PATH = path.join(OTA_DIR, 'manifest.json');

const args = process.argv.slice(2);
const versionArg = args.find((a) => a.startsWith('--version='))?.split('=')[1];
const notesArg = args.find((a) => a.startsWith('--notes='))?.split('=')[1]
  ?? 'APEX 27 live update — all modules A–G optimized.';
const minApkArg = Number(args.find((a) => a.startsWith('--min-apk='))?.split('=')[1] ?? 1);

if (!fs.existsSync(DIST_DIR)) {
  throw new Error('web/dist does not exist. Run "npm run build" in web/ first.');
}

// 1. Copy web/dist to Android bundled assets/www
fs.rmSync(ANDROID_ASSETS_DIR, { recursive: true, force: true });
fs.mkdirSync(ANDROID_ASSETS_DIR, { recursive: true });
fs.cpSync(DIST_DIR, ANDROID_ASSETS_DIR, { recursive: true });

// 2. Read previous manifest to bump versionCode cleanly
fs.mkdirSync(OTA_DIR, { recursive: true });
let prevCode = 0;
let prevVersion = '1.0.0';
if (fs.existsSync(MANIFEST_PATH)) {
  try {
    const prev = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    prevCode = Number(prev.otaVersionCode || 0);
    prevVersion = String(prev.otaVersion || '1.0.0');
  } catch {
    // ignore
  }
}

const nextCode = prevCode + 1;
const pkg = JSON.parse(fs.readFileSync(path.resolve('web/package.json'), 'utf8'));
const nextVersion = versionArg || pkg.version || prevVersion;

// 3. Create deterministic zip of web/dist contents (using python3 zipfile so it works everywhere without zip binary)
if (fs.existsSync(BUNDLE_ZIP)) fs.unlinkSync(BUNDLE_ZIP);
const pyCmd = `python3 -c "
import os, zipfile
dist = r'${DIST_DIR}'
out = r'${BUNDLE_ZIP}'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in sorted(os.walk(dist)):
        dirs.sort()
        for f in sorted(files):
            full = os.path.join(root, f)
            rel = os.path.relpath(full, dist).replace(os.sep, '/')
            info = zipfile.ZipInfo(rel, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            with open(full, 'rb') as fp:
                zf.writestr(info, fp.read())
"`;
execSync(pyCmd, { stdio: 'inherit' });

const zipBytes = fs.readFileSync(BUNDLE_ZIP);
const sha256 = crypto.createHash('sha256').update(zipBytes).digest('hex');

const manifest = {
  otaVersion: nextVersion,
  otaVersionCode: nextCode,
  minApkVersionCode: minApkArg,
  bundleUrl: 'https://raw.githubusercontent.com/mmpoddas/APEX27/main/ota/bundle.zip',
  sha256,
  sizeBytes: zipBytes.length,
  publishedAt: new Date().toISOString(),
  releaseNotes: notesArg,
  apkDownloadUrl: 'https://github.com/mmpoddas/APEX27/releases/latest',
};

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
// Also embed bundled manifest inside assets/www so APK knows its built-in OTA version
fs.writeFileSync(path.join(ANDROID_ASSETS_DIR, 'ota-meta.json'), JSON.stringify({
  otaVersion: nextVersion,
  otaVersionCode: nextCode,
}, null, 2) + '\n');

console.log(`OTA packaged: v${nextVersion} (code ${nextCode}), ${(zipBytes.length / 1024).toFixed(1)} KB, sha256=${sha256.slice(0, 12)}...`);
