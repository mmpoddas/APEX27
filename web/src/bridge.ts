import type { OtaStatus } from './types';

interface NativeApexBridge {
  getAppInfo(): string;
  checkOtaUpdate(ignored: string): void;
  applyOtaUpdate(): void;
  downloadAndInstallApk(): void;
  loadNativeState(): string;
  saveNativeState(json: string): void;
  saveNativeImage(id: string, dataUrl: string): void;
  loadNativeImage(id: string): string;
  getAllNativeImageIds(): string;
  getStorageInfo(): string;
  hapticTick(): void;
  scheduleDailyReminder(hour: number, minute: number, enabled: boolean): void;
  scheduleTimerAlarm(secondsFromNow: number, title: string, body: string, id: number): void;
  cancelTimerAlarm(id: number): void;
  setKeepScreenOn(enabled: boolean): void;
  vibrate(ms: number): void;
  playAlertTone(): void;
  saveMirrorBackup(json: string): void;
  exportJsonFile(json: string, filename: string): void;
  requestImportJsonFile(): void;
  openExternalUrl(url: string): void;
  updatePinnedNotification?(title: string, body: string, bigText: string, progressCurrent: number, progressMax: number, enabled: boolean): void;
  syncLiveStopwatch?(json: string): void;
  syncLiveFocusTimer?(json: string): void;
  getLiveTimersJson?(): string;
}

declare global {
  interface Window {
    ApexNative?: NativeApexBridge;
    __apexOtaCallback?: (payload: OtaStatus) => void;
    __apexImportCallback?: (json: string) => void;
    __apexToastCallback?: (message: string) => void;
    __apexTimerSync?: () => void;
    __apexHandleBack?: () => boolean;
    __apexSettingsBack?: () => boolean;
    __apexGuideBack?: () => boolean;
    __apexUrgencyBack?: () => boolean;
    __apexPlaybookBack?: () => boolean;
  }
}

export const isAndroidNative = (): boolean => typeof window !== 'undefined' && !!window.ApexNative;

export function getAppInfo(): OtaStatus {
  if (window.ApexNative) {
    try {
      return JSON.parse(window.ApexNative.getAppInfo()) as OtaStatus;
    } catch {
      // ignore
    }
  }
  return {
    isAndroid: false,
    apkVersionName: '3.3.0',
    apkVersionCode: 7,
    otaVersion: '1.3.0',
    otaVersionCode: 17,
    updateAvailable: false,
    apkUpgradeRequired: false,
  };
}

export function syncNativeStopwatch(json: string | null): void {
  try {
    window.ApexNative?.syncLiveStopwatch?.(json ?? 'null');
  } catch {
    // old APK without LiveTimerService
  }
}

export function syncNativeFocusTimer(json: string | null): void {
  try {
    window.ApexNative?.syncLiveFocusTimer?.(json ?? 'null');
  } catch {
    // old APK without LiveTimerService
  }
}

export function readNativeLiveTimers(): {
  stopwatch: unknown | null;
  focus: unknown | null;
  openTab: string;
} | null {
  try {
    const raw = window.ApexNative?.getLiveTimersJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as { stopwatch: unknown | null; focus: unknown | null; openTab: string };
  } catch {
    return null;
  }
}

export function syncPinnedNotification(payload: {
  title: string;
  body: string;
  bigText: string;
  progressCurrent: number;
  progressMax: number;
  enabled: boolean;
}): void {
  try {
    window.ApexNative?.updatePinnedNotification?.(
      payload.title,
      payload.body,
      payload.bigText,
      Math.max(0, Math.round(payload.progressCurrent)),
      Math.max(1, Math.round(payload.progressMax)),
      payload.enabled,
    );
  } catch {
    // old APK without pinned service
  }
}

export function triggerOtaCheck(): void {
  window.ApexNative?.checkOtaUpdate('');
}

export function triggerOtaApply(): void {
  window.ApexNative?.applyOtaUpdate();
}

export function triggerApkDownloadInstall(): void {
  window.ApexNative?.downloadAndInstallApk();
}

export function loadNativeStateJson(): string {
  try {
    return window.ApexNative?.loadNativeState?.() || '';
  } catch {
    return '';
  }
}

export function saveNativeStateJson(json: string): void {
  try {
    if (window.ApexNative?.saveNativeState) {
      window.ApexNative.saveNativeState(json);
    } else {
      window.ApexNative?.saveMirrorBackup?.(json);
    }
  } catch {
    // ignore
  }
}

export function saveNativeImage(id: string, dataUrl: string): boolean {
  try {
    if (window.ApexNative?.saveNativeImage) {
      window.ApexNative.saveNativeImage(id, dataUrl);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function loadNativeImage(id: string): string | null {
  try {
    const val = window.ApexNative?.loadNativeImage?.(id);
    return val ? val : null;
  } catch {
    return null;
  }
}

export function getAllNativeImageIds(): string[] {
  try {
    const raw = window.ApexNative?.getAllNativeImageIds?.();
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function getNativeStorageInfo(): { kb: number; images: number; nativeBacked: boolean } | null {
  try {
    const raw = window.ApexNative?.getStorageInfo?.();
    return raw ? (JSON.parse(raw) as { kb: number; images: number; nativeBacked: boolean }) : null;
  } catch {
    return null;
  }
}

export function hapticTick(): void {
  window.ApexNative?.hapticTick?.();
}

export function setDailyReminder(timeHHMM: string, enabled: boolean): void {
  const [hStr, mStr] = timeHHMM.split(':');
  const hour = Number.isFinite(Number(hStr)) ? Number(hStr) : 23;
  const minute = Number.isFinite(Number(mStr)) ? Number(mStr) : 55;
  window.ApexNative?.scheduleDailyReminder(hour, minute, enabled);
}

export function scheduleTimerAlarm(secondsFromNow: number, title: string, body: string, id = 101): void {
  if (secondsFromNow <= 0) return;
  window.ApexNative?.scheduleTimerAlarm(Math.round(secondsFromNow), title, body, id);
}

export function cancelTimerAlarm(id = 101): void {
  window.ApexNative?.cancelTimerAlarm(id);
}

export function setKeepScreenOn(enabled: boolean): void {
  window.ApexNative?.setKeepScreenOn(enabled);
}

export function vibrate(ms = 120): void {
  if (window.ApexNative) {
    window.ApexNative.vibrate(ms);
  } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // noop
    }
  }
}

export function playBlockStopBeep(): void {
  if (window.ApexNative) {
    window.ApexNative.playAlertTone();
    return;
  }
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 660, 880, 1046];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
  } catch {
    // autoplay restriction
  }
}

export function exportJsonBackup(json: string, filename: string): boolean {
  if (window.ApexNative) {
    window.ApexNative.exportJsonFile(json, filename);
    return true;
  }
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function requestImportJson(onWebFile: (file: File) => void): void {
  if (window.ApexNative) {
    window.ApexNative.requestImportJsonFile();
    return;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) onWebFile(file);
  };
  input.click();
}
