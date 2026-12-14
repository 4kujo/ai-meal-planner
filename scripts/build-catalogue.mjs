// The catalogue host accepts a single ES module. Keep the matching rules
// identical to the ones used by the planner when reading saved selections.
import { readFile } from 'node:fs/promises';
const source = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [rules, catalogue, handler] = await Promise.all([
  source('src/lib/productMatch.mjs'), source('server/magnit.mjs'), source('server/worker.mjs'),
]);
const withoutExports = code => code.replace(/^export (?=(?:async )?function )/gm,'');
const worker = [
  'const { isFoodProduct, isProduce, matchesIngredient } = (() => {',
  withoutExports(rules),
  'return { isFoodProduct, isProduce, matchesIngredient };\n})();',
  withoutExports(catalogue.split('export function magnitMiddleware')[0])
    .replace(/^import .*productMatch\.mjs';$/m, '').replace('export { matchesIngredient };',''),
  handler.replace(/^import .*magnit\.mjs';$/m, ''),
].join('\n');
process.stdout.write(worker);
