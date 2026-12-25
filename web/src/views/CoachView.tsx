import React, { useMemo, useRef, useState } from 'react';
import {
  Send,
  Zap,
  MoonStar,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  XCircle,
  Trash2,
} from 'lucide-react';
import type { AppState, CoachMessage, DrillItem, MistakeItem } from '../types';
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
  { id: 'od-1', subject: 'physics', unit: 'Mechanics', question: 'For a projectile launched at angle $\\theta$, which ratio equals $\\frac{4H}{R}$?', options: ['$\\tan\\theta$', '$\\cot\\theta$', '$2\\tan\\theta$', '$\\sin 2\\theta$'], correctIndex: 0, shortcut: '$H = \\frac{u^2\\sin^2\\theta}{2g}$, $R = \\frac{u^2\\sin 2\\theta}{g} \\implies \\frac{4H}{R} = \\tan\\theta$.' },
  { id: 'od-2', subject: 'physics', unit: 'Current Electricity', question: 'Meter bridge balanced at length $l$, with $R$ left and $S$ right:', options: ['$\\frac{R}{S} = \\frac{l}{100-l}$', '$\\frac{R}{S} = \\frac{100-l}{l}$', '$RS = l(100-l)$', '$R+S=100$'], correctIndex: 0, shortcut: 'Wire resistance $\\propto$ length.' },
  { id: 'od-3', subject: 'chemistry', unit: 'Bonding', question: 'VSEPR geometry of $\\text{SF}_4$ is:', options: ['Tetrahedral', 'See-saw', 'Square planar', 'Trigonal pyramidal'], correctIndex: 1, shortcut: '$AX_4E$ (4 bonding + 1 lone pair) $\\implies$ See-saw.' },
  { id: 'od-4', subject: 'chemistry', unit: 'Energetics', question: 'If $\\Delta H < 0$ and $\\Delta S > 0$, reaction is spontaneous at:', options: ['High $T$ only', 'Low $T$ only', 'All temperatures', 'No temperature'], correctIndex: 2, shortcut: '$\\Delta G = \\Delta H - T\\Delta S < 0$ always.' },
  { id: 'od-5', subject: 'maths', unit: 'Differentiation', question: 'Find $\\frac{d}{dx}[\\ln(\\cos x)]$.', options: ['$\\tan x$', '$-\\tan x$', '$\\cot x$', '$\\sec^2 x$'], correctIndex: 1, shortcut: '$\\frac{-\\sin x}{\\cos x} = -\\tan x$.' },
  { id: 'od-6', subject: 'maths', unit: 'Series', question: 'Infinite GP sum $1 + \\frac{1}{3} + \\frac{1}{9} + \\dots$:', options: ['$1.5$', '$2$', '$1.33$', '$3$'], correctIndex: 0, shortcut: '$S_\\infty = \\frac{1}{1 - 1/3} = 1.5$.' },
  { id: 'od-7', subject: 'physics', unit: 'Gravitation', question: 'If Earth radius doubles at constant mass, escape velocity becomes:', options: ['$v_e/\\sqrt{2}$', '$v_e/2$', '$\\sqrt{2}v_e$', '$2v_e$'], correctIndex: 0, shortcut: '$v_e \\propto 1/\\sqrt{R}$.' },
  { id: 'od-8', subject: 'chemistry', unit: 'Kinetics', question: 'First-order half-life $t_{1/2}$ is:', options: ['$\\propto [A]_0$', '$\\propto 1/[A]_0$', 'Independent of $[A]_0$', '$\\propto [A]_0^2$'], correctIndex: 2, shortcut: '$t_{1/2} = \\ln 2 / k$.' },
  { id: 'od-9', subject: 'maths', unit: 'Vectors', question: 'If $\\vec{a}\\cdot\\vec{b}=0$ (nonzero vectors), angle is:', options: ['$0^\\circ$', '$45^\\circ$', '$90^\\circ$', '$180^\\circ$'], correctIndex: 2, shortcut: '$\\cos\\theta = 0 \\implies 90^\\circ$.' },
  { id: 'od-10', subject: 'physics', unit: 'Radiation', question: 'Increasing light intensity (above threshold) increases:', options: ['Max KE', 'Stopping potential', 'Photoelectric current', 'Work function'], correctIndex: 2, shortcut: 'Intensity $\\implies$ photon count $\\implies$ current.' },
  { id: 'od-11', subject: 'chemistry', unit: 'Equilibrium', question: 'If $Q_c < K_c$, reaction shifts:', options: ['Backward', 'Forward', 'Equilibrium', 'Stops'], correctIndex: 1, shortcut: 'Shifts RIGHT toward products.' },
  { id: 'od-12', subject: 'maths', unit: 'Complex Numbers', question: 'Modulus $|3 - 4i|$ equals:', options: ['$1$', '$5$', '$7$', '$\\sqrt{7}$'], correctIndex: 1, shortcut: '$\\sqrt{9+16} = 5$.' },
  { id: 'od-13', subject: 'physics', unit: 'Thermal', question: 'Gas RMS speed is proportional to:', options: ['$T$', '$T^2$', '$\\sqrt{T}$', '$1/\\sqrt{T}$'], correctIndex: 2, shortcut: '$c_{\\text{rms}} = \\sqrt{3RT/M}$.' },
  { id: 'od-14', subject: 'chemistry', unit: 'Inorganic', question: 'Color of $[\\text{Cu(H}_2\\text{O)}_6]^{2+}(aq)$:', options: ['Pale pink', 'Pale blue', 'Violet', 'Pale green'], correctIndex: 1, shortcut: 'Pale blue; excess $\\text{NH}_3 \\implies$ deep blue.' },
  { id: 'od-15', subject: 'maths', unit: 'Probability', question: 'Independent $A, B$ with $P(A)=0.4, P(B)=0.5 \\implies P(A\\cap B)=$', options: ['$0.9$', '$0.2$', '$0.1$', '$0.45$'], correctIndex: 1, shortcut: '$0.4 \\times 0.5 = 0.2$.' },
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
    const yLog = studyLogs.find((l) => l.date === addDaysISO(today, -1));
    const yHours = yLog ? Number((yLog.mathsHours + yLog.physicsHours + yLog.chemistryHours).toFixed(1)) : 0;
    const week = studyLogs.filter((l) => l.date >= addDaysISO(today, -6));
    return {
      daysToJune30: daysUntil('2027-06-30'),
      daysToExamAug1: daysUntil('2027-08-01'),
      yesterdayHours: yHours,
      weeklyHours: {
        maths: week.reduce((a, l) => a + l.mathsHours, 0).toFixed(1),
        physics: week.reduce((a, l) => a + l.physicsHours, 0).toFixed(1),
        chemistry: week.reduce((a, l) => a + l.chemistryHours, 0).toFixed(1),
      },
      completedUnits: syllabus.filter((u) => u.stageLearn && u.stagePractice && u.stageRecall).length,
      totalUnits: syllabus.length,
      pendingMistakes: mistakes.filter((m) => m.correctStreak < 2).length,
      wastedHours: tomorrowPrep.actualWastedHours,
    };
  }, [syllabus, studyLogs, mistakes, tomorrowPrep, today]);

  const buildOfflineReply = (prompt: string, mode: CoachMessage['mode']): Omit<CoachMessage, 'id' | 'timestamp'> => {
    const low = prompt.toLowerCase();
    const minSub = [
      ['Combined Maths', Number(liveSnapshot.weeklyHours.maths)],
      ['Physics', Number(liveSnapshot.weeklyHours.physics)],
      ['Chemistry', Number(liveSnapshot.weeklyHours.chemistry)],
    ].sort((a, b) => Number(a[1]) - Number(b[1]))[0];

    if (mode === 'drill') {
      return {
        role: 'assistant', mode: 'drill', source: 'offline',
        content: '**360° Rapid 15-MCQ Drill:** Answer below and save tricky items to your Vault!',
        drillItems: OFFLINE_DRILL_BANK.map((d) => ({ ...d, saved: false })),
      };
    }

    if (mode === 'review') {
      return {
        role: 'assistant', mode: 'review', source: 'offline',
        content: `**Nightly Review Report**\n- Days to June 30: **${liveSnapshot.daysToJune30}**\n- Yesterday: **${liveSnapshot.yesterdayHours}h**\n- Pending Vault items: **${liveSnapshot.pendingMistakes}**\n\n**Tomorrow’s Priority:** Start with **${minSub[0]}** (${minSub[1]}h this week) in a strict 2h Deep Work block!`,
      };
    }

    if (low.includes('vsepr') || low.includes('bonding')) {
      return {
        role: 'assistant', mode: 'explain', source: 'offline',
        content: '**VSEPR Shapes Quick Lock:**\n- $AX_2$: Linear ($180^\\circ$)\n- $AX_3$: Trigonal planar ($120^\\circ$)\n- $AX_4$: Tetrahedral ($109.5^\\circ$)\n- $AX_3E$: Trigonal pyramidal ($\\approx 107^\\circ$, $\\text{NH}_3$)\n- $AX_2E_2$: Bent ($\\approx 104.5^\\circ$, $\\text{H}_2\\text{O}$)\n- $AX_4E$: See-saw ($\\text{SF}_4$)',
      };
    }

    return {
      role: 'assistant', mode: 'chat', source: 'offline',
      content: `**Work independent of mood.**\nYou have **${liveSnapshot.daysToJune30} days** to June 30 and **${liveSnapshot.daysToExamAug1} days** to A/L Exam Day.\n\nFocus **${minSub[0]}** first today (${minSub[1]}h this week). Hit the **2h Deep Work Timer** and never miss 2 days in a row!\n\n*(Add a Gemini API key in Settings for live answers on any topic.)*`,
    };
  };

  const sendPrompt = async (promptText: string, mode: CoachMessage['mode'] = 'chat') => {
    const cleaned = promptText.trim();
    if (!cleaned && mode === 'chat') return;
    const userMsg: CoachMessage = {
      id: uid('cm'), role: 'user',
      content: cleaned || (mode === 'drill' ? '360° Rapid 15-MCQ Drill' : 'Nightly Review'),
      timestamp: new Date().toISOString(), mode,
    };
    const nextBase = [...coachHistory, userMsg];
    onUpdateCoachHistory(nextBase);
    setInput('');

    if (!settings.geminiApiKey) {
      const reply = buildOfflineReply(cleaned, mode);
      onUpdateCoachHistory([...nextBase, { ...reply, id: uid('cm'), timestamp: new Date().toISOString() }]);
      return;
    }

    setLoading(true);
    try {
      const sys = `You are APEX AI, a strict, supportive Sri Lankan A/L Physical Science study coach. Language: ${lang === 'si' ? 'Sinhala' : 'English'}. Use LaTeX ($...$) for formulas. Context: ${JSON.stringify(liveSnapshot)}`;
      const model = settings.geminiModel || 'gemini-2.0-flash';
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ role: 'user', parts: [{ text: userMsg.content }] }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty');
      onUpdateCoachHistory([
        ...nextBase,
        { id: uid('cm'), role: 'assistant', content: text, timestamp: new Date().toISOString(), mode, source: 'gemini', drillItems: mode === 'drill' ? OFFLINE_DRILL_BANK.map((d) => ({ ...d, saved: false })) : undefined },
      ]);
    } catch {
      const fb = buildOfflineReply(cleaned, mode);
      onUpdateCoachHistory([...nextBase, { ...fb, id: uid('cm'), timestamp: new Date().toISOString() }]);
      onShowToast('Switched to Offline Coach.', 'warn');
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 80);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-158px)] lg:h-[calc(100vh-70px)] space-y-3">
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">APEX AI</h1>
          <p className="text-xs text-slate-500">
            {settings.geminiApiKey ? 'Gemini Live + Offline Fallback' : 'Smart Offline Coach'}
          </p>
        </div>
        <button
          onClick={() => onUpdateCoachHistory(coachHistory.slice(0, 1))}
          className="apex-btn-outline text-xs py-1.5 px-3 rounded-full"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear
        </button>
      </div>

      {/* Quick Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 shrink-0">
        <button onClick={() => void sendPrompt('360° Rapid 15-MCQ Drill', 'drill')} className="apex-btn-soft text-xs py-2 px-3.5 rounded-full whitespace-nowrap">
          <Zap className="w-3.5 h-3.5" /> 15-MCQ Drill
        </button>
        <button onClick={() => void sendPrompt('Run my Nightly Review', 'review')} className="apex-btn-outline text-xs py-2 px-3.5 rounded-full whitespace-nowrap">
          <MoonStar className="w-3.5 h-3.5 text-indigo-600" /> Nightly Review
        </button>
        <button onClick={() => void sendPrompt('Explain VSEPR shapes', 'explain')} className="apex-btn-outline text-xs py-2 px-3.5 rounded-full whitespace-nowrap">
          <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> VSEPR Shapes
        </button>
      </div>

      {/* Chat Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1">
        {coachHistory.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] sm:max-w-[82%] rounded-3xl px-4 py-3 text-sm space-y-3 ${
              msg.role === 'user' ? 'bg-[#2563EB] text-white' : 'apex-card text-slate-800'
            }`}>
              <div className={msg.role === 'user' ? 'text-white' : 'text-slate-700 leading-relaxed'}>
                <MathText text={msg.content} />
              </div>

              {msg.drillItems && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  {msg.drillItems.map((d, idx) => {
                    const pickKey = `${msg.id}_${d.id}`;
                    const picked = drillPicks[pickKey];
                    const answered = picked !== undefined;
                    return (
                      <div key={d.id} className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SUBJECT_META[d.subject].bgClass} ${SUBJECT_META[d.subject].textClass} ${SUBJECT_META[d.subject].borderClass}`}>
                            #{idx + 1} • {d.unit}
                          </span>
                          <button
                            disabled={d.saved}
                            onClick={() => {
                              onSaveMistake({
                                id: uid('ms'), subject: d.subject, unitName: d.unit, yearRef: '15-MCQ Drill',
                                question: d.question, answer: d.options[d.correctIndex], trickNote: d.shortcut,
                                correctStreak: 0, createdAt: todayISO(), kind: 'wow',
                              });
                              onUpdateCoachHistory(coachHistory.map((m) => m.id === msg.id ? { ...m, drillItems: m.drillItems?.map((x) => (x.id === d.id ? { ...x, saved: true } : x)) } : m));
                              onShowToast('Saved to Vault!');
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2563EB] disabled:text-emerald-600"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5" /> {d.saved ? 'Saved' : 'Save'}
                          </button>
                        </div>
                        <p className="font-semibold text-slate-900"><MathText text={d.question} /></p>
                        <div className="grid sm:grid-cols-2 gap-1.5">
                          {d.options.map((opt, oi) => {
                            const isCorrect = oi === d.correctIndex;
                            const isPicked = picked === oi;
                            return (
                              <button
                                key={oi}
                                onClick={() => setDrillPicks((p) => ({ ...p, [pickKey]: oi }))}
                                className={`p-2 rounded-xl border text-left flex items-center gap-1.5 ${
                                  answered
                                    ? isCorrect
                                      ? 'border-emerald-400 bg-emerald-50 text-emerald-800 font-bold'
                                      : isPicked
                                        ? 'border-red-300 bg-red-50 text-red-700'
                                        : 'border-slate-200 bg-white text-slate-400'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'
                                }`}
                              >
                                {answered && isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                                {answered && isPicked && !isCorrect && <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                                <MathText text={opt} />
                              </button>
                            );
                          })}
                        </div>
                        {answered && (
                          <p className="text-[11px] text-blue-700 bg-blue-50 border border-blue-100 rounded-xl p-2">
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
        {loading && <div className="text-xs font-semibold text-blue-600 animate-pulse px-2">APEX AI is thinking...</div>}
      </div>

      {/* Composer */}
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
          placeholder={lang === 'en' ? 'Ask a concept, formula, or daily plan...' : 'සංකල්පයක්, සූත්‍රයක් හෝ සැලැස්මක් අහන්න...'}
          className="apex-input flex-1 text-sm rounded-full px-4"
        />
        <button type="submit" disabled={loading || !input.trim()} className="apex-btn-primary w-11 h-11 p-0 rounded-full shrink-0">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
