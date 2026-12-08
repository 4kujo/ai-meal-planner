// ============ Личный кабинет ============

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, LogIn, LogOut, Settings2, Trash2, UserRound } from 'lucide-react';
import type { UserProfile } from '../lib/types';
import { CUISINES, DIET_MODES } from '../lib/types';
import { getAuthMode, getAuthState, signInWithGoogle, signOut, type AuthState } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/db';
import { useAppStore } from '../lib/store';
import { Badge, Button, Card, EmptyState, Field, Modal, SectionHeader, TextInput } from '../components/ui';
import { RecipeCard } from '../components/RecipeCard';
import { RECIPES } from '../lib/recipesData';
import { fmtDate } from '../lib/format';

const AVATARS = ['🥑', '🥗', '🍎', '🍉', '🥕', '🌽', '🍋', '🫐', '🍓', '🥝', '🧀', '🥨'];

export function ProfilePage() {
  const profile = useAppStore((s) => s.profile);
  const preferences = useAppStore((s) => s.preferences);
  const plans = useAppStore((s) => s.plans);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const deletePlan = useAppStore((s) => s.deletePlan);
  const duplicatePlan = useAppStore((s) => s.duplicatePlan);
  const resetAll = useAppStore((s) => s.resetAll);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [form, setForm] = useState<UserProfile>(profile);
  const [auth, setAuth] = useState<AuthState>({ mode: 'guest', email: null, loading: true });
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    let mounted = true;
    getAuthState()
      .then((s) => mounted && setAuth(s))
      .catch(() => mounted && setAuth({ mode: 'guest', email: null, loading: false }));
    return () => {
      mounted = false;
    };
  }, []);

  const saveProfile = () => {
    updateProfile(form);
    pushToast('success', 'Профиль сохранён');
  };

  const favoriteRecipes = RECIPES.filter((r) => preferences.favorites.includes(r.id));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeader title="Профиль" subtitle="Настройки, предпочтения, избранное и история меню" />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Профиль */}
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-4xl">{profile.avatarEmoji}</span>
              <div>
                <h2 className="font-display text-xl font-semibold text-ink-900">{profile.name || 'Гость'}</h2>
                <p className="text-xs font-bold text-ink-400">{profile.email || 'без авторизации'}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {AVATARS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setForm({ ...form, avatarEmoji: a })}
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl text-xl transition ${
                    form.avatarEmoji === a ? 'bg-brand-100 ring-2 ring-brand-500' : 'bg-cream-100 hover:bg-cream-200'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              <Field label="Имя">
                <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Как к вам обращаться" />
              </Field>
              <Field label="Email">
                <TextInput type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
              </Field>
              <Field label="Город">
                <TextInput value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Например, Москва" />
              </Field>
              <Field label="Цель">
                <TextInput value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="Поддерживать форму…" />
              </Field>
            </div>
            <Button className="mt-4 w-full" onClick={saveProfile}>
              <UserRound size={15} /> Сохранить профиль
            </Button>
          </Card>

          {/* Авторизация */}
          <Card className="p-6">
            <h3 className="font-display text-lg font-semibold text-ink-900">Аккаунт</h3>
            {!isSupabaseConfigured ? (
              <>
                <p className="mt-2 text-xs font-semibold text-ink-500">
                  Сайт работает в гостевом демо-режиме: данные хранятся локально в вашем браузере. Подключите Supabase
                  (см. README), чтобы включить аккаунты и синхронизацию между устройствами.
                </p>
                <Badge tone="amber" className="mt-3">
                  🧪 гостевой режим (localStorage)
                </Badge>
              </>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs font-semibold text-ink-500">
                  {auth.email ? `Вошли как ${auth.email}` : 'Supabase Auth подключён — войдите, чтобы синхронизировать планы.'}
                </p>
                {auth.email ? (
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const r = await signOut();
                      pushToast(r.ok ? 'info' : 'error', r.message);
                      setAuth({ mode: 'supabase', email: null, loading: false });
                    }}
                  >
                    <LogOut size={15} /> Выйти
                  </Button>
                ) : (
                  <Button
                    onClick={async () => {
                      const r = await signInWithGoogle();
                      pushToast(r.ok ? 'success' : 'error', r.message);
                    }}
                  >
                    <LogIn size={15} /> Войти через Google
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Правая колонка */}
        <div className="space-y-6">
          {/* Предпочтения */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink-900">Мои предпочтения</h3>
              <Link to="/wizard" className="btn-ghost btn-sm">
                <Settings2 size={14} /> Изменить
              </Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {preferences.settings.cuisines.length > 0 ? (
                preferences.settings.cuisines.map((c) => (
                  <Badge key={c} tone="green">
                    {CUISINES.find((x) => x.id === c)?.emoji} {CUISINES.find((x) => x.id === c)?.label}
                  </Badge>
                ))
              ) : (
                <Badge tone="green">🌍 Любая кухня</Badge>
              )}
              <Badge tone="cream">
                {DIET_MODES.find((m) => m.id === preferences.settings.dietMode)?.emoji}{' '}
                {DIET_MODES.find((m) => m.id === preferences.settings.dietMode)?.label}
              </Badge>
              {preferences.settings.dailyKcal && <Badge tone="cream">🎯 {preferences.settings.dailyKcal} ккал/день</Badge>}
              <Badge tone="cream">👥 {preferences.settings.persons} чел.</Badge>
              <Badge tone="cream">📅 {preferences.settings.days} дн.</Badge>
            </div>
            <p className="mt-4 text-xs font-bold text-ink-500">
              Исключено продуктов: <span className="text-red-500">{preferences.savedExclusions.length + preferences.savedExcludedCategories.length}</span>
              {' · '}Избранных рецептов: <span className="text-red-500">{preferences.favorites.length}</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {preferences.savedExclusions.slice(0, 8).map((p) => (
                <Badge key={p} tone="red">
                  {p}
                </Badge>
              ))}
              {preferences.savedExcludedCategories.map((c) => (
                <Badge key={c} tone="red">
                  категория: {c}
                </Badge>
              ))}
              {preferences.savedExclusions.length + preferences.savedExcludedCategories.length > 8 && (
                <Badge tone="red">+ ещё…</Badge>
              )}
            </div>
          </Card>

          {/* Избранное */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink-900">Любимые рецепты</h3>
              <Link to="/recipes" className="text-xs font-extrabold text-brand-700 hover:underline">
                Все рецепты →
              </Link>
            </div>
            {favoriteRecipes.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-cream-100 p-4 text-sm font-semibold text-ink-400">
                <Heart size={14} className="mr-1 inline text-red-400" /> Отмечайте блюда сердечком — они появятся здесь.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {favoriteRecipes.map((r) => (
                  <RecipeCard key={r.id} recipe={r} />
                ))}
              </div>
            )}
          </Card>

          {/* История */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink-900">История меню</h3>
              <Link to="/plans" className="text-xs font-extrabold text-brand-700 hover:underline">
                Все планы →
              </Link>
            </div>
            {plans.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-cream-100 p-4 text-sm font-semibold text-ink-400">
                Созданные планы питания появятся здесь — их можно повторять в один клик.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {plans.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 rounded-2xl border border-ink-900/5 px-4 py-3">
                    <Link to={`/plans/${p.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-ink-900">{p.title}</p>
                      <p className="text-[11px] font-semibold text-ink-400">{fmtDate(p.createdAt.slice(0, 10))}</p>
                    </Link>
                    <Badge tone={p.status === 'confirmed' ? 'green' : 'amber'}>{p.status === 'confirmed' ? 'утверждён' : 'черновик'}</Badge>
                    <button
                      type="button"
                      className="btn-icon hover:!bg-brand-50 hover:!text-brand-700"
                      title="Повторить план"
                      onClick={() => {
                        const clone = duplicatePlan(p.id);
                        if (clone) {
                          pushToast('success', 'План повторён');
                          navigate(`/plans/${clone.id}`);
                        }
                      }}
                    >
                      🔁
                    </button>
                    <button type="button" className="btn-icon hover:!bg-red-50 hover:!text-red-600" title="Удалить" onClick={() => deletePlan(p.id)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Данные */}
          <Card className="border-red-100 p-6">
            <h3 className="font-display text-lg font-semibold text-ink-900">Данные</h3>
            <p className="mt-2 text-xs font-semibold text-ink-500">
              Все данные демо-режима хранятся только в этом браузере. Сброс удалит профиль, планы и список покупок.
            </p>
            <Button variant="danger" size="sm" className="mt-4" onClick={() => setConfirmReset(true)}>
              <Trash2 size={14} /> Сбросить все данные
            </Button>
          </Card>
        </div>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Сбросить все данные?">
        <p className="text-sm font-medium text-ink-600">
          Профиль, предпочтения, все планы питания и список покупок будут удалены без возможности восстановления.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmReset(false)}>
            Отмена
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              resetAll();
              setConfirmReset(false);
              pushToast('success', 'Данные сброшены');
            }}
          >
            <Trash2 size={15} /> Сбросить
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export { getAuthMode };
