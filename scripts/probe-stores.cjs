// Зонд: доступны ли каталоги/API сетей из этой среды (одноразовая проверка).
const https = require('https');
const http = require('http');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const probe = (url, redirects = 3) =>
  new Promise((resolve) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.request(
      url,
      {
        method: 'GET',
        timeout: 20000,
        headers: { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.8', 'Accept-Language': 'ru-RU,ru;q=0.9' },
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          probe(next, redirects - 1).then(resolve);
          return;
        }
        let d = '';
        res.on('data', (c) => {
          if (d.length < 4000) d += c;
        });
        res.on('end', () =>
          resolve({
            url,
            status: res.statusCode,
            type: res.headers['content-type'] || '',
            len: d.length,
            snippet: d.slice(0, 180).replace(/\s+/g, ' '),
          }),
        );
      },
    );
    req.on('error', (e) => resolve({ url, error: e.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ url, error: 'timeout' });
    });
    req.end();
  });

const TARGETS = [
  'https://5ka.ru/',
  'https://5ka.ru/api/v3/stores/',
  'https://magnit.ru/',
  'https://api.magnit.ru/v1/',
  'https://lenta.com/',
  'https://lenta.com/api/v1/search?value=молоко',
  'https://chizhik.su/',
];

(async () => {
  for (const u of TARGETS) {
    const r = await probe(u);
    console.log('─'.repeat(60));
    console.log(u);
    console.log('  →', r.error ?? `${r.status} | ${r.type} | ${r.len} байт`);
    if (r.snippet) console.log('  →', r.snippet);
  }
})();
