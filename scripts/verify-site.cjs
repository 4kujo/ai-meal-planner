const http = require('http');

const get = (path) =>
  new Promise((resolve) => {
    http.get({ host: '127.0.0.1', port: 4173, path }, (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => resolve({ status: r.statusCode, body: d }));
    });
  });

(async () => {
  const home = await get('/');
  console.log('GET / ->', home.status);
  const m = home.body.match(/assets\/index-[^"]+\.js/);
  const entry = m && m[0];
  console.log('entry asset:', entry);
  if (entry) {
    const js = await get('/' + entry);
    console.log('GET /' + entry + ' ->', js.status, '| bytes:', js.body.length);
  }
  for (const p of ['/wizard', '/plans', '/recipes', '/shopping', '/stores', '/profile']) {
    const r = await get(p);
    console.log('GET', p, '->', r.status);
  }
})();
