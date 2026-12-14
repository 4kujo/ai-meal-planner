// ============ Каталог рецептов ============

import { useMemo, useState } from 'react';
import { Heart, Search } from 'lucide-react';
import { RECIPES, NEW_RECIPE_IDS, cuisineLabel } from '../lib/recipesData';
import type { CuisineId } from '../lib/types';
import { CUISINES } from '../lib/types';
import { Chip, EmptyState, SectionHeader, Select, TextInput } from '../components/ui';
import { RecipeCard } from '../components/RecipeCard';
import { useAppStore } from '../lib/store';
import { cls, normalizeName } from '../lib/format';

type SortMode = 'relevance' | 'time' | 'kcal' | 'price';

const DIET_FILTERS: { id: string; label: string }[] = [
  { id: 'vegetarian', label: '🌱 Вегетарианские' },
  { id: 'vegan', label: '🌿 Веганские' },
  { id: 'glutenFree', label: '🚫🌾 Без глютена' },
  { id: 'lactoseFree', label: '🚫🥛 Без лактозы' },
  { id: 'healthy', label: '🥗 ПП' },
];

export function RecipesPage() {
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState<CuisineId | 'all'>('all');
  const [diet, setDiet] = useState<string | null>(null);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [sort, setSort] = useState<SortMode>('relevance');
  const favorites = useAppStore((s) => s.preferences.favorites);

  const filtered = useMemo(() => {
    let list = RECIPES.filter((r) => {
      if (cuisine !== 'all' && !r.cuisines.includes(cuisine) && !(cuisine === 'vegetarian' && r.dietFlags.vegetarian) && !(cuisine === 'pp' && r.healthy)) return false;
      if (diet === 'vegetarian' && !r.dietFlags.vegetarian) return false;
      if (diet === 'vegan' && !r.dietFlags.vegan) return false;
      if (diet === 'glutenFree' && !r.dietFlags.glutenFree) return false;
      if (diet === 'lactoseFree' && !r.dietFlags.lactoseFree) return false;
      if (diet === 'healthy' && !r.healthy) return false;
      if (onlyFavs && !favorites.includes(r.id)) return false;
      if (onlyNew && !NEW_RECIPE_IDS.has(r.id)) return false;
      if (query) {
        const q = normalizeName(query);
        const hay = normalizeName([r.title, r.description, ...r.tags, ...r.ingredients.map(i=>i.name)].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    switch (sort) {
      case 'time':
        list = [...list].sort((a, b) => a.timeMinutes - b.timeMinutes);
        break;
      case 'kcal':
        list = [...list].sort((a, b) => a.nutrition.kcal - b.nutrition.kcal);
        break;
      case 'price':
        list = [...list].sort((a, b) => a.pricePerServing - b.pricePerServing);
        break;
      default:
        break;
    }
    return list;
  }, [cuisine, diet, onlyFavs, onlyNew, query, sort, favorites]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <SectionHeader
        title="Рецепты"
        subtitle={`${RECIPES.length} блюд в базе — с фото, КБЖУ, пошаговыми инструкциями и пересчётом порций`}
        right={
          <button
            type="button"
            onClick={() => setOnlyFavs((v) => !v)}
            className={cls('btn-outline btn-sm', onlyFavs && '!border-red-300 !bg-red-50 !text-red-600')}
          >
            <Heart size={14} className={onlyFavs ? 'fill-red-500 text-red-500' : ''} /> Избранное ({favorites.length})
          </button>
        }
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-ink-300" />
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по блюду или ингредиенту…" className="pl-11" />
          </div>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortMode)} className="sm:w-56">
            <option value="relevance">Сначала популярные</option>
            <option value="time">Быстрее готовить</option>
            <option value="kcal">Меньше калорий</option>
            <option value="price">Дешевле порция</option>
          </Select>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <Chip active={cuisine === 'all'} onClick={() => setCuisine('all')}>
            Все кухни
          </Chip>
          {CUISINES.map((c) => (
            <Chip key={c.id} active={cuisine === c.id} onClick={() => setCuisine(cuisine === c.id ? 'all' : c.id)}>
              {c.emoji} {c.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={onlyNew} onClick={() => setOnlyNew(v=>!v)}>Новые ({NEW_RECIPE_IDS.size})</Chip>
          {DIET_FILTERS.map((d) => (
            <Chip key={d.id} active={diet === d.id} onClick={() => setDiet(diet === d.id ? null : d.id)}>
              {d.label}
            </Chip>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState emoji="🔍" title="Ничего не нашлось" text="Попробуйте изменить фильтры или сбросить поиск" />
      ) : (
        <>
          <p className="mb-4 text-sm font-bold text-ink-400">
            Найдено рецептов — {filtered.length}
            {cuisine !== 'all' && ` · ${cuisineLabel(cuisine)}`}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((r, i) => (
              <RecipeCard key={r.id} recipe={r} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
