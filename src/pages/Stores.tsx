// ============ Сравнение цен в магазинах ============

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronDown, PiggyBank, ShoppingCart, Store as StoreIcon } from 'lucide-react';
import type { ComparisonResult, StoreId } from '../lib/types';
import { STORES } from '../lib/types';
import { compareShoppingList } from '../lib/prices';
import { useAppStore } from '../lib/store';
import { Badge, Button, Card, EmptyState, Field, ProgressBar, SectionHeader, Select, Skeleton, Stepper } from '../components/ui';
import { cls, fmtGrams, fmtMoney } from '../lib/format';
import { DemoNotice } from '../components/Layout';

const storeById = (id: StoreId) => STORES.find((s) => s.id === id)!;

export function StoresPage() {
  const items = useAppStore((s) => s.shopping.items);
  const [mode, setMode] = useState<'single' | 'split'>('single');
  const [extraCost, setExtraCost] = useState(199);
  const [maxStores, setMaxStores] = useState(4);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [openStore, setOpenStore] = useState<StoreId | null>(null);

  const activeItems = items.filter((i) => !i.haveAtHome);

  const run = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await compareShoppingList(items, mode, { extraCostPerStore: extraCost, maxStores: mode === 'split' ? maxStores : 1 });
      setResult(res);
    } catch (e) {
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          emoji="🏪"
          title="Нечего сравнивать"
          text="Сначала утвердите меню — сайт соберёт список покупок, а здесь вы сравните стоимость корзины в Пятёрочке, Магните, Ленте и Чижике."
          action={
            <Link to="/plans" className="btn-primary">
              К моему меню
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeader
        title="Сравнение магазинов"
        subtitle={`Корзина из ${activeItems.length} позиций · Пятёрочка, Магнит, Лента, Чижик`}
      />

      {/* Режимы */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <ModeCard
          active={mode === 'single'}
          onClick={() => setMode('single')}
          emoji="🛒"
          title="Одна корзина в одном магазине"
          text="Все продукты в одном месте — сравним полную стоимость корзины в каждой сети"
        />
        <ModeCard
          active={mode === 'split'}
          onClick={() => setMode('split')}
          emoji="🧠"
          title="Максимальная экономия"
          text="ИИ распределит продукты по магазинам с учётом наличия и затрат на дорогу"
        />
      </div>

      {/* Настройки */}
      <Card className="mb-6 p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          {mode === 'split' && (
            <>
              <Field label="Доп. расходы за каждый магазин" hint="Дорога и время — добавляются за каждый магазин после первого">
                <div className="flex items-center gap-3">
                  <Stepper value={extraCost} onChange={setExtraCost} min={0} max={1000} step={50} suffix="₽" />
                </div>
              </Field>
              <Field label="Максимум магазинов">
                <Select value={maxStores} onChange={(e) => setMaxStores(Number(e.target.value))}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'магазин' : n < 5 ? 'магазина' : 'магазинов'}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          )}
          <div className={cls('flex items-end', mode === 'single' && 'sm:col-span-3')}>
            <Button className="w-full sm:w-auto" onClick={run} disabled={loading}>
              <ShoppingCart size={16} /> {loading ? 'Считаем…' : 'Сравнить цены'}
            </Button>
          </div>
        </div>
        <p className="mt-4 text-xs font-bold text-amber-700">
          🧪 Демо-режим: цены — ориентировочная оценка, наличие — имитация. Для реальных данных подключите API магазинов
          через серверный прокси (см. README).
        </p>
      </Card>

      {/* Загрузка */}
      {loading && (
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="animate-float text-3xl">🛒</span>
            <p className="font-display text-lg font-semibold text-ink-900">Запрашиваем цены в 4 магазинах…</p>
          </div>
          <Skeleton className="h-3 w-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        </Card>
      )}

      {/* Результат: одна корзина */}
      {result && result.mode === 'single' && <SingleResult result={result} openStore={openStore} setOpenStore={setOpenStore} />}

      {/* Результат: распределение */}
      {result && result.mode === 'split' && <SplitResult result={result} />}

      <div className="mt-8">
        <DemoNotice />
      </div>
    </div>
  );
}

function ModeCard({ active, onClick, emoji, title, text }: { active: boolean; onClick: () => void; emoji: string; title: string; text: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cls(
        'rounded-3xl border-2 p-5 text-left transition-all duration-200',
        active ? 'border-brand-600 bg-brand-50 shadow-glow' : 'border-ink-900/10 bg-white hover:border-brand-300',
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-3xl">{emoji}</span>
        {active && <BadgeCheck size={18} className="text-brand-600" />}
      </div>
      <p className="mt-2 font-display text-lg font-semibold text-ink-900">{title}</p>
      <p className="mt-1 text-xs font-semibold text-ink-500">{text}</p>
    </button>
  );
}

function SingleResult({
  result,
  openStore,
  setOpenStore,
}: {
  result: ComparisonResult;
  openStore: StoreId | null;
  setOpenStore: (s: StoreId | null) => void;
}) {
  const sorted = [...result.baskets].sort((a, b) => a.total - b.total);
  const best = sorted[0];

  return (
    <div className="space-y-4">
      {/* Таблица сравнения */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-ink-900/5 bg-cream-50/70 text-left text-xs font-extrabold tracking-wider text-ink-400 uppercase">
                <th className="px-5 py-3.5">Магазин</th>
                <th className="px-5 py-3.5">Стоимость корзины</th>
                <th className="px-5 py-3.5">Экономия</th>
                <th className="px-5 py-3.5">Наличие</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((b) => {
                const store = storeById(b.storeId);
                const isBest = b.storeId === best.storeId;
                return (
                  <tr key={b.storeId} className={cls('border-b border-ink-900/5 last:border-0', isBest && 'bg-brand-50/60')}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl text-base font-extrabold text-white" style={{ backgroundColor: store.color }}>
                          {store.emoji}
                        </span>
                        <div>
                          <p className="font-extrabold text-ink-900">
                            {store.name}{' '}
                            {isBest && (
                              <Badge tone="green" className="ml-1">
                                🏆 выгоднее всего
                              </Badge>
                            )}
                          </p>
                          <p className="text-[11px] font-semibold text-ink-400">{store.tagline}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-lg font-extrabold text-ink-900 tabular-nums">{fmtMoney(b.total)}</td>
                    <td className="px-5 py-4 font-bold text-ink-500 tabular-nums">{isBest ? '—' : `+${fmtMoney(b.savingsVsBest)}`}</td>
                    <td className="px-5 py-4">
                      {b.allInStock ? (
                        <Badge tone="green">всё в наличии</Badge>
                      ) : (
                        <Badge tone="red">{b.missingCount} нет в наличии</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-ink-900/5 bg-amber-50/70 px-5 py-3 text-xs font-bold text-amber-800">
          🧪 DEMO: цены сгенерированы как ориентировочная оценка и могут отличаться от реальных каталогов магазинов.
        </p>
      </Card>

      {/* Детализация по магазинам */}
      {sorted.map((b) => {
        const store = storeById(b.storeId);
        const open = openStore === b.storeId;
        return (
          <Card key={b.storeId} className="overflow-hidden">
            <button type="button" className="flex w-full items-center justify-between px-5 py-4 text-left" onClick={() => setOpenStore(open ? null : b.storeId)}>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl text-base text-white" style={{ backgroundColor: store.color }}>
                  {store.emoji}
                </span>
                <div>
                  <p className="font-display text-base font-semibold text-ink-900">{store.name}</p>
                  <p className="text-xs font-bold text-ink-400">{b.offers.length} позиций · {fmtMoney(b.total)}</p>
                </div>
              </div>
              <ChevronDown size={18} className={cls('text-ink-300 transition-transform', open && 'rotate-180')} />
            </button>
            {open && (
              <div className="divide-y divide-ink-900/5 border-t border-ink-900/5">
                {b.offers.map((o) => (
                  <div key={o.productName} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={cls('font-bold', o.price === null ? 'text-ink-300' : 'text-ink-800')}>{o.productName}</span>
                      {o.isAnalog && o.analogOf && (
                        <Badge tone="blue">аналог: {o.analogOf}</Badge>
                      )}
                      {!o.inStock && !o.isAnalog && <Badge tone="red">нет в наличии</Badge>}
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-ink-900 tabular-nums">
                      {o.price === null ? '—' : `${fmtMoney(o.price)}`}
                      <span className="ml-1.5 text-xs font-semibold text-ink-300">{fmtGrams(o.qty, o.unit)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function SplitResult({ result }: { result: ComparisonResult }) {
  const byStore = useMemo(() => {
    const map = new Map<StoreId, typeof result.allocation>();
    for (const a of result.allocation) {
      if (!map.has(a.storeId)) map.set(a.storeId, []);
      map.get(a.storeId)!.push(a);
    }
    return [...map.entries()];
  }, [result.allocation]);

  const saved = result.savingsVsSingleBest ?? 0;

  return (
    <div className="space-y-4">
      <Card className="border-brand-200 bg-brand-50/70 p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-brand-700/70 uppercase">Итоговая стоимость</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{fmtMoney(result.totalCost)}</p>
            <p className="text-xs font-semibold text-ink-400">
              вкл. {fmtMoney(result.extraCosts)} на {Math.max(0, result.storesUsed - 1)} доп. {result.storesUsed - 1 === 1 ? 'магазин' : 'магазина'}
            </p>
          </div>
          <div>
            <p className="text-xs font-extrabold tracking-wider text-brand-700/70 uppercase">Задействовано магазинов</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{result.storesUsed}</p>
            <p className="text-xs font-semibold text-ink-400">из 4 возможных</p>
          </div>
          <div>
            <p className="text-xs font-extrabold tracking-wider text-brand-700/70 uppercase">Экономия против одной корзины</p>
            <p className={cls('mt-1 font-display text-3xl font-semibold', saved >= 0 ? 'text-brand-600' : 'text-red-500')}>
              {saved >= 0 ? fmtMoney(saved) : `−${fmtMoney(-saved)}`}
            </p>
            <p className="text-xs font-semibold text-ink-400">{saved >= 0 ? 'выгоднее распределить покупки' : 'выгоднее купить всё в одном месте'}</p>
          </div>
        </div>
        {saved < 0 && (
          <p className="mt-4 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-bold text-ink-600">
            <PiggyBank size={14} className="text-ink-400" /> С учётом расходов на дорогу выгоднее режим «одна корзина». Уменьшите доп. расходы или число магазинов.
          </p>
        )}
      </Card>

      <p className="flex items-center gap-2 text-xs font-bold text-amber-700">
        🧪 DEMO: распределение рассчитано по ориентировочным ценам и имитации наличия товаров.
      </p>

      {byStore.map(([storeId, lines]) => {
        const store = storeById(storeId);
        const subtotal = lines.reduce((s, l) => s + l.price, 0);
        return (
          <Card key={storeId} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-900/5 px-5 py-3.5" style={{ backgroundColor: `${store.color}10` }}>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl text-base text-white" style={{ backgroundColor: store.color }}>
                  {store.emoji}
                </span>
                <div>
                  <p className="font-display text-base font-semibold text-ink-900">{store.name}</p>
                  <p className="text-xs font-bold text-ink-400">{lines.length} позиций</p>
                </div>
              </div>
              <p className="font-display text-lg font-semibold text-ink-900">{fmtMoney(subtotal)}</p>
            </div>
            <div className="divide-y divide-ink-900/5">
              {lines.map((l) => (
                <div key={`${storeId}-${l.productName}`} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-bold text-ink-800">{l.productName}</span>
                    {l.isAnalog && <Badge tone="blue">аналог</Badge>}
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-ink-900 tabular-nums">
                    {fmtMoney(l.price)} <span className="ml-1 text-xs font-semibold text-ink-300">{fmtGrams(l.qty, l.unit)}</span>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function storeName(id: StoreId): string {
  return storeById(id).name;
}
