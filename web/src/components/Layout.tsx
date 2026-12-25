import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Timer,
  FileSpreadsheet,
  Bot,
  Plus,
  Settings,
  Globe,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import type { Language, OtaStatus, TabId } from '../types';
import { tr } from '../i18n';

interface LayoutProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  language: Language;
  onToggleLanguage: () => void;
  onOpenChit: () => void;
  onOpenSettings: () => void;
  dueRecallCount: number;
  otaStatus: OtaStatus;
  onApplyOta: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: TabId; icon: React.ComponentType<{ className?: string }>; labelKey: 'tabDashboard' | 'tabSyllabus' | 'tabFocus' | 'tabVault' | 'tabCoach'; shortcut: string }> = [
  { id: 'dashboard', icon: LayoutDashboard, labelKey: 'tabDashboard', shortcut: '1' },
  { id: 'syllabus', icon: BookOpen, labelKey: 'tabSyllabus', shortcut: '2' },
  { id: 'focus', icon: Timer, labelKey: 'tabFocus', shortcut: '3' },
  { id: 'vault', icon: FileSpreadsheet, labelKey: 'tabVault', shortcut: '4' },
  { id: 'coach', icon: Bot, labelKey: 'tabCoach', shortcut: '5' },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  language,
  onToggleLanguage,
  onOpenChit,
  onOpenSettings,
  dueRecallCount,
  otaStatus,
  onApplyOta,
  children,
}) => {
  return (
    <div className="min-h-screen w-full war-grid-bg text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-slate-800/80 bg-[#080C15]/95 backdrop-blur-xl fixed inset-y-0 left-0 z-30">
        <div className="p-5 flex items-center gap-3 border-b border-slate-800/70">
          <img
            src="./apex-icon.jpg"
            alt="APEX 27"
            className="w-10 h-10 rounded-xl object-cover ring-1 ring-sky-400/30 shadow-lg shadow-sky-500/10"
          />
          <div>
            <h1 className="text-base font-extrabold tracking-wide text-white leading-none">
              APEX <span className="text-sky-400">27</span>
            </h1>
            <p className="text-[10px] font-semibold tracking-widest text-slate-400 mt-1">
              {tr('missionTag', language)}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map(({ id, icon: Icon, labelKey, shortcut }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onTabChange(id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/20 to-emerald-500/10 text-white border border-sky-400/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4.5 h-4.5 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
                  {tr(labelKey, language)}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-500 font-mono">
                  {shortcut}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/70 space-y-2">
          <button
            onClick={onOpenChit}
            className="w-full obsidian-btn bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold hover:brightness-110 shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>{tr('quickChit', language)}</span>
            {dueRecallCount > 0 && (
              <span className="ml-auto px-2 py-0.5 rounded-full bg-slate-950/30 text-[11px] font-bold">
                {dueRecallCount}
              </span>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onToggleLanguage}
              className="obsidian-btn bg-slate-800/70 hover:bg-slate-800 text-slate-200 border border-slate-700/60 text-xs px-2 py-2"
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              {language === 'en' ? 'සිංහල' : 'EN'}
            </button>
            <button
              onClick={onOpenSettings}
              className="obsidian-btn bg-slate-800/70 hover:bg-slate-800 text-slate-200 border border-slate-700/60 text-xs px-2 py-2"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              {language === 'en' ? 'Settings' : 'සැකසුම්'}
            </button>
          </div>
          <div className="px-1 text-[10px] text-slate-500 flex items-center justify-between">
            <span>OTA v{otaStatus.otaVersion}</span>
            <span className="text-emerald-400/80">● Local-First</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 pt-safe bg-[#080C15]/92 backdrop-blur-xl border-b border-slate-800/70">
          <div className="px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="./apex-icon.jpg"
                alt="APEX 27"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-sky-400/30"
              />
              <div>
                <h1 className="text-sm font-extrabold tracking-wide text-white leading-none">
                  APEX <span className="text-sky-400">27</span>
                </h1>
                <p className="text-[9px] tracking-widest text-slate-400 mt-0.5">
                  {tr('missionTag', language)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleLanguage}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-xs font-semibold text-sky-300 flex items-center gap-1"
              >
                <Globe className="w-3.5 h-3.5" />
                {language === 'en' ? 'සිං' : 'EN'}
              </button>
              <button
                onClick={onOpenSettings}
                aria-label="Settings"
                className="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-200"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Global OTA Update / APK Required Banner */}
        {(otaStatus.updateAvailable || otaStatus.apkUpgradeRequired) && (
          <div className="px-4 pt-3">
            {otaStatus.apkUpgradeRequired ? (
              <div className="max-w-6xl mx-auto rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-red-200">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>
                    {language === 'en'
                      ? `Major native update! A new APK build is required for v${otaStatus.latestOtaVersion || 'latest'}.`
                      : `විශාල යාවත්කාලීනයක්! නව APK version එකක් build/install කළ යුතුය.`}
                  </span>
                </div>
                <button
                  onClick={onOpenSettings}
                  className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 font-semibold"
                >
                  {language === 'en' ? 'Details' : 'විස්තර'}
                </button>
              </div>
            ) : (
              <div className="max-w-6xl mx-auto rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-200">
                  <RefreshCw className={`w-4 h-4 text-emerald-400 shrink-0 ${otaStatus.downloading ? 'animate-spin' : ''}`} />
                  <span>
                    {language === 'en'
                      ? `Live GitHub update ready: v${otaStatus.latestOtaVersion} — no APK reinstall needed!`
                      : `නව සජීවී GitHub යාවත්කාලීනය (v${otaStatus.latestOtaVersion}) සූදානම් — APK නැවත දාන්න ඕනි නෑ!`}
                  </span>
                </div>
                <button
                  onClick={onApplyOta}
                  disabled={otaStatus.downloading}
                  className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:brightness-110 disabled:opacity-50"
                >
                  {otaStatus.downloading
                    ? language === 'en' ? 'Updating...' : 'යාවත්කාලීන වේ...'
                    : language === 'en' ? 'Update Now' : 'දැන් Update කරන්න'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-28 lg:pb-10">
          <div key={activeTab} className="view-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Floating "+ Chit" Button (Mobile/Tablet) */}
      <button
        onClick={onOpenChit}
        className="lg:hidden fixed right-4 bottom-20 z-30 h-12 px-4 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-extrabold text-sm shadow-xl shadow-amber-500/30 flex items-center gap-1.5 active:scale-95 transition-transform"
      >
        <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
        <span>{language === 'en' ? 'Chit' : 'චිට්'}</span>
        {dueRecallCount > 0 && (
          <span className="ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-slate-950 text-amber-400 text-[11px] font-bold flex items-center justify-center">
            {dueRecallCount}
          </span>
        )}
      </button>

      {/* Mobile 5-Tab Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#080C15]/95 backdrop-blur-xl border-t border-slate-800/80 pb-safe">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onTabChange(id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active ? 'text-sky-400' : 'text-slate-500'
                }`}
              >
                <div
                  className={`p-1 rounded-lg transition-colors ${
                    active ? 'bg-sky-500/15' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-semibold mt-0.5 truncate max-w-full px-0.5">
                  {tr(labelKey, language)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
