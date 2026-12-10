import type { PlanMeal, PlanVariant, Recipe, WizardSettings } from './types';
import { getRecipe, RECIPES, recipePassesFilters } from './recipesData';
import { normalizeName } from './format';
import { findCatalogEntryExact } from './catalog';
import { estimateRecipeNutrition } from './nutrition';
import { estimateConsumedCost, estimateRecipeCost } from './prices';
import { aggregateIngredients } from './shopping';
const recipesById = new Map(RECIPES.map(r=>[r.id,r]));

export function planPurchaseCost(variant: PlanVariant, settings: WizardSettings) {
  return aggregateIngredients(variant,settings,recipesById).filter(i=>!i.optional).reduce((s,i)=>s+estimateRecipeCost([i]),0);
}

export function effectiveRecipe(recipe: Recipe, meal?: PlanMeal): Recipe {
  if (!meal?.swap) return recipe;
  return { ...recipe, ingredients: recipe.ingredients.map(i => normalizeName(i.name) !== normalizeName(meal.swap!.original) ? i : {
    ...i, name: meal.swap!.replacement, category: findCatalogEntryExact(meal.swap!.replacement, i.category)?.category ?? i.category,
  }) };
}

export function mealMetrics(meal: PlanMeal, persons: number) {
  const raw = getRecipe(meal.recipeId);
  if (!raw) return null;
  const recipe = effectiveRecipe(raw, meal);
  const servings = meal.servings ?? persons;
  const ingredients = recipe.ingredients.map(i => ({ ...i, quantity: i.quantity * servings / recipe.servings }));
  const perServing = estimateRecipeNutrition(recipe).perServing;
  return { recipe, servings, perServing, consumedCost: estimateConsumedCost(ingredients), purchaseCost: estimateRecipeCost(ingredients) };
}

export function planMetrics(variant: PlanVariant, settings: WizardSettings) {
  const purchaseCost = planPurchaseCost(variant,settings);
  const days = variant.days.map(day => {
    const nutrition = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
    let consumedCost = 0;
    for (const meal of day.meals) {
      const m = mealMetrics(meal, settings.persons);
      if (!m) continue;
      for (const key of Object.keys(nutrition) as (keyof typeof nutrition)[]) nutrition[key] += m.perServing[key] * m.servings / Math.max(1, settings.persons);
      consumedCost += m.consumedCost;
    }
    return { dayIndex: day.dayIndex, nutrition, consumedCost };
  });
  return { days, purchaseCost, consumedCost: days.reduce((s, d) => s + d.consumedCost, 0) };
}

export function constraintWarnings(variant: PlanVariant, settings: WizardSettings): string[] {
  const metrics = planMetrics(variant, settings);
  const warnings: string[] = [];
  for(const day of variant.days) for(const meal of day.meals) {
    const recipe=getRecipe(meal.recipeId);
    if(recipe && settings.maxTimeMinutes && recipe.timeMinutes>settings.maxTimeMinutes) warnings.push(`День ${day.dayIndex+1}: «${recipe.title}» готовится ${recipe.timeMinutes} мин. при ограничении ${settings.maxTimeMinutes} мин.`);
    if(recipe && recipe.difficulty>settings.maxDifficulty) warnings.push(`День ${day.dayIndex+1}: сложность «${recipe.title}» выше выбранной.`);
    if(recipe && !recipePassesFilters(recipe,{dietMode:settings.dietMode})) warnings.push(`День ${day.dayIndex+1}: «${recipe.title}» не соответствует выбранному режиму питания — не хватило подходящих рецептов.`);
  }
  if (settings.budget && metrics.purchaseCost > settings.budget) warnings.push(`Оценка покупки упаковок превышает бюджет на ${Math.ceil(metrics.purchaseCost - settings.budget)} ₽. Реальная сумма уточняется после выбора товаров Магнита.`);
  const targets = { kcal: settings.dailyKcal, ...settings.macros };
  const labels = { kcal: 'калории', protein: 'белки', fat: 'жиры', carbs: 'углеводы' };
  for (const day of metrics.days) {
    if (variant.days.find(d => d.dayIndex === day.dayIndex)!.meals.length !== settings.mealSlots.length) warnings.push(`День ${day.dayIndex + 1}: не удалось подобрать все приёмы пищи с вашими ограничениями.`);
    for (const key of ['kcal', 'protein', 'fat', 'carbs'] as const) {
      const target = targets[key];
      if (target !== null && target !== undefined && Math.abs(day.nutrition[key] - target) > Math.max(key === 'kcal' ? 50 : 2, target * 0.1)) warnings.push(`День ${day.dayIndex + 1}: ${labels[key]} ${Math.round(day.nutrition[key])} при цели ${target} — отклонение больше 10%.`);
    }
  }
  return [...new Set(warnings)];
}
