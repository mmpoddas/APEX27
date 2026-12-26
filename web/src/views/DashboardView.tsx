import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Check,
  PenLine,
  Layers,
  ShieldAlert,
  CheckCircle2,
  Trash2,
  GraduationCap,
  ChevronRight,
  Video,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import type { AppState, ClassVideoEntry, DailyStudyLog, DistractionRule, Subject } from '../types';
import { tr } from '../i18n';
import { addDaysISO, daysUntil, getEffectiveHours, getLogBreakdown, todayISO, uid } from '../db';
import { Mission218Tracker } from '../components/Mission218Tracker';
import { TEACHER_PLAYBOOK } from '../data/teacherPlaybook';

interface DashboardViewProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<AppState['settings']>) => void;
  onUpsertLog: (log: DailyStudyLog) => void;
  onUpdateDistractions: (rules: DistractionRule[]) => void;
  onOpenUrgency: () => void;
  onOpenPlaybook: () => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onUpdateSettings,
  onUpsertLog,
  onUpdateDistractions,
  onOpenUrgency,
  onOpenPlaybook,
  onShowToast,
}) => {
  const { settings, studyLogs, distractions, syllabus } = state;
  const lang = settings.language;
  const today = todayISO();
  const yesterday = addDaysISO(today, -1);

  const [editingVow, setEditingVow] = useState(false);
  const [vowDraft, setVowDraft] = useState(settings.personalVow);
  const [showLogForm, setShowLogForm] = useState(false);
  const [showContract, setShowContract] = useState(false);

  const todayLog = studyLogs.find((l) => l.date === today);
  const todayBreakdown = getLogBreakdown(todayLog);
  const includeClass = settings.streakCountsClassHours !== false;

  const [selfMaths, setSelfMaths] = useState(String(todayBreakdown.mathsSelf));
  const [selfPhysics, setSelfPhysics] = useState(String(todayBreakdown.physicsSelf));
  const [selfChem, setSelfChem] = useState(String(todayBreakdown.chemSelf));
  const [classMaths, setClassMaths] = useState(String(todayBreakdown.mathsClass));
  const [classPhysics, setClassPhysics] = useState(String(todayBreakdown.physicsClass));
  const [classChem, setClassChem] = useState(String(todayBreakdown.chemClass));
  const [videoLogs, setVideoLogs] = useState<ClassVideoEntry[]>(todayLog?.classVideoLogs ?? []);
  const [vidSubject, setVidSubject] = useState<Subject>('physics');
  const [vidTitle, setVidTitle] = useState('');
  const [vidHours, setVidHours] = useState('1.5');
  const [logWasted, setLogWasted] = useState(String(todayLog?.wastedHours ?? 0));
  const [logMood, setLogMood] = useState(todayLog?.mood ?? 7);

  const openLogEditor = () => {
    const b = getLogBreakdown(todayLog);
    setSelfMaths(String(b.mathsSelf));
    setSelfPhysics(String(b.physicsSelf));
    setSelfChem(String(b.chemSelf));
    setClassMaths(String(b.mathsClass));
    setClassPhysics(String(b.physicsClass));
    setClassChem(String(b.chemClass));
    setVideoLogs(todayLog?.classVideoLogs ?? []);
    setLogWasted(String(todayLog?.wastedHours ?? 0));
    setLogMood(todayLog?.mood ?? 7);
    setShowLogForm(true);
  };

  const [newRuleDist, setNewRuleDist] = useState('');
  const [newRuleCounter, setNewRuleCounter] = useState('');

  const daysToSyllabus = daysUntil('2027-06-30');
  const daysToExam = daysUntil('2027-08-01');

  const yesterdayLog = studyLogs.find((l) => l.date === yesterday);
  const yesterdayEffective = getEffectiveHours(yesterdayLog, includeClass);
  const beastModeActive =
    studyLogs.length > 0 && yesterdayEffective < settings.recoveryThresholdHours;

  const playbookTotal = useMemo(
    () => TEACHER_PLAYBOOK.reduce((acc, c) => acc + c.rules.length, 0),
    [],
  );
  const playbookDone = useMemo(() => {
    const set = new Set(settings.teacherChecklist || []);
    return TEACHER_PLAYBOOK.reduce((acc, c) => acc + c.rules.filter((r) => set.has(r.id)).length, 0);
  }, [settings.teacherChecklist]);

  const weeklyBalance = useMemo(() => {
    const cutoff = addDaysISO(today, -6);
    const recent = studyLogs.filter((l) => l.date >= cutoff);
    let mSelf = 0; let mCls = 0;
    let pSelf = 0; let pCls = 0;
    let cSelf = 0; let cCls = 0;
    for (const l of recent) {
      const b = getLogBreakdown(l);
      mSelf += b.mathsSelf; mCls += b.mathsClass;
      pSelf += b.physicsSelf; pCls += b.physicsClass;
      cSelf += b.chemSelf; cCls += b.chemClass;
    }
    const m = mSelf + mCls;
    const p = pSelf + pCls;
    const c = cSelf + cCls;
    const total = m + p + c;
    const totalSelf = mSelf + pSelf + cSelf;
    const totalClass = mCls + pCls + cCls;
    const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
    const rows: Array<{
      key: Subject;
      hours: number;
      selfHours: number;
      classHours: number;
      pct: number;
      selfPct: number;
      classPct: number;
      color: string;
      softColor: string;
      name: string;
    }> = [
      { key: 'maths', hours: Number(m.toFixed(1)), selfHours: Number(mSelf.toFixed(1)), classHours: Number(mCls.toFixed(1)), pct: pct(m), selfPct: pct(mSelf), classPct: pct(mCls), color: '#F59E0B', softColor: '#FDE68A', name: lang === 'en' ? 'Combined Maths' : 'සංයුක්ත ගණිතය' },
      { key: 'physics', hours: Number(p.toFixed(1)), selfHours: Number(pSelf.toFixed(1)), classHours: Number(pCls.toFixed(1)), pct: pct(p), selfPct: pct(pSelf), classPct: pct(pCls), color: '#2563EB', softColor: '#BFDBFE', name: lang === 'en' ? 'Physics' : 'භෞතික විද්‍යාව' },
      { key: 'chemistry', hours: Number(c.toFixed(1)), selfHours: Number(cSelf.toFixed(1)), classHours: Number(cCls.toFixed(1)), pct: pct(c), selfPct: pct(cSelf), classPct: pct(cCls), color: '#10B981', softColor: '#A7F3D0', name: lang === 'en' ? 'Chemistry' : 'රසායන විද්‍යාව' },
    ];
    const imbalanced = total > 0 && rows.some((r) => r.pct < 25);
    return {
      rows,
      total: Number(total.toFixed(1)),
      totalSelf: Number(totalSelf.toFixed(1)),
      totalClass: Number(totalClass.toFixed(1)),
      imbalanced,
    };
  }, [studyLogs, today, lang]);

  const monthlyData = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const mIdx = now.getMonth();
    const daysInMonth = new Date(y, mIdx + 1, 0).getDate();
    const prefix = `${y}-${String(mIdx + 1).padStart(2, '0')}-`;
    const map = new Map(studyLogs.map((l) => [l.date, l]));
    return Array.from({ length: daysInMonth }, (_, i) => {
      const iso = `${prefix}${String(i + 1).padStart(2, '0')}`;
      const log = map.get(iso);
      const b = getLogBreakdown(log);
      return { day: String(i + 1), self: b.totalSelf, cls: b.totalClass, total: b.total };
    });
  }, [studyLogs]);

  const syllabusDone = syllabus.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length;
  const syllabusPct = syllabus.length ? Math.round((syllabusDone / syllabus.length) * 100) : 0;
  const todayTotal = todayBreakdown.total;
  const todaySelf = todayBreakdown.totalSelf;
  const todayClass = todayBreakdown.totalClass;

  const handleAddClassVideo = () => {
    const title = vidTitle.trim();
    const hrs = Math.max(0.25, Math.min(14, Number(vidHours) || 0));
    if (!title || hrs <= 0) return;
    const entry: ClassVideoEntry = { id: uid('vid'), subject: vidSubject, title, hours: hrs };
    setVideoLogs((prev) => [...prev, entry]);
    if (vidSubject === 'maths') setClassMaths((v) => String(Number(((Number(v) || 0) + hrs).toFixed(2))));
    else if (vidSubject === 'physics') setClassPhysics((v) => String(Number(((Number(v) || 0) + hrs).toFixed(2))));
    else setClassChem((v) => String(Number(((Number(v) || 0) + hrs).toFixed(2))));
    setVidTitle('');
  };

  const handleRemoveClassVideo = (entry: ClassVideoEntry) => {
    setVideoLogs((prev) => prev.filter((x) => x.id !== entry.id));
    if (entry.subject === 'maths') setClassMaths((v) => String(Math.max(0, Number(((Number(v) || 0) - entry.hours).toFixed(2)))));
    else if (entry.subject === 'physics') setClassPhysics((v) => String(Math.max(0, Number(((Number(v) || 0) - entry.hours).toFixed(2)))));
    else setClassChem((v) => String(Math.max(0, Number(((Number(v) || 0) - entry.hours).toFixed(2)))));
  };

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = Math.max(0, Number(selfMaths) || 0);
    const ps = Math.max(0, Number(selfPhysics) || 0);
    const cs = Math.max(0, Number(selfChem) || 0);
    const mc = Math.max(0, Number(classMaths) || 0);
    const pc = Math.max(0, Number(classPhysics) || 0);
    const cc = Math.max(0, Number(classChem) || 0);
    const selfSum = Number((ms + ps + cs).toFixed(1));
    const classSum = Number((mc + pc + cc).toFixed(1));
    onUpsertLog({
      date: today,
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
      classVideoLogs: videoLogs,
      plannedHours: settings.dailyTargetHours,
      wastedHours: Math.max(0, Number(logWasted) || 0),
      mood: logMood,
    });
    setShowLogForm(false);
    onShowToast(
      lang === 'en'
        ? `Saved Self ${selfSum}h • Class ${classSum}h!`
        : `තනියම ${selfSum}h • පන්ති/වීඩියෝ ${classSum}h සුරැකුවා!`,
    );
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

  return (
    <div className="space-y-4">
      {/* 1. Soft Coral Reality & Promise Card (Exact Reference Screenshot 3 Style!) */}
      <section className="apex-reality-card rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => onUpdateSettings({ realityCardCollapsed: !settings.realityCardCollapsed })}
            className="flex items-center gap-2 text-left"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
            <h2 className="text-sm font-extrabold text-red-700">
              {tr('realityCardTitle', lang)}
            </h2>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onOpenUrgency}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold whitespace-nowrap shrink-0 shadow-sm active:scale-95 transition-transform"
            >
              <ShieldAlert className="w-3 h-3" />
              {tr('realityCheckBtn', lang)}
            </button>
            {!settings.realityCardCollapsed && (
              <button
                onClick={() => {
                  setVowDraft(settings.personalVow);
                  setEditingVow((v) => !v);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-1.5 py-1 rounded-lg"
              >
                {editingVow ? tr('cancel', lang) : 'Edit'}
              </button>
            )}
            <button
              onClick={() => onUpdateSettings({ realityCardCollapsed: !settings.realityCardCollapsed })}
              className="text-slate-400 hover:text-slate-700"
            >
              {settings.realityCardCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!settings.realityCardCollapsed && (
          <>
            {/* Compact Result Pills */}
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-white border border-red-200 text-xs font-bold text-red-700">
                Maths: F
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-red-200 text-xs font-bold text-red-700">
                Physics: F
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-red-200 text-xs font-bold text-red-700">
                Chemistry: F
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-emerald-200 text-xs font-bold text-emerald-700">
                Eng: S
              </span>
              <span className="px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700">
                CGT: 42
              </span>
            </div>

            {/* Editable Personal Vow */}
            {!editingVow ? (
              <p className="text-[14px] font-medium text-slate-800 leading-relaxed font-sinhala">
                “{settings.personalVow}”
              </p>
            ) : (
              <div className="space-y-2">
                <textarea
                  value={vowDraft}
                  onChange={(e) => setVowDraft(e.target.value)}
                  rows={2}
                  className="apex-input w-full font-sinhala text-sm"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      onUpdateSettings({ personalVow: vowDraft.trim() || settings.personalVow });
                      setEditingVow(false);
                      onShowToast('Promise updated!');
                    }}
                    className="apex-btn-primary text-xs py-2 px-4 rounded-full"
                  >
                    <Check className="w-3.5 h-3.5" /> {tr('save', lang)}
                  </button>
                </div>
              </div>
            )}

            {/* Dual Countdown Tiles */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <div className="bg-white rounded-2xl border border-red-100 px-3.5 py-3">
                <p className="text-[11px] font-medium text-slate-500 truncate">{tr('countdownSyllabus', lang)}</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">{daysToSyllabus}</span>
                  <span className="text-xs font-medium text-slate-400">{tr('daysLeft', lang)}</span>
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-blue-100 px-3.5 py-3">
                <p className="text-[11px] font-medium text-slate-500 truncate">{tr('countdownExam', lang)}</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-[#2563EB] tabular-nums">{daysToExam}</span>
                  <span className="text-xs font-medium text-slate-400">{tr('daysLeft', lang)}</span>
                </p>
              </div>
            </div>

            <p className="text-[11px] font-semibold text-red-700/90 font-sinhala">
              {lang === 'en'
                ? '⚠️ Treat July as non-existent. Dec & Apr vanish like 1 month combined.'
                : '⚠️ ජූලි මාසය නෑ කියලා හිතන්න — දෙසැම්බර් සහ අප්‍රේල් එක මාසයක් වගේ ඉක්මනින් ඉවර වෙනවා!'}
            </p>
          </>
        )}
      </section>

      {/* Recovery Banner if yesterday < threshold */}
      {beastModeActive && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold text-amber-900">
                {tr('beastModeTitle', lang)} ({yesterdayEffective.toFixed(1)}h {includeClass ? 'total' : 'self'})
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">{tr('beastModeDesc', lang)}</p>
            </div>
          </div>
          <button
            onClick={openLogEditor}
            className="apex-btn bg-amber-500 text-white text-xs py-2 px-3.5 rounded-full"
          >
            {tr('logTodayHours', lang)}
          </button>
        </div>
      )}

      {/* 2. Full Day 1 -> Day 218 Mission Tracker (Local Time 24h Rollover + Red Missed Days!) */}
      <Mission218Tracker
        language={lang}
        missionStartDate={settings.missionStartDate || '2026-12-26'}
        studyLogs={studyLogs}
        recoveryThresholdHours={settings.recoveryThresholdHours}
        dailyTargetHours={settings.dailyTargetHours}
        includeClassHours={includeClass}
        onUpsertLog={onUpsertLog}
        onShowToast={onShowToast}
      />

      {/* 2b. Compact 7-Master A/L Teacher Playbook Launcher */}
      <button
        type="button"
        onClick={onOpenPlaybook}
        className="w-full apex-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left hover:border-indigo-200 transition-colors active:scale-[0.99]"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-extrabold text-slate-900 truncate">
                {tr('teacherPlaybook', lang)}
              </p>
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-extrabold shrink-0">
                7
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              {lang === 'en'
                ? `Amila • Charitha • Ruwan • Madushan • Anuradha • Ukuwela • Mahen (${playbookDone}/${playbookTotal})`
                : `අමිල • චරිත • රුවන් • මදුෂාන් • අනුරාධ • උකුවෙල • මහේන් (${playbookDone}/${playbookTotal})`}
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
      </button>

      {/* 3. 3-Subject Balance Guard with Self-Study vs Class/Video Split */}
      <section className="apex-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">{tr('subjectBalance', lang)}</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'en'
                ? `7-day: Self ${weeklyBalance.totalSelf}h • Class/Video ${weeklyBalance.totalClass}h`
                : `දින 7: තනියම ${weeklyBalance.totalSelf}h • පන්ති/වීඩියෝ ${weeklyBalance.totalClass}h`}
            </p>
          </div>
          {weeklyBalance.imbalanced ? (
            <span className="apex-pill bg-red-50 text-red-600 border border-red-200 whitespace-nowrap shrink-0">
              Imbalance (&lt;25%)
            </span>
          ) : (
            <span className="apex-pill bg-slate-100 text-slate-600 whitespace-nowrap shrink-0">
              7-day: {weeklyBalance.total}h
            </span>
          )}
        </div>

        <div className="space-y-3">
          {weeklyBalance.rows.map((r) => (
            <div key={r.key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 truncate">{r.name}</span>
                <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                  {r.hours}h{' '}
                  <span className="text-[10px] font-semibold text-slate-400">
                    ({languageShort(lang, 'self')} {r.selfHours} • {languageShort(lang, 'cls')} {r.classHours})
                  </span>{' '}
                  <span className={`font-semibold ${r.pct < 25 && weeklyBalance.total > 0 ? 'text-red-500' : 'text-slate-400'}`}>
                    {r.pct}%
                  </span>
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden flex">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${r.selfPct}%`, backgroundColor: r.color }}
                  title={`Self-Study: ${r.selfHours}h`}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${r.classPct}%`, backgroundColor: r.softColor }}
                  title={`Class / Video: ${r.classHours}h`}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-slate-700" />
            {lang === 'en' ? 'Solid = Self-Study' : 'තද පාට = තනියම පාඩම්'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-slate-300" />
            {lang === 'en' ? 'Light = Class / Video' : 'ලා පාට = පන්ති / වීඩියෝ'}
          </span>
        </div>
      </section>

      {/* 4. Today Quick Summary + Log Hours */}
      <div className="grid grid-cols-2 gap-3">
        <div className="apex-card rounded-3xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {lang === 'en' ? 'Today’s Hours' : 'අද පැය'}
          </p>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-tight">
            {includeClass ? todayTotal : todaySelf}h{' '}
            <span className="text-xs font-semibold text-slate-400">/ {settings.dailyTargetHours}h</span>
          </p>
          <p className="text-[10px] font-bold text-slate-500 tabular-nums">
            {lang === 'en'
              ? `Self ${todaySelf}h • Class ${todayClass}h`
              : `තනියම ${todaySelf}h • පන්ති ${todayClass}h`}
          </p>
          <button
            onClick={() => (showLogForm ? setShowLogForm(false) : openLogEditor())}
            className="mt-1.5 apex-btn-soft w-full py-2 text-xs rounded-xl"
          >
            <Plus className="w-3.5 h-3.5" /> {tr('logTodayHours', lang)}
          </button>
        </div>

        <div className="apex-card rounded-3xl p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {lang === 'en' ? 'Syllabus Done' : 'නිර්දේශ ප්‍රගතිය'}
          </p>
          <p className="text-2xl font-extrabold text-[#2563EB] tabular-nums">
            {syllabusPct}%
          </p>
          <p className="text-[11px] font-medium text-slate-400 pt-1">
            {syllabusDone} / {syllabus.length} {lang === 'en' ? 'units complete' : 'ඒකක අවසන්'}
          </p>
        </div>
      </div>

      {/* Upgraded Log Today's Hours Form — Self-Study vs Class / Video + Video Log! */}
      {showLogForm && (
        <form onSubmit={handleSaveLog} className="apex-card rounded-3xl p-4 sm:p-5 border border-blue-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900">
              {lang === 'en' ? 'Log Today: Self vs Class Video' : 'අද පැය: තනියම vs පන්ති/වීඩියෝ'}
            </h3>
            <button type="button" onClick={() => setShowLogForm(false)} className="text-xs font-semibold text-slate-400">
              {tr('cancel', lang)}
            </button>
          </div>

          {/* Toggle: Does Class Video count toward Streak / Goal? */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ streakCountsClassHours: true })}
              className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-extrabold transition-all ${
                includeClass ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Count Self + Class' : 'තනියම + පන්ති ගණන්'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ streakCountsClassHours: false })}
              className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-extrabold transition-all ${
                !includeClass ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Self-Study Only' : 'තනියම පමණයි'}
            </button>
          </div>

          {/* Section A: Self-Study Hours */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              {lang === 'en' ? 'Self-Study Hours (Papers / Notes / Sums)' : 'තනියම පාඩම් කළ පැය (Papers / ගණන් / Notes)'}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-amber-700 font-bold">Maths</span>
                <input type="number" step="0.25" min="0" max="16" value={selfMaths} onChange={(e) => setSelfMaths(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
              <label className="space-y-1">
                <span className="text-blue-700 font-bold">Physics</span>
                <input type="number" step="0.25" min="0" max="16" value={selfPhysics} onChange={(e) => setSelfPhysics(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
              <label className="space-y-1">
                <span className="text-emerald-700 font-bold">Chem</span>
                <input type="number" step="0.25" min="0" max="16" value={selfChem} onChange={(e) => setSelfChem(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
            </div>
          </div>

          {/* Section B: Class / Video Hours */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-indigo-600" />
              {lang === 'en' ? 'Class / Recording Video Hours' : 'පන්ති / වීඩියෝ බැලූ පැය'}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-amber-700 font-bold">Maths</span>
                <input type="number" step="0.25" min="0" max="16" value={classMaths} onChange={(e) => setClassMaths(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
              <label className="space-y-1">
                <span className="text-blue-700 font-bold">Physics</span>
                <input type="number" step="0.25" min="0" max="16" value={classPhysics} onChange={(e) => setClassPhysics(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
              <label className="space-y-1">
                <span className="text-emerald-700 font-bold">Chem</span>
                <input type="number" step="0.25" min="0" max="16" value={classChem} onChange={(e) => setClassChem(e.target.value)} className="apex-input w-full px-2.5 py-2" />
              </label>
            </div>

            {/* Quick Class Video Log Adder */}
            <div className="rounded-2xl bg-indigo-50/60 border border-indigo-100 p-3 space-y-2">
              <p className="text-[11px] font-bold text-indigo-900">
                {lang === 'en' ? 'Log Which Class Video You Watched (auto-adds hours)' : 'බැලූ ක්ලාස් වීඩියෝව සටහන් කරන්න (පැය auto එකතු වේ)'}
              </p>
              <div className="flex gap-1.5">
                <select
                  value={vidSubject}
                  onChange={(e) => setVidSubject(e.target.value as Subject)}
                  className="apex-input text-[11px] px-2 py-2 w-24 shrink-0"
                >
                  <option value="maths">Maths</option>
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chem</option>
                </select>
                <input
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. Mechanics Rapid Day 2' : 'උදා: යාන්ත්‍ර විද්‍යාව Day 2'}
                  className="apex-input text-[11px] px-2.5 py-2 flex-1 min-w-0"
                />
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="12"
                  value={vidHours}
                  onChange={(e) => setVidHours(e.target.value)}
                  className="apex-input text-[11px] px-2 py-2 w-14 shrink-0"
                />
                <button
                  type="button"
                  onClick={handleAddClassVideo}
                  className="px-3 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shrink-0"
                >
                  +
                </button>
              </div>
              {videoLogs.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {videoLogs.map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-2 bg-white border border-indigo-100 rounded-xl px-2.5 py-1.5 text-[11px]">
                      <span className="truncate font-semibold text-slate-700">
                        <span className={`font-extrabold mr-1.5 ${v.subject === 'maths' ? 'text-amber-600' : v.subject === 'physics' ? 'text-blue-600' : 'text-emerald-600'}`}>
                          {v.subject === 'maths' ? 'M' : v.subject === 'physics' ? 'P' : 'C'}
                        </span>
                        {v.title}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-extrabold text-indigo-700 tabular-nums">{v.hours}h</span>
                        <button type="button" onClick={() => handleRemoveClassVideo(v)} className="text-slate-400 hover:text-red-500">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs pt-1 border-t border-slate-100">
            <label className="space-y-1">
              <span className="text-red-600 font-semibold">Wasted (h)</span>
              <input type="number" step="0.5" min="0" max="14" value={logWasted} onChange={(e) => setLogWasted(e.target.value)} className="apex-input w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-semibold">Mood {logMood}/10</span>
              <input type="range" min="1" max="10" value={logMood} onChange={(e) => setLogMood(Number(e.target.value))} className="apex-slider w-full mt-3" />
            </label>
          </div>

          {/* Live Summary Pill */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between text-[11px] font-bold tabular-nums">
            <span className="text-emerald-700">
              {lang === 'en' ? 'Self' : 'තනියම'}: {((Number(selfMaths) || 0) + (Number(selfPhysics) || 0) + (Number(selfChem) || 0)).toFixed(1)}h
            </span>
            <span className="text-indigo-700">
              {lang === 'en' ? 'Class' : 'පන්ති'}: {((Number(classMaths) || 0) + (Number(classPhysics) || 0) + (Number(classChem) || 0)).toFixed(1)}h
            </span>
            <span className="text-slate-900">
              {lang === 'en' ? 'Total' : 'මුළු'}: {((Number(selfMaths) || 0) + (Number(selfPhysics) || 0) + (Number(selfChem) || 0) + (Number(classMaths) || 0) + (Number(classPhysics) || 0) + (Number(classChem) || 0)).toFixed(1)}h
            </span>
          </div>

          <button type="submit" className="apex-btn-primary w-full py-3">
            <CheckCircle2 className="w-4 h-4" /> {tr('save', lang)}
          </button>
        </form>
      )}

      {/* 5. Effort Trophies */}
      <div className="grid grid-cols-2 gap-3">
        <div className="apex-card rounded-3xl p-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <PenLine className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 truncate">{tr('emptyPens', lang)}</p>
              <p className="text-xl font-extrabold text-slate-900 leading-tight tabular-nums">{settings.emptyPensCount}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <button onClick={() => onUpdateSettings({ emptyPensCount: settings.emptyPensCount + 1 })} className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
            <button onClick={() => onUpdateSettings({ emptyPensCount: Math.max(0, settings.emptyPensCount - 1) })} className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        <div className="apex-card rounded-3xl p-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 truncate">{tr('paperBundles', lang)}</p>
              <p className="text-xl font-extrabold text-slate-900 leading-tight tabular-nums">{settings.paperBundlesCount}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <button onClick={() => onUpdateSettings({ paperBundlesCount: settings.paperBundlesCount + 1 })} className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
            <button onClick={() => onUpdateSettings({ paperBundlesCount: Math.max(0, settings.paperBundlesCount - 1) })} className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {/* 6. Stacked Monthly Study Hours Graph (Self-Study vs Class/Video!) */}
      <section className="apex-card rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">{tr('monthlyGraph', lang)}</h3>
            <p className="text-xs text-slate-500">
              Target: {settings.dailyTargetHours}h/day • {includeClass ? 'Self + Class' : 'Self-Study Only'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#2563EB]" /> Self</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#93C5FD]" /> Class</span>
          </div>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
              <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, fontSize: 12, color: '#0F172A' }}
                formatter={(v: number, name: string) => [`${v} hrs`, name === 'self' ? 'Self-Study' : 'Class / Video']}
              />
              <ReferenceLine y={settings.dailyTargetHours} stroke="#94A3B8" strokeDasharray="3 3" />
              <Bar dataKey="self" stackId="h" fill="#2563EB" radius={[0, 0, 0, 0]} />
              <Bar dataKey="cls" stackId="h" fill="#93C5FD" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 7. Distraction Killer Contract (Clean Collapsible Card) */}
      <section className="apex-card rounded-3xl overflow-hidden">
        <button
          onClick={() => setShowContract((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between text-left"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">{tr('distractionContract', lang)}</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {distractions.length} rules • Last audit: {settings.lastMonthlyAudit}
            </p>
          </div>
          {showContract ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </button>

        {showContract && (
          <div className="px-4 sm:px-5 pb-5 space-y-3 border-t border-slate-100 pt-3">
            <div className="flex justify-end">
              <button
                onClick={() => {
                  onUpdateSettings({ lastMonthlyAudit: today });
                  onShowToast('Monthly audit completed!');
                }}
                className="apex-btn-soft text-xs py-1.5 px-3 rounded-full"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Complete Audit
              </button>
            </div>
            <div className="space-y-2">
              {distractions.map((r) => (
                <div key={r.id} className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-red-600">{lang === 'en' ? r.distractionEn : r.distractionSi}</p>
                    <p className="text-xs text-slate-600">{lang === 'en' ? r.counterRuleEn : r.counterRuleSi}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onUpdateDistractions(distractions.map((x) => x.id === r.id ? { ...x, violationsThisMonth: x.violationsThisMonth + 1 } : x))}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      {r.violationsThisMonth} slips
                    </button>
                    <button
                      onClick={() => onUpdateDistractions(distractions.filter((x) => x.id !== r.id))}
                      className="p-1 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddDistraction} className="space-y-2 pt-1">
              <input value={newRuleDist} onChange={(e) => setNewRuleDist(e.target.value)} placeholder="Add distraction..." className="apex-input w-full text-xs" />
              <div className="flex gap-2">
                <input value={newRuleCounter} onChange={(e) => setNewRuleCounter(e.target.value)} placeholder="Exact counter-rule..." className="apex-input flex-1 text-xs" />
                <button type="submit" className="apex-btn-primary text-xs px-4 rounded-2xl">{tr('add', lang)}</button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
};

function languageShort(lang: 'en' | 'si', kind: 'self' | 'cls'): string {
  if (kind === 'self') return lang === 'en' ? 'Self' : 'තනි';
  return lang === 'en' ? 'Cls' : 'පන්ති';
}
