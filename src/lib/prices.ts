// ============ Расчёт стоимости корзин и сравнение магазинов ============
//
// Правильный алгоритм (по требованиям):
//   1. Для каждого продукта из списка покупок определяем необходимое количество.
//   2. Находим товар в каталоге (с учётом характеристик: жирность, сорт и т. п.).
//   3. Для упаковочных товаров определяем размер упаковки в магазине.
//   4. Количество упаковок = ceil(нужно / размер упаковки) — округление ВВЕРХ,
//      цена упаковки НЕ делится на граммы.
//   5. Стоимость покупки = упаковки × цена упаковки (для весовых — вес × цена/кг).
//   6. Итог корзины = сумма стоимостей доступных товаров.
//
// Честность данных:
//   - Если товара нет — «Нет в наличии» (не считается в сумме).
//   - Если цены нет — «Нет данных» (не считается в сумме).
//   - Магазин не признаётся лидером, если в нём отсутствуют товары.
//   - Аналоги явно помечаются.
//   - Демо-каталог помечается «ДЕМО» с датой обновления; реальные данные
//     приходят через StorePriceProvider (серверный прокси к API магазинов).

import type {
  AllocationLine,
  ComparisonResult,
  OfferStatus,
  ShoppingItem,
  StoreBasket,
  StoreId,
  StoreProductOffer,
} from './types';
import { STORES } from './types';
import { seededRange } from './seed';
import { normalizeName } from './format';
import { unitToGrams } from './nutrition';
import {
  ANALOGS,
  CATALOG,
  DEMO_CATALOG_UPDATED_AT,
  STORE_MISSING,
  STORE_NO_PRICE,
  findCatalogEntry,
  packSizeInStore,
  toBaseMeasure,
  type CatalogProduct,
} from './catalog';

// ---------------------------------------------------------------------------
// Демо-цены конкретного магазина (ориентиры; в UI помечаются как ДЕМО)
// ---------------------------------------------------------------------------

export const STORE_MULTIPLIERS: Record<StoreId, number> = {
  pyaterochka: 1.0,
  magnit: 1.045,
  lenta: 0.975,
  chizhik: 0.87,
};

/** Демо-цена товара в магазине: за упаковку (pack) или за кг (weight) */
function demoStoreUnitPrice(storeId: StoreId, entry: CatalogProduct): number {
  const jitter = seededRange(`price:${storeId}:${entry.id}`, 0.96, 1.04);
  return Math.max(1, Math.round(entry.demoPrice * STORE_MULTIPLIERS[storeId] * jitter));
}

/** Упаковка товара в магазине */
function packFor(storeId: StoreId, entry: CatalogProduct): { packSize: number; packUnit: 'г' | 'мл' | 'шт' } | null {
  return packSizeInStore(entry, storeId);
}

export function isProductMissing(storeId: StoreId, entry: CatalogProduct): boolean {
  return (STORE_MISSING[storeId] ?? []).includes(normalizeName(entry.name));
}

export function isProductNoPrice(storeId: StoreId, entry: CatalogProduct): boolean {
  return (STORE_NO_PRICE[storeId] ?? []).includes(normalizeName(entry.name));
}

/** Аналог для товара (по каталогу), если он есть */
export function analogFor(entry: CatalogProduct): CatalogProduct | null {
  const analogName = ANALOGS[normalizeName(entry.name)];
  if (!analogName) return null;
  return findCatalogEntry(analogName, entry.category);
}

// ---------------------------------------------------------------------------
// Расчёт количества упаковок и стоимости
// ---------------------------------------------------------------------------

export interface PackMath {
  kind: 'weight' | 'pack';
  packSize: number | null;
  packUnit: string | null;
  packsNeeded: number | null;
  neededInPackUnits: number;
  totalCost: number;
  pricePerPack: number | null;
  pricePerKg: number | null;
}

/**
 * Ключевая функция: сколько упаковок нужно и сколько это стоит.
 * Для упаковочных товаров: packsNeeded = ceil(нужно / размер упаковки),
 * стоимость = packsNeeded × цена упаковки (цена за грамм НЕ используется).
 */
export function calculatePurchase(
  entry: CatalogProduct,
  pack: { packSize: number; packUnit: 'г' | 'мл' | 'шт' } | null,
  needed: { value: number; unit: 'г' | 'мл' | 'шт' },
  unitPrice: number,
): PackMath {
  if (entry.kind === 'weight' || !pack) {
    // Весовой товар: стоимость = вес × цена/кг
    let grams = needed.value;
    if (needed.unit === 'мл') grams = needed.value; // плотность ~1
    if (needed.unit === 'шт') grams = unitToGrams(needed.value, 'шт', entry.category, entry.name);
    const cost = Math.round((grams / 1000) * unitPrice * 100) / 100;
    return {
      kind: 'weight',
      packSize: null,
      packUnit: null,
      packsNeeded: null,
      neededInPackUnits: grams,
      totalCost: cost,
      pricePerPack: null,
      pricePerKg: unitPrice,
    };
  }

  // Упаковочный товар: переводим «нужно» в единицы упаковки
  let neededInPackUnits: number;
  if (needed.unit === pack.packUnit) {
    neededInPackUnits = needed.value;
  } else if (needed.unit === 'шт') {
    // штуки → вес/объём упаковки (грубая оценка для продуктов, где так бывает)
    neededInPackUnits = unitToGrams(needed.value, 'шт', entry.category, entry.name);
  } else if (pack.packUnit === 'шт') {
    neededInPackUnits = needed.value / unitToGrams(1, 'шт', entry.category, entry.name);
  } else {
    // г ↔ мл (плотность ~1 для молочки/жидкостей)
    neededInPackUnits = needed.value;
  }
  const packsNeeded = Math.ceil(neededInPackUnits / pack.packSize);
  const totalCost = Math.round(packsNeeded * unitPrice * 100) / 100;
  return {
    kind: 'pack',
    packSize: pack.packSize,
    packUnit: pack.packUnit,
    packsNeeded,
    neededInPackUnits,
    totalCost,
    pricePerPack: unitPrice,
    pricePerKg: null,
  };
}

// ---------------------------------------------------------------------------
// Офферы магазинов
// ---------------------------------------------------------------------------

export interface BasketInputItem {
  name: string;
  category: ShoppingItem['category'];
  quantity: number;
  unit: string;
}

function makeOffer(
  storeId: StoreId,
  item: BasketInputItem,
  entry: CatalogProduct,
  needed: { value: number; unit: 'г' | 'мл' | 'шт' },
  pack: { packSize: number; packUnit: 'г' | 'мл' | 'шт' } | null,
  unitPrice: number,
  status: OfferStatus,
  analogOf?: string,
): StoreProductOffer {
  const math = calculatePurchase(entry, pack, needed, unitPrice);
  return {
    productName: item.name,
    catalogName: entry.name,
    status,
    analogOf,
    attributes: entry.attributes ?? [],
    brand: entry.brand ?? null,
    kind: math.kind,
    neededAmount: needed.value,
    neededUnit: needed.unit,
    packSize: math.packSize,
    packUnit: math.packUnit,
    packsNeeded: math.packsNeeded,
    pricePerPack: math.pricePerPack,
    pricePerKg: math.pricePerKg,
    totalCost: math.totalCost,
  };
}

function offerFor(storeId: StoreId, item: BasketInputItem): StoreProductOffer {
  const needed = toBaseMeasure(item.quantity, item.unit, item.category, item.name);
  const entry = findCatalogEntry(item.name, item.category);

  if (isProductMissing(storeId, entry)) {
    // Пробуем предложить аналог
    const analog = analogFor(entry);
    if (analog && !isProductMissing(storeId, analog) && !isProductNoPrice(storeId, analog)) {
      const pack = packFor(storeId, analog);
      const unitPrice = demoStoreUnitPrice(storeId, analog);
      return makeOffer(storeId, item, analog, needed, pack, unitPrice, 'analog', entry.name);
    }
    return {
      productName: item.name,
      catalogName: entry.name,
      status: 'missing',
      attributes: entry.attributes ?? [],
      brand: entry.brand ?? null,
      kind: entry.kind,
      neededAmount: needed.value,
      neededUnit: needed.unit,
      packSize: null,
      packUnit: null,
      packsNeeded: null,
      pricePerPack: null,
      pricePerKg: null,
      totalCost: null,
    };
  }

  if (isProductNoPrice(storeId, entry)) {
    return {
      productName: item.name,
      catalogName: entry.name,
      status: 'no-price',
      attributes: entry.attributes ?? [],
      brand: entry.brand ?? null,
      kind: entry.kind,
      neededAmount: needed.value,
      neededUnit: needed.unit,
      packSize: null,
      packUnit: null,
      packsNeeded: null,
      pricePerPack: null,
      pricePerKg: null,
      totalCost: null,
    };
  }

  const pack = packFor(storeId, entry);
  const unitPrice = demoStoreUnitPrice(storeId, entry);
  return makeOffer(storeId, item, entry, needed, pack, unitPrice, 'ok');
}

export function buildStoreBasket(storeId: StoreId, items: BasketInputItem[]): StoreBasket {
  const offers = items.map((i) => offerFor(storeId, i));
  const total = offers.reduce((s, o) => s + (o.totalCost ?? 0), 0);
  const missingCount = offers.filter((o) => o.status === 'missing').length;
  const noPriceCount = offers.filter((o) => o.status === 'no-price').length;
  return {
    storeId,
    offers,
    total: Math.round(total * 100) / 100,
    missingCount,
    noPriceCount,
    allInStock: missingCount === 0 && noPriceCount === 0,
    savingsVsBest: 0,
    savingsPercent: 0,
    dataSource: 'demo',
  };
}

/** Режим «одна корзина в одном магазине» */
export function compareSingleStore(items: BasketInputItem[]): StoreBasket[] {
  const baskets = STORES.map((s) => buildStoreBasket(s.id, items));
  // Лидер — только среди магазинов с полным наличием и ценами
  const complete = baskets.filter((b) => b.allInStock);
  const bestTotal = Math.min(...complete.map((b) => b.total));
  for (const b of baskets) {
    if (complete.length > 0 && b.allInStock) {
      b.savingsVsBest = Math.max(0, Math.round((b.total - bestTotal) * 100) / 100);
      b.savingsPercent = b.total > 0 ? Math.round((b.savingsVsBest / b.total) * 1000) / 10 : 0;
    } else {
      b.savingsVsBest = 0;
      b.savingsPercent = 0;
    }
  }
  return baskets;
}

export interface SplitOptions {
  /** Дополнительные расходы за каждый магазин сверх первого, ₽ */
  extraCostPerStore: number;
  /** Максимальное число магазинов */
  maxStores: number;
}

export interface SplitResult {
  allocation: AllocationLine[];
  totalCost: number;
  storesUsed: number;
  extraCosts: number;
}

/** Режим «максимальная экономия»: точный перебор подмножеств магазинов */
export function optimizeSplit(items: BasketInputItem[], opts: SplitOptions): SplitResult {
  const storeIds = STORES.map((s) => s.id);

  // Для каждого продукта: цены покупки в каждом магазине (только ok/analog)
  const perItem: { offers: Partial<Record<StoreId, StoreProductOffer>>; fallbackCost: number }[] = items.map(
    (item) => {
      const offers: Partial<Record<StoreId, StoreProductOffer>> = {};
      for (const sid of storeIds) {
        const o = offerFor(sid, item);
        if ((o.status === 'ok' || o.status === 'analog') && o.totalCost !== null) offers[sid] = o;
      }
      const costs = Object.values(offers)
        .map((o) => o?.totalCost ?? 0)
        .filter((c) => c > 0);
      const fallbackCost = costs.length ? Math.max(...costs) * 2 : 0;
      return { offers, fallbackCost };
    },
  );

  const subsets: StoreId[][] = [];
  const total = 1 << storeIds.length;
  for (let mask = 1; mask < total; mask++) {
    const subset = storeIds.filter((_, i) => mask & (1 << i));
    if (subset.length <= opts.maxStores) subsets.push(subset);
  }

  let best: { cost: number; subset: StoreId[] } | null = null;
  for (const subset of subsets) {
    let cost = 0;
    for (const pi of perItem) {
      const available = subset.map((sid) => pi.offers[sid]).filter(Boolean) as StoreProductOffer[];
      if (available.length > 0) {
        cost += Math.min(...available.map((o) => o.totalCost ?? Infinity));
      } else {
        // Товара нет ни в одном магазине подмножества — штраф, чтобы
        // оптимизатор выбирал подмножества с полным покрытием
        cost += pi.fallbackCost;
      }
    }
    cost += opts.extraCostPerStore * Math.max(0, subset.length - 1);
    if (!best || cost < best.cost) best = { cost, subset };
  }
  if (!best) best = { cost: 0, subset: [storeIds[0]] };

  const allocation: AllocationLine[] = items.map((item, idx) => {
    const pi = perItem[idx];
    const candidates = (best!.subset
      .map((sid) => ({ sid, offer: pi.offers[sid] }))
      .filter((c): c is { sid: StoreId; offer: StoreProductOffer } => Boolean(c.offer))
      .sort((a, b) => (a.offer.totalCost ?? Infinity) - (b.offer.totalCost ?? Infinity)));
    const chosen = candidates[0];
    if (!chosen) {
      // В выбранных магазинах нет — берём самый дешёвый из всех остальных
      const fallback = (Object.entries(pi.offers) as [StoreId, StoreProductOffer | undefined][])
        .filter((e): e is [StoreId, StoreProductOffer] => Boolean(e[1]))
        .sort((a, b) => (a[1].totalCost ?? Infinity) - (b[1].totalCost ?? Infinity))[0];
      const sid = fallback?.[0] ?? best!.subset[0];
      const offer = fallback?.[1];
      return {
        storeId: sid,
        productName: item.name,
        catalogName: offer?.catalogName ?? item.name,
        attributes: offer?.attributes ?? [],
        kind: offer?.kind ?? 'weight',
        packsNeeded: offer?.packsNeeded ?? null,
        packSize: offer?.packSize ?? null,
        packUnit: offer?.packUnit ?? null,
        neededAmount: offer?.neededAmount ?? 0,
        neededUnit: offer?.neededUnit ?? '',
        price: offer?.totalCost ?? 0,
        isAnalog: offer?.status === 'analog',
      };
    }
    return {
      storeId: chosen.sid,
      productName: item.name,
      catalogName: chosen.offer.catalogName,
      attributes: chosen.offer.attributes,
      kind: chosen.offer.kind,
      packsNeeded: chosen.offer.packsNeeded,
      packSize: chosen.offer.packSize,
      packUnit: chosen.offer.packUnit,
      neededAmount: chosen.offer.neededAmount,
      neededUnit: chosen.offer.neededUnit,
      price: chosen.offer.totalCost ?? 0,
      isAnalog: chosen.offer.status === 'analog',
    };
  });

  const allocCost = allocation.reduce((s, a) => s + a.price, 0);
  const extraCosts = opts.extraCostPerStore * Math.max(0, best!.subset.length - 1);
  const storesUsed = new Set(allocation.filter((a) => a.price > 0).map((a) => a.storeId)).size;

  return {
    allocation,
    totalCost: Math.round((allocCost + extraCosts) * 100) / 100,
    storesUsed,
    extraCosts,
  };
}

// ---------------------------------------------------------------------------
// Оценка стоимости для списка покупок и карточек рецептов (без магазина)
// ---------------------------------------------------------------------------

export interface ItemEstimate {
  known?: boolean;
  cost: number;
  kind: 'weight' | 'pack';
  packsNeeded: number | null;
  packSize: number | null;
  packUnit: string | null;
  pricePerPack: number | null;
  pricePerKg: number | null;
  catalogName: string;
  attributes: string[];
  isEstimate: true;
}

/** Демо-оценка стоимости позиции по базовым ценам каталога (для UI-подписей) */
export function estimateItemTotal(
  name: string,
  category: ShoppingItem['category'],
  quantity: number,
  unit: string,
): ItemEstimate {
  if(unit==='уп.') return {known:false,cost:0,kind:'pack',packsNeeded:quantity,packSize:null,packUnit:null,pricePerPack:null,pricePerKg:null,catalogName:name,attributes:[],isEstimate:true};
  const entry = findCatalogEntry(name, category);
  const needed = toBaseMeasure(quantity, unit, category, name);
  const pack = packFor('pyaterochka', entry);
  const unitPrice = entry.demoPrice;
  const math = calculatePurchase(entry, pack, needed, unitPrice);
  return {
    cost: math.totalCost,
    kind: math.kind,
    packsNeeded: math.packsNeeded,
    packSize: math.packSize,
    packUnit: math.packUnit,
    pricePerPack: math.pricePerPack,
    pricePerKg: math.pricePerKg,
    catalogName: entry.name,
    attributes: entry.attributes ?? [],
    isEstimate: true,
  };
}

/** Оценка стоимости всех ингредиентов блюда (для карточки рецепта) */
export function estimateRecipeCost(
  ingredients: { name: string; category: ShoppingItem['category']; quantity: number; unit: string }[],
): number {
  let total = 0;
  for (const ing of ingredients) {
    total += estimateItemTotal(ing.name, ing.category, ing.quantity, ing.unit).cost;
  }
  return Math.round(total);
}

/** Value consumed in cooking, distinct from the checkout cost of whole packs. */
export function estimateConsumedCost(
  ingredients: { name: string; category: ShoppingItem['category']; quantity: number; unit: string }[],
): number {
  return Math.round(ingredients.reduce((sum, ing) => {
    if(ing.unit==='уп.') return sum;
    const entry = findCatalogEntry(ing.name, ing.category);
    const needed = toBaseMeasure(ing.quantity, ing.unit, ing.category, ing.name);
    const pack = packFor('pyaterochka', entry);
    const math = calculatePurchase(entry, pack, needed, entry.demoPrice);
    return sum + (pack ? math.neededInPackUnits / pack.packSize * (math.pricePerPack ?? 0) : math.totalCost);
  }, 0) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Провайдеры и публичный сервис сравнения
// ---------------------------------------------------------------------------

export interface StorePriceProvider {
  id: string;
  mode: 'demo' | 'real';
  updatedAt: string;
  compareSingle(items: BasketInputItem[]): Promise<StoreBasket[]>;
  compareSplit(items: BasketInputItem[], opts: SplitOptions): Promise<SplitResult>;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const demoPriceProvider: StorePriceProvider = {
  id: 'demo',
  mode: 'demo',
  updatedAt: DEMO_CATALOG_UPDATED_AT,
  async compareSingle(items) {
    await delay(450);
    return compareSingleStore(items);
  },
  async compareSplit(items, opts) {
    await delay(450);
    return optimizeSplit(items, opts);
  },
};

/** Точка подключения реальных цен магазинов (через серверный прокси) */
export function realPriceProvider(endpoint: string): StorePriceProvider {
  return {
    id: 'real',
    mode: 'real',
    updatedAt: new Date().toISOString(),
    async compareSingle(items) {
      const res = await fetch(`${endpoint}/compare-single`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) throw new Error(`Магазины: HTTP ${res.status}`);
      const data = (await res.json()) as { baskets: StoreBasket[]; updatedAt: string };
      this.updatedAt = data.updatedAt ?? new Date().toISOString();
      return data.baskets;
    },
    async compareSplit(items, opts) {
      const res = await fetch(`${endpoint}/compare-split`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, opts }),
      });
      if (!res.ok) throw new Error(`Магазины: HTTP ${res.status}`);
      return (await res.json()) as SplitResult;
    },
  };
}

export function getPriceProvider(): StorePriceProvider {
  const endpoint = import.meta.env.VITE_PRICES_ENDPOINT as string | undefined;
  if (endpoint) return realPriceProvider(endpoint);
  return demoPriceProvider;
}

export async function compareShoppingList(
  items: ShoppingItem[],
  mode: 'single' | 'split',
  splitOpts: SplitOptions,
): Promise<ComparisonResult> {
  const provider = getPriceProvider();
  const input: BasketInputItem[] = items
    // «есть дома» и опциональные товары не участвуют в сравнении основной корзины
    .filter((i) => !i.haveAtHome && !i.optional)
    .map((i) => ({ name: i.name, category: i.category, quantity: i.quantity, unit: i.unit }));

  const updatedAt = provider.updatedAt;

  if (mode === 'single') {
    const baskets = await provider.compareSingle(input);
    const complete = baskets.filter((b) => b.allInStock);
    const leader = complete.length > 0 ? complete.reduce((a, b) => (b.total < a.total ? b : a)) : null;
    const bestTotal = leader?.total ?? 0;
    return {
      mode: 'single',
      baskets,
      allocation: [],
      totalCost: bestTotal,
      storesUsed: 1,
      extraCosts: 0,
      dataSource: provider.mode,
      updatedAt,
      leaderStoreId: leader?.storeId ?? null,
      savingsVsSingleBest: null,
      savingsPercentVsSingleBest: null,
    };
  }

  const split = await provider.compareSplit(input, splitOpts);
  const singleBaskets = compareSingleStore(input);
  const complete = singleBaskets.filter((b) => b.allInStock);
  const bestSingle = complete.length > 0 ? Math.min(...complete.map((b) => b.total)) : Math.min(...singleBaskets.map((b) => b.total));
  const savingsVsSingleBest = Math.round((bestSingle - split.totalCost) * 100) / 100;
  return {
    mode: 'split',
    baskets: singleBaskets,
    allocation: split.allocation,
    totalCost: split.totalCost,
    storesUsed: split.storesUsed,
    extraCosts: split.extraCosts,
    dataSource: provider.mode,
    updatedAt,
    leaderStoreId: null,
    savingsVsSingleBest,
    savingsPercentVsSingleBest: bestSingle > 0 ? Math.round((savingsVsSingleBest / bestSingle) * 1000) / 10 : 0,
  };
}

// Утилиты для тестов и UI
export function catalogSize(): number {
  return CATALOG.length;
}
