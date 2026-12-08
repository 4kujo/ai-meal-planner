import { describe, expect, it } from 'vitest';
import { estimateRecipeNutrition, findFood, unitToGrams, computeDerivedDietFlags } from './nutrition';
import type { Recipe } from './types';

describe('findFood', () => {
  it('находит канонические названия', () => {
    expect(findFood('куриное филе')?.entry.kcal).toBeCloseTo(113, 0);
    expect(findFood('оливковое масло')?.entry.fat).toBeCloseTo(100, 0);
  });
  it('находит по алиасам', () => {
    expect(findFood('куриная грудка')?.key).toBe('куриное филе');
    expect(findFood('сёмга')?.key).toBe('лосось');
  });
  it('возвращает null для неизвестного', () => {
    expect(findFood('зкхзкхзкх')).toBeNull();
  });
});

describe('unitToGrams', () => {
  it('конвертирует единицы', () => {
    expect(unitToGrams(2, 'ст. л.', 'oils', 'оливковое масло')).toBe(30);
    expect(unitToGrams(3, 'зубчик', 'vegetables', 'чеснок')).toBe(15);
    expect(unitToGrams(2, 'шт', 'eggs', 'яйца')).toBe(100);
    expect(unitToGrams(1, 'кг', 'meat', 'говядина')).toBe(1000);
  });
});

describe('estimateRecipeNutrition', () => {
  const recipe: Recipe = {
    id: 'n1',
    title: 'тест',
    cuisines: ['russian'],
    description: '',
    image: '',
    timeMinutes: 10,
    difficulty: 1,
    servings: 2,
    mealSlots: ['lunch'],
    tags: [],
    dietFlags: { highProtein: false, lowCalorie: false, lowCarb: false, lowFat: false, highFiber: false, vegetarian: true, vegan: false, glutenFree: true, lactoseFree: true },
    ingredients: [
      { name: 'куриное филе', quantity: 200, unit: 'г', category: 'poultry' },
      { name: 'оливковое масло', quantity: 10, unit: 'г', category: 'oils' },
    ],
    steps: [],
  };

  it('считает КБЖУ порции', () => {
    const n = estimateRecipeNutrition(recipe);
    // 200г филе = 226 ккал; 10г масла = 88.4 ккал → 314.4 на 2 порции ≈ 157
    expect(n.perServing.kcal).toBeCloseTo(157, 0);
    expect(n.perServing.protein).toBeCloseTo(23.6, 0);
  });

  it('веганство пересчитывается по ингредиентам (курица не бывает веганом)', () => {
    const flags = computeDerivedDietFlags(recipe, estimateRecipeNutrition(recipe).perServing);
    expect(flags.vegetarian).toBe(false);
    expect(flags.vegan).toBe(false);
  });
});
