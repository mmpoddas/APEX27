import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  AlertTriangle,
  PenLine,
  Layers,
  ShieldAlert,
  Plus,
  Minus,
  Edit3,
  Check,
  CalendarClock,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Cell,
} from 'recharts';
import type { AppState, DailyStudyLog, DistractionRule, Subject } from '../types';
import { SUBJECT_META, tr } from '../i18n';
import { addDaysISO, daysUntil, todayISO, uid } from '../db';

interface DashboardViewProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onUpsertLog: (log: DailyStudyLog) => void;
  onUpdateDistractions: (rules: DistractionRule[]) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onUpdateSettings,
  onUpsertLog,
  onUpdateDistractions,
  onShowToast,
}) => {
  const { settings, studyLogs, distractions, syllabus } = state;
  const lang = settings.language;
  const today = todayISO();
  const yesterday = addDaysISO(today, -1);

  const [editingVow, setEditingVow] = useState(false);
  const [vowDraft, setVowDraft] = useState(settings.personalVow);
  const [showLogForm, setShowLogForm] = useState(false);

  const todayLog = studyLogs.find((l) => l.date === today);
  const [logMaths, setLogMaths] = useState(String(todayLog?.mathsHours ?? 0));
  const [logPhysics, setLogPhysics] = useState(String(todayLog?.physicsHours ?? 0));
  const [logChem, setLogChem] = useState(String(todayLog?.chemistryHours ?? 0));
  const [logClass, setLogClass] = useState(String(todayLog?.classHours ?? 0));
  const [logWasted, setLogWasted] = useState(String(todayLog?.wastedHours ?? 0));
  const [logMood, setLogMood] = useState(todayLog?.mood ?? 7);

  const [newRuleDist, setNewRuleDist] = useState('');
  const [newRuleCounter, setNewRuleCounter] = useState('');

  // Dual Countdowns
  const daysToSyllabus = daysUntil('2027-06-30');
  const daysToExam = daysUntil('2027-08-01');

  // Yesterday recovery check
  const yesterdayLog = studyLogs.find((l) => l.date === yesterday);
  const yesterdayTotal = yesterdayLog
    ? yesterdayLog.mathsHours + yesterdayLog.physicsHours + yesterdayLog.chemistryHours
    : 0;
  const beastModeActive =
    studyLogs.length > 0 && yesterdayTotal < settings.recoveryThresholdHours;

  // Mission 21-day streak chain
  const mission21 = useMemo(() => {
    const map = new Map(studyLogs.map((l) => [l.date, l]));
    const days: Array<{ date: string; hours: number; hit: boolean; isToday: boolean; label: string }> = [];
    for (let i = 20; i >= 0; i--) {
      const dt = addDaysISO(today, -i);
      const l = map.get(dt);
      const hrs = l ? Number((l.mathsHours + l.physicsHours + l.chemistryHours).toFixed(1)) : 0;
      days.push({
        date: dt,
        hours: hrs,
        hit: hrs >= settings.recoveryThresholdHours,
        isToday: i === 0,
        label: dt.slice(8),
      });
    }
    let currentStreak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].hit) currentStreak++;
      else if (i === days.length - 1) continue; // allow today in progress
      else break;
    }
    return { days, currentStreak };
  }, [studyLogs, today, settings.recoveryThresholdHours]);

  // 3-Subject Weekly Balance (last 7 days)
  const weeklyBalance = useMemo(() => {
    const cutoff = addDaysISO(today, -6);
    const recent = studyLogs.filter((l) => l.date >= cutoff);
    const m = recent.reduce((acc, l) => acc + l.mathsHours, 0);
    const p = recent.reduce((acc, l) => acc + l.physicsHours, 0);
    const c = recent.reduce((acc, l) => acc + l.chemistryHours, 0);
    const total = m + p + c;
    const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
    const rows: Array<{ key: Subject; hours: number; pct: number; color: string; name: string }> = [
      { key: 'maths', hours: Number(m.toFixed(1)), pct: pct(m), color: '#F59E0B', name: lang === 'en' ? 'Maths' : 'ගණිතය' },
      { key: 'physics', hours: Number(p.toFixed(1)), pct: pct(p), color: '#38BDF8', name: lang === 'en' ? 'Physics' : 'භෞතික' },
      { key: 'chemistry', hours: Number(c.toFixed(1)), pct: pct(c), color: '#10B981', name: lang === 'en' ? 'Chemistry' : 'රසායන' },
    ];
    const imbalanced = total > 0 && rows.some((r) => r.pct < 25);
    return { rows, total: Number(total.toFixed(1)), imbalanced };
  }, [studyLogs, today, lang]);

  // Monthly Study Hours Graph (Days 1–31 of current month)
  const monthlyData = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const mIdx = now.getMonth();
    const daysInMonth = new Date(y, mIdx + 1, 0).getDate();
    const prefix = `${y}-${String(mIdx + 1).padStart(2, '0')}-`;
    const map = new Map(studyLogs.map((l) => [l.date, l]));
    const rows = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${prefix}${String(d).padStart(2, '0')}`;
      const log = map.get(iso);
      const total = log ? Number((log.mathsHours + log.physicsHours + log.chemistryHours).toFixed(1)) : 0;
      rows.push({ day: String(d), total, classH: log?.classHours ?? 0, selfH: log?.selfHours ?? 0 });
    }
    return rows;
  }, [studyLogs]);

  // Syllabus summary progress
  const syllabusProgress = useMemo(() => {
    const total = syllabus.length;
    const completed = syllabus.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length;
    const verified = syllabus.filter((u) => u.validatorFull >= 5 && u.validatorPartial >= 3).length;
    return { total, completed, verified, pct: total ? Math.round((completed / total) * 100) : 0 };
  }, [syllabus]);

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Math.max(0, Number(logMaths) || 0);
    const p = Math.max(0, Number(logPhysics) || 0);
    const c = Math.max(0, Number(logChem) || 0);
    const cl = Math.max(0, Number(logClass) || 0);
    const total = m + p + c;
    onUpsertLog({
      date: today,
      mathsHours: m,
      physicsHours: p,
      chemistryHours: c,
      classHours: cl,
      selfHours: Number(Math.max(0, total - cl).toFixed(1)),
      plannedHours: settings.dailyTargetHours,
      wastedHours: Math.max(0, Number(logWasted) || 0),
      mood: logMood,
    });
    setShowLogForm(false);
    onShowToast(lang === 'en' ? `Logged ${total.toFixed(1)}h for today!` : `අද පැය ${total.toFixed(1)}ක් සටහන් කළා!`);
  };

  const handleAddDistraction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleDist.trim() || !newRuleCounter.trim()) return;
    onUpdateDistractions([
      ...distractions,
      {
        id: uid('dist'),
        distractionEn: newRuleDist.trim(),
        distractionSi: newRuleDist.trim(),
        counterRuleEn: newRuleCounter.trim(),
        counterRuleSi: newRuleCounter.trim(),
        violationsThisMonth: 0,
      },
    ]);
    setNewRuleDist('');
    setNewRuleCounter('');
  };

  const todayTotal = todayLog
    ? Number((todayLog.mathsHours + todayLog.physicsHours + todayLog.chemistryHours).toFixed(1))
    : 0;

  return (
    <div className="space-y-4">
      {/* 1. PERMANENT "2026 REALITY & PROMISE CARD" */}
      <section className="glass-card rounded-2xl border border-red-500/35 overflow-hidden shadow-lg shadow-red-950/20">
        <div
          onClick={() => onUpdateSettings({ realityCardCollapsed: !settings.realityCardCollapsed })}
          className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-red-950/60 via-[#131A2A] to-[#131A2A] flex items-center justify-between cursor-pointer select-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_10px_#EF4444] shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
              {tr('realityCardTitle', lang)}
            </h2>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
              2026 FFF → 2027 A3
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono font-bold text-amber-300">
              {daysToExam}d
            </span>
            {settings.realityCardCollapsed ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            )}
          </div>
        </div>

        {!settings.realityCardCollapsed && (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Baseline Result Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { label: lang === 'en' ? 'Combined Maths' : 'සංයුක්ත ගණිතය', grade: 'F', tone: 'red' },
                { label: lang === 'en' ? 'Physics' : 'භෞතික විද්‍යාව', grade: 'F', tone: 'red' },
                { label: lang === 'en' ? 'Chemistry' : 'රසායන විද්‍යාව', grade: 'F', tone: 'red' },
                { label: lang === 'en' ? 'General English' : 'සාමාන්‍ය ඉංග්‍රීසි', grade: 'S', tone: 'emerald' },
                { label: lang === 'en' ? 'Common General Test' : 'පොදු පරීක්ෂණය', grade: '42', tone: 'sky' },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                    item.tone === 'red'
                      ? 'bg-red-500/10 border-red-500/30'
                      : item.tone === 'emerald'
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-sky-500/10 border-sky-500/30'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-slate-300 truncate pr-2">{item.label}</span>
                  <span
                    className={`text-base font-black ${
                      item.tone === 'red'
                        ? 'text-red-400'
                        : item.tone === 'emerald'
                          ? 'text-emerald-400'
                          : 'text-sky-400'
                    }`}
                  >
                    {item.grade}
                  </span>
                </div>
              ))}
            </div>

            {/* Editable Personal Vow */}
            <div className="rounded-xl bg-[#0B0F19]/80 border border-amber-500/25 p-3.5">
              {!editingVow ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm sm:text-base font-bold text-amber-200 leading-relaxed font-sinhala">
                    “{settings.personalVow}”
                  </p>
                  <button
                    onClick={() => {
                      setVowDraft(settings.personalVow);
                      setEditingVow(true);
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-amber-300 shrink-0"
                    title="Edit Vow"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    value={vowDraft}
                    onChange={(e) => setVowDraft(e.target.value)}
                    rows={2}
                    className="obsidian-input w-full font-sinhala"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setEditingVow(false)}
                      className="text-xs text-slate-400 hover:text-white px-3 py-1"
                    >
                      {tr('cancel', lang)}
                    </button>
                    <button
                      onClick={() => {
                        onUpdateSettings({ personalVow: vowDraft.trim() || settings.personalVow });
                        setEditingVow(false);
                      }}
                      className="obsidian-btn bg-amber-500 text-slate-950 font-bold text-xs py-1.5 px-3"
                    >
                      <Check className="w-3.5 h-3.5" /> {tr('save', lang)}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Dual Live Countdowns */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/12 to-transparent p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5" /> {tr('countdownSyllabus', lang)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{tr('countdownSyllabusSub', lang)}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-black text-amber-400 leading-none tabular-nums">{daysToSyllabus}</div>
                  <div className="text-[9px] font-bold tracking-widest text-amber-300/70 mt-1">{tr('daysLeft', lang)}</div>
                </div>
              </div>

              <div className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/12 to-transparent p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5" /> {tr('countdownExam', lang)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{tr('countdownExamSub', lang)}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-black text-sky-400 leading-none tabular-nums">{daysToExam}</div>
                  <div className="text-[9px] font-bold tracking-widest text-sky-300/70 mt-1">{tr('daysLeft', lang)}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* BEAST MODE RECOVERY BANNER */}
      {beastModeActive && (
        <div className="rounded-2xl border-2 border-red-500/70 animate-pulse-border bg-gradient-to-r from-red-950/70 via-amber-950/50 to-red-950/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-black tracking-wide text-red-200">
                {tr('beastModeTitle', lang)} — Yesterday: {yesterdayTotal.toFixed(1)}h / {settings.recoveryThresholdHours}h min
              </h3>
              <p className="text-xs text-amber-100/90 mt-0.5">{tr('beastModeDesc', lang)}</p>
            </div>
          </div>
          <button
            onClick={() => setShowLogForm(true)}
            className="obsidian-btn bg-red-500 text-white font-bold text-xs py-2"
          >
            {tr('logTodayHours', lang)}
          </button>
        </div>
      )}

      {/* Quick KPI Row + Log Today Trigger */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-400">
            {lang === 'en' ? 'Today’s Study Hours' : 'අද අධ්‍යයන පැය'}
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-white tabular-nums">{todayTotal}h</span>
            <span className="text-xs text-slate-500">/ {settings.dailyTargetHours}h</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all"
              style={{ width: `${Math.min(100, (todayTotal / Math.max(1, settings.dailyTargetHours)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-400">
            {lang === 'en' ? 'Current Discipline Streak' : 'අඛණ්ඩ දින ගණන'}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <Flame className="w-6 h-6 text-amber-400" />
            <span className="text-2xl font-black text-amber-300 tabular-nums">{mission21.currentStreak}</span>
            <span className="text-xs text-slate-500">days</span>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Min {settings.recoveryThresholdHours}h/day locks chain</p>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-400">
            {lang === 'en' ? 'Syllabus Completed' : 'නිර්දේශ ප්‍රගතිය'}
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-400 tabular-nums">{syllabusProgress.pct}%</span>
            <span className="text-xs text-slate-500">{syllabusProgress.completed}/{syllabusProgress.total}</span>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">{syllabusProgress.verified} verified mastered</p>
        </div>

        <button
          onClick={() => setShowLogForm((v) => !v)}
          className="glass-card-hover rounded-2xl p-4 text-left flex flex-col justify-between border-sky-500/30 bg-sky-500/10"
        >
          <span className="text-[11px] font-bold text-sky-300 uppercase tracking-wider">
            {lang === 'en' ? 'Daily Check-In' : 'දෛනික සටහන'}
          </span>
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm font-extrabold text-white">{tr('logTodayHours', lang)}</span>
            <Plus className="w-5 h-5 text-sky-400" />
          </div>
        </button>
      </div>

      {/* Log Today's Hours Form */}
      {showLogForm && (
        <form onSubmit={handleSaveLog} className="glass-card rounded-2xl p-4 sm:p-5 border border-sky-500/40 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white">
              {tr('logTodayHours', lang)} ({today})
            </h3>
            <button type="button" onClick={() => setShowLogForm(false)} className="text-xs text-slate-400 hover:text-white">
              {tr('cancel', lang)}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-amber-300 font-semibold">{lang === 'en' ? 'Maths (h)' : 'ගණිතය (පැය)'}</span>
              <input type="number" step="0.5" min="0" max="16" value={logMaths} onChange={(e) => setLogMaths(e.target.value)} className="obsidian-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-sky-300 font-semibold">{lang === 'en' ? 'Physics (h)' : 'භෞතික (පැය)'}</span>
              <input type="number" step="0.5" min="0" max="16" value={logPhysics} onChange={(e) => setLogPhysics(e.target.value)} className="obsidian-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-emerald-300 font-semibold">{lang === 'en' ? 'Chemistry (h)' : 'රසායන (පැය)'}</span>
              <input type="number" step="0.5" min="0" max="16" value={logChem} onChange={(e) => setLogChem(e.target.value)} className="obsidian-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300 font-semibold">{lang === 'en' ? 'Class Hours' : 'පන්ති පැය'}</span>
              <input type="number" step="0.5" min="0" max="14" value={logClass} onChange={(e) => setLogClass(e.target.value)} className="obsidian-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-red-300 font-semibold">{lang === 'en' ? 'Wasted (h)' : 'අපතේ (පැය)'}</span>
              <input type="number" step="0.5" min="0" max="14" value={logWasted} onChange={(e) => setLogWasted(e.target.value)} className="obsidian-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-purple-300 font-semibold">{lang === 'en' ? `Mood (${logMood}/10)` : `මනෝභාවය (${logMood}/10)`}</span>
              <input type="range" min="1" max="10" value={logMood} onChange={(e) => setLogMood(Number(e.target.value))} className="apex-slider w-full mt-3" />
            </label>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="obsidian-btn bg-sky-500 text-slate-950 font-bold text-xs px-5">
              <CheckCircle2 className="w-4 h-4" /> {tr('save', lang)}
            </button>
          </div>
        </form>
      )}

      {/* 2. MISSION 21 TRACKER */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Flame className="w-4.5 h-4.5 text-amber-400" />
            {tr('mission21', lang)}
          </h3>
          <span className="text-[11px] text-slate-400">
            {mission21.days.filter((d) => d.hit).length}/21 days hit (≥{settings.recoveryThresholdHours}h)
          </span>
        </div>
        <div className="grid grid-cols-7 sm:grid-cols-21 gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(38px, 1fr))' }}>
          {mission21.days.map((day, idx) => (
            <div
              key={day.date}
              title={`${day.date}: ${day.hours}h`}
              className={`rounded-lg py-2 px-1 text-center border transition-all ${
                day.hit
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                  : day.isToday
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-200'
                    : day.hours > 0
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-slate-900/70 border-slate-800 text-slate-500'
              }`}
            >
              <div className="text-[9px] font-bold opacity-70">D{idx + 1}</div>
              <div className="text-[11px] font-black mt-0.5 tabular-nums">{day.hours > 0 ? day.hours : '—'}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. BALANCE RADAR + EFFORT TROPHIES */}
      <div className="grid lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 glass-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">{tr('subjectBalance', lang)}</h3>
            <span className="text-xs text-slate-400 font-mono">7-day total: {weeklyBalance.total}h</span>
          </div>

          {weeklyBalance.imbalanced && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{tr('imbalanceWarning', lang)}</span>
            </div>
          )}

          <div className="space-y-3">
            {weeklyBalance.rows.map((r) => (
              <div key={r.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold ${SUBJECT_META[r.key].textClass}`}>{r.name}</span>
                  <span className="text-slate-300 font-mono">
                    {r.hours}h <span className={`ml-1.5 font-bold ${r.pct < 25 && weeklyBalance.total > 0 ? 'text-red-400' : 'text-slate-400'}`}>({r.pct}%)</span>
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-900/90 border border-slate-800 overflow-hidden relative">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${r.pct}%`, backgroundColor: r.color }}
                  />
                  {/* 25% threshold marker */}
                  <div className="absolute top-0 bottom-0 left-1/4 w-0.5 bg-white/30" title="25% minimum balance" />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            {lang === 'en'
              ? 'Keep every subject ≥25% (vertical marker) weekly to guarantee A-A-A balance.'
              : 'A-A-A සමතුලිතතාවය සඳහා සෑම විෂයයක්ම සතියකට ≥25% මට්ටමේ තබා ගන්න.'}
          </p>
        </section>

        {/* Effort Trophies */}
        <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white">{tr('effortTrophies', lang)}</h3>
          <div className="rounded-xl bg-[#0B0F19]/80 border border-amber-500/25 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                <PenLine className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300">{tr('emptyPens', lang)}</p>
                <p className="text-2xl font-black text-amber-400 leading-none mt-1 tabular-nums">
                  {settings.emptyPensCount}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <button
                onClick={() => onUpdateSettings({ emptyPensCount: settings.emptyPensCount + 1 })}
                className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => onUpdateSettings({ emptyPensCount: Math.max(0, settings.emptyPensCount - 1) })}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0F19]/80 border border-emerald-500/25 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-300">{tr('paperBundles', lang)}</p>
                <p className="text-2xl font-black text-emerald-400 leading-none mt-1 tabular-nums">
                  {settings.paperBundlesCount}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <button
                onClick={() => onUpdateSettings({ paperBundlesCount: settings.paperBundlesCount + 1 })}
                className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => onUpdateSettings({ paperBundlesCount: Math.max(0, settings.paperBundlesCount - 1) })}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* MODULE F: MONTHLY STUDY HOURS GRAPH */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">{tr('monthlyGraph', lang)}</h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'en'
                ? `Days 1–31 • Target: ${settings.dailyTargetHours}h • Daily 11:55 PM reminder ${settings.reminderEnabled ? 'ON' : 'OFF'}`
                : `දින 1–31 • ඉලක්කය: පැය ${settings.dailyTargetHours} • රෑ 11:55 මතක් කිරීම ${settings.reminderEnabled ? 'සක්‍රියයි' : 'අක්‍රියයි'}`}
            </p>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0B0F19', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }}
                labelFormatter={(l) => `Day ${l}`}
                formatter={(value: number) => [`${value} hrs`, 'Total']}
              />
              <ReferenceLine
                y={settings.dailyTargetHours}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                label={{ value: `${settings.dailyTargetHours}h`, position: 'right', fill: '#F59E0B', fontSize: 10 }}
              />
              <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                {monthlyData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      entry.total >= settings.dailyTargetHours
                        ? '#10B981'
                        : entry.total >= settings.recoveryThresholdHours
                          ? '#38BDF8'
                          : entry.total > 0
                            ? '#EF4444'
                            : '#1E293B'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* MODULE F: DISTRACTION KILLER CONTRACT */}
      <section className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">{tr('distractionContract', lang)}</h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'en' ? `Last Monthly Audit: ${settings.lastMonthlyAudit}` : `අවසන් මාසික පරීක්ෂාව: ${settings.lastMonthlyAudit}`}
            </p>
          </div>
          <button
            onClick={() => {
              onUpdateSettings({ lastMonthlyAudit: today });
              onShowToast(lang === 'en' ? 'Monthly Distraction Audit completed!' : 'මාසික පරීක්ෂාව සම්පූර්ණයි!');
            }}
            className="obsidian-btn bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs py-1.5 px-3"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Complete Monthly Audit' : 'මාසික පරීක්ෂාව සටහන්'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">{lang === 'en' ? 'Time-Waster' : 'බාධාව'}</th>
                <th className="py-2 pr-3">{lang === 'en' ? 'Exact Counter-Rule' : 'විරුද්ධ නීතිය'}</th>
                <th className="py-2 text-center w-24">{lang === 'en' ? 'Slips' : 'වැරදීම්'}</th>
                <th className="py-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {distractions.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 pr-3 font-semibold text-red-300 align-top">
                    {lang === 'en' ? rule.distractionEn : rule.distractionSi}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300 align-top">
                    {lang === 'en' ? rule.counterRuleEn : rule.counterRuleSi}
                  </td>
                  <td className="py-2.5 text-center align-top">
                    <div className="inline-flex items-center gap-1.5 bg-slate-900 rounded-lg border border-slate-800 px-1.5 py-0.5">
                      <button
                        onClick={() =>
                          onUpdateDistractions(
                            distractions.map((r) =>
                              r.id === rule.id ? { ...r, violationsThisMonth: Math.max(0, r.violationsThisMonth - 1) } : r,
                            ),
                          )
                        }
                        className="text-slate-400 hover:text-white"
                      >
                        -
                      </button>
                      <span className={`font-mono font-bold w-4 text-center ${rule.violationsThisMonth > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                        {rule.violationsThisMonth}
                      </span>
                      <button
                        onClick={() =>
                          onUpdateDistractions(
                            distractions.map((r) =>
                              r.id === rule.id ? { ...r, violationsThisMonth: r.violationsThisMonth + 1 } : r,
                            ),
                          )
                        }
                        className="text-slate-400 hover:text-red-400"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 text-right align-top">
                    <button
                      onClick={() => onUpdateDistractions(distractions.filter((r) => r.id !== rule.id))}
                      className="p-1 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleAddDistraction} className="grid sm:grid-cols-5 gap-2 pt-2 border-t border-slate-800/70">
          <input
            value={newRuleDist}
            onChange={(e) => setNewRuleDist(e.target.value)}
            placeholder={lang === 'en' ? 'New distraction...' : 'නව බාධාව...'}
            className="obsidian-input sm:col-span-2 text-xs py-2"
          />
          <input
            value={newRuleCounter}
            onChange={(e) => setNewRuleCounter(e.target.value)}
            placeholder={lang === 'en' ? 'Exact counter-rule...' : 'විරුද්ධ නීතිය...'}
            className="obsidian-input sm:col-span-2 text-xs py-2"
          />
          <button type="submit" className="obsidian-btn bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs py-2">
            <Plus className="w-3.5 h-3.5" /> {tr('add', lang)}
          </button>
        </form>
      </section>
    </div>
  );
};
