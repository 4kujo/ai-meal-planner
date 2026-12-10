// ============ Детальная страница плана питания ============

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Clock,
  Heart,
  Lock,
  Unlock,
  RefreshCw,
  Repeat,
  ShoppingBasket,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { MealPlan, MealSlot, PlanDay, PlanVariant, WizardSettings } from '../lib/types';
import { DIET_MODES, MEAL_SLOTS } from '../lib/types';
import { candidatePool, cuisineEmoji, cuisineLabel, getRecipe, RECIPES, type IndexedRecipe } from '../lib/recipesData';
import { constraintWarnings, mealMetrics, planMetrics } from '../lib/planMetrics';
import { regenerateDay } from '../lib/ai/demoGenerator';
import { getSwapOptions } from '../lib/ingredientSwaps';
import { useAppStore } from '../lib/store';
import { Badge, Button, Card, EmptyState, Modal, SmartImage } from '../components/ui';
import { fmtDayLabel, fmtMoney, fmtTime, plural, weekdayShort } from '../lib/format';
import { difficultyLabel } from '../components/RecipeCard';
import { BookOpen, Info } from 'lucide-react';

const byId = new Map(RECIPES.map((r) => [r.id, r]));

export function PlanDetailPage() {
  const { id } = useParams();
  const plan = useAppStore((s) => s.plans.find((p) => p.id === id));
  const updatePlan = useAppStore((s) => s.updatePlan);
  const confirmPlan = useAppStore((s) => s.confirmPlan);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const favorites = useAppStore((s) => s.preferences.favorites);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [variantId, setVariantId] = useState<string | null>(plan?.selectedVariantId ?? null);
  const [replaceFor, setReplaceFor] = useState<{ day: number; slot: MealSlot } | null>(null);
  const [swapFor, setSwapFor] = useState<{ day: number; slot: MealSlot } | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(0);

  const variant = plan?.variants.find((v) => v.id === (variantId ?? plan?.selectedVariantId)) ?? plan?.variants[0] ?? null;

  if (!plan) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <EmptyState
          emoji="🤷"
          title="План не найден"
          text="Возможно, он был удалён. Создайте новое меню — это займёт пару минут."
          action={
            <Link to="/wizard" className="btn-primary">
              Создать меню
            </Link>
          }
        />
      </div>
    );
  }

  if (!variant) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <EmptyState
          emoji="✨"
          title="Варианты ещё не сгенерированы"
          text="Настройки плана сохранены. Запустите генерацию, чтобы получить варианты меню."
          action={
            <Link to="/wizard" className="btn-primary">
              <Sparkles size={16} /> Сгенерировать меню
            </Link>
          }
        />
      </div>
    );
  }

  const patchVariant = (fn: (v: PlanVariant) => PlanVariant) => {
    const updated: MealPlan = {
      ...plan,
      updatedAt: new Date().toISOString(),
      variants: plan.variants.map((v) => (v.id === variant.id ? fn(v) : v)),
    };
    updatePlan(updated);
  };

  const replaceMeal = (day: number, slot: MealSlot, recipeId: string) => {
    patchVariant((v) => ({
      ...v,
      days: v.days.map((d) =>
        d.dayIndex === day
          ? { ...d, meals: d.meals.map((m) => (m.slot === slot ? { ...m, recipeId, servings: undefined, swap: undefined } : m)) }
          : d,
      ),
    }));
    setReplaceFor(null);
    pushToast('success', 'Блюдо заменено');
  };

  const applySwap = (day: number, slot: MealSlot, original: string, replacement: string) => {
    patchVariant((v) => ({
      ...v,
      days: v.days.map((d) =>
        d.dayIndex === day
          ? {
              ...d,
              meals: d.meals.map((m) =>
                m.slot === slot
                  ? m.swap && m.swap.original === original
                    ? { ...m, swap: undefined }
                    : { ...m, swap: { original, replacement } }
                  : m,
              ),
            }
          : d,
      ),
    }));
    setSwapFor(null);
    pushToast('success', 'Ингредиент заменён в этом блюде');
  };

  const regenerate = (day: number) => {
    const newDay = regenerateDay(variant, plan.settings, day);
    if (newDay) {
      patchVariant((v) => ({
        ...v,
        days: v.days.map((d) => (d.dayIndex === day ? newDay : d)),
      }));
      pushToast('success', `День ${day + 1} перегенерирован`);
    } else {
      pushToast('error', 'Не удалось перегенерировать день');
    }
  };

  const handleConfirm = () => {
    confirmPlan(plan, variant);
    pushToast('success', 'Меню утверждено — список покупок готов');
    navigate('/shopping');
  };

  const totals = useMemo(() => {
    const metrics = planMetrics(variant, plan.settings);
    return { ...metrics, kcal: metrics.days.reduce((s,d)=>s+d.nutrition.kcal,0), cost: metrics.purchaseCost };
  }, [variant, plan.settings]);
  const warnings = constraintWarnings(variant, plan.settings);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/plans" className="mb-2 inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-400 hover:text-brand-700">
            <ArrowLeft size={14} /> Все планы
          </Link>
          <h1 className="font-display text-3xl font-semibold text-ink-900">{plan.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={variant.source === 'ai' ? 'green' : 'amber'}>{variant.source === 'ai' ? '🤖 ИИ' : '🧪 демо-движок'}</Badge>
            <Badge tone="cream">{DIET_MODES.find((m) => m.id === plan.settings.dietMode)?.emoji} {DIET_MODES.find((m) => m.id === plan.settings.dietMode)?.label}</Badge>
            <Badge tone="cream">👥 {plan.settings.persons} {plural(plan.settings.persons, 'человек', 'человека', 'человек')}</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/shopping')}>
            <ShoppingBasket size={16} /> Список покупок
          </Button>
          <Button onClick={handleConfirm}>
            <Check size={16} /> Утвердить меню
          </Button>
        </div>
      </div>

      {/* Выбор варианта */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {plan.variants.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setVariantId(v.id)}
            className={`rounded-3xl border-2 p-4 text-left transition-all duration-200 ${
              v.id === variant.id ? 'border-brand-600 bg-brand-50 shadow-glow' : 'border-ink-900/10 bg-white hover:border-brand-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <Badge tone={v.strategy === 'balanced' ? 'green' : v.strategy === 'budget' ? 'amber' : 'blue'}>{v.badge}</Badge>
              {v.id === variant.id && <Check size={16} className="text-brand-600" strokeWidth={3} />}
            </div>
            <p className="mt-2 font-display text-base font-semibold text-ink-900">{v.title.replace(/^Вариант \d · /, '')}</p>
            <p className="mt-0.5 text-xs font-semibold text-ink-400">{v.subtitle}</p>
          </button>
        ))}
      </div>

      <PlanHintBar />
      {plan.status === 'confirmed' && <p className="mb-4 rounded-2xl bg-brand-50 p-3 text-sm text-brand-800">Изменения утверждённого меню автоматически обновляют покупки. Ручные товары и отметки сохраняются.</p>}
      {warnings.length > 0 && <details open className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900"><summary className="cursor-pointer font-bold">Есть отклонения от ваших целей: {warnings.length}</summary><ul className="mt-2 list-disc pl-5">{warnings.map(w=><li key={w}>{w}</li>)}</ul></details>}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Дни */}
        <div className="space-y-3">
          {variant.days.map((day) => (
            <DayCard
              key={day.dayIndex}
              planId={plan.id}
              variantId={variant.id}
              onLock={(slot) => patchVariant(v => ({ ...v, days: v.days.map(d => d.dayIndex !== day.dayIndex ? d : { ...d, meals: d.meals.map(m => m.slot === slot ? { ...m, locked: !m.locked } : m) }) }))}
              day={day}
              open={openDay === day.dayIndex}
              onToggle={() => setOpenDay(openDay === day.dayIndex ? null : day.dayIndex)}
              onReplace={(slot) => setReplaceFor({ day: day.dayIndex, slot })}
              onSwap={(slot) => setSwapFor({ day: day.dayIndex, slot })}
              onRegenerate={() => regenerate(day.dayIndex)}
              onFavorite={toggleFavorite}
              favorites={favorites}
              persons={plan.settings.persons}
            />
          ))}
        </div>

        {/* Сводка */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <h3 className="font-display text-lg font-semibold text-ink-900">Сводка меню</h3>
            <div className="mt-4 space-y-3 text-sm font-bold text-ink-700">
              <p className="flex justify-between"><span className="text-ink-400">Дней</span><span>{variant.days.length}</span></p>
              <p className="flex justify-between"><span className="text-ink-400">Блюд</span><span>{variant.days.reduce((s, d) => s + d.meals.length, 0)}</span></p>
              <p className="flex justify-between"><span className="text-ink-400">Ккал/день (на 1 чел.)</span><span>{Math.round(totals.kcal / Math.max(1, variant.days.length))}</span></p>
              <p className="flex justify-between"><span className="text-ink-400">Упаковки, оценка</span><span>≈ {fmtMoney(totals.cost)}</span></p>
              <p className="flex justify-between"><span className="text-ink-400">Расход продуктов</span><span>≈ {fmtMoney(totals.consumedCost)}</span></p>
              {plan.settings.budget ? (
                <p className="flex justify-between">
                  <span className="text-ink-400">Бюджет</span>
                  <span className={totals.cost <= plan.settings.budget ? 'text-brand-600' : 'text-red-500'}>
                    {fmtMoney(totals.cost)} / {fmtMoney(plan.settings.budget)}
                  </span>
                </p>
              ) : null}
            </div>
            <div className="mt-4 rounded-2xl bg-cream-100 p-4 text-xs font-semibold text-ink-500">
              💡 Вы можете заменять отдельные блюда и ингредиенты, перегенерировать любой день, а затем утвердить меню —
              все продукты автоматически соберутся в единый список покупок.
            </div>
            <Button className="mt-4 w-full" onClick={handleConfirm}>
              <Check size={16} /> Утвердить и собрать покупки
            </Button>
          </Card>
        </div>
      </div>

      {/* Модалка замены блюда */}
      <ReplaceMealDialog
        open={replaceFor !== null}
        onClose={() => setReplaceFor(null)}
        currentRecipeId={replaceFor ? variant.days[replaceFor.day]?.meals.find((m) => m.slot === replaceFor!.slot)?.recipeId : undefined}
        dayMealIds={replaceFor ? variant.days[replaceFor.day].meals.map((m) => m.recipeId) : []}
        slot={replaceFor?.slot ?? 'lunch'}
        settings={plan.settings}
        onPick={(recipeId) => replaceFor && replaceMeal(replaceFor.day, replaceFor.slot, recipeId)}
      />

      {/* Модалка замены ингредиента */}
      <SwapIngredientDialog
        open={swapFor !== null}
        onClose={() => setSwapFor(null)}
        recipe={swapFor ? byId.get(variant.days[swapFor.day]?.meals.find((m) => m.slot === swapFor!.slot)?.recipeId ?? '') : undefined}
        currentSwap={swapFor ? variant.days[swapFor.day]?.meals.find((m) => m.slot === swapFor!.slot)?.swap : undefined}
        settings={plan.settings}
        onPick={(original, replacement) => swapFor && applySwap(swapFor.day, swapFor.slot, original, replacement)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Карточка дня
// ---------------------------------------------------------------------------

function DayCard({
  planId, variantId, onLock,
  day,
  open,
  onToggle,
  onReplace,
  onSwap,
  onRegenerate,
  onFavorite,
  favorites,
  persons,
}: {
  planId: string;
  variantId: string;
  onLock: (slot: MealSlot) => void;
  day: PlanDay;
  open: boolean;
  onToggle: () => void;
  onReplace: (slot: MealSlot) => void;
  onSwap: (slot: MealSlot) => void;
  onRegenerate: () => void;
  onFavorite: (id: string) => void;
  favorites: string[];
  persons: number;
}) {
  const dayKcal = day.meals.reduce((s, m) => { const metrics = mealMetrics(m, persons); return s + (metrics ? metrics.perServing.kcal * metrics.servings / persons : 0); }, 0);
  const dayCost = day.meals.reduce((s, m) => s + (mealMetrics(m, persons)?.consumedCost ?? 0), 0);

  return (
    <Card className="overflow-hidden">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 flex-col items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <span className="text-[10px] leading-none font-extrabold tracking-wider uppercase">{weekdayShort(day.date)}</span>
            <span className="text-base leading-tight font-extrabold">{day.date.slice(8, 10)}</span>
          </span>
          <div>
            <p className="font-display text-base font-semibold text-ink-900">{fmtDayLabel(day.date, day.dayIndex)}</p>
            <p className="text-xs font-bold text-ink-400">
              {day.meals.length} {plural(day.meals.length, 'блюдо', 'блюда', 'блюд')} · {Math.round(dayKcal)} ккал · ≈ {fmtMoney(dayCost)}
            </p>
          </div>
        </div>
        <ChevronDown size={18} className={`text-ink-300 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-ink-900/5 bg-cream-50/50 p-4">
          {day.meals.map((meal) => {
            const recipe = byId.get(meal.recipeId);
            if (!recipe) return null;
            return (
              <MealRow
                key={meal.slot}
                href={`/recipes/${recipe.id}?plan=${planId}&variant=${variantId}&day=${day.dayIndex}&slot=${meal.slot}`}
                onLock={() => onLock(meal.slot)}
                persons={persons}
                recipe={recipe}
                meal={meal}
                isFav={favorites.includes(recipe.id)}
                onFavorite={() => onFavorite(recipe.id)}
                onReplace={() => onReplace(meal.slot)}
                onSwap={() => onSwap(meal.slot)}
              />
            );
          })}
          <button type="button" className="btn-ghost btn-sm w-full" onClick={onRegenerate}>
            <RefreshCw size={14} /> Перегенерировать день
          </button>
        </div>
      )}
    </Card>
  );
}

function MealRow({
  href, onLock, persons,
  recipe,
  meal,
  isFav,
  onFavorite,
  onReplace,
  onSwap,
}: {
  href: string;
  onLock: () => void;
  persons: number;
  recipe: IndexedRecipe;
  meal: PlanDay['meals'][number];
  isFav: boolean;
  onFavorite: () => void;
  onReplace: () => void;
  onSwap: () => void;
}) {
  const slotInfo = MEAL_SLOTS.find((s) => s.id === meal.slot);
  const metrics = mealMetrics(meal, persons);
  return (
    <div className="card group flex cursor-pointer flex-col gap-3 p-3 transition-all hover:border-brand-300 hover:shadow-lift active:scale-[0.995] sm:flex-row sm:items-center">
      <Link to={href} className="flex flex-1 items-center gap-3" title={`Открыть рецепт: ${recipe.title}`}>
        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl">
          <SmartImage
            src={recipe.image}
            alt={recipe.title}
            emoji={cuisineEmoji(recipe)}
            label={cuisineLabel(recipe.cuisines[0])}
            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-wider text-brand-600 uppercase">
            {slotInfo?.emoji} {slotInfo?.label}
          </p>
          <p className="truncate font-display text-base font-semibold text-ink-900 group-hover:text-brand-700">{recipe.title}</p>
          <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs font-bold text-ink-400">
            <span>{fmtTime(recipe.timeMinutes)}</span>
            <span>{difficultyLabel(recipe.difficulty)}</span>
            <span>≈ {fmtMoney((metrics?.consumedCost ?? 0) / Math.max(0.25, metrics?.servings ?? persons))}/порция</span>
            {meal.swap && (
              <span className="text-brand-600">⇄ {meal.swap.original} → {meal.swap.replacement}</span>
            )}
          </div>
        </div>
      </Link>
      <div className="flex items-center gap-1.5">
        <button type="button" className="btn-icon" title={meal.locked ? "Открепить блюдо" : "Закрепить блюдо"} onClick={onLock} aria-pressed={Boolean(meal.locked)}>{meal.locked ? <Lock size={15} /> : <Unlock size={15} />}</button>
        <Link
          to={href}
          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-brand-700 transition hover:bg-brand-50"
        >
          <BookOpen size={14} /> Рецепт
        </Link>
        <button type="button" className="btn-icon" title="В избранное" onClick={onFavorite}>
          <Heart size={15} className={isFav ? 'fill-red-500 text-red-500' : ''} />
        </button>
        <button type="button" className="btn-icon" title="Заменить ингредиент в этом блюде" onClick={onSwap}>
          <ArrowLeftRight size={15} />
        </button>
        <button type="button" disabled={meal.locked} className="btn-ghost btn-sm disabled:opacity-40" title={meal.locked ? "Сначала открепите блюдо" : "Заменить это блюдо другим"} onClick={onReplace}>
          <Repeat size={14} /> Заменить
        </button>
      </div>
    </div>
  );
}

const PLAN_HINTS = [
  { emoji: '🖱️', text: 'Нажмите на блюдо — откроется рецепт с КБЖУ и шагами' },
  { emoji: '🔄', text: 'Кнопка «Заменить» меняет блюдо на альтернативу' },
  { emoji: '⇄', text: 'Иконка замены меняет отдельный ингредиент' },
  { emoji: '⚖️', text: 'Число порций меняется на странице рецепта — веса пересчитаются' },
  { emoji: '🛒', text: 'После утверждения ингредиенты сами соберутся в список покупок' },
];

function PlanHintBar() {
  return (
    <div className="mb-6 rounded-3xl border border-brand-100 bg-brand-50/60 px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-brand-700 uppercase">
        <Info size={13} /> Подсказки
      </p>
      <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1.5">
        {PLAN_HINTS.map((h) => (
          <span key={h.text} className="text-xs font-semibold text-ink-600">
            {h.emoji} {h.text}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Модалка замены блюда
// ---------------------------------------------------------------------------

function ReplaceMealDialog({
  open,
  onClose,
  currentRecipeId,
  dayMealIds,
  slot,
  settings,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  currentRecipeId?: string;
  dayMealIds: string[];
  slot: MealSlot;
  settings: WizardSettings;
  onPick: (recipeId: string) => void;
}) {
  const current = currentRecipeId ? byId.get(currentRecipeId) : undefined;
  const alternatives = useMemo(() => {
    const pool = candidatePool(settings, slot).filter((r) => r.id !== currentRecipeId && !dayMealIds.includes(r.id));
    const currentKcal = current?.nutrition.kcal ?? 500;
    return pool
      .map((r) => ({ r, d: Math.abs(r.nutrition.kcal - currentKcal) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((x) => x.r);
  }, [currentRecipeId, dayMealIds, slot, settings, current?.nutrition.kcal]);

  return (
    <Modal open={open} onClose={onClose} title={`Заменить блюдо · ${MEAL_SLOTS.find((s) => s.id === slot)?.label}`} wide>
      <p className="mb-4 text-xs font-semibold text-ink-400">
        Сейчас: {current?.title ?? '—'}. Подборки ниже учитывают ваши кухни, исключения и режим питания.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {alternatives.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onPick(r.id)}
            className="flex items-center gap-3 rounded-2xl border border-ink-900/10 p-2.5 text-left transition hover:border-brand-400 hover:bg-brand-50/50"
          >
            <SmartImage src={r.image} alt={r.title} className="h-14 w-16 shrink-0 rounded-xl" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold text-ink-900">{r.title}</span>
              <span className="mt-0.5 block text-xs font-bold text-ink-400">
                {Math.round(r.nutrition.kcal)} ккал · {fmtTime(r.timeMinutes)} · ≈ {fmtMoney(r.pricePerServing)}
              </span>
            </span>
          </button>
        ))}
      </div>
      {alternatives.length === 0 && (
        <p className="rounded-2xl bg-cream-100 p-4 text-sm font-semibold text-ink-500">
          Нет подходящих альтернатив с текущими фильтрами. Попробуйте смягчить настройки плана.
        </p>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Модалка замены ингредиента
// ---------------------------------------------------------------------------

function SwapIngredientDialog({
  open,
  onClose,
  recipe,
  currentSwap,
  settings,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  recipe?: IndexedRecipe;
  currentSwap?: { original: string; replacement: string };
  settings: WizardSettings;
  onPick: (original: string, replacement: string) => void;
}) {
  const options = recipe ? getSwapOptions(recipe, settings.excludedProducts, settings.excludedCategories) : [];
  return (
    <Modal open={open} onClose={onClose} title={`Заменить ингредиент · ${recipe?.title ?? ''}`} wide>
      <p className="mb-4 text-xs font-semibold text-ink-400">
        Выберите, чем заменить ингредиент. Изменение повлияет на рецепт и список покупок.
      </p>
      {currentSwap && (
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
          <span className="text-sm font-bold text-brand-800">
            Активная замена: {currentSwap.original} → {currentSwap.replacement}
          </span>
          <Button size="sm" variant="outline" onClick={() => onPick(currentSwap.original, currentSwap.original)}>
            Отменить
          </Button>
        </div>
      )}
      <div className="space-y-3">
        {options.map((o) => (
          <div key={o.original} className="rounded-2xl border border-ink-900/10 p-3">
            <p className="text-sm font-extrabold text-ink-900">{o.original}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {o.alternatives.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => onPick(o.original, a)}
                  className="chip cursor-pointer bg-cream-100 text-ink-700 transition hover:bg-brand-100 hover:text-brand-700"
                >
                  ⇄ {a}
                </button>
              ))}
            </div>
          </div>
        ))}
        {options.length === 0 && (
          <p className="rounded-2xl bg-cream-100 p-4 text-sm font-semibold text-ink-500">
            Для этого блюда пока нет готовых вариантов замены.
          </p>
        )}
      </div>
    </Modal>
  );
}
