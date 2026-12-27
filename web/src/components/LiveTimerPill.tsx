import React, { useEffect, useState } from 'react';
import { Timer, Zap } from 'lucide-react';
import type { ActiveFocusTimerState, ActiveStopwatchState, TabId } from '../types';

interface LiveTimerPillProps {
  activeTab: TabId;
  stopwatch: ActiveStopwatchState | null;
  focusTimer: ActiveFocusTimerState | null;
  onOpenStopwatch: () => void;
  onOpenFocus: () => void;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const LiveTimerPill: React.FC<LiveTimerPillProps> = ({
  activeTab,
  stopwatch,
  focusTimer,
  onOpenStopwatch,
  onOpenFocus,
}) => {
  const [, setTick] = useState(0);

  const showSw =
    !!stopwatch &&
    (stopwatch.phase === 'running' || stopwatch.phase === 'paused') &&
    activeTab !== 'vault';

  const showFocus =
    !!focusTimer &&
    ((focusTimer.phase === 'running' && !!focusTimer.endAtMs && focusTimer.endAtMs > Date.now()) ||
      (focusTimer.phase === 'paused' && focusTimer.remainingSec > 0)) &&
    activeTab !== 'focus';

  const anyRunning =
    (showSw && stopwatch?.phase === 'running') ||
    (showFocus && focusTimer?.phase === 'running');

  useEffect(() => {
    if (!anyRunning) return;
    const iv = window.setInterval(() => setTick((t) => t + 1), 500);
    return () => window.clearInterval(iv);
  }, [anyRunning]);

  if (!showSw && !showFocus) return null;

  let swElapsed = 0;
  if (showSw && stopwatch) {
    const ms =
      stopwatch.phase === 'running' && stopwatch.startedAtMs
        ? stopwatch.accumulatedMs + Math.max(0, Date.now() - stopwatch.startedAtMs)
        : stopwatch.accumulatedMs;
    swElapsed = Math.floor(ms / 1000);
  }
  const swLate = showSw && stopwatch ? swElapsed > stopwatch.targetSec : false;

  let focusRem = 0;
  if (showFocus && focusTimer) {
    focusRem =
      focusTimer.phase === 'running' && focusTimer.endAtMs
        ? Math.max(0, Math.round((focusTimer.endAtMs - Date.now()) / 1000))
        : focusTimer.remainingSec;
  }

  return (
    <div className="fixed left-4 bottom-20 lg:bottom-5 lg:left-[17rem] z-30 flex flex-col gap-1.5 pointer-events-none">
      {showSw && stopwatch && (
        <button
          type="button"
          onClick={onOpenStopwatch}
          className={`pointer-events-auto h-10 px-3 rounded-full shadow-[0_8px_22px_rgba(15,23,42,0.22)] flex items-center gap-2 text-xs font-extrabold text-white active:scale-95 transition-transform ${
            swLate ? 'bg-[#DC2626]' : 'bg-slate-900'
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${
            stopwatch.phase === 'running' ? (swLate ? 'bg-white animate-pulse' : 'bg-emerald-400 animate-pulse') : 'bg-amber-400'
          }`} />
          <Timer className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums">{fmtSec(swElapsed)}</span>
          <span className="text-[10px] font-semibold text-white/75 truncate max-w-[92px]">
            {stopwatch.label}
          </span>
        </button>
      )}
      {showFocus && focusTimer && (
        <button
          type="button"
          onClick={onOpenFocus}
          className="pointer-events-auto h-10 px-3 rounded-full bg-[#2563EB] shadow-[0_8px_22px_rgba(37,99,235,0.32)] flex items-center gap-2 text-xs font-extrabold text-white active:scale-95 transition-transform"
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${
            focusTimer.phase === 'running' ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'
          }`} />
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums">{fmtSec(focusRem)}</span>
          <span className="text-[10px] font-semibold text-white/80 truncate max-w-[80px]">
            Focus
          </span>
        </button>
      )}
    </div>
  );
};
