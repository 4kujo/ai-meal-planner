// Ручная вычитка собранных данных Магнита: удаление неверных совпадений
// и добавление проверенных вручную карточек.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'src', 'data', 'magnit-products.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

const PRUNE = [
  'говядина',        // «Гречка с говядиной»
  'креветки',        // «Дамплинги с креветками»
  'чеснок',          // «Тараллини с чесноком»
  'апельсины',       // «Витамины таблетки»
  'гранат',          // «Флакон Air Wick»
  'малина',          // «Чай Малина»
  'изюм',            // «Кекс с изюмом»
  'йогурт натуральный', // «Йогурт вишня»
  'сыр адыгейский',  // «Соль Адыгейская»
  'арахис',          // «Щербет с арахисом»
  'лосось',          // «Порции в золотистой корочке»
  'томаты консервированные', // «Томаты сливовидные свежие»
  'уксус',           // «Кислота уксусная 70%»
  'мидии',           // «Мидии с овощами» (полуфабрикат)
  'скумбрия',        // консервы с добавками
  'горбуша',         // консервы
];
for (const k of PRUNE) delete data.items[k];

// Проверено вручную: JSON-LD карточки magnit.ru
data.items['молоко'] = {
  sku: '1000091749',
  name: 'Молоко Вкуснотеево ультрапастеризованное 2.5% 900г',
  url: 'https://magnit.ru/product/1000091749-vkusnoteevo_moloko_ultrap2_5_900g_pl_but_voronezhskiymk_6',
  price: 114.99,
  inStock: true,
  ratingValue: 5,
  ratingCount: 1800,
  reviewCount: 136,
  packSize: 900,
  packUnit: 'г',
  attrs: { 'Жирность': '2.5%' },
};

fs.writeFileSync(file, JSON.stringify(data, null, 1), 'utf8');
console.log('итого позиций:', Object.keys(data.items).length);
console.log('примеры:');
for (const k of ['молоко', 'кефир', 'яйца', 'куриное филе', 'сыр твёрдый', 'гречка']) {
  const p = data.items[k];
  console.log('  ', k, '→', p ? `${p.name} | ${p.price}₽ | ⭐${p.ratingValue} (${p.reviewCount} отз.)` : 'нет данных');
}
