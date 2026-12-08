# Подключение Supabase (опционально)

Сайт полностью работает в **демо-режиме** (данные в localStorage, меню генерирует
локальный демо-движок, цены — ориентировочная оценка с пометкой DEMO).

Supabase добавляет: аккаунты, синхронизацию планов между устройствами,
реальный LLM для генерации меню и серверный прокси для цен магазинов.

## 1. Создайте проект

1. Зарегистрируйтесь на [supabase.com](https://supabase.com) и создайте проект.
2. SQL Editor → выполните содержимое [`schema.sql`](./schema.sql).
3. Authentication → Providers → включите Google (нужны Client ID/Secret из Google Cloud Console).

## 2. Настройте фронтенд

Скопируйте `.env.example` в `.env` и заполните:

```
VITE_SUPABASE_URL=https://ВАШ_ПРОЕКТ.supabase.co
VITE_SUPABASE_ANON_KEY=ваш_anon_ключ
VITE_AI_ENDPOINT=https://ВАШ_ПРОЕКТ.supabase.co/functions/v1/generate-menu
VITE_PRICES_ENDPOINT=https://ВАШ_ПРОЕКТ.supabase.co/functions/v1/store-prices
```

`VITE_*`-переменные попадают в браузер — туда можно класть только **публичные**
ключи (anon key). Секретные ключи хранятся только на сервере.

## 3. Деплой Edge Functions

```bash
supabase login
supabase link --project-ref ВАШ_ПРОЕКТ

# секрет ключа ИИ (на клиент НЕ попадает)
supabase secrets set OPENAI_API_KEY=sk-... AI_MODEL=gpt-4o-mini

supabase functions deploy generate-menu --no-verify-jwt
supabase functions deploy store-prices --no-verify-jwt
```

## 4. Что происходит после настройки

- **Генерация меню**: фронтенд шлёт запрос в `generate-menu` → LLM составляет
  варианты. Если функция недоступна — автоматический fallback на демо-движок
  с пометкой в интерфейсе.
- **Цены магазинов**: `store-prices` — серверный прокси к официальным каталогам
  сетей (интеграции добавляются в `store-prices/index.ts`; используются только
  легальные источники). Пока магазин не подключён — показываются демо-цены
  с пометкой **DEMO**.
- **Синхронизация**: планы автоматически пишутся в таблицу `meal_plans`
  (RLS-политики гарантируют, что пользователь видит только свои данные).

## Примечание о сборке в песочнице DSH

`scripts/patch-dsh.cjs` патчит vite для сред, где запрещён запуск дочерних
процессов с пайпами (esbuild заменён на Babel + terser, см. `vite.config.js`).
На обычной машине патч не нужен и безвреден.
