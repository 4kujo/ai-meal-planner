import { describe, expect, it } from 'vitest';
import { generateVariants } from './ai/demoGenerator';
import { recipeViolations } from './exclusions';
import { RECIPES } from './recipesData';
import type { WizardSettings } from './types';
import { DEFAULT_SETTINGS } from './types';

const base: WizardSettings = {
  ...DEFAULT_SETTINGS,
  days: 7,
  mealSlots: ['breakfast', 'lunch', 'dinner'],
  mealsPerDay: 3,
};

describe('generateVariants', () => {
  it('генерирует три варианта с нужным числом дней и приёмов пищи', async () => {
    const variants = await generateVariants({ ...base }, { seed: 'test-1' });
    expect(variants).toHaveLength(3);
    expect(variants.map((v) => v.strategy)).toEqual(['balanced', 'budget', 'fast']);
    for (const v of variants) {
      expect(v.days).toHaveLength(7);
      for (const d of v.days) expect(d.meals).toHaveLength(3);
    }
  });

  it('не использует исключённые продукты ни в одном блюде', async () => {
    const settings: WizardSettings = { ...base, excludedProducts: ['курица'] };
    const variants = await generateVariants(settings, { seed: 'test-2' });
    for (const v of variants) {
      for (const d of v.days) {
        for (const m of d.meals) {
          const recipe = RECIPES.find((r) => r.id === m.recipeId)!;
          const violations = recipeViolations(recipe, settings.excludedProducts, settings.excludedCategories);
          expect(violations).toHaveLength(0);
        }
      }
    }
  });

  it('в веганском режиме подбирает только веганские блюда', async () => {
    const settings: WizardSettings = { ...base, dietMode: 'vegan' };
    const variants = await generateVariants(settings, { seed: 'test-3' });
    let count = 0;
    for (const v of variants) {
      for (const d of v.days) {
        for (const m of d.meals) {
          const recipe = RECIPES.find((r) => r.id === m.recipeId)!;
          expect(recipe.dietFlags.vegan).toBe(true);
          count++;
        }
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it('соблюдает ограничение по времени готовки', async () => {
    const settings: WizardSettings = { ...base, maxTimeMinutes: 30 };
    const variants = await generateVariants(settings, { seed: 'test-4' });
    for (const v of variants) {
      for (const d of v.days) {
        for (const m of d.meals) {
          const recipe = RECIPES.find((r) => r.id === m.recipeId)!;
          expect(recipe.timeMinutes).toBeLessThanOrEqual(30);
        }
      }
    }
  });

  it('не повторяет одно блюдо дважды в один день', async () => {
    const settings: WizardSettings = { ...base };
    const variants = await generateVariants(settings, { seed: 'test-5' });
    for (const v of variants) {
      for (const d of v.days) {
        const ids = d.meals.map((m) => m.recipeId);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });
});
