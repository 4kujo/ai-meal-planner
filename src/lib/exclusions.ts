// ============ Каталог исключаемых продуктов и проверка ограничений ============

import type { IngredientCategoryId, Recipe, WizardSettings } from './types';
import { normalizeName } from './format';

export interface ExcludableProduct {
  name: string;
  category: IngredientCategoryId;
  aliases?: string[];
}

/** Популярные продукты, которые можно исключить из меню */
export const POPULAR_PRODUCTS: ExcludableProduct[] = [
  { name: 'курица', category: 'poultry', aliases: ['куриное филе', 'куриная грудка', 'куриные бёдра', 'куриные голени', 'целая курица', 'куриный бульон'] },
  { name: 'индейка', category: 'poultry', aliases: ['филе индейки', 'грудка индейки'] },
  { name: 'говядина', category: 'meat', aliases: ['телятина', 'стейк', 'ростбиф'] },
  { name: 'свинина', category: 'meat', aliases: ['свиная шея', 'свиная корейка'] },
  { name: 'баранина', category: 'meat', aliases: ['ягнятина'] },
  { name: 'бекон и ветчина', category: 'meat', aliases: ['бекон', 'ветчина', 'панчетта', 'прошутто'] },
  { name: 'колбасные изделия', category: 'meat', aliases: ['колбаса', 'сосиски', 'салями', 'пепперони'] },
  { name: 'рыба', category: 'fish', aliases: ['лосось', 'сёмга', 'тунец', 'треска', 'минтай', 'скумбрия', 'сельдь', 'форель', 'горбуша'] },
  { name: 'креветки', category: 'seafood', aliases: ['тигровые креветки'] },
  { name: 'морепродукты', category: 'seafood', aliases: ['кальмары', 'мидии', 'осьминоги', 'гребешки'] },
  { name: 'яйца', category: 'eggs', aliases: ['яйцо', 'яйца куриные'] },
  { name: 'молоко', category: 'dairy', aliases: [] },
  { name: 'кефир', category: 'dairy', aliases: [] },
  { name: 'сыр', category: 'dairy', aliases: ['пармезан', 'моцарелла', 'фета', 'сыр твёрдый', 'сыр адыгейский', 'рикотта', 'сулугуни', 'брынза'] },
  { name: 'творог', category: 'dairy', aliases: ['творожный сыр'] },
  { name: 'сметана', category: 'dairy', aliases: [] },
  { name: 'сливки', category: 'dairy', aliases: [] },
  { name: 'сливочное масло', category: 'dairy', aliases: ['масло сливочное'] },
  { name: 'йогурт', category: 'dairy', aliases: ['йогурт натуральный', 'греческий йогурт'] },
  { name: 'лук', category: 'vegetables', aliases: ['лук репчатый', 'лук зелёный', 'лук-порей', 'шалот'] },
  { name: 'чеснок', category: 'vegetables', aliases: [] },
  { name: 'помидоры', category: 'vegetables', aliases: ['помидор', 'томаты свежие', 'томаты черри'] },
  { name: 'огурцы', category: 'vegetables', aliases: ['огурец', 'огурец солёный'] },
  { name: 'перец болгарский', category: 'vegetables', aliases: ['сладкий перец', 'перец сладкий'] },
  { name: 'брокколи', category: 'vegetables', aliases: [] },
  { name: 'цветная капуста', category: 'vegetables', aliases: [] },
  { name: 'капуста', category: 'vegetables', aliases: ['капуста белокочанная', 'пекинская капуста', 'квашеная капуста'] },
  { name: 'морковь', category: 'vegetables', aliases: [] },
  { name: 'картофель', category: 'vegetables', aliases: ['батат'] },
  { name: 'баклажаны', category: 'vegetables', aliases: ['баклажан'] },
  { name: 'кабачки', category: 'vegetables', aliases: ['кабачок', 'цукини'] },
  { name: 'грибы', category: 'vegetables', aliases: ['шампиньоны', 'вешенки', 'белые грибы'] },
  { name: 'свёкла', category: 'vegetables', aliases: [] },
  { name: 'шпинат', category: 'vegetables', aliases: [] },
  { name: 'авокадо', category: 'fruits', aliases: [] },
  { name: 'бананы', category: 'fruits', aliases: ['банан'] },
  { name: 'яблоки', category: 'fruits', aliases: ['яблоко'] },
  { name: 'цитрусовые', category: 'fruits', aliases: ['лимоны', 'лимон', 'апельсины', 'апельсин', 'лаймы', 'лайм', 'грейпфрут'] },
  { name: 'ягоды', category: 'fruits', aliases: ['клубника', 'малина', 'черника', 'вишня', 'клюква'] },
  { name: 'рис', category: 'grains', aliases: ['рис белый', 'рис басмати', 'рис жасмин'] },
  { name: 'макароны и паста', category: 'grains', aliases: ['спагетти', 'пенне', 'лапша', 'макароны'] },
  { name: 'гречка', category: 'grains', aliases: ['гречневая крупа'] },
  { name: 'овсянка', category: 'grains', aliases: ['овсяные хлопья', 'геркулес'] },
  { name: 'хлеб и выпечка', category: 'bakery', aliases: ['хлеб', 'тосты', 'хлеб тостовый', 'лаваш', 'тортилья', 'булочки', 'батон'] },
  { name: 'мука', category: 'grains', aliases: ['мука пшеничная'] },
  { name: 'бобовые', category: 'legumes', aliases: ['фасоль', 'фасоль красная', 'фасоль белая', 'нут', 'чечевица', 'горох'] },
  { name: 'орехи', category: 'nuts', aliases: ['грецкие орехи', 'грецкий орех', 'миндаль', 'кешью', 'фундук', 'пекан'] },
  { name: 'арахис', category: 'nuts', aliases: ['арахисовая паста'] },
  { name: 'кунжут', category: 'nuts', aliases: ['семена кунжута'] },
  { name: 'соя и тофу', category: 'legumes', aliases: ['тофу', 'соя', 'эдамаме'] },
  { name: 'кинза', category: 'spices', aliases: ['кориандр свежий'] },
  { name: 'петрушка и укроп', category: 'spices', aliases: ['петрушка', 'укроп'] },
  { name: 'базилик', category: 'spices', aliases: ['базилик свежий'] },
  { name: 'острый перец', category: 'spices', aliases: ['чили', 'халапеньо', 'перец чили', 'красный перец молотый'] },
  { name: 'имбирь', category: 'spices', aliases: [] },
  { name: 'мёд', category: 'sauces', aliases: ['мед'] },
  { name: 'майонез', category: 'sauces', aliases: [] },
  { name: 'кетчуп и томатная паста', category: 'sauces', aliases: ['кетчуп', 'томатная паста'] },
  { name: 'горчица', category: 'sauces', aliases: [] },
  { name: 'кокос', category: 'sauces', aliases: ['кокосовое молоко', 'кокосовая стружка'] },
  { name: 'шоколад и какао', category: 'other', aliases: ['шоколад', 'какао-порошок'] },
  { name: 'алкоголь', category: 'beverages', aliases: ['вино', 'вино красное сухое', 'пиво'] },
  { name: 'сахар', category: 'grains', aliases: ['сахар коричневый', 'сахарная пудра'] },
];

/** Быстрые «группы аллергенов» */
export const ALLERGEN_SHORTCUTS: { name: string; emoji: string; productNames: string[] }[] = [
  { name: 'Глютен', emoji: '🌾', productNames: ['мука', 'макароны и паста', 'хлеб и выпечка'] },
  { name: 'Лактоза', emoji: '🥛', productNames: ['молоко', 'кефир', 'сыр', 'творог', 'сметана', 'сливки', 'сливочное масло', 'йогурт'] },
  { name: 'Яйца', emoji: '🥚', productNames: ['яйца'] },
  { name: 'Рыба и морепродукты', emoji: '🐟', productNames: ['рыба', 'креветки', 'морепродукты'] },
  { name: 'Орехи', emoji: '🥜', productNames: ['орехи', 'арахис', 'кунжут'] },
  { name: 'Соя', emoji: '🌱', productNames: ['соя и тофу'] },
];

export function searchProducts(query: string): ExcludableProduct[] {
  const q = normalizeName(query);
  if (!q) return POPULAR_PRODUCTS;
  return POPULAR_PRODUCTS.filter((p) => {
    if (normalizeName(p.name).includes(q)) return true;
    return (p.aliases ?? []).some((a) => normalizeName(a).includes(q));
  });
}

export function findProduct(name: string): ExcludableProduct | undefined {
  const n = normalizeName(name);
  return POPULAR_PRODUCTS.find((p) => normalizeName(p.name) === n);
}

/** Обрезает типичные окончания прилагательных для сравнения основ */
function stemOf(s: string): string {
  return s
    .replace(/ый$|ий$|ой$|ое$|ая$|яя$|ие$|ые$|ий$/g, '')
    .replace(/а$|я$|ы$|и$|о$|е$/, '');
}

/** Совпадает ли название ингредиента с исключаемым продуктом */
export function ingredientMatchesProduct(ingredientName: string, product: ExcludableProduct): boolean {
  const ing = normalizeName(ingredientName);
  const candidates = [product.name, ...(product.aliases ?? [])];
  for (const c of candidates) {
    const cn = normalizeName(c);
    if (!cn || cn.length < 3) continue;
    if (ing === cn) return true;
    if (ing.length >= 4 && cn.length >= 4 && (ing.includes(cn) || cn.includes(ing))) return true;
    const ingStem = stemOf(ing);
    const cStem = stemOf(cn);
    if (ingStem.length >= 5 && cStem.length >= 5 && (ingStem === cStem || ingStem.includes(cStem) || cStem.includes(ingStem))) return true;
  }
  return false;
}

export interface ExclusionViolation {
  ingredient: string;
  product: string;
  category: boolean;
}

/** Проверяет ингредиенты рецепта на исключения */
export function recipeViolations(
  recipe: Recipe,
  excludedProducts: string[],
  excludedCategories: IngredientCategoryId[],
): ExclusionViolation[] {
  const violations: ExclusionViolation[] = [];
  const products = POPULAR_PRODUCTS.filter((p) => excludedProducts.some((e) => normalizeName(e) === normalizeName(p.name)));
  for (const ing of recipe.ingredients) {
    if (excludedCategories.includes(ing.category)) {
      violations.push({ ingredient: ing.name, product: '', category: true });
      continue;
    }
    for (const p of products) {
      if (ingredientMatchesProduct(ing.name, p)) {
        violations.push({ ingredient: ing.name, product: p.name, category: false });
        break;
      }
    }
  }
  return violations;
}

export function isProductExcluded(
  ingredientName: string,
  category: IngredientCategoryId,
  excludedProducts: string[],
  excludedCategories: IngredientCategoryId[],
): boolean {
  if (excludedCategories.includes(category)) return true;
  const products = POPULAR_PRODUCTS.filter((p) => excludedProducts.some((e) => normalizeName(e) === normalizeName(p.name)));
  return products.some((p) => ingredientMatchesProduct(ingredientName, p));
}

/** Человекочитаемое описание, почему рецепт не подходит */
export function describeViolation(v: ExclusionViolation): string {
  if (v.category) return `содержит категорию, которую вы исключили (${v.ingredient})`;
  return `содержит исключённый продукт: ${v.product}`;
}
