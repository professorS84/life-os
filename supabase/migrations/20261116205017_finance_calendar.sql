-- Finance (manual entry) and Calendar modules.
-- Money is always bigint minor units (kopecks, cents) plus an ISO 4217 currency code. Never floats.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  type text not null default 'card' check (type in ('cash', 'card', 'bank', 'wallet', 'crypto', 'savings')),
  currency text not null default 'RUB' check (currency ~ '^[A-Z]{3,5}$'),
  icon text,
  color text,
  initial_balance bigint not null default 0,
  hidden boolean not null default false,
  include_in_total boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index accounts_user_id_idx on public.accounts (user_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  name text not null check (length(name) between 1 and 100),
  icon text,
  color text,
  parent_id uuid references public.categories (id) on delete set null,
  sort integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_user_id_idx on public.categories (user_id);
create index categories_parent_id_idx on public.categories (parent_id);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income', 'transfer')),
  amount bigint not null check (amount > 0), -- in the currency of account_id
  currency text not null check (currency ~ '^[A-Z]{3,5}$'),
  account_id uuid not null references public.accounts (id) on delete restrict,
  to_account_id uuid references public.accounts (id) on delete restrict, -- transfers only
  to_amount bigint check (to_amount > 0), -- amount received, in the currency of to_account_id
  category_id uuid references public.categories (id) on delete set null,
  occurred_on date not null default current_date,
  comment text,
  photo_path text, -- Supabase Storage object path
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_transfer_shape check (
    (kind = 'transfer' and to_account_id is not null and to_amount is not null
      and to_account_id <> account_id and category_id is null)
    or (kind <> 'transfer' and to_account_id is null and to_amount is null))
);
create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc);
create index transactions_account_id_idx on public.transactions (account_id);
create index transactions_to_account_id_idx on public.transactions (to_account_id);
create index transactions_category_id_idx on public.transactions (category_id);

create table public.transaction_tags (
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (transaction_id, tag_id)
);
create index transaction_tags_tag_id_idx on public.transaction_tags (tag_id);
create index transaction_tags_user_id_idx on public.transaction_tags (user_id);

-- Template that produces a transaction on each run date.
create table public.recurring_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  kind text not null check (kind in ('expense', 'income', 'transfer')),
  amount bigint not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3,5}$'),
  account_id uuid not null references public.accounts (id) on delete cascade,
  to_account_id uuid references public.accounts (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  comment text,
  rrule text not null,
  next_run_on date not null,
  remind boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recurring_payments_user_id_idx on public.recurring_payments (user_id);
create index recurring_payments_account_id_idx on public.recurring_payments (account_id);
create index recurring_payments_to_account_id_idx on public.recurring_payments (to_account_id);
create index recurring_payments_category_id_idx on public.recurring_payments (category_id);
create index recurring_payments_next_run_idx on public.recurring_payments (next_run_on) where active;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 300),
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  color text,
  important boolean not null default false,
  recurrence text, -- RRULE body, same format as tasks.recurrence
  linked_task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_end_after_start check (ends_at >= starts_at)
);
create index events_user_start_idx on public.events (user_id, starts_at);
create index events_linked_task_id_idx on public.events (linked_task_id);

do $$
declare t text;
begin
  foreach t in array array['accounts', 'categories', 'tags', 'transactions', 'transaction_tags', 'recurring_payments', 'events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_owner', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- Balances are computed, never stored. security_invoker makes the view obey the caller's RLS.
create view public.account_balances with (security_invoker = true) as
select a.id as account_id, a.user_id, a.currency,
  (a.initial_balance
    + coalesce((select sum(case t.kind when 'income' then t.amount else -t.amount end)
                from public.transactions t where t.account_id = a.id), 0)
    + coalesce((select sum(t.to_amount) from public.transactions t where t.to_account_id = a.id), 0)
  )::bigint as balance
from public.accounts a;

revoke all on public.account_balances from public, anon;
grant select on public.account_balances to authenticated;
