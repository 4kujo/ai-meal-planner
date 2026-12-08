// ============ Умный список покупок ============

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCopy, Home, Plus, RefreshCw, ShoppingBasket, Store, Trash2, X } from 'lucide-react';
import type { IngredientCategoryId } from '../lib/types';
import { INGREDIENT_CATEGORIES } from '../lib/types';
import { estimateItemPrice } from '../lib/prices';
import { shoppingStats } from '../lib/shopping';
import { useAppStore } from '../lib/store';
import { Badge, Button, Card, CheckCircle, EmptyState, Field, ProgressBar, SectionHeader, Select, Stepper, TextInput } from '../components/ui';
import { cls, fmtGrams, fmtMoney, plural } from '../lib/format';
import { DemoNotice } from '../components/Layout';

export function ShoppingPage() {
  const shopping = useAppStore((s) => s.shopping);
  const plans = useAppStore((s) => s.plans);
  const toggleChecked = useAppStore((s) => s.toggleItemChecked);
  const toggleHome = useAppStore((s) => s.toggleItemHome);
  const setQty = useAppStore((s) => s.setItemQuantity);
  const addManual = useAppStore((s) => s.addManualItem);
  const removeItem = useAppStore((s) => s.removeItem);
  const rebuild = useAppStore((s) => s.rebuildShopping);
  const clearShopping = useAppStore((s) => s.clearShopping);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [newItem, setNewItem] = useState({ name: '', category: 'vegetables' as IngredientCategoryId, quantity: 1, unit: 'г' });

  const plan = plans.find((p) => p.id === shopping.planId);
  const stats = shoppingStats(shopping.items);
  const total = useMemo(
    () => shopping.items.filter((i) => !i.haveAtHome).reduce((s, i) => s + estimateItemPrice('pyaterochka', i.name, i.category, i.quantity, i.unit), 0),
    [shopping.items],
  );

  const grouped = useMemo(() => {
    const map = new Map<IngredientCategoryId, typeof shopping.items>();
    for (const item of shopping.items) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push(item);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [shopping.items]);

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
      .map((i) => `• ${i.name} — ${fmtGrams(i.quantity, i.unit)}`)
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
            ? `Собран из утверждённого меню «${plan.title}» — одинаковые продукты суммированы`
            : 'Одинаковые продукты из разных блюд объединены в одну позицию'
        }
        right={
          <div className="flex gap-2">
            <Button variant="outline" onClick={copyList}>
              <ClipboardCopy size={15} /> Скопировать
            </Button>
            <Button onClick={() => navigate('/stores')}>
              <Store size={15} /> Сравнить цены
            </Button>
          </div>
        }
      />

      {/* Прогресс */}
      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-3xl">🧺</span>
            <div>
              <p className="font-display text-lg font-semibold text-ink-900">
                {stats.bought} из {stats.total} куплено
              </p>
              <p className="text-xs font-bold text-ink-400">
                {stats.atHome > 0 && `${stats.atHome} уже есть дома · `}≈ {fmtMoney(total)} на всё
              </p>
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
        <ProgressBar className="mt-4" value={(stats.bought / Math.max(1, stats.total)) * 100} />
      </Card>

      {/* Категории */}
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
            {items.map((item) => (
              <div
                key={item.id}
                className={cls('flex items-center gap-3 px-5 py-3 transition-colors', item.checked && 'bg-brand-50/50')}
              >
                <CheckCircle checked={item.checked} onClick={() => toggleChecked(item.id)} />
                <div className="min-w-0 flex-1">
                  <p className={cls('truncate text-sm font-extrabold', item.checked ? 'text-ink-300 line-through' : 'text-ink-900')}>
                    {item.name}
                  </p>
                  <p className="text-[11px] font-semibold text-ink-300">
                    {item.manual ? 'добавлено вручную' : item.recipeRefs.length > 0 ? `в ${item.recipeRefs.length} ${plural(item.recipeRefs.length, 'блюде', 'блюдах', 'блюдах')}` : ''}
                    {' · '}≈ {fmtMoney(estimateItemPrice('pyaterochka', item.name, item.category, item.quantity, item.unit))}
                  </p>
                </div>
                {!item.manual && (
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
                <Stepper value={item.quantity} onChange={(v) => setQty(item.id, v)} min={0.5} step={0.5} />
                <span className="w-8 text-right text-xs font-extrabold text-ink-400">{item.unit}</span>
                <button type="button" className="btn-icon hover:!bg-red-50 hover:!text-red-600" onClick={() => removeItem(item.id)} title="Удалить">
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      ))}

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
