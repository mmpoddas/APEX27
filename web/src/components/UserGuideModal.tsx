import React, { useEffect, useState } from 'react';
import {
  X,
  Home,
  BookOpen,
  Clock,
  FileText,
  CalendarCheck,
  ShieldCheck,
  Sparkles,
  PlusCircle,
} from 'lucide-react';
import type { Language } from '../types';

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  onToggleLanguage: () => void;
}

interface GuideStep {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  titleEn: string;
  titleSi: string;
  pointsEn: string[];
  pointsSi: string[];
}

const GUIDE_SECTIONS: GuideStep[] = [
  {
    icon: Sparkles,
    color: 'bg-blue-50 text-blue-600 border-blue-100',
    titleEn: '1. Your 7-Month Mission (F3 → A3)',
    titleSi: '1. ඔබේ මාස 7 මෙහෙයුම (F3 → A3)',
    pointsEn: [
      'Finish all syllabus units before June 30, 2027.',
      'Keep July 1–31 strictly for full timed past papers & revision.',
      'August 1, 2027 is Exam Day — every daily hour matters!',
    ],
    pointsSi: [
      '2027 ජූනි 30ට කලින් විෂය නිර්දේශයේ සියලුම ඒකක අවසන් කරන්න.',
      '2027 ජූලි මාසය පූර්ණ ප්‍රශ්න පත්‍ර (Full Papers) සඳහා පමණක් වෙන් කරන්න.',
      '2027 අගෝස්තු 1 විභාග දිනයයි — සෑම දිනකම වැඩ කරන පැය ගණන වටිනවා!',
    ],
  },
  {
    icon: Home,
    color: 'bg-rose-50 text-rose-600 border-rose-100',
    titleEn: '2. Home Tab (Daily Control)',
    titleSi: '2. Home (මුල් පිටුව)',
    pointsEn: [
      'FFF Wake-Up Popup: Triggers every app open with live Aug 2027 countdown & your personal promise.',
      '2026 Reality Card: Tap "Edit" to customize your vow or tap "FFF Wake-Up" anytime you feel lazy.',
      'Mission 218 Tracker: Days 1 → 218 using local 24h midnight rollover. Missed days turn RED — tap any day to log/edit hours!',
      '7-Master Playbook: Tap the Playbook card for real strategies from all 7 A/L teachers (including Charitha Sir’s 80.5 Chem preset & Amila Sir’s 50% paper gate).',
      'Balance Guard: Keep all 3 subjects above 25% weekly to avoid A-S-S imbalance.',
    ],
    pointsSi: [
      'FFF Wake-Up: ඇප් එක open කරන හැම වෙලේම සැබෑ කාලය සහ 2026 FFF යථාර්ථය පෙන්වයි.',
      '2026 Reality Card: "Edit" ඔබලා ඔබේ පොරොන්දුව වෙනස් කරන්න; කම්මැලි හිතුණම "FFF Wake-Up" ඔබන්න.',
      'Mission 218 Tracker: දින 1 → 218 local time 24h rollover එක්ක! මග හැරුණු දවස් රතු වෙනවා — ඕනෑම දිනයක් ඔබලා පැය සටහන් කරන්න.',
      'ගුරු උපදෙස් 7 (Playbook): ගුරුවරුන් 7 දෙනාගේම සැලසුම්, චරිත සර්ගේ 80.5 Chemistry preset හා අමිල සර්ගේ 50% paper gate මෙහි ඇත.',
      'Balance Guard: විෂය 3ම සතියකට 25%ට වඩා ඉහළින් තබාගන්න.',
    ],
  },
  {
    icon: BookOpen,
    color: 'bg-amber-50 text-amber-600 border-amber-100',
    titleEn: '3. Syllabus & ROI Calculator',
    titleSi: '3. Syllabus (විෂය නිර්දේශය)',
    pointsEn: [
      'Switch between Physics (11), Chemistry (14), and Maths Pure+Applied (28).',
      'Pick your mastery: Lv 1 (<50% Unknown), Lv 2 (Medium), Lv 3 (75%+ Solid).',
      'Tick Learn → Practice → Recall on each subtopic (Physics/Chemistry) or Learn → Solve → Recall (Maths). Completing all subtopics auto-completes the unit!',
      'ROI Calculator: Enter MCQs left, exam marks, and hrs/wk to see Marks/week — study highest ROI lessons first.',
      'Tap the subtopic counter (e.g. 0/5) on any unit for subtopics, Roadmap week (W1–W27), and the 10-Q Mastery test.',
    ],
    pointsSi: [
      'Physics (11), Chemistry (14), සහ Maths (Pure+Applied 28) අතර මාරු වෙන්න.',
      'එක් එක් පාඩමේ මට්ටම තෝරන්න: Lv 1 (<50%), Lv 2 (මධ්‍යම), Lv 3 (75%+).',
      'හැම අනු-මාතෘකාවකම වෙන වෙනම Learn → Practice → Recall (ගණිතයට න්‍යාය → ගණන් → සාධන) tick කරන්න. ඔක්කොම ඉවර වුණාම මුළු පාඩමම auto tick වෙනවා!',
      'ROI Calculator: ඉතිරි MCQs, ලකුණු හා සතියට පැය දාලා වැඩිම ලකුණු එන පාඩම මුලින් තෝරගන්න.',
      'ඕනෑම පාඩමක "More" ඔබලා අනු-මාතෘකා, සති 27 සැලැස්ම, සහ 10-Q test එක බලන්න.',
    ],
  },
  {
    icon: Clock,
    color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    titleEn: '4. Focus Timers & 27-Week Map',
    titleSi: '4. Focus (කාල ගණකය හා සැලැස්ම)',
    pointsEn: [
      'Tier 1 Deep Work (2h): No phone, full-screen lock mode. Stop sharply when 00:00 rings!',
      'Tier 2 Medium (1.5h): Live/Recordings — NO passive 2× bingeing! Pause to solve.',
      'Tier 3 Light Drill (1h): Past papers, Vivarana, and short notes.',
      'Power Nap (45m): Wash → Eat → Nap with zero social media.',
      'Use "27-Week Map" to assign units to weeks, and "Tomorrow Prep" every night (keep heavy tasks ≤6).',
    ],
    pointsSi: [
      'Tier 1 Deep Work (2h): ෆෝන් එක පැත්තක තියලා lock mode එකෙන් කරන්න. 00:00 නාද වුණාම වහාම නවත්වන්න!',
      'Tier 2 Medium (1.5h): පන්ති/recordings බලද්දී 2× දමාගෙන නිකන් බලන්න එපා — නවත්වලා තනියම හදන්න.',
      'Tier 3 Light Drill (1h): Past papers, විවරණ සහ short notes.',
      'Power Nap (45m): හෝදගන්න → කන්න → නිදාගන්න (සමාජ මාධ්‍ය එපා).',
      '27-Week Map එකෙන් සතිවලට පාඩම් දමන්න; හැම රෑම Tomorrow Prep හදන්න (heavy වැඩ ≤6).',
    ],
  },
  {
    icon: FileText,
    color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    titleEn: '5. Papers, Simulator & Mistake Vault',
    titleSi: '5. Papers (පේපර්ස් හා Vault)',
    pointsEn: [
      'Past Papers: Tick 2015–2024 MCQ/Struct/Essay/Full R1 & R2. Keep 2025 & 2026 locked for the final 2 weeks!',
      'A-Grade Sim: Slide expected marks in each part to predict your A/B/C/S/F grade.',
      'Vault: Save wrong MCQs & "Wow" formulas (with photo attachments!). Use Re-Attempt Mode — each item clears after 2 correct answers in a row.',
    ],
    pointsSi: [
      'Past Papers: 2015–2024 අවුරුදු වල MCQ/Struct/Essay/Full R1 & R2 tick කරන්න. 2025/2026 අවසන් සති 2ට lock කරලා තියාගන්න!',
      'A-Grade Sim: sliders එහා මෙහා කරලා A එකකට ඕනි ලකුණු ගණන බලන්න.',
      'Vault: වැරදුණු MCQs හා "Wow" සූත්‍ර (ෆොටෝ එක්ක!) save කරන්න. Re-Attempt Mode එකේ එක දිගට 2 පාරක් හරියට හැදුවොත් විතරයි clear වෙන්නේ.',
    ],
  },
  {
    icon: PlusCircle,
    color: 'bg-sky-50 text-sky-600 border-sky-100',
    titleEn: '6. Floating “+ Chit” & Recall Queue',
    titleSi: '6. “+ Chit” සහ Recall පෝලිම',
    pointsEn: [
      'Tap the blue "+ Chit" button from any screen to save a doubt or forgotten formula in 3 seconds.',
      'Supports math formulas using $...$ (e.g. $F = BIl$).',
      'Push any chit straight into Tomorrow’s Prep list with one tap.',
    ],
    pointsSi: [
      'ඕනෑම පිටුවකින් නිල් පාට "+ Chit" බොත්තම ඔබලා තත්පර 3න් සැකයක් හෝ සූත්‍රයක් සටහන් කරන්න.',
      'ගණිත/විද්‍යා සූත්‍ර $...$ ඇතුළේ ලියන්න පුළුවන් (උදා: $F = BIl$).',
      'එක tap එකකින් චිට් එකක් Tomorrow Prep ලැයිස්තුවට දාන්න.',
    ],
  },
  {
    icon: CalendarCheck,
    color: 'bg-blue-50 text-blue-600 border-blue-100',
    titleEn: '7. Daily Plan (20h+ Today & Tomorrow)',
    titleSi: '7. Daily Plan (පැය 20+ අද සහ හෙට සැලැස්ම)',
    pointsEn: [
      'Plan everything you MUST finish Today and Tomorrow with hours per task (0.25h–12h).',
      'Pick a daily goal from 12h up to 24h (default 20h!) and track Completed vs Planned hours live.',
      'Organize by time slot (Morning, Day, Afternoon, Night, Late Night) and mark critical items as "Must Finish".',
      'Tap "20h Template" for an instant balanced Maths/Physics/Chemistry plan, or "Pull Chits" to import due recalls.',
      'Use → / ← arrows to shift tasks between Today and Tomorrow, or tap "Start New Day" each morning.',
    ],
    pointsSi: [
      'අද සහ හෙට අනිවාර්යයෙන් ඉවර කරන්න ඕනි දේවල් පැය ගණනත් එක්ක (0.25h–12h) සැලසුම් කරන්න.',
      '12h සිට 24h දක්වා දෛනික ඉලක්කයක් (default 20h!) තෝරලා අවසන් කළ පැය ගණන සජීවීව බලන්න.',
      'උදෑසන, දිවා, සවස, රාත්‍රී, මැදියම් රෑ විදිහට වෙලාවට බෙදා "අනිවාර්යයි" (Must Finish) සලකුණු කරන්න.',
      '"පැය 20 සැලැස්මක්" ඔබලා ක්ෂණිකව සමබර සැලැස්මක් හදන්න, නැත්නම් "චිට් ගන්න" ඔබලා Recall චිට් එකතු කරන්න.',
      '→ / ← ඔබලා අද හෙට අතර කාර්යයන් මාරු කරන්න. හැම උදේම "අලුත් දවසක්" ඔබලා ඉදිරියට යන්න!',
    ],
  },
  {
    icon: ShieldCheck,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    titleEn: '8. Data Safety, Backups & Auto-Updates',
    titleSi: '8. දත්ත ආරක්ෂාව, Backup හා Updates',
    pointsEn: [
      'All your data & photos are saved safely inside your phone’s private native storage.',
      'App updates download automatically when opening APEX 27 — your data is NEVER deleted during updates!',
      'Still recommended: Export a .json backup weekly from Settings → Storage & Backup.',
    ],
    pointsSi: [
      'ඔබගේ සියලුම දත්ත සහ ෆොටෝ phone එකේ ආරක්ෂිත private storage එකේ ගබඩා වෙනවා.',
      'App එක open කරද්දී අලුත් updates auto download වෙනවා — update වුණාට දත්ත කවදාවත් මැකෙන්නේ නෑ!',
      'අමතර ආරක්ෂාවට සතියකට වරක් Settings → Storage & Backup වලින් .json backup එකක් save කරලා තියාගන්න.',
    ],
  },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  onClose,
  language,
  onToggleLanguage,
}) => {
  const [expanded, setExpanded] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    window.__apexGuideBack = () => {
      onClose();
      return true;
    };
    return () => {
      delete window.__apexGuideBack;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="backdrop-enter fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="sheet-enter w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-white rounded-t-[28px] sm:rounded-3xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle sm:hidden" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {language === 'en' ? 'How to Use APEX 27' : 'APEX 27 භාවිත උපදෙස්'}
            </h2>
            <p className="text-xs text-slate-500">
              {language === 'en' ? 'Quick guide to every feature' : 'සෑම පහසුකමක්ම පහසුවෙන් තේරුම් ගන්න'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onToggleLanguage}
              className="px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-blue-100 text-[11px] font-bold text-[#2563EB] whitespace-nowrap"
            >
              EN / සිං
            </button>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 text-slate-500">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {GUIDE_SECTIONS.map((sec, idx) => {
            const Icon = sec.icon;
            const isOpen = expanded === idx;
            const pts = language === 'en' ? sec.pointsEn : sec.pointsSi;
            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isOpen ? 'border-blue-200 bg-blue-50/30' : 'border-slate-200/80 bg-white'
                }`}
              >
                <button
                  onClick={() => setExpanded(isOpen ? -1 : idx)}
                  className="w-full p-3.5 flex items-center gap-3 text-left"
                >
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${sec.color}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <span className="flex-1 text-sm font-bold text-slate-900 leading-snug">
                    {language === 'en' ? sec.titleEn : sec.titleSi}
                  </span>
                </button>
                {isOpen && (
                  <ul className="px-4 pb-4 pl-14 space-y-2 text-xs text-slate-700 leading-relaxed list-disc">
                    {pts.map((pt, pi) => (
                      <li key={pi}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-100 bg-white shrink-0">
          <button onClick={onClose} className="apex-btn-primary w-full py-3 text-sm">
            {language === 'en' ? 'Got It — Let’s Study!' : 'තේරුණා — වැඩ පටන් ගමු!'}
          </button>
        </div>
      </div>
    </div>
  );
};
