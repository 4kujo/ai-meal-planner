// ============ Умный список покупок ============

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpToLine, ClipboardCopy, Home, Plus, RefreshCw, ShoppingBasket, Store, Trash2, X } from 'lucide-react';
import type { IngredientCategoryId, ShoppingItem } from '../lib/types';
import { INGREDIENT_CATEGORIES } from '../lib/types';
import { estimateItemTotal, type ItemEstimate } from '../lib/prices';
import { estimateConsumedCost } from '../lib/prices';
import { isCurrentProduct, purchaseForProduct } from '../lib/magnit';
import { shoppingStats } from '../lib/shopping';
import { useAppStore } from '../lib/store';
import { RECIPES } from '../lib/recipesData';
import { Badge, Button, Card, CheckCircle, EmptyState, Field, ProgressBar, SectionHeader, Select, Stepper, TextInput } from '../components/ui';
import { cls, fmtGrams, fmtMoney, plural } from '../lib/format';
import { DemoNotice } from '../components/Layout';

/** Подпись оценки: «цена за упаковку/кг» и «стоимость покупки» раздельно */
export function formatEstimate(est: ItemEstimate): { unit: string; total: string } {
  if(est.known===false) return {unit:'Размер упаковки уточняется после выбора товара',total:'Нет данных'};
  if (est.kind === 'pack' && est.packsNeeded !== null) {
    const unit = `${fmtMoney(est.pricePerPack ?? 0)}/уп · ${est.packsNeeded} × ${est.packSize ?? ''} ${est.packUnit ?? ''}`;
    return { unit, total: fmtMoney(est.cost) };
  }
  const unit = `${fmtMoney(est.pricePerKg ?? 0)}/кг`;
  return { unit, total: fmtMoney(est.cost) };
}

const recipeTitle = (id: string) => RECIPES.find((r) => r.id === id)?.title ?? id;

export function ShoppingPage() {
  const shopping = useAppStore((s) => s.shopping);
  const city = useAppStore(s=>s.profile.city);
  const storeCode = useAppStore(s=>s.profile.magnitStoreCode);
  const plans = useAppStore((s) => s.plans);
  const toggleChecked = useAppStore((s) => s.toggleItemChecked);
  const toggleHome = useAppStore((s) => s.toggleItemHome);
  const setQty = useAppStore((s) => s.setItemQuantity);
  const setItemOptional = useAppStore((s) => s.setItemOptional);
  const applyItemAnalog = useAppStore((s) => s.applyItemAnalog);
  const addManual = useAppStore((s) => s.addManualItem);
  const removeItem = useAppStore((s) => s.removeItem);
  const rebuild = useAppStore((s) => s.rebuildShopping);
  const clearShopping = useAppStore((s) => s.clearShopping);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [newItem, setNewItem] = useState({ name: '', category: 'vegetables' as IngredientCategoryId, quantity: 1, unit: 'г' });

  const plan = plans.find((p) => p.id === shopping.planId);
  const stats = shoppingStats(shopping.items);

  const mainItems = useMemo(() => shopping.items.filter((i) => !i.optional), [shopping.items]);
  const optionalItems = useMemo(() => shopping.items.filter((i) => i.optional), [shopping.items]);

  const mainTotal = useMemo(
    () => mainItems.filter((i) => !i.haveAtHome).reduce((s, i) => s + estimateItemTotal(i.name, i.category, i.quantity, i.unit).cost, 0),
    [mainItems],
  );
  const optionalTotal = useMemo(
    () => optionalItems.filter(i=>!i.haveAtHome).reduce((s, i) => s + estimateItemTotal(i.name, i.category, i.quantity, i.unit).cost, 0),
    [optionalItems],
  );

  const grouped = useMemo(() => {
    const map = new Map<IngredientCategoryId, ShoppingItem[]>();
    for (const item of mainItems) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push(item);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [mainItems]);

  const addItem = () => {
    if (!newItem.name.trim()) return;
    addManual({
      name: newItem.name.trim(),
      category: newItem.category,
      quantity: newItem.quantity,
      unit: newItem.unit,
    });
    setNewItem({ name: '', category: 'vegetables', quantity: 1, unit: 'г' });
    pushToast('success', 'Товар добавлен в список');
  };

  const copyList = async () => {
    const text = shopping.items
      .filter((i) => !i.haveAtHome)
      .map((i) => `• ${i.name} — ${fmtGrams(i.quantity, i.unit)}${i.optional ? ' (опционально)' : ''}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      pushToast('success', 'Список скопирован в буфер обмена');
    } catch {
      pushToast('error', 'Не удалось скопировать (браузер запретил доступ)');
    }
  };

  if (shopping.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          emoji="🛒"
          title="Список покупок пуст"
          text="Утвердите меню в плане питания — все ингредиенты всех блюд автоматически объединятся в единый список с суммированными количествами."
          action={
            <Link to={shopping.planId ? `/plans/${shopping.planId}` : '/plans'} className="btn-primary">
              <ShoppingBasket size={16} /> К моему меню
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeader
        title="Список покупок"
        subtitle={
          plan
            ? `Собран из утверждённого меню «${plan.title}» — одинаковые продукты суммированы в одну позицию`
            : 'Одинаковые продукты из разных блюд объединены в одну позицию'
        }
        right={
          <div className="flex gap-2">
            <Button variant="outline" onClick={copyList}>
              <ClipboardCopy size={15} /> Скопировать
            </Button>
            <Button onClick={() => navigate('/stores')}>
              <Store size={15} /> Выбрать марки
            </Button>
          </div>
        }
      />

      {/* Подсказки */}
      <div className="mb-4 rounded-3xl border border-brand-100 bg-brand-50/60 px-5 py-3.5">
        <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs font-semibold text-ink-600">
          <span>🏠 Отметьте «есть дома» — товар не попадёт в расчёт стоимости</span>
          <span>📦 Упаковки считаются с округлением вверх: 700 г при упаковке 500 г = 2 шт.</span>
          <span>⚖️ Перевод штук и ложек в вес приблизительный; количество можно уточнить.</span>
          <span>🧾 Необязательные по рецепту ингредиенты вынесены в блок «Опционально» и не влияют на стоимость основной корзины</span>
        </div>
      </div>

      {/* Сводка */}
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-3xl">🧺</span>
            <div>
              <p className="font-display text-lg font-semibold text-ink-900">
                {stats.bought} из {stats.mainCount} основных куплено
              </p>
              <p className="text-xs font-bold text-ink-400">
                {stats.atHome > 0 && `${stats.atHome} уже есть дома · `}Упаковки, оценка: ≈ {fmtMoney(mainTotal)}
                {optionalItems.length > 0 && <> · ≈ {fmtMoney(optionalTotal)} опционально</>}
              </p>
              <p className="mt-1 text-xs text-ink-500">Расход продуктов: ≈ {fmtMoney(estimateConsumedCost(mainItems.filter(i=>!i.haveAtHome)))}</p>
              {shopping.items.some(i=>i.unit==='уп.'&&!i.haveAtHome)&&<p className="mt-1 text-xs text-amber-800">Позиции в упаковках без известного размера не включены в оценку. Выберите конкретный товар в Магните.</p>}
              <p className="mt-1 text-xs text-ink-500">Подтверждённая сумма выбранных товаров — в корзине Магнита.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={rebuild} disabled={!shopping.planId}>
              <RefreshCw size={14} /> Пересобрать из плана
            </Button>
            <Button size="sm" variant="ghost" onClick={clearShopping} className="hover:!bg-red-50 hover:!text-red-600">
              <Trash2 size={14} /> Очистить
            </Button>
          </div>
        </div>
        <ProgressBar className="mt-4" value={(stats.bought / Math.max(1, stats.mainCount)) * 100} />
      </Card>

      {/* Основные товары */}
      {grouped.map(([catId, items]) => (
        <Card key={catId} className="mb-4 overflow-hidden">
          <div className="border-b border-ink-900/5 bg-cream-50/70 px-5 py-3">
            <p className="text-xs font-extrabold tracking-wider text-ink-400 uppercase">
              {INGREDIENT_CATEGORIES.find((c) => c.id === catId)?.emoji}{' '}
              {INGREDIENT_CATEGORIES.find((c) => c.id === catId)?.label}
              <span className="ml-2 font-bold text-ink-300">({items.length})</span>
            </p>
          </div>
          <div className="divide-y divide-ink-900/5">
            {items.map((item) => {
              const est = estimateItemTotal(item.name, item.category, item.quantity, item.unit);
              const selected = isCurrentProduct(item.selectedProduct,city,storeCode,item.name) ? item.selectedProduct : undefined;
              const actual = selected ? purchaseForProduct(selected,item) : null;
              const estLabel = formatEstimate(est);
              return (
                <div
                  key={item.id}
                  className={cls('flex flex-wrap items-center gap-3 px-5 py-3 transition-colors', item.checked && 'bg-brand-50/50')}
                >
                  <CheckCircle checked={item.checked} onClick={() => toggleChecked(item.id)} />
                  <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-0">
                    <p className={cls('truncate text-sm font-extrabold', item.checked || item.haveAtHome ? 'text-ink-300 line-through' : 'text-ink-900')}>
                      {item.name}
                    </p>
                    {selected && !item.haveAtHome && <p className="mt-1 text-xs font-medium text-brand-700">{selected.name} · {actual ? fmtMoney(actual.totalCost) : 'Нет данных'}</p>}
                    <p className="text-[11px] font-semibold text-ink-300">
                      {item.manual ? 'добавлено вручную' : item.recipeRefs.length > 0 ? `в ${item.recipeRefs.length} ${plural(item.recipeRefs.length, 'блюде', 'блюдах', 'блюдах')}` : ''}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold text-ink-400">
                      {item.haveAtHome ? (
                        <span className="text-brand-600">🏠 уже есть дома</span>
                      ) : (
                        <>
                          <span>Оценка: {estLabel.unit}</span>
                          <span className="mx-1.5 text-ink-200">·</span>
                          <span className="font-extrabold text-ink-700">к покупке: {estLabel.total}</span>
                          {est.packsNeeded !== null && est.packsNeeded > 1 && (
                            <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                              {est.packsNeeded} уп.
                            </span>
                          )}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-1.5">
                  {(
                    <button
                      type="button"
                      title={item.haveAtHome ? 'Уже есть дома — нажмите, чтобы убрать отметку' : 'Отметить «уже есть дома»'}
                      onClick={() => toggleHome(item.id)}
                      className={cls(
                        'btn-icon h-8 w-8',
                        item.haveAtHome ? '!bg-brand-600 !text-white' : 'opacity-60 hover:opacity-100',
                      )}
                    >
                      <Home size={14} />
                    </button>
                  )}
                  <button type="button" className="btn-icon h-8 w-8 text-amber-700" title="Сделать опциональным" aria-label={`Сделать ${item.name} опциональным`} onClick={()=>setItemOptional(item.id,true)}>↧</button>
                  <Stepper value={item.quantity} onChange={(v) => setQty(item.id, v)} min={0.5} step={0.5} />
                  <span className="w-8 text-right text-xs font-extrabold text-ink-400">{item.unit}</span>
                  <button type="button" className="btn-icon hover:!bg-red-50 hover:!text-red-600" onClick={() => removeItem(item.id)} title="Удалить">
                    <X size={15} />
                  </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}

      {/* Опциональные товары */}
      {optionalItems.length > 0 && (
        <Card className="mb-4 overflow-hidden border-amber-200">
          <div className="border-b border-amber-200/60 bg-amber-50/70 px-5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold tracking-wider text-amber-700 uppercase">
                🧾 Опционально ({optionalItems.length}) · ≈ {fmtMoney(optionalTotal)}
              </p>
              <p className="text-[11px] font-bold text-amber-700/80">
                не влияют на стоимость основной корзины Магнита
              </p>
            </div>
          </div>
          <div className="divide-y divide-amber-100">
            {optionalItems.map((item) => {
              const est = estimateItemTotal(item.name, item.category, item.quantity, item.unit);
              const estLabel = formatEstimate(est);
              return (
                <div key={item.id} className={cls('px-5 py-3.5', item.checked && 'bg-brand-50/40')}>
                  <div className="flex items-center gap-3">
                    <CheckCircle checked={item.checked} onClick={() => toggleChecked(item.id)} />
                    <div className="min-w-0 flex-1">
                      <p className={cls('text-sm font-extrabold', item.checked ? 'text-ink-300 line-through' : 'text-ink-900')}>
                        {item.name}
                        <span className="ml-2 text-xs font-bold text-ink-400 tabular-nums">
                          {fmtGrams(item.quantity, item.unit)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-ink-400">
                        для: {item.recipeRefs.map(recipeTitle).join(', ')}
                      </p>
                      {item.optionalReason && (
                        <p className="mt-1 text-[11px] font-semibold text-amber-700">
                          почему опционально: {item.optionalReason}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] font-bold text-ink-400">
                        <span>{estLabel.unit}</span>
                        <span className="mx-1.5 text-ink-200">·</span>
                        <span className="font-extrabold text-ink-700">≈ {estLabel.total}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-brand-500"
                        onClick={() => {
                          setItemOptional(item.id, false);
                          pushToast('success', `«${item.name}» добавлен в основную корзину`);
                        }}
                        title="Переместить в основную корзину — товар начнёт учитываться в расчётах"
                      >
                        <ArrowUpToLine size={12} /> В основную корзину
                      </button>
                      {item.optionalAnalog && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-amber-700 transition hover:bg-amber-50"
                          onClick={() => {
                            applyItemAnalog(item.id, item.optionalAnalog!);
                            pushToast('success', `Заменено на «${item.optionalAnalog}» и добавлено в основную корзину`);
                          }}
                          title="Заменить доступным аналогом"
                        >
                          ⇄ аналог: {item.optionalAnalog}
                        </button>
                      )}
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                        onClick={() => {
                          removeItem(item.id);
                          pushToast('info', `«${item.name}» исключён из покупок — рецепт не изменён`);
                        }}
                        title="Исключить из покупок (в рецепте ингредиент останется)"
                      >
                        <X size={12} /> Исключить
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Добавить товар */}
      <Card className="p-5">
        <h3 className="font-display text-lg font-semibold text-ink-900">Добавить свой товар</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
          <TextInput value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} placeholder="Название, например: кофе" onKeyDown={(e) => e.key === 'Enter' && addItem()} />
          <Select value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value as IngredientCategoryId })} className="w-full sm:w-44">
            {INGREDIENT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </Select>
          <TextInput type="number" value={newItem.quantity} min={0.1} onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) || 1 })} className="w-24" />
          <Select value={newItem.unit} onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })} className="w-full sm:w-28">
            {['г', 'кг', 'мл', 'л', 'шт', 'уп.'].map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
          <Button onClick={addItem}>
            <Plus size={15} /> Добавить
          </Button>
        </div>
      </Card>

      <div className="mt-6">
        <DemoNotice />
      </div>
    </div>
  );
}
