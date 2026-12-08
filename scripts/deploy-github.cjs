/**
 * Деплой AI Meal Planner на GitHub Pages БЕЗ git/gh CLI — напрямую через
 * GitHub REST API (нужен Personal Access Token).
 *
 * Использование:
 *   $env:GITHUB_TOKEN = "ghp_..."        # токен в переменной окружения
 *   node scripts/deploy-github.cjs ai-meal-planner   # имя репозитория
 *
 * Что делает:
 *   1. Создаёт публичный репозиторий (если ещё не создан).
 *   2. Загружает исходники проекта в ветку main.
 *   3. Создаёт ветку gh-pages и загружает в её корень собранный сайт (dist/).
 *   4. Включает GitHub Pages и ждёт публикации.
 *
 * Токен (classic) должен иметь scope: repo + workflow.
 * После деплоя токен можно отозвать в GitHub Settings → Developer settings.
 */
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) {
  console.error('Задайте $env:GITHUB_TOKEN');
  process.exit(1);
}

const repoName = process.argv[2] || 'ai-meal-planner';
if (!/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(repoName)) {
  console.error('Некорректное имя репозитория:', repoName);
  process.exit(1);
}

const root = path.join(__dirname, '..');
const API = 'https://api.github.com';
const headers = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'meal-planner-deploy',
  'X-GitHub-Api-Version': '2022-11-28',
};

async function api(method, urlPath, body) {
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg = typeof data === 'object' && data?.message ? data.message : text.slice(0, 200);
    throw new Error(`${method} ${urlPath} → ${res.status}: ${msg}`);
  }
  return data;
}

/** Все файлы проекта для загрузки в main (без node_modules, dist, .git) */
function collectSourceFiles() {
  const skipDirs = new Set(['node_modules', 'dist', '.git', '.pnpm-store']);
  const out = [];
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, relPath);
      else out.push(relPath);
    }
  };
  walk(root, '');
  return out;
}

function collectDistFiles() {
  const dist = path.join(root, 'dist');
  const out = [];
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, relPath);
      else out.push(relPath);
    }
  };
  walk(dist, '');
  return out;
}

async function uploadFiles(owner, repo, files, branch, baseDir, prefix) {
  let n = 0;
  for (const rel of files) {
    const full = path.join(baseDir, rel);
    const content = fs.readFileSync(full).toString('base64');
    const urlPath = `/repos/${owner}/${repo}/contents/${encodeURIComponent(prefix + rel)}`;
    const body = { message: `deploy: ${prefix + rel}`, content, branch };
    try {
      await api('PUT', urlPath, body);
    } catch (e) {
      // Файл уже существует в ветке — нужно обновление с sha
      if (e.message.includes("sha\" wasn't supplied")) {
        const existing = await api('GET', `${urlPath}?ref=${branch}`);
        body.sha = existing.sha;
        await api('PUT', urlPath, body);
      } else {
        throw new Error(`Файл ${prefix + rel}: ${e.message}`);
      }
    }
    n++;
    if (n % 20 === 0) console.log(`  загружено ${n}/${files.length} файлов…`);
  }
  console.log(`  готово: ${n} файлов в ветку «${branch}»`);
}

/** Создаёт/пересоздаёт пустую ветку gh-pages (orphan-коммит с пустым деревом) */
async function resetGhPagesBranch(owner, repo) {
  const refPath = `/repos/${owner}/${repo}/git/refs/heads/gh-pages`;
  try {
    await api('DELETE', refPath);
    console.log('   удалена старая ветка gh-pages');
  } catch {
    /* ветки ещё не было */
  }
  const emptyBlob = await api('POST', `/repos/${owner}/${repo}/git/blobs`, {
    content: '',
    encoding: 'base64',
  });
  const tree = await api('POST', `/repos/${owner}/${repo}/git/trees`, {
    tree: [{ path: '.nojekyll', mode: '100644', type: 'blob', sha: emptyBlob.sha }],
  });
  const commit = await api('POST', `/repos/${owner}/${repo}/git/commits`, {
    message: 'gh-pages: site root',
    tree: tree.sha,
  });
  await api('POST', `/repos/${owner}/${repo}/git/refs`, {
    ref: 'refs/heads/gh-pages',
    sha: commit.sha,
  });
  console.log('   создана пустая ветка gh-pages');
}

(async () => {
  console.log('1/5 Определяем владельца токена…');
  const user = await api('GET', '/user');
  const owner = user.login;
  console.log(`   аккаунт: ${owner}`);

  console.log(`2/5 Репозиторий «${repoName}»…`);
  try {
    await api('POST', '/user/repos', {
      name: repoName,
      description: 'AI Meal Planner — умный планировщик питания и покупок',
      homepage: `https://${owner}.github.io/${repoName}/`,
      private: false,
    });
    console.log('   создан');
  } catch (e) {
    if (e.message.includes('422')) {
      console.log('   уже существует — используем');
    } else {
      throw e;
    }
  }

  console.log('3/5 Загружаем исходники в main…');
  const sourceFiles = collectSourceFiles();
  await uploadFiles(owner, repoName, sourceFiles, 'main', root, '');

  console.log('4/5 Собираем ветку gh-pages из dist/…');
  await resetGhPagesBranch(owner, repoName);
  const distFiles = collectDistFiles();
  await uploadFiles(owner, repoName, distFiles, 'gh-pages', path.join(root, 'dist'), '');

  console.log('5/5 Включаем GitHub Pages…');
  try {
    await api('PUT', `/repos/${owner}/${repoName}/pages`, {
      source: { branch: 'gh-pages', path: '/' },
    });
  } catch (e) {
    if (!e.message.includes('409')) throw e;
  }

  let status = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    try {
      status = await api('GET', `/repos/${owner}/${repoName}/pages`);
      if (status.status === 'built') break;
    } catch {
      /* ещё не готово */
    }
  }

  console.log('\n========================================');
  if (status?.status === 'built' && status.html_url) {
    console.log('✅ САЙТ ОПУБЛИКОВАН:');
    console.log('   ' + status.html_url);
  } else {
    console.log('⚠️  Pages включаются. Сайт появится через 1–3 минуты:');
    console.log(`   https://${owner}.github.io/${repoName}/`);
  }
  console.log(`   Репозиторий: https://github.com/${owner}/${repoName}`);
  console.log('========================================');
})().catch((e) => {
  console.error('\n❌ Деплой не удался:', e.message);
  process.exit(1);
});
