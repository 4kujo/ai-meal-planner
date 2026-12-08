// ============ Сквозной сценарий пользователя (интеграционный тест) ============
// меню → объединение ингредиентов → упаковки → сравнение корзин → «есть дома».

import { describe, expect, it } from 'vitest';
import { buildShoppingItems } from './shopping';
import { compareShoppingList, estimateItemTotal } from './prices';
import { generateVariants } from './ai/demoGenerator';
import { recipeViolations } from './exclusions';
import { RECIPES } from './recipesData';
import type { PlanVariant, Recipe, ShoppingItem, WizardSettings } from './types';
import { DEFAULT_SETTINGS } from './types';

const chickenSalad: Recipe = {
  id: 'sc1',
  title: 'Салат с курицей',
  cuisines: ['russian'],
  description: '',
  image: '',
  timeMinutes: 20,
  difficulty: 1,
  servings: 2,
  mealSlots: ['lunch'],
  tags: [],
  dietFlags: { highProtein: false, lowCalorie: false, lowCarb: false, lowFat: false, highFiber: false, vegetarian: false, vegan: false, glutenFree: true, lactoseFree: true },
  ingredients: [
    { name: 'куриное филе', quantity: 300, unit: 'г', category: 'poultry' },
    { name: 'помидоры', quantity: 200, unit: 'г', category: 'vegetables' },
  ],
  steps: ['шаг 1'],
};

const chickenPasta: Recipe = {
  id: 'sc2',
  title: 'Паста с курицей',
  cuisines: ['italian'],
  description: '',
  image: '',
  timeMinutes: 30,
  difficulty: 2,
  servings: 4,
  mealSlots: ['dinner'],
  tags: [],
  dietFlags: { highProtein: false, lowCalorie: false, lowCarb: false, lowFat: false, highFiber: false, vegetarian: false, vegan: false, glutenFree: false, lactoseFree: false },
  ingredients: [
    { name: 'куриное филе', quantity: 400, unit: 'г', category: 'poultry' },
    { name: 'спагетти', quantity: 320, unit: 'г', category: 'grains' },
  ],
  steps: ['шаг 1'],
};

const variant: PlanVariant = {
  id: 'sv1',
  title: 't',
  subtitle: '',
  badge: '',
  strategy: 'balanced',
  source: 'demo',
  generatedAt: '',
  days: [
    {
      dayIndex: 0,
      date: '2026-01-01',
      meals: [
        { slot: 'lunch', recipeId: 'sc1' },
        { slot: 'dinner', recipeId: 'sc2' },
      ],
    },
    {
      dayIndex: 1,
      date: '2026-01-02',
      meals: [{ slot: 'lunch', recipeId: 'sc1' }],
    },
  ],
};

const recipesById = new Map<string, Recipe>([
  ['sc1', chickenSalad],
  ['sc2', chickenPasta],
]);

describe('сценарий: меню → покупки → сравнение', () => {
  it('1. ингредиенты из разных рецептов объединяются в одну позицию', () => {
    const settings: WizardSettings = { ...DEFAULT_SETTINGS, persons: 2 };
    const items = buildShoppingItems(variant, settings, recipesById);
    const chicken = items.filter((i) => i.name === 'куриное филе');
    expect(chicken).toHaveLength(1); // одна позиция, а не три
    expect(chicken[0].quantity).toBe(800); // 300×2 + 400
  });

  it('2. расчёт упаковок: 800 г куриного филе = 2 упаковки по 700 г', () => {
    const est = estimateItemTotal('куриное филе', 'poultry', 800, 'г');
    expect(est.kind).toBe('pack');
    expect(est.packSize).toBe(700);
    expect(est.packsNeeded).toBe(2);
    expect(est.cost).toBe((est.packsNeeded ?? 0) * (est.pricePerPack ?? 0));
  });

  it('3. весовой товар: стоимость = вес × цена/кг', () => {
    const est = estimateItemTotal('картофель', 'vegetables', 1500, 'г');
    expect(est.kind).toBe('weight');
    expect(est.cost).toBeCloseTo(1.5 * (est.pricePerKg ?? 0), 1);
  });

  it('4. товар «уже есть дома» не попадает в сравнение цен', async () => {
    const items: ShoppingItem[] = [
      { id: 'a', name: 'куриное филе', category: 'poultry', quantity: 800, unit: 'г', checked: false, haveAtHome: true, manual: false, recipeRefs: [] },
      { id: 'b', name: 'картофель', category: 'vegetables', quantity: 1500, unit: 'г', checked: false, haveAtHome: false, manual: false, recipeRefs: [] },
    ];
    const res = await compareShoppingList(items, 'single', { extraCostPerStore: 0, maxStores: 1 });
    const offerNames = res.baskets[0].offers.map((o) => o.productName);
    expect(offerNames).not.toContain('куриное филе');
    expect(offerNames).toContain('картофель');
  });

  it('5. сравнение одной корзины: у лидера все товары в наличии', async () => {
    const items = buildShoppingItems(variant, { ...DEFAULT_SETTINGS, persons: 2 }, recipesById);
    const res = await compareShoppingList(items, 'single', { extraCostPerStore: 0, maxStores: 1 });
    expect(res.baskets).toHaveLength(4);
    expect(res.leaderStoreId).not.toBeNull();
    const leader = res.baskets.find((b) => b.storeId === res.leaderStoreId)!;
    expect(leader.allInStock).toBe(true);
    // в лидере курица считается целыми упаковками
    const chickenOffer = leader.offers.find((o) => o.productName === 'куриное филе')!;
    expect(chickenOffer.packsNeeded).toBe(2);
  });

  it('6. режим «максимальная экономия»: распределение и число магазинов', async () => {
    const items = buildShoppingItems(variant, { ...DEFAULT_SETTINGS, persons: 2 }, recipesById);
    const res = await compareShoppingList(items, 'split', { extraCostPerStore: 199, maxStores: 4 });
    expect(res.mode).toBe('split');
    expect(res.allocation).toHaveLength(items.length);
    expect(res.storesUsed).toBeGreaterThanOrEqual(1);
    expect(res.storesUsed).toBeLessThanOrEqual(4);
    expect(res.savingsVsSingleBest).not.toBeNull();
  });

  it('7. генератор реального плана не нарушает исключения и даёт полный план', async () => {
    const settings: WizardSettings = {
      ...DEFAULT_SETTINGS,
      days: 5,
      persons: 2,
      excludedProducts: ['курица', 'грибы'],
      mealSlots: ['breakfast', 'lunch', 'dinner'],
      mealsPerDay: 3,
    };
    const variants = await generateVariants(settings, { seed: 'scenario-1' });
    expect(variants).toHaveLength(3);
    for (const v of variants) {
      for (const d of v.days) {
        expect(d.meals.length).toBe(3);
        for (const m of d.meals) {
          const recipe = RECIPES.find((r) => r.id === m.recipeId)!;
          expect(recipeViolations(recipe, settings.excludedProducts, settings.excludedCategories)).toHaveLength(0);
        }
      }
    }
  });

  it('8. опциональные товары не участвуют в сравнении цен, пока не перенесены', async () => {
    const items: ShoppingItem[] = [
      { id: 'a', name: 'куриное филе', category: 'poultry', quantity: 800, unit: 'г', checked: false, haveAtHome: false, manual: false, recipeRefs: [], optional: false },
      { id: 'b', name: 'мирин', category: 'sauces', quantity: 30, unit: 'мл', checked: false, haveAtHome: false, manual: false, recipeRefs: [], optional: true },
    ];
    // По умолчанию: опциональный «мирин» не попадает в корзины
    const res = await compareShoppingList(items, 'single', { extraCostPerStore: 0, maxStores: 1 });
    const names = res.baskets[0].offers.map((o) => o.productName);
    expect(names).not.toContain('мирин');
    expect(names).toContain('куриное филе');

    // Переносим в основную корзину — начинает учитываться
    const moved = items.map((i) => (i.id === 'b' ? { ...i, optional: false } : i));
    const res2 = await compareShoppingList(moved, 'single', { extraCostPerStore: 0, maxStores: 1 });
    expect(res2.baskets[0].offers.map((o) => o.productName)).toContain('мирин');
  });
});
