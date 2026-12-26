import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

interface ToastProps {
  toast: { text: string; tone?: 'info' | 'warn' } | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;
  return (
    <div className="fixed top-[max(0.75rem,calc(env(safe-area-inset-top,0px)+0.5rem))] inset-x-0 z-[110] flex justify-center px-4 pointer-events-none">
      <div
        className={`modal-pop w-full max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-xs font-semibold shadow-xl ${
          toast.tone === 'warn'
            ? 'bg-red-50 border-red-200 text-red-800'
            : 'bg-slate-900 border-slate-800 text-white'
        }`}
      >
        {toast.tone === 'warn' ? (
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span>{toast.text}</span>
      </div>
    </div>
  );
};
