import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Moon,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Plus,
  Trash2,
  Volume2,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import type { AppState, ChitItem, Subject, SyllabusUnit } from '../types';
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
  onUpdateUnit: (id: string, patch: Partial<SyllabusUnit>) => void;
  onUpdateTomorrowPrep: (prep: AppState['tomorrowPrep']) => void;
  onToggleChit: (id: string) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

type TimerMode = 'deep1' | 'break' | 'medium' | 'light' | 'nap45' | 'nap60';

const TIMER_PRESETS: Record<TimerMode, { labelEn: string; labelSi: string; minutes: number; tier: string; color: string; hintEn: string; hintSi: string }> = {
  deep1: {
    labelEn: 'Tier 1 • Deep Work (2h Block)',
    labelSi: 'Tier 1 • ගැඹුරු අධ්‍යයනය (පැය 2)',
    minutes: 120,
    tier: 'Tier 1',
    color: '#F59E0B',
    hintEn: 'Zero-distraction lock mode. No phone, no notifications. Stop sharply at 00:00.',
    hintSi: 'දුරකථනය වෙනත් කාමරයක තබන්න. 00:00 වන විට වහාම නවත්වන්න.',
  },
  break: {
    labelEn: 'Active Recovery Break (15m)',
    labelSi: 'විවේකය (විනාඩි 15)',
    minutes: 15,
    tier: 'Break',
    color: '#38BDF8',
    hintEn: 'Water, stretch, walk around. NO scrolling!',
    hintSi: 'වතුර බොන්න, ඇවිදින්න. ෆෝන් එක බලන්න එපා!',
  },
  medium: {
    labelEn: 'Tier 2 • Medium Focus (2h Live/Rec)',
    labelSi: 'Tier 2 • මධ්‍යම අවධානය (පැය 2)',
    minutes: 120,
    tier: 'Tier 2',
    color: '#38BDF8',
    hintEn: 'ANTI-2X-BINGE RULE: Pause every 15 min & solve yourself with pen & paper!',
    hintSi: '2x වේගයෙන් නිකන් බලන්න එපා! විනාඩි 15න් 15ට නවත්වා තනියම හදන්න.',
  },
  light: {
    labelEn: 'Tier 3 • Drill / Vivarana (90m)',
    labelSi: 'Tier 3 • පේපර් / විවරණ (වි. 90)',
    minutes: 90,
    tier: 'Tier 3',
    color: '#10B981',
    hintEn: 'Past papers, Vivarana writing, Short notes, Wrong-MCQ re-attempts.',
    hintSi: 'පසුගිය ප්‍රශ්න පත්‍ර, විවරණ ලිවීම, කෙටි සටහන්.',
  },
  nap45: {
    labelEn: 'Power Nap Reset (45m)',
    labelSi: 'Power Nap (විනාඩි 45)',
    minutes: 45,
    tier: 'Nap',
    color: '#A78BFA',
    hintEn: 'Wash → Eat → Nap — NO social media scrolling.',
    hintSi: 'සෝදන්න → කන්න → නිදාගන්න — සමාජ මාධ්‍ය එපා.',
  },
  nap60: {
    labelEn: 'Power Nap Reset (60m)',
    labelSi: 'Power Nap (විනාඩි 60)',
    minutes: 60,
    tier: 'Nap',
    color: '#A78BFA',
    hintEn: 'Post-class fatigue recovery. Wake up fresh for Tier 1.',
    hintSi: 'පන්ති වලින් පසු විඩාව නිවාගැනීමට.',
  },
};

function formatMMSS(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FocusView: React.FC<FocusViewProps> = ({
  state,
  onUpdateUnit,
  onUpdateTomorrowPrep,
  onToggleChit,
  onShowToast,
}) => {
  const { settings, syllabus, tomorrowPrep, chits } = state;
  const lang = settings.language;
  const today = todayISO();

  const [mode, setMode] = useState<TimerMode>('deep1');
  const [secondsLeft, setSecondsLeft] = useState(TIMER_PRESETS.deep1.minutes * 60);
  const [running, setRunning] = useState(false);
  const [lockScreen, setLockScreen] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskSub, setNewTaskSub] = useState<Subject>('physics');
  const [newTaskHeavy, setNewTaskHeavy] = useState(true);
  const [subView, setSubView] = useState<'timer' | 'roadmap' | 'prep'>('timer');

  const endAtRef = useRef<number | null>(null);

  useEffect(() => {
    setKeepScreenOn(running || lockScreen);
    return () => setKeepScreenOn(false);
  }, [running, lockScreen]);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      if (!endAtRef.current) return;
      const remain = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remain);
      if (remain === 0) {
        setRunning(false);
        endAtRef.current = null;
        setLockScreen(false);
        playBlockStopBeep();
        vibrate(500);
        onShowToast(
          lang === 'en'
            ? 'BLOCK COMPLETE (00:00)! STOP immediately and switch to the next block!'
            : 'කාලය අවසන් (00:00)! වහාම නවත්වා ඊළඟ කොටසට යන්න!',
          'warn',
        );
      }
    }, 500);
    return () => clearInterval(interval);
  }, [running, lang, onShowToast]);

  const selectPreset = (nextMode: TimerMode) => {
    cancelTimerAlarm(101);
    setRunning(false);
    endAtRef.current = null;
    setMode(nextMode);
    setSecondsLeft(TIMER_PRESETS[nextMode].minutes * 60);
  };

  const toggleRun = () => {
    if (running) {
      cancelTimerAlarm(101);
      endAtRef.current = null;
      setRunning(false);
    } else {
      const target = secondsLeft > 0 ? secondsLeft : TIMER_PRESETS[mode].minutes * 60;
      setSecondsLeft(target);
      endAtRef.current = Date.now() + target * 1000;
      setRunning(true);
      scheduleTimerAlarm(
        target,
        'APEX 27 — BLOCK STOP!',
        `${TIMER_PRESETS[mode].labelEn} finished. Move immediately to your next block.`,
        101,
      );
      if (mode === 'deep1') setLockScreen(true);
    }
  };

  const resetTimer = () => {
    cancelTimerAlarm(101);
    setRunning(false);
    endAtRef.current = null;
    setSecondsLeft(TIMER_PRESETS[mode].minutes * 60);
  };

  // 27-week dates (Dec 28, 2026 -> June 30, 2027)
  const weeks = useMemo(() => {
    return Array.from({ length: 27 }, (_, i) => {
      const start = addDaysISO('2026-12-28', i * 7);
      const end = addDaysISO(start, 6);
      const assigned = syllabus.filter((u) => u.assignedWeek === i + 1);
      return { week: i + 1, start, end, assigned };
    });
  }, [syllabus]);

  const dueRecalls = chits.filter((c) => !c.completed && c.dueDate <= today);
  const heavyCount = tomorrowPrep.tasks.filter((t) => t.heavy).length;
  const preset = TIMER_PRESETS[mode];
  const progress = 1 - secondsLeft / Math.max(1, preset.minutes * 60);

  const addTomorrowTask = (e: React.FormEvent) => {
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
  };

  return (
    <div className="space-y-4">
      {/* Full-screen Deep Work Lock Overlay */}
      {lockScreen && (
        <div className="fixed inset-0 z-[80] bg-[#05080F] flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-extrabold tracking-widest uppercase">
            <Lock className="w-4 h-4" />
            {preset.labelEn}
          </div>
          <div className="text-7xl sm:text-8xl font-black tracking-tight text-white tabular-nums font-mono">
            {formatMMSS(secondsLeft)}
          </div>
          <div className="w-64 sm:w-80 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full transition-all" style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: preset.color }} />
          </div>
          <p className="max-w-md text-sm text-slate-300">
            {lang === 'en' ? preset.hintEn : preset.hintSi}
          </p>
          <p className="text-xs text-amber-200/80 font-sinhala max-w-md">
            “{settings.personalVow}”
          </p>
          <div className="flex items-center gap-3">
            <button onClick={toggleRun} className="obsidian-btn bg-amber-500 text-slate-950 font-bold px-6">
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : 'Resume'}
            </button>
            <button onClick={() => setLockScreen(false)} className="obsidian-btn bg-slate-800 border border-slate-700 text-slate-200">
              Exit Lock View
            </button>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-2">
        {([
          ['timer', lang === 'en' ? 'Energy Timers' : 'කාල ගණකය'],
          ['roadmap', lang === 'en' ? '27-Week Map' : 'සති 27 සැලැස්ම'],
          ['prep', lang === 'en' ? 'Tomorrow Prep' : 'හෙට සූදානම'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSubView(key)}
            className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
              subView === key
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-[#131A2A]/70 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. ENERGY-TIERED TIMERS */}
      {subView === 'timer' && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-5 sm:p-6 text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-bold" style={{ color: preset.color }}>
              <Clock className="w-3.5 h-3.5" />
              {lang === 'en' ? preset.labelEn : preset.labelSi}
            </div>

            <div className="text-6xl sm:text-7xl font-black text-white tabular-nums font-mono tracking-tight">
              {formatMMSS(secondsLeft)}
            </div>

            <div className="max-w-md mx-auto h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: preset.color }}
              />
            </div>

            <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
              {lang === 'en' ? preset.hintEn : preset.hintSi}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={toggleRun}
                className="obsidian-btn bg-gradient-to-r from-sky-500 to-emerald-500 text-slate-950 font-extrabold px-6"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? (lang === 'en' ? 'Pause' : 'නවත්වන්න') : lang === 'en' ? 'Start Block' : 'ආරම්භ කරන්න'}
              </button>
              <button
                onClick={resetTimer}
                className="obsidian-btn bg-slate-800 border border-slate-700 text-slate-200"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
              <button
                onClick={() => setLockScreen(true)}
                className="obsidian-btn bg-amber-500/15 border border-amber-500/35 text-amber-300"
              >
                <Lock className="w-4 h-4" /> Lock Screen
              </button>
              <button
                onClick={() => {
                  playBlockStopBeep();
                  onShowToast('Alert tone tested! Strict block-stop alarm active.');
                }}
                className="obsidian-btn bg-slate-800/80 border border-slate-700 text-slate-300 text-xs"
              >
                <Volume2 className="w-4 h-4" /> Test Alarm
              </button>
            </div>
          </div>

          {/* 3-Tier Cards + Power Nap Selector */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {([
              ['deep1', 'Tier 1 — Deep Work (4h)', '2h + 2h split • Zero distractions'],
              ['break', 'Recovery Break (15m)', 'Stretch & hydrate after 2h block'],
              ['medium', 'Tier 2 — Medium Focus (4h)', 'Live/Rec • Anti-2x-binge warning'],
              ['light', 'Tier 3 — Light / Drill (4–6h)', 'Past papers, Vivarana, Short notes'],
              ['nap45', 'Power Nap (45m)', 'Post-class fatigue reset'],
              ['nap60', 'Power Nap (60m)', 'Wash → Eat → Nap — NO scrolling'],
            ] as const).map(([key, title, sub]) => (
              <button
                key={key}
                onClick={() => selectPreset(key)}
                className={`glass-card rounded-2xl p-4 text-left border transition-all ${
                  mode === key ? 'border-sky-400 bg-sky-500/10' : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white">{title}</span>
                  {key.startsWith('nap') && <Moon className="w-4 h-4 text-purple-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
              </button>
            ))}
          </div>

          {/* Anti-2x-binge Reminder Card */}
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-100">
              <strong className="font-bold">Strict Block-Stop & Anti-2x-Binge Rule:</strong>{' '}
              {lang === 'en'
                ? 'When 00:00 rings, STOP immediately so one overdue subject never destroys the whole day. Never watch recordings at 2x without pausing to solve!'
                : '00:00 නාද වූ විට වහාම නවත්වන්න. එක් විෂයයක් නිසා මුළු දවසම නාස්ති කරගන්න එපා! 2x දමාගෙන නිකන් බලන්න එපා.'}
            </div>
          </div>
        </div>
      )}

      {/* 2. 27-WEEK MASTER ROADMAP */}
      {subView === 'roadmap' && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-4 border border-emerald-500/35 bg-emerald-500/10 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-emerald-200 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                {lang === 'en' ? 'Dec 28, 2026 → June 30, 2027 (27 Weeks)' : '2026 දෙසැ. 28 → 2027 ජූනි 30 (සති 27)'}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {lang === 'en'
                  ? 'July 1–31 is 100% LOCKED for Pure Full Papers + “One Last Time” final revision!'
                  : '2027 ජූලි 1–31 සම්පූර්ණයෙන්ම Full Papers හා අවසන් පුනරීක්ෂණ සඳහා පමණි!'}
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-1.5">
            {weeks.map((w) => (
              <button
                key={w.week}
                onClick={() => setSelectedWeek(w.week)}
                className={`rounded-xl p-2 border text-left transition-all ${
                  selectedWeek === w.week
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : w.assigned.length > 0
                      ? 'bg-[#131A2A] border-slate-700 text-slate-200'
                      : 'bg-slate-900/50 border-slate-800/80 text-slate-500'
                }`}
              >
                <div className="text-[11px] font-black">W{w.week}</div>
                <div className="text-[9px] opacity-70 truncate">{w.start.slice(5)}</div>
                <div className="text-[10px] font-bold text-amber-400 mt-0.5">{w.assigned.length} units</div>
              </button>
            ))}
          </div>

          <div className="glass-card rounded-2xl p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-white">
              Week {selectedWeek} ({weeks[selectedWeek - 1].start} → {weeks[selectedWeek - 1].end})
            </h4>

            <div className="space-y-2">
              {weeks[selectedWeek - 1].assigned.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No units assigned to Week {selectedWeek} yet. Pick from below:</p>
              ) : (
                weeks[selectedWeek - 1].assigned.map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="min-w-0">
                      <span className={`text-[10px] font-bold ${SUBJECT_META[u.subject].textClass}`}>
                        {SUBJECT_META[u.subject].shortEn}
                      </span>
                      <p className="text-xs font-semibold text-white truncate">
                        {lang === 'en' ? u.titleEn : u.titleSi}
                      </p>
                    </div>
                    <button
                      onClick={() => onUpdateUnit(u.id, { assignedWeek: null })}
                      className="text-[11px] text-red-300 hover:text-red-200 px-2 py-1 rounded bg-red-500/10"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-800">
              <label className="text-[11px] font-semibold text-slate-400 block mb-1.5">
                Assign a syllabus unit to Week {selectedWeek}:
              </label>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  onUpdateUnit(e.target.value, { assignedWeek: selectedWeek });
                  e.target.value = '';
                }}
                className="obsidian-input w-full text-xs"
              >
                <option value="">+ Select unit to assign...</option>
                {syllabus
                  .filter((u) => u.assignedWeek !== selectedWeek)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      [{u.subject.toUpperCase()}] {u.titleEn} {u.assignedWeek ? `(Currently W${u.assignedWeek})` : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 3. TOMORROW'S PREP BUILDER (MODULE D) */}
      {subView === 'prep' && (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  {lang === 'en' ? "Tomorrow's Prep Builder (Nightly 15-Min Ritual)" : 'හෙට සැලසුම (රාත්‍රී විනාඩි 15)'}
                </h3>
                <p className="text-[11px] text-slate-400">Target Date: {tomorrowPrep.date}</p>
              </div>
              <button
                onClick={() => onUpdateTomorrowPrep({ ...tomorrowPrep, deskReady: !tomorrowPrep.deskReady })}
                className={`obsidian-btn text-xs py-2 border ${
                  tomorrowPrep.deskReady
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {tomorrowPrep.deskReady ? 'Desk & Materials Ready ✓' : 'Mark Desk Ready'}
              </button>
            </div>

            {heavyCount > 6 && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 flex items-center gap-2 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>
                  Warning: {heavyCount} heavy items added! Keep tomorrow realistic (≤6 heavy items) so you actually finish everything.
                </span>
              </div>
            )}

            <form onSubmit={addTomorrowTask} className="grid sm:grid-cols-12 gap-2">
              <input
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Add task for tomorrow..."
                className="obsidian-input sm:col-span-6 text-xs"
              />
              <select
                value={newTaskSub}
                onChange={(e) => setNewTaskSub(e.target.value as Subject)}
                className="obsidian-input sm:col-span-2 text-xs"
              >
                <option value="maths">Maths</option>
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
              </select>
              <label className="sm:col-span-2 flex items-center justify-center gap-1.5 text-xs text-slate-300 bg-slate-900/70 rounded-xl border border-slate-700/70 px-2">
                <input
                  type="checkbox"
                  checked={newTaskHeavy}
                  onChange={(e) => setNewTaskHeavy(e.target.checked)}
                  className="accent-amber-500"
                />
                Heavy
              </label>
              <button type="submit" className="obsidian-btn sm:col-span-2 bg-sky-500 text-slate-950 font-bold text-xs py-2">
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>

            <div className="space-y-2">
              {tomorrowPrep.tasks.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">No tasks queued for tomorrow yet.</p>
              ) : (
                tomorrowPrep.tasks.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                    <button
                      onClick={() =>
                        onUpdateTomorrowPrep({
                          ...tomorrowPrep,
                          tasks: tomorrowPrep.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                        })
                      }
                      className={t.done ? 'text-emerald-400' : 'text-slate-500 hover:text-emerald-400'}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold ${t.done ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                        {t.text}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] font-bold ${SUBJECT_META[t.subject].textClass}`}>
                          {SUBJECT_META[t.subject].shortEn}
                        </span>
                        {t.heavy && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                            HEAVY
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onUpdateTomorrowPrep({
                          ...tomorrowPrep,
                          tasks: tomorrowPrep.tasks.filter((x) => x.id !== t.id),
                        })
                      }
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Time-Leak Audit */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <h4 className="text-xs font-bold text-slate-300">Time-Leak Audit (Planned vs Actual Wasted)</h4>
              <div className="grid sm:grid-cols-3 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-400 text-[10px]">Planned Hours</span>
                  <input
                    type="number"
                    step="0.5"
                    value={tomorrowPrep.plannedHours}
                    onChange={(e) => onUpdateTomorrowPrep({ ...tomorrowPrep, plannedHours: Number(e.target.value) || 0 })}
                    className="obsidian-input w-full py-1.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-red-300 text-[10px]">Actual Wasted Hours</span>
                  <input
                    type="number"
                    step="0.5"
                    value={tomorrowPrep.actualWastedHours}
                    onChange={(e) => onUpdateTomorrowPrep({ ...tomorrowPrep, actualWastedHours: Number(e.target.value) || 0 })}
                    className="obsidian-input w-full py-1.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400 text-[10px]">Main Time Leak Note</span>
                  <input
                    type="text"
                    value={tomorrowPrep.timeLeakNote}
                    onChange={(e) => onUpdateTomorrowPrep({ ...tomorrowPrep, timeLeakNote: e.target.value })}
                    placeholder="e.g., scrolling after dinner"
                    className="obsidian-input w-full py-1.5"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Due Recall Queue inline */}
          <div className="glass-card rounded-2xl p-4 space-y-2.5">
            <h4 className="text-xs font-extrabold text-purple-300 uppercase tracking-wider">
              Due Today: Chits & Spaced Recall (+3 / +7 / +14) — {dueRecalls.length}
            </h4>
            {dueRecalls.length === 0 ? (
              <p className="text-xs text-slate-500">All caught up! Zero pending recalls today.</p>
            ) : (
              dueRecalls.map((c: ChitItem) => (
                <div key={c.id} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                  <button onClick={() => onToggleChit(c.id)} className="text-slate-500 hover:text-emerald-400 mt-0.5">
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div className="text-xs text-slate-200 flex-1">
                    <MathText text={c.text} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
