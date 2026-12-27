import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Check,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  BookmarkPlus,
  History,
  CheckCircle2,
  Play,
  Pause,
  Square,
  Timer,
  Trophy,
  AlertTriangle,
  Target,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { ActiveStopwatchState, DiceRollRecord, Language, QuestionPart, Subject } from '../types';
import { SUBJECT_META } from '../i18n';
import { uid } from '../db';
import { hapticTick } from '../bridge';

interface QuestionTrackerViewProps {
  language: Language;
  questionTracker: Record<string, number>;
  diceHistory: DiceRollRecord[];
  activeStopwatch: ActiveStopwatchState | null;
  onChangeStopwatch: (next: ActiveStopwatchState | null) => void;
  onUpdateTracker: (next: Record<string, number>) => void;
  onUpdateDiceHistory: (next: DiceRollRecord[]) => void;
  onSendToVault: (subject: Subject, refLabel: string) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

interface PartSpec {
  part: QuestionPart;
  labelEn: string;
  labelSi: string;
  shortEn: string;
  nums: number[];
  paperLabelEn: string;
  paperLabelSi: string;
}

const YEARS = Array.from({ length: 17 }, (_, i) => 2010 + i); // 2010..2026

function getPartsForSubject(subject: Subject): PartSpec[] {
  if (subject === 'maths') {
    return [
      {
        part: 'pureA',
        labelEn: 'Pure Maths — Part A (Q1–Q10)',
        labelSi: 'ශුද්ධ ගණිතය — A කොටස (1–10)',
        shortEn: 'Pure A',
        paperLabelEn: 'Pure Paper I • Part A',
        paperLabelSi: 'පළමු පත්‍රය (Pure) • A කොටස',
        nums: Array.from({ length: 10 }, (_, i) => i + 1),
      },
      {
        part: 'pureB',
        labelEn: 'Pure Maths — Part B Essays (Q11–Q17)',
        labelSi: 'ශුද්ධ ගණිතය — B රචනා (11–17)',
        shortEn: 'Pure B',
        paperLabelEn: 'Pure Paper I • Part B',
        paperLabelSi: 'පළමු පත්‍රය (Pure) • B රචනා',
        nums: Array.from({ length: 7 }, (_, i) => i + 11),
      },
      {
        part: 'appA',
        labelEn: 'Applied Maths — Part A (Q1–Q10)',
        labelSi: 'ව්‍යවහාරික ගණිතය — A කොටස (1–10)',
        shortEn: 'App A',
        paperLabelEn: 'Applied Paper II • Part A',
        paperLabelSi: 'දෙවන පත්‍රය (Applied) • A කොටස',
        nums: Array.from({ length: 10 }, (_, i) => i + 1),
      },
      {
        part: 'appB',
        labelEn: 'Applied Maths — Part B Essays (Q11–Q17)',
        labelSi: 'ව්‍යවහාරික ගණිතය — B රචනා (11–17)',
        shortEn: 'App B',
        paperLabelEn: 'Applied Paper II • Part B',
        paperLabelSi: 'දෙවන පත්‍රය (Applied) • B රචනා',
        nums: Array.from({ length: 7 }, (_, i) => i + 11),
      },
    ];
  }
  return [
    {
      part: 'mcq',
      labelEn: 'Paper I — MCQ (Q1–Q50)',
      labelSi: 'පළමු පත්‍රය — MCQ (1–50)',
      shortEn: 'MCQ',
      paperLabelEn: 'Paper I • MCQ',
      paperLabelSi: 'පළමු පත්‍රය • MCQ',
      nums: Array.from({ length: 50 }, (_, i) => i + 1),
    },
    {
      part: 'struct',
      labelEn: 'Paper II — Structured (Q1–Q4)',
      labelSi: 'දෙවන පත්‍රය — ව්‍යුහගත (1–4)',
      shortEn: 'Struct',
      paperLabelEn: 'Paper II • Structured',
      paperLabelSi: 'දෙවන පත්‍රය • ව්‍යුහගත',
      nums: [1, 2, 3, 4],
    },
    {
      part: 'essay',
      labelEn: 'Paper II — Essay (Q5–Q10)',
      labelSi: 'දෙවන පත්‍රය — රචනා (5–10)',
      shortEn: 'Essay',
      paperLabelEn: 'Paper II • Essay',
      paperLabelSi: 'දෙවන පත්‍රය • රචනා',
      nums: [5, 6, 7, 8, 9, 10],
    },
  ];
}

function makeQKey(subject: Subject, year: number, part: QuestionPart, num: number): string {
  return `${subject}_${year}_${part}_${num}`;
}

interface TimingSpec {
  targetSec: number;
  formulaEn: string;
  formulaSi: string;
  tipEn: string;
  tipSi: string;
}

// Verified official Sri Lankan G.C.E. A/L (Doenets 2019+) mark-proportional exam durations:
// - Physics & Chemistry Paper I: 50 MCQs in 120 min => 2m 24s / MCQ
// - Physics & Chemistry Paper II (180 min + 10m reading):
//   Part A Structured = 40% (72 min / 4 Qs = 18m 00s); Essay = 60% (108 min / 4 Qs = 27m 00s)
// - Combined Maths Paper I (Pure) & II (Applied) (180 min + 10m reading each):
//   Part A = 250/1000 = 25% (45 min / 10 Qs = 4m 30s); Part B = 750/1000 = 75% (135 min / 5 Qs = 27m 00s)
function getOfficialTarget(subject: Subject, part: QuestionPart): TimingSpec {
  if (subject === 'maths') {
    if (part === 'pureA' || part === 'appA') {
      return {
        targetSec: 270,
        formulaEn: '180 min × 25% ÷ 10 Qs (25 marks each)',
        formulaSi: 'මිනි 180 × 25% ÷ ප්‍රශ්න 10 (ලකුණු 25 බැගින්)',
        tipEn: 'Part A is compulsory (10 × 25 = 250). Aim ~4 min so 5 min stays to check.',
        tipSi: 'A කොටස අනිවාර්යයි (10×25=250). ~මිනි 4න් ඉවර කළොත් check කරන්න කාලය ඉතිරි වෙයි.',
      };
    }
    return {
      targetSec: 1620,
      formulaEn: '180 min × 75% ÷ 5 Essays (150 marks each)',
      formulaSi: 'මිනි 180 × 75% ÷ රචනා 5 (ලකුණු 150 බැගින්)',
      tipEn: 'Answer 5 of 7 essays (5 × 150 = 750). Fast pace: 25 min leaves buffer.',
      tipSi: 'රචනා 7න් 5ක් ලියන්න (5×150=750). මිනි 25න් ලිව්වොත් buffer එකක් ඉතිරි වෙයි.',
    };
  }

  if (part === 'mcq') {
    return {
      targetSec: 144,
      formulaEn: 'Paper I: 120 min ÷ 50 MCQs',
      formulaSi: 'පළමු පත්‍රය: මිනි 120 ÷ MCQ 50',
      tipEn: 'Easy recall ~1 min, calculations ~3 min; average 2m 24s keeps bubble time safe.',
      tipSi: 'ලේසි ඒවා මිනි 1න්, ගණන් මිනි 3න්; සාමාන්‍ය 2m 24s තිබ්බොත් shade කරන්න වෙලා ඉතිරි වෙයි.',
    };
  }

  if (part === 'struct') {
    return {
      targetSec: 1080,
      formulaEn: 'Paper II: 180 min × 40% ÷ 4 Qs (fast pace: 15m)',
      formulaSi: 'දෙවන පත්‍රය: මිනි 180 × 40% ÷ 4 (වේග ඉලක්කය: මිනි 15)',
      tipEn: 'All 4 compulsory! Finishing in 15 min gives extra breathing room for essays.',
      tipSi: 'ව්‍යුහගත 4ම අනිවාර්යයි! මිනි 15න් කළොත් රචනා වලට වැඩි වෙලාවක් ලැබෙනවා.',
    };
  }

  return {
    targetSec: 1620,
    formulaEn: 'Paper II: 180 min × 60% ÷ 4 Essays (fast pace: 25m)',
    formulaSi: 'දෙවන පත්‍රය: මිනි 180 × 60% ÷ රචනා 4 (වේග ඉලක්කය: මිනි 25)',
    tipEn: subject === 'chemistry'
      ? 'Pick 2 from Part B + 2 from Part C (+10 min reading time before writing).'
      : 'Pick 4 of 6 essays (+10 min reading time before writing).',
    tipSi: subject === 'chemistry'
      ? 'B කොටසෙන් 2ක් + C කොටසෙන් 2ක් ලියන්න (+මිනි 10 කියවීමේ කාලය).'
      : 'රචනා 6න් 4ක් ලියන්න (+මිනි 10 කියවීමේ කාලය).',
  };
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m === 0) return `${r}s`;
  return `${m}m ${String(r).padStart(2, '0')}s`;
}

function formatStopwatch(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatQuestionRef(subject: Subject, year: number, part: QuestionPart, num: number, lang: Language): {
  title: string;
  subtitle: string;
  shortTag: string;
} {
  const parts = getPartsForSubject(subject);
  const spec = parts.find((p) => p.part === part) || parts[0];
  const subName = lang === 'en' ? SUBJECT_META[subject].en : SUBJECT_META[subject].si;
  const qWord =
    part === 'mcq'
      ? `MCQ #${num}`
      : lang === 'en'
        ? `Question ${num}`
        : `ප්‍රශ්නය ${num}`;
  return {
    title: `${year} • ${subName}`,
    subtitle: `${lang === 'en' ? spec.paperLabelEn : spec.paperLabelSi} — ${qWord}`,
    shortTag: `${year} ${spec.shortEn} #${num}`,
  };
}

export const QuestionTrackerView: React.FC<QuestionTrackerViewProps> = ({
  language,
  questionTracker,
  diceHistory,
  activeStopwatch,
  onChangeStopwatch,
  onUpdateTracker,
  onUpdateDiceHistory,
  onSendToVault,
  onShowToast,
}) => {
  const [subject, setSubject] = useState<Subject>(() => activeStopwatch?.roll.subject || 'physics');
  const [selectedYear, setSelectedYear] = useState<number>(() => activeStopwatch?.roll.year || 2010);
  const [tapMode, setTapMode] = useState<'add' | 'sub'>('add');

  // Dice filters & animation
  const [dicePart, setDicePart] = useState<QuestionPart | 'all'>('all');
  const [safeYearsOnly, setSafeYearsOnly] = useState(false); // true = 2010-2024
  const [allowRepeats, setAllowRepeats] = useState(true); // true = can roll already-done questions!
  const [rolling, setRolling] = useState(false);
  const [currentRoll, setCurrentRoll] = useState<DiceRollRecord | null>(() => activeStopwatch?.roll || null);
  const [previewLabel, setPreviewLabel] = useState<string>('');
  const [highlightedKey, setHighlightedKey] = useState<string | null>(() => activeStopwatch?.roll.key || null);
  const [showTimingGuide, setShowTimingGuide] = useState(false);

  // Ticking re-render pulse strictly while active stopwatch is running
  const [, setSwTick] = useState(0);
  const recordedStopRef = useRef<string | null>(null);

  const matrixRef = useRef<HTMLDivElement | null>(null);
  const rollIntervalRef = useRef<number | null>(null);

  // Whether the persisted global stopwatch belongs to the currently visible rolled question
  const swForCurrent =
    activeStopwatch && currentRoll && activeStopwatch.roll.key === currentRoll.key
      ? activeStopwatch
      : null;

  const swPhase: 'idle' | 'running' | 'paused' | 'stopped' = swForCurrent ? swForCurrent.phase : 'idle';

  const computeSwMs = (sw: ActiveStopwatchState | null): number => {
    if (!sw) return 0;
    if (sw.phase === 'running' && sw.startedAtMs) {
      return sw.accumulatedMs + Math.max(0, Date.now() - sw.startedAtMs);
    }
    return sw.accumulatedMs;
  };

  const swElapsedSec = swForCurrent ? Math.floor(computeSwMs(swForCurrent) / 1000) : 0;

  // Keep UI aligned when notification actions change activeStopwatch externally
  useEffect(() => {
    if (!activeStopwatch) return;
    if (activeStopwatch.phase === 'running' || activeStopwatch.phase === 'paused') {
      if (!currentRoll) {
        setCurrentRoll(activeStopwatch.roll);
        setSubject(activeStopwatch.roll.subject);
        setSelectedYear(activeStopwatch.roll.year);
        setHighlightedKey(activeStopwatch.roll.key);
      }
    }
    if (activeStopwatch.phase === 'stopped') {
      const stopStamp = `${activeStopwatch.roll.key}_${activeStopwatch.updatedAtMs}`;
      if (recordedStopRef.current !== stopStamp) {
        recordedStopRef.current = stopStamp;
        const elapsed = Math.max(1, Math.round(activeStopwatch.accumulatedMs / 1000));
        const spec = getOfficialTarget(activeStopwatch.roll.subject, activeStopwatch.roll.part);
        const updatedRec: DiceRollRecord = {
          ...activeStopwatch.roll,
          elapsedSec: elapsed,
          targetSec: spec.targetSec,
          onTime: elapsed <= spec.targetSec,
        };
        if (currentRoll?.key === updatedRec.key) {
          setCurrentRoll(updatedRec);
        }
        onUpdateDiceHistory(
          [updatedRec, ...diceHistory.filter((d) => d.key !== updatedRec.key)].slice(0, 8),
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStopwatch?.phase, activeStopwatch?.updatedAtMs]);

  useEffect(() => {
    if (!activeStopwatch || activeStopwatch.phase !== 'running') return;
    const iv = window.setInterval(() => setSwTick((t) => t + 1), 250);
    return () => window.clearInterval(iv);
  }, [activeStopwatch?.phase, activeStopwatch?.startedAtMs]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
    };
  }, []);

  const resetStopwatch = () => {
    if (swForCurrent) {
      onChangeStopwatch(null);
    }
  };

  const startStopwatch = () => {
    if (!currentRoll) return;
    hapticTick();
    const spec = getOfficialTarget(currentRoll.subject, currentRoll.part);
    const info = formatQuestionRef(currentRoll.subject, currentRoll.year, currentRoll.part, currentRoll.num, language);
    const isResuming = swForCurrent && swForCurrent.phase === 'paused';
    const next: ActiveStopwatchState = {
      roll: currentRoll,
      label: info.shortTag,
      phase: 'running',
      startedAtMs: Date.now(),
      accumulatedMs: isResuming ? swForCurrent.accumulatedMs : 0,
      targetSec: spec.targetSec,
      updatedAtMs: Date.now(),
    };
    onChangeStopwatch(next);
  };

  const pauseStopwatch = () => {
    if (!swForCurrent || swForCurrent.phase !== 'running') return;
    hapticTick();
    const acc = computeSwMs(swForCurrent);
    onChangeStopwatch({
      ...swForCurrent,
      phase: 'paused',
      startedAtMs: null,
      accumulatedMs: acc,
      updatedAtMs: Date.now(),
    });
  };

  const stopStopwatch = () => {
    if (!swForCurrent || (swForCurrent.phase !== 'running' && swForCurrent.phase !== 'paused')) return;
    hapticTick();
    const totalMs = Math.max(1000, computeSwMs(swForCurrent));
    const elapsed = Math.max(1, Math.round(totalMs / 1000));
    const spec = getOfficialTarget(swForCurrent.roll.subject, swForCurrent.roll.part);
    const now = Date.now();
    recordedStopRef.current = `${swForCurrent.roll.key}_${now}`;
    const updatedRec: DiceRollRecord = {
      ...swForCurrent.roll,
      elapsedSec: elapsed,
      targetSec: spec.targetSec,
      onTime: elapsed <= spec.targetSec,
    };
    setCurrentRoll(updatedRec);
    onUpdateDiceHistory(
      [updatedRec, ...diceHistory.filter((d) => d.key !== updatedRec.key)].slice(0, 8),
    );
    onChangeStopwatch({
      ...swForCurrent,
      roll: updatedRec,
      phase: 'stopped',
      startedAtMs: null,
      accumulatedMs: totalMs,
      updatedAtMs: now,
    });
  };

  const parts = useMemo(() => getPartsForSubject(subject), [subject]);

  const handleSubjectChange = (next: Subject) => {
    hapticTick();
    // Keep any active running/paused stopwatch alive in background!
    setSubject(next);
    setDicePart('all');
    if (activeStopwatch && activeStopwatch.roll.subject === next) {
      setCurrentRoll(activeStopwatch.roll);
      setSelectedYear(activeStopwatch.roll.year);
      setHighlightedKey(activeStopwatch.roll.key);
    } else {
      setCurrentRoll(null);
      setHighlightedKey(null);
    }
  };

  const adjustCount = (key: string, delta: number, label?: string) => {
    hapticTick();
    const prev = questionTracker[key] || 0;
    const nextVal = Math.max(0, Math.min(99, prev + delta));
    const nextMap = { ...questionTracker };
    if (nextVal === 0) delete nextMap[key];
    else nextMap[key] = nextVal;
    onUpdateTracker(nextMap);
    if (delta > 0 && label) {
      onShowToast(
        language === 'en'
          ? `${label} → Done ${nextVal}×!`
          : `${label} → ${nextVal} වන වරටත් කළා!`,
      );
    }
  };

  const totalPerYear = useMemo(
    () => parts.reduce((acc, p) => acc + p.nums.length, 0),
    [parts],
  );

  const subjectStats = useMemo(() => {
    let uniqueDone = 0;
    let totalAttempts = 0;
    let repeatDone = 0;
    const perYear = new Map<number, { done: number; attempts: number }>();
    for (const yr of YEARS) {
      let yDone = 0;
      let yAtt = 0;
      for (const p of parts) {
        for (const n of p.nums) {
          const c = questionTracker[makeQKey(subject, yr, p.part, n)] || 0;
          if (c > 0) {
            uniqueDone++;
            yDone++;
            totalAttempts += c;
            yAtt += c;
            if (c >= 2) repeatDone++;
          }
        }
      }
      perYear.set(yr, { done: yDone, attempts: yAtt });
    }
    const maxQuestions = totalPerYear * YEARS.length;
    return { uniqueDone, totalAttempts, repeatDone, maxQuestions, perYear };
  }, [questionTracker, subject, parts, totalPerYear]);

  const rollDice = () => {
    if (rolling) return;
    const allowedYears = safeYearsOnly ? YEARS.filter((y) => y <= 2024) : YEARS;
    const allowedParts = dicePart === 'all' ? parts : parts.filter((p) => p.part === dicePart);
    const pool: Array<{ year: number; part: QuestionPart; num: number; key: string }> = [];

    for (const y of allowedYears) {
      for (const p of allowedParts) {
        for (const n of p.nums) {
          const key = makeQKey(subject, y, p.part, n);
          const count = questionTracker[key] || 0;
          if (allowRepeats || count === 0) {
            pool.push({ year: y, part: p.part, num: n, key });
          }
        }
      }
    }

    if (pool.length === 0) {
      onShowToast(
        language === 'en'
          ? 'No matching undone questions left! Turn ON "Allow Repeats".'
          : 'ඉතිරි නොකළ ප්‍රශ්න නැත! "Allow Repeats" ON කරන්න.',
        'warn',
      );
      return;
    }

    resetStopwatch();
    setRolling(true);
    hapticTick();
    let ticks = 0;
    const maxTicks = 9;
    if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);

    rollIntervalRef.current = window.setInterval(() => {
      const sample = pool[Math.floor(Math.random() * pool.length)];
      const formatted = formatQuestionRef(subject, sample.year, sample.part, sample.num, language);
      setPreviewLabel(formatted.shortTag);
      ticks++;

      if (ticks >= maxTicks) {
        if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
        const winner = pool[Math.floor(Math.random() * pool.length)];
        const rec: DiceRollRecord = {
          id: uid('roll'),
          key: winner.key,
          subject,
          year: winner.year,
          part: winner.part,
          num: winner.num,
          rolledAt: new Date().toISOString(),
        };
        setCurrentRoll(rec);
        setSelectedYear(winner.year);
        setHighlightedKey(winner.key);
        setRolling(false);
        setPreviewLabel('');
        hapticTick();
        onUpdateDiceHistory([rec, ...diceHistory.filter((d) => d.key !== rec.key)].slice(0, 8));
      }
    }, 65);
  };

  const subjectHistory = useMemo(
    () => diceHistory.filter((d) => d.subject === subject).slice(0, 6),
    [diceHistory, subject],
  );

  const rollCount = currentRoll ? questionTracker[currentRoll.key] || 0 : 0;
  const rollInfo = currentRoll
    ? formatQuestionRef(currentRoll.subject, currentRoll.year, currentRoll.part, currentRoll.num, language)
    : null;
  const rollTarget = currentRoll ? getOfficialTarget(currentRoll.subject, currentRoll.part) : null;

  const yearStat = subjectStats.perYear.get(selectedYear) || { done: 0, attempts: 0 };
  const yearPct = Math.round((yearStat.done / Math.max(1, totalPerYear)) * 100);
  const overallPct = Math.round((subjectStats.uniqueDone / Math.max(1, subjectStats.maxQuestions)) * 100);

  return (
    <div className="space-y-4">
      {/* 1. Subject Selector FIRST (Physics / Chemistry / Combined Maths) */}
      <div className="space-y-2">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          {language === 'en' ? '1. Select Subject (2010–2026)' : '1. විෂය තෝරන්න (2010–2026)'}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(['physics', 'chemistry', 'maths'] as Subject[]).map((sub) => {
            const active = subject === sub;
            const meta = SUBJECT_META[sub];
            return (
              <button
                key={sub}
                type="button"
                onClick={() => handleSubjectChange(sub)}
                className={`py-2.5 px-2 rounded-2xl text-xs font-extrabold border transition-all flex items-center justify-center gap-1.5 ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.22)]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#FFFFFF' : meta.color }}
                />
                <span className="truncate">{language === 'en' ? meta.shortEn : meta.shortSi}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Overall Subject Stats Card */}
      <div className="apex-card rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-500">
            {language === 'en' ? `${SUBJECT_META[subject].en} Progress` : `${SUBJECT_META[subject].si} ප්‍රගතිය`}
          </p>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {subjectStats.uniqueDone} <span className="text-xs font-semibold text-slate-400">/ {subjectStats.maxQuestions}</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
            {language === 'en'
              ? `${subjectStats.totalAttempts} total passes • ${subjectStats.repeatDone} repeated (2×+)`
              : `මුළු වාර ${subjectStats.totalAttempts} • දෙපාරක්+ කළ ඒවා ${subjectStats.repeatDone}`}
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex flex-col items-center justify-center shrink-0">
          <span className="text-base font-black text-[#2563EB] tabular-nums">{overallPct}%</span>
          <span className="text-[9px] font-bold text-blue-600">DONE</span>
        </div>
      </div>

      {/* 2. DICE / RANDOM QUESTION PICKER ("දාදු කැටය") */}
      <section className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#EFF6FF] via-white to-[#F5F3FF] border border-blue-200 shadow-[0_8px_28px_rgba(37,99,235,0.08)] space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <span className={`w-8 h-8 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 ${rolling ? 'animate-spin' : ''}`}>
                <Dices className="w-5 h-5" />
              </span>
              {language === 'en' ? 'Random Question Dice' : 'දාදු කැටය (Random ප්‍රශ්න)'}
            </h3>
            <p className="text-[11px] text-slate-600 mt-1">
              {language === 'en'
                ? 'Roll a surprise question across 2010–2026 — repeats allowed!'
                : '2010–2026 අතරින් අහඹු ප්‍රශ්නයක් එයි — දෙපාරක්/තුන්පාරක් වුණත් ආයෙත් කරන්න!'}
            </p>
          </div>
        </div>

        {/* Part Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setDicePart('all')}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border ${
              dicePart === 'all' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {language === 'en' ? 'All Parts' : 'සියල්ල'}
          </button>
          {parts.map((p) => (
            <button
              key={p.part}
              type="button"
              onClick={() => setDicePart(p.part)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border ${
                dicePart === p.part ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {p.shortEn}
            </button>
          ))}
        </div>

        {/* Toggle Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAllowRepeats((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
              allowRepeats
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {allowRepeats
              ? language === 'en' ? '✓ Repeats Allowed (1×/2×/3×)' : '✓ දෙපාරක්+ එන්න පුළුවන්'
              : language === 'en' ? 'Only New (0×) Questions' : 'නොකළ (0×) ඒවා පමණයි'}
          </button>
          <button
            type="button"
            onClick={() => setSafeYearsOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
              safeYearsOnly
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {safeYearsOnly ? '2010–2024 (25/26 Safe)' : '2010–2026 (All)'}
          </button>
        </div>

        {/* Roll Trigger Button */}
        <button
          type="button"
          onClick={rollDice}
          disabled={rolling}
          className="apex-btn-primary w-full py-3.5 text-sm font-extrabold rounded-2xl"
        >
          <Dices className={`w-5 h-5 ${rolling ? 'animate-spin' : ''}`} />
          {rolling
            ? previewLabel || (language === 'en' ? 'Rolling…' : 'කරකවමින්…')
            : language === 'en'
              ? 'Roll Random Question'
              : 'දාදු කැටය කරකවන්න!'}
        </button>

        {/* Rolled Result Card */}
        {currentRoll && rollInfo && rollTarget && !rolling && (() => {
          const targetSec = rollTarget.targetSec;
          const pct = Math.min(100, Math.round((swElapsedSec / Math.max(1, targetSec)) * 100));
          const isOvertime = swElapsedSec > targetSec;
          const diffSec = Math.abs(swElapsedSec - targetSec);
          const isFast = swPhase === 'stopped' && swElapsedSec <= Math.round(targetSec * 0.85);
          const isOnTime = swPhase === 'stopped' && swElapsedSec <= targetSec;

          return (
          <div className="modal-pop rounded-2xl bg-white border-2 border-[#2563EB]/30 p-4 space-y-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold text-[#2563EB] uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {language === 'en' ? 'Your Challenge' : 'ඔබට ආපු ප්‍රශ්නය'}
                </p>
                <p className="text-lg font-black text-slate-900 mt-0.5 leading-snug">
                  {rollInfo.title}
                </p>
                <p className="text-sm font-bold text-slate-700 font-sinhala">
                  {rollInfo.subtitle}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                  rollCount === 0
                    ? 'bg-slate-100 text-slate-600'
                    : rollCount === 1
                      ? 'bg-blue-100 text-[#2563EB]'
                      : rollCount === 2
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                }`}
              >
                {rollCount === 0
                  ? language === 'en' ? 'NEW (0×)' : 'අලුත් (0×)'
                  : language === 'en' ? `Done ${rollCount}×` : `කළා ${rollCount}×`}
              </span>
            </div>

            {/* Official SL A/L Exam Timing Stopwatch Panel */}
            <div className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
              swPhase === 'stopped'
                ? isOnTime
                  ? 'bg-emerald-50/80 border-emerald-200'
                  : 'bg-red-50/80 border-red-200'
                : isOvertime && swPhase !== 'idle'
                  ? 'bg-red-50/60 border-red-200'
                  : 'bg-slate-50 border-slate-200/90'
            }`}>
              {/* Target Time Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700">
                  <Target className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  {language === 'en'
                    ? `Exam Target: ${formatDuration(targetSec)}`
                    : `විභාග ඉලක්කය: ${formatDuration(targetSec)}`}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 text-right truncate">
                  {language === 'en' ? rollTarget.formulaEn : rollTarget.formulaSi}
                </span>
              </div>

              {/* IDLE STATE — Big inviting Start button */}
              {swPhase === 'idle' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={startStopwatch}
                    className="apex-btn w-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white py-3 text-sm font-extrabold rounded-xl shadow-[0_6px_16px_rgba(37,99,235,0.22)]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {language === 'en'
                      ? `Start Stopwatch (${formatStopwatch(targetSec)} target)`
                      : `Start කරන්න (Stopwatch • ඉලක්කය ${formatStopwatch(targetSec)})`}
                  </button>
                  <p className="text-[10px] text-slate-500 leading-snug text-center">
                    {language === 'en' ? rollTarget.tipEn : rollTarget.tipSi}
                  </p>
                </div>
              )}

              {/* RUNNING / PAUSED STATE */}
              {(swPhase === 'running' || swPhase === 'paused') && (
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className={`text-3xl font-black font-mono tabular-nums tracking-tight ${
                        isOvertime ? 'text-[#DC2626]' : swPhase === 'paused' ? 'text-slate-500' : 'text-slate-900'
                      }`}>
                        {formatStopwatch(swElapsedSec)}
                      </span>
                      <span className="text-xs font-bold text-slate-400 font-mono tabular-nums">
                        / {formatStopwatch(targetSec)}
                      </span>
                    </div>
                    {isOvertime ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold tabular-nums animate-pulse">
                        +{formatStopwatch(diffSec)} {language === 'en' ? 'LATE' : 'පරක්කුයි'}
                      </span>
                    ) : swPhase === 'paused' ? (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-extrabold">
                        {language === 'en' ? 'PAUSED' : 'නැවතී ඇත'}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700 font-mono tabular-nums">
                        {formatStopwatch(diffSec)} {language === 'en' ? 'left' : 'ඉතිරි'}
                      </span>
                    )}
                  </div>

                  {/* Live Color-Coded Progress Bar */}
                  <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOvertime
                          ? 'bg-[#DC2626]'
                          : pct >= 80
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={swPhase === 'running' ? pauseStopwatch : startStopwatch}
                      className="apex-btn-outline py-2.5 text-xs font-extrabold rounded-xl"
                    >
                      {swPhase === 'running' ? (
                        <>
                          <Pause className="w-4 h-4" />
                          {language === 'en' ? 'Pause' : 'Pause'}
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          {language === 'en' ? 'Resume' : 'ඉදිරියට'}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopStopwatch}
                      className="apex-btn bg-[#DC2626] hover:bg-red-700 text-white py-2.5 text-xs font-extrabold rounded-xl shadow-[0_6px_14px_rgba(220,38,38,0.25)]"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      {language === 'en' ? 'Stop & Check' : 'Stop (කාලය බලන්න)'}
                    </button>
                  </div>
                </div>
              )}

              {/* STOPPED VERDICT STATE */}
              {swPhase === 'stopped' && (
                <div className="space-y-2.5 modal-pop">
                  <div className="flex items-start gap-2.5">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                      isOnTime ? 'bg-emerald-500 text-white' : 'bg-[#DC2626] text-white'
                    }`}>
                      {isFast ? (
                        <Trophy className="w-5 h-5" />
                      ) : isOnTime ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <AlertTriangle className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-extrabold leading-snug ${
                        isOnTime ? 'text-emerald-800' : 'text-red-800'
                      }`}>
                        {isFast
                          ? language === 'en'
                            ? `Awesome! Finished ${formatDuration(diffSec)} ahead of exam pace! 🏆`
                            : `සුපිරියි! විභාග වේලාවට වඩා ${formatDuration(diffSec)} කලින් හැදුවා! 🏆`
                          : isOnTime
                            ? language === 'en'
                              ? `Great job! Right on exam pace (${formatDuration(diffSec)} to spare).`
                              : `හොඳයි! නියමිත කාලය ඇතුළත හැදුවා (${formatDuration(diffSec)} ඉතිරි).`
                            : language === 'en'
                              ? `Late by ${formatDuration(diffSec)}! Keep practicing to beat exam pace.`
                              : `ඔයා ${formatDuration(diffSec)} පරක්කු වෙලා හැදුවේ. තව උත්සාහ කරන්න!`}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[11px] font-bold tabular-nums text-slate-600">
                        <span>
                          {language === 'en' ? 'Your time' : 'ඔබේ කාලය'}:{' '}
                          <span className={isOnTime ? 'text-emerald-700' : 'text-[#DC2626]'}>
                            {formatDuration(swElapsedSec)}
                          </span>
                        </span>
                        <span>
                          {language === 'en' ? 'Target' : 'ඉලක්කය'}: {formatDuration(targetSec)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetStopwatch}
                    className="apex-btn-outline w-full py-2 text-[11px] font-bold rounded-xl"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {language === 'en' ? 'Retry Timer' : 'නැවත Stopwatch උත්සාහ කරන්න'}
                  </button>
                </div>
              )}
            </div>

            {rollCount >= 1 && (
              <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-1.5">
                {language === 'en'
                  ? `Already solved ${rollCount} time(s)! Doing it again locks it forever (+1 to mark ${rollCount + 1}×).`
                  : `මේක කලින් ${rollCount} වතාවක් කරලා තියෙනවා! ආයෙත් කරලා ${rollCount + 1}× දාගන්න.`}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => adjustCount(currentRoll.key, 1, rollInfo.shortTag)}
                className="apex-btn flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-extrabold rounded-xl"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                {rollCount === 0
                  ? language === 'en' ? 'Mark Done (1×)' : 'කළා! (1×)'
                  : language === 'en' ? `Done Again (${rollCount + 1}×)` : `ආයෙත් කළා (${rollCount + 1}×)`}
              </button>
              {rollCount > 0 && (
                <button
                  type="button"
                  onClick={() => adjustCount(currentRoll.key, -1)}
                  className="apex-btn-outline px-3 py-2.5 text-xs rounded-xl"
                  title="Undo 1"
                >
                  <Minus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onSendToVault(currentRoll.subject, rollInfo.shortTag)}
                className="apex-btn-soft px-3 py-2.5 text-xs rounded-xl"
                title="Save to Mistake Vault"
              >
                <BookmarkPlus className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedYear(currentRoll.year);
                setHighlightedKey(currentRoll.key);
                matrixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="w-full text-[11px] font-bold text-[#2563EB] hover:underline"
            >
              {language === 'en' ? `Jump to ${currentRoll.year} in tracker below ↓` : `පහළින් ${currentRoll.year} පේපර් එකට යන්න ↓`}
            </button>
          </div>
          );
        })()}

        {/* Collapsible Official SL A/L Timing Reference */}
        <div className="rounded-2xl bg-white/80 border border-blue-100 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTimingGuide((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-extrabold text-slate-700 hover:bg-blue-50/50 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
              {language === 'en'
                ? 'Official SL A/L Timing Targets (Per Question)'
                : 'නිල ලංකා A/L විභාග කාල සීමාවන් (එක් ප්‍රශ්නයකට)'}
            </span>
            {showTimingGuide ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {showTimingGuide && (
            <div className="px-3.5 pb-3.5 pt-1 text-[11px] text-slate-600 space-y-2 border-t border-slate-100">
              <div className="grid grid-cols-3 gap-1.5 font-extrabold text-[10px] text-slate-400 uppercase pt-1">
                <span>{language === 'en' ? 'Subject' : 'විෂය'}</span>
                <span>{language === 'en' ? 'Part' : 'කොටස'}</span>
                <span className="text-right">{language === 'en' ? 'Target / Q' : 'ඉලක්කය'}</span>
              </div>
              <div className="divide-y divide-slate-100 tabular-nums">
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Physics</span>
                  <span>MCQ (50/2h)</span>
                  <span className="text-right font-extrabold text-[#2563EB]">2m 24s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Physics</span>
                  <span>Struct (40%)</span>
                  <span className="text-right font-extrabold text-[#2563EB]">18m 00s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Physics</span>
                  <span>Essay (60%)</span>
                  <span className="text-right font-extrabold text-[#2563EB]">27m 00s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Chemistry</span>
                  <span>MCQ (50/2h)</span>
                  <span className="text-right font-extrabold text-emerald-600">2m 24s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Chemistry</span>
                  <span>Struct (40%)</span>
                  <span className="text-right font-extrabold text-emerald-600">18m 00s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Chemistry</span>
                  <span>Essay (B/C 60%)</span>
                  <span className="text-right font-extrabold text-emerald-600">27m 00s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Maths I & II</span>
                  <span>Part A (10 • 25%)</span>
                  <span className="text-right font-extrabold text-amber-600">4m 30s</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 py-1.5">
                  <span className="font-bold text-slate-800">Maths I & II</span>
                  <span>Part B (5 • 75%)</span>
                  <span className="text-right font-extrabold text-amber-600">27m 00s</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 leading-snug pt-0.5">
                {language === 'en'
                  ? 'Based on official Doenets 3h Paper II (+10m reading) & 2h Paper I mark ratios. Every paper sums to exactly 100% of exam time!'
                  : 'නිල Doenets විභාග කාල (Paper I පැය 2, Paper II පැය 3 + මිනි 10 කියවීම) ලකුණු අනුපාතයට ගණනය කර ඇත.'}
              </p>
            </div>
          )}
        </div>

        {/* Recent Rolls */}
        {subjectHistory.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
              <History className="w-3 h-3" /> {language === 'en' ? 'Recent Rolls' : 'මෑතකදී ආපු ප්‍රශ්න'}
            </p>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {subjectHistory.map((h) => {
                const info = formatQuestionRef(h.subject, h.year, h.part, h.num, language);
                const c = questionTracker[h.key] || 0;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      resetStopwatch();
                      setCurrentRoll(h);
                      setSelectedYear(h.year);
                      setHighlightedKey(h.key);
                      if (typeof h.elapsedSec === 'number') {
                        const spec = getOfficialTarget(h.subject, h.part);
                        const info = formatQuestionRef(h.subject, h.year, h.part, h.num, language);
                        onChangeStopwatch({
                          roll: h,
                          label: info.shortTag,
                          phase: 'stopped',
                          startedAtMs: null,
                          accumulatedMs: h.elapsedSec * 1000,
                          targetSec: spec.targetSec,
                          updatedAtMs: Date.now(),
                        });
                      }
                    }}
                    className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-700 whitespace-nowrap shrink-0 flex items-center gap-1"
                  >
                    <span>{info.shortTag}</span>
                    {typeof h.elapsedSec === 'number' && (
                      <span className={`px-1.5 py-0.2 rounded-full text-[9px] tabular-nums ${
                        h.onTime ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-[#DC2626]'
                      }`}>
                        {formatStopwatch(h.elapsedSec)}
                      </span>
                    )}
                    {c > 0 && (
                      <span className={`px-1.5 py-0.2 rounded-full text-[9px] text-white ${c >= 3 ? 'bg-amber-500' : c === 2 ? 'bg-emerald-500' : 'bg-[#2563EB]'}`}>
                        {c}×
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Year Selector Strip (2010..2026) */}
      <div ref={matrixRef} className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {language === 'en' ? '2. Pick Year (2010 → 2026)' : '2. අවුරුද්ද තෝරන්න (2010 → 2026)'}
          </p>
          <span className="text-[11px] font-bold text-[#2563EB] tabular-nums">
            {selectedYear}: {yearStat.done}/{totalPerYear} ({yearPct}%)
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {YEARS.map((yr) => {
            const st = subjectStats.perYear.get(yr) || { done: 0, attempts: 0 };
            const active = selectedYear === yr;
            const complete = st.done >= totalPerYear;
            const isReserve = yr >= 2025;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  hapticTick();
                  setSelectedYear(yr);
                  setHighlightedKey(null);
                }}
                className={`px-3 py-2 rounded-2xl border text-center whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm'
                    : complete
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : isReserve
                        ? 'bg-amber-50/70 border-amber-200 text-amber-800'
                        : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <p className="text-xs font-extrabold tabular-nums leading-none">{yr}</p>
                <p className={`text-[9px] font-bold mt-1 tabular-nums ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                  {st.done}/{totalPerYear}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Selected Year Question-by-Question Grid */}
      <section className="apex-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {selectedYear} {SUBJECT_META[subject].shortEn}
              {selectedYear >= 2025 && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold align-middle">
                  Reserve
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {language === 'en'
                ? 'Tap a question each time you solve it (1× → 2× → 3×). Auto-saved!'
                : 'ප්‍රශ්නයක් කරන හැම වෙලේම tap කරන්න (1× → 2× → 3×). Auto save වේ!'}
            </p>
          </div>

          {/* +1 / -1 Mode Toggle */}
          <div className="p-0.5 rounded-xl bg-slate-100 flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setTapMode('add')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                tapMode === 'add' ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <Plus className="w-3 h-3" /> +1
            </button>
            <button
              type="button"
              onClick={() => setTapMode('sub')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                tapMode === 'sub' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              <RotateCcw className="w-3 h-3" /> -1
            </button>
          </div>
        </div>

        {/* Question Part Grids */}
        <div className="space-y-4">
          {parts.map((spec) => {
            const pDone = spec.nums.filter((n) => (questionTracker[makeQKey(subject, selectedYear, spec.part, n)] || 0) > 0).length;
            return (
              <div key={spec.part} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-800 font-sinhala">
                    {language === 'en' ? spec.labelEn : spec.labelSi}
                  </p>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0 flex items-center gap-1">
                    {pDone === spec.nums.length && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                    {pDone}/{spec.nums.length}
                  </span>
                </div>
                <div className={`grid gap-1.5 ${spec.part === 'mcq' ? 'grid-cols-10' : spec.nums.length <= 4 ? 'grid-cols-4' : 'grid-cols-6 sm:grid-cols-7'}`}>
                  {spec.nums.map((n) => {
                    const key = makeQKey(subject, selectedYear, spec.part, n);
                    const count = questionTracker[key] || 0;
                    const isHi = highlightedKey === key;
                    const colorCls =
                      count === 0
                        ? 'bg-[#F1F5F9] text-slate-600 border-transparent hover:bg-slate-200'
                        : count === 1
                          ? 'bg-[#2563EB] text-white border-blue-600 shadow-sm'
                          : count === 2
                            ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm'
                            : 'bg-amber-500 text-white border-amber-600 shadow-sm';
                    const info = formatQuestionRef(subject, selectedYear, spec.part, n, language);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => adjustCount(key, tapMode === 'add' ? 1 : -1, info.shortTag)}
                        className={`relative aspect-square rounded-xl border flex flex-col items-center justify-center tabular-nums transition-transform active:scale-90 ${colorCls} ${isHi ? 'ring-2 ring-offset-2 ring-red-500 animate-pulse' : ''}`}
                      >
                        <span className={spec.part === 'mcq' ? 'text-[11px] font-extrabold leading-none' : 'text-xs font-extrabold leading-none'}>
                          {n}
                        </span>
                        {count >= 2 && (
                          <span className="text-[8px] font-black leading-none mt-0.5 opacity-95">
                            {count}×
                          </span>
                        )}
                        {count === 1 && spec.part !== 'mcq' && (
                          <Check className="w-2.5 h-2.5 stroke-[3] mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-bold text-slate-500 pt-2 border-t border-slate-100">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#F1F5F9] border border-slate-200" /> 0×</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#2563EB]" /> 1× ({language === 'en' ? 'Done' : 'කළා'})</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" /> 2× ({language === 'en' ? 'Repeat' : '2 වන වර'})</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-500" /> 3×+ ({language === 'en' ? 'Master' : '3+ වර'})</span>
        </div>
      </section>
    </div>
  );
};
