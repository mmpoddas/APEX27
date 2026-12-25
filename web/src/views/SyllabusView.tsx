import React, { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Radio,
  History,
  Sparkles,
} from 'lucide-react';
import type { Language, MasteryLevel, Subject, SyllabusUnit } from '../types';
import { SUBJECT_META, tr } from '../i18n';

interface SyllabusViewProps {
  language: Language;
  syllabus: SyllabusUnit[];
  onUpdateUnit: (id: string, patch: Partial<SyllabusUnit>, triggerRecall?: boolean) => void;
}

function calcRoi(unit: SyllabusUnit) {
  const hoursNeeded = Number((unit.remainingMcqs / 12).toFixed(1)); // 12 MCQs/hr = 2 min solve + 3 min vivarana
  const weeksNeeded = Math.max(0.25, hoursNeeded / 14); // assume 14h focused/week per subject allocation
  const roi = Number((unit.markWeightage / weeksNeeded).toFixed(1));
  return { hoursNeeded, weeksNeeded: Number(weeksNeeded.toFixed(2)), roi };
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  language,
  syllabus,
  onUpdateUnit,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<'all' | Subject>('all');
  const [mathsTrack, setMathsTrack] = useState<'all' | 'pure' | 'applied'>('all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryLevel>('all');
  const [trackFilter, setTrackFilter] = useState<'all' | 'live' | 'backlog'>('all');
  const [sortByRoi, setSortByRoi] = useState(false);
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const bySub = (sub: Subject) => {
      const list = syllabus.filter((u) => u.subject === sub);
      const done = list.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length;
      const verified = list.filter((u) => u.validatorFull >= 5 && u.validatorPartial >= 3).length;
      return { total: list.length, done, verified, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
    };
    return { maths: bySub('maths'), physics: bySub('physics'), chemistry: bySub('chemistry') };
  }, [syllabus]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = syllabus.filter((u) => {
      if (subjectFilter !== 'all' && u.subject !== subjectFilter) return false;
      if (subjectFilter === 'maths' && mathsTrack !== 'all' && u.track !== mathsTrack) return false;
      if (masteryFilter !== 'all' && u.mastery !== masteryFilter) return false;
      if (trackFilter !== 'all' && u.studyTrack !== trackFilter) return false;
      if (q && !`${u.titleEn} ${u.titleSi} ${u.subtopics.map((s) => `${s.en} ${s.si}`).join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sortByRoi) {
      return [...list].sort((a, b) => calcRoi(b).roi - calcRoi(a).roi);
    }
    return list;
  }, [syllabus, subjectFilter, mathsTrack, masteryFilter, trackFilter, query, sortByRoi]);

  const topRoiUnit = useMemo(() => {
    const lvl2 = syllabus.filter((u) => u.mastery === 2 && u.remainingMcqs > 0);
    if (!lvl2.length) return null;
    return lvl2.sort((a, b) => calcRoi(b).roi - calcRoi(a).roi)[0];
  }, [syllabus]);

  return (
    <div className="space-y-4">
      {/* Subject Progress Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {(['maths', 'physics', 'chemistry'] as Subject[]).map((sub) => {
          const st = stats[sub];
          const meta = SUBJECT_META[sub];
          const active = subjectFilter === sub;
          return (
            <button
              key={sub}
              onClick={() => setSubjectFilter(active ? 'all' : sub)}
              className={`glass-card rounded-2xl p-3 sm:p-4 text-left transition-all ${
                active ? `ring-2` : 'hover:border-slate-600'
              }`}
              style={{ borderColor: active ? meta.color : undefined }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[11px] sm:text-xs font-extrabold ${meta.textClass} truncate`}>
                  {language === 'en' ? meta.shortEn : meta.shortSi}
                </span>
                <span className="text-xs font-black text-white">{st.pct}%</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full transition-all" style={{ width: `${st.pct}%`, backgroundColor: meta.color }} />
              </div>
              <div className="mt-1.5 text-[10px] text-slate-400">
                {st.done}/{st.total} done • {st.verified} ✓
              </div>
            </button>
          );
        })}
      </div>

      {/* Highest ROI Callout */}
      {topRoiUnit && (
        <div className="glass-card rounded-2xl p-3.5 border border-amber-500/35 bg-gradient-to-r from-amber-500/10 to-transparent flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TrendingUp className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {language === 'en' ? 'Highest ROI Level 2 Target Right Now' : 'දැනට වැඩිම ROI ඉලක්කය (මට්ටම 2)'}
              </p>
              <p className="text-xs sm:text-sm font-bold text-white truncate">
                {language === 'en' ? topRoiUnit.titleEn : topRoiUnit.titleSi} — {calcRoi(topRoiUnit).roi} marks/wk ({calcRoi(topRoiUnit).hoursNeeded}h for {topRoiUnit.remainingMcqs} MCQs)
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setSortByRoi(true);
              setExpandedId(topRoiUnit.id);
            }}
            className="obsidian-btn bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs py-1.5 px-3"
          >
            {language === 'en' ? 'Focus Unit' : 'විවෘත කරන්න'}
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="glass-card rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={language === 'en' ? 'Search 53 units & subtopics (EN / සිං)...' : 'ඒකක 53න් සොයන්න...'}
              className="obsidian-input w-full pl-9 py-2 text-xs"
            />
          </div>
          <button
            onClick={() => setSortByRoi((v) => !v)}
            className={`obsidian-btn text-xs py-2 border ${
              sortByRoi
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-800/70 border-slate-700 text-slate-300'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {language === 'en' ? 'Sort by ROI' : 'ROI අනුව'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {(['all', 1, 2, 3] as const).map((lvl) => (
            <button
              key={String(lvl)}
              onClick={() => setMasteryFilter(lvl)}
              className={`px-2.5 py-1 rounded-lg font-semibold border ${
                masteryFilter === lvl
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'border-slate-700/70 text-slate-400'
              }`}
            >
              {lvl === 'all' ? (language === 'en' ? 'All Levels' : 'සියලු මට්ටම්') : `Lvl ${lvl}`}
            </button>
          ))}
          <span className="text-slate-700 mx-1">|</span>
          {(['all', 'live', 'backlog'] as const).map((trKey) => (
            <button
              key={trKey}
              onClick={() => setTrackFilter(trKey)}
              className={`px-2.5 py-1 rounded-lg font-semibold border ${
                trackFilter === trKey
                  ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                  : 'border-slate-700/70 text-slate-400'
              }`}
            >
              {trKey === 'all' ? (language === 'en' ? 'All Tracks' : 'සියල්ල') : trKey === 'live' ? 'Live Track' : 'Backlog'}
            </button>
          ))}
          {subjectFilter === 'maths' && (
            <>
              <span className="text-slate-700 mx-1">|</span>
              {(['all', 'pure', 'applied'] as const).map((mt) => (
                <button
                  key={mt}
                  onClick={() => setMathsTrack(mt)}
                  className={`px-2.5 py-1 rounded-lg font-semibold border capitalize ${
                    mathsTrack === mt
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'border-slate-700/70 text-slate-400'
                  }`}
                >
                  {mt}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Unit Cards */}
      <div className="space-y-2.5">
        {filtered.map((unit) => {
          const meta = SUBJECT_META[unit.subject];
          const isOpen = expandedId === unit.id;
          const gateComplete = unit.stageLearn && unit.stagePractice && unit.stageRecall;
          const verified = unit.validatorFull >= 5 && unit.validatorPartial >= 3;
          const roi = calcRoi(unit);
          const subDone = unit.subtopics.filter((s) => s.done).length;

          return (
            <div
              key={unit.id}
              className={`glass-card rounded-2xl overflow-hidden border transition-colors ${
                verified
                  ? 'border-emerald-500/45'
                  : gateComplete
                    ? 'border-sky-500/35'
                    : 'border-slate-800/80'
              }`}
            >
              {/* Header */}
              <div
                onClick={() => setExpandedId(isOpen ? null : unit.id)}
                className="p-3.5 sm:p-4 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-800/25"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}>
                      {language === 'en' ? meta.shortEn : meta.shortSi}
                      {unit.track ? ` • ${unit.track === 'pure' ? 'Pure' : 'Applied'}` : ''} #{unit.number}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        unit.priority === 'High Weightage'
                          ? 'bg-red-500/15 text-red-300 border-red-500/30'
                          : unit.priority === 'High ROI'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {unit.priority} • {unit.markWeightage}m
                    </span>
                    {unit.studyTrack === 'live' ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 flex items-center gap-1">
                        <Radio className="w-2.5 h-2.5" /> Live
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 flex items-center gap-1">
                        <History className="w-2.5 h-2.5" /> Backlog
                      </span>
                    )}
                    {verified && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> {tr('verifiedMastered', language)}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-[15px] font-bold text-white leading-snug">
                    {language === 'en' ? unit.titleEn : unit.titleSi}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-sinhala">
                    {language === 'en' ? unit.titleSi : unit.titleEn}
                    <span className="mx-2 text-slate-700">•</span>
                    <span className="font-sans">
                      {subDone}/{unit.subtopics.length} subtopics • ROI {roi.roi}
                      {unit.assignedWeek ? ` • W${unit.assignedWeek}` : ''}
                    </span>
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-lg border ${
                      unit.mastery === 3
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : unit.mastery === 2
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-red-500/15 text-red-300 border-red-500/35'
                    }`}
                  >
                    LVL {unit.mastery}
                  </span>
                  <div className="flex items-center gap-1">
                    {(['stageLearn', 'stagePractice', 'stageRecall'] as const).map((st, idx) => (
                      <span
                        key={st}
                        title={['Learn', 'Practice', 'Recall'][idx]}
                        className={`w-2.5 h-2.5 rounded-full ${
                          unit[st] ? 'bg-emerald-400' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 ml-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 ml-1" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Unit Body */}
              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 bg-[#0B0F19]/45 space-y-4">
                  {/* 3-Level Mastery Selector */}
                  <div>
                    <p className="text-[11px] font-bold text-slate-400 mb-2">
                      {language === 'en' ? '3-Level Mastery Selector' : 'මට්ටම් 3 තෝරන්න'}
                    </p>
                    <div className="grid sm:grid-cols-3 gap-2">
                      {([
                        [1, tr('level1', language), 'Needs Live/Rapid Class'],
                        [2, tr('level2', language), '30-min Skim + 2015–2024 Papers'],
                        [3, tr('level3', language), 'Full Papers & Spaced Recall'],
                      ] as const).map(([lvl, label, hint]) => (
                        <button
                          key={lvl}
                          onClick={() => onUpdateUnit(unit.id, { mastery: lvl })}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            unit.mastery === lvl
                              ? lvl === 3
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                                : lvl === 2
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                  : 'bg-red-500/15 border-red-400 text-red-100'
                              : 'border-slate-700/70 bg-slate-900/50 text-slate-400'
                          }`}
                        >
                          <div className="text-xs font-bold">{label}</div>
                          <div className="text-[10px] opacity-80 mt-0.5">{hint}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Learn → Practice → Recall Gate */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-bold text-slate-400">
                        {language === 'en'
                          ? 'Learn → Practice → Recall Gate (All 3 required to complete)'
                          : 'ඉගෙනීම → පුහුණුව → මතකය (අවසන් කිරීමට 3ම අවශ්‍යයි)'}
                      </p>
                      {gateComplete && (
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Complete!
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        ['stageLearn', language === 'en' ? '1. Learn / Notes' : '1. ඉගෙනීම'],
                        ['stagePractice', language === 'en' ? '2. Vivarana Papers' : '2. විවරණ'],
                        ['stageRecall', language === 'en' ? '3. Spaced Recall' : '3. සිහිපත් කිරීම'],
                      ] as const).map(([key, label]) => (
                        <button
                          key={key}
                          onClick={() => {
                            const nextVal = !unit[key];
                            onUpdateUnit(
                              unit.id,
                              { [key]: nextVal },
                              key === 'stageLearn' && nextVal,
                            );
                          }}
                          className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                            unit[key]
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-purple-300/80 mt-1.5 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {language === 'en'
                        ? 'Ticking “Learn” automatically schedules Day +3, +7, and +14 Spaced Recall chits!'
                        : '“ඉගෙනීම” සලකුණු කළ විට දින +3, +7, +14 Recall චිට් ස්වයංක්‍රීයව සෑදේ!'}
                    </p>
                  </div>

                  {/* True Mastery Validator + ROI Calculator */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-700/70 bg-slate-900/60 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-slate-300">
                          {language === 'en' ? '10-Q True Mastery Validator' : 'ප්‍රශ්න 10 සත්‍යාපනය'}
                        </p>
                        <span className={`text-[10px] font-bold ${verified ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {verified ? 'VERIFIED ✓' : 'Need ≥5 Full + ≥3 Part'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-slate-400 text-[10px]">Full Solved (/10)</span>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={unit.validatorFull}
                            onChange={(e) => onUpdateUnit(unit.id, { validatorFull: Math.min(10, Math.max(0, Number(e.target.value) || 0)) })}
                            className="obsidian-input w-full py-1.5 text-xs"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-400 text-[10px]">Partial (/10)</span>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={unit.validatorPartial}
                            onChange={(e) => onUpdateUnit(unit.id, { validatorPartial: Math.min(10, Math.max(0, Number(e.target.value) || 0)) })}
                            className="obsidian-input w-full py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-amber-300">
                          {language === 'en' ? 'ROI Priority Calculator' : 'ROI ගණනය'}
                        </p>
                        <span className="text-xs font-black text-amber-400">{roi.roi} marks/wk</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <label className="flex-1 space-y-1">
                          <span className="text-slate-400 text-[10px]">Remaining MCQs</span>
                          <input
                            type="number"
                            min={0}
                            max={300}
                            value={unit.remainingMcqs}
                            onChange={(e) => onUpdateUnit(unit.id, { remainingMcqs: Math.max(0, Number(e.target.value) || 0) })}
                            className="obsidian-input w-full py-1.5 text-xs"
                          />
                        </label>
                        <div className="text-right text-[11px] text-slate-300 shrink-0">
                          <div className="font-mono font-bold text-white">{roi.hoursNeeded} hrs</div>
                          <div className="text-[10px] text-slate-500">12 MCQs/hr</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dual Track + Assigned Week */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400 text-[11px]">Track:</span>
                      <button
                        onClick={() => onUpdateUnit(unit.id, { studyTrack: 'live' })}
                        className={`px-2.5 py-1 rounded-lg border font-semibold ${
                          unit.studyTrack === 'live'
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        Live Rapid/Normal
                      </button>
                      <button
                        onClick={() => onUpdateUnit(unit.id, { studyTrack: 'backlog' })}
                        className={`px-2.5 py-1 rounded-lg border font-semibold ${
                          unit.studyTrack === 'backlog'
                            ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                            : 'border-slate-700 text-slate-400'
                        }`}
                      >
                        Backlog Recovery
                      </button>
                    </div>

                    <label className="flex items-center gap-2 text-[11px] text-slate-400">
                      Roadmap Week:
                      <select
                        value={unit.assignedWeek ?? ''}
                        onChange={(e) => onUpdateUnit(unit.id, { assignedWeek: e.target.value ? Number(e.target.value) : null })}
                        className="obsidian-input py-1 px-2 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {Array.from({ length: 27 }, (_, i) => i + 1).map((w) => (
                          <option key={w} value={w}>Week {w}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Subtopic Checklist */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-400">
                      {language === 'en' ? 'Subtopic Checklist' : 'අනු-මාතෘකා ලැයිස්තුව'}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-1.5">
                      {unit.subtopics.map((st) => (
                        <button
                          key={st.id}
                          onClick={() =>
                            onUpdateUnit(unit.id, {
                              subtopics: unit.subtopics.map((s) =>
                                s.id === st.id ? { ...s, done: !s.done } : s,
                              ),
                            })
                          }
                          className={`flex items-start gap-2 p-2 rounded-lg border text-left text-xs transition-colors ${
                            st.done
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 line-through opacity-80'
                              : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <CheckCircle2 className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${st.done ? 'text-emerald-400' : 'text-slate-600'}`} />
                          <span>{language === 'en' ? st.en : st.si}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
