import type { AppState } from './types';
import { saveMirrorBackup } from './bridge';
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

/**
 * Safely merges any saved user state with current defaults so OTA updates
 * NEVER wipe or corrupt edited user data (progress, logs, vow, mistakes, API key, etc.).
 */
export function mergeStateWithDefaults(saved: Partial<AppState>): AppState {
  const base = createFreshState(saved.settings?.geminiApiKey || '');

  // Merge syllabus by unit id, keeping all user mastery/checks/notes/weeks intact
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
        return us ? { ...ds, done: !!us.done } : ds;
      }),
    };
  });

  // Merge past papers by key, preserving user ticks & lock states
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
    blueprint: saved.blueprint
      ? {
          chemistry: { ...base.blueprint.chemistry, ...(saved.blueprint.chemistry || {}) },
          maths: { ...base.blueprint.maths, ...(saved.blueprint.maths || {}) },
          physics: { ...base.blueprint.physics, ...(saved.blueprint.physics || {}) },
        }
      : base.blueprint,
    coachHistory: Array.isArray(saved.coachHistory) && saved.coachHistory.length > 0
      ? saved.coachHistory
      : base.coachHistory,
  };
}

export async function loadAppState(): Promise<AppState | null> {
  try {
    const db = await openDb();
    const state = await new Promise<AppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readonly');
      const req = tx.objectStore(STORE_STATE).get('primary');
      req.onsuccess = () => resolve(req.result as AppState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (state) return mergeStateWithDefaults(state);
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return mergeStateWithDefaults(JSON.parse(raw) as Partial<AppState>);
  } catch {
    // ignore
  }
  return null;
}

let mirrorTimeout: ReturnType<typeof setTimeout> | null = null;

export async function saveAppState(state: AppState): Promise<void> {
  const stamped: AppState = { ...state, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(stamped));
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
    // ignore if IDB unavailable
  }

  // Debounced native mirror backup to internal storage so data survives cache clears
  if (mirrorTimeout) clearTimeout(mirrorTimeout);
  mirrorTimeout = setTimeout(() => {
    try {
      saveMirrorBackup(JSON.stringify(stamped));
    } catch {
      // noop
    }
  }, 1000);
}

export async function saveMistakeImage(id: string, dataUrl: string): Promise<void> {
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
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const store = tx.objectStore(STORE_IMAGES);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          result[String(cursor.key)] = String(cursor.value);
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
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      const store = tx.objectStore(STORE_IMAGES);
      for (const [k, v] of Object.entries(images)) {
        store.put(v, k);
      }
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

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
