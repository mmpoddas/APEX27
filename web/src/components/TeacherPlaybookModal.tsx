import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  GraduationCap,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type { AppState, Language, Subject, TabId } from '../types';
import { TEACHER_PLAYBOOK, type TeacherGuideCard } from '../data/teacherPlaybook';
import { MathText } from './MathText';

interface TeacherPlaybookModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onToggleRule: (ruleId: string) => void;
  onApplyChem80Preset: () => void;
  onNavigateTab: (tab: TabId) => void;
  onShowToast: (msg: string, tone?: 'info' | 'warn') => void;
}

export const TeacherPlaybookModal: React.FC<TeacherPlaybookModalProps> = ({
  open,
  onClose,
  state,
  onToggleRule,
  onApplyChem80Preset,
  onNavigateTab,
  onShowToast,
}) => {
  const [filter, setFilter] = useState<Subject | 'all'>('all');
  const lang: Language = state.settings.language;
  const checkedSet = useMemo(() => new Set(state.settings.teacherChecklist || []), [state.settings.teacherChecklist]);

  useEffect(() => {
    if (!open) return;
    window.__apexPlaybookBack = () => {
      onClose();
      return true;
    };
    return () => {
      delete window.__apexPlaybookBack;
    };
  }, [open, onClose]);

  const totalRules = useMemo(
    () => TEACHER_PLAYBOOK.reduce((acc, card) => acc + card.rules.length, 0),
    [],
  );
  const doneRules = useMemo(
    () =>
      TEACHER_PLAYBOOK.reduce(
        (acc, card) => acc + card.rules.filter((r) => checkedSet.has(r.id)).length,
        0,
      ),
    [checkedSet],
  );

  // Live Amila Sir 50% Paper Gate check from real user scores!
  const paperGate = useMemo(() => {
    const scores = state.classPapers.filter((p) => p.type === 'full').map((p) => p.score);
    const ppScores = state.pastPapers
      .filter((p) => p.fullRound1 && typeof p.round1Score === 'number')
      .map((p) => p.round1Score as number);
    const all = [...scores, ...ppScores];
    if (all.length === 0) return { hasScores: false, avg: 0, readyForFull: false };
    const avg = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
    return { hasScores: true, avg, readyForFull: avg >= 50 };
  }, [state.classPapers, state.pastPapers]);

  const cards = useMemo(
    () => (filter === 'all' ? TEACHER_PLAYBOOK : TEACHER_PLAYBOOK.filter((c) => c.subject === filter)),
    [filter],
  );

  if (!open) return null;

  const handleAction = (key: TeacherGuideCard['actionKey']) => {
    if (key === 'chem_80_preset') {
      onApplyChem80Preset();
      onShowToast(
        lang === 'en'
          ? 'Applied Charitha Sir’s 80.5% Chemistry target!'
          : 'චරිත සර්ගේ 80.5% Chemistry ඉලක්කය දැම්මා!',
      );
      onClose();
      onNavigateTab('vault');
    } else if (key === 'goto_syllabus') {
      onClose();
      onNavigateTab('syllabus');
    } else if (key === 'goto_vault') {
      onClose();
      onNavigateTab('vault');
    } else if (key === 'goto_plan') {
      onClose();
      onNavigateTab('plan');
    } else if (key === 'goto_focus_nap') {
      onClose();
      onNavigateTab('focus');
    }
  };

  return (
    <div
      className="backdrop-enter fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="sheet-enter w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle sm:hidden" />
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                {lang === 'en' ? '7-Master A/L Playbook' : 'ගුරු උපදෙස් 7 — A3 Playbook'}
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {lang === 'en'
                ? `Actionable rules extracted from 7 teacher sessions • ${doneRules}/${totalRules} locked`
                : `ගුරුවරුන් 7 දෙනාගේ වීඩියෝ විශ්ලේෂණයෙන් • ${doneRules}/${totalRules} සම්පූර්ණයි`}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Chips */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-2 overflow-x-auto border-b border-slate-100">
          {([
            { id: 'all', labelEn: 'All (7)', labelSi: 'සියල්ල (7)' },
            { id: 'physics', labelEn: 'Physics (3)', labelSi: 'භෞතික (3)' },
            { id: 'chemistry', labelEn: 'Chemistry (2)', labelSi: 'රසායන (2)' },
            { id: 'maths', labelEn: 'Maths (2)', labelSi: 'ගණිතය (2)' },
          ] as const).map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                filter === chip.id
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {lang === 'en' ? chip.labelEn : chip.labelSi}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Live Amila Sir 50% Paper Gate Widget */}
          <div
            className={`rounded-2xl p-3.5 border flex items-start gap-2.5 ${
              !paperGate.hasScores
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : paperGate.readyForFull
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {paperGate.readyForFull ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="text-xs leading-relaxed">
              <p className="font-extrabold">
                {!paperGate.hasScores
                  ? lang === 'en'
                    ? 'Amila Sir’s 50% Paper Gate — No full paper logged yet'
                    : 'අමිල සර්ගේ 50% නීතිය — තාම Full Paper ලකුණු නැත'
                  : paperGate.readyForFull
                    ? lang === 'en'
                      ? `50% Gate PASSED (Avg: ${paperGate.avg}%) — Run Timed Full Past Papers!`
                      : `50% සීමාව පසු කළා (සාමාන්‍යය: ${paperGate.avg}%) — Timed Full Papers කරන්න!`
                    : lang === 'en'
                      ? `50% Gate (Avg: ${paperGate.avg}%) — Prioritize Classified MCQs + keep sitting class papers!`
                      : `50% සීමාවට අඩුයි (සාමාන්‍යය: ${paperGate.avg}%) — පාඩම් වශයෙන් (Classified) ප්‍රශ්න මුලින් කරන්න!`}
              </p>
              <p className="opacity-80 mt-0.5 text-[11px]">
                {lang === 'en'
                  ? 'Tip: Never skip class papers even at 5–20 marks — they prevent forgetting.'
                  : 'ලකුණු 5–20 වුණත් පේපර් මග හරින්න එපා — අමතක වීම නවතින්නේ එයින්.'}
              </p>
            </div>
          </div>

          {/* Teacher Cards */}
          {cards.map((card) => {
            const done = card.rules.filter((r) => checkedSet.has(r.id)).length;
            return (
              <div
                key={card.id}
                className="rounded-3xl border p-4 space-y-3 bg-white"
                style={{ borderColor: card.border }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                      style={{ backgroundColor: card.softBg, color: card.color }}
                    >
                      <Sparkles className="w-3 h-3" />
                      {lang === 'en' ? card.badgeEn : card.badgeSi}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 mt-1.5">
                      {lang === 'en' ? card.teacher : card.teacherSi}
                    </h3>
                    <p className="text-[10px] font-medium text-slate-400 truncate">
                      {card.sourceTitle}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[11px] font-extrabold text-slate-700 whitespace-nowrap shrink-0 tabular-nums">
                    {done}/{card.rules.length}
                  </span>
                </div>

                <p className="text-xs font-medium text-slate-700 leading-relaxed font-sinhala">
                  {lang === 'en' ? card.coreIdeaEn : card.coreIdeaSi}
                </p>

                <div className="space-y-2">
                  {card.rules.map((r) => {
                    const checked = checkedSet.has(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onToggleRule(r.id)}
                        className={`w-full flex items-start gap-2.5 p-2.5 rounded-2xl border text-left transition-all ${
                          checked
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                            : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4.5 h-4.5 min-w-[18px] min-h-[18px] rounded-md flex items-center justify-center border transition-colors ${
                            checked
                              ? 'bg-emerald-500 border-emerald-600 text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span className={`text-xs leading-relaxed font-sinhala ${checked ? 'line-through opacity-75' : ''}`}>
                          <MathText text={lang === 'en' ? r.en : r.si} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {card.actionKey && (
                  <button
                    type="button"
                    onClick={() => handleAction(card.actionKey)}
                    className="w-full py-2.5 px-3 rounded-2xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98]"
                    style={{ backgroundColor: card.softBg, color: card.color }}
                  >
                    {lang === 'en' ? card.actionLabelEn : card.actionLabelSi}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
