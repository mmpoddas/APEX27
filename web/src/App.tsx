import { useCallback, useEffect, useState } from 'react';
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
  getAllMistakeImages,
  loadAppState,
  restoreMistakeImages,
  saveAppState,
  todayISO,
  uid,
} from './db';
import { createFreshState, createSampleState } from './data/sampleData';
import {
  exportJsonBackup,
  getAppInfo,
  requestImportJson,
  setDailyReminder,
  triggerOtaApply,
  triggerOtaCheck,
} from './bridge';
import { Layout } from './components/Layout';
import { ChitModal } from './components/ChitModal';
import { SettingsModal } from './components/SettingsModal';
import { Toast } from './components/Toast';
import { DashboardView } from './views/DashboardView';
import { SyllabusView } from './views/SyllabusView';
import { FocusView } from './views/FocusView';
import { PapersVaultView } from './views/PapersVaultView';
import { CoachView } from './views/CoachView';

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [chitOpen, setChitOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone?: 'info' | 'warn' } | null>(null);
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(() => getAppInfo());

  const showToast = useCallback((text: string, tone: 'info' | 'warn' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  // Load initial state from IndexedDB / localStorage (or sample state on first launch)
  useEffect(() => {
    let alive = true;
    void loadAppState().then((saved) => {
      if (!alive) return;
      if (saved && saved.syllabus?.length) {
        setState(saved);
      } else {
        setState(createSampleState());
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persist every state change locally
  useEffect(() => {
    if (!state) return;
    void saveAppState(state);
  }, [state]);

  // Sync native daily reminder whenever settings change
  useEffect(() => {
    if (!state) return;
    setDailyReminder(state.settings.reminderTime, state.settings.reminderEnabled);
  }, [state?.settings.reminderTime, state?.settings.reminderEnabled]);

  // Register Android native callbacks for OTA & SAF JSON restore
  useEffect(() => {
    window.__apexOtaCallback = (payload: OtaStatus) => {
      setOtaStatus((prev) => ({ ...prev, ...payload }));
      if (payload.apkUpgradeRequired) {
        showToast('Major update requires a new APK build!', 'warn');
      } else if (payload.updateAvailable && !payload.downloading) {
        showToast(`Live update v${payload.latestOtaVersion} available!`);
      } else if (payload.message) {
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

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'Escape') {
        setChitOpen(false);
        setSettingsOpen(false);
        return;
      }
      if (typing) return;
      if (e.key === '1') setActiveTab('dashboard');
      else if (e.key === '2') setActiveTab('syllabus');
      else if (e.key === '3') setActiveTab('focus');
      else if (e.key === '4') setActiveTab('vault');
      else if (e.key === '5') setActiveTab('coach');
      else if (e.key.toLowerCase() === 'c') setChitOpen(true);
      else if (e.key.toLowerCase() === 'l') {
        setState((prev) =>
          prev
            ? {
                ...prev,
                settings: { ...prev.settings, language: prev.settings.language === 'en' ? 'si' : 'en' },
              }
            : prev,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleRestoreFromJsonText = async (json: string) => {
    try {
      const parsed = JSON.parse(json) as { state?: AppState; images?: Record<string, string> } & Partial<AppState>;
      const nextState = parsed.state && parsed.state.syllabus ? parsed.state : parsed.syllabus ? (parsed as AppState) : null;
      if (!nextState) throw new Error('Invalid backup format');
      if (parsed.images) await restoreMistakeImages(parsed.images);
      setState(nextState);
      showToast('Backup restored successfully!');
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
          text: `Spaced Recall (Day +${d}): ${target.titleEn} / ${target.titleSi}`,
          subject: target.subject,
          type: 'recall',
          unitId: target.id,
          createdAt: today,
          dueDate: addDaysISO(today, d),
          intervalDays: d,
          completed: false,
        }));
        nextChits = [...newRecalls, ...prev.chits];
        showToast(`Scheduled +3 / +7 / +14 day recalls for ${target.titleEn}!`);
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
      <div className="min-h-screen bg-[#0B0F19] flex flex-col items-center justify-center gap-4 text-slate-300">
        <img src="./apex-icon.jpg" alt="APEX 27" className="w-16 h-16 rounded-2xl shadow-xl ring-1 ring-sky-400/40" />
        <p className="text-sm font-bold tracking-widest uppercase text-sky-400 animate-pulse">
          Booting APEX 27 War Room...
        </p>
      </div>
    );
  }

  const dueRecallCount = state.chits.filter((c) => !c.completed && c.dueDate <= todayISO()).length;

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      language={state.settings.language}
      onToggleLanguage={() =>
        setState((p) =>
          p
            ? {
                ...p,
                settings: { ...p.settings, language: p.settings.language === 'en' ? 'si' : 'en' },
              }
            : p,
        )
      }
      onOpenChit={() => setChitOpen(true)}
      onOpenSettings={() => setSettingsOpen(true)}
      dueRecallCount={dueRecallCount}
      otaStatus={otaStatus}
      onApplyOta={() => {
        setOtaStatus((p) => ({ ...p, downloading: true }));
        triggerOtaApply();
      }}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          state={state}
          onUpdateSettings={(patch) =>
            setState((p) => (p ? { ...p, settings: { ...p.settings, ...patch } } : p))
          }
          onUpsertLog={handleUpsertLog}
          onUpdateDistractions={(distractions) =>
            setState((p) => (p ? { ...p, distractions } : p))
          }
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
          onUpdateTomorrowPrep={(tomorrowPrep) =>
            setState((p) => (p ? { ...p, tomorrowPrep } : p))
          }
          onToggleChit={(id) =>
            setState((p) =>
              p
                ? {
                    ...p,
                    chits: p.chits.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c)),
                  }
                : p,
            )
          }
          onShowToast={showToast}
        />
      )}

      {activeTab === 'vault' && (
        <PapersVaultView
          state={state}
          onUpdatePastPapers={(pastPapers) =>
            setState((p) => (p ? { ...p, pastPapers } : p))
          }
          onUpdateClassPapers={(classPapers) =>
            setState((p) => (p ? { ...p, classPapers } : p))
          }
          onUpdateBlueprint={(blueprint) =>
            setState((p) => (p ? { ...p, blueprint } : p))
          }
          onUpdateMistakes={(mistakes) =>
            setState((p) => (p ? { ...p, mistakes } : p))
          }
          onShowToast={showToast}
        />
      )}

      {activeTab === 'coach' && (
        <CoachView
          state={state}
          onUpdateCoachHistory={(coachHistory) =>
            setState((p) => (p ? { ...p, coachHistory } : p))
          }
          onSaveMistake={(item) =>
            setState((p) => (p ? { ...p, mistakes: [item, ...p.mistakes] } : p))
          }
          onShowToast={showToast}
        />
      )}

      <ChitModal
        open={chitOpen}
        onClose={() => setChitOpen(false)}
        language={state.settings.language}
        chits={state.chits}
        onAddChit={(item) => {
          setState((p) => (p ? { ...p, chits: [item, ...p.chits] } : p));
          showToast('Chit captured!');
        }}
        onToggleChit={(id) =>
          setState((p) =>
            p
              ? {
                  ...p,
                  chits: p.chits.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c)),
                }
              : p,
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
                      {
                        id: uid('task'),
                        text: chit.text,
                        subject: chit.subject,
                        heavy: false,
                        done: false,
                        sourceChitId: chit.id,
                      },
                    ],
                  },
                }
              : p,
          );
          showToast("Added to Tomorrow's Prep!");
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={state.settings}
        onUpdateSettings={(patch) =>
          setState((p) => (p ? { ...p, settings: { ...p.settings, ...patch } } : p))
        }
        onExportJson={() => void handleExportJson()}
        onImportJson={handleImportJson}
        onResetFresh={() => {
          setState(createFreshState(state.settings.geminiApiKey));
          showToast('Reset to Fresh Start (0%) — Day 1 begins NOW!');
        }}
        onLoadSample={() => {
          setState(createSampleState(state.settings.geminiApiKey));
          showToast('Loaded realistic sample data.');
        }}
        otaStatus={otaStatus}
        onCheckOta={() => {
          setOtaStatus((p) => ({ ...p, checking: true, message: 'Checking GitHub...' }));
          triggerOtaCheck(state.settings.otaRepoUrl);
        }}
        onApplyOta={() => {
          setOtaStatus((p) => ({ ...p, downloading: true, message: 'Downloading live update...' }));
          triggerOtaApply();
        }}
      />

      <Toast toast={toast} />
    </Layout>
  );
}

export default App;
