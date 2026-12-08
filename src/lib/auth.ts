// ============ Авторизация: гостевой демо-режим + Supabase Auth ============
// Без настроенного Supabase сайт работает в гостевом режиме (данные локально).
// При наличии VITE_SUPABASE_URL доступны вход через Google и синхронизация.

import { isSupabaseConfigured, supabase } from './db';

export type AuthMode = 'guest' | 'supabase';

export interface AuthState {
  mode: AuthMode;
  email: string | null;
  loading: boolean;
}

export function getAuthMode(): AuthMode {
  return isSupabaseConfigured ? 'supabase' : 'guest';
}

export async function getAuthState(): Promise<AuthState> {
  if (!isSupabaseConfigured || !supabase) return { mode: 'guest', email: null, loading: false };
  const { data } = await supabase.auth.getSession();
  return {
    mode: 'supabase',
    email: data.session?.user?.email ?? null,
    loading: false,
  };
}

export async function signInWithGoogle(): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Supabase не настроен (см. README → «Подключение Supabase»).' };
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Открываем окно входа…' };
}

export async function signOut(): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Supabase не настроен.' };
  const { error } = await supabase.auth.signOut();
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Вы вышли из аккаунта.' };
}
