-- RLS smoke test. Paste into the Supabase SQL editor (or run through the MCP execute_sql tool).
-- Creates two throwaway users, checks isolation, then deletes them. Any failure raises an exception
-- and rolls everything back. Success prints: "RLS check passed".
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  v_inbox uuid;
  v_task uuid;
  v_account uuid;
  v_habit uuid;
  n integer;
  m integer;
  p numeric;
begin
  -- The balances view is read-only for app users.
  assert not has_table_privilege('authenticated', 'public.account_balances', 'INSERT, UPDATE, DELETE'),
    'authenticated must not write to public.account_balances';
  assert not has_table_privilege('authenticated', 'public.balance_totals', 'INSERT, UPDATE, DELETE'),
    'authenticated must not write to public.balance_totals';

  insert into auth.users (id, email) values (a, 'rls-a-' || a || '@test.invalid'), (b, 'rls-b-' || b || '@test.invalid');

  -- User A: sees only seeded defaults, can write own rows.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.projects;
  assert n = 1, 'A must see exactly one project (seeded inbox), got ' || n;
  select count(*) into n from public.labels;
  assert n = 6, 'A must see 6 seeded labels, got ' || n;
  select count(*) into n from public.categories;
  assert n = 9, 'A must see 9 seeded categories, got ' || n;
  select id into v_inbox from public.projects where is_inbox;
  insert into public.tasks (project_id, title) values (v_inbox, 'rls test') returning id into v_task;
  insert into public.accounts (name) values ('rls test') returning id into v_account;
  insert into public.transactions (kind, amount, currency, account_id, occurred_on) values ('expense', 100, 'RUB', v_account, date '2026-11-15');
  select count(*) into n from public.finance_period_summary(date '2026-11-01', date '2026-12-01');
  assert n = 1, 'A must see own period totals, got ' || n;
  select count(*) into n from public.habit_month_days(date '2026-11-01');
  assert n = 30, 'habit_month_days must return one row per day, got ' || n;
  -- Per-habit percent: active from the 21st of November = 10 active days, 2 logs (one before the start is ignored).
  insert into public.habits (id, name, started_on) values (gen_random_uuid(), 'rls test', date '2026-11-21') returning id into v_habit;
  insert into public.habit_logs (habit_id, log_date) values
    (v_habit, date '2026-11-20'), (v_habit, date '2026-11-21'), (v_habit, date '2026-11-30');
  select t.active_days, t.done_count, t.percent into n, m, p from public.habit_month_totals(date '2026-11-01') t where t.habit_id = v_habit;
  assert n = 10 and m = 2 and p = 20, format('habit_month_totals: expected 10 days, 2 done, 20%%, got %s, %s, %s', n, m, p);

  -- User B: cannot read, change or impersonate A.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tasks;
  assert n = 0, 'B must not see A tasks';
  select count(*) into n from public.account_balances;
  assert n = 0, 'B must not see A balances through the view';
  select count(*) into n from public.balance_totals;
  assert n = 0, 'B must not see A totals through the view';
  select count(*) into n from public.finance_day_totals(date '2000-01-01', date '2100-01-01');
  assert n = 0, 'B must not see A day totals';
  select count(*) into n from public.finance_period_summary(date '2000-01-01', date '2100-01-01');
  assert n = 0, 'B must not see A period totals';
  select count(*) into n from public.finance_period_categories(date '2000-01-01', date '2100-01-01', 'expense');
  assert n = 0, 'B must not see A category totals';
  begin
    insert into public.transactions (kind, amount, currency, account_id) values ('expense', 100, 'RUB', v_account);
    raise exception 'B wrote a transaction to an account owned by A';
  exception when check_violation then null;
  end;
  begin
    perform public.set_account_balance(v_account, 100, gen_random_uuid(), date '2026-11-30');
    raise exception 'B adjusted the balance of an account owned by A';
  exception when check_violation then null;
  end;
  update public.tasks set title = 'hacked' where id = v_task;
  get diagnostics n = row_count;
  assert n = 0, 'B must not update A tasks';
  delete from public.tasks where id = v_task;
  get diagnostics n = row_count;
  assert n = 0, 'B must not delete A tasks';
  begin
    insert into public.tasks (user_id, project_id, title) values (a, v_inbox, 'forged');
    raise exception 'B inserted a row owned by A';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.complete_task(v_task);
    raise exception 'B completed a task owned by A';
  exception when raise_exception then
    if sqlerrm not like 'task % not found' then raise; end if;
  end;

  -- anon: no table privileges at all.
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.tasks;
    raise exception 'anon can read tasks';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.habit_month_days(date '2026-11-01');
    raise exception 'anon can execute functions';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.finance_day_totals(date '2026-11-01', date '2026-12-01');
    raise exception 'anon can execute finance_day_totals';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.finance_period_summary(date '2026-11-01', date '2026-12-01');
    raise exception 'anon can execute finance_period_summary';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.finance_period_categories(date '2026-11-01', date '2026-12-01', 'expense');
    raise exception 'anon can execute finance_period_categories';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.balance_totals;
    raise exception 'anon can read balance_totals';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_account_balance(gen_random_uuid(), 0, gen_random_uuid(), date '2026-11-30');
    raise exception 'anon can execute set_account_balance';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.push_deliveries;
    raise exception 'anon can read push_deliveries';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.push_claim();
    raise exception 'anon can call private.push_claim';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
  delete from public.transactions where user_id in (a, b);
  delete from auth.users where id in (a, b);
  raise notice 'RLS check passed';
end $$;
