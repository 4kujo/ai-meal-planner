/**
 * Сбор реальных товаров Магнита (лучших по отзывам) для каталога приложения.
 * Источник: публичный sitemap и карточки magnit.ru (JSON-LD: название, цена,
 * наличие, рейтинг, число оценок/отзывов, характеристики).
 * Выход: src/data/magnit-products.json
 * Запуск: node scripts/collect-magnit.cjs
 */
const https = require('https');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const CONCURRENCY = 4;
const MAX_CANDIDATES = 20;
const MIN_RATING = 4.6;
const MIN_REVIEWS = 20;

const root = path.join(__dirname, '..');

// --- Валидация соответствия товара позиции каталога ---

/** Слова, которых не должно быть в названии (корм для кошек, приправы и т. п.) */
const BANLIST = [
  'со вкусом', 'корм', 'лакомство', 'приправа', 'смесь', 'сухарик', 'паштет', 'пюре',
  'шампунь', 'крем', 'гель', 'наполнитель', 'лапша', 'доширак', 'роллтон', 'готовый завтрак',
  'икра', 'соус', 'заправка', 'маринад', 'сушен', 'вялен', 'маринован', 'по-корейски',
  'детск', 'для кошек', 'для собак', 'конфет', 'шоколад', 'печенье', 'торт', 'напиток',
  'водка', 'пиво', 'вино', 'шашлык', 'зубная', 'мыло', 'порошок', 'средство', 'хрутка',
  'салфетк', 'губк', 'мешок для', 'пленка', 'бумаг',
  'чебурек', 'пельмен', 'мант', 'котлет', 'тефтел', 'тушен', 'беляш', 'самса', 'пирог',
  'пирож', 'хлебц', 'снек', 'чипс', 'палочк', 'суп', 'борщ', 'солянк', 'рагу', 'гуляш',
  'паштет', 'заливн', 'холодец',
  'сгущен', 'отварн', 'гренк', 'пряник', 'крахмал', 'каш', 'компот', 'сдоб', 'зефир',
  'риет', 'варень', 'джем', 'сухофрукт', 'коктейл', 'смузи', 'драже', 'батончик', 'желе',
  'мусс', 'десерт', 'с маслом', 'в аджике', 'в томат', 'брускетт', 'сок', 'паст',
  'фри ', 'драник', 'полуфабрикат', 'запечен', 'жарен',
  'слойка', 'вареник', 'нектар', 'протерт', 'творожок', 'конфитюр', 'халв', 'морожен',
  'ополаскивател', 'морск', 'булгур с', 'мини-хлеб',
  'эчпочмак', 'с картофел', 'газирован', 'баллон', 'аромат', 'мюсли', 'питьев', 'фрукт',
  'плавлен', 'пудр', 'козинак', 'жевательн', 'резинк', 'вода', 'хрустящ', 'джем',
];

/** Условные запреты: слово запрещено, кроме позиций, где оно легально */
const CONDITIONAL_BANS = [
  { word: 'паст', allowed: 'паста' },
  { word: 'сгущен', allowed: 'сгущен' },
  { word: 'фри ', allowed: 'фри' },
  { word: 'йогурт', allowed: 'йогурт' },
  { word: 'сметан', allowed: 'сметан' },
  { word: 'майонез', allowed: 'майонез' },
  { word: 'хлеб', allowed: 'хлеб' },
  { word: 'масл', allowed: 'масло' },
  { word: 'творог', allowed: 'творог' },
  { word: 'творож', allowed: 'творог' },
  { word: 'кефир', allowed: 'кефир' },
  { word: 'оливк', allowed: 'оливк' },
  { word: 'сухар', allowed: 'сухар' },
  { word: 'коричнев', allowed: 'коричневый' },
  { word: 'булгур', allowed: 'булгур' },
  { word: 'консервирован', allowed: 'консервирован' },
  { word: 'сушен', allowed: 'сушен' },
  { word: 'фарш', allowed: 'фарш' },
];

/** Специальные стемы для частых позиций (совпадение с начала слова) */
const STEMS = {
  'говядина': ['говяд'],
  'свинина': ['свинин'],
  'баранина': ['баранин'],
  'фарш говяжий': ['фарш'],
  'фарш свиной': ['фарш'],
  'бекон': ['бекон'],
  'ветчина': ['ветчин'],
  'колбаса': ['колбас'],
  'целая курица': ['куриц', 'цыплен', 'бройлер'],
  'куриное филе': ['филе', 'грудк'],
  'куриные бёдра': ['бедр'],
  'куриные голени': ['голен'],
  'филе индейки': ['индейк'],
  'утка': ['утк'],
  'лосось': ['лосос'],
  'форель': ['форел'],
  'треска': ['треск'],
  'минтай': ['минта'],
  'сельдь': ['сельд'],
  'скумбрия': ['скумбр'],
  'горбуша': ['горбуш'],
  'тунец': ['тунец'],
  'тунец консервированный': ['тунец'],
  'креветки': ['креветк'],
  'кальмары': ['кальмар'],
  'мидии': ['миди'],
  'картофель': ['картоф'],
  'лук репчатый': ['лук'],
  'лук зелёный': ['лук'],
  'чеснок': ['чеснок'],
  'морковь': ['морков'],
  'свёкла': ['свекл'],
  'капуста белокочанная': ['капуст'],
  'помидоры': ['помидор', 'томат'],
  'огурцы': ['огурец', 'огурц'],
  'перец болгарский': ['перец', 'болгарск'],
  'кабачки': ['кабачк'],
  'баклажаны': ['баклаж'],
  'тыква': ['тыкв'],
  'имбирь': ['имбир'],
  'брокколи': ['броккол'],
  'цветная капуста': ['цветн'],
  'грибы шампиньоны': ['шампин'],
  'шпинат': ['шпинат'],
  'руккола': ['руккол'],
  'салат листовой': ['салат', 'айсберг'],
  'зелёный горошек': ['горош'],
  'кукуруза консервированная': ['кукуруз'],
  'зелёная фасоль': ['фасол'],
  'яблоки': ['яблок'],
  'бананы': ['банан'],
  'лимоны': ['лимон'],
  'апельсины': ['апельсин'],
  'лаймы': ['лайм'],
  'авокадо': ['авокадо'],
  'виноград': ['виноград'],
  'гранат': ['гранат'],
  'клубника': ['клубник'],
  'черника': ['черник'],
  'малина': ['малин'],
  'изюм': ['изюм'],
  'курага': ['кураг'],
  'молоко': ['молок'],
  'кефир': ['кефир'],
  'ряженка': ['ряженк'],
  'сливки': ['сливк'],
  'сметана': ['сметан'],
  'творог': ['творог', 'творож'],
  'йогурт натуральный': ['йогурт'],
  'сыр твёрдый': ['сыр'],
  'пармезан': ['пармезан'],
  'сыр моцарелла': ['моцарелл'],
  'сыр фета': ['фета', 'фетакс'],
  'сыр адыгейский': ['адыгейск'],
  'сыр рикотта': ['рикотт'],
  'сыр сулугуни': ['сулугуни'],
  'брынза': ['брынз'],
  'сливочное масло': ['масло', 'сливочн'],
  'сгущённое молоко': ['сгущ'],
  'яйца': ['яйц'],
  'рис': ['рис'],
  'гречка': ['гречн', 'гречк'],
  'овсяные хлопья': ['овсян', 'геркулес'],
  'пшено': ['пшен'],
  'перловка': ['перлов'],
  'булгур': ['булгур'],
  'киноа': ['киноа'],
  'манная крупа': ['манн'],
  'мука пшеничная': ['мук'],
  'сахар': ['сахар'],
  'сахар коричневый': ['тростник', 'коричнев'],
  'макароны': ['макарон'],
  'спагетти': ['спагетт', 'вермишел', 'паста'],
  'лапша': ['лапш'],
  'панировочные сухари': ['панировоч', 'сухар'],
  'фасоль красная': ['фасол', 'красн'],
  'фасоль белая': ['фасол', 'бел'],
  'нут': ['нут'],
  'чечевица': ['чечевиц'],
  'горох': ['горох'],
  'грецкие орехи': ['грецк'],
  'миндаль': ['миндал'],
  'арахис': ['арахис'],
  'кешью': ['кешью'],
  'фундук': ['фундук'],
  'кунжут': ['кунжут'],
  'семечки подсолнечника': ['семечк', 'подсолнеч'],
  'семена льна': ['льн'],
  'соль': ['соль'],
  'перец чёрный молотый': ['перец'],
  'паприка': ['паприк'],
  'куркума': ['куркум'],
  'кориандр молотый': ['кориандр'],
  'зира': ['зира'],
  'хмели-сунели': ['хмели'],
  'уцхо-сунели': ['уцхо'],
  'лавровый лист': ['лавров'],
  'орегано': ['орегано'],
  'корица': ['кориц'],
  'ванильный сахар': ['ванил'],
  'петрушка': ['петрушк'],
  'укроп': ['укроп'],
  'кинза': ['кинз'],
  'базилик свежий': ['базилик'],
  'мята': ['мят'],
  'розмарин': ['розмарин'],
  'тимьян': ['тимьян'],
  'оливковое масло': ['оливк'],
  'подсолнечное масло': ['подсолнечн'],
  'кунжутное масло': ['кунжут'],
  'томатная паста': ['томатн', 'томатная'],
  'кетчуп': ['кетчуп'],
  'майонез': ['майонез'],
  'соевый соус': ['соев'],
  'соус терияки': ['терияки'],
  'рыбный соус': ['рыбн'],
  'кокосовое молоко': ['кокос'],
  'томаты консервированные': ['томат'],
  'мёд': ['мед', 'мёд'],
  'горчица': ['горчиц'],
  'уксус': ['уксус'],
  'хрен': ['хрен'],
  'хлеб': ['хлеб'],
  'хлеб тостовый': ['тост'],
  'лаваш': ['лаваш'],
  'тортилья': ['тортиль'],
  'булочки': ['булочк'],
  'батон': ['батон'],
  'шоколад': ['шоколад'],
  'какао-порошок': ['какао'],
  'желатин': ['желатин'],
  'дрожжи': ['дрожж'],
  'разрыхлитель': ['разрыхлител'],
  'тофу': ['тофу'],
};

function defaultStems(name) {
  return name
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^а-яa-z]+/)
    .filter((w) => w.length >= 4)
    .map((w) => (w.length === 4 ? w : w.slice(0, 5)));
}

/** Проверяет, что реальное название товара соответствует позиции каталога */
function validateProduct(catalogName, productName) {
  const low = ` ${productName.toLowerCase().replace(/ё/g, 'е')} `;
  for (const b of BANLIST) {
    if (low.includes(b)) return false;
  }
  for (const c of CONDITIONAL_BANS) {
    if (low.includes(c.word) && !catalogName.includes(c.allowed)) return false;
  }
  const stems = STEMS[catalogName] ?? defaultStems(catalogName);
  if (stems.length === 0) return true;
  return stems.every((s) => new RegExp('(^| )' + s).test(low));
}

// --- Транслитерация ---
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const translit = (s) => s.toLowerCase().split('').map((c) => TR[c] ?? c).join('');

/** Ключевые стемы для поиска в slug sitemap */
function stemsFor(name) {
  const words = name.toLowerCase().replace(/[^а-яa-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const out = new Set();
  for (const w of words) {
    const t = translit(w);
    if (t.length >= 5) out.add(t.slice(0, 6));
    if (t.length >= 4) out.add(t);
  }
  // ручные добавки для частых случаев
  const manual = { 'яйца': ['yayts'], 'куриное филе': ['file', 'kurin'], 'свёкла': ['svekla', 'svekol'], 'фарш говяжий': ['farsh', 'govyazh'], 'фарш свиной': ['farsh', 'svin'] };
  for (const [k, v] of Object.entries(manual)) {
    if (name.includes(k)) v.forEach((x) => out.add(x));
  }
  return [...out].filter((s) => s.length >= 4);
}

// --- Сеть ---
function fetchFull(url, redirects = 3) {
  return new Promise((resolve) => {
    const req = https.request(
      url,
      { method: 'GET', timeout: 30000, headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'ru-RU,ru;q=0.9', 'Accept-Encoding': 'gzip, deflate' } },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
          res.resume();
          fetchFull(new URL(res.headers.location, url).toString(), redirects - 1).then(resolve);
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          let body = buf;
          try {
            if ((res.headers['content-encoding'] || '').includes('gzip')) body = zlib.gunzipSync(buf);
          } catch {}
          resolve({ status: res.statusCode, body: body.toString('utf8') });
        });
      },
    );
    req.on('error', () => resolve({ status: 0, body: '' }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, body: '' });
    });
    req.end();
  });
}

// --- Парсинг карточки ---
function parseProductPage(html, url) {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((x) => {
      try {
        return JSON.parse(x[1].trim());
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const product = blocks.find((b) => b['@type'] === 'Product');
  if (!product) return null;
  const offers = product.offers;
  const price = typeof offers?.price === 'number' ? offers.price : null;
  const availability = String(offers?.availability ?? '').includes('InStock');
  const rating = product.aggregateRating;
  const attrs = {};
  for (const p of product.additionalProperty ?? []) {
    const name = String(p.name ?? '');
    if (/роизвод|ренд|бъем|ирность|ес, ?кг|орт/.test(name)) attrs[name] = String(p.value ?? '');
  }
  // Размер упаковки из названия: «900г», «0,9 л», «2,5кг», «10шт»
  const name = String(product.name ?? '');
  let packSize = null;
  let packUnit = null;
  const m = name.match(/(\d+(?:[.,]\d+)?)\s*(кг|г|мл|л|шт)/i);
  if (m) {
    const v = parseFloat(m[1].replace(',', '.'));
    const u = m[2].toLowerCase();
    if (u === 'кг') { packSize = v * 1000; packUnit = 'г'; }
    else if (u === 'л') { packSize = v * 1000; packUnit = 'мл'; }
    else if (u === 'г') { packSize = v; packUnit = 'г'; }
    else if (u === 'мл') { packSize = v; packUnit = 'мл'; }
    else { packSize = v; packUnit = 'шт'; }
  }
  // Объём/вес из характеристик (запасной вариант)
  if (!packSize) {
    for (const [k, v] of Object.entries(attrs)) {
      if (/бъем/.test(k)) {
        const mm = String(v).match(/(\d+(?:[.,]\d+)?)/);
        if (mm) { packSize = parseFloat(mm[1].replace(',', '.')) * 1000; packUnit = 'мл'; }
      }
    }
  }
  return {
    sku: product.sku,
    name,
    url,
    price,
    inStock: availability,
    ratingValue: typeof rating?.ratingValue === 'number' ? rating.ratingValue : null,
    ratingCount: rating?.ratingCount ?? 0,
    reviewCount: rating?.reviewCount ?? 0,
    packSize,
    packUnit,
    attrs,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Каталог: имена из src/lib/catalog.ts ---
function catalogNames() {
  const src = fs.readFileSync(path.join(root, 'src', 'lib', 'catalog.ts'), 'utf8');
  return [...src.matchAll(/name: '([^']+)'/g)].map((x) => x[1]);
}

(async () => {
  const names = catalogNames();
  console.log('каталог:', names.length, 'позиций');

  console.log('скачиваю products.xml…');
  const sitemap = await fetchFull('https://magnit.ru/__sitemap__/products.xml');
  const urls = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
  console.log('товаров в карте:', urls.length);

  const results = {};
  const failed = [];

  const queue = names.slice();
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const name = queue.shift();
      const stems = stemsFor(name);
      const candidates = urls
        .filter((u) => {
          const slug = u.split('/').pop().toLowerCase();
          return stems.some((s) => slug.includes(s));
        })
        .slice(0, MAX_CANDIDATES);
      if (candidates.length === 0) {
        failed.push(name);
        continue;
      }
      let best = null;
      for (const url of candidates) {
        await sleep(120);
        const page = await fetchFull(url);
        if (page.status !== 200) continue;
        const p = parseProductPage(page.body, url);
        if (!p || p.price === null || !p.packSize) continue;
        // Только товары, действительно соответствующие позиции каталога
        if (!validateProduct(name, p.name)) continue;
        const scoreBetter = (a, b) => {
          const ra = a.ratingValue ?? 0;
          const rb = b.ratingValue ?? 0;
          if (ra !== rb) return ra > rb;
          if ((a.reviewCount ?? 0) !== (b.reviewCount ?? 0)) return (a.reviewCount ?? 0) > (b.reviewCount ?? 0);
          return (a.ratingCount ?? 0) > (b.ratingCount ?? 0);
        };
        if (!best || scoreBetter(p, best)) best = p;
        if (best && (best.ratingValue ?? 0) >= MIN_RATING && best.reviewCount >= MIN_REVIEWS && best.inStock) break;
      }
      if (best && best.packSize) {
        results[name] = {
          sku: best.sku,
          name: best.name,
          url: best.url,
          price: best.price,
          inStock: best.inStock,
          ratingValue: best.ratingValue,
          ratingCount: best.ratingCount,
          reviewCount: best.reviewCount,
          packSize: best.packSize,
          packUnit: best.packUnit,
          attrs: best.attrs,
        };
      } else {
        failed.push(name);
      }
      // инкрементальное сохранение
      fs.writeFileSync(
        path.join(root, 'src', 'data', 'magnit-products.json'),
        JSON.stringify({ collectedAt: new Date().toISOString(), source: 'https://magnit.ru', items: results }, null, 1),
        'utf8',
      );
      console.log(`[${names.length - queue.length}/${names.length}] ${name} → ${best ? (best.name || '').slice(0, 50) : 'НЕ НАЙДЕНО'}`);
    }
  });
  await Promise.all(workers);

  console.log('\n=== ИТОГ ===');
  console.log('найдено:', Object.keys(results).length, 'из', names.length);
  console.log('не найдено:', failed.length);
  for (const f of failed) console.log('  -', f);
})();
