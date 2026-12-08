// ============ Демо-цены магазинов и оптимизатор корзины ============
// ВАЖНО: это ДЕМО-данные. Цены — усреднённые ориентиры розницы РФ и НЕ являются
// актуальными каталогами магазинов. В интерфейсе они помечаются как «ДЕМО».
// Для реальных данных предусмотрен интерфейс StorePriceProvider (см. README):
// серверная функция (Supabase Edge Function) проксирует официальные API магазинов.

import type {
  AllocationLine,
  ComparisonResult,
  IngredientCategoryId,
  ShoppingItem,
  StoreBasket,
  StoreId,
  StoreProductOffer,
} from './types';
import { STORES } from './types';
import { hashString, mulberry32, seededRange } from './seed';
import { normalizeName } from './format';
import { unitToGrams } from './nutrition';

/** Базовая демо-цена, ₽ за кг */
export const BASE_PRICES: Record<string, number> = {
  // Мясо и птица
  'говядина': 649, 'свинина': 429, 'баранина': 799, 'фарш говяжий': 499, 'фарш свиной': 379,
  'бекон': 649, 'ветчина': 599, 'колбаса': 549,
  'куриное филе': 349, 'куриные бёдра': 279, 'куриные голени': 239, 'целая курица': 219,
  'филе индейки': 549, 'утка': 599,
  // Рыба и морепродукты
  'лосось': 1299, 'тунец': 799, 'тунец консервированный': 1199, 'треска': 449, 'минтай': 279,
  'скумбрия': 329, 'сельдь': 349, 'форель': 899, 'горбуша': 399,
  'креветки': 899, 'кальмары': 549, 'мидии': 699,
  // Овощи
  'картофель': 59, 'лук репчатый': 49, 'лук зелёный': 299, 'чеснок': 299, 'морковь': 59,
  'помидоры': 199, 'огурцы': 159, 'перец болгарский': 199, 'капуста белокочанная': 59,
  'брокколи': 249, 'цветная капуста': 199, 'кабачки': 149, 'баклажаны': 169, 'шпинат': 349,
  'руккола': 499, 'салат листовой': 399, 'грибы шампиньоны': 349, 'кукуруза консервированная': 249,
  'свёкла': 49, 'тыква': 79, 'зелёный горошек': 249, 'зелёная фасоль': 299, 'имбирь': 399,
  'сельдерей': 199, 'редис': 149, 'батат': 199, 'пекинская капуста': 129, 'спаржа': 699,
  // Фрукты
  'лимоны': 149, 'лаймы': 299, 'апельсины': 149, 'яблоки': 119, 'бананы': 129, 'авокадо': 549,
  'клубника': 449, 'виноград': 249, 'гранат': 249, 'черника': 799, 'малина': 899, 'изюм': 299, 'курага': 599,
  // Молочные продукты
  'молоко': 89, 'кефир': 89, 'сметана': 249, 'творог': 349, 'йогурт натуральный': 199,
  'сыр твёрдый': 799, 'сыр моцарелла': 699, 'сыр фета': 649, 'сыр адыгейский': 449, 'пармезан': 1499,
  'сливки': 299, 'сливочное масло': 899, 'сгущённое молоко': 299, 'ряженка': 99, 'брынза': 549,
  'яйца': 239,
  // Крупы
  'рис': 99, 'гречка': 119, 'овсяные хлопья': 99, 'спагетти': 129, 'макароны': 119,
  'мука пшеничная': 69, 'сахар': 79, 'сахар коричневый': 199, 'пшено': 79, 'перловка': 59,
  'булгур': 199, 'киноа': 599, 'панировочные сухари': 199, 'лапша': 249, 'манная крупа': 69,
  // Бобовые и орехи
  'фасоль красная': 199, 'фасоль белая': 199, 'нут': 249, 'чечевица': 199, 'горох': 99,
  'грецкие орехи': 899, 'миндаль': 999, 'арахис': 399, 'кешью': 1099, 'кунжут': 399,
  'семечки подсолнечника': 199, 'фундук': 999, 'семена льна': 249,
  // Специи
  'соль': 29, 'перец чёрный молотый': 1299, 'паприка': 299, 'куркума': 299, 'кориандр молотый': 199,
  'зира': 249, 'хмели-сунели': 399, 'уцхо-сунели': 399, 'лавровый лист': 199, 'орегано': 299,
  'корица': 299, 'ванильный сахар': 399, 'петрушка': 199, 'укроп': 199, 'кинза': 249,
  'базилик свежий': 399, 'мята': 299, 'розмарин': 499, 'тимьян': 499,
  // Масла
  'оливковое масло': 999, 'подсолнечное масло': 149, 'кунжутное масло': 899,
  // Соусы
  'томатная паста': 349, 'кетчуп': 249, 'майонез': 299, 'соевый соус': 399, 'мёд': 499,
  'горчица': 299, 'уксус': 149, 'соус терияки': 699, 'рыбный соус': 599, 'кокосовое молоко': 499,
  'томаты консервированные': 249, 'хрен': 199, 'вустерский соус': 499, 'кленовый сироп': 999,
  // Выпечка
  'хлеб': 99, 'хлеб тостовый': 129, 'лаваш': 199, 'тортилья': 299, 'булочки': 249, 'батон': 79,
  // Прочее
  'шоколад': 899, 'какао-порошок': 699, 'желатин': 899, 'дрожжи': 499, 'разрыхлитель': 399,
  'чай': 699, 'кофе': 999, 'тофу': 399, 'сыр рикотта': 899, 'сыр сулугуни': 699,
  'творожный сыр': 599, 'фило тесто': 449, 'вино красное сухое': 599,
};

/** Фолбэк-цены по категориям, ₽/кг */
const CATEGORY_PRICE_FALLBACK: Record<IngredientCategoryId, number> = {
  meat: 549, poultry: 319, fish: 449, seafood: 749, vegetables: 149, fruits: 199, dairy: 299,
  eggs: 239, grains: 119, legumes: 199, nuts: 799, spices: 349, oils: 449, sauces: 349,
  bakery: 199, beverages: 599, other: 399,
};

/** Множители цен магазинов (демо-профиль: Чижик — дискаунтер) */
export const STORE_MULTIPLIERS: Record<StoreId, number> = {
  pyaterochka: 1.0,
  magnit: 1.045,
  lenta: 0.975,
  chizhik: 0.87,
};

/** Аналоги, предлагаемые при отсутствии товара */
export const ANALOGS: Record<string, string> = {
  'пармезан': 'сыр твёрдый',
  'сыр рикотта': 'творог',
  'сыр фета': 'сыр адыгейский',
  'сыр сулугуни': 'сыр адыгейский',
  'кинза': 'петрушка',
  'лосось': 'форель',
  'руккола': 'салат листовой',
  'булгур': 'гречка',
  'киноа': 'гречка',
  'соус терияки': 'соевый соус',
  'кокосовое молоко': 'сливки',
  'батат': 'картофель',
  'халапеньо': 'перец болгарский',
  'рисовый уксус': 'уксус',
  'мисо-паста': 'соевый соус',
  'соя и тофу': 'сыр адыгейский',
  'филе индейки': 'куриное филе',
  'минтай': 'треска',
  'спаржа': 'зелёная фасоль',
  'кленовый сироп': 'мёд',
};

/** Базовая цена за кг для продукта (демо) */
export function basePricePerKg(name: string, category: IngredientCategoryId): number {
  const found = Object.entries(BASE_PRICES).find(([k]) => normalizeName(k) === normalizeName(name));
  if (found) return found[1];
  const n = normalizeName(name);
  for (const [k, v] of Object.entries(BASE_PRICES)) {
    if (n.includes(k) || k.includes(n)) return v;
  }
  return CATEGORY_PRICE_FALLBACK[category] ?? 399;
}

export function storePricePerKg(storeId: StoreId, name: string, category: IngredientCategoryId): number {
  const base = basePricePerKg(name, category);
  const jitter = seededRange(`${storeId}:${normalizeName(name)}`, 0.94, 1.06);
  return Math.round(base * STORE_MULTIPLIERS[storeId] * jitter);
}

/** Вероятность отсутствия товара в магазине (демо: у Чижика уже ассортимент) */
function missingProbability(storeId: StoreId, category: IngredientCategoryId): number {
  if (storeId === 'chizhik') {
    if (category === 'seafood' || category === 'fish') return 0.34;
    if (category === 'spices' || category === 'nuts' || category === 'beverages') return 0.26;
    return 0.14;
  }
  if (storeId === 'magnit') return category === 'seafood' ? 0.1 : 0.03;
  if (storeId === 'pyaterochka') return category === 'seafood' ? 0.08 : 0.02;
  return 0.01;
}

export function isInStock(storeId: StoreId, name: string, category: IngredientCategoryId): boolean {
  const rng = mulberry32(hashString(`stock:${storeId}:${normalizeName(name)}`));
  return rng() >= missingProbability(storeId, category);
}

/** Оценка стоимости количества продукта в магазине (демо) */
export function estimateItemPrice(
  storeId: StoreId,
  name: string,
  category: IngredientCategoryId,
  quantity: number,
  unit: string,
): number {
  const grams = unitToGrams(quantity, unit, category, name);
  const perKg = storePricePerKg(storeId, name, category);
  return Math.max(1, Math.round((grams / 1000) * perKg));
}

/** Оценка стоимости всего блюда по базовым ценам (для карточки рецепта) */
export function estimateRecipeCost(
  ingredients: { name: string; category: IngredientCategoryId; quantity: number; unit: string }[],
): number {
  let total = 0;
  for (const ing of ingredients) {
    const grams = unitToGrams(ing.quantity, ing.unit, ing.category, ing.name);
    total += (grams / 1000) * basePricePerKg(ing.name, ing.category);
  }
  return Math.round(total);
}

// ---------------------------------------------------------------------------
// Корзины магазинов
// ---------------------------------------------------------------------------

export interface BasketInputItem {
  name: string;
  category: IngredientCategoryId;
  quantity: number;
  unit: string;
}

function offerFor(storeId: StoreId, item: BasketInputItem): StoreProductOffer {
  const inStock = isInStock(storeId, item.name, item.category);
  if (!inStock) {
    const analog = ANALOGS[normalizeName(item.name)];
    if (analog) {
      const price = estimateItemPrice(storeId, analog, item.category, item.quantity, item.unit);
      return {
        productName: item.name,
        qty: item.quantity,
        unit: item.unit,
        inStock: false,
        price,
        pricePerUnit: storePricePerKg(storeId, analog, item.category),
        unitLabel: '₽/кг',
        isAnalog: true,
        analogOf: analog,
      };
    }
    return {
      productName: item.name,
      qty: item.quantity,
      unit: item.unit,
      inStock: false,
      price: null,
      pricePerUnit: storePricePerKg(storeId, item.name, item.category),
      unitLabel: '₽/кг',
      isAnalog: false,
    };
  }
  const price = estimateItemPrice(storeId, item.name, item.category, item.quantity, item.unit);
  return {
    productName: item.name,
    qty: item.quantity,
    unit: item.unit,
    inStock: true,
    price,
    pricePerUnit: storePricePerKg(storeId, item.name, item.category),
    unitLabel: '₽/кг',
    isAnalog: false,
  };
}

export function buildStoreBasket(storeId: StoreId, items: BasketInputItem[]): StoreBasket {
  const offers = items.map((i) => offerFor(storeId, i));
  const total = offers.reduce((s, o) => s + (o.price ?? 0), 0);
  const missingCount = offers.filter((o) => !o.inStock && !o.isAnalog).length;
  return {
    storeId,
    offers,
    total,
    missingCount,
    allInStock: missingCount === 0,
    savingsVsBest: 0,
    dataSource: 'demo',
  };
}

/** Режим «одна корзина в одном магазине» */
export function compareSingleStore(items: BasketInputItem[]): StoreBasket[] {
  const baskets = STORES.map((s) => buildStoreBasket(s.id, items));
  const bestTotal = Math.min(...baskets.map((b) => b.total));
  for (const b of baskets) b.savingsVsBest = Math.max(0, b.total - bestTotal);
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
  const perStore: Record<string, { storeId: StoreId; price: number | null; isAnalog: boolean; analog?: string }>[] = items.map(
    (item) => {
      const row: Record<string, { storeId: StoreId; price: number | null; isAnalog: boolean; analog?: string }> = {};
      for (const sid of storeIds) {
        const o = offerFor(sid, item);
        if (o.price !== null) {
          row[sid] = { storeId: sid, price: o.price, isAnalog: o.isAnalog, analog: o.analogOf };
        }
      }
      return row;
    },
  );

  // Перебор всех непустых подмножеств магазинов (до maxStores)
  const subsets: StoreId[][] = [];
  const total = 1 << storeIds.length;
  for (let mask = 1; mask < total; mask++) {
    const subset = storeIds.filter((_, i) => mask & (1 << i));
    if (subset.length <= opts.maxStores) subsets.push(subset);
  }

  let best: { cost: number; subset: StoreId[] } | null = null;
  for (const subset of subsets) {
    let cost = 0;
    for (const row of perStore) {
      const available = subset.map((sid) => row[sid]).filter(Boolean) as { price: number }[];
      if (available.length > 0) {
        cost += Math.min(...available.map((a) => a.price));
      } else {
        // Товара нет ни в одном магазине подмножества — штраф, чтобы
        // оптимизатор предпочитал подмножества с полным покрытием
        const any = Object.values(row).filter(Boolean) as { price: number }[];
        if (any.length > 0) cost += Math.max(...any.map((a) => a.price)) * 1.5;
      }
    }
    cost += opts.extraCostPerStore * Math.max(0, subset.length - 1);
    if (!best || cost < best.cost) best = { cost, subset };
  }

  if (!best) best = { cost: 0, subset: [storeIds[0]] };

  const allocation: AllocationLine[] = items.map((item, idx) => {
    const row = perStore[idx];
    const candidates = best!.subset
      .map((sid) => ({ sid, ...row[sid] }))
      .filter((c) => c.price !== null && c.price !== undefined)
      .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    const chosen = candidates[0];
    if (!chosen) {
      // Нет наличия в выбранных магазинах — берём самый дешёвый из остальных
      const fallback = Object.values(row)
        .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))[0];
      return {
        storeId: fallback ? fallback.storeId : best!.subset[0],
        productName: item.name,
        qty: item.quantity,
        unit: item.unit,
        price: fallback?.price ?? 0,
        isAnalog: fallback?.isAnalog ?? false,
      };
    }
    return {
      storeId: chosen.sid,
      productName: item.name,
      qty: item.quantity,
      unit: item.unit,
      price: chosen.price ?? 0,
      isAnalog: chosen.isAnalog,
    };
  });

  const allocCost = allocation.reduce((s, a) => s + a.price, 0);
  const extraCosts = opts.extraCostPerStore * Math.max(0, best!.subset.length - 1);
  const storesUsed = new Set(allocation.map((a) => a.storeId)).size;

  return {
    allocation,
    totalCost: allocCost + extraCosts,
    storesUsed,
    extraCosts,
  };
}

// ---------------------------------------------------------------------------
// Публичный сервис сравнения (асинхронный — имитирует обращение к API)
// ---------------------------------------------------------------------------

export interface StorePriceProvider {
  id: string;
  mode: 'demo' | 'real';
  compareSingle(items: BasketInputItem[]): Promise<StoreBasket[]>;
  compareSplit(items: BasketInputItem[], opts: SplitOptions): Promise<SplitResult>;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const demoPriceProvider: StorePriceProvider = {
  id: 'demo',
  mode: 'demo',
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
    async compareSingle(items) {
      const res = await fetch(`${endpoint}/compare-single`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) throw new Error(`Магазины: HTTP ${res.status}`);
      return (await res.json()) as StoreBasket[];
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
    .filter((i) => !i.haveAtHome)
    .map((i) => ({ name: i.name, category: i.category, quantity: i.quantity, unit: i.unit }));

  if (mode === 'single') {
    const baskets = await provider.compareSingle(input);
    const bestTotal = Math.min(...baskets.map((b) => b.total));
    return {
      mode: 'single',
      baskets,
      allocation: [],
      totalCost: bestTotal,
      storesUsed: 1,
      extraCosts: 0,
      dataSource: provider.mode,
      savingsVsSingleBest: null,
    };
  }

  const split = await provider.compareSplit(input, splitOpts);
  const singleBaskets = compareSingleStore(input);
  const bestSingle = Math.min(...singleBaskets.map((b) => b.total));
  return {
    mode: 'split',
    baskets: singleBaskets,
    allocation: split.allocation,
    totalCost: split.totalCost,
    storesUsed: split.storesUsed,
    extraCosts: split.extraCosts,
    dataSource: provider.mode,
    savingsVsSingleBest: bestSingle - split.totalCost,
  };
}
