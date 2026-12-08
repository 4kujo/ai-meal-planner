// ============ Глобальное состояние приложения (zustand + persist) ============
// Демо-режим хранит данные в localStorage. При настроенном Supabase данные
// дополнительно синхронизируются через db.ts (см. supabase/schema.sql).

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppPreferences,
  IngredientCategoryId,
  MealPlan,
  PlanVariant,
  ShoppingItem,
  UserProfile,
  WizardSettings,
} from './types';
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE } from './types';
import { buildShoppingItems } from './shopping';
import { getRecipe, RECIPES } from './recipesData';
import { findCatalogEntry } from './catalog';
import { datePlusDays, normalizeName, uid } from './format';
import { syncPlanToSupabase, deletePlanInSupabase } from './db';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ShoppingState {
  planId: string | null;
  items: ShoppingItem[];
}

interface AppState {
  profile: UserProfile;
  preferences: AppPreferences;
  plans: MealPlan[];
  shopping: ShoppingState;
  toasts: Toast[];

  updateProfile: (p: Partial<UserProfile>) => void;
  saveSettings: (s: WizardSettings) => void;
  setExclusions: (products: string[], categories: IngredientCategoryId[]) => void;
  toggleFavorite: (recipeId: string) => void;
  isFavorite: (recipeId: string) => boolean;
  addPlan: (plan: MealPlan) => void;
  updatePlan: (plan: MealPlan) => void;
  deletePlan: (id: string) => void;
  duplicatePlan: (id: string) => MealPlan | null;
  confirmPlan: (plan: MealPlan, variant: PlanVariant) => void;
  rebuildShopping: () => void;
  toggleItemChecked: (itemId: string) => void;
  toggleItemHome: (itemId: string) => void;
  setItemQuantity: (itemId: string, quantity: number) => void;
  /** Переместить товар в основную корзину (false) или в «Опционально» (true) */
  setItemOptional: (itemId: string, optional: boolean) => void;
  /** Заменить опциональный товар предложенным аналогом (в основную корзину) */
  applyItemAnalog: (itemId: string, analogName: string) => void;
  addManualItem: (item: Omit<ShoppingItem, 'id' | 'checked' | 'haveAtHome' | 'manual' | 'recipeRefs'>) => void;
  removeItem: (itemId: string) => void;
  clearShopping: () => void;
  pushToast: (type: Toast['type'], message: string) => void;
  dismissToast: (id: string) => void;
  resetAll: () => void;
}

const recipesById = new Map(RECIPES.map((r) => [r.id, r]));

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      preferences: DEFAULT_PREFERENCES,
      plans: [],
      shopping: { planId: null, items: [] },
      toasts: [],

      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      saveSettings: (settings) =>
        set((s) => ({ preferences: { ...s.preferences, settings: { ...settings } } })),
      setExclusions: (products, categories) =>
        set((s) => ({
          preferences: {
            ...s.preferences,
            savedExclusions: products,
            savedExcludedCategories: categories,
            settings: { ...s.preferences.settings, excludedProducts: products, excludedCategories: categories },
          },
        })),
      toggleFavorite: (recipeId) =>
        set((s) => {
          const favs = s.preferences.favorites.includes(recipeId)
            ? s.preferences.favorites.filter((f) => f !== recipeId)
            : [...s.preferences.favorites, recipeId];
          return { preferences: { ...s.preferences, favorites: favs } };
        }),
      isFavorite: (recipeId) => get().preferences.favorites.includes(recipeId),

      addPlan: (plan) => {
        set((s) => ({ plans: [plan, ...s.plans] }));
        void syncPlanToSupabase(plan).catch(() => undefined);
      },
      updatePlan: (plan) => {
        set((s) => ({ plans: s.plans.map((p) => (p.id === plan.id ? plan : p)) }));
        void syncPlanToSupabase(plan).catch(() => undefined);
      },
      deletePlan: (id) => {
        set((s) => ({
          plans: s.plans.filter((p) => p.id !== id),
          shopping: s.shopping.planId === id ? { planId: null, items: [] } : s.shopping,
        }));
        void deletePlanInSupabase(id).catch(() => undefined);
      },
      duplicatePlan: (id) => {
        const source = get().plans.find((p) => p.id === id);
        if (!source) return null;
        const clone: MealPlan = {
          ...source,
          id: uid(),
          title: `${source.title} (повтор)`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'draft',
          selectedVariantId: null,
          variants: source.variants.map((v) => ({
            ...v,
            id: uid(),
            days: v.days.map((d) => ({ ...d, date: datePlusDays(source.settings.days, new Date(d.date)) })),
          })),
        };
        set((s) => ({ plans: [clone, ...s.plans] }));
        return clone;
      },
      confirmPlan: (plan, variant) => {
        const confirmed: MealPlan = {
          ...plan,
          status: 'confirmed',
          selectedVariantId: variant.id,
          updatedAt: new Date().toISOString(),
        };
        const fresh = buildShoppingItems(variant, plan.settings, recipesById);
        // Сохраняем отметки «куплено»/«есть дома» у совпадающих позиций
        const prev = get().shopping.planId === plan.id ? get().shopping.items : [];
        const items = fresh.map((item) => {
          const old = prev.find(
            (p) => normalizeName(p.name) === normalizeName(item.name) && p.unit === item.unit,
          );
          return old ? { ...item, checked: old.checked, haveAtHome: old.haveAtHome } : item;
        });
        set((s) => ({
          plans: s.plans.map((p) => (p.id === plan.id ? confirmed : p)),
          shopping: { planId: plan.id, items },
        }));
        void syncPlanToSupabase(confirmed).catch(() => undefined);
      },
      rebuildShopping: () => {
        const { shopping, plans } = get();
        if (!shopping.planId) return;
        const plan = plans.find((p) => p.id === shopping.planId);
        if (!plan || !plan.selectedVariantId) return;
        const variant = plan.variants.find((v) => v.id === plan.selectedVariantId);
        if (!variant) return;
        const fresh = buildShoppingItems(variant, plan.settings, recipesById);
        set((s) => ({
          shopping: {
            planId: plan.id,
            items: fresh.map((item) => {
              const old = s.shopping.items.find(
                (p) => normalizeName(p.name) === normalizeName(item.name) && p.unit === item.unit,
              );
              return old ? { ...item, checked: old.checked, haveAtHome: old.haveAtHome } : item;
            }),
          },
        }));
      },
      toggleItemChecked: (itemId) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i)),
          },
        })),
      toggleItemHome: (itemId) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) => (i.id === itemId ? { ...i, haveAtHome: !i.haveAtHome } : i)),
          },
        })),
      setItemQuantity: (itemId, quantity) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) =>
              i.id === itemId ? { ...i, quantity: Math.max(0.1, quantity) } : i,
            ),
          },
        })),
      setItemOptional: (itemId, optional) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) =>
              i.id === itemId ? { ...i, optional } : i,
            ),
          },
        })),
      applyItemAnalog: (itemId, analogName) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) => {
              if (i.id !== itemId) return i;
              const entry = findCatalogEntry(analogName, i.category);
              return {
                ...i,
                name: normalizeName(entry.name),
                category: entry.category,
                optional: false,
                optionalReason: '',
                optionalAnalog: undefined,
              };
            }),
          },
        })),
      addManualItem: (item) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: [
              ...s.shopping.items,
              { ...item, id: uid(), checked: false, haveAtHome: false, manual: true, recipeRefs: [] },
            ],
          },
        })),
      removeItem: (itemId) =>
        set((s) => ({
          shopping: { ...s.shopping, items: s.shopping.items.filter((i) => i.id !== itemId) },
        })),
      clearShopping: () => set(() => ({ shopping: { planId: null, items: [] } })),
      pushToast: (type, message) => {
        const id = uid();
        set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
        setTimeout(() => get().dismissToast(id), 4200);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      resetAll: () =>
        set(() => ({
          profile: DEFAULT_PROFILE,
          preferences: DEFAULT_PREFERENCES,
          plans: [],
          shopping: { planId: null, items: [] },
        })),
    }),
    {
      name: 'ai-meal-planner-v1',
      partialize: (s) => ({
        profile: s.profile,
        preferences: s.preferences,
        plans: s.plans,
        shopping: s.shopping,
      }),
    },
  ),
);

// Утилита для получения рецепта по id
export function recipeById(id: string) {
  return getRecipe(id);
}
