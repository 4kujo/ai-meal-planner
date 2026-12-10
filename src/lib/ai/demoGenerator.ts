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
import { constraintWarnings, planPurchaseCost } from '../planMetrics';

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
  // Monetary magnitude matters, rather than only whether a budget was entered.
  if (settings.budget) {
    const allowance = settings.budget / Math.max(1, settings.days * settings.persons * settings.mealSlots.length);
    s -= Math.max(0, r.pricePerServing / Math.max(1, allowance) - 1) * 4;
  }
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
    subtitle: 'Снижаем расходы и проверяем бюджет по упаковкам',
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

type DayChoice = { meals: PlanMeal[]; ids: Set<string>; totals: { kcal: number; protein: number; fat: number; carbs: number }; cost: number; preference: number; score: number };
const indexedRecipes = new Map(RECIPES_ALL.map(recipe=>[recipe.id,recipe]));

function dayNutritionPenalty(meals: PlanMeal[], settings: WizardSettings) {
  const targets={kcal:settings.dailyKcal,...settings.macros};
  let penalty=0;
  for(const key of ['kcal','protein','fat','carbs'] as const){
    const target=targets[key];
    if(target===null || target===undefined)continue;
    const actual=meals.reduce((sum,meal)=>sum+(indexedRecipes.get(meal.recipeId)?.nutrition[key]??0)*(meal.servings??settings.persons)/settings.persons,0);
    penalty+=30*Math.pow((actual-target)/Math.max(key==='kcal'?100:5,target),2);
  }
  return penalty;
}

/** Beam search evaluates the combined day's nutrition, including fats and carbs. */
function buildOptimizedDay(settings: WizardSettings, strategy: Strategy, seed: string, recent: Set<string>, excluded: Set<string>, locked: PlanMeal[] = []): PlanMeal[] {
  const targets = { kcal: settings.dailyKcal, ...settings.macros };
  const shareTotal = settings.mealSlots.reduce((sum, slot) => sum + SLOT_KCAL_SHARE[slot], 0);
  let processedShare = 0;
  let beam: DayChoice[] = [{ meals: [], ids: new Set(), totals: { kcal: 0, protein: 0, fat: 0, carbs: 0 }, cost: 0, preference: 0, score: 0 }];
  for (const slot of settings.mealSlots) {
    processedShare += SLOT_KCAL_SHARE[slot] / Math.max(0.1, shareTotal);
    const pinned = locked.find(m => m.slot === slot && m.locked);
    const { pool } = poolWithRelaxation(settings, slot);
    if (!pool.length && !pinned) continue;
    const rng = mulberry32(hashOf(seed + slot));
    const ranked = pool.filter(r => !excluded.has(r.id)).map(r => ({ r, score: scoreRecipe(r, settings, slot, strategy, recent, rng) })).sort((a,b) => b.score-a.score);
    // Keep cheaper choices and nutrient extremes available to the day search.
    const shortlist = [...new Map([...ranked.slice(0, 20), ...ranked.sort((a,b)=>a.r.pricePerServing-b.r.pricePerServing).slice(0, 6)].map(x => [x.r.id, x])).values()];
    const expansions: DayChoice[] = [];
    for (const state of beam) {
      const candidates = pinned ? [{ r: RECIPES_ALL.find(r => r.id === pinned.recipeId)!, score: 0 }].filter(x=>x.r) : shortlist;
      for (const { r, score } of candidates) {
        if (state.ids.has(r.id) && !pinned) continue;
        const factors = pinned ? [(pinned.servings ?? settings.persons) / settings.persons] : Object.values(targets).some(t=>t!==null && t!==undefined) ? [0.75,1,1.25,1.5,2] : [1];
        for (const factor of factors) {
          const totals = { ...state.totals };
          for (const key of ['kcal','protein','fat','carbs'] as const) totals[key] += r.nutrition[key]*factor;
          const preference = state.preference + score;
          const cost = state.cost + r.pricePerServing * settings.persons * factor;
          let objective = -preference*0.035;
          for (const key of ['kcal','protein','fat','carbs'] as const) {
            const target = targets[key];
            if (target !== null && target !== undefined) objective += Math.pow((totals[key] - target*processedShare)/Math.max(key==='kcal'?100:5,target), 2)*30;
          }
          if (settings.budget) objective += Math.pow(Math.max(0,cost/(settings.budget/settings.days)-processedShare),2)*30;
          const meal: PlanMeal = pinned ?? { slot, recipeId: r.id, ...(factor!==1?{servings:settings.persons*factor}:{}) };
          expansions.push({ meals: [...state.meals, meal], ids: new Set([...state.ids,r.id]), totals, cost, preference, score: objective });
        }
      }
    }
    if (expansions.length) beam = expansions.sort((a,b)=>a.score-b.score).slice(0,80);
  }
  return beam[0]?.meals ?? [];
}

async function generateVariant(
  settings: WizardSettings,
  strategy: Strategy,
  seed: string,
  excludeRecipeIds: string[],
  usedAcrossDays: Set<string>,
): Promise<PlanVariant> {
  const days = buildDays(settings);
  const excluded = new Set(excludeRecipeIds);
  let usedRecently: string[] = [];

  for (const day of days) {
    await wait(0);
    day.meals = buildOptimizedDay(settings, strategy, seed + day.dayIndex, new Set(usedRecently), excluded);
    usedRecently = [...usedRecently, ...day.meals.map(m => m.recipeId)].slice(-settings.mealSlots.length*2);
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
  await wait(20);

  for (const spec of VARIANT_SPECS) {
    const v = await generateVariant(settings, spec.strategy, `${seedBase}:${spec.strategy}`, opts.excludeRecipeIds ?? [], used);
    // Improve actual aggregate pack cost, instead of summing per-recipe packs.
    if (settings.budget) {
      let total = planPurchaseCost(v, settings);
      const budgetPenalty=(cost:number)=>Math.pow(Math.max(0,cost/settings.budget!-1),2)*(spec.strategy==='budget'?45:30);
      for (let pass=0; pass<10 && total>settings.budget; pass++) {
        let best: { day: number; meal: number; candidate: PlanMeal; cost: number; improvement:number } | null = null;
        for (let d=0; d<v.days.length; d++) for (let m=0; m<v.days[d].meals.length; m++) {
          const original=v.days[d].meals[m];
          if(original.locked) continue;
          const previousNutrition=dayNutritionPenalty(v.days[d].meals,settings);
          const candidates=poolWithRelaxation(settings, original.slot).pool.filter(r=>!v.days[d].meals.some(x=>x.recipeId===r.id)).sort((a,b)=>a.pricePerServing-b.pricePerServing).slice(0,5);
          for(const r of candidates) {
            const candidate={ ...original, recipeId:r.id, swap:undefined };
            v.days[d].meals[m]=candidate;
            const cost=planPurchaseCost(v,settings);
            const improvement=budgetPenalty(total)-budgetPenalty(cost)+(previousNutrition-dayNutritionPenalty(v.days[d].meals,settings))/settings.days;
            if(cost<total && improvement>0 && (!best || improvement>best.improvement)) best={day:d,meal:m,candidate,cost,improvement};
          }
          v.days[d].meals[m]=original;
          if(m===v.days[d].meals.length-1) await wait(0);
        }
        if(!best) break;
        v.days[best.day].meals[best.meal]=best.candidate; total=best.cost;
      }
    }
    v.warnings = constraintWarnings(v, settings);
    variants.push(v);
    onProgress?.(`Формируем «${spec.title.replace('Вариант 1 · ', '').replace('Вариант 2 · ', '').replace('Вариант 3 · ', '')}»…`, 40 + variants.length * 15);
    await wait(20);
  }

  onProgress?.('Рассчитываем КБЖУ и стоимость блюд…', 85);
  await wait(20);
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
  const used = new Set(variant.days.flatMap(d => d.meals.map(m => m.recipeId)));
  const newDay: PlanDay = { ...day, meals: buildOptimizedDay(settings,variant.strategy,'reday:'+variant.id+':'+Date.now(),used,new Set(),day.meals.filter(m=>m.locked)) };
  return newDay;
}

/** Проверяет рецепт на исключения пользователя (для UI) */
export function violationsFor(recipe: IndexedRecipe, settings: WizardSettings): string[] {
  return recipeViolations(recipe, settings.excludedProducts, settings.excludedCategories).map(
    (v) => (v.category ? `категория «${v.ingredient}» исключена` : `содержит: ${v.product}`),
  );
}

export { poolWithRelaxation };
