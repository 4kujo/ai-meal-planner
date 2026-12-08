// ============ Карточка рецепта с пересчётом порций ============

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChefHat, Clock, Heart, Users, Wallet } from 'lucide-react';
import { getRecipe } from '../lib/recipesData';
import { cuisineLabel } from '../lib/recipesData';
import { INGREDIENT_CATEGORIES, MEAL_SLOTS } from '../lib/types';
import { Badge, Button, Card, EmptyState, NutritionBadges, SmartImage, Stepper } from '../components/ui';
import { useAppStore } from '../lib/store';
import { cls, fmtGrams, fmtMoney, fmtTime, plural } from '../lib/format';
import { basePricePerKg, estimateRecipeCost } from '../lib/prices';
import { unitToGrams } from '../lib/nutrition';
import { difficultyLabel } from '../components/RecipeCard';

export function RecipeDetailPage() {
  const { id } = useParams();
  const recipe = getRecipe(id ?? '');
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const isFav = useAppStore((s) => s.preferences.favorites.includes(id ?? ''));
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);

  const scaled = useMemo(() => {
    if (!recipe) return null;
    const factor = servings / recipe.servings;
    return {
      factor,
      ingredients: recipe.ingredients.map((ing) => ({
        ...ing,
        quantity: Math.round(ing.quantity * factor * 10) / 10,
      })),
      cost: Math.round(estimateRecipeCost(recipe.ingredients) * factor),
      costPerServing: Math.round(estimateRecipeCost(recipe.ingredients) / recipe.servings),
    };
  }, [recipe, servings]);

  if (!recipe || !scaled) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          emoji="🍳"
          title="Рецепт не найден"
          action={
            <Link to="/recipes" className="btn-primary">
              К каталогу рецептов
            </Link>
          }
        />
      </div>
    );
  }

  const n = recipe.nutrition;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link to="/recipes" className="mb-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-400 hover:text-brand-700">
        <ArrowLeft size={14} /> Все рецепты
      </Link>

      {/* Шапка */}
      <div className="card animate-fade-up overflow-hidden">
        <div className="grid lg:grid-cols-[1.1fr_1fr]">
          <div className="relative">
            <SmartImage src={recipe.image} alt={recipe.title} className="h-64 w-full lg:h-full lg:min-h-[420px]" />
          </div>
          <div className="flex flex-col p-6 sm:p-8">
            <div className="flex flex-wrap gap-2">
              {recipe.cuisines.map((c) => (
                <Badge key={c} tone="green">
                  {cuisineLabel(c)}
                </Badge>
              ))}
              {recipe.mealSlots.map((s) => (
                <Badge key={s} tone="cream">
                  {MEAL_SLOTS.find((m) => m.id === s)?.emoji} {MEAL_SLOTS.find((m) => m.id === s)?.label}
                </Badge>
              ))}
            </div>
            <h1 className="mt-4 font-display text-3xl font-semibold text-ink-900">{recipe.title}</h1>
            <p className="mt-2 text-sm font-medium text-ink-500">{recipe.description}</p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <Meta icon={<Clock size={15} />} label="Время" value={fmtTime(recipe.timeMinutes)} />
              <Meta icon={<ChefHat size={15} />} label="Сложность" value={difficultyLabel(recipe.difficulty)} />
              <Meta icon={<Users size={15} />} label="Порции (база)" value={`${recipe.servings} ${plural(recipe.servings, 'порция', 'порции', 'порций')}`} />
              <Meta icon={<Wallet size={15} />} label="Стоимость порции" value={`≈ ${fmtMoney(scaled.costPerServing)}`} />
            </div>

            <div className="mt-5">
              <p className="label">КБЖУ одной порции {recipe.nutritionApproximate && '(оценка)'}</p>
              <NutritionBadges nutrition={n} />
            </div>

            <div className="mt-6 flex items-center gap-3 border-t border-ink-900/5 pt-5">
              <Button variant={isFav ? 'soft' : 'outline'} onClick={() => toggleFavorite(recipe.id)}>
                <Heart size={15} className={isFav ? 'fill-red-500 text-red-500' : ''} />
                {isFav ? 'В избранном' : 'В избранное'}
              </Button>
            </div>
            {recipe.nutritionApproximate && (
              <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800">
                ⚠️ КБЖУ и стоимость рассчитаны приблизительно по таблицам питательности и ориентировочным ценам.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Ингредиенты */}
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-ink-900">Ингредиенты</h2>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-ink-500">Порции:</span>
              <Stepper value={servings} onChange={setServings} min={1} max={20} />
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-ink-400">
            Вес автоматически пересчитывается: база {recipe.servings} {plural(recipe.servings, 'порция', 'порции', 'порций')} → сейчас {servings} {plural(servings, 'порция', 'порции', 'порций')} (×{scaled.factor.toFixed(2)})
          </p>
          <ul className="mt-5 divide-y divide-ink-900/5">
            {scaled.ingredients.map((ing, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-2.5 text-sm font-bold text-ink-800">
                  <span className="text-base">
                    {INGREDIENT_CATEGORIES.find((c) => c.id === ing.category)?.emoji ?? '📦'}
                  </span>
                  {ing.name}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-ink-300">
                    ≈ {fmtMoney((unitToGrams(ing.quantity, ing.unit, ing.category, ing.name) / 1000) * basePricePerKg(ing.name, ing.category))}
                  </span>
                  <span className="rounded-xl bg-cream-100 px-2.5 py-1 text-sm font-extrabold text-ink-900 tabular-nums">
                    {fmtGrams(ing.quantity, ing.unit)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3 text-sm font-extrabold text-brand-800">
            <span>≈ Стоимость всех ингредиентов</span>
            <span>{fmtMoney(scaled.cost)}</span>
          </p>
        </Card>

        {/* Приготовление */}
        <Card className="p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-ink-900">Приготовление</h2>
          <ol className="mt-5 space-y-4">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
                  {i + 1}
                </span>
                <p className="text-sm font-medium text-ink-700">{step}</p>
              </li>
            ))}
          </ol>
          {recipe.steps.length === 0 && (
            <p className="mt-4 rounded-2xl bg-cream-100 p-4 text-sm font-semibold text-ink-400">
              Пошаговая инструкция для этого блюда скоро появится.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2 border-t border-ink-900/5 pt-4">
            {recipe.tags.map((t) => (
              <Badge key={t} tone="cream">
                #{t}
              </Badge>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className={cls('rounded-2xl bg-cream-100 p-3.5')}>
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-ink-400 uppercase">
        {icon} {label}
      </p>
      <p className="mt-1 text-sm font-extrabold text-ink-900">{value}</p>
    </div>
  );
}
