// ============ Клиент генерации меню: реальный LLM → fallback на демо-движок ============
// Если задана VITE_AI_ENDPOINT (URL Supabase Edge Function generate-menu),
// запрос уходит на сервер, где секретный ключ LLM хранится в секретах Supabase.
// При любой ошибке/таймауте генерация продолжается локальным демо-движком —
// пользователь всегда получает меню, а источник данных честно помечается.

import type { PlanVariant, WizardSettings } from '../types';
import { generateVariants, type GenerateOptions, type ProgressFn } from './demoGenerator';

export interface GenerationResult {
  variants: PlanVariant[];
  source: 'demo' | 'ai';
  /** true, если реальный ИИ не сработал и был использован демо-движок */
  fallbackReason?: string;
}

export interface GenerateMenuParams extends GenerateOptions {
  settings: WizardSettings;
  signal?: AbortSignal;
  onProgress?: ProgressFn;
}

const AI_TIMEOUT_MS = 30000;

async function requestFromAI(settings: WizardSettings, signal?: AbortSignal): Promise<PlanVariant[]> {
  const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;
  if (!endpoint) throw new Error('AI endpoint не настроен');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  signal?.addEventListener('abort', onOuterAbort);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`ИИ-сервер: HTTP ${res.status}`);
    const data = (await res.json()) as { variants?: PlanVariant[]; error?: string };
    if (data.error) throw new Error(data.error);
    if (!Array.isArray(data.variants) || data.variants.length === 0) {
      throw new Error('ИИ-сервер вернул пустой результат');
    }
    return data.variants;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

/**
 * Генерирует варианты меню. Сначала пробует реальный ИИ-эндпоинт (если
 * настроен), при неудаче прозрачно переключается на локальный демо-движок.
 */
export async function generateMenu(params: GenerateMenuParams): Promise<GenerationResult> {
  const { settings, onProgress, signal, ...demoOpts } = params;
  const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;

  if (endpoint) {
    try {
      onProgress?.('Запрашиваем меню у ИИ…', 10);
      const variants = await requestFromAI(settings, signal);
      if (signal?.aborted) throw new Error('aborted');
      onProgress?.('Готово!', 100);
      return { variants, source: 'ai' };
    } catch (e) {
      if (signal?.aborted) throw e;
      const reason = e instanceof Error ? e.message : 'неизвестная ошибка';
      onProgress?.('ИИ недоступен — используем локальный движок…', 15);
      const variants = await generateVariants(settings, { ...demoOpts }, onProgress);
      return { variants, source: 'demo', fallbackReason: reason };
    }
  }

  const variants = await generateVariants(settings, { ...demoOpts }, onProgress);
  return { variants, source: 'demo' };
}
