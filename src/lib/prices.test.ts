import { describe, expect, it } from 'vitest';
import {
  buildStoreBasket,
  calculatePurchase,
  compareSingleStore,
  isProductMissing,
  optimizeSplit,
} from './prices';
import { findCatalogEntry } from './catalog';
import type { IngredientCategoryId } from './types';
import { STORES } from './types';

const items = [
  { name: 'куриное филе', category: 'poultry' as IngredientCategoryId, quantity: 800, unit: 'г' },
  { name: 'картофель', category: 'vegetables' as IngredientCategoryId, quantity: 1500, unit: 'г' },
  { name: 'молоко', category: 'dairy' as IngredientCategoryId, quantity: 1000, unit: 'мл' },
  { name: 'яйца', category: 'eggs' as IngredientCategoryId, quantity: 8, unit: 'шт' },
];

describe('расчёт упаковок (ключевые правила)', () => {
  it('700 г нужно, упаковка 500 г → 2 упаковки, цена упаковки НЕ делится на граммы', () => {
    const entry = findCatalogEntry('куриное филе', 'poultry');
    const pack = { packSize: 500, packUnit: 'г' as const };
    const needed = { value: 700, unit: 'г' as const };
    const unitPrice = 249;
    const math = calculatePurchase(entry, pack, needed, unitPrice);
    expect(math.packsNeeded).toBe(2);
    expect(math.totalCost).toBe(498); // 2 × 249, а не 700/1000 × ...
  });

  it('куриное филе: нужно 800 г, упаковка 700 г → 2 упаковки', () => {
    const basket = buildStoreBasket('pyaterochka', [items[0]]);
    const offer = basket.offers[0];
    expect(offer.status).toBe('ok');
    expect(offer.packsNeeded).toBe(2);
    expect(offer.packSize).toBe(700);
    expect(offer.totalCost).toBe((offer.pricePerPack ?? 0) * 2);
  });

  it('весовой товар: 1,5 кг картофеля × цена/кг', () => {
    const basket = buildStoreBasket('pyaterochka', [items[1]]);
    const offer = basket.offers[0];
    expect(offer.kind).toBe('weight');
    expect(offer.pricePerKg).not.toBeNull();
    expect(offer.totalCost).toBeCloseTo(1.5 * (offer.pricePerKg ?? 0), 1);
  });

  it('яйца: нужно 8 шт, упаковка 10 шт → 1 упаковка', () => {
    const basket = buildStoreBasket('pyaterochka', [items[3]]);
    const offer = basket.offers[0];
    expect(offer.packsNeeded).toBe(1);
    expect(offer.packUnit).toBe('шт');
  });

  it('молоко в Ленте продаётся по 950 мл: нужно 1000 мл → 2 упаковки', () => {
    const basket = buildStoreBasket('lenta', [items[2]]);
    const offer = basket.offers[0];
    expect(offer.packSize).toBe(950);
    expect(offer.packsNeeded).toBe(2);
  });
});

describe('наличие и честность данных', () => {
  it('отсутствующий товар → «нет в наличии», не считается в сумме', () => {
    const basket = buildStoreBasket('chizhik', [{ name: 'утка', category: 'poultry' as IngredientCategoryId, quantity: 1000, unit: 'г' }]);
    const offer = basket.offers[0];
    expect(offer.status).toBe('missing');
    expect(offer.totalCost).toBeNull();
    expect(basket.total).toBe(0);
  });

  it('товар без цены → «нет данных», не считается в сумме', () => {
    const basket = buildStoreBasket('chizhik', [{ name: 'кешью', category: 'nuts' as IngredientCategoryId, quantity: 200, unit: 'г' }]);
    expect(basket.offers[0].status).toBe('no-price');
    expect(basket.total).toBe(0);
    expect(basket.noPriceCount).toBe(1);
  });

  it('отсутствующий товар заменяется аналогом с явной пометкой', () => {
    expect(isProductMissing('chizhik', findCatalogEntry('пармезан', 'dairy'))).toBe(true);
    const basket = buildStoreBasket('chizhik', [{ name: 'пармезан', category: 'dairy' as IngredientCategoryId, quantity: 150, unit: 'г' }]);
    const offer = basket.offers[0];
    expect(offer.status).toBe('analog');
    expect(offer.analogOf).toBe('пармезан');
    expect(offer.catalogName).toBe('сыр твёрдый');
    expect(offer.totalCost).not.toBeNull();
  });

  it('лидером может быть только магазин с полным наличием', () => {
    // утка отсутствует в Чижике и Пятёрочке — они не могут быть лидером
    const input = [{ name: 'утка', category: 'poultry' as IngredientCategoryId, quantity: 1000, unit: 'г' }];
    const baskets = compareSingleStore(input);
    const complete = baskets.filter((b) => b.allInStock);
    expect(complete.map((b) => b.storeId)).not.toContain('chizhik');
    expect(complete.map((b) => b.storeId)).not.toContain('pyaterochka');
  });
});

describe('сравнение одной корзины', () => {
  const allAvailable = [
    { name: 'картофель', category: 'vegetables' as IngredientCategoryId, quantity: 2000, unit: 'г' },
    { name: 'молоко', category: 'dairy' as IngredientCategoryId, quantity: 1000, unit: 'мл' },
    { name: 'хлеб', category: 'bakery' as IngredientCategoryId, quantity: 500, unit: 'г' },
    { name: 'рис', category: 'grains' as IngredientCategoryId, quantity: 800, unit: 'г' },
    { name: 'яйца', category: 'eggs' as IngredientCategoryId, quantity: 10, unit: 'шт' },
    { name: 'гречка', category: 'grains' as IngredientCategoryId, quantity: 900, unit: 'г' },
    { name: 'сахар', category: 'grains' as IngredientCategoryId, quantity: 300, unit: 'г' },
    { name: 'кефир', category: 'dairy' as IngredientCategoryId, quantity: 1000, unit: 'мл' },
  ];

  it('считает корзины для всех четырёх магазинов с суммами > 0', () => {
    const baskets = compareSingleStore(allAvailable);
    expect(baskets).toHaveLength(4);
    for (const b of baskets) expect(b.total).toBeGreaterThan(0);
  });

  it('у лидера экономия 0, у остальных — положительная сумма и процент', () => {
    const baskets = compareSingleStore(allAvailable);
    const complete = baskets.filter((b) => b.allInStock);
    const best = Math.min(...complete.map((b) => b.total));
    for (const b of complete) {
      expect(b.savingsVsBest).toBe(Math.max(0, Math.round((b.total - best) * 100) / 100));
      if (b.total > best) expect(b.savingsPercent).toBeGreaterThan(0);
    }
  });

  it('детерминирован: повторный вызов даёт те же цены', () => {
    const a = compareSingleStore(allAvailable);
    const b = compareSingleStore(allAvailable);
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
  ];

  it('с полным покрытием и без доп. расходов итог не дороже лучшей одной корзины', () => {
    const split = optimizeSplit(allAvailable, { extraCostPerStore: 0, maxStores: 4 });
    const complete = compareSingleStore(allAvailable).filter((b) => b.allInStock);
    const singleBest = Math.min(...complete.map((b) => b.total));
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
