import React from 'react';
import { Download, Sparkles, ShieldCheck, AlertTriangle, RefreshCw, X } from 'lucide-react';
import type { Language, OtaStatus } from '../types';

interface OtaUpdateModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  otaStatus: OtaStatus;
  onUpdateNow: () => void;
}

export const OtaUpdateModal: React.FC<OtaUpdateModalProps> = ({
  open,
  onClose,
  language,
  otaStatus,
  onUpdateNow,
}) => {
  if (!open || (!otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired)) return null;

  const isApk = otaStatus.apkUpgradeRequired;
  const downloading = !!otaStatus.downloading;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
      <div className="modal-pop w-full max-w-sm bg-white rounded-3xl border border-slate-200/80 shadow-2xl overflow-hidden">
        <div className="p-6 text-center space-y-4">
          <div className="flex justify-end -mt-2 -mr-2">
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

          <div
            className={`mx-auto -mt-4 w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg ${
              isApk
                ? 'bg-red-50 text-red-600 border border-red-200'
                : 'bg-blue-600 text-white shadow-blue-600/25'
            }`}
          >
            {isApk ? (
              <AlertTriangle className="w-8 h-8" />
            ) : downloading ? (
              <RefreshCw className="w-8 h-8 animate-spin" />
            ) : (
              <Sparkles className="w-8 h-8" />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-slate-900">
              {isApk
                ? language === 'en' ? 'New APK Required' : 'නව APK එකක් අවශ්‍යයි'
                : language === 'en' ? 'Update Available!' : 'නව Update එකක් ඇත!'}
            </h2>
            <p className="text-xs font-semibold text-blue-600">
              v{otaStatus.otaVersion} → v{otaStatus.latestOtaVersion || 'latest'}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-left text-xs text-slate-600 leading-relaxed">
            {otaStatus.releaseNotes || (
              language === 'en'
                ? 'UI improvements, bug fixes, and faster performance are ready to download.'
                : 'නව පෙනුම, දෝෂ නිවැරදි කිරීම් සහ වැඩිදියුණු කිරීම් සූදානම්.'
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {language === 'en'
              ? 'All your saved study data stays 100% safe'
              : 'ඔබගේ සියලුම දත්ත මැකෙන්නේ නැත (100% ආරක්ෂිතයි)'}
          </div>

          {downloading && (
            <div className="space-y-2 pt-1">
              <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
                <div className="h-full w-2/3 bg-blue-600 rounded-full animate-pulse" />
              </div>
              <p className="text-xs font-semibold text-blue-600">
                {language === 'en' ? 'Downloading & installing update...' : 'Download වෙමින් පවතී...'}
              </p>
            </div>
          )}

          {!isApk ? (
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                onClick={onClose}
                disabled={downloading}
                className="apex-btn-outline py-3 text-sm"
              >
                {language === 'en' ? 'Later' : 'පසුව'}
              </button>
              <button
                onClick={onUpdateNow}
                disabled={downloading}
                className="apex-btn-primary py-3 text-sm"
              >
                <Download className="w-4 h-4" />
                {downloading
                  ? language === 'en' ? 'Updating...' : 'යාවත්කාලීන...'
                  : language === 'en' ? 'Update Now' : 'Update'}
              </button>
            </div>
          ) : (
            <div className="pt-2 space-y-2">
              <p className="text-[11px] text-red-600">
                {language === 'en'
                  ? 'Please download the latest APK from GitHub Releases to install this major native update.'
                  : 'මෙම විශාල යාවත්කාලීනය සඳහා GitHub Releases වෙතින් නව APK එක install කරන්න.'}
              </p>
              <button onClick={onClose} className="apex-btn-outline w-full py-2.5 text-sm">
                {language === 'en' ? 'Got It' : 'හරි'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
