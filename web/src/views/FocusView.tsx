import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  RotateCcw,
  Lock,
  Plus,
  Trash2,
  CheckCircle2,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import type { ActiveFocusTimerState, AppState, ChitItem, DailyStudyLog, Subject, SyllabusUnit } from '../types';
import { SUBJECT_META } from '../i18n';
import {
  cancelTimerAlarm,
  playBlockStopBeep,
  scheduleTimerAlarm,
  setKeepScreenOn,
  vibrate,
} from '../bridge';
import { addDaysISO, todayISO, uid } from '../db';
import { MathText } from '../components/MathText';

interface FocusViewProps {
  state: AppState;
  activeFocusTimer: ActiveFocusTimerState | null;
  onChangeFocusTimer: (next: ActiveFocusTimerState | null) => void;
  onUpdateUnit: (id: string, patch: Partial<SyllabusUnit>) => void;
  onUpdateTomorrowPrep: (prep: AppState['tomorrowPrep']) => void;
  onToggleChit: (id: string) => void;
  onUpsertLog: (log: DailyStudyLog) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

type TimerMode = 'deep' | 'medium' | 'light' | 'nap';

const PRESETS: Record<TimerMode, { chip: string; sub: string; minutes: number; color: string }> = {
  deep: { chip: '⚡ Tier 1: Deep Work (2h)', sub: 'Deep Work (No Phone)', minutes: 120, color: '#2563EB' },
  medium: { chip: '📘 Tier 2: Medium (1.5h)', sub: 'Live / Rec (No 2× Binge)', minutes: 90, color: '#2563EB' },
  light: { chip: '🎯 Tier 3: Light Drill (1h)', sub: 'Past Papers & Vivarana', minutes: 60, color: '#10B981' },
  nap: { chip: '🔋 Power Nap (45m)', sub: 'Wash → Eat → Nap', minutes: 45, color: '#7C3AED' },
};

function formatHMS(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FocusView: React.FC<FocusViewProps> = ({
  state,
  activeFocusTimer,
  onChangeFocusTimer,
  onUpdateUnit,
  onUpdateTomorrowPrep,
  onToggleChit,
  onUpsertLog,
  onShowToast,
}) => {
  const { settings, syllabus, studyLogs, tomorrowPrep, chits } = state;
  const lang = settings.language;
  const today = todayISO();

  const mode: TimerMode = activeFocusTimer?.mode || 'deep';
  const running = activeFocusTimer?.phase === 'running' && !!activeFocusTimer.endAtMs;
  const computeRemaining = () => {
    if (!activeFocusTimer) return PRESETS.deep.minutes * 60;
    if (activeFocusTimer.phase === 'running' && activeFocusTimer.endAtMs) {
      return Math.max(0, Math.round((activeFocusTimer.endAtMs - Date.now()) / 1000));
    }
    return Math.max(0, activeFocusTimer.remainingSec ?? activeFocusTimer.durationSec);
  };

  const [secondsLeft, setSecondsLeft] = useState<number>(() => computeRemaining());
  const [lockScreen, setLockScreen] = useState(false);
  const [subView, setSubView] = useState<'timer' | 'roadmap' | 'prep'>('timer');
  const [selectedWeek, setSelectedWeek] = useState(1);

  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskSub, setNewTaskSub] = useState<Subject>('physics');
  const [newTaskHeavy, setNewTaskHeavy] = useState(true);

  const finishedRef = useRef(false);

  useEffect(() => {
    setSecondsLeft(computeRemaining());
    if (activeFocusTimer?.phase === 'running') finishedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFocusTimer?.phase, activeFocusTimer?.endAtMs, activeFocusTimer?.remainingSec, activeFocusTimer?.mode]);

  useEffect(() => {
    setKeepScreenOn(running || lockScreen);
    return () => setKeepScreenOn(false);
  }, [running, lockScreen]);

  useEffect(() => {
    if (!running || !activeFocusTimer?.endAtMs) return;
    const endAt = activeFocusTimer.endAtMs;
    const tick = () => {
      const rem = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && !finishedRef.current) {
        finishedRef.current = true;
        setLockScreen(false);
        playBlockStopBeep();
        vibrate(450);
        onChangeFocusTimer({
          mode,
          label: PRESETS[mode].sub,
          durationSec: PRESETS[mode].minutes * 60,
          phase: 'idle',
          endAtMs: null,
          remainingSec: PRESETS[mode].minutes * 60,
          updatedAtMs: Date.now(),
        });
        onShowToast('BLOCK COMPLETE (00:00)! Stop and switch to your next block!', 'warn');
      }
    };
    tick();
    const iv = window.setInterval(tick, 400);
    return () => window.clearInterval(iv);
  }, [running, activeFocusTimer?.endAtMs, mode, onChangeFocusTimer, onShowToast]);

  const selectMode = (m: TimerMode) => {
    cancelTimerAlarm(101);
    const dur = PRESETS[m].minutes * 60;
    onChangeFocusTimer({
      mode: m,
      label: PRESETS[m].sub,
      durationSec: dur,
      phase: 'idle',
      endAtMs: null,
      remainingSec: dur,
      updatedAtMs: Date.now(),
    });
    setSecondsLeft(dur);
  };

  const startTimer = () => {
    const dur = PRESETS[mode].minutes * 60;
    const target = secondsLeft > 0 ? secondsLeft : dur;
    const endAtMs = Date.now() + target * 1000;
    finishedRef.current = false;
    setSecondsLeft(target);
    onChangeFocusTimer({
      mode,
      label: PRESETS[mode].sub,
      durationSec: dur,
      phase: 'running',
      endAtMs,
      remainingSec: target,
      updatedAtMs: Date.now(),
    });
    scheduleTimerAlarm(target, 'APEX 27 — Time Up!', `${PRESETS[mode].sub} finished.`, 101);
  };

  const pauseTimer = () => {
    cancelTimerAlarm(101);
    const rem = computeRemaining();
    setSecondsLeft(rem);
    onChangeFocusTimer({
      mode,
      label: PRESETS[mode].sub,
      durationSec: PRESETS[mode].minutes * 60,
      phase: 'paused',
      endAtMs: null,
      remainingSec: rem,
      updatedAtMs: Date.now(),
    });
  };

  const resetTimer = () => {
    cancelTimerAlarm(101);
    const dur = PRESETS[mode].minutes * 60;
    setSecondsLeft(dur);
    onChangeFocusTimer({
      mode,
      label: PRESETS[mode].sub,
      durationSec: dur,
      phase: 'idle',
      endAtMs: null,
      remainingSec: dur,
      updatedAtMs: Date.now(),
    });
  };

  const addQuickHourToday = () => {
    const existing = studyLogs.find((l) => l.date === today);
    if (existing) {
      onUpsertLog({
        ...existing,
        mathsHours: Number((existing.mathsHours + 0.34).toFixed(2)),
        physicsHours: Number((existing.physicsHours + 0.33).toFixed(2)),
        chemistryHours: Number((existing.chemistryHours + 0.33).toFixed(2)),
        selfHours: Number((existing.selfHours + 1).toFixed(1)),
      });
    } else {
      onUpsertLog({
        date: today,
        mathsHours: 0.34,
        physicsHours: 0.33,
        chemistryHours: 0.33,
        classHours: 0,
        selfHours: 1,
        plannedHours: settings.dailyTargetHours,
        wastedHours: 0,
      });
    }
    onShowToast('+1h added to today!');
  };

  const last7 = useMemo(() => {
    const map = new Map(studyLogs.map((l) => [l.date, l]));
    return Array.from({ length: 7 }, (_, i) => {
      const dt = addDaysISO(today, -(6 - i));
      const l = map.get(dt);
      const hrs = l ? Number((l.mathsHours + l.physicsHours + l.chemistryHours).toFixed(1)) : 0;
      return { dt, label: dt.slice(8), hrs };
    });
  }, [studyLogs, today]);

  const weeks = useMemo(
    () =>
      Array.from({ length: 27 }, (_, i) => {
        const start = addDaysISO('2026-12-28', i * 7);
        return { week: i + 1, start, end: addDaysISO(start, 6), assigned: syllabus.filter((u) => u.assignedWeek === i + 1) };
      }),
    [syllabus],
  );

  const preset = PRESETS[mode];
  const progress = Math.min(1, Math.max(0, 1 - secondsLeft / Math.max(1, preset.minutes * 60)));
  const radius = 84;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * progress;
  const dueRecalls = chits.filter((c) => !c.completed && c.dueDate <= today);
  const heavyCount = tomorrowPrep.tasks.filter((t) => t.heavy).length;

  return (
    <div className="space-y-4">
      {/* Full-screen Focus Lock (portaled to body so it covers header & nav) */}
      {lockScreen && createPortal(
        <div className="backdrop-enter fixed inset-0 z-[85] bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-widest">
            <Lock className="w-4 h-4" /> {preset.sub}
          </div>
          <div className="text-6xl font-black font-mono tabular-nums">{formatHMS(secondsLeft)}</div>
          <p className="text-sm text-slate-300 font-sinhala max-w-sm">“{settings.personalVow}”</p>
          <div className="flex gap-3">
            <button onClick={running ? pauseTimer : startTimer} className="apex-btn-primary px-6">
              {running ? 'Pause' : 'Start'}
            </button>
            <button onClick={() => setLockScreen(false)} className="apex-btn bg-slate-800 text-white px-5">
              Exit
            </button>
          </div>
        </div>,
        document.body,
      )}

      {/* Header matching Screenshot 1 */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {lang === 'en' ? 'Focus & Schedule' : 'කාලය හා සැලැස්ම'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            3-Tier Energy Blocks • Strict Block-Stop
          </p>
        </div>
        <span className="apex-pill bg-red-50 text-red-600 border border-red-100 px-3 py-1.5">
          No 2× Binge
        </span>
      </div>

      {/* 2x2 Preset Pills matching Screenshot 1 */}
      <div className="grid grid-cols-2 gap-2.5">
        {(['deep', 'medium', 'light', 'nap'] as TimerMode[]).map((m) => (
          <button
            key={m}
            onClick={() => {
              selectMode(m);
              setSubView('timer');
            }}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold text-left border transition-all truncate ${
              mode === m && subView === 'timer'
                ? 'bg-[#EFF6FF] border-blue-200 text-[#2563EB]'
                : 'bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {PRESETS[m].chip}
          </button>
        ))}
      </div>

      {/* Subview switcher */}
      <div className="p-1 rounded-2xl bg-[#EEF2F7] grid grid-cols-3 gap-1">
        {([
          ['timer', 'Timer'],
          ['roadmap', '27-Week Map'],
          ['prep', 'Tomorrow Prep'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSubView(key)}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              subView === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TIMER VIEW (Exact Screenshot 1 Circular Ring!) */}
      {subView === 'timer' && (
        <>
          <section className="apex-card rounded-3xl p-6 flex flex-col items-center space-y-6">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
                <circle cx="100" cy="100" r={radius} fill="none" stroke="#E8EDF4" strokeWidth="11" />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={preset.color}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="text-[30px] font-black text-slate-900 tracking-tight tabular-nums">
                  {formatHMS(secondsLeft)}
                </span>
                <span className="text-xs font-semibold mt-1" style={{ color: preset.color }}>
                  {preset.sub}
                </span>
              </div>
            </div>

            <div className="w-full flex items-center gap-2.5">
              <button onClick={startTimer} disabled={running} className="apex-btn-primary flex-1 py-3.5 text-sm">
                Start
              </button>
              <button onClick={pauseTimer} disabled={!running} className="apex-btn-soft flex-1 py-3.5 text-sm">
                Pause
              </button>
              <button
                onClick={resetTimer}
                aria-label="Reset"
                className="apex-btn-outline w-12 h-12 p-0 rounded-2xl shrink-0"
              >
                <RotateCcw className="w-4.5 h-4.5" />
              </button>
            </div>

            <button
              onClick={() => setLockScreen(true)}
              className="text-xs font-semibold text-slate-500 hover:text-blue-600 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" /> Open Full-Screen Focus Lock
            </button>
          </section>

          {/* Daily Study Hours (7-Day) matching bottom of Screenshot 1 */}
          <section className="apex-card rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#2563EB]">Daily Study Hours (7-Day)</h3>
                <p className="text-[11px] text-slate-500">Target: {settings.dailyTargetHours}h/day • 11:55 PM Audit</p>
              </div>
              <button
                onClick={addQuickHourToday}
                className="apex-btn-soft text-xs py-1.5 px-3 rounded-full"
              >
                +1h Today
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
              {last7.map((d) => {
                const hPct = Math.min(100, Math.round((d.hrs / Math.max(1, settings.dailyTargetHours)) * 100));
                return (
                  <div key={d.dt} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-bold text-slate-600">{d.hrs}h</span>
                    <div className="w-full max-w-[30px] h-full rounded-t-xl bg-[#F1F5F9] overflow-hidden flex items-end">
                      <div
                        className="w-full rounded-t-xl transition-all"
                        style={{
                          height: `${Math.max(d.hrs > 0 ? 10 : 0, hPct)}%`,
                          backgroundColor: d.hrs >= settings.recoveryThresholdHours ? '#2563EB' : d.hrs > 0 ? '#EF4444' : 'transparent',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* 27-WEEK ROADMAP */}
      {subView === 'roadmap' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3">
            <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-xs text-emerald-900">
              <strong>Dec 28, 2026 → Jun 30, 2027.</strong> July 1–31 is reserved strictly for Full Papers!
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {weeks.map((w) => (
              <button
                key={w.week}
                onClick={() => setSelectedWeek(w.week)}
                className={`p-2 rounded-2xl border text-left transition-all ${
                  selectedWeek === w.week
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : w.assigned.length > 0
                      ? 'bg-white border-slate-200 text-slate-900'
                      : 'bg-slate-50 border-slate-200/70 text-slate-500'
                }`}
              >
                <div className="text-xs font-extrabold">W{w.week}</div>
                <div className="text-[10px] opacity-80">{w.assigned.length} units</div>
              </button>
            ))}
          </div>

          <div className="apex-card rounded-3xl p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-slate-900">
              Week {selectedWeek} ({weeks[selectedWeek - 1].start} → {weeks[selectedWeek - 1].end})
            </h4>
            {weeks[selectedWeek - 1].assigned.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div className="text-xs font-bold text-slate-800 truncate">{u.titleEn}</div>
                <button
                  onClick={() => onUpdateUnit(u.id, { assignedWeek: null })}
                  className="text-[11px] font-bold text-red-500"
                >
                  Remove
                </button>
              </div>
            ))}
            <select
              defaultValue=""
              onChange={(e) => {
                if (!e.target.value) return;
                onUpdateUnit(e.target.value, { assignedWeek: selectedWeek });
                e.target.value = '';
              }}
              className="apex-input w-full text-xs"
            >
              <option value="">+ Assign syllabus unit to Week {selectedWeek}...</option>
              {syllabus
                .filter((u) => u.assignedWeek !== selectedWeek)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    [{u.subject.toUpperCase()}] {u.titleEn}
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {/* TOMORROW PREP BUILDER */}
      {subView === 'prep' && (
        <div className="space-y-4">
          <div className="apex-card rounded-3xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Tomorrow’s Prep Builder</h3>
                <p className="text-[11px] text-slate-500">{tomorrowPrep.date}</p>
              </div>
              <button
                onClick={() => onUpdateTomorrowPrep({ ...tomorrowPrep, deskReady: !tomorrowPrep.deskReady })}
                className={`apex-pill px-3 py-1.5 border ${
                  tomorrowPrep.deskReady
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Desk Ready
              </button>
            </div>

            {heavyCount > 6 && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-center gap-2 text-xs text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Too many heavy items ({heavyCount}) — keep tomorrow ≤6!
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskText.trim()) return;
                onUpdateTomorrowPrep({
                  ...tomorrowPrep,
                  tasks: [
                    ...tomorrowPrep.tasks,
                    { id: uid('task'), text: newTaskText.trim(), subject: newTaskSub, heavy: newTaskHeavy, done: false },
                  ],
                });
                setNewTaskText('');
              }}
              className="space-y-2"
            >
              <input value={newTaskText} onChange={(e) => setNewTaskText(e.target.value)} placeholder="Add tomorrow task..." className="apex-input w-full text-xs" />
              <div className="flex items-center gap-2">
                <select value={newTaskSub} onChange={(e) => setNewTaskSub(e.target.value as Subject)} className="apex-input flex-1 text-xs py-2">
                  <option value="maths">Maths</option>
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chemistry</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 px-2">
                  <input type="checkbox" checked={newTaskHeavy} onChange={(e) => setNewTaskHeavy(e.target.checked)} className="accent-blue-600" />
                  Heavy
                </label>
                <button type="submit" className="apex-btn-primary text-xs py-2 px-4 rounded-xl">
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {tomorrowPrep.tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <button
                    onClick={() => onUpdateTomorrowPrep({ ...tomorrowPrep, tasks: tomorrowPrep.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) })}
                    className={t.done ? 'text-emerald-600' : 'text-slate-300'}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-bold ${t.done ? 'line-through text-slate-400' : 'text-slate-800'}`}>{t.text}</p>
                    <span className={`text-[10px] font-bold ${SUBJECT_META[t.subject].textClass}`}>{SUBJECT_META[t.subject].shortEn}</span>
                  </div>
                  <button onClick={() => onUpdateTomorrowPrep({ ...tomorrowPrep, tasks: tomorrowPrep.tasks.filter((x) => x.id !== t.id) })} className="text-slate-400 hover:text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">Planned Hours</span>
                <input type="number" step="0.5" value={tomorrowPrep.plannedHours} onChange={(e) => onUpdateTomorrowPrep({ ...tomorrowPrep, plannedHours: Number(e.target.value) || 0 })} className="apex-input w-full py-1.5" />
              </label>
              <label className="space-y-1">
                <span className="text-red-600">Wasted Hours</span>
                <input type="number" step="0.5" value={tomorrowPrep.actualWastedHours} onChange={(e) => onUpdateTomorrowPrep({ ...tomorrowPrep, actualWastedHours: Number(e.target.value) || 0 })} className="apex-input w-full py-1.5" />
              </label>
            </div>
          </div>

          <div className="apex-card rounded-3xl p-4 space-y-2">
            <h4 className="text-xs font-extrabold text-slate-900">Due Recalls (+3 / +7 / +14) • {dueRecalls.length}</h4>
            {dueRecalls.length === 0 ? (
              <p className="text-xs text-slate-400">All caught up for today!</p>
            ) : (
              dueRecalls.map((c: ChitItem) => (
                <div key={c.id} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <button onClick={() => onToggleChit(c.id)} className="text-slate-300 hover:text-blue-600 mt-0.5"><CheckCircle2 className="w-4 h-4" /></button>
                  <div className="text-xs text-slate-700 flex-1"><MathText text={c.text} /></div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
