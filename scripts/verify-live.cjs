const https = require('https');

const get = (url) =>
  new Promise((resolve) => {
    const req = https.get(url, { timeout: 20000, headers: { 'User-Agent': 'verify-live' } }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve({ status: res.statusCode, len: d.length, hasRoot: d.includes('id="root"') || d.includes('AI Meal Planner') }));
    });
    req.on('error', (e) => resolve({ error: e.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ error: 'timeout' });
    });
  });

(async () => {
  const home = await get('https://4kujo.github.io/ai-meal-planner/');
  console.log('GET / ->', JSON.stringify(home));
  const m = await get('https://4kujo.github.io/ai-meal-planner/#/recipes');
  console.log('GET /#/recipes ->', JSON.stringify(m));
  // Проверим, что ассеты тоже доступны (проверка пути base)
  if (home.len > 0) {
    const res = await new Promise((resolve) => {
      https
        .get('https://4kujo.github.io/ai-meal-planner/', (r) => {
          let d = '';
          r.on('data', (c) => (d += c));
          r.on('end', () => resolve(d));
        })
        .on('error', () => resolve(''));
    });
    const assetMatch = res.match(/\.\/assets\/([^"]+\.js)/);
    if (assetMatch) {
      const asset = await get(`https://4kujo.github.io/ai-meal-planner/assets/${assetMatch[1]}`);
      console.log('GET assets/' + assetMatch[1] + ' ->', JSON.stringify(asset));
    }
  }
})();
