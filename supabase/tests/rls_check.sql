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
  n integer;
begin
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
  select count(*) into n from public.habit_month_days(date '2026-11-01');
  assert n = 30, 'habit_month_days must return one row per day, got ' || n;

  -- User B: cannot read, change or impersonate A.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tasks;
  assert n = 0, 'B must not see A tasks';
  select count(*) into n from public.account_balances;
  assert n = 0, 'B must not see A balances through the view';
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

  execute 'reset role';
  delete from auth.users where id in (a, b);
  raise notice 'RLS check passed';
end $$;
