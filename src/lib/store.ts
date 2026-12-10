// ============ Глобальное состояние приложения (zustand + persist) ============
// Демо-режим хранит данные в localStorage. При настроенном Supabase данные
// дополнительно синхронизируются через db.ts (см. supabase/schema.sql).

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppPreferences,
  IngredientCategoryId,
  MealPlan,
  MealSlot,
  PlanMeal,
  MagnitProduct,
  PlanVariant,
  ShoppingItem,
  UserProfile,
  WizardSettings,
} from './types';
import { DEFAULT_PREFERENCES, DEFAULT_PROFILE } from './types';
import { buildShoppingItems } from './shopping';
import { itemKey, normalizeShoppingItem, reconcileShopping, mergeShoppingRows } from './shoppingSync';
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
  removedKeys?: string[];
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
  updateMeal: (planId: string, variantId: string, dayIndex: number, slot: MealSlot, patch: Partial<PlanMeal>) => void;
  selectProduct: (itemId: string, product: MagnitProduct | undefined) => void;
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
        set((s) => {
          const variant = plan.variants.find(v => v.id === plan.selectedVariantId);
          const shopping = s.shopping.planId === plan.id && variant
            ? { ...s.shopping, items: reconcileShopping(buildShoppingItems(variant, plan.settings, recipesById), s.shopping.items, s.shopping.removedKeys) }
            : s.shopping;
          return { plans: s.plans.map(p => p.id === plan.id ? plan : p), shopping };
        });
        void syncPlanToSupabase(plan).catch(() => undefined);
      },
      updateMeal: (planId, variantId, dayIndex, slot, patch) => {
        const plan = get().plans.find(p => p.id === planId);
        if (!plan) return;
        get().updatePlan({ ...plan, updatedAt: new Date().toISOString(), variants: plan.variants.map(v => v.id !== variantId ? v : {
          ...v, days: v.days.map(d => d.dayIndex !== dayIndex ? d : { ...d, meals: d.meals.map(m => m.slot === slot ? { ...m, ...patch } : m) }),
        }) });
      },
      selectProduct: (itemId, product) => set(s => ({ shopping: { ...s.shopping, items: s.shopping.items.map(i => i.id === itemId ? { ...i, selectedProduct: product } : i) } })),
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
        const samePlan = get().shopping.planId === plan.id;
        const previous = samePlan ? get().shopping.items : [];
        const removedKeys = samePlan ? get().shopping.removedKeys ?? [] : [];
        const items = reconcileShopping(buildShoppingItems(variant, plan.settings, recipesById), previous, removedKeys);
        set(s => ({ plans: s.plans.map(p => p.id === plan.id ? confirmed : p), shopping: { planId: plan.id, items, removedKeys } }));
        void syncPlanToSupabase(confirmed).catch(() => undefined);
      },
      rebuildShopping: () => {
        const { shopping, plans } = get();
        if (!shopping.planId) return;
        const plan = plans.find((p) => p.id === shopping.planId);
        if (!plan || !plan.selectedVariantId) return;
        const variant = plan.variants.find((v) => v.id === plan.selectedVariantId);
        if (!variant) return;
        set(s => ({ shopping: { ...s.shopping, items: reconcileShopping(buildShoppingItems(variant, plan.settings, recipesById), s.shopping.items, s.shopping.removedKeys) } }));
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
              i.id === itemId ? { ...i, generatedQuantity: i.generatedQuantity ?? (!i.manual ? i.quantity : undefined), quantity: Math.max(0.1, quantity), quantityOverride: true } : i,
            ),
          },
        })),
      setItemOptional: (itemId, optional) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: s.shopping.items.map((i) =>
              i.id === itemId ? { ...i, optional, optionalOverride: true } : i,
            ),
          },
        })),
      applyItemAnalog: (itemId, analogName) =>
        set((s) => ({
          shopping: {
            ...s.shopping,
            items: mergeShoppingRows(s.shopping.items.map((i) => {
              if (i.id !== itemId) return i;
              const entry = findCatalogEntry(analogName, i.category);
              return {
                ...i,
                name: normalizeName(entry.name),
                category: entry.category,
                selectedProduct: undefined,
                optionalOverride: true,
                optional: false,
                optionalReason: '',
                optionalAnalog: undefined,
              };
            })),
          },
        })),
      addManualItem: (item) => set(s => {
        const normalized = normalizeShoppingItem(item);
        const key = itemKey(normalized);
        const existing = s.shopping.items.find(i => itemKey(i) === key);
        const items = existing ? s.shopping.items.map(i => i.id === existing.id
          ? { ...normalizeShoppingItem(i), generatedQuantity: i.generatedQuantity ?? (!i.manual ? normalizeShoppingItem(i).quantity : undefined), quantity: normalizeShoppingItem(i).quantity + normalized.quantity, quantityOverride: true }
          : i) : [...s.shopping.items, { ...normalized, id: uid(), checked: false, haveAtHome: false, manual: true, recipeRefs: [] }];
        return { shopping: { ...s.shopping, items, removedKeys: (s.shopping.removedKeys ?? []).filter(k => k !== key) } };
      }),
      removeItem: (itemId) => set(s => {
        const item = s.shopping.items.find(i => i.id === itemId);
        return { shopping: { ...s.shopping, items: s.shopping.items.filter(i => i.id !== itemId),
          removedKeys: item && !item.manual ? [...new Set([...(s.shopping.removedKeys ?? []), item.sourceKey ?? itemKey(item)])] : s.shopping.removedKeys } };
      }),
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
      version: 2,
      migrate: (persisted) => {
        const saved = persisted as Partial<AppState>;
        return { ...saved, shopping: saved.shopping ? { ...saved.shopping, items: mergeShoppingRows(saved.shopping.items ?? []) } : {planId:null,items:[]} } as AppState;
      },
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
