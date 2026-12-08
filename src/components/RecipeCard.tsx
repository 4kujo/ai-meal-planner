// ============ Карточка рецепта (общая для каталога и подборок) ============

import { Link } from 'react-router-dom';
import { BookOpen, Clock, Flame, Heart, Star } from 'lucide-react';
import type { IndexedRecipe } from '../lib/recipesData';
import { cuisineEmoji, cuisineLabel } from '../lib/recipesData';
import { fmtMoney, fmtTime } from '../lib/format';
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
      className="card card-hover group relative animate-fade-up cursor-pointer overflow-hidden active:scale-[0.99]"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      <Link to={`/recipes/${recipe.id}`} className="block" title={`Открыть рецепт: ${recipe.title}`}>
        <div className="relative aspect-[4/3] overflow-hidden">
          <SmartImage
            src={recipe.image}
            alt={recipe.title}
            emoji={cuisineEmoji(recipe)}
            label={cuisineLabel(recipe.cuisines[0])}
            className="h-full w-full transition-transform duration-500 group-hover:scale-105"
          />
          {/* Подсказка: карточка кликабельна */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/55 to-transparent px-3 pt-10 pb-2.5 opacity-100 transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <BookOpen size={13} /> Нажмите, чтобы открыть рецепт
            </span>
          </div>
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
        <Link to={`/recipes/${recipe.id}`} className="mt-2.5 inline-flex items-center gap-1 text-xs font-extrabold text-brand-700 opacity-90 transition group-hover:opacity-100">
          <BookOpen size={13} /> Открыть рецепт
        </Link>
      </div>
    </article>
  );
}
