import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Timer,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import type { DailyStudyLog, Language } from '../types';
import {
  addDaysISO,
  daysBetweenLocal,
  getEffectiveHours,
  getExactLocalCountdown,
  getLocalMidnightCountdown,
} from '../db';
import { REALITY_QUOTES } from '../data/teacherPlaybook';
import { TOTAL_MISSION_DAYS } from './Mission218Tracker';

interface UrgencyWakeupModalProps {
  open: boolean;
  onClose: () => void;
  onStartDeepWork: () => void;
  language: Language;
  personalVow: string;
  missionStartDate: string;
  studyLogs: DailyStudyLog[];
  recoveryThresholdHours: number;
  dailyTargetHours: number;
  includeClassHours?: boolean;
}

export const UrgencyWakeupModal: React.FC<UrgencyWakeupModalProps> = ({
  open,
  onClose,
  onStartDeepWork,
  language,
  personalVow,
  missionStartDate,
  studyLogs,
  recoveryThresholdHours,
  dailyTargetHours,
  includeClassHours = true,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [lockSeconds, setLockSeconds] = useState(3);
  const [quoteIdx] = useState(() => Math.floor(Math.random() * REALITY_QUOTES.length));

  useEffect(() => {
    if (!open) return;
    setLockSeconds(3);
    const lockTimer = window.setInterval(() => {
      setLockSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.clearInterval(lockTimer);
      window.clearInterval(clockTimer);
    };
  }, [open]);

  // Register Android back handler (only closes after 3s lock so student sees reality!)
  useEffect(() => {
    if (!open) return;
    window.__apexUrgencyBack = () => {
      if (lockSeconds === 0) onClose();
      return true;
    };
    return () => {
      delete window.__apexUrgencyBack;
    };
  }, [open, lockSeconds, onClose]);

  const stats = useMemo(() => {
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const logMap = new Map(studyLogs.map((l) => [l.date, l]));
    const dayNum = Math.max(1, Math.min(TOTAL_MISSION_DAYS, daysBetweenLocal(missionStartDate, localToday) + 1));
    let missed = 0;
    for (let i = 0; i < TOTAL_MISSION_DAYS; i++) {
      const dt = addDaysISO(missionStartDate, i);
      if (dt >= localToday) break;
      const hrs = getEffectiveHours(logMap.get(dt), includeClassHours);
      if (hrs < recoveryThresholdHours) missed++;
    }
    const todayLog = logMap.get(localToday);
    const todayHrs = getEffectiveHours(todayLog, includeClassHours);
    const examCd = getExactLocalCountdown('2027-08-01', now);
    const sylCd = getExactLocalCountdown('2027-06-30', now);
    const midCd = getLocalMidnightCountdown(now);
    return { dayNum, missed, todayHrs, examCd, sylCd, midCd };
  }, [now, missionStartDate, studyLogs, recoveryThresholdHours, includeClassHours]);

  if (!open) return null;

  const quote = REALITY_QUOTES[quoteIdx % REALITY_QUOTES.length];
  const pad2 = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="backdrop-enter fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md">
      <div className="modal-pop w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white rounded-3xl border-2 border-red-300 shadow-[0_24px_60px_rgba(220,38,38,0.28)]">
        {/* Top Crimson Reality Bar */}
        <div className="bg-gradient-to-r from-[#DC2626] to-[#B91C1C] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 animate-pulse" />
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {language === 'en' ? 'WAKE-UP REALITY CHECK' : 'යථාර්ථය මතක් කරගන්න!'}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold tabular-nums">
              DAY {stats.dayNum} / 218
            </span>
          </div>

          <h2 className="mt-2.5 text-lg font-extrabold leading-snug font-sinhala">
            {language === 'en'
              ? '2026 FFF is staring at you. Will August 2027 repeat it?'
              : '2026 FFF තාම එතනමයි! අදත් නිකන් ගියොත් 2027 අගෝස්තුත් එහෙමමයි!'}
          </h2>

          {/* FFF Result Pills */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-full bg-white text-[#DC2626] text-[11px] font-black">
              Maths: F
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white text-[#DC2626] text-[11px] font-black">
              Physics: F
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white text-[#DC2626] text-[11px] font-black">
              Chemistry: F
            </span>
            <span className="text-[11px] font-bold text-red-100 ml-auto">
              → TARGET: A A A
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Live Second-by-Second Local Countdown */}
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-center space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-red-700">
              {language === 'en' ? 'TIME LEFT TO A/L EXAM (AUG 1, 2027)' : 'A/L විභාගයට ඉතිරි සැබෑ කාලය (අගෝ 1, 2027)'}
            </p>
            <div className="flex items-center justify-center gap-2 font-mono tabular-nums">
              <TimeUnit value={String(stats.examCd.days)} label={language === 'en' ? 'DAYS' : 'දින'} />
              <span className="text-red-400 font-black text-lg">:</span>
              <TimeUnit value={pad2(stats.examCd.hours)} label={language === 'en' ? 'HRS' : 'පැය'} />
              <span className="text-red-400 font-black text-lg">:</span>
              <TimeUnit value={pad2(stats.examCd.minutes)} label={language === 'en' ? 'MIN' : 'මිනි'} />
              <span className="text-red-400 font-black text-lg">:</span>
              <TimeUnit value={pad2(stats.examCd.seconds)} label={language === 'en' ? 'SEC' : 'තත්'} danger />
            </div>
            <p className="text-[11px] font-bold text-red-800 pt-0.5">
              {language === 'en'
                ? `Syllabus Deadline (Jun 30): ${stats.sylCd.days}d left • Dec & Apr fly like 1 month!`
                : `නිර්දේශය අවසන් (ජූනි 30): දින ${stats.sylCd.days}යි • ජූලි නෑ කියලා හිතන්න!`}
            </p>
          </div>

          {/* Live Accountability Tiles */}
          <div className="grid grid-cols-3 gap-2">
            <div className={`rounded-2xl p-2.5 text-center border ${stats.missed > 0 ? 'bg-red-600 text-white border-red-700' : 'bg-slate-50 text-slate-900 border-slate-200'}`}>
              <p className="text-lg font-extrabold tabular-nums leading-tight">{stats.missed}</p>
              <p className={`text-[10px] font-bold ${stats.missed > 0 ? 'text-red-100' : 'text-slate-500'}`}>
                {language === 'en' ? 'Red Missed' : 'මග හැරුණු'}
              </p>
            </div>
            <div className={`rounded-2xl p-2.5 text-center border ${stats.todayHrs < recoveryThresholdHours ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-emerald-50 text-emerald-900 border-emerald-200'}`}>
              <p className="text-lg font-extrabold tabular-nums leading-tight">{stats.todayHrs}h</p>
              <p className="text-[10px] font-bold opacity-80">
                {language === 'en' ? `Today / ${dailyTargetHours}h` : `අද / ${dailyTargetHours}h`}
              </p>
            </div>
            <div className="rounded-2xl p-2.5 text-center border bg-slate-50 text-slate-900 border-slate-200">
              <p className="text-sm font-extrabold font-mono tabular-nums leading-tight mt-0.5 flex items-center justify-center gap-0.5">
                <Clock className="w-3 h-3 text-red-500" />
                {pad2(stats.midCd.hours)}:{pad2(stats.midCd.minutes)}
              </p>
              <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                {language === 'en' ? 'Left Today' : 'අද ඉතිරි'}
              </p>
            </div>
          </div>

          {/* Personal Vow */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
              {language === 'en' ? 'YOUR PROMISE' : 'ඔබේ පොරොන්දුව'}
            </p>
            <p className="text-xs font-bold text-slate-800 leading-relaxed font-sinhala">
              “{personalVow}”
            </p>
          </div>

          {/* Teacher Reality Quote */}
          <div className="flex items-start gap-2.5 px-1">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800 font-sinhala">
                {language === 'en' ? quote.en : quote.si}
              </p>
              <p className="text-[10px] font-bold text-slate-400 mt-0.5">— {quote.tag}</p>
            </div>
          </div>

          {/* CTAs */}
          <div className="space-y-2 pt-1">
            <button
              disabled={lockSeconds > 0}
              onClick={onClose}
              className="apex-btn w-full py-3.5 rounded-2xl text-sm font-extrabold bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-[0_8px_20px_rgba(220,38,38,0.28)] disabled:opacity-60"
            >
              <Flame className="w-4 h-4" />
              {lockSeconds > 0
                ? language === 'en'
                  ? `READ THIS… (${lockSeconds}s)`
                  : `හොඳට කියවන්න… (${lockSeconds}s)`
                : language === 'en'
                  ? `I REFUSE TO FAIL — START DAY ${stats.dayNum}`
                  : `FFF මකනවා — දින ${stats.dayNum} අරඹමු!`}
            </button>

            <button
              onClick={() => {
                onClose();
                onStartDeepWork();
              }}
              className="apex-btn-soft w-full py-2.5 text-xs font-bold rounded-2xl"
            >
              <Timer className="w-3.5 h-3.5" />
              {language === 'en' ? 'Jump straight to 2h Deep Work Timer' : 'කෙලින්ම පැය 2 Deep Work Timer අරඹන්න'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const TimeUnit: React.FC<{ value: string; label: string; danger?: boolean }> = ({ value, label, danger }) => (
  <div className={`min-w-[48px] rounded-xl px-2 py-1.5 border ${danger ? 'bg-[#DC2626] text-white border-red-700' : 'bg-white text-slate-900 border-red-200'}`}>
    <p className="text-lg font-black leading-none">{value}</p>
    <p className={`text-[9px] font-bold mt-0.5 ${danger ? 'text-red-100' : 'text-slate-400'}`}>{label}</p>
  </div>
);
