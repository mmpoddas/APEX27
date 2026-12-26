import type { AppState, DistractionRule, MarksBlueprint } from '../types';
import { createInitialSyllabus } from './syllabus';
import { createInitialPastPapers } from './pastPapers';
import { addDaysISO, todayISO } from '../db';

export const DEFAULT_VOW =
  'අම්මටයි තාත්තටයි එළියේ අය ඉස්සරහා විඳින්න වුණ ලැජ්ජාව නැති කරලා, 2027 අගෝස්තු A3ක් දානවා.';

export const DEFAULT_DISTRACTIONS: DistractionRule[] = [
  {
    id: 'd-1',
    distractionEn: 'Phone / Social Media (TikTok, IG, FB)',
    distractionSi: 'දුරකථනය / සමාජ මාධ්‍ය (TikTok, IG, FB)',
    counterRuleEn: 'Keep phone in another room during Tier 1 (2h+2h Deep Work). Use Airplane mode after 10:30 PM.',
    counterRuleSi: 'Tier 1 Deep Work (පැය 2+2) වෙලාවේ ෆෝන් එක වෙනත් කාමරයක තියන්න. රෑ 10:30 පසු Airplane Mode දමන්න.',
    violationsThisMonth: 0,
  },
  {
    id: 'd-2',
    distractionEn: 'YouTube Rabbit Holes / 2x Lecture Binge',
    distractionSi: 'YouTube නිකන් බැලීම / 2x ලෙක්චර් බිංජ්',
    counterRuleEn: 'Never watch lectures passively without pen & paper. Pause every 15 min to derive & solve yourself.',
    counterRuleSi: 'පෑන කොළ නැතුව කවදාවත් ලෙක්චර් බලන්න එපා. විනාඩි 15කට සැරයක් නවත්වලා තනියම හදන්න.',
    violationsThisMonth: 0,
  },
  {
    id: 'd-3',
    distractionEn: 'Daydreaming / FFF Panic Loops',
    distractionSi: 'දවල් හීන / FFF බියෙන් සිතීම',
    counterRuleEn: 'When anxiety hits, immediately solve 1 easiest MCQ or write 3 lines of proof. Action destroys fear.',
    counterRuleSi: 'බය දැනෙන ගමන්ම ලේසිම MCQ එකක් හරි සාධන පේළි 3ක් හරි ලියන්න. ක්‍රියාව බය නැති කරයි.',
    violationsThisMonth: 0,
  },
  {
    id: 'd-4',
    distractionEn: 'Unnecessary Chats & Group Drama',
    distractionSi: 'අනවශ්‍ය කතා හා ගෲප් චැට්',
    counterRuleEn: 'Mute all study groups during focus blocks. Check messages only once at 6:00 PM for 10 minutes.',
    counterRuleSi: 'අධ්‍යයන වෙලාවේ සියලු ගෲප් Mute කරන්න. හවස 6:00ට විනාඩි 10ක් පමණක් බලන්න.',
    violationsThisMonth: 0,
  },
];

export const DEFAULT_BLUEPRINT: MarksBlueprint = {
  chemistry: {
    mcqPartA: 28,
    mcqABCD: 7,
    mcqTF: 8,
    struct: [90, 90, 70, 50],
    essay: [140, 140, 100, 70],
  },
  maths: {
    partA: [22, 20, 18, 22, 20, 18, 20, 16, 18, 20],
    essays: [130, 125, 115, 120, 110, 80, 60],
  },
  physics: {
    mcq: 38,
    struct: [80, 75, 65, 70],
    essay: [125, 115, 110, 95],
  },
};

export function createFreshState(keepApiKey = ''): AppState {
  const today = todayISO();
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: {
      language: 'en',
      dailyTargetHours: 12,
      recoveryThresholdHours: 6,
      personalVow: DEFAULT_VOW,
      realityCardCollapsed: false,
      emptyPensCount: 0,
      paperBundlesCount: 0,
      geminiApiKey: keepApiKey,
      geminiModel: 'gemini-2.0-flash',
      reminderEnabled: true,
      reminderTime: '23:55',
      otaRepoUrl: 'https://raw.githubusercontent.com/mmpoddas/APEX27/main/ota/manifest.json',
      usingSampleData: false,
      lastMonthlyAudit: today,
      missionStartDate: '2026-12-26',
      urgencyOnOpen: true,
      teacherChecklist: [],
      streakCountsClassHours: true,
      pinnedNotificationEnabled: true,
    },
    syllabus: createInitialSyllabus(),
    studyLogs: [],
    pastPapers: createInitialPastPapers(),
    classPapers: [],
    mistakes: [],
    chits: [],
    tomorrowPrep: {
      date: addDaysISO(today, 1),
      tasks: [],
      deskReady: false,
      plannedHours: 12,
      actualWastedHours: 0,
      timeLeakNote: '',
    },
    dailyPlan: {
      todayDate: today,
      tomorrowDate: addDaysISO(today, 1),
      targetHours: 20,
      todayTasks: [],
      tomorrowTasks: [],
      deskReady: false,
    },
    distractions: DEFAULT_DISTRACTIONS.map((d) => ({ ...d })),
    blueprint: JSON.parse(JSON.stringify(DEFAULT_BLUEPRINT)) as MarksBlueprint,
    questionTracker: {},
    diceHistory: [],
    coachHistory: [
      {
        id: 'welcome-1',
        role: 'assistant',
        mode: 'chat',
        source: 'offline',
        timestamp: new Date().toISOString(),
        content:
          '**APEX 27 War Room Online.** 2026 FFF is history — August 2027 A3 is a math problem solved by daily hours, vivarana depth, and zero excuses.\n\n**Rules of engagement:**\n- Work independent of mood.\n- Never miss 2 days in a row.\n- No passive 2x lecture bingeing.\n\nAsk for a **15-MCQ Rapid Drill**, paste your **Nightly Review**, or ask me to explain any Physics/Chemistry/Maths concept with LaTeX formulas.',
      },
    ],
  };
}

export function createSampleState(keepApiKey = ''): AppState {
  const base = createFreshState(keepApiKey);
  const today = todayISO();
  base.settings.usingSampleData = true;
  base.settings.emptyPensCount = 7;
  base.settings.paperBundlesCount = 4;

  // Populate realistic 12-day streak log with yesterday slightly low so user can see Recovery / Balance features cleanly
  const logs = [];
  for (let i = 13; i >= 0; i--) {
    const dt = addDaysISO(today, -i);
    const isYesterday = i === 1;
    const mathsH = isYesterday ? 2.5 : i % 3 === 0 ? 4.5 : 3.5;
    const phyH = isYesterday ? 1.5 : i % 2 === 0 ? 4.0 : 3.2;
    const cheH = isYesterday ? 1.0 : 3.5;
    const total = Number((mathsH + phyH + cheH).toFixed(1));
    logs.push({
      date: dt,
      mathsHours: mathsH,
      physicsHours: phyH,
      chemistryHours: cheH,
      classHours: i % 2 === 0 ? 4 : 2,
      selfHours: Number(Math.max(1, total - (i % 2 === 0 ? 4 : 2)).toFixed(1)),
      plannedHours: 12,
      wastedHours: isYesterday ? 4.5 : Number((0.5 + (i % 3) * 0.4).toFixed(1)),
      mood: isYesterday ? 4 : 7 + (i % 3),
    });
  }
  base.studyLogs = logs;

  // Mark a few syllabus units with mixed mastery levels so ROI calculator & badges shine
  const touchUnit = (id: string, patch: Partial<AppState['syllabus'][number]>) => {
    const u = base.syllabus.find((x) => x.id === id);
    if (u) Object.assign(u, patch);
  };
  touchUnit('phy-1', {
    mastery: 3, stageLearn: true, stagePractice: true, stageRecall: true,
    validatorFull: 7, validatorPartial: 3, remainingMcqs: 5, learnedDate: addDaysISO(today, -14),
  });
  touchUnit('phy-2', {
    mastery: 2, stageLearn: true, stagePractice: false, stageRecall: false,
    validatorFull: 4, validatorPartial: 3, remainingMcqs: 68, learnedDate: addDaysISO(today, -7),
  });
  touchUnit('phy-8', {
    mastery: 2, stageLearn: true, stagePractice: false, stageRecall: false,
    validatorFull: 3, validatorPartial: 4, remainingMcqs: 54, learnedDate: addDaysISO(today, -3),
  });
  touchUnit('che-1', {
    mastery: 3, stageLearn: true, stagePractice: true, stageRecall: true,
    validatorFull: 8, validatorPartial: 2, remainingMcqs: 0, learnedDate: addDaysISO(today, -14),
  });
  touchUnit('che-2', {
    mastery: 2, stageLearn: true, stagePractice: true, stageRecall: false,
    validatorFull: 6, validatorPartial: 2, remainingMcqs: 18, learnedDate: addDaysISO(today, -7),
  });
  touchUnit('che-5', {
    mastery: 2, stageLearn: true, stagePractice: false, stageRecall: false,
    remainingMcqs: 42, learnedDate: addDaysISO(today, -3),
  });
  touchUnit('pm-1', {
    mastery: 3, stageLearn: true, stagePractice: true, stageRecall: true,
    validatorFull: 7, validatorPartial: 2, remainingMcqs: 0, learnedDate: addDaysISO(today, -10),
  });
  touchUnit('pm-5', {
    mastery: 2, stageLearn: true, stagePractice: false, stageRecall: false,
    remainingMcqs: 24, learnedDate: addDaysISO(today, -5),
  });
  touchUnit('am-1', {
    mastery: 2, stageLearn: true, stagePractice: true, stageRecall: false,
    validatorFull: 5, validatorPartial: 3, remainingMcqs: 12,
  });

  // Mark a few past papers
  base.pastPapers.forEach((p) => {
    if (p.year === 2015 && p.subject === 'physics') {
      p.classifiedMcq = true; p.classifiedStruct = true; p.fullRound1 = true; p.round1Score = 44;
    }
    if (p.year === 2016 && p.subject === 'chemistry') {
      p.classifiedMcq = true; p.classifiedStruct = true; p.fullRound1 = true; p.round1Score = 48;
    }
    if (p.year === 2015 && p.subject === 'maths') {
      p.classifiedMcq = true; p.fullRound1 = true; p.round1Score = 42;
    }
  });

  // Sample class / build-up paper scores showing real improvement from low baseline
  base.classPapers = [
    { id: 'cp-1', subject: 'physics', type: 'buildup', label: 'Build-Up #01 (Mechanics)', date: addDaysISO(today, -28), score: 16 },
    { id: 'cp-2', subject: 'physics', type: 'buildup', label: 'Build-Up #02 (SHM/Meas)', date: addDaysISO(today, -18), score: 28 },
    { id: 'cp-3', subject: 'physics', type: 'full', label: 'Full Class Paper #01', date: addDaysISO(today, -8), score: 39 },
    { id: 'cp-4', subject: 'chemistry', type: 'buildup', label: 'Build-Up #01 (Bonding)', date: addDaysISO(today, -25), score: 24 },
    { id: 'cp-5', subject: 'chemistry', type: 'buildup', label: 'Build-Up #02 (Energetics)', date: addDaysISO(today, -12), score: 46 },
    { id: 'cp-6', subject: 'maths', type: 'buildup', label: 'Build-Up #01 (Pure)', date: addDaysISO(today, -20), score: 18 },
    { id: 'cp-7', subject: 'maths', type: 'full', label: 'Full Class Paper #01', date: addDaysISO(today, -6), score: 34 },
  ];

  // Sample Mistake / Wow Vault entries
  base.mistakes = [
    {
      id: 'm-1', subject: 'physics', unitId: 'phy-2', unitName: 'Mechanics', yearRef: '2019 MCQ #14',
      question: 'A block slides down a rough incline of angle $\\theta$. Which expression gives the minimum force parallel to plane to just move it UP?',
      trickNote: 'Upward friction opposes upward motion! Add both components: $F_{\\min} = mg(\\sin\\theta + \\mu\\cos\\theta)$.',
      answer: '$mg(\\sin\\theta + \\mu\\cos\\theta)$',
      correctStreak: 0, createdAt: addDaysISO(today, -4), kind: 'mcq',
    },
    {
      id: 'm-2', subject: 'chemistry', unitId: 'che-5', unitName: 'Energetics', yearRef: 'Wow Formula',
      question: 'Relationship between $\\Delta H$, $\\Delta S$, and $\\Delta G$ for spontaneous reaction at high temperature only?',
      trickNote: 'For $\\Delta G = \\Delta H - T\\Delta S < 0$ ONLY at high $T$, both $\\Delta H > 0$ and $\\Delta S > 0$.',
      answer: '$\\Delta H > 0, \\Delta S > 0$',
      correctStreak: 1, createdAt: addDaysISO(today, -2), kind: 'wow',
    },
    {
      id: 'm-3', subject: 'maths', unitId: 'pm-12', unitName: 'Differentiation', yearRef: '2021 Pure Part A',
      question: 'Derivative of $y = \\ln(\\sin x)$ using chain rule?',
      trickNote: 'Always write $\\frac{f\'(x)}{f(x)} = \\frac{\\cos x}{\\sin x} = \\cot x$.',
      answer: '$\\cot x$',
      correctStreak: 0, createdAt: addDaysISO(today, -1), kind: 'mcq',
    },
  ];

  // Sample Chits & Due Spaced Recall items
  base.chits = [
    {
      id: 'c-1', text: 'Re-derive Bernoulli equation assumptions & Venturi meter proof', subject: 'physics',
      type: 'recall', unitId: 'phy-2', createdAt: addDaysISO(today, -3), dueDate: today, intervalDays: 3, completed: false,
    },
    {
      id: 'c-2', text: 'Check d-block MnO₄⁻ / Cr₂O₇²⁻ colour changes in acidic vs neutral medium', subject: 'chemistry',
      type: 'chit', createdAt: today, dueDate: today, completed: false,
    },
    {
      id: 'c-3', text: 'Recall Born-Haber sign convention for 2nd electron affinity of Oxygen (+ve!)', subject: 'chemistry',
      type: 'recall', unitId: 'che-5', createdAt: addDaysISO(today, -7), dueDate: today, intervalDays: 7, completed: false,
    },
    {
      id: 'c-4', text: 'Practice telescoping series $\\sum \\frac{1}{n(n+2)}$ splitting factor $\\frac{1}{2}$', subject: 'maths',
      type: 'recall', unitId: 'pm-5', createdAt: addDaysISO(today, -3), dueDate: addDaysISO(today, 2), intervalDays: 3, completed: false,
    },
  ];

  base.tomorrowPrep = {
    date: addDaysISO(today, 1),
    tasks: [
      { id: 't-1', text: '2h Deep Work: Physics 2018–2020 Mechanics MCQs (strict timer)', subject: 'physics', heavy: true, done: false },
      { id: 't-2', text: '2h Deep Work: Combined Maths Series & Induction Past Essays', subject: 'maths', heavy: true, done: false },
      { id: 't-3', text: 'Recall Check: Born-Haber + VSEPR shapes (30 min)', subject: 'chemistry', heavy: false, done: false },
    ],
    deskReady: true,
    plannedHours: 12,
    actualWastedHours: 1.5,
    timeLeakNote: 'Late afternoon scrolling after class — switch phone off during nap reset.',
  };

  return base;
}
