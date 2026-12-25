import React, { useState } from 'react';
import { X, Plus, CheckCircle2, Trash2, CalendarPlus, Sparkles, Clock } from 'lucide-react';
import type { ChitItem, Language, Subject } from '../types';
import { SUBJECT_META } from '../i18n';
import { todayISO, uid } from '../db';
import { MathText } from './MathText';

interface ChitModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  chits: ChitItem[];
  onAddChit: (item: ChitItem) => void;
  onToggleChit: (id: string) => void;
  onDeleteChit: (id: string) => void;
  onPushToTomorrow: (chit: ChitItem) => void;
}

export const ChitModal: React.FC<ChitModalProps> = ({
  open,
  onClose,
  language,
  chits,
  onAddChit,
  onToggleChit,
  onDeleteChit,
  onPushToTomorrow,
}) => {
  const [text, setText] = useState('');
  const [subject, setSubject] = useState<Subject>('physics');
  const [filter, setFilter] = useState<'due' | 'all' | 'done'>('due');

  if (!open) return null;

  const today = todayISO();
  const filtered = chits
    .filter((c) => {
      if (filter === 'due') return !c.completed && c.dueDate <= today;
      if (filter === 'done') return c.completed;
      return true;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    onAddChit({
      id: uid('chit'),
      text: cleaned,
      subject,
      type: 'chit',
      createdAt: today,
      dueDate: today,
      completed: false,
    });
    setText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full sm:max-w-xl max-h-[90vh] flex flex-col glass-card rounded-t-3xl sm:rounded-2xl border border-slate-700/70 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-4.5 h-4.5 text-amber-400" />
              {language === 'en' ? '“The Chit” & Spaced Recall (+3/+7/+14)' : '“චිට් එක” හා නැවත සිහිපත් කිරීම්'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {language === 'en'
                ? 'Capture forgotten formulas, doubts & class notes in 3 seconds'
                : 'අමතක වූ සූත්‍ර හා සැක තත්පර 3න් සටහන් කරන්න'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Capture Form */}
        <form onSubmit={handleSubmit} className="p-4 border-b border-slate-800/60 bg-[#0B0F19]/50 space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder={
              language === 'en'
                ? 'Jot formula, concept or doubt (supports $LaTeX$ e.g. $F = BIl$)...'
                : 'සූත්‍රය, සංකල්පය හෝ සැකය ලියන්න ($LaTeX$ සහය දක්වයි)...'
            }
            className="obsidian-input w-full resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['maths', 'physics', 'chemistry'] as Subject[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSubject(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    subject === s
                      ? `${SUBJECT_META[s].bgClass} ${SUBJECT_META[s].textClass} ${SUBJECT_META[s].borderClass}`
                      : 'border-slate-700/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {language === 'en' ? SUBJECT_META[s].shortEn : SUBJECT_META[s].shortSi}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!text.trim()}
              className="obsidian-btn bg-amber-500 text-slate-950 font-bold hover:brightness-110 py-1.5 px-4 text-xs"
            >
              <Plus className="w-4 h-4" />
              {language === 'en' ? 'Capture Chit' : 'සටහන් කරන්න'}
            </button>
          </div>
        </form>

        {/* Filter Tabs */}
        <div className="px-4 pt-3 flex items-center gap-2">
          {([
            ['due', language === 'en' ? 'Due Today' : 'අද කළ යුතු'],
            ['all', language === 'en' ? 'All Queue' : 'සියල්ල'],
            ['done', language === 'en' ? 'Completed' : 'අවසන්'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === key
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-8">
              {language === 'en' ? 'No items in this view — clear mind, sharp focus.' : 'මෙහි අයිතම කිසිවක් නැත.'}
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3 flex items-start gap-3 transition-colors ${
                  item.completed
                    ? 'border-slate-800 bg-slate-900/40 opacity-60'
                    : 'border-slate-700/70 bg-[#131A2A]/90'
                }`}
              >
                <button
                  onClick={() => onToggleChit(item.id)}
                  className={`mt-0.5 shrink-0 ${item.completed ? 'text-emerald-400' : 'text-slate-500 hover:text-emerald-400'}`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SUBJECT_META[item.subject].bgClass} ${SUBJECT_META[item.subject].textClass} ${SUBJECT_META[item.subject].borderClass}`}>
                      {language === 'en' ? SUBJECT_META[item.subject].shortEn : SUBJECT_META[item.subject].shortSi}
                    </span>
                    {item.type === 'recall' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                        Day +{item.intervalDays ?? 3} Recall
                      </span>
                    )}
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {item.dueDate}
                    </span>
                  </div>
                  <p className={`text-sm ${item.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                    <MathText text={item.text} />
                  </p>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  {!item.completed && (
                    <button
                      onClick={() => onPushToTomorrow(item)}
                      title={language === 'en' ? "Add to Tomorrow's Prep" : 'හෙට සැලසුමට එක් කරන්න'}
                      className="p-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => onDeleteChit(item.id)}
                    className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
