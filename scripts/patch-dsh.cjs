/**
 * Патч для работы vite/vitest в песочнице DSH (Windows), где запрещено создание
 * named pipes: дочерний процесс esbuild не может стартовать.
 *
 * Заменяет vite'овскую bundleConfigFile (которая бандлит конфиг через esbuild)
 * на нативную загрузку конфига. Сам код приложения собирается без esbuild:
 * см. vite.config.js (esbuild:false, terser, plugin-react/babel).
 *
 * На обычной машине патч не нужен: стандартный vite работает как есть.
 * Запуск: node scripts/patch-dsh.cjs
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const target = path.join(root, 'node_modules', 'vite', 'dist', 'node', 'chunks', 'dep-BK3b2jBa.js');

const src = fs.readFileSync(target, 'utf8');
const startMarker = 'async function bundleConfigFile(fileName, isESM) {';
const endMarker = 'async function loadConfigFromBundledFile';

let patched = false;
const si = src.indexOf(startMarker);
const ei = src.indexOf(endMarker, si);
if (si === -1 || ei === -1) {
  console.error('[patch-dsh] маркеры bundleConfigFile не найдены — версия vite изменилась?');
  process.exit(1);
}

const replacement = [
  'async function bundleConfigFile(fileName, isESM) {',
  '  // PATCHED: native config loading (no esbuild) — sandbox compat',
  '  const { pathToFileURL } = require("node:url");',
  '  let code;',
  '  if (isESM) {',
  '    code = "import * as __cfg from " + JSON.stringify(pathToFileURL(fileName).href) + "; export default (__cfg.default ?? __cfg.config);";',
  '  } else {',
  '    code = "module.exports = require(" + JSON.stringify(fileName) + ");";',
  '  }',
  '  return { code, dependencies: [] };',
  '}',
  '',
].join('\n');

let out = src;
if (!src.includes('PATCHED: native config loading')) {
  out = src.slice(0, si) + replacement + src.slice(ei);
  patched = true;
}

// Второй патч: optimizeSafeRealPathSync спавнит "net use" (cmd.exe) — запрещено
// в песочнице. Заменяем на прямой realpathSync.native.
const netUseMarker = 'exec("net use", (error, stdout) => {';
const ni = out.indexOf(netUseMarker);
if (ni !== -1 && !out.includes('PATCHED: no net use subprocess')) {
  const netUseEnd = out.indexOf('});', ni);
  if (netUseEnd !== -1) {
    out = out.slice(0, ni) + '// PATCHED: no net use subprocess — sandbox compat\n  safeRealpathSync = fs__default.realpathSync.native;' + out.slice(netUseEnd + 3);
    patched = true;
  }
}

// Третий патч: plugin-react перетирает esbuild:false при mergeConfig, поэтому
// принудительно отключаем подключение vite:esbuild плагина (трансформация идёт
// через vite:react-babel, минификация — terser, cssMinify выключен).
const esbuildCond = 'config.esbuild !== false ? esbuildPlugin(config) : null,';
if (out.includes(esbuildCond) && !out.includes('PATCHED: vite:esbuild plugin disabled')) {
  out = out.replace(
    esbuildCond,
    '/* PATCHED: vite:esbuild plugin disabled — sandbox compat */ null,',
  );
  patched = true;
}

// Плагин @vitejs/plugin-react патчить не нужно: в vite.config.js заданы
// babel-пресеты (@babel/preset-typescript, @babel/preset-react), поэтому
// canSkipBabel() возвращает false и babel-хук остаётся активным сам.

// Пятый патч: replaceDefine использует esbuild для подстановки define-значений
// (process.env.NODE_ENV и т. п.) в зависимостях. Заменяем на точную текстовую
// подстановку через split/join (для production-сборки этого достаточно).
const rdMarker = 'async function replaceDefine(code, id, define, config) {';
const rdEnd = 'function serializeDefine(define) {';
const rdi = out.indexOf(rdMarker);
const rde = out.indexOf(rdEnd, rdi);
if (rdi !== -1 && rde !== -1 && !out.includes('PATCHED: textual define replacement')) {
  const rdReplacement = [
    'async function replaceDefine(code, id, define, config) {',
    '  // PATCHED: textual define replacement (no esbuild) — sandbox compat',
    '  let out = code;',
    '  const keys = Object.keys(define || {}).sort((a, b) => b.length - a.length);',
    '  for (const key of keys) {',
    '    const value = define[key];',
    '    const repl = typeof value === "string" ? value : JSON.stringify(value);',
    '    out = out.split(key).join(repl);',
    '  }',
    '  return { code: out, map: null };',
    '}',
    '',
  ].join('\n');
  out = out.slice(0, rdi) + rdReplacement + out.slice(rde);
  patched = true;
}

if (!patched) {
  console.log('[patch-dsh] уже пропатчено, пропускаю');
  process.exit(0);
}
fs.writeFileSync(target, out);
console.log('[patch-dsh] патч применён:', target);
