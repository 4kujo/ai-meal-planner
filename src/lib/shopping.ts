// ============ Агрегация списка покупок из плана питания ============

import type { IngredientCategoryId, PlanVariant, Recipe, ShoppingItem, WizardSettings } from './types';
import { normalizeName, uid } from './format';
import { unitToGrams } from './nutrition';
import { estimateItemTotal } from './prices';
import { findCatalogEntry, findCatalogEntryExact, toBaseMeasure } from './catalog';
import { classifyOptional } from './classifyOptional';

/** Каноническое название продукта: «куриная грудка» → «куриное филе» и т. п. */
export function canonicalProductName(name: string, category: IngredientCategoryId): string {
  const exact = findCatalogEntryExact(name, category);
  if (exact) return normalizeName(exact.name);
  return normalizeName(name);
}

type UnitKind = 'г' | 'мл' | 'шт';

/** К какому виду единиц привести продукт (кг→г, л→мл, ложки — по типу упаковки) */
function unitKindFor(unit: string, entryName: string, category: IngredientCategoryId): UnitKind {
  const entry = findCatalogEntryExact(entryName, category);
  if (entry?.packUnit === 'шт') return 'шт';
  if (unit === 'шт') return 'г';
  if (unit === 'мл' || unit === 'л') return 'мл';
  if (unit === 'кг' || unit === 'г') return 'г';
  if (unit === 'ст. л.' || unit === 'ч. л.') {
    const entry = findCatalogEntry(entryName, category);
    if (entry.packUnit === 'мл') return 'мл';
    return 'г';
  }
  return 'г'; // зубчик, пучок, щепотка, по вкусу и пр.
}

/** Количество, приведённое к целевому виду единиц */
function quantityInKind(
  quantity: number,
  unit: string,
  category: IngredientCategoryId,
  name: string,
  kind: UnitKind,
): number {
  switch (unit) {
    case 'шт':
      return kind === 'шт' ? quantity : unitToGrams(quantity, unit, category, name);
    case 'кг':
      return kind === 'г' ? quantity * 1000 : quantity;
    case 'л':
      return kind === 'мл' ? quantity * 1000 : quantity;
    case 'ст. л.':
      return quantity * 15; // 15 г или 15 мл
    case 'ч. л.':
      return quantity * 5; // 5 г или 5 мл
    default: {
      const base = toBaseMeasure(quantity, unit, category, name);
      return base.value;
    }
  }
}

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
  optional: boolean;
  optionalReason: string;
  optionalAnalog?: string;
}

/**
 * Объединяет ингредиенты всех блюд плана в единый список:
 *  - одинаковые продукты с разным написанием («куриная грудка» + «куриное филе»)
 *    становятся одной позицией с каноническим названием;
 *  - количества суммируются, единицы приводятся к общему виду (кг → г, л → мл);
 *  - похожие, но разные товары (сливочное/растительное масло, сахар/пудра)
 *    остаются отдельными позициями;
 *  - каждый объединённый товар классифицируется: основной или опциональный.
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
      const factor = (meal.servings ?? persons) / Math.max(1, recipe.servings);
      for (const ing of recipe.ingredients) {
        let name = ing.name;
        if (meal.swap && normalizeName(ing.name) === normalizeName(meal.swap.original)) {
          name = meal.swap.replacement;
        }
        const category = findCatalogEntryExact(name, ing.category)?.category ?? ing.category;
        const canonical = canonicalProductName(name, category);
        const kind = unitKindFor(ing.unit, canonical, category);
        let qty = quantityInKind(ing.quantity * factor, ing.unit, category, canonical, kind);
        if (kind === 'шт' && ing.unit !== 'шт') qty = unitToGrams(ing.quantity * factor, ing.unit, category, name) / unitToGrams(1, 'шт', category, name);
        const unit = kind === 'г' ? 'г' : kind === 'мл' ? 'мл' : 'шт';
        const key = `${canonical}|${unit}`;
        const cls = classifyOptional(name, category, { recipe, ingredient: { ...ing, name, category } });

        const existing = acc.get(key);
        if (existing) {
          existing.quantity += qty;
          if (!existing.recipeRefs.includes(recipe.id)) existing.recipeRefs.push(recipe.id);
          // Позиция опциональна, только если ВСЕ вхождения опциональны
          if (!cls.optional) {
            existing.optional = false;
            existing.optionalReason = '';
            existing.optionalAnalog = undefined;
          } else if (existing.optional && !existing.optionalReason.includes(cls.reason)) {
            existing.optionalReason = cls.reason;
          }
          if (cls.optional && !existing.optionalAnalog && cls.analog) {
            existing.optionalAnalog = cls.analog;
          }
        } else {
          acc.set(key, {
            key,
            name: canonical,
            category,
            quantity: qty,
            unit,
            recipeRefs: [recipe.id],
            optional: cls.optional,
            optionalReason: cls.optional ? cls.reason : '',
            optionalAnalog: cls.analog,
          });
        }
      }
    }
  }
  return [...acc.values()].map(i => ({ ...i, quantity: Math.round(i.quantity * 1000) / 1000 })).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

/** Собирает ShoppingItem[] из агрегированных ингредиентов */
export function buildShoppingItems(
  variant: PlanVariant,
  settings: WizardSettings,
  recipesById: Map<string, Recipe>,
): ShoppingItem[] {
  return aggregateIngredients(variant, settings, recipesById).map((a) => ({
    id: uid(),
    sourceKey: a.key,
    generatedQuantity: a.quantity,
    name: a.name,
    category: a.category,
    quantity: a.quantity,
    unit: a.unit,
    checked: false,
    haveAtHome: false,
    manual: false,
    recipeRefs: a.recipeRefs,
    optional: a.optional,
    optionalReason: a.optionalReason,
    optionalAnalog: a.optionalAnalog,
  }));
}

/** Оценка общей стоимости списка по демо-каталогу (упаковки с округлением вверх) */
export function estimateShoppingTotal(items: ShoppingItem[]): number {
  return items
    .filter((i) => !i.haveAtHome)
    .reduce((s, i) => s + estimateItemTotal(i.name, i.category, i.quantity, i.unit).cost, 0);
}

export interface ShoppingStats {
  total: number;
  bought: number;
  atHome: number;
  remaining: number;
  optionalCount: number;
  mainCount: number;
}

export function shoppingStats(items: ShoppingItem[]): ShoppingStats {
  const main = items.filter((i) => !i.optional);
  const total = items.length;
  const bought = main.filter((i) => i.checked).length;
  const atHome = items.filter((i) => i.haveAtHome).length;
  return {
    total,
    bought,
    atHome,
    remaining: main.filter(i=>!i.checked&&!i.haveAtHome).length,
    optionalCount: total - main.length,
    mainCount: main.length,
  };
}
