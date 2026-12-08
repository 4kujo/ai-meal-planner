// ============ Слой данных: демо (localStorage) + Supabase ============
// Приложение работает без бэкенда (демо-режим, данные в localStorage через
// zustand persist). Если в .env заданы VITE_SUPABASE_URL и
// VITE_SUPABASE_ANON_KEY, планы дополнительно сохраняются в PostgreSQL
// (таблицы — supabase/schema.sql). Ключи доступа к LLM и магазинам на клиент
// НЕ попадают — они хранятся в секретах Supabase Edge Functions.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { MealPlan } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;

/** Сохранить план в Supabase (fire-and-forget, ошибки не ломают демо-режим) */
export async function syncPlanToSupabase(plan: MealPlan): Promise<void> {
  if (!supabase) return;
  const { data: user } = await supabase.auth.getUser();
  const userId = user.user?.id;
  const { error } = await supabase.from('meal_plans').upsert({
    id: plan.id,
    user_id: userId ?? null,
    title: plan.title,
    status: plan.status,
    settings: plan.settings,
    variants: plan.variants,
    selected_variant_id: plan.selectedVariantId,
    updated_at: plan.updatedAt,
  });
  if (error) console.warn('[supabase] syncPlan failed:', error.message);
}

export async function deletePlanInSupabase(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('meal_plans').delete().eq('id', id);
  if (error) console.warn('[supabase] deletePlan failed:', error.message);
}

/** Загрузить планы пользователя из Supabase (используется в профиле) */
export async function loadPlansFromSupabase(): Promise<MealPlan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('meal_plans')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    settings: row.settings,
    variants: row.variants,
    selectedVariantId: row.selected_variant_id,
    status: row.status,
  }));
}
