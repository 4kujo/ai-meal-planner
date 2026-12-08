// Проверка живого сайта: новые функции в опубликованном бандле
const https = require('https');

const get = (url) =>
  new Promise((resolve) => {
    https.get(url, { headers: { 'User-Agent': 'verify' } }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve(d));
    });
  });

(async () => {
  const html = await get('https://4kujo.github.io/ai-meal-planner/');
  const m = html.match(/\.\/assets\/([^"]+\.js)/);
  if (!m) {
    console.log('asset not found in index.html');
    return;
  }
  const js = await get('https://4kujo.github.io/ai-meal-planner/assets/' + m[1]);
  console.log('bundle:', m[1], '|', js.length, 'bytes');
  for (const t of [
    'Нажмите, чтобы открыть рецепт',
    'нет в наличии',
    'нет данных о цене',
    'к покупке',
    'фото недоступно',
    'упаковка',
    'демо-каталог',
    'Демо-каталог',
    'выгоднее всего',
  ]) {
    console.log(t, '->', js.includes(t));
  }
})();
