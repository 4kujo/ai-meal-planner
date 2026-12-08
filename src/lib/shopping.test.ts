import { describe, expect, it } from 'vitest';
import { aggregateIngredients, buildShoppingItems, shoppingKey } from './shopping';
import type { PlanVariant, Recipe, WizardSettings } from './types';
import { DEFAULT_SETTINGS } from './types';

const chickenSalad: Recipe = {
  id: 't1',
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
  steps: ['шаг'],
};

const chickenPasta: Recipe = {
  id: 't2',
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
  steps: ['шаг'],
};

const variant: PlanVariant = {
  id: 'v1',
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
        { slot: 'lunch', recipeId: 't1' },
        { slot: 'dinner', recipeId: 't2' },
      ],
    },
    {
      dayIndex: 1,
      date: '2026-01-02',
      meals: [{ slot: 'lunch', recipeId: 't1' }],
    },
  ],
};

const recipesById = new Map<string, Recipe>([
  ['t1', chickenSalad],
  ['t2', chickenPasta],
]);

describe('aggregateIngredients', () => {
  it('суммирует одинаковые продукты из разных блюд и дней', () => {
    const settings: WizardSettings = { ...DEFAULT_SETTINGS, persons: 2 };
    const agg = aggregateIngredients(variant, settings, recipesById);
    const chicken = agg.find((a) => a.name === 'куриное филе');
    expect(chicken).toBeDefined();
    // t1 (дважды) × 300г × (2/2) + t2 × 400г × (2/4) = 600 + 200 = 800
    expect(chicken!.quantity).toBe(800);
    expect(chicken!.recipeRefs).toHaveLength(2);
  });

  it('учитывает число персон при масштабировании', () => {
    const settings: WizardSettings = { ...DEFAULT_SETTINGS, persons: 4 };
    const agg = aggregateIngredients(variant, settings, recipesById);
    const chicken = agg.find((a) => a.name === 'куриное филе');
    // t1 дважды × 300 × 2 = 1200; t2 × 400 × 1 = 400 → 1600
    expect(chicken!.quantity).toBe(1600);
  });

  it('применяет замену ингредиента из плана', () => {
    const v: PlanVariant = {
      ...variant,
      days: [
        {
          dayIndex: 0,
          date: '2026-01-01',
          meals: [{ slot: 'lunch', recipeId: 't1', swap: { original: 'куриное филе', replacement: 'тофу' } }],
        },
      ],
    };
    const agg = aggregateIngredients(v, { ...DEFAULT_SETTINGS, persons: 2 }, recipesById);
    expect(agg.some((a) => a.name === 'тофу')).toBe(true);
    expect(agg.some((a) => a.name === 'куриное филе')).toBe(false);
  });

  it('не дублирует позиции — один ключ на имя+единицу', () => {
    expect(shoppingKey(' Куриное филе ', 'г')).toBe(shoppingKey('куриное филе', 'г'));
    expect(shoppingKey('куриное филе', 'г')).not.toBe(shoppingKey('куриное филе', 'шт'));
  });
});

describe('buildShoppingItems', () => {
  it('создаёт элементы с корректными полями', () => {
    const items = buildShoppingItems(variant, { ...DEFAULT_SETTINGS, persons: 2 }, recipesById);
    expect(items.every((i) => !i.checked && !i.haveAtHome && !i.manual)).toBe(true);
    expect(items.every((i) => i.id.length > 0)).toBe(true);
  });
});
