import React, { useState } from 'react';
import { X, Plus, CheckCircle2, Trash2, CalendarPlus, Clock } from 'lucide-react';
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
    <div
      className="backdrop-enter fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="sheet-enter w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle sm:hidden" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {language === 'en' ? 'Quick Chit & Recall' : 'චිට් එක හා සිහිපත් කිරීම්'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'en' ? 'Save formulas, doubts & +3/+7/+14 recalls' : 'අමතක වූ සූත්‍ර හා සැක ඉක්මනින් සටහන් කරන්න'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-b border-slate-100 bg-slate-50/70 space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder={
              language === 'en'
                ? 'Type formula or doubt (supports $LaTeX$ e.g. $F=BIl$)...'
                : 'සූත්‍රය හෝ සැකය ලියන්න ($LaTeX$ සහය දක්වයි)...'
            }
            className="apex-input w-full resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['maths', 'physics', 'chemistry'] as Subject[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSubject(s)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    subject === s
                      ? `${SUBJECT_META[s].bgClass} ${SUBJECT_META[s].textClass} ${SUBJECT_META[s].borderClass}`
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  {language === 'en' ? SUBJECT_META[s].shortEn : SUBJECT_META[s].shortSi}
                </button>
              ))}
            </div>
            <button type="submit" disabled={!text.trim()} className="apex-btn-primary py-2 px-4 text-xs rounded-full">
              <Plus className="w-4 h-4" />
              {language === 'en' ? 'Save Chit' : 'සුරකින්න'}
            </button>
          </div>
        </form>

        <div className="px-4 pt-3 flex items-center gap-2">
          {([
            ['due', language === 'en' ? 'Due Today' : 'අද'],
            ['all', language === 'en' ? 'All' : 'සියල්ල'],
            ['done', language === 'en' ? 'Done' : 'අවසන්'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                filter === key
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-slate-100 text-slate-500 hover:text-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-10">
              {language === 'en' ? 'Nothing pending here!' : 'මෙහි අයිතම නොමැත.'}
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 flex items-start gap-3 transition-colors ${
                  item.completed ? 'border-slate-100 bg-slate-50 opacity-65' : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  onClick={() => onToggleChit(item.id)}
                  className={`mt-0.5 shrink-0 ${item.completed ? 'text-emerald-600' : 'text-slate-300 hover:text-blue-600'}`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${SUBJECT_META[item.subject].bgClass} ${SUBJECT_META[item.subject].textClass} ${SUBJECT_META[item.subject].borderClass}`}>
                      {language === 'en' ? SUBJECT_META[item.subject].shortEn : SUBJECT_META[item.subject].shortSi}
                    </span>
                    {item.type === 'recall' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        Day +{item.intervalDays ?? 3}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {item.dueDate}
                    </span>
                  </div>
                  <p className={`text-sm ${item.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                    <MathText text={item.text} />
                  </p>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  {!item.completed && (
                    <button
                      onClick={() => onPushToTomorrow(item)}
                      className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
                      title="Add to Tomorrow"
                    >
                      <CalendarPlus className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => onDeleteChit(item.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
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
