import React, { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  Unlock,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Image as ImageIcon,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type {
  ActiveStopwatchState,
  AppState,
  ClassPaperScore,
  DiceRollRecord,
  MarksBlueprint,
  MistakeItem,
  PastPaperRecord,
  Subject,
} from '../types';
import { SUBJECT_META } from '../i18n';
import { getMistakeImage, saveMistakeImage, todayISO, uid } from '../db';
import { MathText } from '../components/MathText';
import { QuestionTrackerView } from '../components/QuestionTrackerView';

interface PapersVaultViewProps {
  state: AppState;
  activeStopwatch: ActiveStopwatchState | null;
  forceQTrackerTick: number;
  onChangeStopwatch: (next: ActiveStopwatchState | null) => void;
  onUpdatePastPapers: (list: PastPaperRecord[]) => void;
  onUpdateClassPapers: (list: ClassPaperScore[]) => void;
  onUpdateBlueprint: (bp: MarksBlueprint) => void;
  onUpdateMistakes: (list: MistakeItem[]) => void;
  onUpdateQuestionTracker: (tracker: Record<string, number>) => void;
  onUpdateDiceHistory: (history: DiceRollRecord[]) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

function predictGrade(pct: number): { grade: string; bg: string; color: string } {
  if (pct >= 75) return { grade: 'A', bg: '#ECFDF5', color: '#059669' };
  if (pct >= 65) return { grade: 'B', bg: '#EFF6FF', color: '#2563EB' };
  if (pct >= 55) return { grade: 'C', bg: '#FFFBEB', color: '#D97706' };
  if (pct >= 35) return { grade: 'S', bg: '#FFF7ED', color: '#EA580C' };
  return { grade: 'F', bg: '#FEF2F2', color: '#DC2626' };
}

export const PapersVaultView: React.FC<PapersVaultViewProps> = ({
  state,
  activeStopwatch,
  forceQTrackerTick,
  onChangeStopwatch,
  onUpdatePastPapers,
  onUpdateClassPapers,
  onUpdateBlueprint,
  onUpdateMistakes,
  onUpdateQuestionTracker,
  onUpdateDiceHistory,
  onShowToast,
}) => {
  const { settings, pastPapers, classPapers, blueprint, mistakes } = state;
  const lang = settings.language;

  const [subView, setSubView] = useState<'qtracker' | 'matrix' | 'simulator' | 'vault'>('qtracker');

  useEffect(() => {
    if (forceQTrackerTick > 0) setSubView('qtracker');
  }, [forceQTrackerTick]);
  const [paperSub, setPaperSub] = useState<Subject>('physics');
  const [simSub, setSimSub] = useState<Subject>('chemistry');

  const [cpLabel, setCpLabel] = useState('');
  const [cpType, setCpType] = useState<'buildup' | 'full'>('buildup');
  const [cpScore, setCpScore] = useState('');

  const [mSub, setMSub] = useState<Subject>('physics');
  const [mKind, setMKind] = useState<'mcq' | 'wow'>('mcq');
  const [mUnit, setMUnit] = useState('');
  const [mRef, setMRef] = useState('');
  const [mQ, setMQ] = useState('');
  const [mTrick, setMTrick] = useState('');
  const [mAns, setMAns] = useState('');
  const [mImgPreview, setMImgPreview] = useState<string | null>(null);
  const [imgCache, setImgCache] = useState<Record<string, string>>({});
  const [reattemptMode, setReattemptMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    mistakes.forEach((m) => {
      if (m.imageDataId && !imgCache[m.imageDataId]) {
        void getMistakeImage(m.imageDataId).then((url) => {
          if (url) setImgCache((prev) => ({ ...prev, [m.imageDataId!]: url }));
        });
      }
    });
  }, [mistakes, imgCache]);

  const subjectPapers = useMemo(
    () => pastPapers.filter((p) => p.subject === paperSub).sort((a, b) => a.year - b.year),
    [pastPapers, paperSub],
  );

  const togglePaperField = (key: string, field: keyof Pick<PastPaperRecord, 'classifiedMcq' | 'classifiedStruct' | 'classifiedEssay' | 'fullRound1' | 'fullRound2' | 'locked'>) => {
    onUpdatePastPapers(pastPapers.map((p) => (p.key === key ? { ...p, [field]: !p[field] } : p)));
  };

  const chartData = useMemo(
    () =>
      classPapers
        .filter((c) => c.subject === paperSub)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((c) => ({ name: c.label.length > 12 ? `${c.label.slice(0, 12)}…` : c.label, score: c.score })),
    [classPapers, paperSub],
  );

  const chemPaper1 = blueprint.chemistry.mcqPartA + blueprint.chemistry.mcqABCD + blueprint.chemistry.mcqTF;
  const chemPaper2 = blueprint.chemistry.struct.reduce((a, b) => a + b, 0) + blueprint.chemistry.essay.reduce((a, b) => a + b, 0);
  const chemFinal = Number((chemPaper1 + chemPaper2 / 20).toFixed(1));

  const mathsPartA = blueprint.maths.partA.reduce((a, b) => a + b, 0);
  const mathsBest5 = [...blueprint.maths.essays].sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);
  const mathsFinal = Number(((mathsPartA + mathsBest5) / 10).toFixed(1));

  const phyPaper2 = blueprint.physics.struct.reduce((a, b) => a + b, 0) + blueprint.physics.essay.reduce((a, b) => a + b, 0);
  const phyFinal = Number((blueprint.physics.mcq + phyPaper2 / 20).toFixed(1));

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setMImgPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddMistake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mQ.trim()) return;
    let imageDataId: string | undefined;
    if (mImgPreview) {
      imageDataId = uid('img');
      await saveMistakeImage(imageDataId, mImgPreview);
      setImgCache((prev) => ({ ...prev, [imageDataId!]: mImgPreview }));
    }
    onUpdateMistakes([
      {
        id: uid('ms'),
        subject: mSub,
        unitName: mUnit.trim() || 'General',
        yearRef: mRef.trim() || (mKind === 'wow' ? 'Wow Formula' : 'MCQ'),
        question: mQ.trim(),
        trickNote: mTrick.trim(),
        answer: mAns.trim(),
        correctStreak: 0,
        imageDataId,
        createdAt: todayISO(),
        kind: mKind,
      },
      ...mistakes,
    ]);
    setMQ('');
    setMTrick('');
    setMAns('');
    setMRef('');
    setMImgPreview(null);
    onShowToast('Saved to Vault!');
  };

  const visibleMistakes = reattemptMode ? mistakes.filter((m) => m.correctStreak < 2) : mistakes;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          {lang === 'en' ? 'Papers & Vault' : 'ප්‍රශ්න පත්‍ර හා Vault'}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {lang === 'en'
            ? '2010–2026 Q-Tracker & Dice • Years • Simulator • Vault'
            : '2010–2026 ප්‍රශ්න හා දාදු කැටය • Years • Sim • Vault'}
        </p>
      </div>

      {/* Segmented Control (4 crisp single-line pills) */}
      <div className="p-1 rounded-2xl bg-[#EEF2F7] grid grid-cols-4 gap-1">
        {([
          ['qtracker', lang === 'en' ? 'Q-Dice' : 'දාදු/Q'],
          ['matrix', lang === 'en' ? 'Years' : 'අවුරුදු'],
          ['simulator', 'Sim'],
          ['vault', `Vault (${mistakes.filter((m) => m.correctStreak < 2).length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSubView(key)}
            className={`py-2.5 px-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all ${
              subView === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 0. QUESTION-BY-QUESTION TRACKER (2010–2026) + RANDOM DICE ROLLER */}
      {subView === 'qtracker' && (
        <QuestionTrackerView
          language={lang}
          questionTracker={state.questionTracker || {}}
          diceHistory={state.diceHistory || []}
          activeStopwatch={activeStopwatch}
          onChangeStopwatch={onChangeStopwatch}
          onUpdateTracker={onUpdateQuestionTracker}
          onUpdateDiceHistory={onUpdateDiceHistory}
          onSendToVault={(sub, refLabel) => {
            setMSub(sub);
            setMRef(refLabel);
            setMKind('mcq');
            setSubView('vault');
            onShowToast(
              lang === 'en'
                ? `Pre-filled "${refLabel}" in Mistake Vault!`
                : `"${refLabel}" Vault එකට දැම්මා — විස්තර ලියලා Save කරන්න!`,
            );
          }}
          onShowToast={onShowToast}
        />
      )}

      {/* 1. PAST PAPERS MATRIX */}
      {subView === 'matrix' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['maths', 'physics', 'chemistry'] as Subject[]).map((sub) => (
              <button
                key={sub}
                onClick={() => setPaperSub(sub)}
                className={`flex-1 py-2 rounded-full text-xs font-bold border transition-all ${
                  paperSub === sub
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {SUBJECT_META[sub].shortEn}
              </button>
            ))}
          </div>

          <div className="apex-card rounded-3xl p-4 overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[460px]">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="py-2 pr-2">Year</th>
                  <th className="py-2 px-1 text-center">MCQ</th>
                  <th className="py-2 px-1 text-center">Struct</th>
                  <th className="py-2 px-1 text-center">Essay</th>
                  <th className="py-2 px-1 text-center">Full R1</th>
                  <th className="py-2 px-1 text-center">Full R2</th>
                  <th className="py-2 pl-2 text-right">Lock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectPapers.map((p) => (
                  <tr key={p.key} className={p.locked ? 'bg-red-50/40' : ''}>
                    <td className="py-2.5 pr-2 font-extrabold text-slate-900 flex items-center gap-1">
                      {p.year}
                      {p.locked && <Lock className="w-3 h-3 text-red-500" />}
                    </td>
                    {(['classifiedMcq', 'classifiedStruct', 'classifiedEssay', 'fullRound1', 'fullRound2'] as const).map((field) => (
                      <td key={field} className="py-2 px-1 text-center">
                        <button
                          disabled={p.locked}
                          onClick={() => togglePaperField(p.key, field)}
                          className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center transition-colors disabled:opacity-30 ${
                            p[field]
                              ? 'bg-[#2563EB] border-[#2563EB] text-white'
                              : 'border-slate-200 bg-slate-50 text-transparent'
                          }`}
                        >
                          ✓
                        </button>
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right">
                      {p.year >= 2025 ? (
                        <button
                          onClick={() => togglePaperField(p.key, 'locked')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            p.locked
                              ? 'bg-red-50 border-red-200 text-red-600'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          }`}
                        >
                          {p.locked ? <><Lock className="w-3 h-3" /> Final 2w</> : <><Unlock className="w-3 h-3" /> Open</>}
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">Open</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Clean Class Paper Trend matching Screenshot 4 inputs! */}
          <div className="apex-card rounded-3xl p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Build-Up & Full Class Papers</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Early papers (even 5–20 marks) exist to stop forgetting — not for ego!
              </p>
            </div>

            {chartData.length > 0 && (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: -26, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 10 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, fontSize: 12 }} />
                    <Line type="monotone" dataKey="score" stroke={SUBJECT_META[paperSub].color} strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cpLabel.trim() || cpScore === '') return;
                onUpdateClassPapers([
                  ...classPapers,
                  {
                    id: uid('cp'),
                    subject: paperSub,
                    type: cpType,
                    label: cpLabel.trim(),
                    date: todayISO(),
                    score: Math.min(100, Math.max(0, Number(cpScore) || 0)),
                  },
                ]);
                setCpLabel('');
                setCpScore('');
                onShowToast('Paper score logged!');
              }}
              className="space-y-2.5"
            >
              <input value={cpLabel} onChange={(e) => setCpLabel(e.target.value)} placeholder="Paper name (e.g. Build-Up #01)" className="apex-input w-full text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <select value={cpType} onChange={(e) => setCpType(e.target.value as 'buildup' | 'full')} className="apex-input text-sm">
                  <option value="buildup">Build-Up Paper</option>
                  <option value="full">Full Class Paper</option>
                </select>
                <input type="number" min={0} max={100} value={cpScore} onChange={(e) => setCpScore(e.target.value)} placeholder="Marks (0-100)" className="apex-input text-sm" />
              </div>
              <button type="submit" className="apex-btn-primary w-full py-3">Save Score</button>
            </form>
          </div>
        </div>
      )}

      {/* 2. MARKS BLUEPRINT SIMULATOR */}
      {subView === 'simulator' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['chemistry', 'maths', 'physics'] as Subject[]).map((sub) => (
              <button
                key={sub}
                onClick={() => setSimSub(sub)}
                className={`flex-1 py-2 rounded-full text-xs font-bold border ${
                  simSub === sub ? 'bg-[#2563EB] border-[#2563EB] text-white' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {SUBJECT_META[sub].shortEn}
              </button>
            ))}
          </div>

          {simSub === 'chemistry' && (
            <div className="apex-card rounded-3xl p-5 space-y-4">
              <ScoreHeader title="Chemistry 80+ Simulator" sub="Paper I (/50) + (Paper II / 20)" score={chemFinal} />
              <SliderRow label="MCQ Part A" val={blueprint.chemistry.mcqPartA} max={30} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqPartA: v } })} />
              <SliderRow label="MCQ ABCD" val={blueprint.chemistry.mcqABCD} max={10} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqABCD: v } })} />
              <SliderRow label="MCQ T/F" val={blueprint.chemistry.mcqTF} max={10} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqTF: v } })} />
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                {blueprint.chemistry.struct.map((val, idx) => (
                  <SliderRow key={idx} label={idx === 0 ? 'Structured Q1 (Bonding)' : `Structured Q${idx + 1}`} val={val} max={100} color="#10B981" onChange={(v) => {
                    const next = [...blueprint.chemistry.struct] as [number, number, number, number];
                    next[idx] = v;
                    onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, struct: next } });
                  }} />
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                {blueprint.chemistry.essay.map((val, idx) => (
                  <SliderRow key={idx} label={`Essay Q${idx + 1}`} val={val} max={150} color="#10B981" onChange={(v) => {
                    const next = [...blueprint.chemistry.essay] as [number, number, number, number];
                    next[idx] = v;
                    onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, essay: next } });
                  }} />
                ))}
              </div>
            </div>
          )}

          {simSub === 'maths' && (
            <div className="apex-card rounded-3xl p-5 space-y-4">
              <ScoreHeader title="Combined Maths Simulator" sub={`Part A (${mathsPartA}/250) + Best 5 Essays (${mathsBest5}/750)`} score={mathsFinal} />
              <div className="grid grid-cols-5 gap-2">
                {blueprint.maths.partA.map((v, i) => (
                  <label key={i} className="space-y-1 text-center">
                    <span className="text-[10px] text-slate-500 font-semibold">Q{i + 1}</span>
                    <input
                      type="number" min={0} max={25} value={v}
                      onChange={(e) => {
                        const next = [...blueprint.maths.partA];
                        next[i] = Math.min(25, Math.max(0, Number(e.target.value) || 0));
                        onUpdateBlueprint({ ...blueprint, maths: { ...blueprint.maths, partA: next } });
                      }}
                      className="apex-input w-full px-1 py-1.5 text-center text-xs font-bold"
                    />
                  </label>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                {blueprint.maths.essays.map((v, i) => (
                  <SliderRow key={i} label={`Essay ${i + 1}`} val={v} max={150} color="#F59E0B" onChange={(nv) => {
                    const next = [...blueprint.maths.essays];
                    next[i] = nv;
                    onUpdateBlueprint({ ...blueprint, maths: { ...blueprint.maths, essays: next } });
                  }} />
                ))}
              </div>
            </div>
          )}

          {simSub === 'physics' && (
            <div className="apex-card rounded-3xl p-5 space-y-4">
              <ScoreHeader title="Physics Simulator" sub="MCQ (/50) + (Paper II / 20)" score={phyFinal} />
              <SliderRow label="MCQ Paper I" val={blueprint.physics.mcq} max={50} color="#2563EB" onChange={(v) => onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, mcq: v } })} />
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                {blueprint.physics.struct.map((val, idx) => (
                  <SliderRow key={idx} label={`Structured Q${idx + 1}`} val={val} max={100} color="#2563EB" onChange={(v) => {
                    const next = [...blueprint.physics.struct] as [number, number, number, number];
                    next[idx] = v;
                    onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, struct: next } });
                  }} />
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                {blueprint.physics.essay.map((val, idx) => (
                  <SliderRow key={idx} label={`Essay Q${idx + 1}`} val={val} max={150} color="#2563EB" onChange={(v) => {
                    const next = [...blueprint.physics.essay] as [number, number, number, number];
                    next[idx] = v;
                    onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, essay: next } });
                  }} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. MISTAKE / WOW VAULT */}
      {subView === 'vault' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">Wow & Mistake Vault</h3>
            <button
              onClick={() => setReattemptMode((v) => !v)}
              className={`apex-pill px-3.5 py-2 border ${
                reattemptMode ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-[#EFF6FF] text-[#2563EB] border-blue-100'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {reattemptMode ? 'Exit Drill' : 'Re-Attempt Mode'}
            </button>
          </div>

          {!reattemptMode && (
            <form onSubmit={handleAddMistake} className="apex-card rounded-3xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <select value={mSub} onChange={(e) => setMSub(e.target.value as Subject)} className="apex-input text-xs py-2">
                  <option value="maths">Maths</option>
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chemistry</option>
                </select>
                <select value={mKind} onChange={(e) => setMKind(e.target.value as 'mcq' | 'wow')} className="apex-input text-xs py-2">
                  <option value="mcq">Wrong MCQ</option>
                  <option value="wow">Wow Formula</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={mUnit} onChange={(e) => setMUnit(e.target.value)} placeholder="Unit" className="apex-input text-xs py-2" />
                <input value={mRef} onChange={(e) => setMRef(e.target.value)} placeholder="Ref (e.g. 2019 #14)" className="apex-input text-xs py-2" />
              </div>
              <textarea value={mQ} onChange={(e) => setMQ(e.target.value)} rows={2} placeholder="Question or formula ($LaTeX$)..." className="apex-input w-full text-xs resize-none" />
              <input value={mAns} onChange={(e) => setMAns(e.target.value)} placeholder="Correct answer..." className="apex-input w-full text-xs py-2" />
              <input value={mTrick} onChange={(e) => setMTrick(e.target.value)} placeholder="Shortcut trick / insight..." className="apex-input w-full text-xs py-2" />
              <div className="flex items-center justify-between gap-2">
                <label className="apex-btn-outline text-xs py-2 px-3 cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" /> Photo
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>
                <button type="submit" disabled={!mQ.trim()} className="apex-btn-primary text-xs py-2 px-5">
                  <Plus className="w-4 h-4" /> Save
                </button>
              </div>
              {mImgPreview && <img src={mImgPreview} alt="preview" className="max-h-36 rounded-xl border border-slate-200 object-contain" />}
            </form>
          )}

          <div className="space-y-3">
            {visibleMistakes.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-8">
                {reattemptMode ? 'All clear! Zero pending re-attempts.' : 'No mistakes or wow formulas logged yet.'}
              </p>
            ) : (
              visibleMistakes.map((m) => {
                const revealed = !reattemptMode || revealedIds[m.id];
                return (
                  <div key={m.id} className="apex-card rounded-3xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${SUBJECT_META[m.subject].bgClass} ${SUBJECT_META[m.subject].textClass} ${SUBJECT_META[m.subject].borderClass}`}>
                          {SUBJECT_META[m.subject].shortEn}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">{m.unitName} • {m.yearRef}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${m.correctStreak >= 2 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {m.correctStreak}/2
                        </span>
                      </div>
                      <button onClick={() => onUpdateMistakes(mistakes.filter((x) => x.id !== m.id))} className="text-slate-400 hover:text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-800"><MathText text={m.question} /></p>
                    {m.imageDataId && imgCache[m.imageDataId] && (
                      <img src={imgCache[m.imageDataId]} alt="attached" className="max-h-52 rounded-xl border border-slate-200 object-contain" />
                    )}
                    {revealed ? (
                      <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-xs space-y-1">
                        {m.answer && <p className="font-bold text-emerald-700">Answer: <MathText text={m.answer} /></p>}
                        {m.trickNote && <p className="text-slate-600">Shortcut: <MathText text={m.trickNote} /></p>}
                      </div>
                    ) : (
                      <button onClick={() => setRevealedIds((p) => ({ ...p, [m.id]: true }))} className="apex-btn-soft text-xs py-2 w-full">
                        Show Answer & Trick
                      </button>
                    )}
                    {reattemptMode && revealed && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            onUpdateMistakes(mistakes.map((x) => (x.id === m.id ? { ...x, correctStreak: x.correctStreak + 1 } : x)));
                            onShowToast(m.correctStreak + 1 >= 2 ? 'Mastered 2×!' : '1/2 correct!');
                          }}
                          className="apex-btn bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs py-2"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Correct
                        </button>
                        <button
                          onClick={() => {
                            onUpdateMistakes(mistakes.map((x) => (x.id === m.id ? { ...x, correctStreak: 0 } : x)));
                            setRevealedIds((p) => ({ ...p, [m.id]: false }));
                          }}
                          className="apex-btn bg-red-50 text-red-600 border border-red-200 text-xs py-2"
                        >
                          <XCircle className="w-4 h-4" /> Missed
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const ScoreHeader: React.FC<{ title: string; sub: string; score: number }> = ({ title, sub, score }) => {
  const g = predictGrade(score);
  return (
    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        <p className="text-[11px] text-slate-500">{sub}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-2xl font-black text-slate-900 tabular-nums">{score}%</span>
        <span className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-black" style={{ backgroundColor: g.bg, color: g.color }}>
          {g.grade}
        </span>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{ label: string; val: number; max: number; color: string; onChange: (v: number) => void }> = ({ label, val, max, color, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs">
      <span className="font-semibold text-slate-700 truncate pr-2">{label}</span>
      <span className="font-bold text-slate-900 tabular-nums">{val}/{max}</span>
    </div>
    <input
      type="range" min={0} max={max} value={val}
      onChange={(e) => onChange(Number(e.target.value))}
      className="apex-slider w-full"
      style={{ '--thumb-color': color } as React.CSSProperties}
    />
  </div>
);
