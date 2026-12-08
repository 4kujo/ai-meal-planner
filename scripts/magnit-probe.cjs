// Посмотреть фактические slug-паттерны Магнита для проблемных продуктов
const https = require('https');
const zlib = require('zlib');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function fetchFull(url) {
  return new Promise((resolve) => {
    const req = https.request(url, { method: 'GET', timeout: 60000, headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        let body = buf;
        try {
          if ((res.headers['content-encoding'] || '').includes('gzip')) body = zlib.gunzipSync(buf);
        } catch {}
        resolve(body.toString('utf8'));
      });
    });
    req.on('error', () => resolve(''));
  });
}

(async () => {
  const xml = await fetchFull('https://magnit.ru/__sitemap__/products.xml');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
  console.log('sitemap bytes:', xml.length, '| URL:', urls.length);
  for (const [label, re] of [
    ['ГОВЯДИНА', /(govyad|govjad|govyazh|govyadin)/],
    ['БАРАНИНА', /(baranin|baran)/],
    ['КУРИНОЕ ФИЛЕ', /(kurin|file_ku|ku_grud|grudk)/],
    ['ТУШЁНКА', /tushen/],
  ]) {
    const hits = urls.filter((u) => re.test(u)).slice(0, 12);
    console.log(`\n=== ${label} (${hits.length} показано) ===`);
    for (const h of hits) console.log('  ', h.split('/').pop());
  }
})();
