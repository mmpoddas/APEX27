import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarDays,
  Clock,
  Flame,
  Grid3X3,
  ChevronRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { DailyStudyLog, Language } from '../types';
import {
  addDaysISO,
  daysBetweenLocal,
  getEffectiveHours,
  getLocalMidnightCountdown,
  getLogBreakdown,
} from '../db';

export const TOTAL_MISSION_DAYS = 218;
export const SYLLABUS_MILESTONE_DAY = 187; // ~June 30, 2027

interface Mission218TrackerProps {
  language: Language;
  missionStartDate: string;
  studyLogs: DailyStudyLog[];
  recoveryThresholdHours: number;
  dailyTargetHours: number;
  includeClassHours?: boolean;
  onUpsertLog: (log: DailyStudyLog) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

interface DayCell {
  num: number; // 1..218
  date: string; // YYYY-MM-DD
  hours: number;
  selfHours: number;
  classHours: number;
  state: 'hit' | 'target' | 'missed' | 'today' | 'future';
  todayHours?: number;
  milestone?: string;
}

const PHASES = [
  { start: 1, end: 21, en: 'Phase 1 • Habit Lock (Days 1–21)', si: 'අදියර 1 • පුරුද්ද Lock (දින 1–21)', accent: 'text-amber-700 bg-amber-50 border-amber-200' },
  { start: 22, end: 120, en: 'Phase 2 • Rapid & Rebuild (22–120)', si: 'අදියර 2 • Rapid & Rebuild (22–120)', accent: 'text-blue-700 bg-blue-50 border-blue-200' },
  { start: 121, end: 187, en: 'Phase 3 • Paper Surge → Jun 30 (121–187)', si: 'අදියර 3 • Paper Surge → ජූනි 30 (121–187)', accent: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  { start: 188, end: 218, en: 'Phase 4 • July War Zone (188–218)', si: 'අදියර 4 • ජූලි යුද කලාපය (188–218)', accent: 'text-red-700 bg-red-50 border-red-200' },
];

export const Mission218Tracker: React.FC<Mission218TrackerProps> = ({
  language,
  missionStartDate,
  studyLogs,
  recoveryThresholdHours,
  dailyTargetHours,
  includeClassHours = true,
  onUpsertLog,
  onShowToast,
}) => {
  const [showFullMap, setShowFullMap] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<DayCell | null>(null);
  const [editMathsSelf, setEditMathsSelf] = useState('0');
  const [editPhysicsSelf, setEditPhysicsSelf] = useState('0');
  const [editChemSelf, setEditChemSelf] = useState('0');
  const [editMathsCls, setEditMathsCls] = useState('0');
  const [editPhysicsCls, setEditPhysicsCls] = useState('0');
  const [editChemCls, setEditChemCls] = useState('0');

  // Local 24h midnight rollover clock — updates every second and refreshes immediately on resume
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const midnight = getLocalMidnightCountdown(now);

  // Exact Day 1..218 aligned to local midnight
  const { days, currentDayNum, hitCount, missedCount, futureCount } = useMemo(() => {
    const logMap = new Map(studyLogs.map((l) => [l.date, l]));
    const rawDayIdx = daysBetweenLocal(missionStartDate, localToday) + 1;
    const clampedToday = Math.max(1, Math.min(TOTAL_MISSION_DAYS, rawDayIdx));
    const list: DayCell[] = [];
    let hits = 0;
    let missed = 0;
    let future = 0;

    for (let i = 0; i < TOTAL_MISSION_DAYS; i++) {
      const num = i + 1;
      const date = addDaysISO(missionStartDate, i);
      const l = logMap.get(date);
      const br = getLogBreakdown(l);
      const eff = getEffectiveHours(l, includeClassHours);

      let state: DayCell['state'];
      if (date === localToday) {
        state = 'today';
        if (eff >= recoveryThresholdHours) hits++;
      } else if (date < localToday) {
        if (eff >= dailyTargetHours) {
          state = 'target';
          hits++;
        } else if (eff >= recoveryThresholdHours) {
          state = 'hit';
          hits++;
        } else {
          state = 'missed';
          missed++;
        }
      } else {
        state = 'future';
        future++;
      }

      const milestone =
        num === 21
          ? language === 'en' ? 'Habit Lock' : 'පුරුද්ද Lock'
          : num === SYLLABUS_MILESTONE_DAY
            ? 'Jun 30'
            : num === TOTAL_MISSION_DAYS
              ? 'Exam Eve'
              : undefined;

      list.push({
        num,
        date,
        hours: eff,
        selfHours: br.totalSelf,
        classHours: br.totalClass,
        state,
        todayHours: date === localToday ? eff : undefined,
        milestone,
      });
    }

    return { days: list, currentDayNum: clampedToday, hitCount: hits, missedCount: missed, futureCount: future };
  }, [studyLogs, missionStartDate, localToday, recoveryThresholdHours, dailyTargetHours, includeClassHours, language]);

  // Compact window centered around today (28 days: 4 neat rows of 7!)
  const windowDays = useMemo(() => {
    const startIdx = Math.max(0, Math.min(TOTAL_MISSION_DAYS - 28, Math.floor((currentDayNum - 1) / 7) * 7 - 7));
    return days.slice(startIdx, startIdx + 28);
  }, [days, currentDayNum]);

  const progressPct = Math.round(((currentDayNum - 1) / TOTAL_MISSION_DAYS) * 100);
  const todayCell = days.find((d) => d.date === localToday);
  const todayHit = (todayCell?.hours ?? 0) >= recoveryThresholdHours;

  const openDayEditor = (cell: DayCell) => {
    const br = getLogBreakdown(studyLogs.find((l) => l.date === cell.date));
    setEditMathsSelf(String(br.mathsSelf));
    setEditPhysicsSelf(String(br.physicsSelf));
    setEditChemSelf(String(br.chemSelf));
    setEditMathsCls(String(br.mathsClass));
    setEditPhysicsCls(String(br.physicsClass));
    setEditChemCls(String(br.chemClass));
    setSelectedDay(cell);
  };

  const handleSaveDayEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay) return;
    const ms = Math.max(0, Number(editMathsSelf) || 0);
    const ps = Math.max(0, Number(editPhysicsSelf) || 0);
    const cs = Math.max(0, Number(editChemSelf) || 0);
    const mc = Math.max(0, Number(editMathsCls) || 0);
    const pc = Math.max(0, Number(editPhysicsCls) || 0);
    const cc = Math.max(0, Number(editChemCls) || 0);
    const selfSum = Number((ms + ps + cs).toFixed(1));
    const classSum = Number((mc + pc + cc).toFixed(1));
    const eff = includeClassHours ? selfSum + classSum : selfSum;
    const existing = studyLogs.find((l) => l.date === selectedDay.date);
    onUpsertLog({
      date: selectedDay.date,
      mathsSelfHours: ms,
      mathsClassHours: mc,
      physicsSelfHours: ps,
      physicsClassHours: pc,
      chemistrySelfHours: cs,
      chemistryClassHours: cc,
      mathsHours: Number((ms + mc).toFixed(1)),
      physicsHours: Number((ps + pc).toFixed(1)),
      chemistryHours: Number((cs + cc).toFixed(1)),
      selfHours: selfSum,
      classHours: classSum,
      classVideoLogs: existing?.classVideoLogs ?? [],
      plannedHours: dailyTargetHours,
      wastedHours: existing?.wastedHours ?? 0,
      mood: existing?.mood ?? 7,
      note: existing?.note,
    });
    onShowToast(
      language === 'en'
        ? `Day ${selectedDay.num}: Self ${selfSum}h • Class ${classSum}h`
        : `දිනය ${selectedDay.num}: තනියම ${selfSum}h • පන්ති ${classSum}h`,
      eff < recoveryThresholdHours && selectedDay.date < localToday ? 'warn' : 'info',
    );
    setSelectedDay(null);
  };

  const renderTile = (d: DayCell, compact = false) => {
    const base = compact
      ? 'aspect-square rounded-lg text-[10px] font-extrabold'
      : 'aspect-square rounded-xl text-xs font-extrabold';

    let colorCls = 'bg-[#F1F5F9] text-slate-400 border border-transparent';
    if (d.state === 'target') {
      colorCls = 'bg-emerald-500 text-white border border-emerald-600 shadow-[0_3px_10px_rgba(16,185,129,0.28)]';
    } else if (d.state === 'hit') {
      colorCls = 'bg-[#2563EB] text-white border border-blue-600 shadow-[0_3px_10px_rgba(37,99,235,0.25)]';
    } else if (d.state === 'missed') {
      colorCls = 'bg-[#DC2626] text-white border border-red-700 shadow-[0_3px_10px_rgba(220,38,38,0.32)]';
    } else if (d.state === 'today') {
      colorCls = todayHit
        ? 'bg-emerald-500 text-white ring-2 ring-offset-2 ring-emerald-500 shadow-md'
        : 'bg-white text-[#2563EB] border-2 border-[#2563EB] ring-2 ring-blue-200 animate-pulse';
    } else if (d.milestone) {
      colorCls = 'bg-indigo-50 text-indigo-700 border border-indigo-200';
    }

    return (
      <button
        key={d.date}
        type="button"
        onClick={() => openDayEditor(d)}
        title={`Day ${d.num} • ${d.date} • ${d.hours}h`}
        className={`relative flex items-center justify-center tabular-nums transition-transform active:scale-90 ${base} ${colorCls}`}
      >
        <span>{d.num}</span>
        {d.state === 'today' && !compact && (
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-white" />
        )}
        {d.milestone && d.state !== 'today' && !compact && (
          <span className="absolute -bottom-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
        )}
      </button>
    );
  };

  return (
    <section className="apex-card rounded-3xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-extrabold text-slate-900">
              {language === 'en' ? 'Mission 218 Tracker' : 'දින 218 මෙහෙයුම'}
            </h3>
            <span className="apex-pill bg-[#EFF6FF] text-[#2563EB] border border-blue-200 whitespace-nowrap shrink-0">
              {language === 'en' ? `DAY ${currentDayNum} / 218` : `දින ${currentDayNum} / 218`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
            <Clock className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span className="font-mono font-bold text-slate-700 tabular-nums">{midnight.label}</span>
            <span>
              {language === 'en' ? 'left today (local 24h rollover)' : 'අද ඉවර වෙන්න ඉතිරියි (Local Time)'}
            </span>
          </p>
        </div>

        <button
          onClick={() => setShowFullMap((v) => !v)}
          className="apex-pill bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 whitespace-nowrap shrink-0"
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          {showFullMap
            ? language === 'en' ? 'Compact' : 'කෙටි'
            : language === 'en' ? 'All 218' : 'සියල්ල 218'}
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-blue-50 border border-blue-100 px-3 py-2 text-center">
          <p className="text-lg font-extrabold text-[#2563EB] tabular-nums leading-tight">{hitCount}</p>
          <p className="text-[10px] font-bold text-blue-700 uppercase">
            {language === 'en' ? 'Done' : 'සම්පූර්ණ'}
          </p>
        </div>
        <div className={`rounded-2xl px-3 py-2 text-center border ${missedCount > 0 ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'}`}>
          <p className={`text-lg font-extrabold tabular-nums leading-tight ${missedCount > 0 ? 'text-[#DC2626]' : 'text-slate-600'}`}>
            {missedCount}
          </p>
          <p className={`text-[10px] font-bold uppercase ${missedCount > 0 ? 'text-red-700' : 'text-slate-500'}`}>
            {language === 'en' ? 'Missed (Red)' : 'මග හැරුණු (රතු)'}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
          <p className="text-lg font-extrabold text-slate-800 tabular-nums leading-tight">{futureCount}</p>
          <p className="text-[10px] font-bold text-slate-500 uppercase">
            {language === 'en' ? 'Remaining' : 'ඉතිරි දින'}
          </p>
        </div>
      </div>

      {/* Overall progress bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
          <span>
            {language === 'en' ? `Day 1: ${missionStartDate}` : `ආරම්භය: ${missionStartDate}`}
          </span>
          <span className="font-bold text-slate-700">{progressPct}% elapsed • Aug 1, 2027</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
          <div
            className="h-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${Math.min(100, (hitCount / TOTAL_MISSION_DAYS) * 100)}%` }}
          />
          <div
            className="h-full bg-[#DC2626] transition-all duration-300"
            style={{ width: `${Math.min(100, (missedCount / TOTAL_MISSION_DAYS) * 100)}%` }}
          />
        </div>
      </div>

      {/* Missed warning callout */}
      {missedCount > 0 && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
          <p className="text-[11px] font-bold text-red-800 leading-snug">
            {language === 'en'
              ? `${missedCount} missed red day(s)! You cannot rewind time — protect Day ${currentDayNum} TODAY so no more turn red.`
              : `දින ${missedCount}ක් රතු වෙලා තියෙනවා! ගිය දවස් ආපහු එන්නේ නෑ — අද (දින ${currentDayNum}) අනිවාර්යයෙන්ම නිල්/කොළ කරන්න!`}
          </p>
        </div>
      )}

      {/* Grid View: Compact 28-Day Window OR Full 1–218 Phased Map */}
      {!showFullMap ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
            <span className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              {language === 'en'
                ? `Days ${windowDays[0]?.num}–${windowDays[windowDays.length - 1]?.num} (Tap any day to log/edit)`
                : `දින ${windowDays[0]?.num}–${windowDays[windowDays.length - 1]?.num} (ඕනෑම දිනයක් ඔබන්න)`}
            </span>
            <button
              onClick={() => setShowFullMap(true)}
              className="text-[#2563EB] font-bold inline-flex items-center gap-0.5"
            >
              {language === 'en' ? 'Full 1–218' : '1–218'} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {windowDays.map((d) => renderTile(d, false))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {PHASES.map((ph) => {
            const slice = days.slice(ph.start - 1, ph.end);
            return (
              <div key={ph.start} className="space-y-2">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${ph.accent}`}>
                  <Sparkles className="w-3 h-3" />
                  {language === 'en' ? ph.en : ph.si}
                </div>
                <div className="grid grid-cols-10 sm:grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5">
                  {slice.map((d) => renderTile(d, true))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100">
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> ≥{dailyTargetHours}h</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#2563EB]" /> ≥{recoveryThresholdHours}h</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#DC2626]" /> {language === 'en' ? 'Missed' : 'මග හැරුණු'}</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded border-2 border-[#2563EB] bg-white" /> {language === 'en' ? 'Today' : 'අද'}</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#F1F5F9]" /> {language === 'en' ? 'Next' : 'ඉදිරියට'}</span>
      </div>

      {/* Tap-to-Edit Day Modal (portaled to body for true full-screen native bottom sheet) */}
      {selectedDay && createPortal(
        <div
          className="backdrop-enter fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
          onClick={() => setSelectedDay(null)}
        >
          <form
            onSubmit={handleSaveDayEdit}
            onClick={(e) => e.stopPropagation()}
            className="sheet-enter w-full sm:max-w-sm max-h-[90dvh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-slate-200 shadow-2xl px-5 pt-2 sm:pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-4"
          >
            <div className="sheet-handle sm:hidden" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#2563EB]" />
                  <h4 className="text-base font-extrabold text-slate-900">
                    {language === 'en' ? `Day ${selectedDay.num} of 218` : `දිනය ${selectedDay.num} / 218`}
                  </h4>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedDay.date}
                  {selectedDay.date === localToday
                    ? language === 'en' ? ' • TODAY (Local Time)' : ' • අද (Local Time)'
                    : selectedDay.state === 'missed'
                      ? language === 'en' ? ' • MISSED (RED)' : ' • මග හැරුණු දිනය (රතු)'
                      : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedDay.milestone && (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800">
                ★ {selectedDay.milestone}
              </div>
            )}

            <div className="space-y-2.5 text-xs">
              <p className="font-extrabold text-emerald-700">
                {language === 'en' ? 'Self-Study Hours' : 'තනියම පාඩම් (Self)'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-amber-700">Maths</span>
                  <input type="number" step="0.25" min="0" max="16" value={editMathsSelf} onChange={(e) => setEditMathsSelf(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-blue-700">Physics</span>
                  <input type="number" step="0.25" min="0" max="16" value={editPhysicsSelf} onChange={(e) => setEditPhysicsSelf(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-emerald-700">Chem</span>
                  <input type="number" step="0.25" min="0" max="16" value={editChemSelf} onChange={(e) => setEditChemSelf(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
              </div>
              <p className="font-extrabold text-indigo-700 pt-1">
                {language === 'en' ? 'Class / Video Hours' : 'පන්ති / වීඩියෝ (Class)'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-amber-700">Maths</span>
                  <input type="number" step="0.25" min="0" max="16" value={editMathsCls} onChange={(e) => setEditMathsCls(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-blue-700">Physics</span>
                  <input type="number" step="0.25" min="0" max="16" value={editPhysicsCls} onChange={(e) => setEditPhysicsCls(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-emerald-700">Chem</span>
                  <input type="number" step="0.25" min="0" max="16" value={editChemCls} onChange={(e) => setEditChemCls(e.target.value)} className="apex-input w-full px-2.5 py-2" />
                </label>
              </div>
            </div>

            <div className="flex gap-2">
              <button type="submit" className="apex-btn-primary flex-1 py-3 text-sm">
                <CheckCircle2 className="w-4 h-4" />
                {language === 'en' ? 'Save Day Hours' : 'පැය සුරකින්න'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="apex-btn-outline px-4 py-3 text-sm"
              >
                {language === 'en' ? 'Close' : 'වසන්න'}
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </section>
  );
};
