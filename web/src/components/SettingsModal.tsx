import React, { useState } from 'react';
import {
  X,
  Download,
  Upload,
  RotateCcw,
  Sparkles,
  RefreshCw,
  KeyRound,
  Bell,
  Keyboard,
  CheckCircle2,
  AlertTriangle,
  Database,
  Globe,
} from 'lucide-react';
import type { AppSettings, OtaStatus } from '../types';
import { tr } from '../i18n';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onResetFresh: () => void;
  onLoadSample: () => void;
  otaStatus: OtaStatus;
  onCheckOta: () => void;
  onApplyOta: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetFresh,
  onLoadSample,
  otaStatus,
  onCheckOta,
  onApplyOta,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const lang = settings.language;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col glass-card rounded-t-3xl sm:rounded-2xl border border-slate-700/70 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white">
            {tr('settings', lang)} — APEX 27
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* OTA Live Updates */}
          <section className="rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 text-emerald-400 ${otaStatus.checking || otaStatus.downloading ? 'animate-spin' : ''}`} />
                <h3 className="text-sm font-bold text-white">{tr('otaUpdates', lang)}</h3>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {otaStatus.isAndroid ? `APK v${otaStatus.apkVersionName} • OTA v${otaStatus.otaVersion}` : `Web v${otaStatus.otaVersion}`}
              </span>
            </div>

            {otaStatus.apkUpgradeRequired && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'A new native APK build is required for this update. Download the latest release APK from GitHub.'
                    : 'මෙම යාවත්කාලීනය සඳහා නව APK version එකක් build/install කිරීම අවශ්‍යයි.'}
                </span>
              </div>
            )}

            {otaStatus.message && (
              <p className="text-xs text-sky-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {otaStatus.message}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-400 font-semibold">
                GitHub OTA Manifest URL
              </label>
              <input
                type="text"
                value={settings.otaRepoUrl}
                onChange={(e) => onUpdateSettings({ otaRepoUrl: e.target.value })}
                className="obsidian-input w-full text-xs font-mono"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={onCheckOta}
                disabled={!otaStatus.isAndroid || otaStatus.checking}
                className="obsidian-btn bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-300 text-xs py-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${otaStatus.checking ? 'animate-spin' : ''}`} />
                {lang === 'en' ? 'Check GitHub Updates' : 'GitHub Updates බලන්න'}
              </button>
              {otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired && (
                <button
                  onClick={onApplyOta}
                  disabled={otaStatus.downloading}
                  className="obsidian-btn bg-emerald-500 text-slate-950 font-bold text-xs py-2"
                >
                  {lang === 'en' ? `Apply v${otaStatus.latestOtaVersion}` : `v${otaStatus.latestOtaVersion} ස්ථාපනය`}
                </button>
              )}
              {!otaStatus.isAndroid && (
                <span className="text-[11px] text-slate-500 self-center">
                  {lang === 'en'
                    ? '(Auto-OTA runs inside the lk.apex.edu Android APK)'
                    : '(Auto-OTA ක්‍රියාත්මක වන්නේ Android APK එක තුළයි)'}
                </span>
              )}
            </div>
          </section>

          {/* Language & Study Targets */}
          <section className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                {lang === 'en' ? 'Language / භාෂාව' : 'භාෂාව / Language'}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onUpdateSettings({ language: 'en' })}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    lang === 'en'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  English
                </button>
                <button
                  onClick={() => onUpdateSettings({ language: 'si' })}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    lang === 'si'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  සිංහල
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                {lang === 'en' ? 'Daily Target & Log Reminder' : 'දෛනික ඉලක්කය හා මතක් කිරීම'}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400">{lang === 'en' ? 'Target (h)' : 'ඉලක්කය (පැය)'}</span>
                  <input
                    type="number"
                    min={4}
                    max={18}
                    step={0.5}
                    value={settings.dailyTargetHours}
                    onChange={(e) => onUpdateSettings({ dailyTargetHours: Number(e.target.value) || 12 })}
                    className="obsidian-input w-full py-1.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">{lang === 'en' ? 'Reminder' : 'වේලාව'}</span>
                  <input
                    type="time"
                    value={settings.reminderTime}
                    onChange={(e) => onUpdateSettings({ reminderTime: e.target.value })}
                    className="obsidian-input w-full py-1.5"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.reminderEnabled}
                  onChange={(e) => onUpdateSettings({ reminderEnabled: e.target.checked })}
                  className="rounded accent-amber-500"
                />
                {lang === 'en' ? 'Enable 11:55 PM daily log notification' : 'රෑ 11:55ට දෛනික මතක් කිරීම සක්‍රිය කරන්න'}
              </label>
            </div>
          </section>

          {/* Gemini BYOK */}
          <section className="rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-400" />
              {lang === 'en' ? 'APEX AI — Gemini API Key (Local Only / BYOK)' : 'APEX AI — Gemini API යතුර (දුරකථනයේ පමණි)'}
            </h3>
            <p className="text-xs text-slate-400">
              {lang === 'en'
                ? 'Stored ONLY on your device in LocalStorage. Never uploaded to GitHub. Without a key, APEX AI uses the Smart Offline Coach.'
                : 'ඔබගේ දුරකථනයේ පමණක් ගබඩා වේ. GitHub වෙත කිසිවිටෙක නොයයි. Key එකක් නැතිවුවත් Offline Coach වැඩ කරයි.'}
            </p>
            <div className="flex gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={settings.geminiApiKey}
                onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value.trim() })}
                placeholder="AIza... (Google AI Studio Key)"
                className="obsidian-input flex-1 font-mono text-xs"
              />
              <button
                onClick={() => setShowKey((v) => !v)}
                className="obsidian-btn bg-slate-800 border border-slate-700 text-xs px-3 py-2"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Model:</span>
              <select
                value={settings.geminiModel}
                onChange={(e) => onUpdateSettings({ geminiModel: e.target.value })}
                className="obsidian-input py-1.5 text-xs"
              >
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                <option value="gemini-1.5-flash">gemini-1.5-flash</option>
              </select>
            </div>
          </section>

          {/* Backup, Restore & Sample/Reset */}
          <section className="rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-sky-400" />
              {lang === 'en' ? 'Backup, Restore & Data Mode' : 'දත්ත Backup, Restore සහ Reset'}
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onExportJson}
                className="obsidian-btn bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 text-xs py-2"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Export Full JSON Backup' : 'JSON Backup බාගන්න'}
              </button>
              <button
                onClick={onImportJson}
                className="obsidian-btn bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs py-2"
              >
                <Upload className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Import / Restore JSON' : 'JSON Restore කරන්න'}
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
              <button
                onClick={onLoadSample}
                className="obsidian-btn bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs py-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Load Sample Data' : 'Sample දත්ත දමන්න'}
              </button>

              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="obsidian-btn bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs py-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Reset to Fresh Start (0%)' : 'Fresh Start (0%) කරන්න'}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onResetFresh();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="obsidian-btn bg-red-600 text-white text-xs py-2"
                  >
                    {lang === 'en' ? 'Confirm Reset 0%' : 'ස්ථිරයි — Reset කරන්න'}
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="text-xs text-slate-400 hover:text-white px-2"
                  >
                    {tr('cancel', lang)}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Keyboard Shortcuts */}
          <section className="hidden sm:block rounded-xl border border-slate-700/70 bg-[#0B0F19]/60 p-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-2.5">
              <Keyboard className="w-4 h-4 text-slate-300" />
              Keyboard Shortcuts
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-400">
              <div><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">1–5</kbd> Switch Tabs</div>
              <div><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">C</kbd> Quick +Chit</div>
              <div><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">L</kbd> Toggle EN/SI</div>
              <div><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">Esc</kbd> Close Modal</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
