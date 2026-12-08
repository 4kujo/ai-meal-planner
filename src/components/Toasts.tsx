// ============ Всплывающие уведомления ============

import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '../lib/store';
import { cls } from '../lib/format';

const ICONS = {
  success: <CheckCircle2 size={18} className="text-brand-500" />,
  error: <AlertCircle size={18} className="text-red-500" />,
  info: <Info size={18} className="text-sky-500" />,
};

export function Toasts() {
  const toasts = useAppStore((s) => s.toasts);
  const dismiss = useAppStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cls(
            'pointer-events-auto flex w-full max-w-sm animate-pop-in items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold shadow-lift backdrop-blur',
            t.type === 'error' ? 'border-red-200 bg-red-50/95 text-red-700' : 'border-ink-900/10 bg-white/95 text-ink-800',
          )}
        >
          {ICONS[t.type]}
          <span className="flex-1">{t.message}</span>
          <button type="button" onClick={() => dismiss(t.id)} className="text-ink-300 hover:text-ink-600" aria-label="Скрыть">
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
