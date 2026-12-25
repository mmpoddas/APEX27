import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  Zap,
  MoonStar,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  XCircle,
  WifiOff,
  Trash2,
} from 'lucide-react';
import type { AppState, CoachMessage, DrillItem, MistakeItem, Subject } from '../types';
import { SUBJECT_META } from '../i18n';
import { addDaysISO, daysUntil, todayISO, uid } from '../db';
import { MathText } from '../components/MathText';

interface CoachViewProps {
  state: AppState;
  onUpdateCoachHistory: (messages: CoachMessage[]) => void;
  onSaveMistake: (item: MistakeItem) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

const OFFLINE_DRILL_BANK: DrillItem[] = [
  {
    id: 'od-1', subject: 'physics', unit: 'Mechanics',
    question: 'A projectile is launched with speed $u$ at angle $\\theta$. Which ratio equals $\\frac{4H}{R}$?',
    options: ['$\\tan\\theta$', '$\\cot\\theta$', '$2\\tan\\theta$', '$\\sin 2\\theta$'],
    correctIndex: 0,
    shortcut: '$H = \\frac{u^2\\sin^2\\theta}{2g}$, $R = \\frac{u^2\\cdot 2\\sin\\theta\\cos\\theta}{g} \\implies \\frac{4H}{R} = \\tan\\theta$.',
  },
  {
    id: 'od-2', subject: 'physics', unit: 'Current Electricity',
    question: 'In a meter bridge balanced at length $l$, if resistance $R$ is in the left gap and $S$ in right gap, then:',
    options: ['$\\frac{R}{S} = \\frac{l}{100-l}$', '$\\frac{R}{S} = \\frac{100-l}{l}$', '$RS = l(100-l)$', '$R+S=100$'],
    correctIndex: 0,
    shortcut: 'Direct ratio of bridge wire resistance $\\propto$ length: $R/S = l/(100-l)$.',
  },
  {
    id: 'od-3', subject: 'chemistry', unit: 'Structure & Bonding',
    question: 'What is the VSEPR molecular geometry of $\\text{SF}_4$?',
    options: ['Tetrahedral', 'See-saw', 'Square planar', 'Trigonal pyramidal'],
    correctIndex: 1,
    shortcut: '$S$ has 6 valence $e^-$, 4 bonding + 1 lone pair ($AX_4E$) $\\implies$ See-saw!',
  },
  {
    id: 'od-4', subject: 'chemistry', unit: 'Energetics',
    question: 'For a reaction with $\\Delta H < 0$ and $\\Delta S > 0$, it is spontaneous at:',
    options: ['High $T$ only', 'Low $T$ only', 'All temperatures', 'No temperature'],
    correctIndex: 2,
    shortcut: '$\\Delta G = \\Delta H - T\\Delta S$: negative $-$ positive is ALWAYS $< 0$.',
  },
  {
    id: 'od-5', subject: 'maths', unit: 'Differentiation',
    question: 'Find $\\frac{d}{dx}[\\ln(\\cos x)]$.',
    options: ['$\\tan x$', '$-\\tan x$', '$\\cot x$', '$\\sec^2 x$'],
    correctIndex: 1,
    shortcut: '$\\frac{f\'(x)}{f(x)} = \\frac{-\\sin x}{\\cos x} = -\\tan x$.',
  },
  {
    id: 'od-6', subject: 'maths', unit: 'Series',
    question: 'Sum of the infinite GP $1 + \\frac{1}{3} + \\frac{1}{9} + \\dots$ is:',
    options: ['$1.5$', '$2$', '$1.33$', '$3$'],
    correctIndex: 0,
    shortcut: '$S_\\infty = \\frac{a}{1-r} = \\frac{1}{1 - 1/3} = \\frac{3}{2} = 1.5$.',
  },
  {
    id: 'od-7', subject: 'physics', unit: 'Gravitation',
    question: 'If Earth’s radius doubles at constant mass, escape velocity becomes:',
    options: ['$v_e / \\sqrt{2}$', '$v_e / 2$', '$\\sqrt{2}v_e$', '$2v_e$'],
    correctIndex: 0,
    shortcut: '$v_e = \\sqrt{\\frac{2GM}{R}} \\propto \\frac{1}{\\sqrt{R}}$.',
  },
  {
    id: 'od-8', subject: 'chemistry', unit: 'Chemical Kinetics',
    question: 'For a first-order reaction, half-life $t_{1/2}$ is:',
    options: ['$\\propto [A]_0$', '$\\propto 1/[A]_0$', 'Independent of $[A]_0$', '$\\propto [A]_0^2$'],
    correctIndex: 2,
    shortcut: '$t_{1/2} = \\frac{\\ln 2}{k}$ — completely independent of initial concentration!',
  },
  {
    id: 'od-9', subject: 'maths', unit: 'Vectors',
    question: 'If $\\vec{a} \\cdot \\vec{b} = 0$ and both are nonzero, the angle between them is:',
    options: ['$0^\\circ$', '$45^\\circ$', '$90^\\circ$', '$180^\\circ$'],
    correctIndex: 2,
    shortcut: '$|\\vec{a}||\\vec{b}|\\cos\\theta = 0 \\implies \\cos\\theta = 0 \\implies \\theta = 90^\\circ$.',
  },
  {
    id: 'od-10', subject: 'physics', unit: 'Photoelectric Effect',
    question: 'Increasing light intensity (above threshold frequency) increases:',
    options: ['Max kinetic energy', 'Stopping potential', 'Photoelectric current', 'Work function'],
    correctIndex: 2,
    shortcut: 'Intensity = photon count/sec $\\implies$ Current increases; Frequency controls $K_{\\max}$!',
  },
  {
    id: 'od-11', subject: 'chemistry', unit: 'Equilibrium',
    question: 'If $Q_c < K_c$, the reaction proceeds predominantly:',
    options: ['Backward', 'Forward', 'Already at equilibrium', 'Stops completely'],
    correctIndex: 1,
    shortcut: 'Products too low relative to $K_c$ $\\implies$ shifts RIGHT (forward) to reach equilibrium.',
  },
  {
    id: 'od-12', subject: 'maths', unit: 'Complex Numbers',
    question: 'Modulus of $z = 3 - 4i$ is:',
    options: ['$1$', '$5$', '$7$', '$\\sqrt{7}$'],
    correctIndex: 1,
    shortcut: '$|z| = \\sqrt{3^2 + (-4)^2} = \\sqrt{25} = 5$.',
  },
  {
    id: 'od-13', subject: 'physics', unit: 'Thermal Physics',
    question: 'RMS speed of ideal gas molecules is proportional to:',
    options: ['$T$', '$T^2$', '$\\sqrt{T}$', '$1/\\sqrt{T}$'],
    correctIndex: 2,
    shortcut: '$c_{\\text{rms}} = \\sqrt{\\frac{3RT}{M}} \\propto \\sqrt{T}$.',
  },
  {
    id: 'od-14', subject: 'chemistry', unit: 'Inorganic (d-Block)',
    question: 'Color of aqueous $[\\text{Cu(H}_2\\text{O)}_6]^{2+}$ ion is:',
    options: ['Pale pink', 'Pale blue', 'Deep violet', 'Pale green'],
    correctIndex: 1,
    shortcut: '$\\text{Cu}^{2+}$ aqua = pale blue; add excess $\\text{NH}_3$ $\\implies$ deep royal blue!',
  },
  {
    id: 'od-15', subject: 'maths', unit: 'Probability',
    question: 'If $P(A) = 0.4$, $P(B) = 0.5$ and $A, B$ are independent, $P(A \\cap B)$ equals:',
    options: ['$0.9$', '$0.2$', '$0.1$', '$0.45$'],
    correctIndex: 1,
    shortcut: 'Independence rule: $P(A \\cap B) = P(A)\\cdot P(B) = 0.4 \\times 0.5 = 0.2$.',
  },
];

export const CoachView: React.FC<CoachViewProps> = ({
  state,
  onUpdateCoachHistory,
  onSaveMistake,
  onShowToast,
}) => {
  const { settings, syllabus, studyLogs, mistakes, tomorrowPrep, coachHistory } = state;
  const lang = settings.language;
  const today = todayISO();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [drillPicks, setDrillPicks] = useState<Record<string, number>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const liveSnapshot = useMemo(() => {
    const yesterday = addDaysISO(today, -1);
    const yLog = studyLogs.find((l) => l.date === yesterday);
    const yHours = yLog ? Number((yLog.mathsHours + yLog.physicsHours + yLog.chemistryHours).toFixed(1)) : 0;
    const cutoff = addDaysISO(today, -6);
    const weekLogs = studyLogs.filter((l) => l.date >= cutoff);
    const mW = weekLogs.reduce((a, l) => a + l.mathsHours, 0);
    const pW = weekLogs.reduce((a, l) => a + l.physicsHours, 0);
    const cW = weekLogs.reduce((a, l) => a + l.chemistryHours, 0);
    const weakUnits = syllabus
      .filter((u) => u.mastery <= 2)
      .sort((a, b) => b.markWeightage - a.markWeightage)
      .slice(0, 6)
      .map((u) => `${u.subject}:${u.titleEn}(L${u.mastery},${u.remainingMcqs}MCQ)`);
    return {
      countdownToJune30: daysUntil('2027-06-30'),
      countdownToExamAug1: daysUntil('2027-08-01'),
      baseline2026: 'Maths:F, Physics:F, Chemistry:F, English:S, CGT:42',
      yesterdayHours: yHours,
      weeklyHours: { maths: mW.toFixed(1), physics: pW.toFixed(1), chemistry: cW.toFixed(1) },
      completedUnits: syllabus.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length,
      totalUnits: syllabus.length,
      weakHighWeightUnits: weakUnits,
      pendingMistakes: mistakes.filter((m) => m.correctStreak < 2).length,
      tomorrowTasksCount: tomorrowPrep.tasks.length,
      wastedHoursAudit: tomorrowPrep.actualWastedHours,
    };
  }, [syllabus, studyLogs, mistakes, tomorrowPrep, today]);

  const buildOfflineReply = (prompt: string, mode: CoachMessage['mode']): Omit<CoachMessage, 'id' | 'timestamp'> => {
    const low = prompt.toLowerCase();
    const topWeak = syllabus.filter((u) => u.mastery === 2).sort((a, b) => b.markWeightage - a.markWeightage)[0]
      ?? syllabus.find((u) => u.mastery === 1);
    const wTotal = Number(liveSnapshot.weeklyHours.maths) + Number(liveSnapshot.weeklyHours.physics) + Number(liveSnapshot.weeklyHours.chemistry);
    const minSub = [
      ['Combined Maths', Number(liveSnapshot.weeklyHours.maths)],
      ['Physics', Number(liveSnapshot.weeklyHours.physics)],
      ['Chemistry', Number(liveSnapshot.weeklyHours.chemistry)],
    ].sort((a, b) => Number(a[1]) - Number(b[1]))[0];

    if (mode === 'drill') {
      return {
        role: 'assistant',
        mode: 'drill',
        source: 'offline',
        content: lang === 'en'
          ? '**360° Rapid 15-MCQ Mixed Drill (Offline Engine):** Answer each below. Save any tricky concept straight into your Wow Vault!'
          : '**360° වේගවත් MCQ 15 අභ්‍යාසය (Offline):** පහත ප්‍රශ්නවලට පිළිතුරු දෙන්න. අමාරු ඒවා Wow Vault වෙත සුරකින්න!',
        drillItems: OFFLINE_DRILL_BANK.map((d) => ({ ...d, saved: false })),
      };
    }

    if (mode === 'review') {
      const doneCount = tomorrowPrep.tasks.filter((t) => t.done).length;
      return {
        role: 'assistant',
        mode: 'review',
        source: 'offline',
        content: lang === 'en'
          ? `**Nightly Review — Zero Excuses Report**\n- Days to June 30 Deadline: **${liveSnapshot.countdownToJune30}d**\n- Yesterday’s Total: **${liveSnapshot.yesterdayHours}h** ${liveSnapshot.yesterdayHours < settings.recoveryThresholdHours ? '⚠️ **BELOW THRESHOLD — BEAST MODE TOMORROW!**' : '✓ Good hold.'}\n- Tomorrow Checklist Completed: **${doneCount}/${tomorrowPrep.tasks.length}**\n- Time Leak Recorded: **${tomorrowPrep.actualWastedHours}h**\n\n**Tomorrow’s Exact Action Order:**\n1. Open **${minSub[0]}** first (lowest weekly share: ${minSub[1]}h).\n2. Attack **${topWeak?.titleEn || 'Mechanics'}** with a strict 2h Deep Work lock.\n3. Clear **${liveSnapshot.pendingMistakes}** pending Wow/Mistake Vault items before sleeping.`
          : `**රාත්‍රී සමාලෝචනය — කිසිදු නිදහසට කරුණක් නෑ!**\n- ජූනි 30ට දින: **${liveSnapshot.countdownToJune30}**\n- ඊයේ අධ්‍යයන පැය: **${liveSnapshot.yesterdayHours}h**\n- අපතේ ගිය කාලය: **${tomorrowPrep.actualWastedHours}h**\n\n**හෙට කළ යුතු නිශ්චිත ක්‍රියා:**\n1. පළමුවෙන්ම **${minSub[0]}** පටන් ගන්න (${minSub[1]}h).\n2. **${topWeak?.titleSi || 'යාන්ත්‍ර විද්‍යාව'}** සඳහා පැය 2 Deep Work lock දමන්න.\n3. නිදාගැනීමට පෙර Wow Vault ප්‍රශ්න **${liveSnapshot.pendingMistakes}** නැවත බලන්න.`,
      };
    }

    if (low.includes('vsepr') || low.includes('bonding')) {
      return {
        role: 'assistant', mode: 'explain', source: 'offline',
        content: '**VSEPR Shapes Quick Lock (Target 90+/100 Structured Q1!):**\n- $AX_2$: Linear ($180^\\circ$)\n- $AX_3$: Trigonal planar ($120^\\circ$)\n- $AX_2E$: Bent ($\approx 118^\\circ$)\n- $AX_4$: Tetrahedral ($109.5^\\circ$)\n- $AX_3E$: Trigonal pyramidal ($\approx 107^\\circ$ — e.g. $\\text{NH}_3$)\n- $AX_2E_2$: Bent ($\approx 104.5^\\circ$ — e.g. $\\text{H}_2\\text{O}$)\n- $AX_4E$: See-saw ($\\text{SF}_4$)\n- **Rule:** Lone pair–lone pair repulsion > LP–BP > BP–BP!',
      };
    }

    if (low.includes('bernoulli') || low.includes('fluid')) {
      return {
        role: 'assistant', mode: 'explain', source: 'offline',
        content: '**Bernoulli’s Equation (Mechanics Core):**\n$$P + \\frac{1}{2}\\rho v^2 + \\rho g h = \\text{constant}$$\n- Assumptions: Steady, incompressible, non-viscous, irrotational streamline flow.\n- Continuity Equation: $A_1 v_1 = A_2 v_2$ (narrow tube $\\implies$ faster speed $\\implies$ LOWER static pressure!).',
      };
    }

    return {
      role: 'assistant',
      mode: mode || 'chat',
      source: 'offline',
      content: lang === 'en'
        ? `**Listen closely — work independent of mood.**\nYou have **${liveSnapshot.countdownToJune30} days** to June 30 and **${liveSnapshot.countdownToExamAug1} days** to A/L Exam Day.\n\n- Weakest weekly subject: **${minSub[0]}** (${minSub[1]}h out of ${wTotal.toFixed(1)}h).\n- Priority ROI target: **${topWeak?.titleEn || 'Mechanics'}** (${topWeak?.markWeightage || 34} marks).\n- Pending Mistake Vault items: **${liveSnapshot.pendingMistakes}**.\n\nStop planning passively. Hit the **2h Deep Work Lock**, write Vivarana with your pen, and never miss 2 days!\n\n*(Tip: Add a Google AI Studio Gemini API key in Settings for live conversational explanations on ANY topic.)*`
        : `**හිතට එන හැටියට නෙවෙයි, ඉලක්කය වෙනුවෙන් වැඩ කරන්න!**\nජූනි 30ට දින **${liveSnapshot.countdownToJune30}** ක් සහ විභාගයට දින **${liveSnapshot.countdownToExamAug1}** ක් ඉතිරියි.\n\n- සතියේ අඩුම විෂයය: **${minSub[0]}** (${minSub[1]}h)\n- වැඩිම ROI ඉලක්කය: **${topWeak?.titleSi || 'යාන්ත්‍ර විද්‍යාව'}**\n\nදැන්ම **පැය 2 Deep Work** timer එක දමා පෑන අතට ගන්න!`,
    };
  };

  const sendPrompt = async (promptText: string, mode: CoachMessage['mode'] = 'chat') => {
    const cleaned = promptText.trim();
    if (!cleaned && mode === 'chat') return;

    const userMsg: CoachMessage = {
      id: uid('cm'),
      role: 'user',
      content: cleaned || (mode === 'drill' ? 'Generate a 360° Rapid 15-MCQ Drill' : 'Run my Daily Nightly Review'),
      timestamp: new Date().toISOString(),
      mode,
    };

    const nextBase = [...coachHistory, userMsg];
    onUpdateCoachHistory(nextBase);
    setInput('');

    // If mode is drill and no API key, instant rich interactive 15-MCQ drill
    if (!settings.geminiApiKey) {
      const reply = buildOfflineReply(cleaned, mode);
      onUpdateCoachHistory([...nextBase, { ...reply, id: uid('cm'), timestamp: new Date().toISOString() }]);
      return;
    }

    setLoading(true);
    try {
      const systemPrompt = `You are APEX AI, a strict, zero-excuses Sri Lankan G.C.E. A/L Physical Science (Combined Maths, Physics, Chemistry) study coach.
Language preference: ${lang === 'si' ? 'Sinhala (with clear English technical terms where helpful)' : 'English (with concise Sinhala motivation if appropriate)'}.
Core rules: Work independent of mood. Never miss 2 days. No passive 2x lecture bingeing. Render math/chemistry formulas in clean LaTeX ($...$ or $$...$$).
Student live snapshot JSON: ${JSON.stringify(liveSnapshot)}`;

      const model = settings.geminiModel || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userMsg.content }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response');

      onUpdateCoachHistory([
        ...nextBase,
        {
          id: uid('cm'),
          role: 'assistant',
          content: text,
          timestamp: new Date().toISOString(),
          mode,
          source: 'gemini',
          drillItems: mode === 'drill' ? OFFLINE_DRILL_BANK.map((d) => ({ ...d, saved: false })) : undefined,
        },
      ]);
    } catch {
      const fallback = buildOfflineReply(cleaned, mode);
      onUpdateCoachHistory([
        ...nextBase,
        {
          ...fallback,
          id: uid('cm'),
          timestamp: new Date().toISOString(),
          content: `*(Gemini API unreachable or key rejected — switched to Smart Offline Coach)*\n\n${fallback.content}`,
        },
      ]);
      onShowToast('Switched to Smart Offline Coach (check API key/internet).', 'warn');
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 80);
    }
  };

  const handleSaveDrillToVault = (msgId: string, d: DrillItem) => {
    onSaveMistake({
      id: uid('ms'),
      subject: d.subject,
      unitName: d.unit,
      yearRef: 'APEX 15-MCQ Drill',
      question: d.question,
      answer: d.options[d.correctIndex],
      trickNote: d.shortcut,
      correctStreak: 0,
      createdAt: todayISO(),
      kind: 'wow',
    });
    onUpdateCoachHistory(
      coachHistory.map((m) =>
        m.id === msgId
          ? { ...m, drillItems: m.drillItems?.map((x) => (x.id === d.id ? { ...x, saved: true } : x)) }
          : m,
      ),
    );
    onShowToast('Saved drill item to Wow Vault!');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] lg:h-[calc(100vh-60px)] space-y-3">
      {/* Header Bar */}
      <div className="glass-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-br from-sky-500/20 to-emerald-500/20 border border-sky-400/30 text-sky-300">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white">APEX AI Study Coach</h2>
            <p className="text-[11px] flex items-center gap-1.5">
              {settings.geminiApiKey ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Gemini Live BYOK + Offline Fallback
                </span>
              ) : (
                <span className="text-amber-300 font-semibold flex items-center gap-1">
                  <WifiOff className="w-3 h-3" /> Smart Offline Coach (Add key in Settings)
                </span>
              )}
            </p>
          </div>
        </div>
        <button
          onClick={() => onUpdateCoachHistory(coachHistory.slice(0, 1))}
          className="text-xs text-slate-400 hover:text-red-300 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-800"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear
        </button>
      </div>

      {/* Quick Action Pills */}
      <div className="flex flex-wrap gap-2 shrink-0">
        <button
          onClick={() => void sendPrompt('Generate a 360° Rapid 15-MCQ Drill', 'drill')}
          className="obsidian-btn bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs py-1.5 px-3"
        >
          <Zap className="w-3.5 h-3.5" /> 360° Rapid 15-MCQ Drill
        </button>
        <button
          onClick={() => void sendPrompt('Analyze my Daily Nightly Review and give tomorrow’s exact plan', 'review')}
          className="obsidian-btn bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/35 text-purple-200 text-xs py-1.5 px-3"
        >
          <MoonStar className="w-3.5 h-3.5" /> Nightly Review Analyzer
        </button>
        <button
          onClick={() => void sendPrompt('Explain VSEPR shapes & bond angles for Chemistry Structured Q1', 'explain')}
          className="obsidian-btn bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs py-1.5 px-3"
        >
          <BookOpen className="w-3.5 h-3.5" /> Explain VSEPR
        </button>
      </div>

      {/* Chat Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1">
        {coachHistory.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-3.5 text-sm space-y-3 ${
                msg.role === 'user'
                  ? 'bg-sky-500/20 border border-sky-400/35 text-white'
                  : 'glass-card border border-slate-700/70 text-slate-200'
              }`}
            >
              <div className="leading-relaxed">
                <MathText text={msg.content} />
              </div>

              {/* Interactive 15-MCQ Drill Cards */}
              {msg.drillItems && msg.drillItems.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  {msg.drillItems.map((d, idx) => {
                    const pickKey = `${msg.id}_${d.id}`;
                    const picked = drillPicks[pickKey];
                    const answered = picked !== undefined;
                    return (
                      <div key={d.id} className="rounded-xl bg-[#0B0F19]/85 border border-slate-800 p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SUBJECT_META[d.subject].bgClass} ${SUBJECT_META[d.subject].textClass} ${SUBJECT_META[d.subject].borderClass}`}>
                            #{idx + 1} • {d.unit}
                          </span>
                          <button
                            onClick={() => handleSaveDrillToVault(msg.id, d)}
                            disabled={d.saved}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:text-amber-200 disabled:text-emerald-400"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            {d.saved ? 'Saved ✓' : 'Save to Wow Vault'}
                          </button>
                        </div>
                        <p className="text-slate-100 font-medium">
                          <MathText text={d.question} />
                        </p>
                        <div className="grid sm:grid-cols-2 gap-1.5">
                          {d.options.map((opt, oi) => {
                            const isCorrect = oi === d.correctIndex;
                            const isPicked = picked === oi;
                            return (
                              <button
                                key={oi}
                                onClick={() => setDrillPicks((p) => ({ ...p, [pickKey]: oi }))}
                                className={`p-2 rounded-lg border text-left flex items-center gap-1.5 transition-colors ${
                                  answered
                                    ? isCorrect
                                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                                      : isPicked
                                        ? 'border-red-400 bg-red-500/15 text-red-200'
                                        : 'border-slate-800 text-slate-500'
                                    : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:border-sky-400/60'
                                }`}
                              >
                                {answered && isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                                {answered && isPicked && !isCorrect && <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                                <MathText text={opt} />
                              </button>
                            );
                          })}
                        </div>
                        {answered && (
                          <p className="text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-lg p-2">
                            <strong>Shortcut:</strong> <MathText text={d.shortcut} />
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-sky-300 animate-pulse px-2">APEX AI is analyzing your live study snapshot…</div>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input, 'chat');
        }}
        className="flex gap-2 shrink-0"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            lang === 'en'
              ? 'Ask any concept, formula, or request today’s brutal plan...'
              : 'ඕනෑම ප්‍රශ්නයක්, සූත්‍රයක් හෝ අද සැලසුම අහන්න...'
          }
          className="obsidian-input flex-1 text-sm"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="obsidian-btn bg-sky-500 text-slate-950 font-bold px-4"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
