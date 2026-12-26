import type { Language } from './types';

export const SUBJECT_META = {
  maths: {
    color: '#F59E0B',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
    solidClass: 'bg-amber-500',
    en: 'Combined Maths',
    si: 'සංයුක්ත ගණිතය',
    shortEn: 'Maths',
    shortSi: 'ගණිතය',
  },
  physics: {
    color: '#2563EB',
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
    solidClass: 'bg-blue-600',
    en: 'Physics',
    si: 'භෞතික විද්‍යාව',
    shortEn: 'Physics',
    shortSi: 'භෞතික',
  },
  chemistry: {
    color: '#10B981',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    solidClass: 'bg-emerald-600',
    en: 'Chemistry',
    si: 'රසායන විද්‍යාව',
    shortEn: 'Chemistry',
    shortSi: 'රසායන',
  },
} as const;

export const TEXT: Record<string, { en: string; si: string }> = {
  appName: { en: 'APEX 27', si: 'APEX 27' },
  missionTag: { en: 'F3 → A3 Study OS', si: 'F3 → A3 Study OS' },
  tabDashboard: { en: 'Home', si: 'මුල් පිටුව' },
  tabSyllabus: { en: 'Syllabus', si: 'නිර්දේශය' },
  tabFocus: { en: 'Focus', si: 'කාලය' },
  tabVault: { en: 'Papers', si: 'පේපර්ස්' },
  tabPlan: { en: 'Daily Plan', si: 'සැලැස්ම' },
  realityCardTitle: { en: '2026 Reality & Promise', si: '2026 යථාර්ථය හා පොරොන්දුව' },
  countdownSyllabus: { en: 'Syllabus End (Jun 30)', si: 'නිර්දේශය අවසන් (ජූනි 30)' },
  countdownExam: { en: 'A/L Exam (Aug 01)', si: 'A/L විභාගය (අගෝ 01)' },
  daysLeft: { en: 'days', si: 'දින' },
  mission21: { en: 'Mission 218 Tracker', si: 'දින 218 මෙහෙයුම (1 → 218)' },
  beastModeTitle: { en: 'Recovery Mode Active', si: 'නැවත නැගිටීම සක්‍රියයි' },
  beastModeDesc: {
    en: 'Yesterday dropped below your goal. Never miss 2 days in a row — lock in today!',
    si: 'ඊයේ ඉලක්කයට වඩා අඩු වුණා. දින 2ක් එක දිගට මග හරින්න එපා — අද අල්ලගන්න!',
  },
  teacherPlaybook: { en: '7-Master A/L Playbook', si: 'ගුරු උපදෙස් 7 (Playbook)' },
  realityCheckBtn: { en: 'FFF Wake-Up', si: 'FFF යථාර්ථය' },
  subjectBalance: { en: '3-Subject Balance Guard', si: 'විෂය 3 සමතුලිතතාවය' },
  imbalanceWarning: {
    en: 'Imbalance (<25%) — balance Maths, Physics & Chemistry to avoid A-S-S!',
    si: 'අසමතුලිතතාව (<25%) — විෂය 3ම සමානව කරගෙන යන්න!',
  },
  effortTrophies: { en: 'Effort Trophies', si: 'වෙහෙසේ සාක්ෂි' },
  emptyPens: { en: 'Empty Pens', si: 'හිස් පෑන්' },
  paperBundles: { en: 'Paper Bundles', si: 'කොළ මිටි' },
  quickChit: { en: 'Chit', si: 'චිට්' },
  settings: { en: 'Settings', si: 'සැකසුම්' },
  save: { en: 'Save', si: 'සුරකින්න' },
  cancel: { en: 'Cancel', si: 'අවලංගු කරන්න' },
  add: { en: 'Add', si: 'එකතු' },
  delete: { en: 'Delete', si: 'මකන්න' },
  verifiedMastered: { en: 'Verified', si: 'සත්‍යාපිතයි' },
  monthlyGraph: { en: 'Daily Study Hours', si: 'දෛනික අධ්‍යයන පැය' },
  distractionContract: { en: 'Distraction Killer Contract', si: 'බාධා නසන ගිවිසුම' },
  logTodayHours: { en: 'Log Hours', si: 'පැය සටහන්' },
  otaUpdates: { en: 'App Updates', si: 'යාවත්කාලීන කිරීම්' },
};

export function tr(key: keyof typeof TEXT, lang: Language): string {
  return TEXT[key]?.[lang] ?? String(key);
}
