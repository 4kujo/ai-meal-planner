// ============ Доменные типы AI Meal Planner ============

// ---------- Кухни ----------
export type CuisineId =
  | 'russian'
  | 'italian'
  | 'asian'
  | 'japanese'
  | 'american'
  | 'mediterranean'
  | 'mexican'
  | 'georgian'
  | 'vegetarian'
  | 'pp';

export interface CuisineInfo {
  id: CuisineId;
  label: string;
  emoji: string;
  description: string;
}

export const CUISINES: CuisineInfo[] = [
  { id: 'russian', label: 'Русская кухня', emoji: '🥟', description: 'Борщи, пельмени, блины и сытные блюда' },
  { id: 'italian', label: 'Итальянская', emoji: '🍝', description: 'Паста, пицца, ризотто' },
  { id: 'asian', label: 'Азиатская', emoji: '🍜', description: 'Вок, карри, лапша и рис' },
  { id: 'japanese', label: 'Японская', emoji: '🍣', description: 'Суши, роллы, мисо-супы' },
  { id: 'american', label: 'Американская', emoji: '🍔', description: 'Бургеры, гриль, бранчи' },
  { id: 'mediterranean', label: 'Средиземноморская', emoji: '🫒', description: 'Оливки, рыба, свежие овощи' },
  { id: 'mexican', label: 'Мексиканская', emoji: '🌮', description: 'Тако, буррито, гуакамоле' },
  { id: 'georgian', label: 'Грузинская', emoji: '🫓', description: 'Хачапури, хинкали, лобио' },
  { id: 'vegetarian', label: 'Вегетарианская', emoji: '🥦', description: 'Блюда без мяса и рыбы' },
  { id: 'pp', label: 'ПП', emoji: '🥗', description: 'Полезные и лёгкие блюда' },
];

// ---------- Приёмы пищи ----------
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealSlotInfo {
  id: MealSlot;
  label: string;
  emoji: string;
}

export const MEAL_SLOTS: MealSlotInfo[] = [
  { id: 'breakfast', label: 'Завтрак', emoji: '🍳' },
  { id: 'lunch', label: 'Обед', emoji: '🍲' },
  { id: 'dinner', label: 'Ужин', emoji: '🍽️' },
  { id: 'snack', label: 'Перекус', emoji: '🥗' },
];

// ---------- Категории ингредиентов ----------
export type IngredientCategoryId =
  | 'meat'
  | 'poultry'
  | 'fish'
  | 'seafood'
  | 'vegetables'
  | 'fruits'
  | 'dairy'
  | 'eggs'
  | 'grains'
  | 'legumes'
  | 'nuts'
  | 'spices'
  | 'oils'
  | 'sauces'
  | 'bakery'
  | 'beverages'
  | 'other';

export interface IngredientCategoryInfo {
  id: IngredientCategoryId;
  label: string;
  emoji: string;
}

export const INGREDIENT_CATEGORIES: IngredientCategoryInfo[] = [
  { id: 'meat', label: 'Мясо', emoji: '🥩' },
  { id: 'poultry', label: 'Птица', emoji: '🍗' },
  { id: 'fish', label: 'Рыба', emoji: '🐟' },
  { id: 'seafood', label: 'Морепродукты', emoji: '🦐' },
  { id: 'vegetables', label: 'Овощи', emoji: '🥕' },
  { id: 'fruits', label: 'Фрукты и ягоды', emoji: '🍎' },
  { id: 'dairy', label: 'Молочные продукты', emoji: '🥛' },
  { id: 'eggs', label: 'Яйца', emoji: '🥚' },
  { id: 'grains', label: 'Крупы и макароны', emoji: '🌾' },
  { id: 'legumes', label: 'Бобовые', emoji: '🫘' },
  { id: 'nuts', label: 'Орехи и семена', emoji: '🥜' },
  { id: 'spices', label: 'Специи и приправы', emoji: '🌿' },
  { id: 'oils', label: 'Масла и жиры', emoji: '🫗' },
  { id: 'sauces', label: 'Соусы и консервы', emoji: '🥫' },
  { id: 'bakery', label: 'Хлеб и выпечка', emoji: '🥖' },
  { id: 'beverages', label: 'Напитки', emoji: '🧃' },
  { id: 'other', label: 'Прочее', emoji: '📦' },
];

// ---------- Рецепт ----------
export interface DietFlags {
  highProtein: boolean;
  lowCalorie: boolean;
  lowCarb: boolean;
  lowFat: boolean;
  highFiber: boolean;
  vegetarian: boolean;
  vegan: boolean;
  glutenFree: boolean;
  lactoseFree: boolean;
}

export interface RecipeIngredient {
  role?: 'required' | 'optional';
  roleReason?: string;
  /** Каноническое название продукта (ед. ч., им. падеж) */
  name: string;
  /** Количество в указанных единицах на базовое число порций */
  quantity: number;
  /** г | мл | шт | ст. л. | ч. л. | зубчик | пучок | щепотка | по вкусу */
  unit: string;
  category: IngredientCategoryId;
}

export interface Recipe {
  id: string;
  title: string;
  cuisines: CuisineId[];
  description: string;
  /** URL фотографии (CDN) */
  image: string;
  timeMinutes: number;
  /** 1 — просто, 2 — средне, 3 — сложно */
  difficulty: 1 | 2 | 3;
  /** Базовое число порций, для которого указаны ингредиенты */
  servings: number;
  mealSlots: MealSlot[];
  tags: string[];
  dietFlags: DietFlags;
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface Nutrition {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

// ---------- Настройки визарда ----------
export type DietModeId =
  | 'balanced'
  | 'highProtein'
  | 'lowCalorie'
  | 'lowCarb'
  | 'lowFat'
  | 'highFiber'
  | 'vegetarian'
  | 'vegan'
  | 'glutenFree'
  | 'lactoseFree'
  | 'custom';

export interface WizardSettings {
  cuisines: CuisineId[];
  customTheme: string;
  excludedProducts: string[];
  excludedCategories: IngredientCategoryId[];
  dietMode: DietModeId;
  dailyKcal: number | null;
  macros: { protein: number | null; fat: number | null; carbs: number | null };
  days: number;
  mealsPerDay: number;
  mealSlots: MealSlot[];
  persons: number;
  budget: number | null;
  /** 0 = не важно */
  maxTimeMinutes: number;
  /** 1..3 */
  maxDifficulty: number;
}

export const DEFAULT_SETTINGS: WizardSettings = {
  cuisines: [],
  customTheme: '',
  excludedProducts: [],
  excludedCategories: [],
  dietMode: 'balanced',
  dailyKcal: null,
  macros: { protein: null, fat: null, carbs: null },
  days: 7,
  mealsPerDay: 3,
  mealSlots: ['breakfast', 'lunch', 'dinner'],
  persons: 2,
  budget: null,
  maxTimeMinutes: 45,
  maxDifficulty: 2,
};

export interface DietModeInfo {
  id: DietModeId;
  label: string;
  emoji: string;
  description: string;
}

export const DIET_MODES: DietModeInfo[] = [
  { id: 'balanced', label: 'Сбалансированное', emoji: '⚖️', description: 'Обычное здоровое питание без жёстких ограничений' },
  { id: 'highProtein', label: 'Высокий белок', emoji: '💪', description: 'Акцент на белковых продуктах' },
  { id: 'lowCalorie', label: 'Низкая калорийность', emoji: '🔥', description: 'Лёгкие блюда с дефицитом калорий' },
  { id: 'lowCarb', label: 'Мало углеводов', emoji: '🥑', description: 'Сниженное содержание углеводов' },
  { id: 'lowFat', label: 'Минимум жиров', emoji: '🫒', description: 'Постные и нежирные блюда' },
  { id: 'highFiber', label: 'Больше клетчатки', emoji: '🌾', description: 'Овощи, бобовые и цельнозерновые' },
  { id: 'vegetarian', label: 'Вегетарианское', emoji: '🥦', description: 'Без мяса, птицы и рыбы' },
  { id: 'vegan', label: 'Веганское', emoji: '🌱', description: 'Полностью растительное меню' },
  { id: 'glutenFree', label: 'Без глютена', emoji: '🚫🌾', description: 'Исключаем пшеницу и глютен' },
  { id: 'lactoseFree', label: 'Без лактозы', emoji: '🚫🥛', description: 'Исключаем молочные продукты' },
];

// ---------- План питания ----------
export interface PlanMeal {
  servings?: number;
  locked?: boolean;
  slot: MealSlot;
  recipeId: string;
  /** Замена ингредиента, применённая пользователем */
  swap?: { original: string; replacement: string };
}

export interface PlanDay {
  dayIndex: number;
  date: string; // YYYY-MM-DD
  meals: PlanMeal[];
}

export interface PlanVariant {
  warnings?: string[];
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  strategy: 'balanced' | 'budget' | 'fast';
  source: 'demo' | 'ai';
  days: PlanDay[];
  generatedAt: string;
}

export interface MealPlan {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  settings: WizardSettings;
  variants: PlanVariant[];
  selectedVariantId: string | null;
  status: 'draft' | 'confirmed';
}

// ---------- Список покупок ----------
export interface ShoppingItem {
  sourceKey?: string;
  generatedQuantity?: number;
  quantityOverride?: boolean;
  optionalOverride?: boolean;
  selectedProduct?: MagnitProduct;
  id: string;
  name: string;
  category: IngredientCategoryId;
  quantity: number;
  unit: string;
  /** Уже куплено */
  checked: boolean;
  /** Уже есть дома */
  haveAtHome: boolean;
  manual: boolean;
  recipeRefs: string[];
  note?: string;
  /** Опциональный товар (редкий/некритичный) — не попадает в основную корзину */
  optional?: boolean;
  /** Почему товар опциональный */
  optionalReason?: string;
  /** Предложенный доступный аналог */
  optionalAnalog?: string;
}

export interface MagnitProduct {
  sku: string;
  name: string;
  brand: string;
  url: string;
  price: number | null;
  packSize: number;
  packUnit: 'г' | 'мл' | 'шт';
  kind: 'pack' | 'weight';
  rating: number | null;
  ratingCount?: number;
  reviewCount: number;
  inStock: boolean | null;
  updatedAt: string;
  /** null means the public catalogue did not confirm a store/city. */
  city: string | null;
  storeCode?: string;
  storeAddress?: string;
}

// ---------- Магазины ----------
export type StoreId = 'pyaterochka' | 'magnit' | 'lenta' | 'chizhik';

export interface StoreInfo {
  id: StoreId;
  name: string;
  shortName: string;
  color: string;
  emoji: string;
  tagline: string;
}

export const STORES: StoreInfo[] = [
  { id: 'pyaterochka', name: 'Пятёрочка', shortName: 'Пятёрочка', color: '#2E8B57', emoji: '🛒', tagline: 'Выгодно рядом' },
  { id: 'magnit', name: 'Магнит', shortName: 'Магнит', color: '#E30613', emoji: '🏪', tagline: 'Свежие продукты' },
  { id: 'lenta', name: 'Лента', shortName: 'Лента', color: '#0053A0', emoji: '🛍️', tagline: 'Большой ассортимент' },
  { id: 'chizhik', name: 'Чижик', shortName: 'Чижик', color: '#D9900A', emoji: '🐤', tagline: 'Жёсткий дискаунтер' },
];

export type OfferStatus = 'ok' | 'analog' | 'missing' | 'no-price';

export interface StoreProductOffer {
  /** Исходное название из списка покупок */
  productName: string;
  /** Название товара, фактически найденного в каталоге */
  catalogName: string;
  status: OfferStatus;
  /** Для аналога — название исходного товара, который не нашли */
  analogOf?: string;
  /** Характеристики товара (жирность, сорт, состав…) */
  attributes: string[];
  brand: string | null;
  kind: 'weight' | 'pack';
  /** Требуемое количество из списка покупок */
  neededAmount: number;
  neededUnit: string;
  /** Для упаковочных товаров */
  packSize: number | null;
  packUnit: string | null;
  /** Сколько упаковок нужно купить (округление вверх) */
  packsNeeded: number | null;
  /** Цена одной упаковки, ₽ (для весовых — null) */
  pricePerPack: number | null;
  /** Цена за кг, ₽ (для весовых) */
  pricePerKg: number | null;
  /** Итоговая стоимость покупки, ₽ */
  totalCost: number | null;
}

export interface StoreBasket {
  storeId: StoreId;
  offers: StoreProductOffer[];
  /** Стоимость всех доступных товаров (без отсутствующих и без цены) */
  total: number;
  /** Позиции, которых нет в наличии */
  missingCount: number;
  /** Позиции, для которых нет данных о цене */
  noPriceCount: number;
  /** Все ли позиции можно купить в этом магазине */
  allInStock: boolean;
  /** Экономия относительно лучшей корзины, ₽ (0 у лидера) */
  savingsVsBest: number;
  /** Экономия относительно лучшей корзины, % */
  savingsPercent: number;
  dataSource: 'demo' | 'real';
}

export interface AllocationLine {
  storeId: StoreId;
  productName: string;
  catalogName: string;
  attributes: string[];
  kind: 'weight' | 'pack';
  packsNeeded: number | null;
  packSize: number | null;
  packUnit: string | null;
  neededAmount: number;
  neededUnit: string;
  price: number;
  isAnalog: boolean;
}

export interface ComparisonResult {
  mode: 'single' | 'split';
  baskets: StoreBasket[];
  allocation: AllocationLine[];
  totalCost: number;
  storesUsed: number;
  /** Дополнительные расходы (дорога и т. п.) */
  extraCosts: number;
  dataSource: 'demo' | 'real';
  /** Дата и время, на которые актуальны цены */
  updatedAt: string;
  /** Магазин-лидер (только среди тех, где есть все товары) */
  leaderStoreId: StoreId | null;
  /** Экономия режима «максимальная экономия» против лучшей одной корзины */
  savingsVsSingleBest: number | null;
  savingsPercentVsSingleBest: number | null;
}

// ---------- Профиль и предпочтения ----------
export interface UserProfile {
  magnitStoreCode?: string;
  magnitStoreAddress?: string;
  name: string;
  email: string;
  city: string;
  goal: string;
  avatarEmoji: string;
}

export interface AppPreferences {
  settings: WizardSettings;
  favorites: string[];
  savedExclusions: string[];
  savedExcludedCategories: IngredientCategoryId[];
}

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  email: '',
  city: 'Ульяновск',
  goal: 'Поддерживать форму и питаться вкусно',
  avatarEmoji: '🥑',
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  settings: DEFAULT_SETTINGS,
  favorites: [],
  savedExclusions: [],
  savedExcludedCategories: [],
};
