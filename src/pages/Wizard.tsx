// ============ Создание меню: пошаговый визард (5 шагов) ============

import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CuisineId, IngredientCategoryId, MealPlan, PlanVariant, WizardSettings } from '../lib/types';
import { CUISINES, DIET_MODES, DEFAULT_SETTINGS, INGREDIENT_CATEGORIES, MEAL_SLOTS } from '../lib/types';
import { Badge, Button, Card, Chip, Field, ProgressBar, Select, Stepper, TextInput } from '../components/ui';
import { ALLERGEN_SHORTCUTS, POPULAR_PRODUCTS, searchProducts } from '../lib/exclusions';
import { generateMenu } from '../lib/ai/client';
import { useAppStore } from '../lib/store';
import { cls, datePlusDays, fmtMoney, plural, uid } from '../lib/format';
import { planMetrics } from '../lib/planMetrics';
import { RECIPES } from '../lib/recipesData';
import { DemoNotice } from '../components/Layout';

const STEPS = [
  { n: 1, title: 'Кухня', emoji: '🍜' },
  { n: 2, title: 'Исключения', emoji: '🚫' },
  { n: 3, title: 'Питание', emoji: '🎯' },
  { n: 4, title: 'План', emoji: '📅' },
  { n: 5, title: 'Генерация', emoji: '✨' },
];

const DAY_OPTIONS = [3, 5, 7, 14];
const TIME_OPTIONS = [
  { value: 0, label: 'Не важно' },
  { value: 15, label: 'до 15 минут' },
  { value: 30, label: 'до 30 минут' },
  { value: 45, label: 'до 45 минут' },
  { value: 60, label: 'до 60 минут' },
];

export function WizardPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preferences = useAppStore((s) => s.preferences);
  const saveSettings = useAppStore((s) => s.saveSettings);
  const addPlan = useAppStore((s) => s.addPlan);
  const pushToast = useAppStore((s) => s.pushToast);

  const presetCuisine = params.get('cuisine') as CuisineId | null;

  const [step, setStep] = useState(1);
  const [settings, setSettings] = useState<WizardSettings>(() => {
    const s = { ...(preferences.settings ?? DEFAULT_SETTINGS) };
    if (presetCuisine && !s.cuisines.includes(presetCuisine)) {
      s.cuisines = [...s.cuisines, presetCuisine];
    }
    return s;
  });
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState({ stage: '', percent: 0 });
  const [variants, setVariants] = useState<PlanVariant[] | null>(null);
  const [source, setSource] = useState<'demo' | 'ai'>('demo');
  const [fallbackReason, setFallbackReason] = useState<string | undefined>();
  const [saveToProfile, setSaveToProfile] = useState(true);

  const patch = (p: Partial<WizardSettings>) => setSettings((s) => ({ ...s, ...p }));

  const mealsPerDay = settings.mealSlots.length;

  const handleGenerate = async () => {
    setGenerating(true);
    setVariants(null);
    try {
      const result = await generateMenu({
        settings: { ...settings, mealsPerDay },
        onProgress: (stage, percent) => setProgress({ stage, percent }),
      });
      setVariants(result.variants);
      setSource(result.source);
      setFallbackReason(result.fallbackReason);
      if (result.source === 'ai') pushToast('success', 'Меню сгенерировано ИИ');
    } catch (e) {
      pushToast('error', e instanceof Error ? e.message : 'Не удалось сгенерировать меню');
    } finally {
      setGenerating(false);
    }
  };

  const handleChoose = (variant: PlanVariant) => {
    if (!variants) return;
    if (saveToProfile) saveSettings({ ...settings, mealsPerDay });
    const plan: MealPlan = {
      id: uid(),
      title: `${settings.days} ${plural(settings.days, 'день', 'дня', 'дней')} · ${settings.persons} ${plural(settings.persons, 'человек', 'человека', 'человек')}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      settings: { ...settings, mealsPerDay },
      variants,
      selectedVariantId: null,
      status: 'draft',
    };
    addPlan(plan);
    pushToast('success', 'План сохранён — выберите вариант меню');
    navigate(`/plans/${plan.id}`);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="h-display">Составим ваше меню</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-ink-500">
          Пять коротких шагов — и ИИ предложит варианты меню с рецептами, КБЖУ и ценами
        </p>
      </div>

      {/* Прогресс */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          {STEPS.map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => !generating && s.n < step && setStep(s.n)}
              className={cls('flex flex-1 flex-col items-center gap-1.5', s.n <= step && 'cursor-pointer')}
            >
              <span
                className={cls(
                  'flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-extrabold transition-all duration-300',
                  s.n < step && 'bg-brand-600 text-white shadow-soft',
                  s.n === step && 'bg-brand-600 text-white shadow-lift ring-4 ring-brand-200',
                  s.n > step && 'bg-cream-200 text-ink-400',
                )}
              >
                {s.n < step ? <Check size={16} strokeWidth={3} /> : s.emoji}
              </span>
              <span className={cls('hidden text-xs font-extrabold sm:block', s.n === step ? 'text-ink-900' : 'text-ink-400')}>
                {s.title}
              </span>
            </button>
          ))}
        </div>
        <ProgressBar value={(step / STEPS.length) * 100} />
      </div>

      {/* Шаг 1: кухни */}
      {step === 1 && (
        <div className="animate-fade-up">
          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink-900">Какие кухни вы любите?</h2>
            <p className="mt-1.5 text-sm font-medium text-ink-500">Выберите одну или несколько — можно любые сочетания</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {CUISINES.map((c) => {
                const active = settings.cuisines.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      patch({
                        cuisines: active ? settings.cuisines.filter((x) => x !== c.id) : [...settings.cuisines, c.id],
                      })
                    }
                    className={cls(
                      'flex flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left transition-all duration-200',
                      active
                        ? 'border-brand-600 bg-brand-50 shadow-glow'
                        : 'border-ink-900/10 bg-white hover:border-brand-300',
                    )}
                  >
                    <span className="text-2xl">{c.emoji}</span>
                    <span className="text-sm font-extrabold text-ink-900">{c.label}</span>
                    <span className="text-[11px] font-semibold text-ink-400">{c.description}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Chip onClick={() => patch({ cuisines: [] })} active={settings.cuisines.length === 0}>
                🌍 Любая кухня
              </Chip>
              <span className="text-xs font-semibold text-ink-400">
                {settings.cuisines.length === 0
                  ? 'Не выбрано — подойдут блюда всех кухонь'
                  : `Выбрано: ${settings.cuisines.length}`}
              </span>
            </div>
            <div className="mt-6">
              <Field label="Своя тематика (необязательно)" hint="Например: «лёгкие салаты», «блюда на гриле», «детское меню»">
                <TextInput
                  value={settings.customTheme}
                  onChange={(e) => patch({ customTheme: e.target.value })}
                  placeholder="Например: сытные супы, гриль, десерты…"
                />
              </Field>
            </div>
          </Card>
        </div>
      )}

      {/* Шаг 2: исключения */}
      {step === 2 && <StepExclusions settings={settings} patch={patch} />}

      {/* Шаг 3: питание */}
      {step === 3 && <StepNutrition settings={settings} patch={patch} />}

      {/* Шаг 4: план */}
      {step === 4 && <StepPlan settings={settings} patch={patch} mealsPerDay={mealsPerDay} />}

      {/* Шаг 5: генерация */}
      {step === 5 && (
        <div className="animate-fade-up">
          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink-900">Проверьте настройки</h2>
            <SummaryGrid settings={settings} />
            <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-sm font-bold text-ink-700">
              <input
                type="checkbox"
                checked={saveToProfile}
                onChange={(e) => setSaveToProfile(e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              Сохранить настройки в профиль
            </label>

            {!generating && !variants && (
              <div className="mt-6 flex flex-col items-center gap-4 py-6">
                <Button size="lg" onClick={handleGenerate}>
                  <Sparkles size={18} /> Сгенерировать варианты меню
                </Button>
                <p className="text-xs font-semibold text-ink-400">Генерация занимает несколько секунд</p>
              </div>
            )}

            {generating && (
              <div className="mt-8 rounded-3xl border border-brand-100 bg-brand-50/60 p-8 text-center">
                <div className="animate-float mx-auto text-5xl">🧑‍🍳</div>
                <p className="mt-4 font-display text-xl font-semibold text-ink-900">{progress.stage}</p>
                <div className="mx-auto mt-4 max-w-sm">
                  <ProgressBar value={progress.percent} />
                </div>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  <Badge tone="cream">учитываем исключения</Badge>
                  <Badge tone="cream">считаем КБЖУ</Badge>
                  <Badge tone="cream">оцениваем стоимость</Badge>
                </div>
              </div>
            )}

            {variants && !generating && (
              <div className="mt-6">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-semibold text-ink-900">Готово! Варианты меню:</h3>
                  <Badge tone={source === 'ai' ? 'green' : 'amber'}>
                    {source === 'ai' ? '🤖 сгенерировано ИИ' : '🧪 демо-движок'}
                  </Badge>
                </div>
                {fallbackReason && (
                  <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800">
                    ⚠️ Реальный ИИ недоступен ({fallbackReason}) — использован локальный демо-движок.
                  </p>
                )}
                <div className="grid gap-4 lg:grid-cols-3">
                  {variants.map((v, i) => (
                    <VariantPreview key={v.id} variant={v} settings={settings} index={i} onChoose={() => handleChoose(v)} />
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Навигация */}
      {step < 5 && (
        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}>
            <ArrowLeft size={16} /> Назад
          </Button>
          <Button onClick={() => setStep((s) => s + 1)} disabled={mealsPerDay === 0 && step === 4}>
            Далее <ArrowRight size={16} />
          </Button>
        </div>
      )}
      {step === 5 && (
        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep(4)}>
            <ArrowLeft size={16} /> Назад к настройкам
          </Button>
          {variants && (
            <Button variant="soft" onClick={() => { setVariants(null); handleGenerate(); }}>
              <Sparkles size={15} /> Перегенерировать
            </Button>
          )}
        </div>
      )}

      <div className="mt-8">
        <DemoNotice />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Шаг 2
// ---------------------------------------------------------------------------

function StepExclusions({
  settings,
  patch,
}: {
  settings: WizardSettings;
  patch: (p: Partial<WizardSettings>) => void;
}) {
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState('');

  const products = useMemo(() => searchProducts(query), [query]);
  const excludedSet = new Set(settings.excludedProducts);

  const toggleProduct = (name: string) => {
    const next = excludedSet.has(name)
      ? settings.excludedProducts.filter((p) => p !== name)
      : [...settings.excludedProducts, name];
    patch({ excludedProducts: next });
  };

  const toggleCategory = (id: IngredientCategoryId) => {
    const next = settings.excludedCategories.includes(id)
      ? settings.excludedCategories.filter((c) => c !== id)
      : [...settings.excludedCategories, id];
    patch({ excludedCategories: next });
  };

  const addCustom = () => {
    const name = custom.trim();
    if (!name) return;
    if (!settings.excludedProducts.includes(name)) {
      patch({ excludedProducts: [...settings.excludedProducts, name] });
    }
    setCustom('');
  };

  return (
    <div className="animate-fade-up space-y-4">
      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-ink-900">Что вы не едите?</h2>
        <p className="mt-1.5 text-sm font-medium text-ink-500">
          ИИ строго исключит эти продукты из всех блюд меню — это жёсткое правило
        </p>

        {/* Быстрые аллергены */}
        <div className="mt-5">
          <p className="label">Быстрый выбор</p>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_SHORTCUTS.map((a) => {
              const allActive = a.productNames.every((n) => excludedSet.has(n));
              return (
                <Chip
                  key={a.name}
                  active={allActive}
                  onClick={() => {
                    const next = allActive
                      ? settings.excludedProducts.filter((p) => !a.productNames.includes(p))
                      : [...new Set([...settings.excludedProducts, ...a.productNames])];
                    patch({ excludedProducts: next });
                  }}
                >
                  {a.emoji} {a.name}
                </Chip>
              );
            })}
          </div>
        </div>

        {/* Поиск */}
        <div className="relative mt-5">
          <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-ink-300" />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск продукта: курица, лук, орехи…"
            className="pl-11"
          />
        </div>

        {/* Продукты */}
        <div className="mt-4 max-h-80 space-y-1 overflow-y-auto pr-1">
          {products.map((p) => {
            const active = excludedSet.has(p.name);
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => toggleProduct(p.name)}
                className={cls(
                  'flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left text-sm font-bold transition',
                  active ? 'bg-red-50 text-red-600' : 'text-ink-700 hover:bg-cream-100',
                )}
              >
                <span>{p.name}</span>
                <span className="text-xs font-semibold text-ink-300">
                  {INGREDIENT_CATEGORIES.find((c) => c.id === p.category)?.label}
                </span>
              </button>
            );
          })}
          {products.length === 0 && (
            <p className="px-4 py-6 text-center text-sm font-semibold text-ink-400">Ничего не найдено</p>
          )}
        </div>

        {/* Свой продукт */}
        <div className="mt-5 flex gap-2">
          <TextInput value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Свой продукт, например: трюфель" onKeyDown={(e) => e.key === 'Enter' && addCustom()} />
          <Button variant="outline" onClick={addCustom}>
            <Plus size={15} /> Добавить
          </Button>
        </div>
      </Card>

      {/* Категории */}
      <Card className="p-6 sm:p-8">
        <h3 className="font-display text-xl font-semibold text-ink-900">Исключить целые категории</h3>
        <p className="mt-1 text-sm font-medium text-ink-500">Все продукты категории исчезнут из меню</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {INGREDIENT_CATEGORIES.map((c) => (
            <Chip key={c.id} active={settings.excludedCategories.includes(c.id)} onClick={() => toggleCategory(c.id)}>
              {c.emoji} {c.label}
            </Chip>
          ))}
        </div>
      </Card>

      {/* Выбранное */}
      <Card className="p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold text-ink-900">Исключено</h3>
          <Badge tone="red">{settings.excludedProducts.length + settings.excludedCategories.length}</Badge>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {settings.excludedProducts.map((p) => (
            <Chip key={p} active className="!bg-red-50 !text-red-600" onClick={() => toggleProduct(p)}>
              {p} <X size={12} />
            </Chip>
          ))}
          {settings.excludedCategories.map((c) => (
            <Chip key={c} active className="!bg-red-50 !text-red-600" onClick={() => toggleCategory(c)}>
              {INGREDIENT_CATEGORIES.find((x) => x.id === c)?.label} <X size={12} />
            </Chip>
          ))}
          {settings.excludedProducts.length + settings.excludedCategories.length === 0 && (
            <p className="text-sm font-semibold text-ink-400">Пока ничего не исключено — меню будет разнообразным</p>
          )}
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Шаг 3
// ---------------------------------------------------------------------------

function StepNutrition({
  settings,
  patch,
}: {
  settings: WizardSettings;
  patch: (p: Partial<WizardSettings>) => void;
}) {
  const macros = settings.macros;
  return (
    <div className="animate-fade-up space-y-4">
      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-ink-900">Цели питания</h2>
        <p className="mt-1.5 text-sm font-medium text-ink-500">Выберите режим — он повлияет на подбор каждого блюда</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DIET_MODES.map((m) => {
            const active = settings.dietMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => patch({ dietMode: m.id })}
                className={cls(
                  'flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all duration-200',
                  active ? 'border-brand-600 bg-brand-50 shadow-glow' : 'border-ink-900/10 bg-white hover:border-brand-300',
                )}
              >
                <span className="text-xl">{m.emoji}</span>
                <span>
                  <span className="block text-sm font-extrabold text-ink-900">{m.label}</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-ink-400">{m.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="mt-4 text-sm font-bold text-brand-700 underline-offset-4 hover:underline" onClick={() => patch({ dietMode: 'balanced', dailyKcal: null, macros: { protein: null, fat: null, carbs: null } })}>
          Сбросить ограничения (обычное сбалансированное питание)
        </button>
      </Card>

      <Card className="p-6 sm:p-8">
        <h3 className="font-display text-xl font-semibold text-ink-900">Желаемые показатели в день</h3>
        <p className="mt-1 text-sm font-medium text-ink-500">Можно не задавать — генератор подберёт сбалансированное меню сам</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Калорийность, ккал/день">
            <TextInput
              type="number"
              min={800}
              max={5000}
              value={settings.dailyKcal ?? ''}
              placeholder="не задано"
              onChange={(e) => patch({ dailyKcal: e.target.value ? Number(e.target.value) : null })}
            />
          </Field>
          <Field label="Белки, г/день">
            <TextInput
              type="number"
              min={0}
              max={400}
              value={macros.protein ?? ''}
              placeholder="не задано"
              onChange={(e) => patch({ macros: { ...macros, protein: e.target.value ? Number(e.target.value) : null } })}
            />
          </Field>
          <Field label="Жиры, г/день">
            <TextInput
              type="number"
              min={0}
              max={400}
              value={macros.fat ?? ''}
              placeholder="не задано"
              onChange={(e) => patch({ macros: { ...macros, fat: e.target.value ? Number(e.target.value) : null } })}
            />
          </Field>
          <Field label="Углеводы, г/день">
            <TextInput
              type="number"
              min={0}
              max={800}
              value={macros.carbs ?? ''}
              placeholder="не задано"
              onChange={(e) => patch({ macros: { ...macros, carbs: e.target.value ? Number(e.target.value) : null } })}
            />
          </Field>
        </div>
        {(settings.dailyKcal || macros.protein || macros.fat || macros.carbs) && (
          <p className="mt-4 rounded-2xl bg-brand-50 px-4 py-3 text-xs font-bold text-brand-800">
            🎯 Задан режим: {DIET_MODES.find((m) => m.id === settings.dietMode)?.label}
            {settings.dailyKcal ? ` · ${settings.dailyKcal} ккал/день` : ''}
            {macros.protein ? ` · Б ${macros.protein} г` : ''}
            {macros.fat ? ` · Ж ${macros.fat} г` : ''}
            {macros.carbs ? ` · У ${macros.carbs} г` : ''}
          </p>
        )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Шаг 4
// ---------------------------------------------------------------------------

function StepPlan({
  settings,
  patch,
  mealsPerDay,
}: {
  settings: WizardSettings;
  patch: (p: Partial<WizardSettings>) => void;
  mealsPerDay: number;
}) {
  const toggleSlot = (slot: (typeof MEAL_SLOTS)[number]['id']) => {
    const has = settings.mealSlots.includes(slot);
    if (has && settings.mealSlots.length === 1) return; // минимум один приём пищи
    patch({ mealSlots: has ? settings.mealSlots.filter((s) => s !== slot) : [...settings.mealSlots, slot] });
  };

  return (
    <div className="animate-fade-up space-y-4">
      <Card className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-ink-900">Параметры плана</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Field label="На сколько дней?">
            <div className="grid grid-cols-4 gap-2">
              {DAY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => patch({ days: d })}
                  className={cls(
                    'rounded-2xl border-2 py-3 text-center font-extrabold transition-all',
                    settings.days === d ? 'border-brand-600 bg-brand-50 text-brand-700 shadow-glow' : 'border-ink-900/10 bg-white text-ink-600 hover:border-brand-300',
                  )}
                >
                  {d}
                  <span className="block text-[10px] font-bold text-ink-400">{plural(d, 'день', 'дня', 'дней')}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field label={`Приёмы пищи в день: ${mealsPerDay}`}>
            <div className="grid grid-cols-2 gap-2">
              {MEAL_SLOTS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleSlot(m.id)}
                  className={cls(
                    'flex items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-sm font-extrabold transition-all',
                    settings.mealSlots.includes(m.id)
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-ink-900/10 bg-white text-ink-500 hover:border-brand-300',
                  )}
                >
                  <span>{m.emoji}</span> {m.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Количество человек">
            <Stepper value={settings.persons} onChange={(v) => patch({ persons: v })} min={1} max={12} />
          </Field>
          <Field label="Бюджет на продукты (₽, всего)" hint="Необязательно — генератор будет предпочитать бюджетные блюда">
            <TextInput
              type="number"
              min={0}
              value={settings.budget ?? ''}
              placeholder="не задано"
              onChange={(e) => patch({ budget: e.target.value ? Number(e.target.value) : null })}
            />
          </Field>
          <Field label="Время приготовления">
            <Select value={settings.maxTimeMinutes} onChange={(e) => patch({ maxTimeMinutes: Number(e.target.value) })}>
              {TIME_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Сложность рецептов">
            <Select value={settings.maxDifficulty} onChange={(e) => patch({ maxDifficulty: Number(e.target.value) as 1 | 2 | 3 })}>
              <option value={1}>Простая</option>
              <option value={2}>Средняя</option>
              <option value={3}>Любая (включая сложные)</option>
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-6 sm:p-8">
        <h3 className="font-display text-xl font-semibold text-ink-900">Итого</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-cream-100 p-4">
            <p className="text-xs font-extrabold tracking-wider text-ink-400 uppercase">Период</p>
            <p className="mt-1 text-sm font-extrabold text-ink-900">
              {settings.days} {plural(settings.days, 'день', 'дня', 'дней')}
            </p>
            <p className="text-xs font-semibold text-ink-400">{datePlusDays(1)} — {datePlusDays(settings.days)}</p>
          </div>
          <div className="rounded-2xl bg-cream-100 p-4">
            <p className="text-xs font-extrabold tracking-wider text-ink-400 uppercase">Блюд в меню</p>
            <p className="mt-1 text-sm font-extrabold text-ink-900">
              {settings.days * mealsPerDay} {plural(settings.days * mealsPerDay, 'блюдо', 'блюда', 'блюд')}
            </p>
            <p className="text-xs font-semibold text-ink-400">
              на {settings.persons} {plural(settings.persons, 'человека', 'человек', 'человек')}
            </p>
          </div>
          <div className="rounded-2xl bg-cream-100 p-4">
            <p className="text-xs font-extrabold tracking-wider text-ink-400 uppercase">Бюджет</p>
            <p className="mt-1 text-sm font-extrabold text-ink-900">{settings.budget ? fmtMoney(settings.budget) : 'Без лимита'}</p>
            <p className="text-xs font-semibold text-ink-400">{settings.budget ? 'на все продукты' : 'экономные блюда в приоритете'}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Шаг 5: сводка и варианты
// ---------------------------------------------------------------------------

function SummaryGrid({ settings }: { settings: WizardSettings }) {
  const rows: [string, string][] = [
    ['Кухни', settings.cuisines.length ? settings.cuisines.map((c) => CUISINES.find((x) => x.id === c)?.label).join(', ') : 'Любая кухня'],
    ['Тематика', settings.customTheme || '—'],
    ['Исключено продуктов', `${settings.excludedProducts.length} + категорий: ${settings.excludedCategories.length}`],
    ['Режим', DIET_MODES.find((m) => m.id === settings.dietMode)?.label ?? '—'],
    ['Калорийность', settings.dailyKcal ? `${settings.dailyKcal} ккал/день` : 'не задана'],
    ['БЖУ', [settings.macros.protein && `Б ${settings.macros.protein}`, settings.macros.fat && `Ж ${settings.macros.fat}`, settings.macros.carbs && `У ${settings.macros.carbs}`].filter(Boolean).join(' · ') || 'не задано'],
    ['Бюджет на весь план', settings.budget ? `${settings.budget.toLocaleString('ru-RU')} ₽` : 'не задан'],
    ['Период', `${settings.days} ${plural(settings.days, 'день', 'дня', 'дней')}`],
    ['Приёмы пищи', settings.mealSlots.map((s) => MEAL_SLOTS.find((m) => m.id === s)?.label).join(', ')],
    ['Человек', String(settings.persons)],
    ['Время готовки', settings.maxTimeMinutes ? `до ${settings.maxTimeMinutes} мин` : 'не важно'],
    ['Сложность', settings.maxDifficulty === 1 ? 'простая' : settings.maxDifficulty === 2 ? 'средняя' : 'любая'],
  ];
  return (
    <dl className="mt-4 grid gap-x-8 gap-y-3 rounded-2xl bg-cream-100 p-5 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-3 border-b border-ink-900/5 pb-2 last:border-0">
          <dt className="text-xs font-extrabold tracking-wider text-ink-400 uppercase">{k}</dt>
          <dd className="text-right text-sm font-bold text-ink-800">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function VariantPreview({
  variant,
  settings,
  index,
  onChoose,
}: {
  variant: PlanVariant;
  settings: WizardSettings;
  index: number;
  onChoose: () => void;
}) {
  const byId = useMemo(() => new Map(RECIPES.map((r) => [r.id, r])), []);
  const meals = variant.days.flatMap((d) => d.meals);
  const metrics = planMetrics(variant,settings);
  const totalKcal = metrics.days.reduce((s,d)=>s+d.nutrition.kcal,0);
  const avgKcal = meals.length ? Math.round(totalKcal / meals.length) : 0;
  const totalCost = metrics.purchaseCost;

  return (
    <Card className="flex animate-fade-up flex-col p-5" hover>
      <div className="flex items-center justify-between">
        <Badge tone={variant.strategy === 'balanced' ? 'green' : variant.strategy === 'budget' ? 'amber' : 'blue'}>
          {variant.badge}
        </Badge>
        <span className="text-xs font-extrabold text-ink-300">{variant.days.length * settings.mealSlots.length} блюд</span>
      </div>
      <h3 className="mt-3 font-display text-lg font-semibold text-ink-900">{variant.title}</h3>
      <p className="mt-1 text-xs font-semibold text-ink-400">{variant.subtitle}</p>
      <div className="mt-4 space-y-2 text-sm font-bold text-ink-700">
        <p className="flex justify-between"><span className="text-ink-400">В среднем</span><span>{avgKcal} ккал/блюдо</span></p>
        <p className="flex justify-between"><span className="text-ink-400">Купить упаковки</span><span>≈ {fmtMoney(totalCost)}</span></p>
        <p className="flex justify-between"><span className="text-ink-400">Расход продуктов</span><span>≈ {fmtMoney(metrics.consumedCost)}</span></p>
        <p className="flex justify-between"><span className="text-ink-400">Период</span><span>{variant.days.length} {plural(variant.days.length, 'день', 'дня', 'дней')}</span></p>
      </div>
      {!!variant.warnings?.length && <details open className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><summary className="cursor-pointer font-bold">Есть отклонения от целей: {variant.warnings.length}</summary>{variant.warnings.map(w=><p className="mt-2" key={w}>{w}</p>)}</details>}
      <Button className="mt-5 w-full" onClick={onChoose} variant={index === 0 ? 'primary' : 'outline'}>
        <Check size={16} /> Выбрать этот вариант
      </Button>
    </Card>
  );
}
