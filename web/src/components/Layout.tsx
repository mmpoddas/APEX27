import React from 'react';
import {
  Home,
  BookOpen,
  Clock,
  FileText,
  CalendarCheck,
  Plus,
  Settings,
  Download,
  HelpCircle,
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
  onOpenGuide: () => void;
  dueRecallCount: number;
  otaStatus: OtaStatus;
  onOpenOtaPopup: () => void;
  navDir?: 'forward' | 'back';
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: TabId;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: 'tabDashboard' | 'tabSyllabus' | 'tabFocus' | 'tabVault' | 'tabPlan';
}> = [
  { id: 'dashboard', icon: Home, labelKey: 'tabDashboard' },
  { id: 'syllabus', icon: BookOpen, labelKey: 'tabSyllabus' },
  { id: 'focus', icon: Clock, labelKey: 'tabFocus' },
  { id: 'vault', icon: FileText, labelKey: 'tabVault' },
  { id: 'plan', icon: CalendarCheck, labelKey: 'tabPlan' },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onTabChange,
  language,
  onToggleLanguage,
  onOpenChit,
  onOpenSettings,
  onOpenGuide,
  dueRecallCount,
  otaStatus,
  onOpenOtaPopup,
  navDir = 'forward',
  children,
}) => {
  return (
    <div className="min-h-screen w-full apex-wave-bg text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-slate-200/80 bg-white/95 backdrop-blur-md fixed inset-y-0 left-0 z-30">
        <div className="p-5 flex items-center gap-3 border-b border-slate-100">
          <img
            src="./apex-icon.jpg"
            alt="APEX 27"
            className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100 shadow-sm"
          />
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
              APEX 27
            </h1>
            <p className="text-[11px] font-medium text-slate-500 mt-1">
              {tr('missionTag', language)}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onTabChange(id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-5 h-5" />
                {tr(labelKey, language)}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-100 space-y-2.5">
          <button onClick={onOpenChit} className="w-full apex-btn-primary py-2.5">
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{language === 'en' ? 'Add Chit' : 'චිට් එක් කරන්න'}</span>
            {dueRecallCount > 0 && (
              <span className="ml-auto px-2 py-0.5 rounded-full bg-white/25 text-[11px] font-bold">
                {dueRecallCount}
              </span>
            )}
          </button>

          <button onClick={onOpenGuide} className="w-full apex-btn-soft text-xs py-2">
            <HelpCircle className="w-3.5 h-3.5" />
            {language === 'en' ? 'User Guide' : 'භාවිත උපදෙස්'}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onToggleLanguage}
              className="apex-btn-outline text-xs py-2 px-2"
            >
              {language === 'en' ? 'EN / සිං' : 'සිං / EN'}
            </button>
            <button
              onClick={onOpenSettings}
              className="apex-btn-outline text-xs py-2 px-2"
            >
              <Settings className="w-3.5 h-3.5" />
              {tr('settings', language)}
            </button>
          </div>
          <div className="px-1 text-[10px] text-slate-400 flex items-center justify-between">
            <span>App v{otaStatus.apkVersionName} • UI v{otaStatus.otaVersion}</span>
            <span className="text-emerald-600 font-medium">● Offline</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Clean Mobile Header matching screenshots */}
        <header className="lg:hidden fixed top-0 inset-x-0 z-20 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-[0_1px_10px_rgba(15,23,42,0.03)]">
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./apex-icon.jpg"
                alt="APEX 27"
                className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-100 shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900 leading-none">
                  APEX 27
                </h1>
                <p className="text-[10px] font-medium text-slate-500 mt-1 truncate">
                  {tr('missionTag', language)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {(otaStatus.updateAvailable || otaStatus.apkUpgradeRequired) && (
                <button
                  onClick={onOpenOtaPopup}
                  title="Update Available"
                  className="p-2 rounded-full bg-blue-600 text-white shadow-sm animate-pulse"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={onToggleLanguage}
                className="px-2.5 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-blue-100 text-[11px] font-bold text-[#2563EB] whitespace-nowrap transition-colors"
              >
                EN / සිං
              </button>
              <button
                onClick={onOpenGuide}
                aria-label="User Guide"
                className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#2563EB] hover:bg-blue-50 transition-colors"
              >
                <HelpCircle className="w-4.5 h-4.5" />
              </button>
              <button
                onClick={onOpenSettings}
                aria-label="Settings"
                className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
              >
                <Settings className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Active View — safe top padding clears fixed header on every phone & notch */}
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 apex-main-pad pb-28 lg:pb-10">
          <div
            key={activeTab}
            className={navDir === 'back' ? 'view-enter-back' : 'view-enter-forward'}
          >
            {children}
          </div>
        </main>
      </div>

      {/* Floating Royal Blue "+ Chit" Pill (Mobile) */}
      <button
        onClick={onOpenChit}
        className="lg:hidden fixed right-4 bottom-20 z-30 h-11 px-4 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow-[0_8px_22px_rgba(37,99,235,0.35)] flex items-center gap-1.5 active:scale-95 transition-transform"
      >
        <Plus className="w-4 h-4 stroke-[2.8]" />
        <span>{tr('quickChit', language)}</span>
        {dueRecallCount > 0 && (
          <span className="ml-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-white text-[#2563EB] text-[10px] font-extrabold flex items-center justify-center">
            {dueRecallCount}
          </span>
        )}
      </button>

      {/* Clean White Bottom Navigation Bar (5 Tabs) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe">
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {NAV_ITEMS.map(({ id, icon: Icon, labelKey }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => onTabChange(id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active ? 'text-[#2563EB]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className={`text-[10px] mt-1 truncate max-w-full px-0.5 ${active ? 'font-bold' : 'font-medium'}`}>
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
