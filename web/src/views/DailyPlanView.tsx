import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Flame,
  Clock,
  Sparkles,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Stars,
  RefreshCw,
} from 'lucide-react';
import type {
  AppState,
  DailyPlanItem,
  DailyPlanSlot,
  DailyPlanState,
  Subject,
} from '../types';
import { SUBJECT_META } from '../i18n';
import { addDaysISO, todayISO, uid } from '../db';
import { hapticTick } from '../bridge';

interface DailyPlanViewProps {
  state: AppState;
  onUpdateDailyPlan: (next: DailyPlanState) => void;
  onPushChitToPlan?: () => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

const SLOTS: Array<{
  id: DailyPlanSlot;
  en: string;
  si: string;
  time: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'morning', en: 'Morning', si: 'උදෑසන', time: '04:00 – 08:00', icon: Sunrise },
  { id: 'day', en: 'Day', si: 'දිවා', time: '08:00 – 13:00', icon: Sun },
  { id: 'afternoon', en: 'Afternoon', si: 'සවස', time: '13:00 – 18:00', icon: Sunset },
  { id: 'night', en: 'Night', si: 'රාත්‍රී', time: '18:00 – 00:00', icon: Moon },
  { id: 'late', en: 'Late Night', si: 'මැදියම් රෑ', time: '00:00 – 04:00', icon: Stars },
];

const DURATION_PRESETS = [0.5, 1, 1.5, 2, 3, 4];
const TARGET_PRESETS = [12, 16, 18, 20, 22, 24];

function subjectBadge(sub: Subject | 'general', lang: 'en' | 'si') {
  if (sub === 'general') {
    return {
      label: lang === 'en' ? 'General' : 'පොදු',
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
    };
  }
  const m = SUBJECT_META[sub];
  return {
    label: lang === 'en' ? m.shortEn : m.shortSi,
    cls: `${m.bgClass} ${m.textClass} ${m.borderClass}`,
  };
}

export const DailyPlanView: React.FC<DailyPlanViewProps> = ({
  state,
  onUpdateDailyPlan,
  onShowToast,
}) => {
  const { settings, dailyPlan, chits } = state;
  const lang = settings.language;
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);

  const [dayTab, setDayTab] = useState<'today' | 'tomorrow'>('today');
  const [text, setText] = useState('');
  const [subject, setSubject] = useState<Subject | 'general'>('physics');
  const [slot, setSlot] = useState<DailyPlanSlot>('morning');
  const [hours, setHours] = useState<number>(2);
  const [mustFinish, setMustFinish] = useState(true);
  const [showForm, setShowForm] = useState(true);

  const tasks = dayTab === 'today' ? dailyPlan.todayTasks : dailyPlan.tomorrowTasks;
  const target = dailyPlan.targetHours || 20;

  const stats = useMemo(() => {
    const planned = Number(tasks.reduce((sum, t) => sum + (Number(t.hours) || 0), 0).toFixed(1));
    const completed = Number(
      tasks.filter((t) => t.done).reduce((sum, t) => sum + (Number(t.hours) || 0), 0).toFixed(1),
    );
    const remaining = Number(Math.max(0, planned - completed).toFixed(1));
    const mustPending = tasks.filter((t) => t.mustFinish && !t.done).length;
    const pct = Math.min(100, Math.round((completed / Math.max(1, target)) * 100));
    const plannedPct = Math.min(100, Math.round((planned / Math.max(1, target)) * 100));
    return { planned, completed, remaining, mustPending, pct, plannedPct };
  }, [tasks, target]);

  const setList = (nextList: DailyPlanItem[]) => {
    onUpdateDailyPlan({
      ...dailyPlan,
      todayDate: today,
      tomorrowDate: tomorrow,
      ...(dayTab === 'today' ? { todayTasks: nextList } : { tomorrowTasks: nextList }),
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    const safeHours = Math.min(12, Math.max(0.25, Number(hours) || 1));
    const item: DailyPlanItem = {
      id: uid('dp'),
      text: cleaned,
      subject,
      hours: safeHours,
      slot,
      mustFinish,
      done: false,
      createdAt: today,
    };
    setList([...tasks, item]);
    setText('');
    hapticTick();
    onShowToast(
      lang === 'en'
        ? `Added to ${dayTab === 'today' ? 'Today' : 'Tomorrow'} (${safeHours}h)`
        : `${dayTab === 'today' ? 'අද' : 'හෙට'} සැලසුමට එක් කළා (${safeHours}h)`,
    );
  };

  const handleToggle = (id: string) => {
    hapticTick();
    setList(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const handleDelete = (id: string) => {
    setList(tasks.filter((t) => t.id !== id));
  };

  const handleMoveDay = (item: DailyPlanItem) => {
    hapticTick();
    if (dayTab === 'today') {
      onUpdateDailyPlan({
        ...dailyPlan,
        todayTasks: dailyPlan.todayTasks.filter((t) => t.id !== item.id),
        tomorrowTasks: [...dailyPlan.tomorrowTasks, { ...item, done: false }],
      });
      onShowToast(lang === 'en' ? 'Moved to Tomorrow!' : 'හෙට සැලසුමට ගෙන ගියා!');
    } else {
      onUpdateDailyPlan({
        ...dailyPlan,
        tomorrowTasks: dailyPlan.tomorrowTasks.filter((t) => t.id !== item.id),
        todayTasks: [...dailyPlan.todayTasks, item],
      });
      onShowToast(lang === 'en' ? 'Moved to Today!' : 'අද සැලසුමට ගෙන ගියා!');
    }
  };

  const handleStartNewDay = () => {
    const unfinishedToday = dailyPlan.todayTasks.filter((t) => !t.done);
    const nextToday = [
      ...unfinishedToday.map((t) => ({ ...t })),
      ...dailyPlan.tomorrowTasks.map((t) => ({ ...t, done: false })),
    ];
    onUpdateDailyPlan({
      ...dailyPlan,
      todayDate: today,
      tomorrowDate: tomorrow,
      todayTasks: nextToday,
      tomorrowTasks: [],
      deskReady: false,
    });
    setDayTab('today');
    hapticTick();
    onShowToast(
      lang === 'en'
        ? `Started new day! (${nextToday.length} tasks queued)`
        : `අලුත් දවස ආරම්භ කළා! (කාර්යයන් ${nextToday.length})`,
    );
  };

  const handleAutoFill20h = () => {
    const template: DailyPlanItem[] = [
      { id: uid('dp'), text: 'Combined Maths — Deep Work Past Paper Essays', subject: 'maths', hours: 4, slot: 'morning', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Physics — High-Weightage Theory & Structured Qs', subject: 'physics', hours: 3, slot: 'day', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Chemistry — Bonding / Inorganic / Organic Drill', subject: 'chemistry', hours: 3, slot: 'day', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Physics — Timed MCQ Paper + Vivarana Review', subject: 'physics', hours: 3, slot: 'afternoon', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Combined Maths — Applied / Pure Part A Drills', subject: 'maths', hours: 2.5, slot: 'night', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Chemistry — Past Paper Full Essay & Energetics', subject: 'chemistry', hours: 2.5, slot: 'night', mustFinish: true, done: false, createdAt: today },
      { id: uid('dp'), text: 'Recall Chits + Mistake Vault Re-Attempt + Tomorrow Prep', subject: 'general', hours: 2, slot: 'late', mustFinish: true, done: false, createdAt: today },
    ];
    onUpdateDailyPlan({
      ...dailyPlan,
      targetHours: Math.max(20, dailyPlan.targetHours),
      ...(dayTab === 'today'
        ? { todayTasks: [...dailyPlan.todayTasks, ...template] }
        : { tomorrowTasks: [...dailyPlan.tomorrowTasks, ...template] }),
    });
    hapticTick();
    onShowToast(
      lang === 'en' ? 'Added balanced 20h power plan!' : 'පැය 20 සමබර සැලසුම එක් කළා!',
    );
  };

  const handlePullDueChits = () => {
    const due = chits.filter((c) => !c.completed && c.dueDate <= today);
    if (due.length === 0) {
      onShowToast(lang === 'en' ? 'No due recall chits today!' : 'අද Recall චිට් කිසිවක් නැත.');
      return;
    }
    const existingTexts = new Set(tasks.map((t) => t.text));
    const added: DailyPlanItem[] = due
      .filter((c) => !existingTexts.has(c.text))
      .slice(0, 4)
      .map((c) => ({
        id: uid('dp'),
        text: c.text,
        subject: c.subject,
        hours: 0.5,
        slot: 'late',
        mustFinish: false,
        done: false,
        createdAt: today,
      }));
    if (added.length === 0) {
      onShowToast(lang === 'en' ? 'Due chits already in plan!' : 'ඒවා දැනටමත් සැලසුමේ ඇත.');
      return;
    }
    setList([...tasks, ...added]);
    onShowToast(`Imported ${added.length} recall chit(s)!`);
  };

  const groupedBySlot = useMemo(() => {
    return SLOTS.map((s) => ({
      ...s,
      items: tasks.filter((t) => t.slot === s.id),
      slotHours: Number(
        tasks
          .filter((t) => t.slot === s.id)
          .reduce((acc, t) => acc + (Number(t.hours) || 0), 0)
          .toFixed(1),
      ),
    }));
  }, [tasks]);

  const hit20 = stats.completed >= 20;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {lang === 'en' ? 'Daily Plan' : 'දෛනික සැලසුම'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'en'
              ? 'Lock Today & Tomorrow • 20h+ Mission Mode'
              : 'අද සහ හෙට කළ යුතු දේ • පැය 20+ මෙහෙයුම'}
          </p>
        </div>
        <span
          className={`apex-pill px-3 py-1.5 text-xs border whitespace-nowrap shrink-0 tabular-nums ${
            hit20
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-[#EFF6FF] text-[#2563EB] border-blue-100'
          }`}
        >
          {stats.completed}h / {target}h
        </span>
      </div>

      {/* Today / Tomorrow Segmented Switcher */}
      <div className="p-1 rounded-2xl bg-[#EEF2F7] grid grid-cols-2 gap-1">
        <button
          onClick={() => setDayTab('today')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            dayTab === 'today' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          <span>{lang === 'en' ? 'Today' : 'අද'}</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-50 text-[#2563EB] font-extrabold">
            {dailyPlan.todayTasks.filter((t) => !t.done).length}
          </span>
        </button>
        <button
          onClick={() => setDayTab('tomorrow')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
            dayTab === 'tomorrow' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          <span>{lang === 'en' ? 'Tomorrow' : 'හෙට'}</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-50 text-amber-700 font-extrabold">
            {dailyPlan.tomorrowTasks.length}
          </span>
        </button>
      </div>

      {/* 20h+ Daily Power Budget Card */}
      <section
        className={`rounded-3xl p-4 sm:p-5 border space-y-3.5 ${
          hit20
            ? 'bg-emerald-50/70 border-emerald-200'
            : 'apex-card'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className={`w-5 h-5 ${hit20 ? 'text-emerald-600' : 'text-amber-500'}`} />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {hit20
                  ? lang === 'en' ? '20h+ BEAST DAY ACHIEVED!' : 'පැය 20+ ඉලක්කය සම්පූර්ණයි!'
                  : lang === 'en' ? '20h+ Daily Time Budget' : 'පැය 20+ දෛනික කාල ඉලක්කය'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {dayTab === 'today' ? today : tomorrow} • {lang === 'en' ? `Planned ${stats.planned}h` : `සැලසුම් කළේ ${stats.planned}h`}
              </p>
            </div>
          </div>
          <span className="text-lg font-black text-[#2563EB] tabular-nums">{stats.pct}%</span>
        </div>

        {/* Layered Progress Bar (Planned light blue, Completed royal blue/emerald) */}
        <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden relative">
          <div
            className="absolute inset-y-0 left-0 bg-blue-200 rounded-full transition-all duration-300"
            style={{ width: `${stats.plannedPct}%` }}
          />
          <div
            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-300 ${
              hit20 ? 'bg-emerald-500' : 'bg-[#2563EB]'
            }`}
            style={{ width: `${stats.pct}%` }}
          />
        </div>

        {stats.planned > 24 && (
          <p className="text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
            {lang === 'en'
              ? `Note: ${stats.planned}h planned exceeds 24 hours in a day — prioritize Must Finish tasks!`
              : `සැලකිය යුතුයි: දවසකට පැය 24ට වඩා (${stats.planned}h) දාලා තියෙනවා — අත්‍යවශ්‍ය ඒවා මුලින් කරන්න!`}
          </p>
        )}

        {/* Quick Stats Row */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-slate-50 border border-slate-100 py-2 px-1">
            <p className="text-[10px] font-semibold text-slate-400">{lang === 'en' ? 'Done' : 'අවසන්'}</p>
            <p className="text-base font-extrabold text-emerald-600 tabular-nums">{stats.completed}h</p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-100 py-2 px-1">
            <p className="text-[10px] font-semibold text-slate-400">{lang === 'en' ? 'Remaining' : 'ඉතිරි'}</p>
            <p className="text-base font-extrabold text-slate-900 tabular-nums">{stats.remaining}h</p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-100 py-2 px-1">
            <p className="text-[10px] font-semibold text-slate-400">{lang === 'en' ? 'Must Finish' : 'අනිවාර්ය'}</p>
            <p className="text-base font-extrabold text-rose-600 tabular-nums">{stats.mustPending}</p>
          </div>
        </div>

        {/* Target Hours Quick Picker (up to 24h) */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
            {lang === 'en' ? 'Daily Goal:' : 'ඉලක්කය:'}
          </span>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {TARGET_PRESETS.map((h) => (
              <button
                key={h}
                onClick={() => onUpdateDailyPlan({ ...dailyPlan, targetHours: h })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition-all ${
                  target === h
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Action Buttons */}
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        <button
          onClick={() => setShowForm((v) => !v)}
          className="apex-btn-primary text-xs py-2 px-3.5 rounded-full whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> {lang === 'en' ? 'Add Task' : 'කාර්යයක් එක් කරන්න'}
        </button>
        <button
          onClick={handleAutoFill20h}
          className="apex-btn-soft text-xs py-2 px-3.5 rounded-full whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" /> {lang === 'en' ? '20h Template' : 'පැය 20 සැලැස්මක්'}
        </button>
        <button
          onClick={handlePullDueChits}
          className="apex-btn-outline text-xs py-2 px-3.5 rounded-full whitespace-nowrap shrink-0"
        >
          <Clock className="w-3.5 h-3.5 text-purple-600" /> {lang === 'en' ? 'Pull Chits' : 'චිට් ගන්න'}
        </button>
        {dailyPlan.tomorrowTasks.length > 0 && (
          <button
            onClick={handleStartNewDay}
            className="apex-btn-outline text-xs py-2 px-3.5 rounded-full whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'en' ? 'Start New Day' : 'අලුත් දවසක්'}
          </button>
        )}
      </div>

      {/* Add Task Form */}
      {showForm && (
        <form onSubmit={handleAdd} className="apex-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
              {dayTab === 'today'
                ? lang === 'en' ? 'Add to Today’s Must-Finish List' : 'අද ඉවර කරන්න ඕනි දෙයක්'
                : lang === 'en' ? 'Plan for Tomorrow' : 'හෙට ඉවර කරන්න ඕනි දෙයක්'}
            </h3>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 cursor-pointer">
              <input
                type="checkbox"
                checked={mustFinish}
                onChange={(e) => setMustFinish(e.target.checked)}
                className="accent-rose-600 w-3.5 h-3.5"
              />
              {lang === 'en' ? 'Must Finish' : 'අනිවාර්යයි'}
            </label>
          </div>

          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'e.g. 2019–2021 Mechanics MCQs + Vivarana'
                : 'උදා: 2019–2021 යාන්ත්‍ර විද්‍යාව MCQ + විවරණ'
            }
            className="apex-input w-full text-sm"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value as Subject | 'general')}
              className="apex-input text-xs py-2"
            >
              <option value="maths">{lang === 'en' ? 'Combined Maths' : 'සංයුක්ත ගණිතය'}</option>
              <option value="physics">{lang === 'en' ? 'Physics' : 'භෞතික විද්‍යාව'}</option>
              <option value="chemistry">{lang === 'en' ? 'Chemistry' : 'රසායන විද්‍යාව'}</option>
              <option value="general">{lang === 'en' ? 'General / Recall' : 'පොදු / Recall'}</option>
            </select>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as DailyPlanSlot)}
              className="apex-input text-xs py-2"
            >
              {SLOTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'en' ? `${s.en} (${s.time})` : `${s.si} (${s.time})`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1">
              {lang === 'en' ? 'Hours:' : 'පැය:'}
            </span>
            {DURATION_PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setHours(d)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  hours === d
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {d}h
              </button>
            ))}
            <input
              type="number"
              min={0.25}
              max={12}
              step={0.25}
              value={hours}
              onChange={(e) => setHours(Math.min(12, Math.max(0.25, Number(e.target.value) || 0.5)))}
              className="apex-input w-16 py-1 px-2 text-xs font-bold text-center"
            />
          </div>

          <button type="submit" disabled={!text.trim()} className="apex-btn-primary w-full py-2.5 text-sm">
            <Plus className="w-4 h-4" />
            {dayTab === 'today'
              ? lang === 'en' ? 'Add to Today' : 'අදට එක් කරන්න'
              : lang === 'en' ? 'Add to Tomorrow' : 'හෙටට එක් කරන්න'}
          </button>
        </form>
      )}

      {/* Time-Slot Grouped Tasks */}
      {tasks.length === 0 ? (
        <div className="apex-card rounded-3xl p-6 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">
            {dayTab === 'today'
              ? lang === 'en' ? 'No tasks planned for Today yet' : 'අදට තවම කාර්යයන් දාලා නෑ'
              : lang === 'en' ? 'Nothing planned for Tomorrow yet' : 'හෙටට තවම කාර්යයන් දාලා නෑ'}
          </p>
          <p className="text-xs text-slate-400">
            {lang === 'en'
              ? 'Add tasks above or tap "20h Template" for a fast balanced schedule!'
              : 'ඉහතින් කාර්යයන් දාන්න හෝ "පැය 20 සැලැස්මක්" button එක ඔබන්න!'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedBySlot
            .filter((g) => g.items.length > 0)
            .map((group) => {
              const Icon = group.icon;
              return (
                <section key={group.id} className="apex-card rounded-3xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#2563EB]" />
                      <h4 className="text-xs font-extrabold text-slate-900">
                        {lang === 'en' ? group.en : group.si}{' '}
                        <span className="font-medium text-slate-400">({group.time})</span>
                      </h4>
                    </div>
                    <span className="text-[11px] font-extrabold text-[#2563EB] tabular-nums">
                      {group.slotHours}h
                    </span>
                  </div>

                  <div className="space-y-2">
                    {group.items.map((item) => {
                      const badge = subjectBadge(item.subject, lang);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-2xl border p-3 flex items-start gap-2.5 transition-all ${
                            item.done
                              ? 'bg-emerald-50/40 border-emerald-100 opacity-75'
                              : 'bg-slate-50/60 border-slate-200/70'
                          }`}
                        >
                          <button
                            onClick={() => handleToggle(item.id)}
                            className={`mt-0.5 shrink-0 ${item.done ? 'text-emerald-600' : 'text-slate-300 hover:text-blue-600'}`}
                          >
                            <CheckCircle2 className="w-5 h-5" />
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-semibold leading-snug ${item.done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                              {item.text}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                                {badge.label}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 tabular-nums">
                                {item.hours}h
                              </span>
                              {item.mustFinish && !item.done && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600">
                                  {lang === 'en' ? 'MUST' : 'අනිවාර්යයි'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              onClick={() => handleMoveDay(item)}
                              title={dayTab === 'today' ? 'Move to Tomorrow' : 'Move to Today'}
                              className="p-1.5 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50"
                            >
                              {dayTab === 'today' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
        </div>
      )}

      {/* Desk & Next-Day Materials Ready Toggle */}
      <button
        onClick={() => {
          hapticTick();
          onUpdateDailyPlan({ ...dailyPlan, deskReady: !dailyPlan.deskReady });
        }}
        className={`w-full rounded-2xl p-3.5 border flex items-center justify-between transition-all ${
          dailyPlan.deskReady
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        <span className="text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className={`w-4.5 h-4.5 ${dailyPlan.deskReady ? 'text-emerald-600' : 'text-slate-300'}`} />
          {lang === 'en'
            ? 'Desk & Next-Day Books Ready for Tomorrow'
            : 'හෙට වැඩ කරන්න මේසය සහ පොත් සූදානම්'}
        </span>
        <span className="text-[11px] font-extrabold">
          {dailyPlan.deskReady ? 'READY ✓' : 'Tap'}
        </span>
      </button>
    </div>
  );
};
