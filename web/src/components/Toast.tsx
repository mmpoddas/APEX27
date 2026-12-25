import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

interface ToastProps {
  toast: { text: string; tone?: 'info' | 'warn' } | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;
  return (
    <div className="fixed top-4 right-4 z-[70] max-w-sm view-enter">
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl backdrop-blur-xl ${
          toast.tone === 'warn'
            ? 'bg-red-950/90 border-red-500/40 text-red-100'
            : 'bg-slate-900/95 border-emerald-500/40 text-emerald-100'
        }`}
      >
        {toast.tone === 'warn' ? (
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span>{toast.text}</span>
      </div>
    </div>
  );
};
