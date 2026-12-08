-- ============ AI Meal Planner: схема Supabase (PostgreSQL) ============
-- Выполнить в SQL Editor проекта Supabase.
-- Фронтенд работает и без этого (демо-режим на localStorage); таблицы нужны
-- для синхронизации планов между устройствами и истории пользователя.

-- Профили (создаются триггером при регистрации через Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  city text,
  goal text,
  avatar_emoji text default '🥑',
  preferences jsonb not null default '{}'::jsonb,  -- кухни, исключения, режим питания
  favorites uuid[] not null default '{}',          -- id рецептов избранного
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Планы питания
create table if not exists public.meal_plans (
  id uuid primary key,
  user_id uuid references auth.users (id) on delete cascade,
  title text not null,
  status text not null default 'draft',            -- draft | confirmed
  settings jsonb not null,                          -- WizardSettings
  variants jsonb not null default '[]'::jsonb,      -- PlanVariant[]
  selected_variant_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meal_plans_user_idx on public.meal_plans (user_id, created_at desc);

-- Список покупок утверждённого плана
create table if not exists public.shopping_lists (
  plan_id uuid primary key references public.meal_plans (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ============ Row Level Security ============
alter table public.profiles enable row level security;
alter table public.meal_plans enable row level security;
alter table public.shopping_lists enable row level security;

create policy "profiles: свой профиль"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "plans: свои планы"
  on public.meal_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "shopping: свои списки"
  on public.shopping_lists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
