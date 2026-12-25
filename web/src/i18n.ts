import type { Language } from './types';

export const SUBJECT_META = {
  maths: {
    color: '#F59E0B',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/35',
    en: 'Combined Maths',
    si: 'සංයුක්ත ගණිතය',
    shortEn: 'Maths',
    shortSi: 'ගණිතය',
  },
  physics: {
    color: '#38BDF8',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-400',
    borderClass: 'border-sky-500/35',
    en: 'Physics',
    si: 'භෞතික විද්‍යාව',
    shortEn: 'Physics',
    shortSi: 'භෞතික',
  },
  chemistry: {
    color: '#10B981',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/35',
    en: 'Chemistry',
    si: 'රසායන විද්‍යාව',
    shortEn: 'Chemistry',
    shortSi: 'රසායන',
  },
} as const;

export const TEXT: Record<string, { en: string; si: string }> = {
  appName: { en: 'APEX 27', si: 'APEX 27' },
  missionTag: { en: 'FFF → A3 WAR ROOM', si: 'FFF → A3 මෙහෙයුම් මැදිරිය' },
  tabDashboard: { en: 'Dashboard', si: 'ප්‍රධාන' },
  tabSyllabus: { en: 'Syllabus', si: 'විෂය නිර්දේශය' },
  tabFocus: { en: 'Focus', si: 'කාලසටහන' },
  tabVault: { en: 'Papers & Vault', si: 'ප්‍රශ්න පත්‍ර' },
  tabCoach: { en: 'APEX AI', si: 'APEX AI' },
  realityCardTitle: { en: '2026 Reality & Promise Card', si: '2026 යථාර්ථය හා පොරොන්දු කාඩ්පත' },
  countdownSyllabus: { en: 'Syllabus Finish Deadline', si: 'විෂය නිර්දේශය අවසන් කිරීමේ දිනය' },
  countdownSyllabusSub: {
    en: 'June 30, 2027 — Treat July as Non-Existent for Pure Full Papers',
    si: '2027 ජූනි 30 — ජූලි මාසය පූර්ණ ප්‍රශ්න පත්‍ර සඳහා පමණි',
  },
  countdownExam: { en: 'G.C.E. A/L Exam Day', si: 'උසස් පෙළ විභාග දිනය' },
  countdownExamSub: { en: 'August 1, 2027 — Judgment Day', si: '2027 අගෝස්තු 1 — තීරණාත්මක දිනය' },
  daysLeft: { en: 'DAYS LEFT', si: 'දින ඉතිරියි' },
  mission21: { en: 'Mission 21 Habit Ignition', si: 'මිෂන් 21 පුරුදු ගොඩනැගීම' },
  beastModeTitle: { en: 'BEAST MODE RECOVERY ACTIVE', si: 'BEAST MODE නැවත නැගිටීම සක්‍රියයි' },
  beastModeDesc: {
    en: 'Yesterday dropped below your minimum threshold. NEVER MISS 2 DAYS! Lock in full hours today.',
    si: 'ඊයේ ඔබේ අවම ඉලක්කයට වඩා අඩු විය. කිසිවිටෙක දින 2ක් එක දිගට මග හරින්න එපා! අද උපරිමය කරන්න.',
  },
  subjectBalance: { en: '3-Subject Weekly Balance', si: 'විෂය 3 සතිපතා සමතුලිතතාවය' },
  imbalanceWarning: {
    en: 'Imbalance alert: A subject dropped below 25% this week. Avoid the A-S-S trap!',
    si: 'අසමතුලිතතා අනතුරු ඇඟවීම: විෂයයක් 25%ට වඩා අඩුයි. A-S-S උගුලෙන් වළකින්න!',
  },
  effortTrophies: { en: 'Effort Trophies', si: 'වෙහෙසේ සාක්ෂි' },
  emptyPens: { en: 'Empty Pens Finished', si: 'හිස් කළ පෑන් ගණන' },
  paperBundles: { en: 'Scratch Paper Bundles', si: 'කෙටුම්පත් කොළ මිටි' },
  quickChit: { en: '+ Chit', si: '+ චිට්' },
  settings: { en: 'Settings', si: 'සැකසුම්' },
  save: { en: 'Save', si: 'සුරකින්න' },
  cancel: { en: 'Cancel', si: 'අවලංගු කරන්න' },
  add: { en: 'Add', si: 'එකතු කරන්න' },
  delete: { en: 'Delete', si: 'මකන්න' },
  reset: { en: 'Reset', si: 'යළි පිහිටුවන්න' },
  level1: { en: 'Lvl 1 • Unknown (<50%)', si: 'මට්ටම 1 • නොදන්නා (<50%)' },
  level2: { en: 'Lvl 2 • Medium (50–75%)', si: 'මට්ටම 2 • මධ්‍යම (50–75%)' },
  level3: { en: 'Lvl 3 • Solid (>75%)', si: 'මට්ටම 3 • ශක්තිමත් (>75%)' },
  verifiedMastered: { en: 'Verified Mastered', si: 'සත්‍යාපිත ප්‍රවීණත්වය' },
  monthlyGraph: { en: 'Monthly Study Hours Graph', si: 'මාසික අධ්‍යයන පැය ප්‍රස්තාරය' },
  distractionContract: { en: 'Distraction Killer Contract', si: 'බාධා නසන ගිවිසුම' },
  logTodayHours: { en: 'Log Today’s Hours', si: 'අද පැය ගණන සටහන් කරන්න' },
  noData: { en: 'No entries yet', si: 'තවමත් දත්ත නැත' },
  otaUpdates: { en: 'Live OTA Updates (GitHub)', si: 'සජීවී GitHub යාවත්කාලීන' },
};

export function tr(key: keyof typeof TEXT, lang: Language): string {
  return TEXT[key]?.[lang] ?? String(key);
}
