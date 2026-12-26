import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Search,
  Star,
} from 'lucide-react';
import type { Language, Subject, SyllabusUnit } from '../types';
import { tr } from '../i18n';

interface SyllabusViewProps {
  language: Language;
  syllabus: SyllabusUnit[];
  onUpdateUnit: (id: string, patch: Partial<SyllabusUnit>, triggerRecall?: boolean) => void;
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  language,
  syllabus,
  onUpdateUnit,
}) => {
  const [activeSub, setActiveSub] = useState<Subject>('physics');
  const [mathsTrack, setMathsTrack] = useState<'all' | 'pure' | 'applied'>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Quick interactive ROI Calculator matching Screenshot 2
  const [roiMcqs, setRoiMcqs] = useState(72);
  const [roiMarks, setRoiMarks] = useState(7);
  const [roiHrsPerWk, setRoiHrsPerWk] = useState(2);

  const roiHoursNeeded = Number((roiMcqs / 12).toFixed(1));
  const roiWeeksNeeded = Number(Math.max(0.25, roiHoursNeeded / Math.max(0.5, roiHrsPerWk)).toFixed(1));
  const roiScore = Number((roiMarks / roiWeeksNeeded).toFixed(1));

  const totalDone = syllabus.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length;
  const overallPct = syllabus.length ? Math.round((totalDone / syllabus.length) * 100) : 0;

  const units = useMemo(() => {
    const q = query.trim().toLowerCase();
    return syllabus.filter((u) => {
      if (u.subject !== activeSub) return false;
      if (activeSub === 'maths' && mathsTrack !== 'all' && u.track !== mathsTrack) return false;
      if (q && !`${u.titleEn} ${u.titleSi}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [syllabus, activeSub, mathsTrack, query]);

  const counts = {
    physics: syllabus.filter((u) => u.subject === 'physics').length,
    chemistry: syllabus.filter((u) => u.subject === 'chemistry').length,
    maths: syllabus.filter((u) => u.subject === 'maths').length,
  };

  return (
    <div className="space-y-4">
      {/* Header matching Screenshot 2 */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {language === 'en' ? 'Syllabus' : 'විෂය නිර්දේශය'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            1–2–3 Mastery • Learn → Practice → Recall
          </p>
        </div>
        <span className="apex-pill bg-[#EFF6FF] text-[#2563EB] border border-blue-100 px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0">
          {overallPct}% Done
        </span>
      </div>

      {/* Subject Segmented Tabs matching Screenshot 2 */}
      <div className="p-1 rounded-2xl bg-[#EEF2F7] grid grid-cols-3 gap-1">
        {([
          ['physics', `Physics (${counts.physics})`],
          ['chemistry', `Chemistry (${counts.chemistry})`],
          ['maths', `Maths (P+A)`],
        ] as const).map(([sub, label]) => (
          <button
            key={sub}
            onClick={() => setActiveSub(sub)}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeSub === sub
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeSub === 'maths' && (
        <div className="flex gap-2">
          {(['all', 'pure', 'applied'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setMathsTrack(t)}
              className={`px-3 py-1 rounded-full text-xs font-bold border capitalize ${
                mathsTrack === t
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              {t === 'all' ? 'All Maths (28)' : t === 'pure' ? 'Pure (13)' : 'Applied (15)'}
            </button>
          ))}
        </div>
      )}

      {/* ROI Priority Calculator Card matching Screenshot 2 */}
      <section className="rounded-3xl bg-[#F4F8FF] border border-blue-100 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-blue-700">
            ROI Priority Calculator (12 MCQs/hr)
          </h3>
          <span className="px-3 py-1 rounded-full bg-white border border-blue-100 text-xs font-extrabold text-[#2563EB] tabular-nums">
            {roiScore} Marks/wk
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-500">MCQs Left</span>
            <input
              type="number" min={0} max={500} value={roiMcqs}
              onChange={(e) => setRoiMcqs(Math.max(0, Number(e.target.value) || 0))}
              className="apex-input w-full py-2 text-sm font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-500">Exam Marks</span>
            <input
              type="number" min={1} max={100} value={roiMarks}
              onChange={(e) => setRoiMarks(Math.max(1, Number(e.target.value) || 1))}
              className="apex-input w-full py-2 text-sm font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-500">Hrs / Week</span>
            <input
              type="number" min={0.5} max={40} step={0.5} value={roiHrsPerWk}
              onChange={(e) => setRoiHrsPerWk(Math.max(0.5, Number(e.target.value) || 1))}
              className="apex-input w-full py-2 text-sm font-bold"
            />
          </label>
        </div>
        <p className="text-[11px] text-slate-500">
          Needs <strong>{roiHoursNeeded} hrs</strong> (~{roiWeeksNeeded} weeks). Prioritize highest Marks/wk!
        </p>
      </section>

      {/* Subtle Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={language === 'en' ? 'Search units...' : 'ඒකක සොයන්න...'}
          className="apex-input w-full pl-10 py-2.5 text-sm rounded-2xl"
        />
      </div>

      {/* Crisp Simple Unit Cards matching Screenshot 2! */}
      <div className="space-y-3">
        {units.map((unit) => {
          const isOpen = expandedId === unit.id;
          const verified = unit.validatorFull >= 5 && unit.validatorPartial >= 3;
          return (
            <div key={unit.id} className="apex-card rounded-3xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] font-extrabold text-slate-900 leading-snug">
                  {unit.number}. {unit.titleEn}{' '}
                  <span className="font-sinhala font-semibold text-slate-600">({unit.titleSi})</span>
                  {unit.priority === 'High Weightage' && (
                    <Star className="inline w-3.5 h-3.5 ml-1 text-amber-500 fill-amber-400 align-text-top" />
                  )}
                </h3>
                <button
                  onClick={() => onUpdateUnit(unit.id, { studyTrack: unit.studyTrack === 'live' ? 'backlog' : 'live' })}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    unit.studyTrack === 'live'
                      ? 'bg-[#EFF6FF] text-[#2563EB] border-blue-100'
                      : 'bg-purple-50 text-purple-700 border-purple-200'
                  }`}
                >
                  {unit.studyTrack === 'live' ? 'Live' : 'Backlog'}
                </button>
              </div>

              {/* 3-Level Mastery Pill Selector */}
              <div className="grid grid-cols-3 gap-2">
                {([
                  [1, 'Lv 1 (<50%)'],
                  [2, 'Lv 2 (Med)'],
                  [3, 'Lv 3 (75%+)'],
                ] as const).map(([lvl, label]) => (
                  <button
                    key={lvl}
                    onClick={() => onUpdateUnit(unit.id, { mastery: lvl })}
                    className={`py-2 px-1 rounded-full text-[11px] font-bold transition-all ${
                      unit.mastery === lvl
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'bg-[#F1F5F9] text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Learn / Practice / Recall Checkboxes */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                {([
                  ['stageLearn', 'Learn'],
                  ['stagePractice', 'Practice'],
                  ['stageRecall', 'Recall'],
                ] as const).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={unit[key]}
                      onChange={(e) =>
                        onUpdateUnit(unit.id, { [key]: e.target.checked }, key === 'stageLearn' && e.target.checked)
                      }
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                    {label}
                  </label>
                ))}
                <button
                  onClick={() => setExpandedId(isOpen ? null : unit.id)}
                  className="text-[11px] font-bold text-[#2563EB] flex items-center gap-0.5"
                >
                  {isOpen ? 'Less' : 'More'}
                  {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {verified && (
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" /> {tr('verifiedMastered', language)}
                </div>
              )}

              {/* Expanded Details (10-Q Validator, Subtopics, Week) */}
              {isOpen && (
                <div className="pt-3 mt-1 border-t border-slate-100 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-500">10-Q Full</span>
                      <input
                        type="number" min={0} max={10} value={unit.validatorFull}
                        onChange={(e) => onUpdateUnit(unit.id, { validatorFull: Math.min(10, Math.max(0, Number(e.target.value) || 0)) })}
                        className="apex-input w-full py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-500">10-Q Part</span>
                      <input
                        type="number" min={0} max={10} value={unit.validatorPartial}
                        onChange={(e) => onUpdateUnit(unit.id, { validatorPartial: Math.min(10, Math.max(0, Number(e.target.value) || 0)) })}
                        className="apex-input w-full py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-500">Week (1–27)</span>
                      <select
                        value={unit.assignedWeek ?? ''}
                        onChange={(e) => onUpdateUnit(unit.id, { assignedWeek: e.target.value ? Number(e.target.value) : null })}
                        className="apex-input w-full py-1.5 text-xs"
                      >
                        <option value="">None</option>
                        {Array.from({ length: 27 }, (_, i) => i + 1).map((w) => (
                          <option key={w} value={w}>W{w}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500">Subtopics</p>
                    <div className="space-y-1.5">
                      {unit.subtopics.map((st) => (
                        <label
                          key={st.id}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${
                            st.done ? 'bg-emerald-50 border-emerald-200 text-emerald-800 line-through' : 'bg-slate-50 border-slate-200/70 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={st.done}
                            onChange={() =>
                              onUpdateUnit(unit.id, {
                                subtopics: unit.subtopics.map((s) => (s.id === st.id ? { ...s, done: !s.done } : s)),
                              })
                            }
                            className="w-3.5 h-3.5 accent-emerald-600"
                          />
                          <span>{language === 'en' ? st.en : st.si}</span>
                        </label>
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
