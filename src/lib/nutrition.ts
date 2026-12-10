// ============ Оценка питательности (КБЖУ на 100 г продукта) ============
// Значения — справочные (РФ, усреднённые). Все расчёты в приложении помечаются как «оценка».

import type { DietFlags, IngredientCategoryId, Nutrition, Recipe } from './types';
import { normalizeName } from './format';

export interface FoodEntry {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
  aliases?: string[];
}

/** КБЖУ на 100 г/мл продукта */
export const FOODS: Record<string, FoodEntry> = {
  // Мясо
  'говядина': { kcal: 250, protein: 18.9, fat: 19.4, carbs: 0, fiber: 0, aliases: ['говяжья вырезка', 'телятина'] },
  'свинина': { kcal: 259, protein: 16, fat: 21.6, carbs: 0, fiber: 0, aliases: ['свиная шея', 'свиная корейка'] },
  'баранина': { kcal: 209, protein: 15.6, fat: 16.3, carbs: 0, fiber: 0 },
  'фарш говяжий': { kcal: 254, protein: 17.2, fat: 20, carbs: 0, fiber: 0 },
  'фарш свиной': { kcal: 263, protein: 16.9, fat: 21.2, carbs: 0, fiber: 0, aliases: ['фарш свино-говяжий', 'фарш мясной'] },
  'бекон': { kcal: 417, protein: 12.6, fat: 42, carbs: 1.4, fiber: 0 },
  'ветчина': { kcal: 270, protein: 14, fat: 24, carbs: 0.5, fiber: 0 },
  'колбаса': { kcal: 300, protein: 12, fat: 26, carbs: 2, fiber: 0, aliases: ['колбаса копчёная', 'колбаса варёная'] },
  // Птица
  'куриное филе': { kcal: 113, protein: 23.6, fat: 1.9, carbs: 0.4, fiber: 0, aliases: ['куриная грудка', 'грудка куриная', 'куриные грудки'] },
  'куриные бёдра': { kcal: 180, protein: 18, fat: 11, carbs: 0, fiber: 0, aliases: ['куриное бедро'] },
  'куриные голени': { kcal: 158, protein: 17, fat: 9.8, carbs: 0, fiber: 0 },
  'целая курица': { kcal: 190, protein: 16, fat: 14, carbs: 0, fiber: 0, aliases: ['курица'] },
  'филе индейки': { kcal: 115, protein: 25, fat: 1.7, carbs: 0, fiber: 0, aliases: ['индейка'] },
  'утка': { kcal: 308, protein: 13.5, fat: 28.4, carbs: 0, fiber: 0 },
  // Рыба
  'лосось': { kcal: 208, protein: 20, fat: 13, carbs: 0, fiber: 0, aliases: ['сёмга', 'семга', 'филе лосося'] },
  'тунец': { kcal: 132, protein: 28, fat: 1, carbs: 0, fiber: 0, aliases: ['стейк тунца'] },
  'тунец консервированный': { kcal: 116, protein: 25.5, fat: 0.8, carbs: 0, fiber: 0 },
  'треска': { kcal: 82, protein: 17.8, fat: 0.7, carbs: 0, fiber: 0, aliases: ['филе трески'] },
  'минтай': { kcal: 72, protein: 16, fat: 0.9, carbs: 0, fiber: 0 },
  'скумбрия': { kcal: 262, protein: 18.7, fat: 20.9, carbs: 0, fiber: 0 },
  'сельдь': { kcal: 246, protein: 17.7, fat: 19.5, carbs: 0, fiber: 0, aliases: ['селёдка'] },
  'форель': { kcal: 141, protein: 19.2, fat: 6.2, carbs: 0, fiber: 0 },
  'горбуша': { kcal: 147, protein: 20.5, fat: 6.5, carbs: 0, fiber: 0 },
  // Морепродукты
  'креветки': { kcal: 90, protein: 18.3, fat: 1.1, carbs: 0.5, fiber: 0, aliases: ['тигровые креветки'] },
  'кальмары': { kcal: 92, protein: 18, fat: 1.4, carbs: 2, fiber: 0 },
  'мидии': { kcal: 86, protein: 11.9, fat: 2.2, carbs: 3.7, fiber: 0 },
  // Овощи
  'картофель': { kcal: 77, protein: 2, fat: 0.4, carbs: 16.3, fiber: 1.4 },
  'лук репчатый': { kcal: 40, protein: 1.1, fat: 0.1, carbs: 9.3, fiber: 1.7, aliases: ['лук'] },
  'лук зелёный': { kcal: 32, protein: 1.8, fat: 0.2, carbs: 5.7, fiber: 2.6 },
  'чеснок': { kcal: 149, protein: 6.4, fat: 0.5, carbs: 33, fiber: 2.1 },
  'морковь': { kcal: 41, protein: 0.9, fat: 0.2, carbs: 9.6, fiber: 2.8 },
  'помидоры': { kcal: 24, protein: 1.1, fat: 0.2, carbs: 3.9, fiber: 1.2, aliases: ['помидор', 'томаты свежие', 'томат'] },
  'огурцы': { kcal: 15, protein: 0.8, fat: 0.1, carbs: 3, fiber: 0.5, aliases: ['огурец'] },
  'перец болгарский': { kcal: 31, protein: 1, fat: 0.3, carbs: 6, fiber: 2.1, aliases: ['сладкий перец', 'болгарский перец', 'перец сладкий'] },
  'капуста белокочанная': { kcal: 25, protein: 1.3, fat: 0.1, carbs: 5.8, fiber: 2.5, aliases: ['капуста'] },
  'брокколи': { kcal: 34, protein: 2.8, fat: 0.4, carbs: 7, fiber: 2.6 },
  'цветная капуста': { kcal: 25, protein: 1.9, fat: 0.3, carbs: 5, fiber: 2 },
  'кабачки': { kcal: 17, protein: 1.2, fat: 0.3, carbs: 3.1, fiber: 1, aliases: ['кабачок', 'цукини'] },
  'баклажаны': { kcal: 24, protein: 1, fat: 0.2, carbs: 5.9, fiber: 3, aliases: ['баклажан'] },
  'шпинат': { kcal: 23, protein: 2.9, fat: 0.4, carbs: 3.6, fiber: 2.2 },
  'руккола': { kcal: 25, protein: 2.6, fat: 0.7, carbs: 3.7, fiber: 1.6 },
  'салат листовой': { kcal: 15, protein: 1.4, fat: 0.2, carbs: 2.9, fiber: 1.3, aliases: ['салат', 'листья салата', 'салат айсберг', 'латук'] },
  'грибы шампиньоны': { kcal: 27, protein: 3.1, fat: 0.5, carbs: 2.6, fiber: 1.3, aliases: ['шампиньоны', 'грибы'] },
  'кукуруза консервированная': { kcal: 58, protein: 2.2, fat: 0.4, carbs: 11.2, fiber: 0.5, aliases: ['кукуруза'] },
  'свёкла': { kcal: 43, protein: 1.6, fat: 0.2, carbs: 9.6, fiber: 2.8 },
  'тыква': { kcal: 26, protein: 1, fat: 0.1, carbs: 6.5, fiber: 0.5 },
  'зелёный горошек': { kcal: 81, protein: 5.4, fat: 0.4, carbs: 14.5, fiber: 5.1, aliases: ['горошек'] },
  'зелёная фасоль': { kcal: 31, protein: 1.8, fat: 0.2, carbs: 7, fiber: 3.4, aliases: ['стручковая фасоль', 'спаржевая фасоль'] },
  'имбирь': { kcal: 80, protein: 1.8, fat: 0.8, carbs: 17.8, fiber: 2 },
  'сельдерей': { kcal: 16, protein: 0.7, fat: 0.2, carbs: 3, fiber: 1.6 },
  'редис': { kcal: 16, protein: 0.7, fat: 0.1, carbs: 3.4, fiber: 1.6 },
  'батат': { kcal: 86, protein: 1.6, fat: 0.1, carbs: 20, fiber: 3 },
  'пекинская капуста': { kcal: 16, protein: 1.2, fat: 0.2, carbs: 2.2, fiber: 1.2 },
  'спаржа': { kcal: 20, protein: 2.2, fat: 0.1, carbs: 3.9, fiber: 2.1 },
  // Фрукты
  'лимоны': { kcal: 29, protein: 1.1, fat: 0.3, carbs: 9.3, fiber: 2.8, aliases: ['лимон', 'цедра лимона', 'лимонный сок'] },
  'лаймы': { kcal: 30, protein: 0.7, fat: 0.2, carbs: 10.5, fiber: 2.8, aliases: ['лайм', 'сок лайма'] },
  'апельсины': { kcal: 47, protein: 0.9, fat: 0.1, carbs: 11.8, fiber: 2.4, aliases: ['апельсин'] },
  'яблоки': { kcal: 52, protein: 0.3, fat: 0.2, carbs: 13.8, fiber: 2.4, aliases: ['яблоко'] },
  'бананы': { kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8, fiber: 2.6, aliases: ['банан'] },
  'авокадо': { kcal: 160, protein: 2, fat: 14.7, carbs: 8.5, fiber: 6.7 },
  'клубника': { kcal: 33, protein: 0.7, fat: 0.3, carbs: 7.7, fiber: 2 },
  'виноград': { kcal: 69, protein: 0.7, fat: 0.2, carbs: 18.1, fiber: 0.9 },
  'гранат': { kcal: 83, protein: 1.7, fat: 1.2, carbs: 18.7, fiber: 4 },
  'черника': { kcal: 57, protein: 0.7, fat: 0.3, carbs: 14.5, fiber: 2.4 },
  'малина': { kcal: 52, protein: 1.2, fat: 0.7, carbs: 11.9, fiber: 6.5 },
  'изюм': { kcal: 299, protein: 3.1, fat: 0.5, carbs: 79, fiber: 3.7 },
  'курага': { kcal: 241, protein: 5.2, fat: 0.3, carbs: 63, fiber: 7.3 },
  // Молочные продукты
  'молоко': { kcal: 60, protein: 3.2, fat: 3.2, carbs: 4.7, fiber: 0, aliases: ['молоко 2.5%', 'молоко 3.2%'] },
  'кефир': { kcal: 56, protein: 3, fat: 3.2, carbs: 4, fiber: 0 },
  'сметана': { kcal: 206, protein: 2.6, fat: 20, carbs: 3.6, fiber: 0, aliases: ['сметана 20%', 'сметана 15%'] },
  'творог': { kcal: 121, protein: 17, fat: 5, carbs: 3, fiber: 0, aliases: ['творог 5%', 'творог 9%'] },
  'йогурт натуральный': { kcal: 60, protein: 4, fat: 2.5, carbs: 5, fiber: 0, aliases: ['йогурт', 'греческий йогурт'] },
  'сыр твёрдый': { kcal: 356, protein: 25, fat: 28, carbs: 1, fiber: 0, aliases: ['сыр', 'сыр гауда', 'сыр чеддер'] },
  'сыр моцарелла': { kcal: 280, protein: 21, fat: 20, carbs: 2, fiber: 0 },
  'сыр фета': { kcal: 264, protein: 14, fat: 21, carbs: 4, fiber: 0 },
  'сыр адыгейский': { kcal: 240, protein: 18.5, fat: 14, carbs: 1.5, fiber: 0 },
  'пармезан': { kcal: 431, protein: 38, fat: 29, carbs: 4, fiber: 0 },
  'сливки': { kcal: 292, protein: 2.6, fat: 30, carbs: 3.5, fiber: 0, aliases: ['сливки 20%', 'сливки 33%'] },
  'сливочное масло': { kcal: 748, protein: 0.7, fat: 82.5, carbs: 0.9, fiber: 0, aliases: ['масло сливочное'] },
  'сгущённое молоко': { kcal: 321, protein: 7.2, fat: 8.5, carbs: 55, fiber: 0, aliases: ['сгущенка'] },
  'ряженка': { kcal: 62, protein: 3, fat: 3.5, carbs: 4.5, fiber: 0 },
  'брынза': { kcal: 260, protein: 17, fat: 20, carbs: 1, fiber: 0 },
  // Яйца
  'яйца': { kcal: 155, protein: 12.7, fat: 11, carbs: 1.1, fiber: 0, aliases: ['яйцо', 'яйца куриные', 'куриное яйцо'] },
  // Крупы и бакалея
  'рис': { kcal: 344, protein: 7, fat: 1, carbs: 77, fiber: 1, aliases: ['рис белый', 'рис длиннозёрный', 'рис круглозёрный', 'рис жасмин', 'рис басмати'] },
  'гречка': { kcal: 343, protein: 13.3, fat: 3.4, carbs: 61.5, fiber: 10, aliases: ['гречневая крупа'] },
  'овсяные хлопья': { kcal: 368, protein: 13.2, fat: 7, carbs: 58, fiber: 10, aliases: ['овсянка', 'геркулес'] },
  'спагетти': { kcal: 350, protein: 11, fat: 1.5, carbs: 70, fiber: 2.5, aliases: ['паста', 'макароны спагетти', 'лингвини', 'пенне', 'феттучини'] },
  'макароны': { kcal: 350, protein: 10.4, fat: 1.1, carbs: 71.5, fiber: 1.8 },
  'мука пшеничная': { kcal: 334, protein: 10.3, fat: 1, carbs: 70, fiber: 3.5, aliases: ['мука'] },
  'сахар': { kcal: 399, protein: 0, fat: 0, carbs: 99.8, fiber: 0, aliases: ['сахар белый', 'сахарный песок'] },
  'сахар коричневый': { kcal: 380, protein: 0, fat: 0, carbs: 97, fiber: 0 },
  'пшено': { kcal: 348, protein: 11.5, fat: 3.3, carbs: 69.3, fiber: 3.6 },
  'перловка': { kcal: 352, protein: 9.9, fat: 1.2, carbs: 74, fiber: 15.6 },
  'булгур': { kcal: 342, protein: 12.3, fat: 1.3, carbs: 76, fiber: 12.5 },
  'киноа': { kcal: 368, protein: 14.1, fat: 6.1, carbs: 64, fiber: 7 },
  'панировочные сухари': { kcal: 395, protein: 13.4, fat: 5.3, carbs: 72, fiber: 4.5, aliases: ['сухари панировочные'] },
  'лапша': { kcal: 350, protein: 10, fat: 2, carbs: 70, fiber: 2, aliases: ['лапша яичная', 'лапша удон', 'рисовая лапша', 'стеклянная лапша', 'соба'] },
  'манная крупа': { kcal: 360, protein: 10.3, fat: 1, carbs: 73, fiber: 3.7, aliases: ['манка'] },
  // Бобовые
  'фасоль красная': { kcal: 298, protein: 21, fat: 1.5, carbs: 52, fiber: 15, aliases: ['фасоль', 'фасоль консервированная'] },
  'фасоль белая': { kcal: 305, protein: 21, fat: 1.6, carbs: 55, fiber: 15 },
  'нут': { kcal: 364, protein: 19.3, fat: 6, carbs: 61, fiber: 17 },
  'чечевица': { kcal: 352, protein: 24, fat: 1.1, carbs: 63, fiber: 11, aliases: ['чечевица красная', 'чечевица зелёная'] },
  'горох': { kcal: 298, protein: 20.5, fat: 2, carbs: 49, fiber: 11, aliases: ['горох сушёный', 'горох колотый'] },
  // Орехи и семена
  'грецкие орехи': { kcal: 654, protein: 15.2, fat: 65.2, carbs: 13.7, fiber: 6.7, aliases: ['грецкий орех'] },
  'миндаль': { kcal: 579, protein: 21.2, fat: 49.9, carbs: 21.6, fiber: 12.5 },
  'арахис': { kcal: 567, protein: 25.8, fat: 49.2, carbs: 16.1, fiber: 8.5, aliases: ['арахисовая паста'] },
  'кешью': { kcal: 553, protein: 18.2, fat: 43.9, carbs: 30.2, fiber: 3.3 },
  'кунжут': { kcal: 573, protein: 17.7, fat: 49.7, carbs: 23.4, fiber: 11.8, aliases: ['семена кунжута', 'кунжутное семя'] },
  'семечки подсолнечника': { kcal: 584, protein: 20.7, fat: 51.5, carbs: 20, fiber: 8.6, aliases: ['семечки'] },
  'фундук': { kcal: 628, protein: 15, fat: 60.8, carbs: 16.7, fiber: 9.7 },
  'семена льна': { kcal: 534, protein: 18.3, fat: 42.2, carbs: 28.9, fiber: 27.3, aliases: ['лён'] },
  // Специи и травы
  'соль': { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 },
  'перец чёрный молотый': { kcal: 251, protein: 10.4, fat: 3.3, carbs: 64, fiber: 25, aliases: ['чёрный перец', 'перец чёрный'] },
  'паприка': { kcal: 282, protein: 14.1, fat: 12.9, carbs: 54, fiber: 34.9 },
  'куркума': { kcal: 312, protein: 9.7, fat: 3.3, carbs: 67, fiber: 22.7 },
  'кориандр молотый': { kcal: 298, protein: 12.4, fat: 17.8, carbs: 55, fiber: 41.9, aliases: ['кориандр'] },
  'зира': { kcal: 375, protein: 17.8, fat: 22.3, carbs: 44, fiber: 10.5, aliases: ['кумин'] },
  'хмели-сунели': { kcal: 300, protein: 11, fat: 8, carbs: 45, fiber: 20 },
  'уцхо-сунели': { kcal: 300, protein: 11, fat: 8, carbs: 45, fiber: 20 },
  'лавровый лист': { kcal: 313, protein: 7.6, fat: 8.4, carbs: 75, fiber: 26.3 },
  'орегано': { kcal: 265, protein: 9, fat: 4.3, carbs: 68.9, fiber: 42.5 },
  'корица': { kcal: 247, protein: 4, fat: 1.2, carbs: 80.6, fiber: 53.1 },
  'ванильный сахар': { kcal: 398, protein: 0, fat: 0, carbs: 99, fiber: 0 },
  'петрушка': { kcal: 36, protein: 3, fat: 0.8, carbs: 6.3, fiber: 3.3 },
  'укроп': { kcal: 43, protein: 3.5, fat: 1.1, carbs: 7, fiber: 2.8 },
  'кинза': { kcal: 23, protein: 2.1, fat: 0.5, carbs: 3.7, fiber: 2.8, aliases: ['кориандр свежий'] },
  'базилик свежий': { kcal: 23, protein: 3.2, fat: 0.6, carbs: 2.7, fiber: 1.6, aliases: ['базилик'] },
  'мята': { kcal: 70, protein: 3.8, fat: 0.9, carbs: 14.9, fiber: 8 },
  'розмарин': { kcal: 131, protein: 3.3, fat: 5.9, carbs: 20.7, fiber: 14.1 },
  'тимьян': { kcal: 101, protein: 5.6, fat: 1.7, carbs: 24.5, fiber: 14 },
  // Масла
  'оливковое масло': { kcal: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 },
  'подсолнечное масло': { kcal: 884, protein: 0, fat: 99.9, carbs: 0, fiber: 0, aliases: ['растительное масло'] },
  'кунжутное масло': { kcal: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 },
  // Соусы и консервы
  'томатная паста': { kcal: 82, protein: 4.4, fat: 0.5, carbs: 15, fiber: 1.9 },
  'кетчуп': { kcal: 112, protein: 1.8, fat: 0.4, carbs: 24, fiber: 0.6 },
  'майонез': { kcal: 620, protein: 2, fat: 62, carbs: 5, fiber: 0 },
  'соевый соус': { kcal: 53, protein: 8.1, fat: 0.6, carbs: 4.9, fiber: 0.8 },
  'мёд': { kcal: 304, protein: 0.3, fat: 0, carbs: 82.4, fiber: 0.2, aliases: ['мед'] },
  'горчица': { kcal: 162, protein: 5.7, fat: 10.8, carbs: 10.2, fiber: 1 },
  'уксус': { kcal: 18, protein: 0, fat: 0, carbs: 0.9, fiber: 0, aliases: ['уксус 9%', 'уксус винный', 'уксус яблочный'] },
  'соус терияки': { kcal: 89, protein: 5.9, fat: 0, carbs: 15.6, fiber: 0 },
  'рыбный соус': { kcal: 35, protein: 5.1, fat: 0, carbs: 3.6, fiber: 0 },
  'кокосовое молоко': { kcal: 230, protein: 2.3, fat: 23.8, carbs: 5.5, fiber: 2.2, aliases: ['кокосовые сливки'] },
  'томаты консервированные': { kcal: 23, protein: 1.1, fat: 0.2, carbs: 4, fiber: 1.2, aliases: ['томаты в собственном соку', 'помидоры консервированные'] },
  'хрен': { kcal: 56, protein: 3.2, fat: 0.4, carbs: 11, fiber: 4 },
  'вустерский соус': { kcal: 78, protein: 0, fat: 0, carbs: 19, fiber: 0 },
  'кленовый сироп': { kcal: 260, protein: 0, fat: 0, carbs: 67, fiber: 0 },
  'соевая паста': { kcal: 190, protein: 10, fat: 6, carbs: 25, fiber: 5, aliases: ['мисо-паста', 'паста мисо'] },
  // Выпечка
  'хлеб': { kcal: 265, protein: 9, fat: 3, carbs: 49, fiber: 2.7, aliases: ['хлеб белый', 'хлеб пшеничный'] },
  'хлеб тостовый': { kcal: 270, protein: 8, fat: 3.5, carbs: 50, fiber: 2.4 },
  'лаваш': { kcal: 275, protein: 9, fat: 1.2, carbs: 55, fiber: 1.8, aliases: ['лаваш тонкий'] },
  'тортилья': { kcal: 300, protein: 8, fat: 7, carbs: 50, fiber: 2.5, aliases: ['тортильи'] },
  'булочки': { kcal: 300, protein: 8, fat: 6, carbs: 52, fiber: 2, aliases: ['булочка', 'булочка для бургеров'] },
  'батон': { kcal: 262, protein: 8, fat: 3, carbs: 51, fiber: 2.5 },
  // Напитки
  'чай': { kcal: 0, protein: 0, fat: 0, carbs: 0.2, fiber: 0 },
  'кофе': { kcal: 2, protein: 0.3, fat: 0, carbs: 0, fiber: 0 },
  'вода': { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 },
  'сок апельсиновый': { kcal: 45, protein: 0.7, fat: 0.2, carbs: 10.4, fiber: 0.2 },
  // Прочее
  'шоколад': { kcal: 546, protein: 4.9, fat: 31, carbs: 61, fiber: 7, aliases: ['шоколад тёмный', 'шоколад молочный'] },
  'какао-порошок': { kcal: 228, protein: 24.2, fat: 13.7, carbs: 57.9, fiber: 33.2, aliases: ['какао'] },
  'желатин': { kcal: 335, protein: 87, fat: 0.4, carbs: 0.7, fiber: 0 },
  'дрожжи': { kcal: 105, protein: 12, fat: 2, carbs: 11, fiber: 8, aliases: ['дрожжи сухие'] },
  'разрыхлитель': { kcal: 53, protein: 0, fat: 0, carbs: 28, fiber: 0 },
  'вино красное сухое': { kcal: 74, protein: 0.1, fat: 0, carbs: 2.6, fiber: 0, aliases: ['вино белое сухое', 'красное вино', 'белое вино'] },
  'ванильный экстракт': { kcal: 288, protein: 0, fat: 0, carbs: 12.6, fiber: 0 },
  'сыр рикотта': { kcal: 174, protein: 11.3, fat: 13, carbs: 3, fiber: 0, aliases: ['рикотта'] },
  'сыр сулугуни': { kcal: 286, protein: 20, fat: 22, carbs: 0.4, fiber: 0 },
  'творожный сыр': { kcal: 342, protein: 5.9, fat: 34, carbs: 4.1, fiber: 0, aliases: ['сливочный сыр'] },
  'фило тесто': { kcal: 299, protein: 7, fat: 6, carbs: 53, fiber: 2 },
  'тофу': { kcal: 76, protein: 8, fat: 4.8, carbs: 1.9, fiber: 0.3 },
};

/** Средние значения по категориям (на 100 г), если продукт не найден в таблице */
export const CATEGORY_DEFAULTS: Record<IngredientCategoryId, Nutrition> = {
  meat: { kcal: 250, protein: 18, fat: 20, carbs: 1, fiber: 0 },
  poultry: { kcal: 180, protein: 20, fat: 10, carbs: 1, fiber: 0 },
  fish: { kcal: 140, protein: 18, fat: 6, carbs: 1, fiber: 0 },
  seafood: { kcal: 100, protein: 18, fat: 2, carbs: 2, fiber: 0 },
  vegetables: { kcal: 35, protein: 2, fat: 0.4, carbs: 6, fiber: 2.5 },
  fruits: { kcal: 60, protein: 0.6, fat: 0.3, carbs: 14, fiber: 2 },
  dairy: { kcal: 120, protein: 8, fat: 8, carbs: 4, fiber: 0 },
  eggs: { kcal: 150, protein: 12, fat: 10, carbs: 1, fiber: 0 },
  grains: { kcal: 330, protein: 10, fat: 2, carbs: 70, fiber: 5 },
  legumes: { kcal: 320, protein: 21, fat: 2, carbs: 55, fiber: 12 },
  nuts: { kcal: 600, protein: 20, fat: 52, carbs: 18, fiber: 8 },
  spices: { kcal: 30, protein: 1, fat: 0.5, carbs: 5, fiber: 2 },
  oils: { kcal: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 },
  sauces: { kcal: 120, protein: 2, fat: 6, carbs: 12, fiber: 1 },
  bakery: { kcal: 280, protein: 8, fat: 8, carbs: 48, fiber: 2 },
  beverages: { kcal: 30, protein: 0.5, fat: 0, carbs: 6, fiber: 0 },
  other: { kcal: 100, protein: 2, fat: 3, carbs: 10, fiber: 1 },
};

/** Поиск продукта в таблице по нормализованному имени (включая алиасы) */
export function findFood(name: string): { key: string; entry: FoodEntry } | null {
  const n = normalizeName(name);
  if (!n) return null;
  if (FOODS[n]) return { key: n, entry: FOODS[n] };
  let best: string | null = null;
  for (const key of Object.keys(FOODS)) {
    if (n === key) return { key, entry: FOODS[key] };
    if (n.includes(key) || (key.includes(n) && n.length >= 4)) {
      if (!best || key.length > best.length) best = key;
    }
  }
  if (best) return { key: best, entry: FOODS[best] };
  for (const [key, e] of Object.entries(FOODS)) {
    for (const a of e.aliases ?? []) {
      if (n === normalizeName(a)) return { key, entry: e };
    }
  }
  return null;
}

/** Примерный вес порции в граммах по единице измерения */
export function unitToGrams(quantity: number, unit: string, category: IngredientCategoryId, name: string): number {
  switch (unit) {
    case 'г':
      return quantity;
    case 'кг':
      return quantity * 1000;
    case 'л':
      return quantity * 1000;
    case 'мл':
      return quantity; // плотность ~1 для оценки
    case 'ст. л.':
      return quantity * 15;
    case 'ч. л.':
      return quantity * 5;
    case 'зубчик':
      return quantity * 5;
    case 'пучок':
      return quantity * 30;
    case 'щепотка':
      return quantity * 2;
    case 'по вкусу':
      return quantity * 5;
    case 'шт': {
      const n = normalizeName(name);
      // Уточнённые веса штучных продуктов (г/шт)
      const pieceWeights: [string, number][] = [
        ['лавров', 0.2],
        ['нори', 2.5],
        ['помидоры черри', 15],
        ['лук зелен', 30],
        ['лук-шалот', 25],
        ['кревет', 20],
        ['кальмар', 200],
        ['целая курица', 1500],
        ['курица', 1500],
        ['анчоус', 5],
        ['колбаск', 70],
        ['гранат', 250],
        ['кабач', 300],
        ['баклаж', 250],
        ['морков', 100],
        ['сельдер', 50],
        ['фенхел', 200],
        ['салат лист', 150],
        ['имбир', 20],
        ['лемонграсс', 15],
        ['корица', 3],
        ['бадьян', 1],
        ['кардамон', 0.2],
        ['бульонный кубик', 10],
        ['виноградные листья', 2],
        ['мята', 1],
        ['тесто для спринг', 10],
        ['абрикос', 35],
        ['безе', 10],
        ['рахат', 15],
        ['вяленые помидор', 10],
        ['перец анчо', 15],
        ['перец чили', 15],
        ['перец халапеньо', 15],
        ['батат', 200],
        ['тако', 20],
        ['лук', 100],
        ['перец болгар', 150],
        ['яйц', 50],
        ['кураг', 8],
        ['чернослив', 10],
        ['финик', 15],
        ['изюм', 2],
        ['клубник', 15],
        ['виноград', 4],
        ['малин', 3],
        ['черник', 2],
        ['голубик', 2],
        ['оливк', 4],
        ['грецк', 5],
        ['миндал', 2],
        ['кешью', 2],
        ['фундук', 2],
        ['лимон', 80],
        ['лайм', 80],
        ['апельсин', 150],
        ['яблок', 150],
        ['банан', 120],
        ['авокадо', 180],
        ['огурец', 110],
        ['помидор', 120],
        ['томат', 120],
        ['картоф', 150],
        ['булочк', 60],
        ['лаваш', 40],
        ['тортиль', 40],
        ['хлеб', 40],
        ['шоколад', 12],
      ];
      for (const [key, grams] of pieceWeights) {
        if (n.includes(key)) return quantity * grams;
      }
      if (category === 'fruits' || category === 'vegetables') return quantity * 100;
      if (category === 'nuts' || category === 'spices') return quantity * 5;
      return quantity * 50;
    }
    default:
      return quantity * 10;
  }
}

export function nutritionForGrams(food: Nutrition, grams: number): Nutrition {
  const k = grams / 100;
  return {
    kcal: food.kcal * k,
    protein: food.protein * k,
    fat: food.fat * k,
    carbs: food.carbs * k,
    fiber: food.fiber * k,
  };
}

export function sumNutrition(list: Nutrition[]): Nutrition {
  const s = { kcal: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
  for (const n of list) {
    s.kcal += n.kcal;
    s.protein += n.protein;
    s.fat += n.fat;
    s.carbs += n.carbs;
    s.fiber += n.fiber;
  }
  return s;
}

export interface RecipeNutrition {
  perServing: Nutrition;
  perRecipe: Nutrition;
  /** true, если хотя бы один ингредиент не найден в таблице (оценка по категории) */
  approximate: boolean;
}

/** КБЖУ рецепта: сумма ингредиентов, делённая на базовое число порций */
export function estimateRecipeNutrition(recipe: Recipe): RecipeNutrition {
  let approximate = false;
  const perIngredient: Nutrition[] = [];
  for (const ing of recipe.ingredients) {
    const found = findFood(ing.name);
    const base: Nutrition = found ? found.entry : CATEGORY_DEFAULTS[ing.category] ?? CATEGORY_DEFAULTS.other;
    if (!found) approximate = true;
    const grams = unitToGrams(ing.quantity, ing.unit, ing.category, ing.name);
    perIngredient.push(nutritionForGrams(base, grams));
  }
  const perRecipe = sumNutrition(perIngredient);
  const servings = Math.max(1, recipe.servings);
  return {
    perServing: {
      kcal: perRecipe.kcal / servings,
      protein: perRecipe.protein / servings,
      fat: perRecipe.fat / servings,
      carbs: perRecipe.carbs / servings,
      fiber: perRecipe.fiber / servings,
    },
    perRecipe,
    approximate,
  };
}

/** Животные продукты по категориям (для веган/вегетарианство) */
const ANIMAL_CATEGORIES: IngredientCategoryId[] = ['meat', 'poultry', 'fish', 'seafood'];

/** Производные диетические флаги: vegan/vegetarian пересчитываются из ингредиентов, остальные — из КБЖУ */
export function computeDerivedDietFlags(recipe: Recipe, nutrition: Nutrition): DietFlags {
  const categories = new Set(recipe.ingredients.map((i) => i.category));
  const animal = ANIMAL_CATEGORIES.some((c) => categories.has(c));
  const hasDairy = categories.has('dairy');
  const hasEggs = categories.has('eggs');
  const names = recipe.ingredients.map((i) => normalizeName(i.name));
  const hasHoney = names.some((n) => n.includes('мед'));
  const hasFishSauce = names.some((n) => n.includes('рыбн') || n.includes('устричн'));
  const hasGelatin = names.some((n) => n.includes('желатин'));

  const vegetarian = !animal && recipe.dietFlags.vegetarian;
  const vegan = vegetarian && !hasDairy && !hasEggs && !hasHoney && !hasFishSauce && !hasGelatin && recipe.dietFlags.vegan;

  return {
    highProtein: nutrition.protein >= 25,
    lowCalorie: nutrition.kcal <= 420,
    lowCarb: nutrition.carbs <= 35,
    lowFat: nutrition.fat <= 14,
    highFiber: nutrition.fiber >= 7,
    vegetarian,
    vegan,
    glutenFree: recipe.dietFlags.glutenFree,
    lactoseFree: recipe.dietFlags.lactoseFree,
  };
}

/** Эвристика «ПП-блюда» (для выбора кухни «ПП») */
export function isHealthyMeal(nutrition: Nutrition): boolean {
  return (
    nutrition.kcal >= 150 &&
    nutrition.kcal <= 550 &&
    nutrition.protein >= 12 &&
    nutrition.fat <= 22 &&
    nutrition.fiber >= 3
  );
}
