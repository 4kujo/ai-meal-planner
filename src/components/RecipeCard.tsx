// ============ Карточка рецепта (общая для каталога и подборок) ============

import { Link } from 'react-router-dom';
import { Clock, Flame, Heart, Star } from 'lucide-react';
import type { IndexedRecipe } from '../lib/recipesData';
import { cuisineLabel } from '../lib/recipesData';
import { fmtMoney, fmtTime, plural } from '../lib/format';
import { Badge, KcalPill, SmartImage } from './ui';
import { useAppStore } from '../lib/store';

export function difficultyLabel(d: 1 | 2 | 3): string {
  return d === 1 ? 'Просто' : d === 2 ? 'Средне' : 'Сложно';
}

export function RecipeCard({ recipe, index = 0 }: { recipe: IndexedRecipe; index?: number }) {
  const isFav = useAppStore((s) => s.preferences.favorites.includes(recipe.id));
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);

  return (
    <article
      className="card card-hover group relative animate-fade-up overflow-hidden"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      <Link to={`/recipes/${recipe.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden">
          <SmartImage
            src={recipe.image}
            alt={recipe.title}
            className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute top-3 left-3">
            <KcalPill kcal={recipe.nutrition.kcal} />
          </div>
          <div className="absolute top-3 right-3">
            <Badge tone="outline" className="bg-white/95 backdrop-blur">
              {recipe.cuisines[0] ? cuisineLabel(recipe.cuisines[0]) : 'Любая кухня'}
            </Badge>
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={toggleFavorite.bind(null, recipe.id)}
        aria-label={isFav ? 'Убрать из избранного' : 'В избранное'}
        className="absolute top-14 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-soft backdrop-blur transition-transform hover:scale-110"
      >
        <Heart size={16} className={isFav ? 'fill-red-500 text-red-500' : 'text-ink-400'} />
      </button>
      <div className="p-4">
        <Link to={`/recipes/${recipe.id}`} className="block">
          <h3 className="line-clamp-1 font-display text-lg font-semibold text-ink-900 transition-colors group-hover:text-brand-700">
            {recipe.title}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 min-h-[2.4rem] text-xs font-medium text-ink-500">{recipe.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-ink-500">
          <span className="inline-flex items-center gap-1">
            <Clock size={13} className="text-ink-300" /> {fmtTime(recipe.timeMinutes)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Flame size={13} className="text-ink-300" />
            {recipe.nutrition.protein >= 25 ? 'богато белком' : 'обычное'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Star size={13} className="text-ink-300" /> {difficultyLabel(recipe.difficulty)}
          </span>
          <span className="ml-auto font-extrabold text-ink-800">≈ {fmtMoney(recipe.pricePerServing)}</span>
        </div>
        <p className="mt-1 text-[11px] font-semibold text-ink-300">
          {recipe.servings} {plural(recipe.servings, 'порция', 'порции', 'порций')} · {fmtTime(recipe.timeMinutes)}
        </p>
      </div>
    </article>
  );
}
