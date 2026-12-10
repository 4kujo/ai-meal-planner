import type { ShoppingItem } from './types';
import { canonicalProductName, shoppingKey } from './shopping';
import { findCatalogEntryExact, toBaseMeasure } from './catalog';
import { normalizeName } from './format';
import { unitToGrams } from './nutrition';

/** Use the same physical measure for automatic and manually added products. */
export function normalizeShoppingItem<T extends Pick<ShoppingItem, 'name' | 'quantity' | 'unit' | 'category'>>(item: T): T {
  const name = canonicalProductName(item.name, item.category);
  const entry = findCatalogEntryExact(name, item.category);
  // A package has no physical weight until a specific product is selected.
  if (item.unit === 'уп.') return { ...item, name, category: entry?.category ?? item.category };
  let base = toBaseMeasure(item.quantity, item.unit, item.category, name);
  if (entry?.packUnit === 'шт') {
    base = { value: item.unit === 'шт' ? item.quantity : unitToGrams(item.quantity, item.unit, item.category, name) / unitToGrams(1, 'шт', item.category, name), unit: 'шт' };
  } else if (item.unit === 'шт') {
    base = { value: unitToGrams(item.quantity, 'шт', item.category, name), unit: 'г' };
  }
  if(entry?.packUnit==='мл' && base.unit==='г') base.unit='мл';
  if(entry?.packUnit==='г' && base.unit==='мл') base.unit='г';
  return { ...item, name, category: entry?.category ?? item.category, quantity: base.value, unit: base.unit };
}

export function itemKey(item: Pick<ShoppingItem, 'name' | 'unit' | 'category' | 'quantity'>): string {
  const normalized = normalizeShoppingItem(item);
  return shoppingKey(normalized.name, normalized.unit);
}

/** Rebuild the generated part while preserving explicit user decisions. */
export function reconcileShopping(fresh: ShoppingItem[], previous: ShoppingItem[], removedKeys: string[] = []): ShoppingItem[] {
  const old = previous.map(normalizeShoppingItem);
  const used = new Set<string>();
  const result = fresh.filter(i => !removedKeys.includes(i.sourceKey ?? itemKey(i))).map(item => {
    const key = item.sourceKey ?? itemKey(item);
    const match = old.find(i => !used.has(i.id) && (i.sourceKey === key || itemKey(i) === key));
    if (!match) return item;
    used.add(match.id);
    const adjustment = match.manual ? match.quantity : match.quantityOverride ? match.quantity - (match.generatedQuantity ?? match.quantity) : 0;
    const replaced = match.sourceKey && normalizeName(match.name) !== normalizeName(item.name);
    return {
      ...item,
      id: match.id,
      quantity: Math.max(0, Math.round((item.quantity + adjustment) * 1000) / 1000),
      quantityOverride: match.quantityOverride || match.manual,
      checked: match.checked && item.quantity <= (match.generatedQuantity ?? match.quantity),
      haveAtHome: match.haveAtHome,
      optional: match.optionalOverride ? match.optional : item.optional,
      optionalOverride: match.optionalOverride,
      selectedProduct: match.selectedProduct,
      note: match.note,
      ...(replaced ? { name: match.name, category: match.category, unit: match.unit } : {}),
    };
  });
  for (const item of old.filter(i => i.manual && !used.has(i.id))) result.push(item);
  return mergeShoppingRows(result);
}

export function mergeShoppingRows(result: ShoppingItem[]): ShoppingItem[] {
  // An ingredient replaced by an analogue may now match another generated row.
  const merged = new Map<string, ShoppingItem>();
  for (const raw of result) {
    const item = normalizeShoppingItem(raw);
    const key = itemKey(item);
    const existing = merged.get(key);
    if (!existing) { merged.set(key, item); continue; }
    const generated = (existing.generatedQuantity ?? (!existing.manual ? existing.quantity : 0)) + (item.generatedQuantity ?? (!item.manual ? item.quantity : 0));
    const hadManual = existing.manual || item.manual;
    existing.quantity = Math.round((existing.quantity + item.quantity) * 1000) / 1000;
    existing.generatedQuantity = generated;
    existing.manual = existing.manual && item.manual;
    existing.quantityOverride = existing.quantityOverride || item.quantityOverride || hadManual;
    existing.sourceKey ??= item.sourceKey;
    existing.recipeRefs = [...new Set([...existing.recipeRefs, ...item.recipeRefs])];
    existing.optional = Boolean(existing.optional && item.optional);
    existing.haveAtHome = existing.haveAtHome || item.haveAtHome;
    existing.selectedProduct ??= item.selectedProduct;
  }
  return [...merged.values()].filter(i => i.quantity > 0);
}
