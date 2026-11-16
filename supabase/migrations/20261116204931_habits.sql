-- Habits module (replaces the Google Sheet). Months are stored as the first day of the month.

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 300),
  emoji text,
  kind text not null default 'positive' check (kind in ('positive', 'avoid')), -- avoid: done = held out
  is_core boolean not null default false,
  min_minutes integer check (min_minutes > 0),
  sort integer not null default 0,
  started_on date not null default current_date,
  archived_on date, -- first day the habit is no longer tracked
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint habits_archive_after_start check (archived_on is null or archived_on >= started_on)
);
create index habits_user_id_idx on public.habits (user_id);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  log_date date not null,
  done boolean not null default true,
  minutes integer check (minutes >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
create index habit_logs_user_date_idx on public.habit_logs (user_id, log_date);

create table public.month_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  key_tasks jsonb not null default '[]', -- "top 3 tasks of the month": array of strings
  notes text not null default '',
  prev_year_percent numeric(5, 2), -- manual fallback while last year's logs are not imported
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create table public.annual_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year integer not null check (year between 2000 and 2100),
  category text not null,
  title text not null,
  done boolean not null default false,
  daily_habit text,
  weekly_habit text,
  monthly_habit text,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index annual_goals_user_year_idx on public.annual_goals (user_id, year);

create table public.monthly_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  title text not null,
  emoji text,
  description text, -- the goal statement
  focus text,
  done_rule text, -- free text: when the goal counts as closed
  done boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index monthly_goals_user_month_idx on public.monthly_goals (user_id, month);

create table public.goal_criteria (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  monthly_goal_id uuid not null references public.monthly_goals (id) on delete cascade,
  text text not null,
  target_count integer check (target_count > 0), -- null = plain checklist item
  unit text check (unit in ('days', 'count')),
  habit_id uuid references public.habits (id) on delete set null, -- if set, progress = habit logs in the month
  manual_count integer not null default 0 check (manual_count >= 0),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goal_criteria_goal_id_idx on public.goal_criteria (monthly_goal_id);
create index goal_criteria_habit_id_idx on public.goal_criteria (habit_id);
create index goal_criteria_user_id_idx on public.goal_criteria (user_id);

do $$
declare t text;
begin
  foreach t in array array['habits', 'habit_logs', 'month_plans', 'annual_goals', 'monthly_goals', 'goal_criteria'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_owner', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- Analytics. All functions are SECURITY INVOKER (RLS applies) and count over ALL habits active on each day.

-- One row per day of the month: counts, percent, and the "productive day" rule
-- (percent >= user_settings.habit_rules.productive_min_percent AND every core habit done with its minimum minutes).
create function public.habit_month_days(p_month date)
returns table (day date, active_count integer, done_count integer, percent numeric, core_count integer, core_done integer, is_productive boolean)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select d::date as day
    from generate_series(
      date_trunc('month', p_month::timestamp),
      date_trunc('month', p_month::timestamp) + interval '1 month - 1 day',
      interval '1 day') d
  ), rules as (
    select coalesce(
      (select (s.habit_rules ->> 'productive_min_percent')::numeric
       from public.user_settings s where s.user_id = (select auth.uid())), 50) as min_percent
  ), agg as (
    select days.day,
      count(h.id)::integer as active_count,
      (count(h.id) filter (where l.done))::integer as done_count,
      (count(h.id) filter (where h.is_core))::integer as core_count,
      (count(h.id) filter (where h.is_core and l.done
        and (h.min_minutes is null or l.minutes is null or l.minutes >= h.min_minutes)))::integer as core_done
    from days
    left join public.habits h
      on h.user_id = (select auth.uid())
      and h.started_on <= days.day
      and (h.archived_on is null or h.archived_on > days.day)
    left join public.habit_logs l on l.habit_id = h.id and l.log_date = days.day
    group by days.day
  )
  select agg.day, agg.active_count, agg.done_count,
    case when agg.active_count = 0 then 0 else round(100.0 * agg.done_count / agg.active_count, 2) end,
    agg.core_count, agg.core_done,
    agg.active_count > 0
      and 100.0 * agg.done_count / agg.active_count >= (select min_percent from rules)
      and agg.core_done = agg.core_count
  from agg
  order by agg.day
$$;

-- Per-habit totals for the month (the sheet's right-hand total column).
create function public.habit_month_totals(p_month date)
returns table (habit_id uuid, done_count integer, minutes_total integer)
language sql stable security invoker set search_path = '' as $$
  select h.id,
    (count(l.id) filter (where l.done))::integer,
    coalesce(sum(l.minutes) filter (where l.done), 0)::integer
  from public.habits h
  left join public.habit_logs l
    on l.habit_id = h.id
    and l.log_date >= date_trunc('month', p_month::timestamp)::date
    and l.log_date < (date_trunc('month', p_month::timestamp) + interval '1 month')::date
  where h.user_id = (select auth.uid())
  group by h.id
$$;

-- Header KPIs for the month, including the same month last year
-- (computed from logs; falls back to month_plans.prev_year_percent when there are no logs).
create function public.habit_month_summary(p_month date)
returns table (habit_count integer, done_count integer, possible_count integer, percent numeric, prev_year_percent numeric)
language sql stable security invoker set search_path = '' as $$
  with cur as (
    select coalesce(max(d.active_count), 0) as habit_count,
      coalesce(sum(d.done_count), 0) as done, coalesce(sum(d.active_count), 0) as possible
    from public.habit_month_days(p_month) d
  ), prev as (
    select coalesce(sum(d.done_count), 0) as done, coalesce(sum(d.active_count), 0) as possible
    from public.habit_month_days((p_month - interval '1 year')::date) d
  )
  select cur.habit_count::integer, cur.done::integer, cur.possible::integer,
    case when cur.possible = 0 then 0 else round(100.0 * cur.done / cur.possible, 2) end,
    case when prev.done > 0 then round(100.0 * prev.done / prev.possible, 2)
      else (select mp.prev_year_percent from public.month_plans mp
            where mp.user_id = (select auth.uid())
              and mp.month = date_trunc('month', p_month::timestamp)::date) end
  from cur, prev
$$;

-- Twelve rows for the yearly overview chart.
create function public.habit_year_overview(p_year integer)
returns table (month date, done_count integer, possible_count integer, percent numeric)
language sql stable security invoker set search_path = '' as $$
  select m::date,
    coalesce(sum(d.done_count), 0)::integer,
    coalesce(sum(d.active_count), 0)::integer,
    case when coalesce(sum(d.active_count), 0) = 0 then 0
      else round(100.0 * sum(d.done_count) / sum(d.active_count), 2) end
  from generate_series(make_date(p_year, 1, 1)::timestamp, make_date(p_year, 12, 1)::timestamp, interval '1 month') m
  cross join lateral public.habit_month_days(m::date) d
  group by m
  order by m
$$;

-- Copies monthly goals with their criteria to another month (progress reset). Returns the number of goals copied.
create function public.copy_monthly_goals(p_from date, p_to date) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  g public.monthly_goals;
  v_new uuid;
  v_count integer := 0;
begin
  for g in
    select * from public.monthly_goals
    where user_id = (select auth.uid()) and month = date_trunc('month', p_from::timestamp)::date
    order by sort
  loop
    insert into public.monthly_goals (month, title, emoji, description, focus, done_rule, sort)
    values (date_trunc('month', p_to::timestamp)::date, g.title, g.emoji, g.description, g.focus, g.done_rule, g.sort)
    returning id into v_new;
    insert into public.goal_criteria (monthly_goal_id, text, target_count, unit, habit_id, sort)
    select v_new, c.text, c.target_count, c.unit, c.habit_id, c.sort
    from public.goal_criteria c where c.monthly_goal_id = g.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.habit_month_days(date) from public, anon;
revoke all on function public.habit_month_totals(date) from public, anon;
revoke all on function public.habit_month_summary(date) from public, anon;
revoke all on function public.habit_year_overview(integer) from public, anon;
revoke all on function public.copy_monthly_goals(date, date) from public, anon;
grant execute on function public.habit_month_days(date) to authenticated;
grant execute on function public.habit_month_totals(date) to authenticated;
grant execute on function public.habit_month_summary(date) to authenticated;
grant execute on function public.habit_year_overview(integer) to authenticated;
grant execute on function public.copy_monthly_goals(date, date) to authenticated;
