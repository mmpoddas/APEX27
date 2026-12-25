import type { PastPaperRecord, Subject } from '../types';

export const PAPER_YEARS = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

export function createInitialPastPapers(): PastPaperRecord[] {
  const subjects: Subject[] = ['maths', 'physics', 'chemistry'];
  const list: PastPaperRecord[] = [];
  for (const subject of subjects) {
    for (const year of PAPER_YEARS) {
      list.push({
        key: `${subject}-${year}`,
        subject,
        year,
        locked: year >= 2025,
        classifiedMcq: false,
        classifiedStruct: false,
        classifiedEssay: false,
        fullRound1: false,
        fullRound2: false,
      });
    }
  }
  return list;
}
