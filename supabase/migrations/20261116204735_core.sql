-- Core: helper schema, updated_at trigger, user settings, reminders, push subscriptions.
-- Conventions for EVERY table (see the DO block at the end of each migration):
--   RLS on, one owner policy (user_id = auth.uid()), GRANT to `authenticated` only, updated_at trigger.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

create table public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  timezone text not null default 'Europe/Moscow',
  week_start smallint not null default 1 check (week_start between 0 and 6), -- 0 = Sunday
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  default_currency text not null default 'RUB' check (default_currency ~ '^[A-Z]{3}$'),
  hide_balances boolean not null default false,
  telegram_chat_id bigint,
  -- Habit day rules from the old sheet; read by habit_month_days().
  habit_rules jsonb not null default
    '{"productive_min_percent": 50, "must_include_core": true, "week_target": {"strong": 3, "medium": 2, "minimal": 2}, "rules_text": []}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Generic reminders for tasks, events, recurring payments. Delivery is Phase 2 (pg_cron + Edge Function).
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entity_type text not null check (entity_type in ('task', 'event', 'recurring_payment', 'habit')),
  entity_id uuid not null, -- polymorphic, no FK; delete reminders together with the entity
  remind_at timestamptz not null,
  channel text not null default 'push' check (channel in ('push', 'telegram', 'email')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reminders_user_id_idx on public.reminders (user_id);
create index reminders_entity_idx on public.reminders (entity_type, entity_id);
create index reminders_due_idx on public.reminders (remind_at) where sent_at is null;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null, -- { p256dh, auth }
  device_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

do $$
declare t text;
begin
  foreach t in array array['user_settings', 'reminders', 'push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_owner', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;
