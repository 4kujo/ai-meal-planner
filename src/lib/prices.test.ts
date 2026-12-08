import { describe, expect, it } from 'vitest';
import { compareSingleStore, optimizeSplit, buildStoreBasket, isInStock } from './prices';
import type { IngredientCategoryId } from './types';
import { STORES } from './types';

const items = [
  { name: 'куриное филе', category: 'poultry' as IngredientCategoryId, quantity: 800, unit: 'г' },
  { name: 'помидоры', category: 'vegetables' as IngredientCategoryId, quantity: 500, unit: 'г' },
  { name: 'рис', category: 'grains' as IngredientCategoryId, quantity: 400, unit: 'г' },
  { name: 'оливковое масло', category: 'oils' as IngredientCategoryId, quantity: 60, unit: 'мл' },
];

describe('сравнение одной корзины', () => {
  it('считает корзины для всех четырёх магазинов', () => {
    const baskets = compareSingleStore(items);
    expect(baskets).toHaveLength(4);
    expect(baskets.map((b) => b.storeId).sort()).toEqual(STORES.map((s) => s.id).sort());
    for (const b of baskets) expect(b.total).toBeGreaterThan(0);
  });

  it('лучший магазин имеет нулевую экономию, остальные — неотрицательную', () => {
    const baskets = compareSingleStore(items);
    const best = Math.min(...baskets.map((b) => b.total));
    const leader = baskets.filter((b) => b.total === best);
    expect(leader.length).toBeGreaterThanOrEqual(1);
    for (const b of baskets) expect(b.savingsVsBest).toBe(Math.max(0, b.total - best));
  });

  it('детерминирован: повторный вызов даёт те же цены', () => {
    const a = compareSingleStore(items);
    const b = compareSingleStore(items);
    expect(a.map((x) => x.total)).toEqual(b.map((x) => x.total));
  });
});

describe('оптимизация по магазинам', () => {
  const allAvailable = [
    { name: 'картофель', category: 'vegetables' as IngredientCategoryId, quantity: 2000, unit: 'г' },
    { name: 'молоко', category: 'dairy' as IngredientCategoryId, quantity: 1000, unit: 'мл' },
    { name: 'хлеб', category: 'bakery' as IngredientCategoryId, quantity: 500, unit: 'г' },
    { name: 'рис', category: 'grains' as IngredientCategoryId, quantity: 800, unit: 'г' },
    { name: 'яйца', category: 'eggs' as IngredientCategoryId, quantity: 10, unit: 'шт' },
    { name: 'гречка', category: 'grains' as IngredientCategoryId, quantity: 900, unit: 'г' },
    { name: 'сахар', category: 'grains' as IngredientCategoryId, quantity: 300, unit: 'г' },
    { name: 'кефир', category: 'dairy' as IngredientCategoryId, quantity: 1000, unit: 'мл' },
  ].filter((it) => STORES.every((s) => isInStock(s.id, it.name, it.category)));

  it('с полным покрытием и без доп. расходов итог не дороже лучшей одной корзины', () => {
    expect(allAvailable.length).toBeGreaterThan(0);
    const split = optimizeSplit(allAvailable, { extraCostPerStore: 0, maxStores: 4 });
    const singleBest = Math.min(...compareSingleStore(allAvailable).map((b) => b.total));
    expect(split.totalCost).toBeLessThanOrEqual(singleBest);
    expect(split.allocation).toHaveLength(allAvailable.length);
  });

  it('с дорогими доп. расходами выбирает один магазин', () => {
    const split = optimizeSplit(allAvailable, { extraCostPerStore: 100000, maxStores: 4 });
    expect(split.storesUsed).toBe(1);
  });

  it('maxStores ограничивает число магазинов', () => {
    const split = optimizeSplit(allAvailable, { extraCostPerStore: 0, maxStores: 2 });
    expect(split.storesUsed).toBeLessThanOrEqual(2);
  });
});

describe('наличие товаров', () => {
  it('каждый товар есть хотя бы в одном магазине', () => {
    for (const item of items) {
      const available = STORES.filter((s) => isInStock(s.id, item.name, item.category));
      expect(available.length).toBeGreaterThan(0);
    }
  });
});
