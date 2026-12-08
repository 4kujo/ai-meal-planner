// Диагностика URL фотографий: HEAD-запросы с ручным следованием редиректам.
const httpMod = require('http');
const httpsMod = require('https');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = ['intl-1', 'intl-2', 'intl-3', 'intl-4', 'intl-5', 'cis-1', 'cis-2'];
const recipes = [];
for (const f of files) {
  recipes.push(...require(path.join(root, 'src', 'data', f + '.json')));
}

const unique = new Map();
for (const r of recipes) {
  if (!unique.has(r.image)) unique.set(r.image, r.id);
}

function probe(url, redirectsLeft = 5) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https') ? httpsMod : httpMod;
    const req = mod.request(url, { method: 'GET', timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Range: 'bytes=0-1023' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirectsLeft > 0) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        probe(next, redirectsLeft - 1).then(resolve);
        return;
      }
      let len = 0;
      res.on('data', (c) => (len += c.length));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], len }));
    });
    req.on('error', (e) => resolve({ error: e.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ error: 'timeout' });
    });
    req.end();
  });
}

(async () => {
  const urls = [...unique.keys()];
  const byHost = new Map();
  for (const u of urls) {
    const host = new URL(u).host;
    if (!byHost.has(host)) byHost.set(host, []);
    byHost.get(host).push(u);
  }
  console.log('всего уникальных URL:', urls.length);

  const results = [];
  const queue = [...urls];
  const workers = Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const u = queue.pop();
      const r = await probe(u);
      if (r.error || r.status >= 400) results.push({ url: u, result: r });
    }
  });
  await Promise.all(workers);

  console.log('\n--- проблемные URL ---');
  for (const { url, result } of results) {
    console.log(' ', result.error || `${result.status} ${result.type}`, '|', url, '| рецепт:', unique.get(url));
  }
  if (results.length === 0) console.log('все URL отвечают 2xx ✓');
})();
