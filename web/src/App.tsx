import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppState,
  ChitItem,
  DailyStudyLog,
  OtaStatus,
  SyllabusUnit,
  TabId,
} from './types';
import {
  addDaysISO,
  daysBetweenLocal,
  daysUntil,
  getAllMistakeImages,
  getEffectiveHours,
  getLogBreakdown,
  loadAppState,
  mergeStateWithDefaults,
  restoreMistakeImages,
  saveAppState,
  todayISO,
  uid,
} from './db';
import { createFreshState, createSampleState } from './data/sampleData';
import {
  exportJsonBackup,
  getAppInfo,
  hapticTick,
  requestImportJson,
  setDailyReminder,
  syncPinnedNotification,
  triggerApkDownloadInstall,
  triggerOtaApply,
  triggerOtaCheck,
} from './bridge';
import { Layout } from './components/Layout';
import { ChitModal } from './components/ChitModal';
import { SettingsModal } from './components/SettingsModal';
import { OtaUpdateModal } from './components/OtaUpdateModal';
import { UserGuideModal } from './components/UserGuideModal';
import { UrgencyWakeupModal } from './components/UrgencyWakeupModal';
import { TeacherPlaybookModal } from './components/TeacherPlaybookModal';
import { Toast } from './components/Toast';
import { LottieAnim } from './components/LottieAnim';
import { DashboardView } from './views/DashboardView';
import { SyllabusView } from './views/SyllabusView';
import { FocusView } from './views/FocusView';
import { PapersVaultView } from './views/PapersVaultView';
import { DailyPlanView } from './views/DailyPlanView';

const TAB_ORDER: Record<TabId, number> = {
  dashboard: 0,
  syllabus: 1,
  focus: 2,
  vault: 3,
  plan: 4,
};

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [navDir, setNavDir] = useState<'forward' | 'back'>('forward');
  const tabHistoryRef = useRef<TabId[]>(['dashboard']);
  const [chitOpen, setChitOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [urgencyOpen, setUrgencyOpen] = useState(false);
  const [playbookOpen, setPlaybookOpen] = useState(false);
  const urgencyBootedRef = useRef(false);
  const [otaPopupOpen, setOtaPopupOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone?: 'info' | 'warn' } | null>(null);
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(() => getAppInfo());

  const navigateTab = useCallback((next: TabId) => {
    setActiveTab((curr) => {
      if (curr === next) return curr;
      setNavDir(TAB_ORDER[next] < TAB_ORDER[curr] ? 'back' : 'forward');
      const stack = tabHistoryRef.current;
      if (next === 'dashboard') {
        tabHistoryRef.current = ['dashboard'];
      } else {
        const last = stack[stack.length - 1];
        if (last !== next) {
          tabHistoryRef.current = [...stack.slice(-9), next];
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return next;
    });
  }, []);

  const showToast = useCallback((text: string, tone: 'info' | 'warn' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  // Load saved state with non-destructive migration; first-ever launch starts FRESH at 0%!
  useEffect(() => {
    let alive = true;
    void loadAppState().then((saved) => {
      if (!alive) return;
      const next = saved && saved.syllabus?.length ? saved : createFreshState();
      setState(next);
      if (!urgencyBootedRef.current && next.settings.urgencyOnOpen !== false) {
        urgencyBootedRef.current = true;
        setUrgencyOpen(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persist every change locally
  useEffect(() => {
    if (!state) return;
    void saveAppState(state);
  }, [state]);

  // Sync native daily reminder
  useEffect(() => {
    if (!state) return;
    setDailyReminder(state.settings.reminderTime, state.settings.reminderEnabled);
  }, [state?.settings.reminderTime, state?.settings.reminderEnabled]);

  // Sync pinned non-dismissible Android notification with live Today's Hours + Days Left
  useEffect(() => {
    if (!state) return;
    const today = todayISO();
    const start = state.settings.missionStartDate || '2026-12-26';
    const dayNum = Math.max(1, Math.min(218, daysBetweenLocal(start, today) + 1));
    const daysLeft = daysUntil('2027-08-01');
    const sylLeft = daysUntil('2027-06-30');
    const includeClass = state.settings.streakCountsClassHours !== false;
    const logMap = new Map(state.studyLogs.map((l) => [l.date, l]));
    const todayBr = getLogBreakdown(logMap.get(today));
    let missed = 0;
    for (let i = 0; i < 218; i++) {
      const dt = addDaysISO(start, i);
      if (dt >= today) break;
      if (getEffectiveHours(logMap.get(dt), includeClass) < state.settings.recoveryThresholdHours) {
        missed++;
      }
    }
    const lang = state.settings.language;
    const target = state.settings.dailyTargetHours || 12;
    const eff = includeClass ? todayBr.total : todayBr.totalSelf;
    const title =
      lang === 'si'
        ? `APEX 27 • දින ${dayNum}/218 • තව දින ${daysLeft}`
        : `APEX 27 • Day ${dayNum}/218 • ${daysLeft}d left`;
    const body =
      lang === 'si'
        ? `අද: තනියම ${todayBr.totalSelf}h • පන්ති ${todayBr.totalClass}h (මුළු ${todayBr.total}h/${target}h)`
        : `Today: Self ${todayBr.totalSelf}h • Class ${todayBr.totalClass}h (${todayBr.total}h/${target}h)`;
    const bigText =
      lang === 'si'
        ? `${body}\nM: ${todayBr.mathsSelf}+${todayBr.mathsClass}h • P: ${todayBr.physicsSelf}+${todayBr.physicsClass}h • C: ${todayBr.chemSelf}+${todayBr.chemClass}h\nජූනි 30: දින ${sylLeft} • මග හැරුණු (රතු): ${missed} • 2026 FFF → 2027 A3!`
        : `${body}\nM: ${todayBr.mathsSelf}+${todayBr.mathsClass}h • P: ${todayBr.physicsSelf}+${todayBr.physicsClass}h • C: ${todayBr.chemSelf}+${todayBr.chemClass}h\nJun 30: ${sylLeft}d • Red Missed: ${missed} • 2026 FFF → 2027 A3!`;

    syncPinnedNotification({
      title,
      body,
      bigText,
      progressCurrent: Math.round(eff * 10),
      progressMax: Math.round(target * 10),
      enabled: state.settings.pinnedNotificationEnabled !== false,
    });
  }, [
    state?.studyLogs,
    state?.settings.language,
    state?.settings.dailyTargetHours,
    state?.settings.recoveryThresholdHours,
    state?.settings.missionStartDate,
    state?.settings.streakCountsClassHours,
    state?.settings.pinnedNotificationEnabled,
  ]);

  // Register Android native callbacks — auto-pops in-app Update Modal when update arrives!
  useEffect(() => {
    window.__apexOtaCallback = (payload: OtaStatus) => {
      setOtaStatus((prev) => ({ ...prev, ...payload }));
      if (payload.updateAvailable || payload.apkUpgradeRequired) {
        setOtaPopupOpen(true);
      } else if (payload.message && !payload.checking) {
        showToast(payload.message);
      }
    };
    window.__apexToastCallback = (msg: string) => showToast(msg);
    window.__apexImportCallback = (json: string) => {
      void handleRestoreFromJsonText(json);
    };
    return () => {
      delete window.__apexOtaCallback;
      delete window.__apexToastCallback;
      delete window.__apexImportCallback;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast]);

  // Native Android Back Button handler:
  // Modals / Settings sub-pages -> Tab history stack -> Home -> Exit App!
  useEffect(() => {
    window.__apexHandleBack = () => {
      if (urgencyOpen) {
        if (window.__apexUrgencyBack) return window.__apexUrgencyBack();
        return true;
      }
      if (playbookOpen) {
        if (window.__apexPlaybookBack) return window.__apexPlaybookBack();
        setPlaybookOpen(false);
        return true;
      }
      if (otaPopupOpen) {
        if (!otaStatus.downloading) setOtaPopupOpen(false);
        return true;
      }
      if (guideOpen) {
        setGuideOpen(false);
        return true;
      }
      if (settingsOpen) {
        if (window.__apexSettingsBack && window.__apexSettingsBack()) {
          return true;
        }
        setSettingsOpen(false);
        return true;
      }
      if (chitOpen) {
        setChitOpen(false);
        return true;
      }
      const stack = tabHistoryRef.current;
      if (stack.length > 1) {
        stack.pop();
        const prevTab = stack[stack.length - 1] || 'dashboard';
        hapticTick();
        setNavDir('back');
        setActiveTab(prevTab);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return true;
      }
      if (activeTab !== 'dashboard') {
        tabHistoryRef.current = ['dashboard'];
        hapticTick();
        setNavDir('back');
        setActiveTab('dashboard');
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return true;
      }
      // Already on Home with no modals open -> exit app cleanly
      return false;
    };
    return () => {
      delete window.__apexHandleBack;
    };
  }, [urgencyOpen, playbookOpen, otaPopupOpen, otaStatus.downloading, guideOpen, settingsOpen, chitOpen, activeTab]);

  // Keyboard shortcuts on desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'Escape') {
        setChitOpen(false);
        setSettingsOpen(false);
        setGuideOpen(false);
        setOtaPopupOpen(false);
        return;
      }
      if (typing) return;
      if (e.key === '1') navigateTab('dashboard');
      else if (e.key === '2') navigateTab('syllabus');
      else if (e.key === '3') navigateTab('focus');
      else if (e.key === '4') navigateTab('vault');
      else if (e.key === '5') navigateTab('plan');
      else if (e.key.toLowerCase() === 'c') setChitOpen(true);
      else if (e.key.toLowerCase() === 'l') {
        setState((prev) =>
          prev ? { ...prev, settings: { ...prev.settings, language: prev.settings.language === 'en' ? 'si' : 'en' } } : prev,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigateTab]);

  const handleRestoreFromJsonText = async (json: string) => {
    try {
      const parsed = JSON.parse(json) as { state?: Partial<AppState>; images?: Record<string, string> } & Partial<AppState>;
      const rawState = parsed.state && parsed.state.syllabus ? parsed.state : parsed.syllabus ? parsed : null;
      if (!rawState) throw new Error('Invalid backup format');
      if (parsed.images) await restoreMistakeImages(parsed.images);
      setState(mergeStateWithDefaults(rawState));
      showToast('Backup restored safely!');
    } catch {
      showToast('Invalid JSON backup file.', 'warn');
    }
  };

  const handleExportJson = async () => {
    if (!state) return;
    const images = await getAllMistakeImages();
    const payload = JSON.stringify({ state, images, exportedAt: new Date().toISOString() }, null, 2);
    const filename = `APEX27_Backup_${todayISO()}.json`;
    exportJsonBackup(payload, filename);
    showToast(`Exported ${filename}`);
  };

  const handleImportJson = () => {
    requestImportJson((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') void handleRestoreFromJsonText(reader.result);
      };
      reader.readAsText(file);
    });
  };

  const handleUpdateUnit = (id: string, patch: Partial<SyllabusUnit>, triggerRecall = false) => {
    setState((prev) => {
      if (!prev) return prev;
      const target = prev.syllabus.find((u) => u.id === id);
      const today = todayISO();
      let nextChits = prev.chits;
      if (triggerRecall && target) {
        const intervals: Array<3 | 7 | 14> = [3, 7, 14];
        const newRecalls: ChitItem[] = intervals.map((d) => ({
          id: uid('rec'),
          text: `Recall (Day +${d}): ${target.titleEn} / ${target.titleSi}`,
          subject: target.subject,
          type: 'recall',
          unitId: target.id,
          createdAt: today,
          dueDate: addDaysISO(today, d),
          intervalDays: d,
          completed: false,
        }));
        nextChits = [...newRecalls, ...prev.chits];
        showToast(`Scheduled +3 / +7 / +14 recalls!`);
      }
      return {
        ...prev,
        syllabus: prev.syllabus.map((u) =>
          u.id === id ? { ...u, ...patch, ...(triggerRecall ? { learnedDate: today } : {}) } : u,
        ),
        chits: nextChits,
      };
    });
  };

  const handleUpsertLog = (log: DailyStudyLog) => {
    setState((prev) => {
      if (!prev) return prev;
      const exists = prev.studyLogs.some((l) => l.date === log.date);
      const nextLogs = exists
        ? prev.studyLogs.map((l) => (l.date === log.date ? log : l))
        : [...prev.studyLogs, log].sort((a, b) => a.date.localeCompare(b.date));
      return { ...prev, studyLogs: nextLogs };
    });
  };

  if (!state) {
    return (
      <div className="min-h-screen apex-wave-bg flex flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full lottie-halo-active" />
          <LottieAnim path="./apex27_loading.json" className="relative w-32 h-32" speed={1.15} />
        </div>
        <div className="space-y-1">
          <p className="text-lg font-extrabold tracking-tight text-slate-900">APEX 27</p>
          <p className="text-xs font-semibold text-[#2563EB] animate-pulse">
            Loading your mission…
          </p>
        </div>
      </div>
    );
  }

  const dueRecallCount = state.chits.filter((c) => !c.completed && c.dueDate <= todayISO()).length;

  return (
    <>
    <Layout
      activeTab={activeTab}
      navDir={navDir}
      onTabChange={(tab) => {
        hapticTick();
        navigateTab(tab);
      }}
      language={state.settings.language}
      onToggleLanguage={() =>
        setState((p) =>
          p ? { ...p, settings: { ...p.settings, language: p.settings.language === 'en' ? 'si' : 'en' } } : p,
        )
      }
      onOpenChit={() => setChitOpen(true)}
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenGuide={() => setGuideOpen(true)}
      dueRecallCount={dueRecallCount}
      otaStatus={otaStatus}
      onOpenOtaPopup={() => setOtaPopupOpen(true)}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          state={state}
          onUpdateSettings={(patch) => setState((p) => (p ? { ...p, settings: { ...p.settings, ...patch } } : p))}
          onUpsertLog={handleUpsertLog}
          onUpdateDistractions={(distractions) => setState((p) => (p ? { ...p, distractions } : p))}
          onOpenUrgency={() => setUrgencyOpen(true)}
          onOpenPlaybook={() => setPlaybookOpen(true)}
          onShowToast={showToast}
        />
      )}

      {activeTab === 'syllabus' && (
        <SyllabusView
          language={state.settings.language}
          syllabus={state.syllabus}
          onUpdateUnit={handleUpdateUnit}
        />
      )}

      {activeTab === 'focus' && (
        <FocusView
          state={state}
          onUpdateUnit={handleUpdateUnit}
          onUpdateTomorrowPrep={(tomorrowPrep) => setState((p) => (p ? { ...p, tomorrowPrep } : p))}
          onToggleChit={(id) =>
            setState((p) =>
              p ? { ...p, chits: p.chits.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c)) } : p,
            )
          }
          onUpsertLog={handleUpsertLog}
          onShowToast={showToast}
        />
      )}

      {activeTab === 'vault' && (
        <PapersVaultView
          state={state}
          onUpdatePastPapers={(pastPapers) => setState((p) => (p ? { ...p, pastPapers } : p))}
          onUpdateClassPapers={(classPapers) => setState((p) => (p ? { ...p, classPapers } : p))}
          onUpdateBlueprint={(blueprint) => setState((p) => (p ? { ...p, blueprint } : p))}
          onUpdateMistakes={(mistakes) => setState((p) => (p ? { ...p, mistakes } : p))}
          onUpdateQuestionTracker={(questionTracker) => setState((p) => (p ? { ...p, questionTracker } : p))}
          onUpdateDiceHistory={(diceHistory) => setState((p) => (p ? { ...p, diceHistory } : p))}
          onShowToast={showToast}
        />
      )}

      {activeTab === 'plan' && (
        <DailyPlanView
          state={state}
          onUpdateDailyPlan={(dailyPlan) => setState((p) => (p ? { ...p, dailyPlan } : p))}
          onShowToast={showToast}
        />
      )}
    </Layout>

      <ChitModal
        open={chitOpen}
        onClose={() => setChitOpen(false)}
        language={state.settings.language}
        chits={state.chits}
        onAddChit={(item) => {
          setState((p) => (p ? { ...p, chits: [item, ...p.chits] } : p));
          showToast('Chit saved!');
        }}
        onToggleChit={(id) =>
          setState((p) =>
            p ? { ...p, chits: p.chits.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c)) } : p,
          )
        }
        onDeleteChit={(id) =>
          setState((p) => (p ? { ...p, chits: p.chits.filter((c) => c.id !== id) } : p))
        }
        onPushToTomorrow={(chit) => {
          setState((p) =>
            p
              ? {
                  ...p,
                  tomorrowPrep: {
                    ...p.tomorrowPrep,
                    tasks: [
                      ...p.tomorrowPrep.tasks,
                      { id: uid('task'), text: chit.text, subject: chit.subject, heavy: false, done: false, sourceChitId: chit.id },
                    ],
                  },
                  dailyPlan: {
                    ...p.dailyPlan,
                    tomorrowTasks: [
                      ...p.dailyPlan.tomorrowTasks,
                      {
                        id: uid('dp'),
                        text: chit.text,
                        subject: chit.subject,
                        hours: 0.5,
                        slot: 'late',
                        mustFinish: false,
                        done: false,
                        createdAt: todayISO(),
                      },
                    ],
                  },
                }
              : p,
          );
          showToast("Added to Tomorrow's Daily Plan!");
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        onUpdateSettings={(patch) => setState((p) => (p ? { ...p, settings: { ...p.settings, ...patch } } : p))}
        onExportJson={() => void handleExportJson()}
        onImportJson={handleImportJson}
        onResetFresh={() => {
          setState(createFreshState(state.settings.geminiApiKey));
          showToast('Reset to 0% Fresh Start!');
        }}
        onLoadSample={() => {
          setState(createSampleState(state.settings.geminiApiKey));
          showToast('Sample data loaded.');
        }}
        otaStatus={otaStatus}
        onCheckOta={() => {
          setOtaStatus((p) => ({ ...p, checking: true, message: 'Checking for updates…' }));
          triggerOtaCheck();
        }}
        onApplyOta={() => {
          setOtaStatus((p) => ({ ...p, downloading: true, downloadProgress: 5 }));
          setOtaPopupOpen(true);
          triggerOtaApply();
        }}
        onInstallApk={() => {
          setOtaStatus((p) => ({ ...p, downloading: true, downloadProgress: 2 }));
          setOtaPopupOpen(true);
          triggerApkDownloadInstall();
        }}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenPlaybook={() => setPlaybookOpen(true)}
      />

      <UserGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        language={state.settings.language}
        onToggleLanguage={() =>
          setState((p) =>
            p ? { ...p, settings: { ...p.settings, language: p.settings.language === 'en' ? 'si' : 'en' } } : p,
          )
        }
      />

      <TeacherPlaybookModal
        open={playbookOpen}
        onClose={() => setPlaybookOpen(false)}
        state={state}
        onToggleRule={(ruleId) => {
          setState((p) => {
            if (!p) return p;
            const list = p.settings.teacherChecklist || [];
            const nextList = list.includes(ruleId)
              ? list.filter((x) => x !== ruleId)
              : [...list, ruleId];
            return { ...p, settings: { ...p.settings, teacherChecklist: nextList } };
          });
        }}
        onApplyChem80Preset={() => {
          setState((p) =>
            p
              ? {
                  ...p,
                  blueprint: {
                    ...p.blueprint,
                    chemistry: {
                      mcqPartA: 28,
                      mcqABCD: 7,
                      mcqTF: 8,
                      struct: [90, 90, 70, 50],
                      essay: [140, 140, 100, 70],
                    },
                  },
                }
              : p,
          );
        }}
        onNavigateTab={navigateTab}
        onShowToast={showToast}
      />

      <UrgencyWakeupModal
        open={urgencyOpen}
        onClose={() => setUrgencyOpen(false)}
        onStartDeepWork={() => navigateTab('focus')}
        language={state.settings.language}
        personalVow={state.settings.personalVow}
        missionStartDate={state.settings.missionStartDate || '2026-12-26'}
        studyLogs={state.studyLogs}
        recoveryThresholdHours={state.settings.recoveryThresholdHours}
        dailyTargetHours={state.settings.dailyTargetHours}
      />

      {/* In-App Live OTA / APK Update Popup Modal */}
      <OtaUpdateModal
        open={otaPopupOpen}
        onClose={() => setOtaPopupOpen(false)}
        language={state.settings.language}
        otaStatus={otaStatus}
        onUpdateNow={() => {
          setOtaStatus((p) => ({ ...p, downloading: true, downloadProgress: 5 }));
          triggerOtaApply();
        }}
        onInstallApk={() => {
          setOtaStatus((p) => ({ ...p, downloading: true, downloadProgress: 2 }));
          triggerApkDownloadInstall();
        }}
      />

      <Toast toast={toast} />
    </>
  );
}

export default App;
