import React, { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  Unlock,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Image as ImageIcon,
  TrendingUp,
  Award,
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
  AppState,
  ClassPaperScore,
  MarksBlueprint,
  MistakeItem,
  PastPaperRecord,
  Subject,
} from '../types';
import { SUBJECT_META } from '../i18n';
import { getMistakeImage, saveMistakeImage, todayISO, uid } from '../db';
import { MathText } from '../components/MathText';

interface PapersVaultViewProps {
  state: AppState;
  onUpdatePastPapers: (list: PastPaperRecord[]) => void;
  onUpdateClassPapers: (list: ClassPaperScore[]) => void;
  onUpdateBlueprint: (bp: MarksBlueprint) => void;
  onUpdateMistakes: (list: MistakeItem[]) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

function predictGrade(pct: number): { grade: string; color: string } {
  if (pct >= 75) return { grade: 'A', color: '#10B981' };
  if (pct >= 65) return { grade: 'B', color: '#38BDF8' };
  if (pct >= 55) return { grade: 'C', color: '#F59E0B' };
  if (pct >= 35) return { grade: 'S', color: '#FB923C' };
  return { grade: 'F', color: '#EF4444' };
}

export const PapersVaultView: React.FC<PapersVaultViewProps> = ({
  state,
  onUpdatePastPapers,
  onUpdateClassPapers,
  onUpdateBlueprint,
  onUpdateMistakes,
  onShowToast,
}) => {
  const { settings, pastPapers, classPapers, blueprint, mistakes } = state;
  const lang = settings.language;

  const [subView, setSubView] = useState<'matrix' | 'simulator' | 'vault'>('matrix');
  const [paperSub, setPaperSub] = useState<Subject>('physics');

  // Class paper form
  const [cpLabel, setCpLabel] = useState('');
  const [cpType, setCpType] = useState<'buildup' | 'full'>('buildup');
  const [cpScore, setCpScore] = useState('35');

  // Mistake Vault form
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
    onUpdatePastPapers(
      pastPapers.map((p) => (p.key === key ? { ...p, [field]: !p[field] } : p)),
    );
  };

  const chartData = useMemo(() => {
    return classPapers
      .filter((c) => c.subject === paperSub)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((c) => ({ name: c.label.length > 14 ? `${c.label.slice(0, 14)}…` : c.label, score: c.score, date: c.date }));
  }, [classPapers, paperSub]);

  // Blueprint Calculations
  const chemPaper1 = blueprint.chemistry.mcqPartA + blueprint.chemistry.mcqABCD + blueprint.chemistry.mcqTF;
  const chemStructTotal = blueprint.chemistry.struct.reduce((a, b) => a + b, 0);
  const chemEssayTotal = blueprint.chemistry.essay.reduce((a, b) => a + b, 0);
  const chemPaper2 = chemStructTotal + chemEssayTotal;
  const chemFinal = Number((chemPaper1 + chemPaper2 / 20).toFixed(1)); // formula specified by user: Paper I + Paper II/20

  const mathsPartA = blueprint.maths.partA.reduce((a, b) => a + b, 0);
  const mathsBest5 = [...blueprint.maths.essays].sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);
  const mathsTotal1000 = mathsPartA + mathsBest5;
  const mathsFinal = Number((mathsTotal1000 / 10).toFixed(1));

  const phyStructTotal = blueprint.physics.struct.reduce((a, b) => a + b, 0);
  const phyEssayTotal = blueprint.physics.essay.reduce((a, b) => a + b, 0);
  const phyPaper2 = phyStructTotal + phyEssayTotal;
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
    const item: MistakeItem = {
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
    };
    onUpdateMistakes([item, ...mistakes]);
    setMQ('');
    setMTrick('');
    setMAns('');
    setMRef('');
    setMImgPreview(null);
    onShowToast(lang === 'en' ? 'Saved to Mistake / Wow Vault!' : 'Vault වෙත සුරකින ලදී!');
  };

  const visibleMistakes = reattemptMode
    ? mistakes.filter((m) => m.correctStreak < 2)
    : mistakes;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {([
          ['matrix', lang === 'en' ? 'Past Papers' : 'ප්‍රශ්න පත්‍ර'],
          ['simulator', lang === 'en' ? 'A-Grade Sim' : 'ලකුණු සිමියුලේටර්'],
          ['vault', lang === 'en' ? `Wow Vault (${mistakes.filter((m) => m.correctStreak < 2).length})` : `Vault (${mistakes.filter((m) => m.correctStreak < 2).length})`],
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

      {/* 1. PAST PAPER MATRIX + CLASS PAPERS TREND */}
      {subView === 'matrix' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['maths', 'physics', 'chemistry'] as Subject[]).map((sub) => (
              <button
                key={sub}
                onClick={() => setPaperSub(sub)}
                className={`flex-1 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                  paperSub === sub
                    ? `${SUBJECT_META[sub].bgClass} ${SUBJECT_META[sub].textClass} ${SUBJECT_META[sub].borderClass}`
                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
                }`}
              >
                {languageLabel(lang, sub)}
              </button>
            ))}
          </div>

          <div className="glass-card rounded-2xl p-4 overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-2">Year</th>
                  <th className="py-2 px-2 text-center">Class. MCQ</th>
                  <th className="py-2 px-2 text-center">Class. Struct</th>
                  <th className="py-2 px-2 text-center">Class. Essay</th>
                  <th className="py-2 px-2 text-center">Full R1</th>
                  <th className="py-2 px-2 text-center">Full R2</th>
                  <th className="py-2 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {subjectPapers.map((p) => (
                  <tr key={p.key} className={p.locked ? 'bg-red-950/15 opacity-85' : 'hover:bg-slate-800/30'}>
                    <td className="py-2.5 pr-2 font-black text-white flex items-center gap-1.5">
                      {p.year}
                      {p.locked && <Lock className="w-3.5 h-3.5 text-red-400" />}
                    </td>
                    {(['classifiedMcq', 'classifiedStruct', 'classifiedEssay', 'fullRound1', 'fullRound2'] as const).map((field) => (
                      <td key={field} className="py-2.5 px-2 text-center">
                        <button
                          disabled={p.locked}
                          onClick={() => togglePaperField(p.key, field)}
                          className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center transition-colors disabled:opacity-30 ${
                            p[field]
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                              : 'border-slate-700 bg-slate-900/60 text-slate-600 hover:border-slate-500'
                          }`}
                        >
                          {p[field] ? '✓' : ''}
                        </button>
                      </td>
                    ))}
                    <td className="py-2.5 pl-2 text-right">
                      {p.year >= 2025 ? (
                        <button
                          onClick={() => togglePaperField(p.key, 'locked')}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border ${
                            p.locked
                              ? 'bg-red-500/15 border-red-500/35 text-red-300'
                              : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          }`}
                        >
                          {p.locked ? <><Lock className="w-3 h-3" /> Final 2 Wks</> : <><Unlock className="w-3 h-3" /> Unlocked</>}
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-500">2015–2024</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Build-Up & Full Class Papers Trend */}
          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                Build-Up & Full Class Papers Trend ({languageLabel(lang, paperSub)})
              </h3>
              <p className="text-xs text-amber-300/90 mt-1 italic">
                “Early papers (even 5–20 marks) exist to stop forgetting, not for ego!”
              </p>
            </div>

            {chartData.length > 0 ? (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B0F19', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }} />
                    <Line type="monotone" dataKey="score" stroke={SUBJECT_META[paperSub].color} strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">Log your first Build-Up or Full Class paper score below.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cpLabel.trim()) return;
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
              }}
              className="grid sm:grid-cols-12 gap-2"
            >
              <input value={cpLabel} onChange={(e) => setCpLabel(e.target.value)} placeholder="Paper name (e.g. Build-Up #03)" className="obsidian-input sm:col-span-5 text-xs" />
              <select value={cpType} onChange={(e) => setCpType(e.target.value as 'buildup' | 'full')} className="obsidian-input sm:col-span-3 text-xs">
                <option value="buildup">Build-Up Paper</option>
                <option value="full">Full Class Paper</option>
              </select>
              <input type="number" min={0} max={100} value={cpScore} onChange={(e) => setCpScore(e.target.value)} placeholder="%" className="obsidian-input sm:col-span-2 text-xs" />
              <button type="submit" className="obsidian-btn sm:col-span-2 bg-sky-500 text-slate-950 font-bold text-xs py-2">
                <Plus className="w-4 h-4" /> Log
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. A-GRADE MARKS BLUEPRINT SIMULATORS */}
      {subView === 'simulator' && (
        <div className="space-y-4">
          {/* Chemistry 80+ Simulator */}
          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-emerald-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-emerald-300 flex items-center gap-2">
                  <Award className="w-4 h-4" /> Chemistry 80+ Blueprint Simulator
                </h3>
                <p className="text-[11px] text-slate-400">Formula: Paper I (/50) + (Paper II / 20)</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-black text-emerald-400 tabular-nums">{chemFinal}%</span>
                <span className="ml-2 px-2.5 py-0.5 rounded-lg text-sm font-black" style={{ backgroundColor: `${predictGrade(chemFinal).color}25`, color: predictGrade(chemFinal).color }}>
                  {predictGrade(chemFinal).grade}
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <SliderRow label="MCQ Part A" val={blueprint.chemistry.mcqPartA} max={30} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqPartA: v } })} />
              <SliderRow label="MCQ ABCD" val={blueprint.chemistry.mcqABCD} max={10} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqABCD: v } })} />
              <SliderRow label="MCQ T/F" val={blueprint.chemistry.mcqTF} max={10} color="#10B981" onChange={(v) => onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, mcqTF: v } })} />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <p className="font-bold text-slate-300">Structured 4 Qs ({chemStructTotal}/400)</p>
                {blueprint.chemistry.struct.map((val, idx) => (
                  <SliderRow
                    key={idx}
                    label={idx === 0 ? 'Q1 (Bonding Target 90!)' : `Structured Q${idx + 1}`}
                    val={val}
                    max={100}
                    color="#10B981"
                    onChange={(v) => {
                      const next = [...blueprint.chemistry.struct] as [number, number, number, number];
                      next[idx] = v;
                      onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, struct: next } });
                    }}
                  />
                ))}
              </div>
              <div className="space-y-2">
                <p className="font-bold text-slate-300">Essay 4 Qs ({chemEssayTotal}/600)</p>
                {blueprint.chemistry.essay.map((val, idx) => (
                  <SliderRow
                    key={idx}
                    label={`Essay Q${idx + 1}`}
                    val={val}
                    max={150}
                    color="#10B981"
                    onChange={(v) => {
                      const next = [...blueprint.chemistry.essay] as [number, number, number, number];
                      next[idx] = v;
                      onUpdateBlueprint({ ...blueprint, chemistry: { ...blueprint.chemistry, essay: next } });
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Combined Maths Simulator */}
          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-amber-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-amber-300 flex items-center gap-2">
                  <Award className="w-4 h-4" /> Combined Maths Simulator
                </h3>
                <p className="text-[11px] text-slate-400">Part A ({mathsPartA}/250) + Best 5 of 7 Essays ({mathsBest5}/750) = {mathsTotal1000}/1000</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-black text-amber-400 tabular-nums">{mathsFinal}%</span>
                <span className="ml-2 px-2.5 py-0.5 rounded-lg text-sm font-black" style={{ backgroundColor: `${predictGrade(mathsFinal).color}25`, color: predictGrade(mathsFinal).color }}>
                  {predictGrade(mathsFinal).grade}
                </span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {blueprint.maths.partA.map((v, i) => (
                  <label key={i} className="space-y-1">
                    <span className="text-[10px] text-slate-400">Part A Q{i + 1} (/25)</span>
                    <input
                      type="number" min={0} max={25} value={v}
                      onChange={(e) => {
                        const next = [...blueprint.maths.partA];
                        next[i] = Math.min(25, Math.max(0, Number(e.target.value) || 0));
                        onUpdateBlueprint({ ...blueprint, maths: { ...blueprint.maths, partA: next } });
                      }}
                      className="obsidian-input w-full py-1 text-xs"
                    />
                  </label>
                ))}
              </div>
              <div className="space-y-2">
                <p className="font-bold text-slate-300">7 Essays (/150 each — best 5 auto-summed)</p>
                {blueprint.maths.essays.map((v, i) => (
                  <SliderRow
                    key={i}
                    label={`Essay ${i + 1}`}
                    val={v}
                    max={150}
                    color="#F59E0B"
                    onChange={(nv) => {
                      const next = [...blueprint.maths.essays];
                      next[i] = nv;
                      onUpdateBlueprint({ ...blueprint, maths: { ...blueprint.maths, essays: next } });
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Physics Simulator */}
          <div className="glass-card rounded-2xl p-4 sm:p-5 border border-sky-500/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-sky-300 flex items-center gap-2">
                  <Award className="w-4 h-4" /> Physics Blueprint Simulator
                </h3>
                <p className="text-[11px] text-slate-400">MCQ ({blueprint.physics.mcq}/50) + (Paper II {phyPaper2}/1000 ÷ 20)</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-black text-sky-400 tabular-nums">{phyFinal}%</span>
                <span className="ml-2 px-2.5 py-0.5 rounded-lg text-sm font-black" style={{ backgroundColor: `${predictGrade(phyFinal).color}25`, color: predictGrade(phyFinal).color }}>
                  {predictGrade(phyFinal).grade}
                </span>
              </div>
            </div>
            <SliderRow label="MCQ Paper I (/50)" val={blueprint.physics.mcq} max={50} color="#38BDF8" onChange={(v) => onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, mcq: v } })} />
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <p className="font-bold text-slate-300">Structured 4 Qs ({phyStructTotal}/400)</p>
                {blueprint.physics.struct.map((val, idx) => (
                  <SliderRow
                    key={idx}
                    label={`Structured Q${idx + 1}`}
                    val={val}
                    max={100}
                    color="#38BDF8"
                    onChange={(v) => {
                      const next = [...blueprint.physics.struct] as [number, number, number, number];
                      next[idx] = v;
                      onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, struct: next } });
                    }}
                  />
                ))}
              </div>
              <div className="space-y-2">
                <p className="font-bold text-slate-300">Essay 4 Qs ({phyEssayTotal}/600)</p>
                {blueprint.physics.essay.map((val, idx) => (
                  <SliderRow
                    key={idx}
                    label={`Essay Q${idx + 1}`}
                    val={val}
                    max={150}
                    color="#38BDF8"
                    onChange={(v) => {
                      const next = [...blueprint.physics.essay] as [number, number, number, number];
                      next[idx] = v;
                      onUpdateBlueprint({ ...blueprint, physics: { ...blueprint.physics, essay: next } });
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. WOW / MISTAKE VAULT + RE-ATTEMPT LOOP */}
      {subView === 'vault' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">
              “Wow / Forgotten” Mistake Vault ({mistakes.length})
            </h3>
            <button
              onClick={() => setReattemptMode((v) => !v)}
              className={`obsidian-btn text-xs py-1.5 px-3 border ${
                reattemptMode
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {reattemptMode ? 'Exit Re-Attempt Mode' : 'Start Re-Attempt Mode (2× Streak)'}
            </button>
          </div>

          {!reattemptMode && (
            <form onSubmit={handleAddMistake} className="glass-card rounded-2xl p-4 space-y-3">
              <div className="grid sm:grid-cols-4 gap-2 text-xs">
                <select value={mSub} onChange={(e) => setMSub(e.target.value as Subject)} className="obsidian-input">
                  <option value="maths">Maths</option>
                  <option value="physics">Physics</option>
                  <option value="chemistry">Chemistry</option>
                </select>
                <select value={mKind} onChange={(e) => setMKind(e.target.value as 'mcq' | 'wow')} className="obsidian-input">
                  <option value="mcq">Wrong MCQ</option>
                  <option value="wow">Wow Formula</option>
                </select>
                <input value={mUnit} onChange={(e) => setMUnit(e.target.value)} placeholder="Unit (e.g. Mechanics)" className="obsidian-input" />
                <input value={mRef} onChange={(e) => setMRef(e.target.value)} placeholder="Ref (e.g. 2019 #14)" className="obsidian-input" />
              </div>
              <textarea value={mQ} onChange={(e) => setMQ(e.target.value)} rows={2} placeholder="Question or forgotten formula (supports $LaTeX$)..." className="obsidian-input w-full text-xs resize-none" />
              <div className="grid sm:grid-cols-2 gap-2">
                <input value={mAns} onChange={(e) => setMAns(e.target.value)} placeholder="Correct answer (supports $LaTeX$)..." className="obsidian-input text-xs" />
                <input value={mTrick} onChange={(e) => setMTrick(e.target.value)} placeholder="Shortcut trick / Vivarana insight..." className="obsidian-input text-xs" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="obsidian-btn bg-slate-800 border border-slate-700 text-xs py-1.5 px-3 cursor-pointer text-slate-300">
                  <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                  Attach Photo (Local IDB)
                  <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                </label>
                <button type="submit" disabled={!mQ.trim()} className="obsidian-btn bg-emerald-500 text-slate-950 font-bold text-xs py-1.5 px-4">
                  <Plus className="w-4 h-4" /> Add to Vault
                </button>
              </div>
              {mImgPreview && (
                <img src={mImgPreview} alt="preview" className="max-h-40 rounded-xl border border-slate-700 object-contain" />
              )}
            </form>
          )}

          <div className="space-y-3">
            {visibleMistakes.length === 0 ? (
              <p className="text-center text-sm text-slate-500 py-8">
                {reattemptMode ? 'All mistakes cleared twice in a row! Beast work.' : 'Your Wow / Mistake Vault is empty.'}
              </p>
            ) : (
              visibleMistakes.map((m) => {
                const revealed = !reattemptMode || revealedIds[m.id];
                const graduated = m.correctStreak >= 2;
                return (
                  <div
                    key={m.id}
                    className={`glass-card rounded-2xl p-4 border space-y-2.5 ${
                      graduated ? 'border-emerald-500/40' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SUBJECT_META[m.subject].bgClass} ${SUBJECT_META[m.subject].textClass} ${SUBJECT_META[m.subject].borderClass}`}>
                          {SUBJECT_META[m.subject].shortEn}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {m.unitName} • {m.yearRef}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${graduated ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                          Streak {m.correctStreak}/2 {graduated ? '✓' : ''}
                        </span>
                      </div>
                      <button onClick={() => onUpdateMistakes(mistakes.filter((x) => x.id !== m.id))} className="text-slate-500 hover:text-red-400">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-sm text-white">
                      <MathText text={m.question} />
                    </p>

                    {m.imageDataId && imgCache[m.imageDataId] && (
                      <img src={imgCache[m.imageDataId]} alt="attached" className="max-h-56 rounded-xl border border-slate-700 object-contain" />
                    )}

                    {revealed ? (
                      <div className="rounded-xl bg-[#0B0F19]/80 border border-slate-800 p-3 space-y-1 text-xs">
                        {m.answer && (
                          <p className="text-emerald-300 font-semibold">
                            Answer: <MathText text={m.answer} />
                          </p>
                        )}
                        {m.trickNote && (
                          <p className="text-slate-300">
                            Shortcut: <MathText text={m.trickNote} />
                          </p>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={() => setRevealedIds((p) => ({ ...p, [m.id]: true }))}
                        className="obsidian-btn bg-sky-500/15 border border-sky-400/35 text-sky-300 text-xs py-1.5"
                      >
                        Reveal Answer & Trick
                      </button>
                    )}

                    {reattemptMode && revealed && (
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => {
                            onUpdateMistakes(
                              mistakes.map((x) =>
                                x.id === m.id ? { ...x, correctStreak: x.correctStreak + 1, lastAttemptedAt: todayISO() } : x,
                              ),
                            );
                            onShowToast(m.correctStreak + 1 >= 2 ? 'Mastered 2× in a row! Graduated!' : '1/2 correct — one more to graduate!');
                          }}
                          className="obsidian-btn bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs py-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Got It Right
                        </button>
                        <button
                          onClick={() => {
                            onUpdateMistakes(
                              mistakes.map((x) =>
                                x.id === m.id ? { ...x, correctStreak: 0, lastAttemptedAt: todayISO() } : x,
                              ),
                            );
                            setRevealedIds((p) => ({ ...p, [m.id]: false }));
                            onShowToast('Streak reset to 0 — drill again!', 'warn');
                          }}
                          className="obsidian-btn bg-red-500/15 border border-red-400/40 text-red-200 text-xs py-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Missed — Reset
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

const languageLabel = (lang: 'en' | 'si', sub: Subject) =>
  lang === 'en' ? SUBJECT_META[sub].shortEn : SUBJECT_META[sub].shortSi;

const SliderRow: React.FC<{ label: string; val: number; max: number; color: string; onChange: (v: number) => void }> = ({
  label,
  val,
  max,
  color,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-300 font-medium truncate pr-2">{label}</span>
      <span className="font-mono font-bold text-white">{val}/{max}</span>
    </div>
    <input
      type="range"
      min={0}
      max={max}
      value={val}
      onChange={(e) => onChange(Number(e.target.value))}
      className="apex-slider w-full"
      style={{ '--thumb-color': color } as React.CSSProperties}
    />
  </div>
);
