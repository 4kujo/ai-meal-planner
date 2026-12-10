// ============ Классификация ингредиентов: основной или опциональный ============
// Правила (детерминированный «ИИ»-классификатор):
//   - опциональными считаются редкие/экзотические продукты, которые сложно
//     найти в обычных российских супермаркетах, которые используются в малых
//     дозах ради аутентичности и у которых есть доступная замена;
//   - количество граммов НЕ является критерием: соль или масло в малом объёме
//     остаются основными товарами;
//   - обычные соусы (соевый, томатная паста, майонез) и специи остаются
//     основными;
//   - опциональный ингредиент НЕ удаляется из рецепта — он лишь выносится в
//     отдельный блок списка покупок.

import type { IngredientCategoryId, Recipe, RecipeIngredient } from './types';
import { unitToGrams } from './nutrition';
import { findCatalogEntry } from './catalog';
import { normalizeName } from './format';

export interface OptionalInfo {
  optional: boolean;
  reason: string;
  analog?: string;
}

interface OptionalRule {
  /** Варианты названий (по нормализованному вхождению) */
  matches: string[];
  reason: string;
  analog?: string;
}

/** Правила для редких/специфических ингредиентов */
export const OPTIONAL_RULES: OptionalRule[] = [
  { matches: ['сакэ', 'sake'], reason: 'редкий алкогольный ингредиент — сложно найти в обычных супермаркетах', analog: 'вино белое сухое' },
  { matches: ['мирин'], reason: 'специфический японский ингредиент, продаётся далеко не везде', analog: 'вино белое сухое' },
  { matches: ['рисовое вино', 'шаосинское вино', 'шаосин'], reason: 'китайское кулинарное вино — редкость для российских магазинов', analog: 'вино белое сухое' },
  { matches: ['устричный соус'], reason: 'редкий соус; без него блюдо сохранит основной вкус', analog: 'соевый соус' },
  { matches: ['рисовый уксус'], reason: 'встречается не во всех магазинах, легко заменяется', analog: 'уксус' },
  { matches: ['мисо-паста', 'паста мисо', 'соевая паста'], reason: 'редкая ферментированная паста', analog: 'соевый соус' },
  { matches: ['лемонграсс', 'лимонная трава', 'лемонграс'], reason: 'экзотическая трава, сложно найти', analog: 'лимоны' },
  { matches: ['каффир', 'кафрский лайм'], reason: 'экзотический ингредиент тайской кухни', analog: 'лаймы' },
  { matches: ['галангал'], reason: 'экзотический корень, сложно найти в России', analog: 'имбирь' },
  { matches: ['харисса'], reason: 'редкая острая паста северной Африки', analog: 'томатная паста' },
  { matches: ['тахини', 'тахинная паста', 'кунжутная паста'], reason: 'редкая паста из кунжута', analog: 'кунжут' },
  { matches: ['чили-паста', 'самбал', 'паста чили'], reason: 'редкая острая паста', analog: 'томатная паста' },
  { matches: ['рыбный соус'], reason: 'специфический соус; используется в малых дозах', analog: 'соевый соус' },
  { matches: ['кацуобуси', 'стружка бонито', 'тунцовая стружка'], reason: 'редкий японский ингредиент', analog: undefined },
  { matches: ['нори', 'вакаме', 'водоросли'], reason: 'специфический японский ингредиент — можно обойтись без него', analog: undefined },
  { matches: ['кимчи'], reason: 'готовое кимчи продаётся не везде', analog: 'капуста белокочанная' },
  { matches: ['гочуджан', 'кочхуджан'], reason: 'редкая корейская паста', analog: 'томатная паста' },
  { matches: ['паста карри'], reason: 'редкая тайская паста', analog: 'куркума' },
  { matches: ['трюфель', 'трюфельное масло'], reason: 'дорогой и редкий деликатес', analog: undefined },
  { matches: ['шафран'], reason: 'самая дорогая специя — заменяется без потери блюда', analog: 'куркума' },
  { matches: ['халапеньо'], reason: 'свежий халапеньо есть не в каждом магазине', analog: 'перец болгарский' },
  { matches: ['кленовый сироп'], reason: 'дорогой импортный продукт', analog: 'мёд' },
  { matches: ['пекан', 'орех пекан'], reason: 'дорогой орех, легко заменяется', analog: 'грецкие орехи' },
  { matches: ['фило тесто', 'тесто фило'], reason: 'продаётся далеко не везде', analog: 'лаваш' },
  { matches: ['спаржа'], reason: 'дорогой сезонный овощ', analog: 'зелёная фасоль' },
  { matches: ['вино красное сухое', 'вино белое сухое', 'красное вино', 'белое вино'], reason: 'алкоголь необязателен — можно заменить бульоном или водой', analog: undefined },
];

const normalizedRules = OPTIONAL_RULES.flatMap(rule=>rule.matches.map(match=>({match:normalizeName(match),rule})));
const recipeSummaries = new WeakMap<object,{title:string;weight:number}>();

/** Классификация ингредиента. Количество не влияет: соль/масло остаются основными. */
export function classifyOptional(
  name: string,
  category: IngredientCategoryId,
  context?: { recipe: Pick<Recipe, 'title' | 'ingredients' | 'steps'>; ingredient: RecipeIngredient },
): OptionalInfo {
  const n = normalizeName(name);
  // Каноническое имя из каталога (для аналогов и стабильности правил)
  const canonical = normalizeName(findCatalogEntry(name, category).name);

  if (context) {
    const { recipe, ingredient } = context;
    if (ingredient.role === 'required') return { optional: false, reason: ingredient.roleReason || 'Основа этого рецепта' };
    if (ingredient.role === 'optional') return { optional: true, reason: ingredient.roleReason || 'Необязательное дополнение по рецепту' };
    let summary=recipeSummaries.get(recipe);
    if(!summary){
      summary={title:normalizeName(recipe.title),weight:recipe.ingredients.reduce((s,i)=>s+unitToGrams(i.quantity,i.unit,i.category,i.name),0)};
      recipeSummaries.set(recipe,summary);
    }
    const title = summary.title;
    const definingWords = n.split(/[^а-яa-z]+/).filter(w=>w.length>=4 && !['соус','масло','паста','белое','красное','сухое','свежий','листья'].includes(w));
    if(definingWords.length && definingWords.every(w=>title.includes(w.slice(0,5)))) return {optional:false,reason:'Этот ингредиент указан в названии блюда'};
    const defining = [
      [/мисо/, /мисо/], [/суши|ролл|онигири/, /нори/], [/кимчи/, /кимчи/],
      [/карри/, /паста карри/], [/хумус|хуммус/, /тахини|кунжут/],
      [/спарж/, /спарж/], [/пекан/, /пекан/], [/винный|вине|вином/, /вино/],
    ];
    if (defining.some(([dish, product]) => dish.test(title) && product.test(n))) {
      return { optional: false, reason: 'Определяет вкус или структуру этого блюда' };
    }
    if (/по желанию|для украшения/.test(n)) return { optional: true, reason: 'Украшение или добавка по желанию' };
    // Unknown importance stays required. A rare ingredient is optional only as a small seasoning.
    const weight = unitToGrams(ingredient.quantity, ingredient.unit, category, name);
    const total = summary.weight;
    if (weight > 60 || weight / Math.max(1, total) > 0.1) {
      return { optional: false, reason: 'Значимая часть состава блюда' };
    }
  }

  for (const {rule,match:mn} of normalizedRules) {
      if (!mn) continue;
      if (n === mn || canonical === mn) {
        return { optional: true, reason: rule.reason, analog: rule.analog };
      }
      // Вариативные названия: «листья каффирского лайма» и т. п.
      if (mn.length >= 5 && (n.includes(mn) || canonical.includes(mn))) {
        return { optional: true, reason: rule.reason, analog: rule.analog };
      }
  }
  return { optional: false, reason: '' };
}
