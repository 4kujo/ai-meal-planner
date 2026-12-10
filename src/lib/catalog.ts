// ============ Демо-каталог товаров (упаковки, характеристики, ориентиры цен) ============
// Это ДЕМО-каталог: размеры упаковок и цены — типичные ориентиры розницы РФ,
// а НЕ актуальные данные магазинов. В интерфейсе помечается как «ДЕМО» с датой
// обновления. Для реальных данных предусмотрен StorePriceProvider (см. prices.ts
// и supabase/functions/store-prices) — цены магазинов приходят оттуда.
//
// kind: 'weight' — весовой товар (цена за кг, стоимость = вес × цена/кг);
//       'pack'   — товар в упаковке (цена за упаковку, покупаем целые упаковки
//                  с округлением вверх).

import type { IngredientCategoryId, StoreId } from './types';
import { normalizeName } from './format';
import { unitToGrams } from './nutrition';

export interface CatalogProduct {
  id: string;
  /** Каноническое название (как в рецептах) */
  name: string;
  category: IngredientCategoryId;
  kind: 'weight' | 'pack';
  /** Характеристики: жирность, сорт и т. п. */
  attributes?: string[];
  /** Производитель/марка (без выдуманных брендов) */
  brand?: string;
  /** Размер упаковки (для kind='pack') */
  packSize?: number;
  packUnit?: 'г' | 'мл' | 'шт';
  /** Демо-цена: для weight — ₽/кг, для pack — ₽ за упаковку */
  demoPrice: number;
  aliases?: string[];
}

export const CATALOG: CatalogProduct[] = [
  // ---------- Мясо и птица ----------
  { id: 'beef', name: 'говядина', category: 'meat', kind: 'weight', attributes: ['мякоть', 'охлаждённая'], demoPrice: 649 },
  { id: 'pork', name: 'свинина', category: 'meat', kind: 'weight', attributes: ['шея', 'охлаждённая'], demoPrice: 429 },
  { id: 'lamb', name: 'баранина', category: 'meat', kind: 'weight', attributes: ['лопатка'], demoPrice: 799 },
  { id: 'beef-mince', name: 'фарш говяжий', category: 'meat', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['охлаждённый'], demoPrice: 199 },
  { id: 'pork-mince', name: 'фарш свиной', category: 'meat', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['охлаждённый'], demoPrice: 149 },
  { id: 'mixed-mince', name: 'фарш свино-говяжий', category: 'meat', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['свинина и говядина'], demoPrice: 199, aliases: ['фарш смешанный', 'фарш домашний'] },
  { id: 'bacon', name: 'бекон', category: 'meat', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['варёно-копчёный'], demoPrice: 149 },
  { id: 'ham', name: 'ветчина', category: 'meat', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['варёная'], demoPrice: 189 },
  { id: 'sausage', name: 'колбаса', category: 'meat', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['варёная'], demoPrice: 199, aliases: ['колбаса варёная', 'колбаса копчёная'] },
  { id: 'chicken', name: 'целая курица', category: 'poultry', kind: 'weight', attributes: ['охлаждённая'], demoPrice: 219, aliases: ['курица'] },
  { id: 'chicken-fillet', name: 'куриное филе', category: 'poultry', kind: 'pack', packSize: 700, packUnit: 'г', attributes: ['грудка', 'охлаждённое'], demoPrice: 249, aliases: ['куриная грудка', 'грудка куриная', 'куриные грудки', 'филе куриное'] },
  { id: 'chicken-thigh', name: 'куриные бёдра', category: 'poultry', kind: 'pack', packSize: 800, packUnit: 'г', attributes: ['охлаждённые'], demoPrice: 229 },
  { id: 'chicken-leg', name: 'куриные голени', category: 'poultry', kind: 'pack', packSize: 700, packUnit: 'г', attributes: ['охлаждённые'], demoPrice: 179 },
  { id: 'turkey', name: 'филе индейки', category: 'poultry', kind: 'pack', packSize: 600, packUnit: 'г', attributes: ['грудка', 'охлаждённое'], demoPrice: 329, aliases: ['индейка'] },
  { id: 'duck', name: 'утка', category: 'poultry', kind: 'weight', attributes: ['тушка'], demoPrice: 599 },
  // ---------- Рыба и морепродукты ----------
  { id: 'salmon', name: 'лосось', category: 'fish', kind: 'weight', attributes: ['стейки', 'охлаждённый'], demoPrice: 1299, aliases: ['сёмга', 'семга'] },
  { id: 'trout', name: 'форель', category: 'fish', kind: 'weight', attributes: ['стейки', 'охлаждённая'], demoPrice: 899 },
  { id: 'cod', name: 'треска', category: 'fish', kind: 'weight', attributes: ['филе', 'замороженная'], demoPrice: 449 },
  { id: 'pollock', name: 'минтай', category: 'fish', kind: 'weight', attributes: ['филе', 'замороженный'], demoPrice: 279 },
  { id: 'herring', name: 'сельдь', category: 'fish', kind: 'weight', attributes: ['слабосолёная'], demoPrice: 349, aliases: ['селёдка'] },
  { id: 'mackerel', name: 'скумбрия', category: 'fish', kind: 'weight', attributes: ['свежемороженая'], demoPrice: 329 },
  { id: 'pink-salmon', name: 'горбуша', category: 'fish', kind: 'weight', attributes: ['свежемороженая'], demoPrice: 399 },
  { id: 'tuna', name: 'тунец', category: 'fish', kind: 'weight', attributes: ['стейк', 'замороженный'], demoPrice: 799 },
  { id: 'tuna-can', name: 'тунец консервированный', category: 'fish', kind: 'pack', packSize: 185, packUnit: 'г', attributes: ['в собственном соку', 'банка'], demoPrice: 149 },
  { id: 'shrimp', name: 'креветки', category: 'seafood', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['варёно-мороженые', '70/90'], demoPrice: 449, aliases: ['тигровые креветки'] },
  { id: 'squid', name: 'кальмары', category: 'seafood', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['тушки', 'замороженные'], demoPrice: 279 },
  { id: 'mussels', name: 'мидии', category: 'seafood', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['варёно-мороженые'], demoPrice: 279 },
  // ---------- Овощи ----------
  { id: 'potato', name: 'картофель', category: 'vegetables', kind: 'weight', attributes: ['мытый'], demoPrice: 49 },
  { id: 'onion', name: 'лук репчатый', category: 'vegetables', kind: 'weight', demoPrice: 49, aliases: ['лук'] },
  { id: 'spring-onion', name: 'лук зелёный', category: 'vegetables', kind: 'pack', packSize: 50, packUnit: 'г', attributes: ['пучок'], demoPrice: 35 },
  { id: 'garlic', name: 'чеснок', category: 'vegetables', kind: 'weight', demoPrice: 299 },
  { id: 'carrot', name: 'морковь', category: 'vegetables', kind: 'weight', attributes: ['мытая'], demoPrice: 59 },
  { id: 'beet', name: 'свёкла', category: 'vegetables', kind: 'weight', demoPrice: 49 },
  { id: 'cabbage', name: 'капуста белокочанная', category: 'vegetables', kind: 'weight', demoPrice: 59, aliases: ['капуста'] },
  { id: 'tomato', name: 'помидоры', category: 'vegetables', kind: 'weight', attributes: ['сливовидные'], demoPrice: 199, aliases: ['помидор', 'томаты свежие', 'томат', 'томаты'] },
  { id: 'cucumber', name: 'огурцы', category: 'vegetables', kind: 'weight', attributes: ['гладкие'], demoPrice: 159, aliases: ['огурец'] },
  { id: 'bell-pepper', name: 'перец болгарский', category: 'vegetables', kind: 'weight', attributes: ['красный'], demoPrice: 199, aliases: ['сладкий перец', 'перец сладкий'] },
  { id: 'zucchini', name: 'кабачки', category: 'vegetables', kind: 'weight', demoPrice: 149, aliases: ['кабачок', 'цукини'] },
  { id: 'eggplant', name: 'баклажаны', category: 'vegetables', kind: 'weight', demoPrice: 169, aliases: ['баклажан'] },
  { id: 'pumpkin', name: 'тыква', category: 'vegetables', kind: 'weight', demoPrice: 79 },
  { id: 'ginger', name: 'имбирь', category: 'vegetables', kind: 'weight', attributes: ['корень'], demoPrice: 399 },
  { id: 'broccoli', name: 'брокколи', category: 'vegetables', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['замороженная'], demoPrice: 129 },
  { id: 'cauliflower', name: 'цветная капуста', category: 'vegetables', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['замороженная'], demoPrice: 119 },
  { id: 'mushrooms', name: 'грибы шампиньоны', category: 'vegetables', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['свежие', 'лоток'], demoPrice: 179, aliases: ['шампиньоны', 'грибы'] },
  { id: 'spinach', name: 'шпинат', category: 'vegetables', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['свежий'], demoPrice: 99 },
  { id: 'arugula', name: 'руккола', category: 'vegetables', kind: 'pack', packSize: 125, packUnit: 'г', attributes: ['свежая'], demoPrice: 99 },
  { id: 'lettuce', name: 'салат листовой', category: 'vegetables', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['айсберг'], demoPrice: 99, aliases: ['салат', 'листья салата'] },
  { id: 'peas-can', name: 'зелёный горошек', category: 'vegetables', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['консервированный', 'банка'], demoPrice: 89, aliases: ['горошек'] },
  { id: 'corn-can', name: 'кукуруза консервированная', category: 'vegetables', kind: 'pack', packSize: 340, packUnit: 'г', attributes: ['банка'], demoPrice: 79, aliases: ['кукуруза'] },
  { id: 'green-beans', name: 'зелёная фасоль', category: 'vegetables', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['замороженная'], demoPrice: 119, aliases: ['стручковая фасоль'] },
  // ---------- Фрукты ----------
  { id: 'apple', name: 'яблоки', category: 'fruits', kind: 'weight', attributes: ['сезонные'], demoPrice: 119, aliases: ['яблоко'] },
  { id: 'banana', name: 'бананы', category: 'fruits', kind: 'weight', demoPrice: 129, aliases: ['банан'] },
  { id: 'lemon', name: 'лимоны', category: 'fruits', kind: 'weight', demoPrice: 149, aliases: ['лимон'] },
  { id: 'orange', name: 'апельсины', category: 'fruits', kind: 'weight', demoPrice: 149, aliases: ['апельсин'] },
  { id: 'lime', name: 'лаймы', category: 'fruits', kind: 'weight', demoPrice: 299, aliases: ['лайм'] },
  { id: 'avocado', name: 'авокадо', category: 'fruits', kind: 'weight', attributes: ['хасс', 'поштучно'], demoPrice: 549 },
  { id: 'grapes', name: 'виноград', category: 'fruits', kind: 'weight', attributes: ['без косточек'], demoPrice: 249 },
  { id: 'pomegranate', name: 'гранат', category: 'fruits', kind: 'weight', demoPrice: 249 },
  { id: 'strawberry', name: 'клубника', category: 'fruits', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['лоток'], demoPrice: 179 },
  { id: 'blueberry', name: 'черника', category: 'fruits', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['лоток'], demoPrice: 249 },
  { id: 'raspberry', name: 'малина', category: 'fruits', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['лоток'], demoPrice: 299 },
  { id: 'raisins', name: 'изюм', category: 'fruits', kind: 'pack', packSize: 200, packUnit: 'г', demoPrice: 79 },
  { id: 'apricots-dry', name: 'курага', category: 'fruits', kind: 'pack', packSize: 200, packUnit: 'г', demoPrice: 149 },
  // ---------- Молочные продукты ----------
  { id: 'milk', name: 'молоко', category: 'dairy', kind: 'pack', packSize: 930, packUnit: 'мл', attributes: ['2,5% жирности'], demoPrice: 89, aliases: ['молоко 2.5%'] },
  { id: 'kefir', name: 'кефир', category: 'dairy', kind: 'pack', packSize: 930, packUnit: 'мл', attributes: ['2,5% жирности'], demoPrice: 89 },
  { id: 'ryazhenka', name: 'ряженка', category: 'dairy', kind: 'pack', packSize: 500, packUnit: 'мл', attributes: ['4% жирности'], demoPrice: 69 },
  { id: 'cream', name: 'сливки', category: 'dairy', kind: 'pack', packSize: 200, packUnit: 'мл', attributes: ['20% жирности'], demoPrice: 99, aliases: ['сливки 20%', 'сливки 33%'] },
  { id: 'smetana', name: 'сметана', category: 'dairy', kind: 'pack', packSize: 180, packUnit: 'г', attributes: ['20% жирности'], demoPrice: 79, aliases: ['сметана 20%', 'сметана 15%'] },
  { id: 'tvorog', name: 'творог', category: 'dairy', kind: 'pack', packSize: 180, packUnit: 'г', attributes: ['5% жирности'], demoPrice: 89, aliases: ['творог 5%', 'творог 9%'] },
  { id: 'yogurt', name: 'йогурт натуральный', category: 'dairy', kind: 'pack', packSize: 140, packUnit: 'г', attributes: ['без добавок'], demoPrice: 59, aliases: ['йогурт', 'греческий йогурт'] },
  { id: 'cheese', name: 'сыр твёрдый', category: 'dairy', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['45% жирности'], demoPrice: 169, aliases: ['сыр', 'сыр гауда'] },
  { id: 'parmesan', name: 'пармезан', category: 'dairy', kind: 'pack', packSize: 150, packUnit: 'г', attributes: ['выдержанный', '32% жирности'], demoPrice: 249 },
  { id: 'mozzarella', name: 'сыр моцарелла', category: 'dairy', kind: 'pack', packSize: 125, packUnit: 'г', attributes: ['в рассоле'], demoPrice: 139 },
  { id: 'feta', name: 'сыр фета', category: 'dairy', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['в рассоле'], demoPrice: 179 },
  { id: 'adygea', name: 'сыр адыгейский', category: 'dairy', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['свежий'], demoPrice: 149 },
  { id: 'ricotta', name: 'сыр рикотта', category: 'dairy', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['мягкий'], demoPrice: 199, aliases: ['рикотта'] },
  { id: 'suluguni', name: 'сыр сулугуни', category: 'dairy', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['рассольный'], demoPrice: 189 },
  { id: 'brynza', name: 'брынза', category: 'dairy', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['рассольная'], demoPrice: 149 },
  { id: 'butter', name: 'сливочное масло', category: 'dairy', kind: 'pack', packSize: 180, packUnit: 'г', attributes: ['82,5% жирности'], demoPrice: 199, aliases: ['масло сливочное'] },
  { id: 'condensed-milk', name: 'сгущённое молоко', category: 'dairy', kind: 'pack', packSize: 380, packUnit: 'г', attributes: ['цельное'], demoPrice: 119, aliases: ['сгущенка'] },
  { id: 'eggs', name: 'яйца', category: 'eggs', kind: 'pack', packSize: 10, packUnit: 'шт', attributes: ['категория С0'], demoPrice: 109, aliases: ['яйцо', 'яйца куриные'] },
  // ---------- Крупы и бакалея ----------
  { id: 'rice', name: 'рис', category: 'grains', kind: 'pack', packSize: 900, packUnit: 'г', attributes: ['круглозёрный'], demoPrice: 119, aliases: ['рис белый', 'рис круглозёрный', 'рис жасмин'] },
  { id: 'buckwheat', name: 'гречка', category: 'grains', kind: 'pack', packSize: 800, packUnit: 'г', attributes: ['ядрица'], demoPrice: 99, aliases: ['гречневая крупа'] },
  { id: 'oatmeal', name: 'овсяные хлопья', category: 'grains', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['долгой варки'], demoPrice: 69, aliases: ['овсянка', 'геркулес'] },
  { id: 'millet', name: 'пшено', category: 'grains', kind: 'pack', packSize: 800, packUnit: 'г', demoPrice: 79 },
  { id: 'barley', name: 'перловка', category: 'grains', kind: 'pack', packSize: 800, packUnit: 'г', demoPrice: 69 },
  { id: 'bulgur', name: 'булгур', category: 'grains', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['крупный'], demoPrice: 89 },
  { id: 'quinoa', name: 'киноа', category: 'grains', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['белая'], demoPrice: 199 },
  { id: 'semolina', name: 'манная крупа', category: 'grains', kind: 'pack', packSize: 700, packUnit: 'г', demoPrice: 59, aliases: ['манка'] },
  { id: 'flour', name: 'мука пшеничная', category: 'grains', kind: 'pack', packSize: 1000, packUnit: 'г', attributes: ['высший сорт'], demoPrice: 69, aliases: ['мука'] },
  { id: 'sugar', name: 'сахар', category: 'grains', kind: 'pack', packSize: 1000, packUnit: 'г', attributes: ['белый'], demoPrice: 79, aliases: ['сахар белый'] },
  { id: 'sugar-brown', name: 'сахар коричневый', category: 'grains', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['тростниковый'], demoPrice: 129 },
  { id: 'pasta', name: 'макароны', category: 'grains', kind: 'pack', packSize: 450, packUnit: 'г', attributes: ['перья', 'группа А'], demoPrice: 79 },
  { id: 'spaghetti', name: 'спагетти', category: 'grains', kind: 'pack', packSize: 450, packUnit: 'г', attributes: ['из твёрдых сортов'], demoPrice: 89, aliases: ['паста', 'макароны спагетти', 'пенне'] },
  { id: 'noodles', name: 'лапша', category: 'grains', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['яичная'], demoPrice: 99, aliases: ['лапша яичная', 'лапша удон', 'рисовая лапша'] },
  { id: 'breadcrumbs', name: 'панировочные сухари', category: 'grains', kind: 'pack', packSize: 200, packUnit: 'г', demoPrice: 49, aliases: ['сухари панировочные'] },
  // ---------- Бобовые и орехи ----------
  { id: 'beans-red', name: 'фасоль красная', category: 'legumes', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['консервированная', 'банка'], demoPrice: 99, aliases: ['фасоль', 'фасоль консервированная'] },
  { id: 'beans-white', name: 'фасоль белая', category: 'legumes', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['консервированная', 'банка'], demoPrice: 99 },
  { id: 'chickpeas', name: 'нут', category: 'legumes', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['сушёный'], demoPrice: 129 },
  { id: 'lentils', name: 'чечевица', category: 'legumes', kind: 'pack', packSize: 500, packUnit: 'г', attributes: ['красная', 'колотая'], demoPrice: 99, aliases: ['чечевица красная', 'чечевица зелёная'] },
  { id: 'peas', name: 'горох', category: 'legumes', kind: 'pack', packSize: 800, packUnit: 'г', attributes: ['колотый'], demoPrice: 69, aliases: ['горох сушёный'] },
  { id: 'walnuts', name: 'грецкие орехи', category: 'nuts', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['очищенные'], demoPrice: 249, aliases: ['грецкий орех'] },
  { id: 'almonds', name: 'миндаль', category: 'nuts', kind: 'pack', packSize: 150, packUnit: 'г', attributes: ['жареный'], demoPrice: 199 },
  { id: 'peanuts', name: 'арахис', category: 'nuts', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['жареный'], demoPrice: 99 },
  { id: 'cashew', name: 'кешью', category: 'nuts', kind: 'pack', packSize: 130, packUnit: 'г', attributes: ['жареный'], demoPrice: 189 },
  { id: 'hazelnut', name: 'фундук', category: 'nuts', kind: 'pack', packSize: 150, packUnit: 'г', attributes: ['очищенный'], demoPrice: 189 },
  { id: 'sesame', name: 'кунжут', category: 'nuts', kind: 'pack', packSize: 100, packUnit: 'г', attributes: ['белый'], demoPrice: 49, aliases: ['семена кунжута'] },
  { id: 'sunflower-seeds', name: 'семечки подсолнечника', category: 'nuts', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['очищенные'], demoPrice: 49, aliases: ['семечки'] },
  { id: 'flax', name: 'семена льна', category: 'nuts', kind: 'pack', packSize: 200, packUnit: 'г', demoPrice: 79 },
  // ---------- Специи и приправы ----------
  { id: 'salt', name: 'соль', category: 'spices', kind: 'pack', packSize: 1000, packUnit: 'г', attributes: ['поваренная', 'йодированная'], demoPrice: 29 },
  { id: 'pepper', name: 'перец чёрный молотый', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['молотый'], demoPrice: 35, aliases: ['чёрный перец', 'перец чёрный'] },
  { id: 'paprika', name: 'паприка', category: 'spices', kind: 'pack', packSize: 25, packUnit: 'г', attributes: ['молотая'], demoPrice: 45 },
  { id: 'turmeric', name: 'куркума', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['молотая'], demoPrice: 39 },
  { id: 'coriander', name: 'кориандр молотый', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['молотый'], demoPrice: 39, aliases: ['кориандр'] },
  { id: 'cumin', name: 'зира', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['целая'], demoPrice: 39, aliases: ['кумин'] },
  { id: 'khmeli', name: 'хмели-сунели', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['смесь'], demoPrice: 49 },
  { id: 'utskho', name: 'уцхо-сунели', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['пажитник'], demoPrice: 49 },
  { id: 'bay-leaf', name: 'лавровый лист', category: 'spices', kind: 'pack', packSize: 10, packUnit: 'г', demoPrice: 25 },
  { id: 'oregano', name: 'орегано', category: 'spices', kind: 'pack', packSize: 10, packUnit: 'г', attributes: ['сушёный'], demoPrice: 35 },
  { id: 'cinnamon', name: 'корица', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['молотая'], demoPrice: 49 },
  { id: 'vanilla-sugar', name: 'ванильный сахар', category: 'spices', kind: 'pack', packSize: 8, packUnit: 'г', attributes: ['пакетик'], demoPrice: 19 },
  { id: 'parsley', name: 'петрушка', category: 'spices', kind: 'pack', packSize: 60, packUnit: 'г', attributes: ['свежая', 'пучок'], demoPrice: 35 },
  { id: 'dill', name: 'укроп', category: 'spices', kind: 'pack', packSize: 60, packUnit: 'г', attributes: ['свежий', 'пучок'], demoPrice: 35 },
  { id: 'cilantro', name: 'кинза', category: 'spices', kind: 'pack', packSize: 40, packUnit: 'г', attributes: ['свежая', 'пучок'], demoPrice: 35, aliases: ['кориандр свежий'] },
  { id: 'basil', name: 'базилик свежий', category: 'spices', kind: 'pack', packSize: 30, packUnit: 'г', attributes: ['свежий', 'пучок'], demoPrice: 45, aliases: ['базилик'] },
  { id: 'mint', name: 'мята', category: 'spices', kind: 'pack', packSize: 30, packUnit: 'г', attributes: ['свежая', 'пучок'], demoPrice: 45 },
  { id: 'rosemary', name: 'розмарин', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['свежий'], demoPrice: 45 },
  { id: 'thyme', name: 'тимьян', category: 'spices', kind: 'pack', packSize: 20, packUnit: 'г', attributes: ['свежий'], demoPrice: 45 },
  // ---------- Масла ----------
  { id: 'olive-oil', name: 'оливковое масло', category: 'oils', kind: 'pack', packSize: 500, packUnit: 'мл', attributes: ['extra virgin'], demoPrice: 499 },
  { id: 'sunflower-oil', name: 'подсолнечное масло', category: 'oils', kind: 'pack', packSize: 1000, packUnit: 'мл', attributes: ['рафинированное'], demoPrice: 129, aliases: ['растительное масло'] },
  { id: 'sesame-oil', name: 'кунжутное масло', category: 'oils', kind: 'pack', packSize: 250, packUnit: 'мл', attributes: ['нерафинированное'], demoPrice: 249 },
  // ---------- Соусы и консервы ----------
  { id: 'tomato-paste', name: 'томатная паста', category: 'sauces', kind: 'pack', packSize: 140, packUnit: 'г', attributes: ['банка'], demoPrice: 89 },
  { id: 'ketchup', name: 'кетчуп', category: 'sauces', kind: 'pack', packSize: 350, packUnit: 'г', attributes: ['томатный'], demoPrice: 99 },
  { id: 'mayo', name: 'майонез', category: 'sauces', kind: 'pack', packSize: 380, packUnit: 'г', attributes: ['67% жирности'], demoPrice: 119 },
  { id: 'soy-sauce', name: 'соевый соус', category: 'sauces', kind: 'pack', packSize: 200, packUnit: 'мл', attributes: ['классический'], demoPrice: 89 },
  { id: 'teriyaki', name: 'соус терияки', category: 'sauces', kind: 'pack', packSize: 250, packUnit: 'мл', demoPrice: 149 },
  { id: 'fish-sauce', name: 'рыбный соус', category: 'sauces', kind: 'pack', packSize: 200, packUnit: 'мл', demoPrice: 119 },
  { id: 'coconut-milk', name: 'кокосовое молоко', category: 'sauces', kind: 'pack', packSize: 400, packUnit: 'мл', attributes: ['банка', '17% жирности'], demoPrice: 129, aliases: ['кокосовые сливки'] },
  { id: 'canned-tomatoes', name: 'томаты консервированные', category: 'sauces', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['в собственном соку', 'банка'], demoPrice: 99, aliases: ['помидоры консервированные'] },
  { id: 'honey', name: 'мёд', category: 'sauces', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['цветочный'], demoPrice: 179, aliases: ['мед'] },
  { id: 'mustard', name: 'горчица', category: 'sauces', kind: 'pack', packSize: 140, packUnit: 'г', attributes: ['русская'], demoPrice: 79 },
  { id: 'vinegar', name: 'уксус', category: 'sauces', kind: 'pack', packSize: 500, packUnit: 'мл', attributes: ['столовый 9%'], demoPrice: 59, aliases: ['уксус 9%'] },
  { id: 'horseradish', name: 'хрен', category: 'sauces', kind: 'pack', packSize: 150, packUnit: 'г', attributes: ['столовый'], demoPrice: 79 },
  // ---------- Хлеб и выпечка ----------
  { id: 'bread', name: 'хлеб', category: 'bakery', kind: 'pack', packSize: 400, packUnit: 'г', attributes: ['нарезной', 'пшеничный'], demoPrice: 49, aliases: ['хлеб белый', 'хлеб пшеничный'] },
  { id: 'toast-bread', name: 'хлеб тостовый', category: 'bakery', kind: 'pack', packSize: 250, packUnit: 'г', attributes: ['для тостов'], demoPrice: 59 },
  { id: 'lavash', name: 'лаваш', category: 'bakery', kind: 'pack', packSize: 200, packUnit: 'г', attributes: ['тонкий', '2 шт'], demoPrice: 59, aliases: ['лаваш тонкий'] },
  { id: 'tortilla', name: 'тортилья', category: 'bakery', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['пшеничная', '6 шт'], demoPrice: 99, aliases: ['тортильи'] },
  { id: 'buns', name: 'булочки', category: 'bakery', kind: 'pack', packSize: 350, packUnit: 'г', attributes: ['для бургеров', '6 шт'], demoPrice: 79, aliases: ['булочка', 'булочка для бургеров'] },
  { id: 'baton', name: 'батон', category: 'bakery', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['нарезной'], demoPrice: 45 },
  // ---------- Прочее ----------
  { id: 'chocolate', name: 'шоколад', category: 'other', kind: 'pack', packSize: 90, packUnit: 'г', attributes: ['тёмный 70%', 'плитка'], demoPrice: 99, aliases: ['шоколад тёмный', 'шоколад молочный'] },
  { id: 'cocoa', name: 'какао-порошок', category: 'other', kind: 'pack', packSize: 100, packUnit: 'г', attributes: ['алкализованный'], demoPrice: 129, aliases: ['какао'] },
  { id: 'gelatin', name: 'желатин', category: 'other', kind: 'pack', packSize: 10, packUnit: 'г', attributes: ['быстрорастворимый', 'пакетик'], demoPrice: 25 },
  { id: 'yeast', name: 'дрожжи', category: 'other', kind: 'pack', packSize: 11, packUnit: 'г', attributes: ['сухие', 'пакетик'], demoPrice: 25, aliases: ['дрожжи сухие'] },
  { id: 'baking-powder', name: 'разрыхлитель', category: 'other', kind: 'pack', packSize: 10, packUnit: 'г', attributes: ['пакетик'], demoPrice: 19 },
  { id: 'tofu', name: 'тофу', category: 'other', kind: 'pack', packSize: 300, packUnit: 'г', attributes: ['натуральный'], demoPrice: 129 },
];

/** Фолбэки по категориям для продуктов, которых нет в каталоге (весовые) */
export const CATEGORY_FALLBACK_PRICE: Record<IngredientCategoryId, number> = {
  meat: 549, poultry: 319, fish: 449, seafood: 749, vegetables: 149, fruits: 199, dairy: 299,
  eggs: 239, grains: 119, legumes: 199, nuts: 799, spices: 349, oils: 449, sauces: 349,
  bakery: 199, beverages: 599, other: 399,
};

/** Аналоги: чем заменить, если товара нет в магазине */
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
  'мидии': 'креветки',
  'филе индейки': 'куриное филе',
  'минтай': 'треска',
  'спаржа': 'зелёная фасоль',
  'кленовый сироп': 'мёд',
  'халапеньо': 'перец болгарский',
};

/** Демо-политика наличия: товары, которых нет в магазине */
export const STORE_MISSING: Partial<Record<StoreId, string[]>> = {
  // Чижик — жёсткий дискаунтер с узким ассортиментом
  chizhik: ['пармезан', 'сыр рикотта', 'киноа', 'кунжутное масло', 'рыбный соус', 'соус терияки', 'мидии', 'утка', 'баранина', 'кокосовое молоко'],
  pyaterochka: ['утка'],
  magnit: [],
  lenta: [],
};

/** Демо-политика «нет данных о цене» */
export const STORE_NO_PRICE: Partial<Record<StoreId, string[]>> = {
  chizhik: ['кешью', 'фундук'],
  magnit: ['мидии'],
  pyaterochka: [],
  lenta: [],
};

/** Вариации упаковок по магазинам (демонстрация различий ассортимента) */
export const STORE_PACK_OVERRIDES: Partial<Record<StoreId, Record<string, { packSize?: number; packUnit?: 'г' | 'мл' | 'шт' }>>> = {
  lenta: {
    'молоко': { packSize: 950, packUnit: 'мл' },
    'яйца': { packSize: 15, packUnit: 'шт' },
  },
  chizhik: {
    'макароны': { packSize: 400, packUnit: 'г' },
    'сметана': { packSize: 200, packUnit: 'г' },
  },
};

/** Дата «обновления» демо-каталога (честно показывается в интерфейсе) */
export const DEMO_CATALOG_UPDATED_AT = '2026-12-08T18:00:00+04:00';

const catalogExact = new Map<string,CatalogProduct>();
for(const product of CATALOG) for(const name of [product.name,...(product.aliases??[])]) {
  if(!catalogExact.has(normalizeName(name))) catalogExact.set(normalizeName(name),product);
}
const catalogMatches = new Map<string,CatalogProduct>();
export function findCatalogEntry(name: string, category: IngredientCategoryId): CatalogProduct {
  const n = normalizeName(name);
  const exact=catalogExact.get(n);
  if(exact)return exact;
  const cached=catalogMatches.get(category+'|'+n);
  if(cached)return cached;
  let best: CatalogProduct | null = null;
  for (const p of CATALOG) {
    const pn = normalizeName(p.name);
    if (n.length >= 4 && (n.includes(pn) || pn.includes(n))) {
      if (!best || pn.length > normalizeName(best.name).length) best = p;
    }
    for (const a of p.aliases ?? []) {
      const an = normalizeName(a);
      if (n.length >= 4 && (n.includes(an) || an.includes(n))) {
        if (!best || an.length > normalizeName(best.name).length) best = p;
      }
    }
  }
  if (best) { catalogMatches.set(category+'|'+n,best); return best; }
  const fallback: CatalogProduct = {
    id: `generic-${category}`,
    name,
    category,
    kind: 'weight',
    demoPrice: CATEGORY_FALLBACK_PRICE[category] ?? 399,
  };
  if(catalogMatches.size>500)catalogMatches.clear();
  catalogMatches.set(category+'|'+n,fallback);
  return fallback;
}

/**
 * Строгое (без подстрок) сопоставление с каталогом — только точное совпадение
 * названия или алиаса. Используется для канонизации названий в списке покупок:
 * «куриная грудка» и «куриное филе» объединяются, а «сахар» и «сахарная пудра» — нет.
 */
export function findCatalogEntryExact(name: string, category: IngredientCategoryId): CatalogProduct | null {
  const n = normalizeName(name);
  return catalogExact.get(n) ?? null;
}

/** Размер упаковки товара в конкретном магазине (с учётом вариаций ассортимента) */
export function packSizeInStore(entry: CatalogProduct, storeId: StoreId): { packSize: number; packUnit: 'г' | 'мл' | 'шт' } | null {
  if (entry.kind !== 'pack') return null;
  const override = STORE_PACK_OVERRIDES[storeId]?.[normalizeName(entry.name)];
  return {
    packSize: override?.packSize ?? entry.packSize ?? 1,
    packUnit: override?.packUnit ?? entry.packUnit ?? 'г',
  };
}

/** Переводит количество из списка покупок в базовую меру (г/мл/шт) */
export function toBaseMeasure(
  quantity: number,
  unit: string,
  category: IngredientCategoryId,
  name: string,
): { value: number; unit: 'г' | 'мл' | 'шт' } {
  switch (unit) {
    case 'г':
      return { value: quantity, unit: 'г' };
    case 'кг':
      return { value: quantity * 1000, unit: 'г' };
    case 'мл':
      return { value: quantity, unit: 'мл' };
    case 'л':
      return { value: quantity * 1000, unit: 'мл' };
    case 'шт':
      return { value: quantity, unit: 'шт' };
    case 'ст. л.':
      return { value: quantity * 15, unit: 'мл' };
    case 'ч. л.':
      return { value: quantity * 5, unit: 'мл' };
    case 'зубчик':
      return { value: quantity * 5, unit: 'г' };
    case 'пучок':
      return { value: quantity * 30, unit: 'г' };
    case 'щепотка':
      return { value: quantity * 2, unit: 'г' };
    case 'по вкусу':
      return { value: quantity * 5, unit: 'г' };
    default:
      return { value: unitToGrams(quantity, unit, category, name), unit: 'г' };
  }
}
