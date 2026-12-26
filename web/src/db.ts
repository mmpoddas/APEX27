import type { AppState } from './types';
import {
  getAllNativeImageIds,
  loadNativeImage,
  loadNativeStateJson,
  saveNativeImage,
  saveNativeStateJson,
} from './bridge';
import { createFreshState } from './data/sampleData';

const DB_NAME = 'apex27_os_db';
const DB_VERSION = 1;
const STORE_STATE = 'app_state';
const STORE_IMAGES = 'mistake_images';
const LS_KEY = 'apex27_state_v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) db.createObjectStore(STORE_STATE);
      if (!db.objectStoreNames.contains(STORE_IMAGES)) db.createObjectStore(STORE_IMAGES);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export function mergeStateWithDefaults(saved: Partial<AppState>): AppState {
  const base = createFreshState(saved.settings?.geminiApiKey || '');

  const savedUnitMap = new Map((saved.syllabus || []).map((u) => [u.id, u]));
  const mergedSyllabus = base.syllabus.map((defUnit) => {
    const userUnit = savedUnitMap.get(defUnit.id);
    if (!userUnit) return defUnit;
    const savedSubMap = new Map((userUnit.subtopics || []).map((s) => [s.id, s]));
    return {
      ...defUnit,
      ...userUnit,
      subtopics: defUnit.subtopics.map((ds) => {
        const us = savedSubMap.get(ds.id);
        if (!us) return { ...ds, learn: false, practice: false, recall: false };
        const hasGranular =
          typeof us.learn === 'boolean' ||
          typeof us.practice === 'boolean' ||
          typeof us.recall === 'boolean';
        const learn = hasGranular ? !!us.learn : !!us.done;
        const practice = hasGranular ? !!us.practice : !!us.done;
        const recall = hasGranular ? !!us.recall : !!us.done;
        return {
          ...ds,
          learn,
          practice,
          recall,
          done: learn && practice && recall,
        };
      }),
    };
  });

  const savedPaperMap = new Map((saved.pastPapers || []).map((p) => [p.key, p]));
  const mergedPapers = base.pastPapers.map((dp) => {
    const up = savedPaperMap.get(dp.key);
    return up ? { ...dp, ...up } : dp;
  });

  return {
    ...base,
    ...saved,
    version: Math.max(base.version, saved.version || 1),
    settings: {
      ...base.settings,
      ...(saved.settings || {}),
      missionStartDate: saved.settings?.missionStartDate || '2026-12-26',
      urgencyOnOpen:
        typeof saved.settings?.urgencyOnOpen === 'boolean' ? saved.settings.urgencyOnOpen : true,
      teacherChecklist: Array.isArray(saved.settings?.teacherChecklist)
        ? saved.settings.teacherChecklist
        : [],
      streakCountsClassHours:
        typeof saved.settings?.streakCountsClassHours === 'boolean'
          ? saved.settings.streakCountsClassHours
          : true,
      pinnedNotificationEnabled:
        typeof saved.settings?.pinnedNotificationEnabled === 'boolean'
          ? saved.settings.pinnedNotificationEnabled
          : true,
    },
    syllabus: mergedSyllabus,
    pastPapers: mergedPapers,
    studyLogs: Array.isArray(saved.studyLogs) ? saved.studyLogs : base.studyLogs,
    classPapers: Array.isArray(saved.classPapers) ? saved.classPapers : base.classPapers,
    mistakes: Array.isArray(saved.mistakes) ? saved.mistakes : base.mistakes,
    chits: Array.isArray(saved.chits) ? saved.chits : base.chits,
    distractions: Array.isArray(saved.distractions) && saved.distractions.length > 0
      ? saved.distractions
      : base.distractions,
    tomorrowPrep: saved.tomorrowPrep
      ? { ...base.tomorrowPrep, ...saved.tomorrowPrep }
      : base.tomorrowPrep,
    dailyPlan: saved.dailyPlan
      ? {
          ...base.dailyPlan,
          ...saved.dailyPlan,
          todayTasks: Array.isArray(saved.dailyPlan.todayTasks) ? saved.dailyPlan.todayTasks : [],
          tomorrowTasks: Array.isArray(saved.dailyPlan.tomorrowTasks) ? saved.dailyPlan.tomorrowTasks : [],
        }
      : {
          ...base.dailyPlan,
          tomorrowTasks: (saved.tomorrowPrep?.tasks || []).map((t) => ({
            id: t.id,
            text: t.text,
            subject: t.subject,
            hours: t.heavy ? 2 : 1,
            slot: 'morning' as const,
            mustFinish: !!t.heavy,
            done: !!t.done,
            createdAt: todayISO(),
          })),
        },
    blueprint: saved.blueprint
      ? {
          chemistry: { ...base.blueprint.chemistry, ...(saved.blueprint.chemistry || {}) },
          maths: { ...base.blueprint.maths, ...(saved.blueprint.maths || {}) },
          physics: { ...base.blueprint.physics, ...(saved.blueprint.physics || {}) },
        }
      : base.blueprint,
    questionTracker:
      saved.questionTracker && typeof saved.questionTracker === 'object'
        ? saved.questionTracker
        : {},
    diceHistory: Array.isArray(saved.diceHistory) ? saved.diceHistory : [],
    coachHistory: Array.isArray(saved.coachHistory) && saved.coachHistory.length > 0
      ? saved.coachHistory
      : base.coachHistory,
  };
}

export async function loadAppState(): Promise<AppState | null> {
  // 1. PRIMARY: Real Android Native Internal File Storage (survives WebView cache clears & updates!)
  const nativeRaw = loadNativeStateJson();
  if (nativeRaw) {
    try {
      return mergeStateWithDefaults(JSON.parse(nativeRaw) as Partial<AppState>);
    } catch {
      // fall through
    }
  }

  // 2. Fallback / Migration from IndexedDB (preserves v1.0 / v1.1 data seamlessly into native storage!)
  try {
    const db = await openDb();
    const state = await new Promise<AppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const req = tx.objectStore(STORE_STATE).get('primary');
      req.onsuccess = () => resolve(req.result as AppState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (state) {
      const merged = mergeStateWithDefaults(state);
      saveNativeStateJson(JSON.stringify(merged));
      return merged;
    }
  } catch {
    // fallback to localStorage
  }

  // 3. Fallback from LocalStorage
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const merged = mergeStateWithDefaults(JSON.parse(raw) as Partial<AppState>);
      saveNativeStateJson(JSON.stringify(merged));
      return merged;
    }
  } catch {
    // ignore
  }
  return null;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function saveAppState(state: AppState): Promise<void> {
  const stamped: AppState = { ...state, updatedAt: new Date().toISOString() };
  const json = JSON.stringify(stamped);

  // Immediately write to native atomic file storage (debounced 250ms for silky 60fps typing/sliders)
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveNativeStateJson(json);
  }, 250);

  try {
    localStorage.setItem(LS_KEY, json);
  } catch {
    // quota fallback
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).put(stamped, 'primary');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function saveMistakeImage(id: string, dataUrl: string): Promise<void> {
  // Store as real native image file in filesDir/vault_images/ when on Android!
  if (saveNativeImage(id, dataUrl)) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`apex27_img_${id}`, dataUrl);
    } catch {
      // ignore
    }
  }
}

export async function getMistakeImage(id: string): Promise<string | null> {
  const nativeImg = loadNativeImage(id);
  if (nativeImg) return nativeImg;
  try {
    const db = await openDb();
    const res = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const req = tx.objectStore(STORE_IMAGES).get(id);
      req.onsuccess = () => resolve(req.result as string | undefined);
      req.onerror = () => reject(req.error);
    });
    if (res) return res;
  } catch {
    // fallback
  }
  try {
    return localStorage.getItem(`apex27_img_${id}`);
  } catch {
    return null;
  }
}

export async function getAllMistakeImages(): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const id of getAllNativeImageIds()) {
    const data = loadNativeImage(id);
    if (data) result[id] = data;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const store = tx.objectStore(STORE_IMAGES);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const key = String(cursor.key);
          if (!result[key]) result[key] = String(cursor.value);
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
  return result;
}

export async function restoreMistakeImages(images: Record<string, string>): Promise<void> {
  for (const [k, v] of Object.entries(images)) {
    saveNativeImage(k, v);
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      const store = tx.objectStore(STORE_IMAGES);
      for (const [k, v] of Object.entries(images)) store.put(v, k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDaysISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function daysUntil(targetISO: string): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = targetISO.split('-').map(Number);
  const end = new Date(y, m - 1, d).getTime();
  return Math.max(0, Math.ceil((end - start) / 86400000));
}

export function daysBetweenLocal(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = toISO.split('-').map(Number);
  const from = new Date(fy, fm - 1, fd).getTime();
  const to = new Date(ty, tm - 1, td).getTime();
  return Math.round((to - from) / 86400000);
}

export function getExactLocalCountdown(targetISO: string, now: Date = new Date()): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
} {
  const [y, m, d] = targetISO.split('-').map(Number);
  const target = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  const diff = Math.max(0, target - now.getTime());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, totalMs: diff };
}

export function getLocalMidnightCountdown(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
} {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
  const sec = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  return {
    hours,
    minutes,
    seconds,
    label: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
  };
}

export function getLogBreakdown(log?: {
  mathsHours: number;
  physicsHours: number;
  chemistryHours: number;
  mathsSelfHours?: number;
  mathsClassHours?: number;
  physicsSelfHours?: number;
  physicsClassHours?: number;
  chemistrySelfHours?: number;
  chemistryClassHours?: number;
  classHours: number;
  selfHours: number;
}): {
  mathsSelf: number;
  mathsClass: number;
  physicsSelf: number;
  physicsClass: number;
  chemSelf: number;
  chemClass: number;
  totalSelf: number;
  totalClass: number;
  total: number;
} {
  if (!log) {
    return {
      mathsSelf: 0, mathsClass: 0,
      physicsSelf: 0, physicsClass: 0,
      chemSelf: 0, chemClass: 0,
      totalSelf: 0, totalClass: 0, total: 0,
    };
  }
  const hasGranular =
    typeof log.mathsSelfHours === 'number' ||
    typeof log.mathsClassHours === 'number' ||
    typeof log.physicsSelfHours === 'number' ||
    typeof log.physicsClassHours === 'number' ||
    typeof log.chemistrySelfHours === 'number' ||
    typeof log.chemistryClassHours === 'number';

  if (hasGranular) {
    const ms = Math.max(0, Number(log.mathsSelfHours) || 0);
    const mc = Math.max(0, Number(log.mathsClassHours) || 0);
    const ps = Math.max(0, Number(log.physicsSelfHours) || 0);
    const pc = Math.max(0, Number(log.physicsClassHours) || 0);
    const cs = Math.max(0, Number(log.chemistrySelfHours) || 0);
    const cc = Math.max(0, Number(log.chemistryClassHours) || 0);
    const totalSelf = Number((ms + ps + cs).toFixed(1));
    const totalClass = Number((mc + pc + cc).toFixed(1));
    return {
      mathsSelf: ms, mathsClass: mc,
      physicsSelf: ps, physicsClass: pc,
      chemSelf: cs, chemClass: cc,
      totalSelf, totalClass,
      total: Number((totalSelf + totalClass).toFixed(1)),
    };
  }

  // Backward-compatible split for legacy logs without per-subject self/class fields
  const rawTotal = log.mathsHours + log.physicsHours + log.chemistryHours;
  const cl = Math.min(rawTotal, Math.max(0, log.classHours || 0));
  const selfRatio = rawTotal > 0 ? Math.max(0, (rawTotal - cl) / rawTotal) : 1;
  const ms = Number((log.mathsHours * selfRatio).toFixed(1));
  const ps = Number((log.physicsHours * selfRatio).toFixed(1));
  const cs = Number((log.chemistryHours * selfRatio).toFixed(1));
  return {
    mathsSelf: ms, mathsClass: Number((log.mathsHours - ms).toFixed(1)),
    physicsSelf: ps, physicsClass: Number((log.physicsHours - ps).toFixed(1)),
    chemSelf: cs, chemClass: Number((log.chemistryHours - cs).toFixed(1)),
    totalSelf: Number(Math.max(0, rawTotal - cl).toFixed(1)),
    totalClass: Number(cl.toFixed(1)),
    total: Number(rawTotal.toFixed(1)),
  };
}

export function getEffectiveHours(
  log: Parameters<typeof getLogBreakdown>[0],
  includeClass: boolean,
): number {
  const b = getLogBreakdown(log);
  return includeClass ? b.total : b.totalSelf;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
