import React, { useEffect, useState } from 'react';
import { Download, ShieldCheck, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { Language, OtaStatus } from '../types';
import { LottieAnim } from './LottieAnim';

interface OtaUpdateModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  otaStatus: OtaStatus;
  onUpdateNow: () => void;
  onInstallApk: () => void;
}

const DOWNLOAD_PHRASES_EN = [
  'Downloading fresh UI bundle…',
  'Verifying package integrity…',
  'Keeping all study data safe…',
  'Preparing smooth animations…',
];

const DOWNLOAD_PHRASES_SI = [
  'නව UI ගොනුව බාගනිමින් පවතී…',
  'ආරක්ෂිතව පරීක්ෂා කරමින්…',
  'ඔබේ සියලුම දත්ත ආරක්ෂිතයි…',
  'සුමටව ස්ථාපනය වෙමින්…',
];

export const OtaUpdateModal: React.FC<OtaUpdateModalProps> = ({
  open,
  onClose,
  language,
  otaStatus,
  onUpdateNow,
  onInstallApk,
}) => {
  const [phraseIdx, setPhraseIdx] = useState(0);

  const downloading = !!otaStatus.downloading;
  const progress = Math.max(0, Math.min(100, otaStatus.downloadProgress ?? 0));
  const finished = downloading && progress >= 100;

  useEffect(() => {
    if (!open || !downloading || finished) {
      setPhraseIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setPhraseIdx((i) => (i + 1) % DOWNLOAD_PHRASES_EN.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [open, downloading, finished]);

  if (!open || (!otaStatus.updateAvailable && !otaStatus.apkUpgradeRequired)) return null;

  const isApk = otaStatus.apkUpgradeRequired;
  const statusText = finished
    ? language === 'en'
      ? 'Ready! Restarting smoothly…'
      : 'සූදානම්! දැන් අලුත් UI එක load වෙයි…'
    : language === 'en'
      ? DOWNLOAD_PHRASES_EN[phraseIdx]
      : DOWNLOAD_PHRASES_SI[phraseIdx];

  return (
    <div
      className="backdrop-enter fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md"
      onClick={() => {
        if (!downloading) onClose();
      }}
    >
      <div
        className="modal-pop w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-white rounded-[28px] border border-slate-200/80 shadow-[0_24px_70px_rgba(15,23,42,0.26)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft gradient top accent bar */}
        <div
          className={`h-1.5 w-full ${
            finished
              ? 'bg-emerald-500'
              : downloading
                ? 'ota-shimmer-bar'
                : 'bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#6366F1]'
          }`}
        />

        <div className="px-6 pt-4 pb-6 text-center space-y-4">
          <div className="flex justify-end -mr-2 h-7">
            {!downloading && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Centered Lottie Prism with Pulsing Halo */}
          <div className="relative -mt-6 mx-auto w-32 h-32 flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full ${
                finished
                  ? 'bg-emerald-400/20'
                  : downloading
                    ? 'lottie-halo-active'
                    : 'lottie-halo'
              }`}
            />
            {finished ? (
              <div className="ota-check-bounce relative w-20 h-20 rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30 flex items-center justify-center">
                <CheckCircle2 className="w-11 h-11 stroke-[2.2]" />
              </div>
            ) : (
              <LottieAnim
                path="./apex27_loading.json"
                className="relative w-28 h-28 drop-shadow-sm"
                speed={downloading ? 1.55 : 0.95}
              />
            )}
          </div>

          <div className="space-y-2 -mt-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-[#2563EB] text-[11px] font-extrabold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              {isApk
                ? `App v${otaStatus.apkVersionName} → v${otaStatus.latestOtaVersion || 'latest'}`
                : `UI v${otaStatus.otaVersion} → v${otaStatus.latestOtaVersion || 'latest'}`}
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {finished
                ? language === 'en'
                  ? 'Update Installed!'
                  : 'යාවත්කාලීන වී අවසන්!'
                : downloading
                  ? language === 'en'
                    ? 'Updating APEX 27…'
                    : 'APEX 27 යාවත්කාලීන වෙමින්…'
                  : isApk
                    ? language === 'en'
                      ? 'New App Version Ready!'
                      : 'නව ඇප් වර්ෂන් එකක් ඇත!'
                    : language === 'en'
                      ? 'New UI Update Ready!'
                      : 'නව UI යාවත්කාලීනයක් ඇත!'}
            </h2>
          </div>

          {/* Release notes card (hidden once actively downloading for cleaner focus) */}
          {!downloading && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-left text-xs text-slate-600 leading-relaxed">
              {otaStatus.releaseNotes || (
                language === 'en'
                  ? 'Smooth new animations, faster performance, and refinements are ready.'
                  : 'සුමට නව ඇනිමේෂන්, වේගවත් ක්‍රියාකාරිත්වය සහ නව පහසුකම් සූදානම්.'
              )}
            </div>
          )}

          {/* Animated Gradient Shimmer Download Progress */}
          {downloading && (
            <div className="rounded-2xl bg-slate-50/90 border border-blue-100 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span key={phraseIdx + (finished ? 'done' : '')} className="ota-status-fade font-semibold text-slate-600 text-left pr-2">
                  {statusText}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0 ${
                  finished
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-blue-100 text-[#2563EB]'
                }`}>
                  {progress}%
                </span>
              </div>
              <div className="h-3 rounded-full bg-slate-200/80 overflow-hidden p-[1px]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ease-out ${
                    finished ? 'bg-emerald-500' : 'ota-shimmer-bar'
                  }`}
                  style={{ width: `${Math.max(10, progress)}%` }}
                />
              </div>
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-700 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {language === 'en'
              ? 'All your saved study data stays 100% safe'
              : 'ඔබගේ සියලුම දත්ත මැකෙන්නේ නැත'}
          </div>

          {/* Action Buttons */}
          {!downloading ? (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={onClose}
                className="apex-btn-outline py-3 text-sm"
              >
                {language === 'en' ? 'Later' : 'පසුව'}
              </button>
              <button
                onClick={isApk ? onInstallApk : onUpdateNow}
                className="apex-btn-primary py-3 text-sm"
              >
                <Download className="w-4 h-4" />
                {isApk
                  ? language === 'en'
                    ? 'Download'
                    : 'Download'
                  : language === 'en'
                    ? 'Update Now'
                    : 'Update'}
              </button>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-slate-400 pt-0.5">
              {language === 'en'
                ? 'Please keep the app open for a moment…'
                : 'කරුණාකර මොහොතක් රැඳී සිටින්න…'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
