// Проверка живого сайта: новые функции в опубликованном бандле
const https = require('https');

const get = (url) =>
  new Promise((resolve) => {
    https.get(url, { headers: { 'User-Agent': 'verify' } }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
  });

(async () => {
  const home = await get('https://4kujo.github.io/ai-meal-planner/');
  console.log('GET / ->', home.status);
  const m = home.body.match(/\.\/assets\/([^"]+\.js)/);
  const js = await get('https://4kujo.github.io/ai-meal-planner/assets/' + m[1]);
  console.log('bundle:', m[1], '|', js.status, '|', js.body.length, 'bytes');
  for (const t of [
    'Опционально',
    'В основную корзину',
    'почему опционально',
    'Исключить',
    'аналог:',
    'не влияют на стоимость основной корзины',
  ]) {
    console.log(t, '->', js.body.includes(t));
  }
})();
