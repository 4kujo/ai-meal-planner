// ============ Главная страница ============

import { Link } from 'react-router-dom';
import { ArrowRight, ChefHat, Info, Leaf, ShoppingBasket, Sparkles, Store, Wallet, X } from 'lucide-react';
import { CUISINES, MEAL_SLOTS } from '../lib/types';
import { RECIPES, cuisineEmoji, cuisineLabel } from '../lib/recipesData';
import { Badge, Card, SmartImage } from '../components/ui';
import { RecipeCard } from '../components/RecipeCard';
import { useEffect, useState } from 'react';

/** Одноразовая подсказка для нового пользователя */
function OnboardingHint() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem('amp-onboarding-seen')) setVisible(true);
    } catch {
      /* приватный режим */
    }
  }, []);
  if (!visible) return null;
  const close = () => {
    setVisible(false);
    try {
      localStorage.setItem('amp-onboarding-seen', '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="mx-auto mb-8 max-w-7xl px-4 sm:px-6">
      <div className="animate-fade-up rounded-3xl border border-brand-200 bg-brand-50/80 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-extrabold text-brand-800">
            <Info size={15} className="shrink-0" /> Как пользоваться сервисом
          </p>
          <button type="button" onClick={close} className="btn-icon h-7 w-7 shrink-0" aria-label="Скрыть подсказку">
            <X size={15} />
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1.5 text-xs font-semibold text-ink-600">
          <span>🖱️ Карточки блюд кликабельны — нажмите, чтобы открыть рецепт</span>
          <span>✨ Составьте меню за 5 шагов в разделе «Создать меню»</span>
          <span>🔄 Любое блюдо и ингредиент можно заменить</span>
          <span>🛒 Ингредиенты сами соберутся в список покупок</span>
          <span>🏪 В корзине Магнита выбирайте подходящие марки по отзывам</span>
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { emoji: '🍜', title: 'Выберите кухню', text: 'Русская, итальянская, азиатская, ПП и ещё 6 направлений или своя тематика' },
  { emoji: '🚫', title: 'Исключите продукты', text: 'Нелюбимые продукты и целые категории — ИИ строго их учитывает' },
  { emoji: '🎯', title: 'Настройте питание', text: 'БЖУ, калорийность, веганство, без глютена и лактозы' },
  { emoji: '📅', title: 'Задайте план', text: '3–14 дней, приёмы пищи, число человек, бюджет и время готовки' },
  { emoji: '✨', title: 'Получите варианты меню', text: 'Три варианта с фото, КБЖУ и ценой — заменяйте блюда и ингредиенты' },
  { emoji: '📖', title: 'Готовьте по рецептам', text: 'Пошаговые инструкции и автоматический пересчёт порций' },
  { emoji: '🛒', title: 'Соберите список покупок', text: 'Ингредиенты всех блюд объединяются в один список' },
  { emoji: '🏪', title: 'Выберите марки', text: 'До трёх разных марок в Магните: отзывы, упаковки и реальные цены вашего магазина' },
  { emoji: '💚', title: 'Повторите неделю', text: 'Сохраняйте планы и повторяйте любимые недели в один клик' },
];

const FEATURES = [
  { icon: <Sparkles size={22} />, title: 'ИИ-генерация меню', text: 'Варианты меню учитывают кухни, исключения, БЖУ и бюджет. Заменяйте любое блюдо или ингредиент.' },
  { icon: <ShoppingBasket size={22} />, title: 'Умный список покупок', text: 'Курица из трёх рецептов объединится в одну позицию с точным суммарным весом.' },
  { icon: <Store size={22} />, title: 'Товары Магнита', text: 'Конкретные товары разных марок по отзывам — с реальными ценами и количеством упаковок.' },
  { icon: <Wallet size={22} />, title: 'Контроль бюджета', text: 'Стоимость порции каждого блюда и прогноз затрат на всю неделю питания.' },
  { icon: <Leaf size={22} />, title: 'Честные ограничения', text: 'Исключённые продукты не попадут в рецепты — это жёсткое правило генератора.' },
  { icon: <ChefHat size={22} />, title: 'Рецепты с КБЖУ', text: 'Калорийность, белки, жиры и углеводы каждой порции + пересчёт на любое число гостей.' },
];

export function HomePage() {
  const featured = RECIPES.slice(0, 4);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -left-32 h-80 w-80 rounded-full bg-amber-100/50 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:pt-20 lg:pb-24">
          <div className="animate-fade-up">
            <Badge tone="green" className="mb-5">
              <Sparkles size={13} /> Умное питание без рутины
            </Badge>
            <h1 className="h-display text-balance">
              Меню на неделю, рецепты и <span className="text-brand-600">покупки в Магните</span> — за 2 минуты
            </h1>
            <p className="mt-5 max-w-xl text-lg font-medium text-ink-500">
              Укажите вкусы, исключения и цели — AI Meal Planner составит меню на 3–14 дней, посчитает КБЖУ, соберёт
              список покупок и поможет выбрать товары в Магните по отзывам и ценам.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/wizard" className="btn-primary btn-lg">
                Составить меню <ArrowRight size={18} />
              </Link>
              <Link to="/recipes" className="btn-outline btn-lg">
                Смотреть рецепты
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold text-ink-500">
              <span>✓ {RECIPES.length} рецептов в базе</span>
              <span>✓ Магнит в вашем городе</span>
              <span>✓ Без регистрации</span>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <div className="grid grid-cols-2 gap-4">
              {[
                { r: RECIPES[3], cls: 'mt-10' },
                { r: RECIPES[7], cls: '' },
                { r: RECIPES[12], cls: '' },
                { r: RECIPES[17], cls: 'mt-10' },
              ].map(({ r, cls }, i) => (
                <div key={r.id} className={`card overflow-hidden ${cls} animate-fade-up`} style={{ animationDelay: `${i * 120}ms` }}>
                  <SmartImage
                    src={r.image}
                    alt={r.title}
                    emoji={cuisineEmoji(r)}
                    label={cuisineLabel(r.cuisines[0])}
                    className="aspect-[4/3] w-full"
                  />
                  <p className="px-4 py-3 text-sm font-bold text-ink-800">{r.title}</p>
                </div>
              ))}
            </div>
            <div className="card absolute -bottom-5 -left-6 flex animate-pop-in items-center gap-3 px-5 py-4" style={{ animationDelay: '500ms' }}>
              <span className="text-3xl">💰</span>
              <div>
                <p className="text-sm font-extrabold text-ink-900">До трёх разных марок</p>
                <p className="text-xs font-semibold text-ink-400">по отзывам в вашем Магните</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* КУХНИ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <OnboardingHint />
        <div className="flex flex-wrap justify-center gap-2">
          {CUISINES.map((c) => (
            <Link key={c.id} to={`/wizard?cuisine=${c.id}`} className="chip bg-white text-ink-700 shadow-soft transition hover:-translate-y-0.5 hover:text-brand-700">
              <span>{c.emoji}</span> {c.label}
            </Link>
          ))}
          <span className="chip bg-brand-600 text-white shadow-soft">+ своя тематика</span>
        </div>
      </section>

      {/* КАК ЭТО РАБОТАЕТ */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="h-section">Как это работает</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-ink-500">
            От выбора кухни до самой выгодной корзины — девять простых шагов
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s, i) => (
            <Card key={s.title} className="relative p-6" hover>
              <span className="absolute top-5 right-5 font-display text-3xl font-semibold text-cream-200">{i + 1}</span>
              <span className="text-3xl">{s.emoji}</span>
              <h3 className="mt-3 font-display text-lg font-semibold text-ink-900">{s.title}</h3>
              <p className="mt-1.5 text-sm font-medium text-ink-500">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ПРИЁМЫ ПИЩИ */}
      <section className="bg-gradient-to-b from-brand-50/70 to-cream-50">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="h-section text-balance">План питания с проверкой целей КБЖУ</h2>
              <p className="mt-4 text-sm font-medium text-ink-500">
                Планируйте завтраки, обеды, ужины и перекусы. Укажите желаемую калорийность и БЖУ — генератор подберёт
                блюда так, чтобы день складывался в вашу норму.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {MEAL_SLOTS.map((m) => (
                  <Badge key={m.id} tone="cream">
                    {m.emoji} {m.label}
                  </Badge>
                ))}
              </div>
              <Link to="/wizard" className="btn-primary mt-8">
                Настроить свой план <ArrowRight size={16} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {['🥗 540 ккал — завтрак', '🍲 780 ккал — обед', '🍽️ 690 ккал — ужин', '🍎 240 ккал — перекус'].map((t, i) => (
                <Card key={t} className="p-5 text-center" hover>
                  <p className="text-sm font-extrabold text-ink-800">{t}</p>
                  <p className="mt-1 text-xs font-semibold text-ink-400">в рамках дневной нормы</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ВОЗМОЖНОСТИ */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="h-section">Всё для планирования в одном месте</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6" hover>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">{f.icon}</span>
              <h3 className="mt-4 font-display text-lg font-semibold text-ink-900">{f.title}</h3>
              <p className="mt-1.5 text-sm font-medium text-ink-500">{f.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ПРИМЕРЫ БЛЮД */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="h-section">Блюда недели</h2>
            <p className="mt-2 text-sm font-medium text-ink-500">Что можно добавить в своё меню уже сегодня</p>
          </div>
          <Link to="/recipes" className="btn-ghost hidden sm:inline-flex">
            Все рецепты <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((r, i) => (
            <RecipeCard key={r.id} recipe={r} index={i} />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-16 text-center shadow-lift sm:px-12">
          <div className="pointer-events-none absolute -top-16 -left-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <h2 className="font-display text-3xl font-semibold text-white sm:text-4xl">Готовы питаться проще и выгоднее?</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm font-medium text-brand-100">
            Меню, рецепты, список покупок и товары Магнита — один короткий путь без регистрации.
          </p>
          <Link to="/wizard" className="btn-lg mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-8 py-4 text-base font-extrabold text-brand-700 shadow-lift transition hover:-translate-y-0.5">
            Начать бесплатно <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </div>
  );
}
