import type { Subject } from '../types';

export interface TeacherRuleItem {
  id: string;
  en: string;
  si: string;
}

export interface TeacherGuideCard {
  id: string;
  teacher: string;
  teacherSi: string;
  subject: Subject | 'all';
  badgeEn: string;
  badgeSi: string;
  color: string;
  softBg: string;
  border: string;
  sourceTitle: string;
  coreIdeaEn: string;
  coreIdeaSi: string;
  rules: TeacherRuleItem[];
  actionKey?: 'chem_80_preset' | 'goto_focus_nap' | 'goto_syllabus' | 'goto_vault' | 'goto_plan';
  actionLabelEn?: string;
  actionLabelSi?: string;
}

export const REALITY_QUOTES: Array<{ en: string; si: string; tag: string }> = [
  {
    en: 'Look at your 2026 FFF result. Next year your parents should cry from pride, not silence.',
    si: '2026 FFF ප්‍රතිඵලය මතක තියාගන්න. ලබන අවුරුද්දේ අම්මගෙයි තාත්තගෙයි ඇස්වලට සතුටු කඳුළු එන්න ඕනි — නිහඬ දුක නෙමෙයි!',
    tag: '2026 → 2027',
  },
  {
    en: 'People can stumble once, but never stay defeated. Answer doubters with A3, not arguments.',
    si: 'මිනිස්සුන්ට එක පාරක් වරදින්න පුළුවන් — හැබැයි පරදින්න බෑ! කියවන අයට වචනෙන් නෙමෙයි, A3 එකෙන් උත්තර දෙන්න.',
    tag: 'Anuradha Perera',
  },
  {
    en: 'Big changes carry a high cost: doing hard, boring work for 7 straight months even when you hate it.',
    si: 'ලොකු වෙනසකට ලොකු මිලක් තියෙනවා: හිතට බෑ වගේ දැනෙන, අමාරු වැඩ මාස 7ක් කාගෙන කරන එක!',
    tag: 'Amila Dasanayake',
  },
  {
    en: 'If you got C or S on a first shy, effort took you there. After a repeat, you cannot show parents another S or F.',
    si: '1st Shy එකේ C/S ආවත් දෙවැනි පාර ආයෙත් ගෙදරට F/S කියන්න බෑ. මේ පාර අවංකවම වැඩ කරන්න!',
    tag: 'Ruwan Darshana',
  },
  {
    en: 'December and April vanish like ONE month combined. You have less time than the calendar pretends.',
    si: 'දෙසැම්බර් සහ අප්‍රේල් දෙකම එක මාසයක් වගේ වේගෙන් ඉවර වෙනවා! තියෙන කාලය හිතනවට වඩා ගොඩක් අඩුයි.',
    tag: 'Charitha Dissanayake',
  },
  {
    en: 'Stop skipping papers because you score 5 or 15! Early papers stop forgetting — district ranks scored 50–60 on tough papers.',
    si: 'ලකුණු 5–15 එනවා කියලා පේපර් මග හරින්න එපා! මුල් පේපර් ලියන්නේ අමතක නොවෙන්න — රෑන්ක් ගහපු අයත් මුලින් ගත්තේ 50–60!',
    tag: 'Madushan & Amila',
  },
  {
    en: 'Passive video bingeing feels like learning, then your mind goes blank in the exam hall. Learn → Practice → Recall!',
    si: 'රෙකෝඩින් 2× දමාගෙන බල බල ඉන්න එකෙන් විභාගෙ ලියන්න බෑ. Learn → Practice → Recall චක්‍රයම කරන්න!',
    tag: 'Anuradha Perera',
  },
];

export const TEACHER_PLAYBOOK: TeacherGuideCard[] = [
  {
    id: 'amila',
    teacher: 'Amila Dasanayake',
    teacherSi: 'අමිල දසනායක',
    subject: 'chemistry',
    badgeEn: 'Chemistry • 3-Tier & ROI',
    badgeSi: 'රසායන • Tier 3 & ROI',
    color: '#059669',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
    sourceTitle: '2027 Special Meeting (2026 A/L ප්‍රතිඵල වලින් පසු)',
    coreIdeaEn: 'Structure 12 productive hours by energy tier, prioritize classified past papers by Marks ÷ Weeks, and treat July as non-existent.',
    coreIdeaSi: 'ශක්තිය අනුව පැය 12 කොටස් 3කට බෙදන්න, වැඩිම Marks ÷ Weeks ලැබෙන පාඩම් මුලින් කරන්න, ජූලි මාසය නෑ කියලා හිතලා ජූනි 30ට syllabus ඉවර කරන්න.',
    rules: [
      {
        id: 'amila-1',
        en: '4h Deep Work (zero phone, morning first!) + 4h Medium (recordings/PDFs) + 4h Light (past papers / MCQs).',
        si: 'පැය 4 Deep Work (උදේම, ෆෝන් නැතිව) + පැය 4 Medium (recordings/PDF) + පැය 4 Light (past papers / MCQ).',
      },
      {
        id: 'amila-2',
        en: 'Classified MCQ speed math: 2 min solve + 3 min vivarana = 12 MCQs/hr (2015–2024).',
        si: 'MCQ වේග ගණිතය: විනාඩි 2 හදන්න + විනාඩි 3 විවරණය = පැයකට MCQ 12 (2015–2024).',
      },
      {
        id: 'amila-3',
        en: '50-Mark Paper Gate: Scoring <50%? Focus on classified topic questions first, yet still sit class papers to stop forgetting.',
        si: '50% නීතිය: Full paper එකක 50ට අඩු නම් පාඩම් වශයෙන් (classified) ප්‍රශ්න මුලින් කරන්න — හැබැයි අමතක නොවෙන්න class papers ලියන්න!',
      },
      {
        id: 'amila-4',
        en: 'J-Curve Plateau: Marks look flat early on despite hard work. Never quit right before the jump!',
        si: 'මුලින් මහන්සි වුණත් ලකුණු එකතැන තියෙනවා වගේ පෙනෙයි. වැඩි වෙන තැනට එන්න කලින් කවදාවත් නවත්වන්න එපා!',
      },
      {
        id: 'amila-5',
        en: 'Take 2×30 min non-phone breaks daily (walk outdoors/relax) — zero scrolling during breaks.',
        si: 'දවසට විනාඩි 30 බැගින් 2ක් ෆෝන් එක නැතුව ඇවිදලා විවේක ගන්න — scroll කරන්න එපා.',
      },
    ],
    actionKey: 'goto_syllabus',
    actionLabelEn: 'Open ROI Calculator',
    actionLabelSi: 'ROI ගණනය බලන්න',
  },
  {
    id: 'charitha',
    teacher: 'Charitha Dissanayake',
    teacherSi: 'චරිත දිසානායක',
    subject: 'chemistry',
    badgeEn: 'Chemistry • 80.5 Blueprint',
    badgeSi: 'රසායන • ලකුණු 80.5 සැලැස්ම',
    color: '#0D9488',
    softBg: '#F0FDFA',
    border: '#99F6E4',
    sourceTitle: '2027 මේ මාස 8 දැඩි කැපවීමෙන් වැඩ කරන්න!',
    coreIdeaEn: 'Lock the exact 80.5% blueprint, protect today’s live lesson FIRST, recover properly after class, and eliminate regret/drama.',
    coreIdeaSi: 'ලකුණු 80.5 Blueprint එක ඉලක්ක කරන්න, අද යන පාඩම මුලින්ම කරන්න, පන්ති ඉවර වෙලා හෝදගෙන → කාලා → 45m නිදාගන්න (ෆෝන් නැතිව).',
    rules: [
      {
        id: 'ch-1',
        en: '80.5 Target: MCQ 43/50 (28/30 + 7/10 + 8/10) • Struct 300/400 (90 Bonding + 90 + 70 + 50) • Essay 450/600 (140+140+100+70).',
        si: '80.5 ඉලක්කය: MCQ 43/50 (28+7+8) • Struct 300 (බන්ධන 90+90+70+50) • Essay 450 (140+140+100+70).',
      },
      {
        id: 'ch-2',
        en: 'Live Lesson FIRST: Never fall behind trying to finish old backlog first. Clear Bonding → Calculations → Gases on a separate track.',
        si: 'අද පාඩම මුලින්ම: පරණ පාඩම් බලලා අද පාඩම මග හරින්න එපා! බන්ධන → ගණනය → වායු වෙනම පාරකින් කවර් කරන්න.',
      },
      {
        id: 'ch-3',
        en: 'Post-Class Reset: Wash FIRST (don’t eat sweaty!) → Eat → 45 min Power Nap (NO TikTok/Wattpad/Videos) → Start fresh.',
        si: 'පන්තියෙන් පසු: මුලින් ඇඟ හෝදගන්න → කන්න → විනාඩි 45ක් නිදාගන්න (TikTok/Videos එපා!) → fresh පිට වැඩ පටන් ගන්න.',
      },
      {
        id: 'ch-4',
        en: 'Zero Regret & Drama Shield: Drop past guilt, relationship distractions, and arguments you cannot solve. Put every book in its exact spot!',
        si: 'පසුතැවීම් හා ගෙදර/යාළුවන්ගේ ප්‍රශ්න වල පැටලෙන්න එපා. පොත් එකම තැනක තියලා කාලය ඉතුරු කරන්න.',
      },
      {
        id: 'ch-5',
        en: 'Inorganic focus: Groups 13, 14, 18 are small — invest repetition mostly in s-block, Group 15, Group 16 (huge!), and Group 17.',
        si: 'Inorganic කෙටි මග: 13, 14, 18 පොඩියි — වැඩි වාර ගණනක් s-ගොනුව, 15, 16 (ලොකුම!), හා 17 කාණ්ඩ වලට දෙන්න.',
      },
    ],
    actionKey: 'chem_80_preset',
    actionLabelEn: 'Apply 80.5 Chem Target',
    actionLabelSi: 'ලකුණු 80.5 Preset දමන්න',
  },
  {
    id: 'ruwan',
    teacher: 'Ruwan Darshana',
    teacherSi: 'රුවන් දර්ශන',
    subject: 'maths',
    badgeEn: 'Combined Maths • 7 Tracks',
    badgeSi: 'සංයුක්ත ගණිතය • රචනා 7',
    color: '#D97706',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    sourceTitle: '2026 AL ප්‍රතිඵල වලින් පස්සේ මොකද වෙන්නේ | Special Meeting',
    coreIdeaEn: 'Touch ALL 7 essay tracks (no "probability allergy"), judge mastery by 10 past papers (5 solid + 3 partial), and protect 5–6h sleep.',
    coreIdeaSi: 'රචනා 7ම අල්ලගන්න (කිසිම පාඩමක් අත හරින්න එපා), පාඩමක් දන්නේ පාස්ට් පේපර් 10න් 5ක් ෆුල් + 3ක් බාගෙට පුළුවන් නම් විතරයි!',
    rules: [
      {
        id: 'rw-1',
        en: 'Never drop a unit permanently ("I hate Probability/Quadratics"). Prepare all 7 tracks; pick the best 5 in the hall, keep 2 backups.',
        si: 'කිසිම පාඩමක් අතහරින්න එපා. රචනා 7ම අත තියන්න පුළුවන් වෙන්න හදාගෙන ලේසිම 5 තෝරන්න.',
      },
      {
        id: 'rw-2',
        en: '10-Paper Mastery Proof: Owning complete notes ≠ knowing the unit. You need ≥5 full (150/150) + ≥3 partial (~100/150) out of 10 years.',
        si: 'සටහන තිබ්බට පාඩම පුළුවන් වෙන්නේ නෑ! පසුගිය අවුරුදු 10න් ≥5ක් ෆුල් + ≥3ක් භාගෙට හදන්න පුළුවන් වෙන්න ඕනි.',
      },
      {
        id: 'rw-3',
        en: 'Sustainable Sleep Rule: Average 5–6h sleep daily. Pulling 2h nights crashes you into 9h sleep later.',
        si: 'දිනපතා සාමාන්‍යයෙන් පැය 5–6ක නින්දක් රකින්න — පැය 2ක් නිදිමැරුවොත් පස්සේ පැය 9ක් කඩා වැටෙනවා.',
      },
      {
        id: 'rw-4',
        en: 'Repeat Honesty: For F/S/C results, don’t jump straight to papers-only. Solve sums *before* the teacher during revision.',
        si: 'F/S/C ආව නම් papers-only එපා. Revision එකේදී සර්ට කලින් ගණන් හදන්න උත්සාහ කරන්න!',
      },
    ],
    actionKey: 'goto_syllabus',
    actionLabelEn: 'Verify 10-Q Mastery',
    actionLabelSi: '10-Q පරීක්ෂාව බලන්න',
  },
  {
    id: 'madushan',
    teacher: 'Madushan Neranjan',
    teacherSi: 'මදුෂාන් නෙරංජන්',
    subject: 'maths',
    badgeEn: 'Combined Maths • Habit & Papers',
    badgeSi: 'ගණිතය • පුරුද්ද හා පේපර්',
    color: '#B45309',
    softBg: '#FEF3C7',
    border: '#FCD34D',
    sourceTitle: '2027 Special Meeting | Combined Maths',
    coreIdeaEn: 'Build the habit in 21 consecutive days, never fear low scores on tough class papers, and balance all 3 subjects strictly.',
    coreIdeaSi: 'දින 21ක් එක දිගට කරලා පුරුද්ද හදාගන්න, අමාරු පේපර් වල ලකුණු අඩු වුණාට බය නොවී ලියන්න, විෂය 3ම බැලන්ස් කරන්න.',
    rules: [
      {
        id: 'mn-1',
        en: 'Day 1–21 locks your morning routine — on Day 22 waking up early becomes automatic.',
        si: 'දින 1–21 එක දිගට කරොත් දින 22 වෙද්දී උදේ නැගිටින එක ඉබේම සිද්ධ වෙනවා.',
      },
      {
        id: 'mn-2',
        en: 'District-Rank Reality: Even Gampaha #1 scored 58–66 on tough class papers (35–40 on Build-Up papers is solid!).',
        si: 'දිස්ත්‍රික් ප්‍රථමයත් class පේපර් වල ගත්තේ 58–66! Build-Up එකේ 35–40 එනවා නම් බය නොවී දිගටම ලියන්න.',
      },
      {
        id: 'mn-3',
        en: 'Strict Timing Rule: Never write a 2h/3h paper over-time or under-time. Review discussion + error fixes immediately.',
        si: 'හරියටම විභාග කාලයටම පේපර් ලියන්න — වැඩියෙන් හෝ අඩුවෙන් එපා! ඩිස්කෂන් බලලා වැරදි හදන්න.',
      },
      {
        id: 'mn-4',
        en: 'Don’t trust stale home memory: Rebuild theory from zero + balance Maths with Physics & Chemistry.',
        si: 'පරණ දැනුම තාම තියෙනවා කියලා හිතන්න එපා — 0 ඉඳන් ගණන් හදලා විෂය 3ම බැලන්ස් කරන්න.',
      },
    ],
    actionKey: 'goto_vault',
    actionLabelEn: 'Log Class Paper Score',
    actionLabelSi: 'Class Paper ලකුණු දමන්න',
  },
  {
    id: 'anuradha',
    teacher: 'Anuradha Perera',
    teacherSi: 'අනුරාධ පෙරේරා',
    subject: 'physics',
    badgeEn: 'Physics • Learn→Practice→Recall',
    badgeSi: 'භෞතික • L→P→R චක්‍රය',
    color: '#2563EB',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    sourceTitle: '2027 Special Meeting | Physics',
    coreIdeaEn: 'Break the Learn-Learn-Learn trap with Learn → Practice → Recall, triage 11 units into 3 buckets, and start with Physics to sharpen your mind.',
    coreIdeaSi: 'වීඩියෝ විතරක් බලන වැරැද්ද නවත්වන්න: හැම කොටසකම Learn → Practice → Recall කරන්න. පාඩම් 11 කාණ්ඩ 3කට වෙන් කරන්න.',
    rules: [
      {
        id: 'ap-1',
        en: 'Defeat the Forgetting Curve: Every subtopic must cycle Learn → Practice (Vivarana/Tute) → Spaced Recall (10–20 min mini blocks).',
        si: 'අමතක වීම පරද්දන්න: හැම අනු-මාතෘකාවකම Learn → Practice → Recall (විනාඩි 10–20 කෙටි recall blocks) කරන්න.',
      },
      {
        id: 'ap-2',
        en: '3-Bucket Triage for 11 Physics Units: Known (Recall only) • Medium (Try practice 3 straight days; if stuck, move to Unknown) • Unknown (Full/Rapid rebuild).',
        si: 'පාඩම් 11 කාණ්ඩ 3කට: දන්න (Recall පමණයි) • මධ්‍යම (දින 3ක් practice කරලා බැරි නම් Unknown දාන්න) • නොදන්න (මුලින් ඉගෙන ගන්න).',
      },
      {
        id: 'ap-3',
        en: 'Physics-First Ignition: Tackling Physics builds analytical speed that boosts Chemistry & Combined Maths too.',
        si: 'මුලින් Physics අල්ලගත්තම හිතන හැකියාව හැදිලා Chemistry සහ Maths වලටත් ලොකු වාසියක් වෙනවා.',
      },
      {
        id: 'ap-4',
        en: 'Cut Social Media Noise: Delete FB/IG distractions and let your August 2027 results speak for you.',
        si: 'FB/IG අයින් කරන්න. කට්ටියට වචනෙන් නෙමෙයි, 2027 අගෝස්තු ප්‍රතිඵලයෙන් උත්තර දෙන්න!',
      },
    ],
    actionKey: 'goto_syllabus',
    actionLabelEn: 'Triage 11 Physics Units',
    actionLabelSi: 'Physics පාඩම් 11 බලන්න',
  },
  {
    id: 'ukuwela',
    teacher: 'Dr. Darshana Ukuwela',
    teacherSi: 'ආචාර්ය දර්ශන උකුවෙල',
    subject: 'physics',
    badgeEn: 'Physics • Study Hacks E09',
    badgeSi: 'Study Hacks E09 • චිට් ක්‍රමය',
    color: '#4F46E5',
    softBg: '#EEF2FF',
    border: '#C7D2FE',
    sourceTitle: 'Time Table එකකට පාඩම් කරන එක හොඳද? | Study Hacks E09',
    coreIdeaEn: 'Rigid timetables fail when life shifts. Use the Nightly "Chit" + Tomorrow Target list (realistic size!) + Day +3 / +7 / +14 Recall.',
    coreIdeaSi: 'දැඩි Time Table එකක් බිඳෙනවා. ඒ වෙනුවට හැම රෑම "චිට්" එකෙන් හෙට කරන්න පුළුවන් realistic වැඩ ටිකක් තෝරලා නිදාගන්න!',
    rules: [
      {
        id: 'du-1',
        en: 'Keep a Chit everywhere: Whenever a forgotten concept pops up in class or during a paper, jot it down in 3 seconds.',
        si: 'පන්තියේදී හෝ පේපර් එකකදී අමතක දෙයක් මතක් වුණ ගමන් තත්පර 3න් +චිට් එකේ ලියන්න.',
      },
      {
        id: 'du-2',
        en: 'Nightly Realistic Target: Before sleeping, pick ONLY what fits tomorrow’s real time slots — never dump 10 heavy topics!',
        si: 'නිදාගන්න කලින් හෙට තියෙන වෙලාවට හරියටම ඉවර කරන්න පුළුවන් වැඩ ගානක් විතරක් දාන්න (වැඩ 10ක් එපා!).',
      },
      {
        id: 'du-3',
        en: 'Check Day +3, +7, and +14 Recalls every night while building tomorrow’s plan (1+2 subject method).',
        si: 'හෙට සැලැස්ම හදද්දී දින +3, +7, +14 Recall ටික බලන්න.',
      },
      {
        id: 'du-4',
        en: 'Prep Books Before Sleep: Wake up already knowing your exact first book and topic — zero morning wandering.',
        si: 'හෙට උදේට ඕනි පොත් ටික අද රෑම මේසේ තියලා නිදාගන්න.',
      },
    ],
    actionKey: 'goto_plan',
    actionLabelEn: 'Build Tomorrow Plan',
    actionLabelSi: 'හෙට සැලැස්ම හදන්න',
  },
  {
    id: 'mahen',
    teacher: 'Mahen Jecob (No Zero TV)',
    teacherSi: 'මහේන් ජේකබ් (No Zero)',
    subject: 'physics',
    badgeEn: 'Physics • 360° Drill & Wow',
    badgeSi: '360° Paper Drill & Wow',
    color: '#0284C7',
    softBg: '#F0F9FF',
    border: '#BAE6FD',
    sourceTitle: '2027 REVISION 360 PAPER 15 Discussion',
    coreIdeaEn: 'Drill 15 mixed-unit MCQs connecting equations across chapters, and immediately log every "Wow!" or forgotten micro-fact back to your notes.',
    coreIdeaSi: 'පාඩම් කලවම් කරපු 360° MCQ 15ක් කරන්න — "වාව්!" හෝ අමතක වුණ හැම සූත්‍රයක්ම එවෙලෙම Vault එකේ සටහන් කරලා පරණ නෝට් එක බලන්න!',
    rules: [
      {
        id: 'mj-1',
        en: 'Connect Equations Across Units: Compare unfamiliar formulas to known laws (e.g., $\\frac{1}{2}av^2 = bf - \\phi$ mirrors Einstein’s $hf - \\phi$).',
        si: 'නොදන්නා සූත්‍ර දන්නා සමීකරණ වලට සසඳන්න (උදා: මාන හොයද්දී අයින්ස්ටයින් සමීකරණය මතක් කිරීම).',
      },
      {
        id: 'mj-2',
        en: 'Watch Classic Traps: Equal resultant & difference vectors ⇒ perpendicular; Surface tension cut ⇒ $2Tr$ (two sides!); Equal de Broglie $\\lambda$ ⇒ equal momentum $p$, NOT equal KE.',
        si: 'පොදු උගුල්: සම්ප්‍රයුක්තය = අන්තරය ⇒ ලම්බකයි; පෘෂ්ඨික ආතතිය ⇒ $2Tr$; සමාන $\\lambda$ ⇒ සමාන ගම්‍යතාව $p$ (චාලක ශක්තිය නෙමෙයි!).',
      },
      {
        id: 'mj-3',
        en: 'After every paper, save every "Wow / Forgotten" question into the Mistake Vault & re-check last year’s note right away.',
        si: 'හැම පේපර් එකක්ම ඉවර වුණාම "වාව්/අමතක" ප්‍රශ්න Vault එකේ දාලා එවෙලෙම නෝට් එක බලන්න.',
      },
    ],
    actionKey: 'goto_vault',
    actionLabelEn: 'Open Wow / Mistake Vault',
    actionLabelSi: 'Wow / Mistake Vault බලන්න',
  },
];
