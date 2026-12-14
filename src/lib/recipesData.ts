// ============ Загрузка и индексация базы рецептов ============
// Демо-база: TheMealDB (CC BY 3.0, см. attribution в футере) + курируемые
// рецепты русской/грузинской/среднеазиатской кухонь.

import type { CuisineId, MealSlot, Nutrition, Recipe, WizardSettings } from './types';
import { CUISINES } from './types';
import { computeDerivedDietFlags, estimateRecipeNutrition, isHealthyMeal } from './nutrition';
import { estimateConsumedCost } from './prices';
import { recipeViolations } from './exclusions';
import { normalizeName } from './format';

import intl1Raw from '../data/intl-1.json';
import intl2Raw from '../data/intl-2.json';
import intl3Raw from '../data/intl-3.json';
import intl4Raw from '../data/intl-4.json';
import intl5Raw from '../data/intl-5.json';
import intl6Raw from '../data/intl-6.json';
import cis1Raw from '../data/cis-1.json';
import cis2Raw from '../data/cis-2.json';

export interface IndexedRecipe extends Recipe {
  nutrition: Nutrition;
  nutritionApproximate: boolean;
  pricePerServing: number;
  healthy: boolean;
}

const RAW: Recipe[] = [...intl1Raw, ...intl2Raw, ...intl3Raw, ...intl4Raw, ...intl5Raw, ...cis1Raw, ...cis2Raw, ...intl6Raw] as unknown as Recipe[];
export const NEW_RECIPE_IDS = new Set(intl6Raw.map(recipe=>recipe.id));

function normalizeRecipe(r: Recipe): IndexedRecipe {
  const nutrition = estimateRecipeNutrition(r);
  const dietFlags = computeDerivedDietFlags(r, nutrition.perServing);
  const cost = estimateConsumedCost(r.ingredients);
  const recipe: IndexedRecipe = {
    ...r,
    servings: Math.max(1, Math.round(r.servings || 2)),
    difficulty: (Math.min(3, Math.max(1, r.difficulty || 2)) as 1 | 2 | 3),
    timeMinutes: Math.max(5, Math.round(r.timeMinutes || 30)),
    mealSlots: r.mealSlots?.length ? r.mealSlots : ['lunch', 'dinner'],
    tags: r.tags ?? [],
    dietFlags,
    ingredients: r.ingredients.map((i) => ({ ...i, quantity: Math.max(0.1, i.quantity || 1), unit: i.unit || 'г' })),
    steps: r.steps?.filter((s) => String(s).trim().length > 0) ?? [],
    nutrition: nutrition.perServing,
    nutritionApproximate: nutrition.approximate,
    pricePerServing: Math.round(cost / Math.max(1, r.servings || 2)),
    healthy: isHealthyMeal(nutrition.perServing),
  };
  return recipe;
}

export const RECIPES: IndexedRecipe[] = RAW.map(normalizeRecipe);

const byId = new Map<string, IndexedRecipe>(RECIPES.map((r) => [r.id, r]));

export function getRecipe(id: string): IndexedRecipe | undefined {
  return byId.get(id);
}

export function getRecipes(): IndexedRecipe[] {
  return RECIPES;
}

export function cuisineLabel(id: CuisineId): string {
  return CUISINES.find((c) => c.id === id)?.label ?? id;
}

/** Эмодзи кухни блюда (для резервных изображений) */
export function cuisineEmoji(r: Pick<Recipe, 'cuisines'>): string {
  return CUISINES.find((c) => c.id === r.cuisines[0])?.emoji ?? '🍽️';
}

export interface FilterOptions {
  cuisines?: CuisineId[];
  customTheme?: string;
  slot?: MealSlot;
  maxTimeMinutes?: number;
  maxDifficulty?: number;
  dietMode?: WizardSettings['dietMode'];
  excludedProducts?: string[];
  excludedCategories?: WizardSettings['excludedCategories'];
}

/** Базовая проверка рецепта на соответствие настройкам (без учёта калорий) */
export function recipePassesFilters(r: IndexedRecipe, o: FilterOptions): boolean {
  // Слот приёма пищи
  if (o.slot && !r.mealSlots.includes(o.slot)) return false;
  // Время и сложность
  if (o.maxTimeMinutes && o.maxTimeMinutes > 0 && r.timeMinutes > o.maxTimeMinutes) return false;
  if (o.maxDifficulty && r.difficulty > o.maxDifficulty) return false;
  // Кухни: если не выбрано ничего — любая
  if (o.cuisines && o.cuisines.length > 0) {
    const hasAny = o.cuisines.some((c) => r.cuisines.includes(c));
    const wantsVeg = o.cuisines.includes('vegetarian') && r.dietFlags.vegetarian;
    const wantsPp = o.cuisines.includes('pp') && r.healthy;
    if (!hasAny && !wantsVeg && !wantsPp) return false;
  }
  // Исключения продуктов и категорий — жёсткое ограничение
  if (o.excludedProducts || o.excludedCategories) {
    const violations = recipeViolations(r, o.excludedProducts ?? [], o.excludedCategories ?? []);
    if (violations.length > 0) return false;
  }
  // Режим питания
  if (o.dietMode) {
    const n = r.nutrition;
    switch (o.dietMode) {
      case 'vegetarian':
        if (!r.dietFlags.vegetarian) return false;
        break;
      case 'vegan':
        if (!r.dietFlags.vegan) return false;
        break;
      case 'glutenFree':
        if (!r.dietFlags.glutenFree) return false;
        break;
      case 'lactoseFree':
        if (!r.dietFlags.lactoseFree) return false;
        break;
      case 'highProtein':
        if (n.protein < 22) return false;
        break;
      case 'lowCalorie':
        if (n.kcal > 450) return false;
        break;
      case 'lowCarb':
        if (n.carbs > 40) return false;
        break;
      case 'lowFat':
        if (n.fat > 15) return false;
        break;
      case 'highFiber':
        if (n.fiber < 6) return false;
        break;
      case 'balanced':
      case 'custom':
        break;
    }
  }
  return true;
}

/** Пул кандидатов для слота с учётом настроек */
export function candidatePool(settings: WizardSettings, slot: MealSlot): IndexedRecipe[] {
  return RECIPES.filter((r) =>
    recipePassesFilters(r, {
      slot,
      cuisines: settings.cuisines,
      maxTimeMinutes: settings.maxTimeMinutes,
      maxDifficulty: settings.maxDifficulty,
      dietMode: settings.dietMode,
      excludedProducts: settings.excludedProducts,
      excludedCategories: settings.excludedCategories,
    }),
  );
}

/** Поиск рецепта по кастомной тематике (название/теги/описание/кухня) */
export function matchesCustomTheme(r: IndexedRecipe, theme: string): boolean {
  const t = normalizeName(theme);
  if (!t) return false;
  const haystack = normalizeName(
    [r.title, r.description, ...r.tags, ...r.cuisines.map(cuisineLabel)].join(' '),
  );
  const words = t.split(' ').filter((w) => w.length >= 3);
  return words.some((w) => haystack.includes(w));
}

/** Доля слота в дневной калорийности */
export const SLOT_KCAL_SHARE: Record<MealSlot, number> = {
  breakfast: 0.25,
  lunch: 0.35,
  dinner: 0.3,
  snack: 0.1,
};
