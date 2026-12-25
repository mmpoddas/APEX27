# APEX 27 — Sri Lankan G.C.E. A/L Study OS & AI Coach

Offline-first **Kotlin Android App (`lk.apex.edu`)** with **AliExpress-style GitHub OTA live updates** designed for transforming a **2026 FFF** result into an **August 2027 A3** (Combined Maths, Physics, Chemistry).

## Architecture: Live OTA Without Reinstalling APK

- **`android/`** — Native Kotlin Android shell (`lk.apex.edu`) featuring:
  - `OtaUpdateManager.kt` — Checks `https://raw.githubusercontent.com/mmpoddas/APEX27/main/ota/manifest.json`, verifies SHA-256 checksum, safely extracts with zip-slip protection, atomically swaps bundles, and preserves 100% of user data (`IndexedDB` / `localStorage`) under the stable origin `https://appassets.androidplatform.net`.
  - `minApkVersionCode` gate — If a future update adds new native Kotlin capabilities, permissions, or plugins, the app alerts the user that a **new APK build** is required.
  - `ApexBridge.kt` — Native 11:55 PM daily log reminders, Deep Work & Power Nap alarms (`AlarmManager`), Keep Screen On, haptics/tone alerts, SAF JSON backup export/import, and local backup mirroring (`filesDir/apex27_backup_mirror.json`).
- **`web/`** — Offline-first React + TypeScript + Tailwind + bundled KaTeX SPA containing all 7 modules (A–G).
- **`ota/`** — Live update payload (`manifest.json` + `bundle.zip`) auto-updated by `.github/workflows/ota-deploy.yml`.

## Modules Included (A–G)
- **A — Command Dashboard:** Collapsible 2026 Reality & Promise Card, editable Sinhala vow, dual live countdowns (June 30, 2027 & August 1, 2027), Mission 21 streak + Beast Mode Recovery Guard, 3-Subject Weekly Balance meter, Effort Trophies.
- **B — Complete Syllabus Engine:** Pre-loaded 53 official units (11 Physics, 14 Chemistry, 13 Pure Maths, 15 Applied Maths) with 3-Level Mastery, Learn → Practice → Recall gate (auto-schedules +3/+7/+14 recall chits), 10-Q True Mastery Validator, ROI Priority Calculator, Dual-Track tags, and bilingual subtopic checklists.
- **C — 3-Tier Energy Time-Blocker & 27-Week Roadmap:** Deep Work (2h+2h lock screen), Medium Focus (anti-2x-binge warning), Light/Drill, Block-Stop alarm, Power Nap (45/60m), and Weeks 1–27 assignment map (July reserved for pure Full Papers).
- **D — “The Chit” & Spaced Recall Engine:** Floating quick-capture `+ Chit`, Day +3/+7/+14 recall queue, Nightly Tomorrow’s Prep Builder (>6 heavy warning), Desk Ready toggle, Time-Leak Audit.
- **E — Past Papers Vault & Simulators:** 2015–2024 matrix + locked 2025/2026 papers, Build-Up/Full class paper trend chart, Chemistry 80+ / Combined Maths / Physics interactive Marks Simulators, and Mistake / Wow Vault with local IndexedDB photo attachments & 2× streak Re-Attempt Mode.
- **F — Monthly Study Hours Graph & Distraction Killer Contract:** Interactive Days 1–31 bar chart with target line, 11:55 PM reminder toggle, Distraction/Counter-Rule contract table, and Monthly Audit check-in.
- **G — APEX AI Coach:** Gemini API BYOK (stored **only locally** on device — never committed to GitHub!) with live JSON context snapshot + Smart Offline Fallback Coach, 360° Rapid 15-MCQ Drill Generator (save straight to Wow Vault), Nightly Review Analyzer, and LaTeX concept explainer.

## Security Note
Never commit Gemini API keys or signing keystores to this repository. Enter your Gemini API key inside **Settings → APEX AI (Local Only / BYOK)** on your device.
