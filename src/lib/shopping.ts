// ============ Агрегация списка покупок из плана питания ============

import type { IngredientCategoryId, PlanVariant, Recipe, ShoppingItem, WizardSettings } from './types';
import { normalizeName, roundQuantity, uid } from './format';

/** Нормализованный ключ продукта для объединения строк */
export function shoppingKey(name: string, unit: string): string {
  return `${normalizeName(name)}|${unit}`;
}

export interface AggregatedIngredient {
  key: string;
  name: string;
  category: IngredientCategoryId;
  quantity: number;
  unit: string;
  recipeRefs: string[];
}

/**
 * Объединяет ингредиенты всех блюд плана в единый список:
 * одинаковые продукты (имя + единица) суммируются, а не дублируются.
 */
export function aggregateIngredients(
  variant: PlanVariant,
  settings: WizardSettings,
  recipesById: Map<string, Recipe>,
): AggregatedIngredient[] {
  const acc = new Map<string, AggregatedIngredient>();
  const persons = Math.max(1, settings.persons);

  for (const day of variant.days) {
    for (const meal of day.meals) {
      const recipe = recipesById.get(meal.recipeId);
      if (!recipe) continue;
      const factor = persons / Math.max(1, recipe.servings);
      for (const ing of recipe.ingredients) {
        let name = ing.name;
        if (meal.swap && normalizeName(ing.name) === normalizeName(meal.swap.original)) {
          name = meal.swap.replacement;
        }
        const key = shoppingKey(name, ing.unit);
        const existing = acc.get(key);
        const qty = roundQuantity(ing.quantity * factor);
        if (existing) {
          existing.quantity = roundQuantity(existing.quantity + qty);
          if (!existing.recipeRefs.includes(recipe.id)) existing.recipeRefs.push(recipe.id);
        } else {
          acc.set(key, {
            key,
            name,
            category: ing.category,
            quantity: qty,
            unit: ing.unit,
            recipeRefs: [recipe.id],
          });
        }
      }
    }
  }
  return [...acc.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

/** Собирает ShoppingItem[] из агрегированных ингредиентов */
export function buildShoppingItems(
  variant: PlanVariant,
  settings: WizardSettings,
  recipesById: Map<string, Recipe>,
): ShoppingItem[] {
  return aggregateIngredients(variant, settings, recipesById).map((a) => ({
    id: uid(),
    name: a.name,
    category: a.category,
    quantity: a.quantity,
    unit: a.unit,
    checked: false,
    haveAtHome: false,
    manual: false,
    recipeRefs: a.recipeRefs,
  }));
}

/** Оценка общей стоимости списка по демо-ценам (средний магазин) */
export function estimateShoppingTotal(
  items: ShoppingItem[],
  priceFn: (name: string, category: IngredientCategoryId, qty: number, unit: string) => number,
): number {
  return items.filter((i) => !i.haveAtHome).reduce((s, i) => s + priceFn(i.name, i.category, i.quantity, i.unit), 0);
}

export interface ShoppingStats {
  total: number;
  bought: number;
  atHome: number;
  remaining: number;
}

export function shoppingStats(items: ShoppingItem[]): ShoppingStats {
  const total = items.length;
  const bought = items.filter((i) => i.checked).length;
  const atHome = items.filter((i) => i.haveAtHome).length;
  return { total, bought, atHome, remaining: Math.max(0, total - bought) };
}
