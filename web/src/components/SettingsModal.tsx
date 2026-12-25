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
  ChevronRight,
  ChevronLeft,
  Globe,
  Database,
  ShieldCheck,
  AlertTriangle,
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

type Section = 'menu' | 'updates' | 'goals' | 'ai' | 'data';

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
  const [section, setSection] = useState<Section>('menu');
  const [confirmReset, setConfirmReset] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const lang = settings.language;

  if (!open) return null;

  const closeAll = () => {
    setSection('menu');
    setConfirmReset(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="modal-pop w-full sm:max-w-md max-h-[90vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {section !== 'menu' && (
              <button
                onClick={() => setSection('menu')}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <h2 className="text-lg font-extrabold text-slate-900">
              {section === 'menu'
                ? tr('settings', lang)
                : section === 'updates'
                  ? tr('otaUpdates', lang)
                  : section === 'goals'
                    ? lang === 'en' ? 'Study Goals & Reminders' : 'ඉලක්ක හා මතක් කිරීම්'
                    : section === 'ai'
                      ? 'APEX AI (Gemini Key)'
                      : lang === 'en' ? 'Backup & Data' : 'දත්ත Backup හා Reset'}
            </h2>
          </div>
          <button onClick={closeAll} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Clean Menu List matching Screenshot 5 */}
          {section === 'menu' && (
            <div className="divide-y divide-slate-100">
              <MenuRow
                icon={RefreshCw}
                iconColor="text-blue-600 bg-blue-50"
                title={tr('otaUpdates', lang)}
                subtitle={
                  otaStatus.updateAvailable
                    ? `Update v${otaStatus.latestOtaVersion} ready!`
                    : `Current: v${otaStatus.otaVersion}`
                }
                badge={otaStatus.updateAvailable ? 'NEW' : undefined}
                onClick={() => setSection('updates')}
              />
              <MenuRow
                icon={Globe}
                iconColor="text-indigo-600 bg-indigo-50"
                title={lang === 'en' ? 'Language (English / සිංහල)' : 'භාෂාව (සිංහල / English)'}
                subtitle={lang === 'en' ? 'Tap to switch to සිංහල' : 'English වෙත මාරු වීමට'}
                onClick={() => onUpdateSettings({ language: lang === 'en' ? 'si' : 'en' })}
              />
              <MenuRow
                icon={Bell}
                iconColor="text-amber-600 bg-amber-50"
                title={lang === 'en' ? 'Study Goals & 11:55 PM Audit' : 'දෛනික ඉලක්කය හා මතක් කිරීම'}
                subtitle={`Target ${settings.dailyTargetHours}h • Reminder ${settings.reminderEnabled ? settings.reminderTime : 'Off'}`}
                onClick={() => setSection('goals')}
              />
              <MenuRow
                icon={KeyRound}
                iconColor="text-emerald-600 bg-emerald-50"
                title="APEX AI (Gemini API Key)"
                subtitle={settings.geminiApiKey ? 'Custom key saved on device' : 'Offline Coach active (tap to add key)'}
                onClick={() => setSection('ai')}
              />
              <MenuRow
                icon={Database}
                iconColor="text-slate-700 bg-slate-100"
                title={lang === 'en' ? 'Backup, Restore & Reset (0%)' : 'Backup, Restore සහ Reset'}
                subtitle={lang === 'en' ? 'Export/Import JSON or Fresh Start' : 'දත්ත සුරකින්න හෝ මුල සිට පටන් ගන්න'}
                onClick={() => setSection('data')}
              />
            </div>
          )}

          {section === 'updates' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Installed Version</span>
                  <span className="font-bold text-slate-900">
                    v{otaStatus.otaVersion} {otaStatus.isAndroid ? `(APK ${otaStatus.apkVersionName})` : '(Web)'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Updates keep 100% of your edited data safe.' : 'Update කළාම ඔබගේ දත්ත මැකෙන්නේ නැත.'}
                </div>
              </div>

              {otaStatus.apkUpgradeRequired && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>New APK build required from GitHub Releases for this major native update.</span>
                </div>
              )}

              {otaStatus.message && (
                <p className="text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-100 rounded-xl p-3">
                  {otaStatus.message}
                </p>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">GitHub OTA Manifest URL</label>
                <input
                  value={settings.otaRepoUrl}
                  onChange={(e) => onUpdateSettings({ otaRepoUrl: e.target.value })}
                  className="apex-input w-full text-xs font-mono"
                />
              </div>

              <div className="space-y-2">
                <button
                  onClick={onCheckOta}
                  disabled={!otaStatus.isAndroid || otaStatus.checking}
                  className="apex-btn-soft w-full py-3"
                >
                  <RefreshCw className={`w-4 h-4 ${otaStatus.checking ? 'animate-spin' : ''}`} />
                  {otaStatus.checking ? 'Checking GitHub...' : 'Check for Updates'}
                </button>
                {otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired && (
                  <button
                    onClick={onApplyOta}
                    disabled={otaStatus.downloading}
                    className="apex-btn-primary w-full py-3"
                  >
                    <Download className="w-4 h-4" />
                    {otaStatus.downloading ? 'Downloading...' : `Download & Update v${otaStatus.latestOtaVersion}`}
                  </button>
                )}
              </div>
            </div>
          )}

          {section === 'goals' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Daily Target Hours</span>
                <input
                  type="number" min={4} max={18} step={0.5}
                  value={settings.dailyTargetHours}
                  onChange={(e) => onUpdateSettings({ dailyTargetHours: Number(e.target.value) || 12 })}
                  className="apex-input w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Minimum Streak Threshold (h/day)</span>
                <input
                  type="number" min={1} max={12} step={0.5}
                  value={settings.recoveryThresholdHours}
                  onChange={(e) => onUpdateSettings({ recoveryThresholdHours: Number(e.target.value) || 6 })}
                  className="apex-input w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Daily Reminder Time</span>
                <input
                  type="time"
                  value={settings.reminderTime}
                  onChange={(e) => onUpdateSettings({ reminderTime: e.target.value })}
                  className="apex-input w-full"
                />
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.reminderEnabled}
                  onChange={(e) => onUpdateSettings({ reminderEnabled: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Enable daily 11:55 PM log notification
                </span>
              </label>
            </div>
          )}

          {section === 'ai' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Your Gemini API key is stored <strong>only on this phone</strong> and never uploaded to GitHub. Without a key, APEX AI still works using the built-in Smart Offline Coach.
              </p>
              <div className="flex gap-2">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.geminiApiKey}
                  onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value.trim() })}
                  placeholder="AIza... (Google AI Studio)"
                  className="apex-input flex-1 font-mono text-xs"
                />
                <button
                  onClick={() => setShowKey((v) => !v)}
                  className="apex-btn-outline text-xs px-3"
                >
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Model</span>
                <select
                  value={settings.geminiModel}
                  onChange={(e) => onUpdateSettings({ geminiModel: e.target.value })}
                  className="apex-input w-full text-xs"
                >
                  <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                  <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                </select>
              </label>
            </div>
          )}

          {section === 'data' && (
            <div className="space-y-3">
              <button onClick={onExportJson} className="apex-btn-primary w-full py-3">
                <Download className="w-4 h-4" />
                {lang === 'en' ? 'Export Full JSON Backup' : 'JSON Backup බාගන්න'}
              </button>
              <button onClick={onImportJson} className="apex-btn-soft w-full py-3">
                <Upload className="w-4 h-4" />
                {lang === 'en' ? 'Import / Restore JSON' : 'JSON Restore කරන්න'}
              </button>
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <button onClick={onLoadSample} className="apex-btn-outline w-full py-2.5 text-xs">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  {lang === 'en' ? 'Load Demo Sample Data' : 'Demo Sample දත්ත දමන්න'}
                </button>
                {!confirmReset ? (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="apex-btn w-full py-2.5 text-xs bg-red-50 hover:bg-red-100 text-red-600 border border-red-200"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {lang === 'en' ? 'Reset Everything to 0%' : 'සියල්ල 0% Reset කරන්න'}
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        onResetFresh();
                        closeAll();
                      }}
                      className="apex-btn flex-1 bg-red-600 text-white py-2.5 text-xs"
                    >
                      Confirm Reset 0%
                    </button>
                    <button
                      onClick={() => setConfirmReset(false)}
                      className="apex-btn-outline px-4 py-2.5 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MenuRow: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  title: string;
  subtitle: string;
  badge?: string;
  onClick: () => void;
}> = ({ icon: Icon, iconColor, title, subtitle, badge, onClick }) => (
  <button
    onClick={onClick}
    className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
  >
    <div className="flex items-center gap-3 min-w-0">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${iconColor}`}>
        <Icon className="w-4.5 h-4.5" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-slate-900 truncate">{title}</p>
          {badge && (
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
              {badge}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-500 truncate">{subtitle}</p>
      </div>
    </div>
    <ChevronRight className="w-4.5 h-4.5 text-slate-400 shrink-0" />
  </button>
);
