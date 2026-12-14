import { describe, expect, it } from 'vitest';
import { RECIPES, NEW_RECIPE_IDS, getRecipe, recipePassesFilters } from './recipesData';
import { CUISINES } from './types';
import { INGREDIENT_CATEGORIES, MEAL_SLOTS } from './types';

const VALID_UNITS = new Set(['г', 'мл', 'шт', 'ст. л.', 'ч. л.', 'зубчик', 'пучок', 'щепотка', 'по вкусу']);
const CATEGORY_IDS = new Set(INGREDIENT_CATEGORIES.map((c) => c.id));
const CUISINE_IDS = new Set(CUISINES.map((c) => c.id));
const SLOT_IDS = new Set(MEAL_SLOTS.map((m) => m.id));

describe('целостность базы рецептов', () => {
  it('в базе достаточно рецептов для генерации', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(160);
    expect(new Set(RECIPES.map(r=>r.id)).size).toBe(RECIPES.length);
    expect(new Set(RECIPES.map(r=>r.title.toLowerCase())).size).toBe(RECIPES.length);
  });

  it('новые блюда доступны для всех приёмов пищи и учитывают исключения',()=>{
    const added=RECIPES.filter(r=>NEW_RECIPE_IDS.has(r.id));
    expect(added).toHaveLength(32);
    expect(new Set(added.map(r=>r.image)).size).toBe(added.length);
    for (const slot of SLOT_IDS) expect(added.filter(r=>recipePassesFilters(r,{slot}))).toHaveLength(8);
    for (const recipe of added) {
      expect(recipe.steps.length,recipe.title).toBeGreaterThanOrEqual(3);
      expect(recipe.nutrition.kcal,recipe.title).toBeGreaterThan(40);
      expect(recipe.nutrition.kcal,recipe.title).toBeLessThan(1100);
    }
    const soup=added.find(r=>r.title.startsWith('Тыквенный суп'))!;
    expect(soup.ingredients.find(i=>i.name==='имбирь')?.role).toBe('required');
    expect(recipePassesFilters(soup,{excludedProducts:['имбирь']})).toBe(false);
  });

  it('у каждого рецепта корректные обязательные поля', () => {
    for (const r of RECIPES) {
      expect(r.id, r.id).toMatch(/^(intl|cis)-\d+$/);
      expect(r.title.trim().length, r.id).toBeGreaterThan(2);
      expect(r.ingredients.length, r.id).toBeGreaterThanOrEqual(2);
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(1);
      expect(r.image, r.id).toMatch(/^https:\/\//);
      expect(r.servings, r.id).toBeGreaterThanOrEqual(1);
      expect(r.timeMinutes, r.id).toBeGreaterThanOrEqual(5);
      expect([1, 2, 3], r.id).toContain(r.difficulty);
      expect(r.mealSlots.length, r.id).toBeGreaterThan(0);
      for (const s of r.mealSlots) expect(SLOT_IDS.has(s), `${r.id}:${s}`).toBe(true);
      for (const c of r.cuisines) expect(CUISINE_IDS.has(c), `${r.id}:${c}`).toBe(true);
      for (const ing of r.ingredients) {
        expect(CATEGORY_IDS.has(ing.category), `${r.id}:${ing.name}`).toBe(true);
        expect(VALID_UNITS.has(ing.unit), `${r.id}:${ing.name}:${ing.unit}`).toBe(true);
        expect(ing.quantity, `${r.id}:${ing.name}`).toBeGreaterThan(0);
      }
    }
  });

  it('КБЖУ и цена рассчитаны для всех рецептов', () => {
    for (const r of RECIPES) {
      expect(r.nutrition.kcal, r.id).toBeGreaterThan(0);
      expect(r.nutrition.kcal, r.id).toBeLessThan(2500);
      expect(r.pricePerServing, r.id).toBeGreaterThan(0);
    }
  });

  it('getRecipe находит все рецепты по id', () => {
    for (const r of RECIPES) {
      expect(getRecipe(r.id)?.title).toBe(r.title);
    }
  });

  it('есть блюда для всех приёмов пищи', () => {
    for (const slot of SLOT_IDS) {
      const count = RECIPES.filter((r) => r.mealSlots.includes(slot)).length;
      expect(count, slot).toBeGreaterThan(5);
    }
  });
});
