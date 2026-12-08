// ============ Демо-генератор меню (локальный «ИИ») ============
// Детерминированный движок подбора блюд: использует базу рецептов, учитывает
// кухни, исключения, режим питания, КБЖУ, бюджет, время и сложность.
// Помечается в интерфейсе как «демо-движок». Для реального LLM см. ai/client.ts
// и Supabase Edge Function supabase/functions/generate-menu.

import type { MealSlot, PlanDay, PlanMeal, PlanVariant, WizardSettings } from '../types';
import { datePlusDays, uid } from '../format';
import {
  SLOT_KCAL_SHARE,
  candidatePool,
  matchesCustomTheme,
  recipePassesFilters,
  RECIPES as RECIPES_ALL,
  type IndexedRecipe,
} from '../recipesData';
import { mulberry32, shuffleSeeded } from '../seed';
import { recipeViolations } from '../exclusions';

export type Strategy = 'balanced' | 'budget' | 'fast';

export interface GenerateOptions {
  seed?: string;
  excludeRecipeIds?: string[];
}

export type ProgressFn = (stage: string, percent: number) => void;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function slotTargetKcal(settings: WizardSettings, slot: MealSlot): number | null {
  if (!settings.dailyKcal) return null;
  return settings.dailyKcal * SLOT_KCAL_SHARE[slot];
}

function scoreRecipe(
  r: IndexedRecipe,
  settings: WizardSettings,
  slot: MealSlot,
  strategy: Strategy,
  usedRecently: Set<string>,
  rng: () => number,
): number {
  let s = 1;
  // Предпочтения по кухням
  if (settings.cuisines.length > 0 && r.cuisines.some((c) => settings.cuisines.includes(c))) s += 2;
  if (settings.cuisines.includes('vegetarian') && r.dietFlags.vegetarian) s += 1;
  if (settings.cuisines.includes('pp') && r.healthy) s += 1.5;
  // Собственная тематика
  if (settings.customTheme && matchesCustomTheme(r, settings.customTheme)) s += 3;
  // Режим питания
  const n = r.nutrition;
  switch (settings.dietMode) {
    case 'highProtein':
      s += Math.min(3, n.protein / 12);
      break;
    case 'lowCalorie':
      s += Math.min(3, (460 - n.kcal) / 90 + 1);
      break;
    case 'lowCarb':
      s += Math.min(3, (42 - n.carbs) / 12 + 1);
      break;
    case 'lowFat':
      s += Math.min(3, (16 - n.fat) / 5 + 1);
      break;
    case 'highFiber':
      s += Math.min(3, n.fiber / 4);
      break;
    case 'balanced':
      if (r.healthy) s += 1.2;
      break;
    case 'vegetarian':
    case 'vegan':
    case 'glutenFree':
    case 'lactoseFree':
      s += 1;
      break;
    case 'custom':
      break;
  }
  // Близость к целевой калорийности приёма
  const target = slotTargetKcal(settings, slot);
  if (target) {
    const diff = Math.abs(n.kcal - target) / target;
    s += Math.max(0, 2.5 - diff * 3.5);
  }
  // Целевые БЖУ
  if (settings.macros.protein) {
    const share = settings.macros.protein * SLOT_KCAL_SHARE[slot];
    s += Math.min(2, (n.protein / Math.max(5, share)) * 1.2);
  }
  // Бюджет
  if (settings.budget) s += Math.max(0, 2 - r.pricePerServing / 130);
  // Стратегия варианта
  if (strategy === 'budget') s += Math.max(0, (150 - r.pricePerServing) / 35);
  if (strategy === 'fast') s += Math.max(0, (60 - r.timeMinutes) / 10);
  // Недавно использованные блюда
  if (usedRecently.has(r.id)) s -= 8;
  // Шум для разнообразия
  s += rng() * 2.5;
  return s;
}

/** Пул с постепенным ослаблением фильтров (исключения НЕ ослабляются никогда) */
function poolWithRelaxation(settings: WizardSettings, slot: MealSlot): { pool: IndexedRecipe[]; relaxed: boolean } {
  const base = {
    slot,
    excludedProducts: settings.excludedProducts,
    excludedCategories: settings.excludedCategories,
  };
  // 1. Полные фильтры
  let pool = candidatePool(settings, slot);
  if (pool.length > 0) return { pool, relaxed: false };
  // 2. Ослабляем время и сложность
  pool = RECIPES_ALL.filter((r) =>
    recipePassesFilters(r, {
      ...base,
      cuisines: settings.cuisines,
      maxTimeMinutes: settings.maxTimeMinutes ? Math.ceil(settings.maxTimeMinutes * 1.6) : 0,
      maxDifficulty: 3,
      dietMode: settings.dietMode,
    }),
  );
  if (pool.length > 0) return { pool, relaxed: true };
  // 3. Ослабляем питательные пороги (веганство/глютен/лактозу оставляем)
  const softDiet = ['highProtein', 'lowCalorie', 'lowCarb', 'lowFat', 'highFiber'].includes(settings.dietMode)
    ? 'balanced'
    : settings.dietMode;
  pool = RECIPES_ALL.filter((r) =>
    recipePassesFilters(r, {
      ...base,
      cuisines: settings.cuisines,
      maxTimeMinutes: 0,
      maxDifficulty: 3,
      dietMode: softDiet,
    }),
  );
  if (pool.length > 0) return { pool, relaxed: true };
  // 4. Ослабляем кухни
  pool = RECIPES_ALL.filter((r) =>
    recipePassesFilters(r, {
      ...base,
      cuisines: [],
      maxTimeMinutes: 0,
      maxDifficulty: 3,
      dietMode: softDiet,
    }),
  );
  return { pool, relaxed: true };
}

interface VariantSpec {
  strategy: Strategy;
  title: string;
  badge: string;
  subtitle: string;
}

const VARIANT_SPECS: VariantSpec[] = [
  {
    strategy: 'balanced',
    title: 'Вариант 1 · Сбалансированный',
    badge: '⚖️ Баланс',
    subtitle: 'Оптимальное сочетание вкуса, пользы и бюджета',
  },
  {
    strategy: 'budget',
    title: 'Вариант 2 · Экономный',
    badge: '💰 Экономия',
    subtitle: 'Самые выгодные блюда в рамках бюджета',
  },
  {
    strategy: 'fast',
    title: 'Вариант 3 · Быстрый',
    badge: '⚡ Быстро',
    subtitle: 'Минимум времени у плиты',
  },
];

function buildDays(settings: WizardSettings, startOffset = 1): PlanDay[] {
  return Array.from({ length: settings.days }, (_, i) => ({
    dayIndex: i,
    date: datePlusDays(i + startOffset),
    meals: [],
  }));
}

function generateVariant(
  settings: WizardSettings,
  strategy: Strategy,
  seed: string,
  excludeRecipeIds: string[],
  usedAcrossDays: Set<string>,
): PlanVariant {
  const days = buildDays(settings);
  const excluded = new Set(excludeRecipeIds);
  let usedRecently: string[] = [];

  for (const day of days) {
    const dayIds = new Set<string>();
    for (const slot of settings.mealSlots) {
      const { pool } = poolWithRelaxation(settings, slot);
      const recent = new Set(usedRecently);
      const candidates = pool.filter((r) => !excluded.has(r.id) && !dayIds.has(r.id));
      if (candidates.length === 0) continue;
      const rng = mulberry32(hashOf(`${seed}:${day.dayIndex}:${slot}`));
      const scored = shuffleSeeded(`${seed}:${day.dayIndex}:${slot}`, candidates)
        .map((r) => ({ r, s: scoreRecipe(r, settings, slot, strategy, recent, rng) }))
        .sort((a, b) => b.s - a.s);
      const chosen = scored[0].r;
      day.meals.push({ slot, recipeId: chosen.id });
      dayIds.add(chosen.id);
      usedAcrossDays.add(chosen.id);
      usedRecently.push(chosen.id);
    }
    if (usedRecently.length > settings.mealSlots.length * 2) {
      usedRecently = usedRecently.slice(-settings.mealSlots.length * 2);
    }
  }

  const spec = VARIANT_SPECS.find((v) => v.strategy === strategy)!;
  return {
    id: uid(),
    title: spec.title,
    badge: spec.badge,
    subtitle: spec.subtitle,
    strategy,
    source: 'demo',
    days,
    generatedAt: new Date().toISOString(),
  };
}

function hashOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Генерирует три варианта меню (сбалансированный, экономный, быстрый) */
export async function generateVariants(
  settings: WizardSettings,
  opts: GenerateOptions = {},
  onProgress?: ProgressFn,
): Promise<PlanVariant[]> {
  const seedBase = opts.seed ?? `${settings.days}-${settings.persons}-${Date.now()}`;
  const used = new Set<string>();
  const variants: PlanVariant[] = [];

  onProgress?.('Подбираем рецепты под ваши предпочтения…', 15);
  await wait(400);

  for (const spec of VARIANT_SPECS) {
    const v = generateVariant(settings, spec.strategy, `${seedBase}:${spec.strategy}`, opts.excludeRecipeIds ?? [], used);
    variants.push(v);
    onProgress?.(`Формируем «${spec.title.replace('Вариант 1 · ', '').replace('Вариант 2 · ', '').replace('Вариант 3 · ', '')}»…`, 40 + variants.length * 15);
    await wait(350);
  }

  onProgress?.('Рассчитываем КБЖУ и стоимость блюд…', 85);
  await wait(300);
  onProgress?.('Готово!', 100);
  return variants;
}

/** Замена одного блюда альтернативой */
export function replaceMeal(
  variant: PlanVariant,
  settings: WizardSettings,
  dayIndex: number,
  slot: MealSlot,
  excludeRecipeIds: string[],
): PlanMeal | null {
  const { pool, relaxed } = poolWithRelaxation(settings, slot);
  const excluded = new Set(excludeRecipeIds);
  const dayIds = new Set(variant.days[dayIndex]?.meals.map((m) => m.recipeId) ?? []);
  const candidates = pool.filter((r) => !excluded.has(r.id) && !dayIds.has(r.id));
  if (candidates.length === 0) return null;
  const rng = mulberry32(hashOf(`replace:${variant.id}:${dayIndex}:${slot}:${Date.now()}`));
  const scored = shuffleSeeded(`replace:${dayIndex}:${slot}`, candidates)
    .map((r) => ({ r, s: scoreRecipe(r, settings, slot, variant.strategy, new Set(), rng) }))
    .sort((a, b) => b.s - a.s);
  const chosen = scored[0].r;
  return { slot, recipeId: chosen.id };
}

/** Перегенерация всего дня */
export function regenerateDay(
  variant: PlanVariant,
  settings: WizardSettings,
  dayIndex: number,
): PlanDay | null {
  const day = variant.days[dayIndex];
  if (!day) return null;
  const dayIds = new Set<string>();
  const newDay: PlanDay = { ...day, meals: [] };
  const used = new Set(variant.days.flatMap((d) => d.meals.map((m) => m.recipeId)));
  for (const slot of settings.mealSlots) {
    const { pool } = poolWithRelaxation(settings, slot);
    const candidates = pool.filter((r) => !dayIds.has(r.id));
    if (candidates.length === 0) continue;
    const rng = mulberry32(hashOf(`reday:${variant.id}:${dayIndex}:${slot}:${Date.now()}`));
    const scored = shuffleSeeded(`reday:${dayIndex}:${slot}`, candidates)
      .map((r) => ({ r, s: scoreRecipe(r, settings, slot, variant.strategy, used, rng) }))
      .sort((a, b) => b.s - a.s);
    const chosen = scored[0].r;
    newDay.meals.push({ slot, recipeId: chosen.id });
    dayIds.add(chosen.id);
  }
  return newDay;
}

/** Проверяет рецепт на исключения пользователя (для UI) */
export function violationsFor(recipe: IndexedRecipe, settings: WizardSettings): string[] {
  return recipeViolations(recipe, settings.excludedProducts, settings.excludedCategories).map(
    (v) => (v.category ? `категория «${v.ingredient}» исключена` : `содержит: ${v.product}`),
  );
}

export { poolWithRelaxation };
