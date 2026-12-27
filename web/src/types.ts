export type Language = 'en' | 'si';

export type Subject = 'maths' | 'physics' | 'chemistry';

export type MathsTrack = 'pure' | 'applied';

export type MasteryLevel = 1 | 2 | 3;

export type StudyTrack = 'live' | 'backlog';

export type TabId = 'dashboard' | 'syllabus' | 'focus' | 'vault' | 'plan';

export interface SubtopicItem {
  id: string;
  en: string;
  si: string;
  done: boolean;
  learn?: boolean;
  practice?: boolean;
  recall?: boolean;
}

export interface SyllabusUnit {
  id: string;
  subject: Subject;
  track?: MathsTrack; // only for Combined Maths
  number: number;
  titleEn: string;
  titleSi: string;
  priority: 'Foundation' | 'High Weightage' | 'High ROI' | 'Core';
  markWeightage: number; // estimated exam marks contribution
  mastery: MasteryLevel; // 1 = <50% Unknown, 2 = 50-75% Medium, 3 = >75% Solid
  stageLearn: boolean;
  stagePractice: boolean;
  stageRecall: boolean;
  studyTrack: StudyTrack;
  subtopics: SubtopicItem[];
  // True Mastery Validator (10-Question Test)
  validatorFull: number; // out of 10
  validatorPartial: number; // out of 10
  // ROI Calculator
  remainingMcqs: number;
  // 27-Week Roadmap assignment (1..27 or null)
  assignedWeek: number | null;
  learnedDate?: string; // YYYY-MM-DD when stageLearn ticked
  notes?: string;
}

export interface ClassVideoEntry {
  id: string;
  subject: Subject;
  title: string;
  hours: number;
}

export interface DailyStudyLog {
  date: string; // YYYY-MM-DD
  mathsHours: number; // total Maths (self + class)
  physicsHours: number; // total Physics (self + class)
  chemistryHours: number; // total Chemistry (self + class)
  mathsSelfHours?: number;
  mathsClassHours?: number;
  physicsSelfHours?: number;
  physicsClassHours?: number;
  chemistrySelfHours?: number;
  chemistryClassHours?: number;
  classVideoLogs?: ClassVideoEntry[];
  classHours: number;
  selfHours: number;
  plannedHours: number;
  wastedHours: number;
  mood?: number; // 1-10
  note?: string;
}

export interface PastPaperRecord {
  key: string; // `${subject}-${year}`
  subject: Subject;
  year: number;
  locked: boolean; // true for 2025 & 2026 by default
  classifiedMcq: boolean;
  classifiedStruct: boolean;
  classifiedEssay: boolean;
  fullRound1: boolean;
  fullRound2: boolean;
  round1Score?: number;
  round2Score?: number;
}

export interface ClassPaperScore {
  id: string;
  subject: Subject;
  type: 'buildup' | 'full';
  label: string;
  date: string;
  score: number; // percentage 0..100
  note?: string;
}

export interface MistakeItem {
  id: string;
  subject: Subject;
  unitId?: string;
  unitName: string;
  yearRef: string;
  question: string;
  trickNote: string;
  answer: string;
  correctStreak: number; // needs 2 in a row to graduate
  imageDataId?: string; // stored separately in IndexedDB blobs
  createdAt: string;
  lastAttemptedAt?: string;
  kind: 'mcq' | 'wow';
}

export interface ChitItem {
  id: string;
  text: string;
  subject: Subject;
  type: 'chit' | 'recall';
  unitId?: string;
  createdAt: string;
  dueDate: string; // YYYY-MM-DD
  intervalDays?: 3 | 7 | 14;
  completed: boolean;
}

export interface TomorrowTask {
  id: string;
  text: string;
  subject: Subject;
  heavy: boolean;
  done: boolean;
  sourceChitId?: string;
}

export interface TomorrowPrep {
  date: string; // target date YYYY-MM-DD
  tasks: TomorrowTask[];
  deskReady: boolean;
  plannedHours: number;
  actualWastedHours: number;
  timeLeakNote: string;
}

export interface DistractionRule {
  id: string;
  distractionEn: string;
  distractionSi: string;
  counterRuleEn: string;
  counterRuleSi: string;
  lastAuditDate?: string;
  violationsThisMonth: number;
}

export interface MarksBlueprint {
  chemistry: {
    mcqPartA: number; // /30
    mcqABCD: number; // /10
    mcqTF: number; // /10
    struct: [number, number, number, number]; // each /100
    essay: [number, number, number, number]; // each /150
  };
  maths: {
    partA: number[]; // 10 questions, each /25
    essays: number[]; // 7 essays, each /150 (best 5 counted)
  };
  physics: {
    mcq: number; // /50
    struct: [number, number, number, number]; // each /100
    essay: [number, number, number, number]; // each /150
  };
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode?: 'chat' | 'drill' | 'review' | 'explain';
  source?: 'gemini' | 'offline';
  drillItems?: DrillItem[];
}

export interface DrillItem {
  id: string;
  subject: Subject;
  unit: string;
  question: string;
  options: string[];
  correctIndex: number;
  shortcut: string;
  saved?: boolean;
}

export interface AppSettings {
  language: Language;
  dailyTargetHours: number; // e.g., 12
  recoveryThresholdHours: number; // e.g., 6 (triggers Beast Mode if yesterday < threshold)
  personalVow: string;
  realityCardCollapsed: boolean;
  emptyPensCount: number;
  paperBundlesCount: number;
  geminiApiKey: string;
  geminiModel: string;
  reminderEnabled: boolean;
  reminderTime: string; // "23:55"
  otaRepoUrl: string;
  usingSampleData: boolean;
  lastMonthlyAudit: string;
  missionStartDate: string; // YYYY-MM-DD (Day 1 of 218-day mission)
  urgencyOnOpen: boolean; // Show FFF -> A3 wake-up check on every app open
  teacherChecklist: string[]; // Checked item IDs from 7-Master Playbook
  streakCountsClassHours: boolean; // If false, only Self-Study counts toward streak/missed red days
  pinnedNotificationEnabled: boolean; // Persistent ongoing Android notification
}

export type DailyPlanSlot = 'morning' | 'day' | 'afternoon' | 'night' | 'late';

export interface DailyPlanItem {
  id: string;
  text: string;
  subject: Subject | 'general';
  hours: number; // 0.25 .. 12
  slot: DailyPlanSlot;
  mustFinish: boolean;
  done: boolean;
  createdAt: string;
}

export interface DailyPlanState {
  todayDate: string; // YYYY-MM-DD
  tomorrowDate: string; // YYYY-MM-DD
  targetHours: number; // default 20 (supports up to 24h)
  todayTasks: DailyPlanItem[];
  tomorrowTasks: DailyPlanItem[];
  deskReady: boolean;
}

export type QuestionPart = 'mcq' | 'struct' | 'essay' | 'pureA' | 'pureB' | 'appA' | 'appB';

export interface DiceRollRecord {
  id: string;
  key: string; // `${subject}_${year}_${part}_${num}`
  subject: Subject;
  year: number;
  part: QuestionPart;
  num: number;
  rolledAt: string;
  elapsedSec?: number;
  targetSec?: number;
  onTime?: boolean;
}

export interface ActiveStopwatchState {
  roll: DiceRollRecord;
  label: string;
  phase: 'running' | 'paused' | 'stopped';
  startedAtMs: number | null;
  accumulatedMs: number;
  targetSec: number;
  updatedAtMs: number;
}

export interface ActiveFocusTimerState {
  mode: 'deep' | 'medium' | 'light' | 'nap';
  label: string;
  durationSec: number;
  phase: 'idle' | 'running' | 'paused';
  endAtMs: number | null;
  remainingSec: number;
  updatedAtMs: number;
}

export interface AppState {
  version: number;
  updatedAt: string;
  settings: AppSettings;
  syllabus: SyllabusUnit[];
  studyLogs: DailyStudyLog[];
  pastPapers: PastPaperRecord[];
  classPapers: ClassPaperScore[];
  mistakes: MistakeItem[];
  chits: ChitItem[];
  tomorrowPrep: TomorrowPrep;
  dailyPlan: DailyPlanState;
  distractions: DistractionRule[];
  blueprint: MarksBlueprint;
  coachHistory: CoachMessage[];
  questionTracker: Record<string, number>; // key -> completion count (0, 1, 2, 3...)
  diceHistory: DiceRollRecord[];
  activeTimerState?: ActiveFocusTimerState;
  activeStopwatch?: ActiveStopwatchState | null;
}

export interface OtaStatus {
  isAndroid: boolean;
  apkVersionName: string;
  apkVersionCode: number;
  otaVersion: string;
  otaVersionCode: number;
  updateAvailable: boolean;
  apkUpgradeRequired: boolean;
  latestOtaVersion?: string;
  releaseNotes?: string;
  checking?: boolean;
  downloading?: boolean;
  downloadProgress?: number;
  hasDirectApk?: boolean;
  message?: string;
}
