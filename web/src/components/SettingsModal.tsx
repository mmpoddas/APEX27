import React, { useEffect, useState } from 'react';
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
  HardDrive,
  HelpCircle,
  GraduationCap,
} from 'lucide-react';
import type { AppSettings, OtaStatus } from '../types';
import { tr } from '../i18n';
import { getNativeStorageInfo } from '../bridge';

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
  onInstallApk: () => void;
  onOpenGuide: () => void;
  onOpenPlaybook: () => void;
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
  onInstallApk,
  onOpenGuide,
  onOpenPlaybook,
}) => {
  const [section, setSection] = useState<Section>('menu');
  const [confirmReset, setConfirmReset] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const lang = settings.language;

  useEffect(() => {
    if (!open) return;
    window.__apexSettingsBack = () => {
      if (section !== 'menu') {
        setSection('menu');
        setConfirmReset(false);
        return true;
      }
      return false;
    };
    return () => {
      delete window.__apexSettingsBack;
    };
  }, [open, section]);

  if (!open) return null;

  const storageInfo = getNativeStorageInfo();
  const closeAll = () => {
    setSection('menu');
    setConfirmReset(false);
    onClose();
  };

  return (
    <div
      className="backdrop-enter fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
      onClick={closeAll}
    >
      <div
        className="sheet-enter w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle sm:hidden" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {section !== 'menu' && (
              <button
                onClick={() => setSection('menu')}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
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
                      ? 'APEX AI Key'
                      : lang === 'en' ? 'Storage & Backup' : 'ගබඩාව හා Backup'}
            </h2>
          </div>
          <button onClick={closeAll} className="p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div
            key={section}
            className={section === 'menu' ? 'view-enter-back' : 'view-enter-forward'}
          >
          {section === 'menu' && (
            <div className="divide-y divide-slate-100">
              <MenuRow
                icon={GraduationCap}
                iconColor="text-indigo-600 bg-indigo-50"
                title={lang === 'en' ? '7-Master A/L Playbook' : 'ගුරු උපදෙස් 7 (Playbook)'}
                subtitle={lang === 'en' ? 'Rules from 7 top A/L teacher sessions' : 'ගුරුවරුන් 7 දෙනාගේම A3 සැලසුම්'}
                badge="NEW"
                onClick={() => {
                  closeAll();
                  onOpenPlaybook();
                }}
              />
              <MenuRow
                icon={HelpCircle}
                iconColor="text-blue-600 bg-blue-50"
                title={lang === 'en' ? 'User Guide' : 'භාවිත උපදෙස්'}
                subtitle={lang === 'en' ? 'How to use every feature in APEX 27' : 'සෑම පහසුකමක්ම පාවිච්චි කරන විදිහ'}
                onClick={() => {
                  closeAll();
                  onOpenGuide();
                }}
              />
              <MenuRow
                icon={RefreshCw}
                iconColor="text-sky-600 bg-sky-50"
                title={tr('otaUpdates', lang)}
                subtitle={
                  otaStatus.apkUpgradeRequired
                    ? `New version v${otaStatus.latestOtaVersion} ready`
                    : otaStatus.updateAvailable
                      ? `Update v${otaStatus.latestOtaVersion} ready`
                      : `App v${otaStatus.apkVersionName} • UI v${otaStatus.otaVersion}`
                }
                badge={otaStatus.updateAvailable || otaStatus.apkUpgradeRequired ? 'NEW' : undefined}
                onClick={() => setSection('updates')}
              />
              <MenuRow
                icon={Globe}
                iconColor="text-indigo-600 bg-indigo-50"
                title={lang === 'en' ? 'Language' : 'භාෂාව'}
                subtitle={lang === 'en' ? 'English (tap for සිංහල)' : 'සිංහල (English සඳහා ඔබන්න)'}
                onClick={() => onUpdateSettings({ language: lang === 'en' ? 'si' : 'en' })}
              />
              <MenuRow
                icon={Bell}
                iconColor="text-amber-600 bg-amber-50"
                title={lang === 'en' ? 'Study Goals & Audit Alarm' : 'දෛනික ඉලක්කය හා මතක් කිරීම'}
                subtitle={`${settings.dailyTargetHours}h/day • ${settings.reminderEnabled ? settings.reminderTime : 'Off'}`}
                onClick={() => setSection('goals')}
              />
              <MenuRow
                icon={Database}
                iconColor="text-slate-700 bg-slate-100"
                title={lang === 'en' ? 'Storage & Backup' : 'ගබඩාව, Backup සහ Reset'}
                subtitle={
                  storageInfo?.nativeBacked
                    ? `Device storage • ${storageInfo.kb.toFixed(1)} KB • ${storageInfo.images} photos`
                    : 'Export / Restore / Reset (0%)'
                }
                onClick={() => setSection('data')}
              />
            </div>
          )}

          {/* SUPER CLEAN UPDATES VIEW — ZERO GitHub text or URLs! */}
          {section === 'updates' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500 font-medium">
                    {lang === 'en' ? 'App Version' : 'App වර්ෂන් (APK)'}
                  </span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    v{otaStatus.apkVersionName}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm border-t border-slate-200/70 pt-2.5">
                  <span className="text-slate-500 font-medium">
                    {lang === 'en' ? 'UI Version' : 'UI වර්ෂන් (Live)'}
                  </span>
                  <span className="font-extrabold text-[#2563EB] tabular-nums">
                    v{otaStatus.otaVersion}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  {lang === 'en' ? 'Your study data stays safe during every update.' : 'Update වෙද්දී ඔබගේ දත්ත මැකෙන්නේ නැත.'}
                </div>
              </div>

              {otaStatus.message && (
                <p className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 rounded-2xl p-3.5">
                  {otaStatus.message}
                </p>
              )}

              {otaStatus.downloading && (
                <div className="space-y-1.5 rounded-2xl bg-slate-50 border border-blue-100 p-3">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-600">
                      {lang === 'en' ? 'Updating UI…' : 'යාවත්කාලීන වෙමින්…'}
                    </span>
                    <span className="text-[#2563EB] tabular-nums">
                      {Math.max(0, Math.min(100, otaStatus.downloadProgress ?? 0))}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className="h-full ota-shimmer-bar rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${Math.max(10, otaStatus.downloadProgress ?? 0)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  onClick={onCheckOta}
                  disabled={!otaStatus.isAndroid || otaStatus.checking || otaStatus.downloading}
                  className="apex-btn-soft w-full py-3.5 text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${otaStatus.checking ? 'animate-spin' : ''}`} />
                  {otaStatus.checking
                    ? lang === 'en' ? 'Checking…' : 'පරීක්ෂා කරමින්…'
                    : lang === 'en' ? 'Check Updates' : 'Check Updates'}
                </button>

                {otaStatus.apkUpgradeRequired && (
                  <button
                    onClick={onInstallApk}
                    disabled={otaStatus.downloading}
                    className="apex-btn-primary w-full py-3.5 text-sm"
                  >
                    <Download className="w-4 h-4" />
                    {otaStatus.downloading ? 'Downloading…' : `Download & Install v${otaStatus.latestOtaVersion}`}
                  </button>
                )}

                {otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired && (
                  <button
                    onClick={onApplyOta}
                    disabled={otaStatus.downloading}
                    className="apex-btn-primary w-full py-3.5 text-sm"
                  >
                    <Download className="w-4 h-4" />
                    {otaStatus.downloading ? 'Updating…' : `Update Now (v${otaStatus.latestOtaVersion})`}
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
                <span className="text-xs font-bold text-slate-700">Minimum Streak Hours</span>
                <input
                  type="number" min={1} max={12} step={0.5}
                  value={settings.recoveryThresholdHours}
                  onChange={(e) => onUpdateSettings({ recoveryThresholdHours: Number(e.target.value) || 6 })}
                  className="apex-input w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Nightly Reminder Time</span>
                <input
                  type="time"
                  value={settings.reminderTime}
                  onChange={(e) => onUpdateSettings({ reminderTime: e.target.value })}
                  className="apex-input w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">
                  {lang === 'en' ? 'Mission Day 1 Start Date' : 'දින 218 මෙහෙයුමේ ආරම්භක දිනය'}
                </span>
                <input
                  type="date"
                  value={settings.missionStartDate || '2026-12-26'}
                  onChange={(e) => onUpdateSettings({ missionStartDate: e.target.value || '2026-12-26' })}
                  className="apex-input w-full"
                />
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.pinnedNotificationEnabled !== false}
                  onChange={(e) => onUpdateSettings({ pinnedNotificationEnabled: e.target.checked })}
                  className="w-4 h-4 accent-indigo-600"
                />
                <span className="text-xs font-semibold text-indigo-950">
                  {lang === 'en'
                    ? 'Pin permanent status bar notification (Today’s Hours & Days Left)'
                    : 'උඩ පින් වුණ නොටිෆිකේෂන් එක තියන්න (අද පැය & ඉතිරි දින)'}
                </span>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.streakCountsClassHours !== false}
                  onChange={(e) => onUpdateSettings({ streakCountsClassHours: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span className="text-xs font-semibold text-emerald-950">
                  {lang === 'en'
                    ? 'Count Class / Video hours toward daily streak & goal'
                    : 'ක්ලාස් / වීඩියෝ පැයත් දෛනික ඉලක්කයට ගණන් ගන්න'}
                </span>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-red-50/70 border border-red-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.urgencyOnOpen !== false}
                  onChange={(e) => onUpdateSettings({ urgencyOnOpen: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
                <span className="text-xs font-semibold text-red-900">
                  {lang === 'en' ? 'Show FFF Wake-Up Check on every app open' : 'ඇප් එක අරින හැම වෙලේම FFF Wake-Up පෙන්වන්න'}
                </span>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.reminderEnabled}
                  onChange={(e) => onUpdateSettings({ reminderEnabled: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
                <span className="text-xs font-semibold text-slate-700">Enable daily audit alarm</span>
              </label>
            </div>
          )}

          {section === 'ai' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Stored securely only inside this device’s private storage. Without a key, APEX AI uses the built-in Offline Coach.
              </p>
              <div className="flex gap-2">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.geminiApiKey}
                  onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value.trim() })}
                  placeholder="AIza..."
                  className="apex-input flex-1 font-mono text-xs"
                />
                <button onClick={() => setShowKey((v) => !v)} className="apex-btn-outline text-xs px-3">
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
              {storageInfo?.nativeBacked && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-3">
                  <HardDrive className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-xs text-emerald-900">
                    <p className="font-bold">Native Device Storage Active</p>
                    <p className="opacity-80">{storageInfo.kb.toFixed(1)} KB saved • {storageInfo.images} attached photos</p>
                  </div>
                </div>
              )}

              <button onClick={onExportJson} className="apex-btn-primary w-full py-3">
                <Download className="w-4 h-4" />
                {lang === 'en' ? 'Export Backup File (.json)' : 'Backup File (.json) බාගන්න'}
              </button>
              <button onClick={onImportJson} className="apex-btn-soft w-full py-3">
                <Upload className="w-4 h-4" />
                {lang === 'en' ? 'Restore from Backup' : 'Backup Restore කරන්න'}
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
                      Confirm Reset
                    </button>
                    <button onClick={() => setConfirmReset(false)} className="apex-btn-outline px-4 py-2.5 text-xs">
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
          {badge && <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">{badge}</span>}
        </div>
        <p className="text-xs text-slate-500 truncate">{subtitle}</p>
      </div>
    </div>
    <ChevronRight className="w-4.5 h-4.5 text-slate-400 shrink-0" />
  </button>
);
