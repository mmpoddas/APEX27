import React from 'react';
import { Download, Sparkles, ShieldCheck, RefreshCw, X } from 'lucide-react';
import type { Language, OtaStatus } from '../types';

interface OtaUpdateModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  otaStatus: OtaStatus;
  onUpdateNow: () => void;
  onInstallApk: () => void;
}

export const OtaUpdateModal: React.FC<OtaUpdateModalProps> = ({
  open,
  onClose,
  language,
  otaStatus,
  onUpdateNow,
  onInstallApk,
}) => {
  if (!open || (!otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired)) return null;

  const isApk = otaStatus.apkUpgradeRequired;
  const downloading = !!otaStatus.downloading;
  const progress = otaStatus.downloadProgress ?? 0;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
      <div className="modal-pop w-full max-w-sm bg-white rounded-3xl border border-slate-200/80 shadow-2xl overflow-hidden">
        <div className="p-6 text-center space-y-4">
          <div className="flex justify-end -mt-2 -mr-2 h-6">
            {!downloading && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="mx-auto -mt-4 w-16 h-16 rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25 flex items-center justify-center">
            {downloading ? (
              <RefreshCw className="w-8 h-8 animate-spin" />
            ) : isApk ? (
              <Download className="w-8 h-8" />
            ) : (
              <Sparkles className="w-8 h-8" />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-slate-900">
              {isApk
                ? language === 'en' ? 'New Version Ready!' : 'නව ඇප් වර්ෂන් එකක් ඇත!'
                : language === 'en' ? 'Update Available!' : 'නව යාවත්කාලීනයක් ඇත!'}
            </h2>
            <p className="text-xs font-semibold text-blue-600">
              {isApk
                ? `v${otaStatus.apkVersionName} → v${otaStatus.latestOtaVersion || 'latest'}`
                : `v${otaStatus.otaVersion} → v${otaStatus.latestOtaVersion || 'latest'}`}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-left text-xs text-slate-600 leading-relaxed">
            {otaStatus.releaseNotes || (
              language === 'en'
                ? 'Improvements, smoother performance, and bug fixes are ready.'
                : 'නව පහසුකම්, වේගවත් ක්‍රියාකාරිත්වය සහ දෝෂ නිවැරදි කිරීම් සූදානම්.'
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {language === 'en'
              ? 'All your saved data stays 100% safe'
              : 'ඔබගේ සියලුම දත්ත මැකෙන්නේ නැත'}
          </div>

          {downloading && (
            <div className="space-y-1.5 pt-1">
              <div className="h-2.5 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-200"
                  style={{ width: `${Math.max(8, progress)}%` }}
                />
              </div>
              <p className="text-xs font-bold text-blue-600 tabular-nums">
                {progress > 0 ? `Downloading ${progress}%…` : 'Downloading…'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              onClick={onClose}
              disabled={downloading}
              className="apex-btn-outline py-3 text-sm"
            >
              {language === 'en' ? 'Later' : 'පසුව'}
            </button>
            <button
              onClick={isApk ? onInstallApk : onUpdateNow}
              disabled={downloading}
              className="apex-btn-primary py-3 text-sm"
            >
              <Download className="w-4 h-4" />
              {downloading
                ? language === 'en' ? 'Downloading…' : 'බාගනිමින්…'
                : isApk
                  ? language === 'en' ? 'Download & Install' : 'Download'
                  : language === 'en' ? 'Update Now' : 'Update'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
