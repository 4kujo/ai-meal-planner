// ============ UI-кит: кнопки, карточки, бейджи, модалки и т. д. ============

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { cls, fmtKcal } from '../lib/format';
import type { Nutrition } from '../lib/types';

// ---------- Button ----------
export function Button({
  children,
  variant = 'primary',
  size,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'lg';
}) {
  const variantClass = {
    primary: 'btn-primary',
    soft: 'btn-soft',
    outline: 'btn-outline',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
  }[variant];
  return (
    <button className={cls(variantClass, size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', className)} {...rest}>
      {children}
    </button>
  );
}

// ---------- Card ----------
export function Card({ children, className, hover }: { children: ReactNode; className?: string; hover?: boolean }) {
  return <div className={cls('card', hover && 'card-hover', className)}>{children}</div>;
}

// ---------- Chip / Badge ----------
export function Chip({ children, className, onClick, active }: { children: ReactNode; className?: string; onClick?: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cls(
        'chip cursor-pointer transition-all',
        active ? 'bg-brand-600 text-white shadow-soft' : 'bg-cream-100 text-ink-700 hover:bg-cream-200',
        !onClick && 'cursor-default',
        className,
      )}
    >
      {children}
    </button>
  );
}

export type BadgeTone = 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'outline' | 'cream';

const BADGE_TONES: Record<BadgeTone, string> = {
  green: 'bg-brand-50 text-brand-700 border border-brand-200',
  amber: 'bg-amber-50 text-amber-700 border border-amber-200',
  red: 'bg-red-50 text-red-600 border border-red-200',
  blue: 'bg-sky-50 text-sky-700 border border-sky-200',
  gray: 'bg-cream-100 text-ink-500 border border-ink-900/10',
  cream: 'bg-cream-50 text-ink-700 border border-ink-900/10',
  outline: 'bg-white text-ink-600 border border-ink-900/15',
};

export function Badge({ children, tone = 'gray', className }: { children: ReactNode; tone?: BadgeTone; className?: string }) {
  return <span className={cls('chip', BADGE_TONES[tone], className)}>{children}</span>;
}

// ---------- Inputs ----------
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs font-medium text-ink-400">{hint}</p>}
    </div>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cls('input', props.className)} />;
}

export function Select({ children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cls('input cursor-pointer appearance-none bg-[url("data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2712%27%20height=%2712%27%20viewBox=%270%200%2024%2024%27%20fill=%27none%27%20stroke=%27%235A6E62%27%20stroke-width=%273%27%3E%3Cpath%20d=%27m6%209%206%206%206-6%27/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_1rem_center] bg-no-repeat pr-10', rest.className)}>
      {children}
    </select>
  );
}

// ---------- Toggle ----------
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cls(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200',
        checked ? 'bg-brand-600' : 'bg-ink-300/50',
      )}
    >
      <span
        className={cls(
          'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
        )}
      />
    </button>
  );
}

// ---------- Stepper ----------
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 99,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl border border-ink-900/10 bg-white p-1">
      <button
        type="button"
        aria-label="Уменьшить"
        onClick={() => onChange(round(Math.max(min, value - step)))}
        className="btn-icon h-8 w-8 rounded-xl"
      >
        <Minus size={15} />
      </button>
      <span className="min-w-[3.2rem] text-center text-sm font-extrabold text-ink-900 tabular-nums">
        {round(value)}
        {suffix && <span className="ml-0.5 text-xs font-bold text-ink-400">{suffix}</span>}
      </span>
      <button
        type="button"
        aria-label="Увеличить"
        onClick={() => onChange(round(Math.min(max, value + step)))}
        className="btn-icon h-8 w-8 rounded-xl"
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

// ---------- Modal ----------
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-ink-900/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className={cls(
          'relative z-10 max-h-[88vh] w-full animate-pop-in overflow-y-auto rounded-3xl bg-white p-6 shadow-lift',
          wide ? 'max-w-2xl' : 'max-w-md',
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="font-display text-xl font-semibold text-ink-900">{title}</h3>
          <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1" aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Skeleton ----------
export function Skeleton({ className }: { className?: string }) {
  return <div className={cls('skeleton', className)} />;
}

// ---------- ProgressBar ----------
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cls('h-2 w-full overflow-hidden rounded-full bg-cream-200', className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-500 ease-out"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

// ---------- EmptyState ----------
export function EmptyState({
  emoji,
  title,
  text,
  action,
}: {
  emoji: string;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="animate-float text-5xl">{emoji}</div>
      <h3 className="font-display text-xl font-semibold text-ink-900">{title}</h3>
      {text && <p className="max-w-md text-sm font-medium text-ink-500">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ---------- SectionHeader ----------
export function SectionHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="h-section">{title}</h2>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm font-medium text-ink-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

// ---------- NutritionBadges ----------
export function NutritionBadges({ nutrition, compact }: { nutrition: Nutrition; compact?: boolean }) {
  const items = [
    { label: 'ккал', value: Math.round(nutrition.kcal), cls: 'text-ink-900' },
    { label: 'белки', value: Math.round(nutrition.protein * 10) / 10, cls: 'text-brand-600' },
    { label: 'жиры', value: Math.round(nutrition.fat * 10) / 10, cls: 'text-amber-600' },
    { label: 'углеводы', value: Math.round(nutrition.carbs * 10) / 10, cls: 'text-sky-600' },
  ];
  return (
    <div className={cls('flex flex-wrap gap-1.5', compact && 'gap-1')}>
      {items.map((i) => (
        <span key={i.label} className={cls('chip bg-cream-100', compact ? 'px-2 py-0.5 text-[10px]' : '')}>
          <span className={cls('font-extrabold tabular-nums', i.cls)}>{i.value}</span>
          <span className="font-semibold text-ink-400">{i.label}</span>
        </span>
      ))}
    </div>
  );
}

// ---------- SmartImage (плейсхолдер + категорийный фолбэк) ----------

function svgPlaceholder(emoji: string, label: string, loading: boolean): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${loading ? '#F1EDE3' : '#EEF7F1'}" />
      <stop offset="1" stop-color="${loading ? '#FCFBF8' : '#F8F6F0'}" />
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#g)" />
  <text x="200" y="140" font-size="76" text-anchor="middle" dominant-baseline="middle" opacity="${loading ? '0.55' : '0.95'}">${emoji}</text>
  <text x="200" y="236" font-size="19" fill="#7C8F83" text-anchor="middle" font-family="sans-serif">${label}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Изображение с честным поведением:
 *  - во время загрузки — нейтральный плейсхолдер с эмодзи;
 *  - если сервер медленный (>7 с) или URL недоступен — резервное изображение
 *    с эмодзи, соответствующим категории блюда (кухне);
 *  - пропорции сохраняются (object-cover), растяжения нет.
 */
export function SmartImage({
  src,
  alt,
  className,
  emoji = '🍽️',
  label = 'фото блюда',
}: {
  src: string;
  alt: string;
  className?: string;
  emoji?: string;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    setSlow(false);
    if (!src) return;
    const timer = setTimeout(() => setSlow(true), 7000);
    return () => clearTimeout(timer);
  }, [src]);

  const showFallback = !src || failed || (slow && !loaded);
  const bg = showFallback
    ? svgPlaceholder(failed ? '🍽️' : emoji, failed ? 'фото недоступно' : label, false)
    : svgPlaceholder(emoji, label, true);

  return (
    <img
        src={showFallback ? bg : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      style={{ backgroundImage: `url(${bg})` }}
      className={cls('bg-cover bg-center object-cover', className)}
    />
  );
}

// ---------- Checkmark circle ----------
export function CheckCircle({ checked, onClick, className }: { checked: boolean; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={checked ? 'Отметить как некупленное' : 'Отметить как купленное'}
      onClick={onClick}
      className={cls(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200',
        checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300/60 bg-white hover:border-brand-400',
        className,
      )}
    >
      {checked && <Check size={14} strokeWidth={3.5} />}
    </button>
  );
}

// ---------- Kcal pill ----------
export function KcalPill({ kcal }: { kcal: number }) {
  return (
    <span className="chip bg-white/95 text-ink-800 shadow-soft backdrop-blur">
      <span className="font-extrabold tabular-nums">{Math.round(kcal)}</span> ккал
    </span>
  );
}

export { fmtKcal };
