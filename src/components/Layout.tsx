// ============ Шапка, футер, мобильная навигация, тосты ============

import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Leaf } from 'lucide-react';
import { cls } from '../lib/format';
import { useAppStore } from '../lib/store';
import { Badge } from './ui';
import { Toasts } from './Toasts';

export const NAV_ITEMS = [
  { to: '/', label: 'Главная', end: true },
  { to: '/wizard', label: 'Создать меню' },
  { to: '/plans', label: 'Моё меню' },
  { to: '/recipes', label: 'Рецепты' },
  { to: '/shopping', label: 'Список покупок' },
  { to: '/stores', label: 'Корзина Магнита' },
  { to: '/profile', label: 'Профиль' },
];

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-xl shadow-soft">
        🥗
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-lg font-semibold tracking-tight text-ink-900">AI Meal Planner</span>
          <span className="block text-[11px] font-bold tracking-wider text-ink-400 uppercase">питание · покупки · выгода</span>
        </span>
      )}
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const profile = useAppStore((s) => s.profile);

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-900/5 bg-cream-50/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Основная навигация">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cls(
                  'rounded-xl px-3.5 py-2 text-sm font-bold transition-colors',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-500 hover:bg-cream-100 hover:text-ink-900',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/profile"
            className="hidden h-10 w-10 items-center justify-center rounded-2xl border border-ink-900/10 bg-white text-lg shadow-soft transition hover:shadow-lift sm:flex"
            title="Профиль"
          >
            {profile.avatarEmoji}
          </Link>
          <button
            type="button"
            className="btn-icon h-10 w-10 rounded-2xl border border-ink-900/10 bg-white lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-ink-900/5 bg-cream-50 px-4 pt-2 pb-4 lg:hidden" aria-label="Мобильная навигация">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cls(
                  'block rounded-xl px-4 py-3 text-sm font-bold',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-cream-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}

const MOBILE_TABS = [
  { to: '/', label: 'Главная', emoji: '🏠', end: true },
  { to: '/plans', label: 'Меню', emoji: '📅', end: false },
  { to: '/wizard', label: 'Создать', emoji: '✨', end: false, primary: true },
  { to: '/shopping', label: 'Покупки', emoji: '🛒', end: false },
  { to: '/profile', label: 'Профиль', emoji: '👤', end: false },
];

export function MobileNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      aria-label="Нижняя навигация"
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-2">
        {MOBILE_TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              cls(
                'flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-extrabold transition-colors',
                isActive ? 'text-brand-700' : 'text-ink-400',
              )
            }
          >
            {({ isActive }) => (
              <>
                {t.primary ? (
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-base shadow-lift">
                    {t.emoji}
                  </span>
                ) : (
                  <span className="text-xl leading-none">{t.emoji}</span>
                )}
                <span className={t.primary ? 'mt-0.5' : ''}>{t.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-ink-900/5 bg-cream-100/60">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm font-medium text-ink-500">
              Умный планировщик питания: меню на несколько дней, рецепты с КБЖУ, список покупок и подбор товаров в Магните.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
            <div>
              <p className="mb-3 text-xs font-extrabold tracking-wider text-ink-400 uppercase">Сервис</p>
              <ul className="space-y-2 font-semibold text-ink-600">
                {NAV_ITEMS.slice(0, 5).map((i) => (
                  <li key={i.to}>
                    <Link to={i.to} className="hover:text-brand-700">
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-3 text-xs font-extrabold tracking-wider text-ink-400 uppercase">Данные</p>
              <ul className="space-y-2 font-semibold text-ink-600">
                <li>Рецепты: TheMealDB (CC BY 3.0)</li>
                <li>Фото: Wikimedia Commons</li>
                <li>Товары и цены: каталог magnit.ru</li>
              </ul>
            </div>
            <div>
              <p className="mb-3 text-xs font-extrabold tracking-wider text-ink-400 uppercase">Технологии</p>
              <ul className="space-y-2 font-semibold text-ink-600">
                <li>React + TypeScript</li>
                <li>Tailwind CSS</li>
                <li>Supabase (опционально)</li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ink-900/5 pt-6 text-xs font-semibold text-ink-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AI Meal Planner · демо-версия</p>
          <p className="flex items-center gap-1.5">
            <Leaf size={13} className="text-brand-500" /> КБЖУ и цены рецептов — оценка; цены товаров — из каталога Магнита
          </p>
        </div>
      </div>
    </footer>
  );
}

export function DemoNotice() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-800">
      <span>🧪 Честность данных:</span>
      <Badge tone="green">товары Магнита — по выбранному городу</Badge>
      <Badge tone="amber">в рецептах — ориентировочная оценка</Badge>
      <Badge tone="amber">КБЖУ — расчёт по таблицам</Badge>
      <span className="hidden sm:inline">· фактические цены — после выбора товаров</span>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  useEffect(() => { window.scrollTo({top:0,left:0,behavior:'auto'}); },[location.pathname,location.search]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      <Footer />
      <MobileNav />
      <Toasts />
    </div>
  );
}
