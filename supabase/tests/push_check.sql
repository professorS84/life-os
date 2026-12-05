-- Push reminders check on made-up data. Paste into the Supabase SQL editor (or MCP execute_sql).
-- Runs inside BEGIN ... ROLLBACK, so nothing stays. Nothing is sent: the tick only wakes the Edge
-- Function when `push_function_url` is in Vault, and this test hides it for the duration.
-- Success prints: "Push check passed". Any failed assert raises and rolls everything back.
begin;

do $$
declare
  u uuid := gen_random_uuid();
  other uuid := gen_random_uuid();
  v_inbox uuid;
  v_task uuid;
  v_sub uuid := gen_random_uuid();
  v_local timestamp := date_trunc('minute', now() at time zone 'Europe/Moscow') - interval '2 minutes';
  v_batch jsonb;
  n integer;
begin
  -- No real sending from inside the test, even if the project has the URL configured.
  delete from vault.secrets where name = 'push_function_url';

  insert into auth.users (id, email) values
    (u, 'push-check-' || u || '@test.invalid'), (other, 'push-check-' || other || '@test.invalid');
  select id into v_inbox from public.projects where user_id = u and is_inbox;

  -- A task due two minutes ago (Moscow time), created an hour ago.
  insert into public.tasks (user_id, project_id, title, due_date, due_time, created_at)
  values (u, v_inbox, 'Позвонить', v_local::date, v_local::time, now() - interval '1 hour')
  returning id into v_task;
  -- A completed one and one created after its moment: neither reminds.
  insert into public.tasks (user_id, project_id, title, due_date, due_time, completed_at, created_at)
  values (u, v_inbox, 'Сделано', v_local::date, v_local::time, now(), now() - interval '1 hour');
  insert into public.tasks (user_id, project_id, title, due_date, due_time, created_at)
  values (u, v_inbox, 'Поздно добавлена', v_local::date, v_local::time, now() + interval '1 second');
  -- An imported reminder at the same moment must not give a second notification.
  insert into public.reminders (user_id, entity_type, entity_id, remind_at)
  values (u, 'task', v_task, v_local at time zone 'Europe/Moscow');

  perform private.push_tick();
  select count(*) into n from public.push_deliveries where user_id = u;
  assert n = 1, 'expected 1 queued delivery, got ' || n;
  select count(*) into n from public.reminders where user_id = u and sent_at is not null;
  assert n = 1, 'the reminder row must be marked processed, got ' || n;

  -- A repeated tick queues nothing new.
  perform private.push_tick();
  select count(*) into n from public.push_deliveries where user_id = u;
  assert n = 1, 'a repeated tick must not duplicate, got ' || n;

  -- Moving the task (like a recurring task advancing) gives a new moment, hence a new reminder.
  update public.tasks set due_time = (v_local - interval '1 minute')::time where id = v_task;
  perform private.push_tick();
  select count(*) into n from public.push_deliveries where user_id = u;
  assert n = 2, 'a moved task must remind again, got ' || n;

  -- Offset: 30 minutes before. A task due in 29 minutes is due for its reminder now.
  update public.user_settings set reminder_offset_min = 30 where user_id = u;
  insert into public.tasks (user_id, project_id, title, due_date, due_time, created_at)
  values (u, v_inbox, 'С запасом', (v_local + interval '30 minutes')::date,
    (v_local + interval '30 minutes')::time, now() - interval '1 hour');
  perform private.push_tick();
  select count(*) into n from public.push_deliveries where user_id = u and body like 'Через 30 мин%';
  assert n = 1, 'offset reminder: expected 1, got ' || n;

  -- Claim hands every queued row out once, with the owner's subscriptions.
  insert into public.push_subscriptions (id, user_id, endpoint, keys)
  values (v_sub, u, 'https://push.example.invalid/' || u, '{"p256dh": "x", "auth": "y"}');
  select private.push_claim() into v_batch;
  select count(*) into n from jsonb_array_elements(v_batch) b
  where (b -> 'subscriptions' -> 0 ->> 'id')::uuid = v_sub;
  assert n = 3, 'claim: expected 3 rows with the subscription, got ' || n;
  select jsonb_array_length(private.push_claim()) into n;
  assert n = 0, 'a second claim must return nothing, got ' || n;

  -- Report: delivered rows become sent, a gone subscription is deleted.
  perform private.push_report((
    select jsonb_agg(jsonb_build_object('id', b ->> 'id', 'sent', 0, 'error', '410 Gone',
      'gone', jsonb_build_array(v_sub)))
    from jsonb_array_elements(v_batch) b
  ));
  select count(*) into n from public.push_deliveries where user_id = u and status = 'failed';
  assert n = 3, 'report: expected 3 failed, got ' || n;
  select count(*) into n from public.push_subscriptions where user_id = u;
  assert n = 0, 'a gone subscription must be deleted, got ' || n;

  -- RLS: the owner reads the log and may queue only a test; another user sees nothing.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  select count(*) into n from public.push_deliveries;
  assert n = 3, 'owner must read 3 log rows, got ' || n;
  insert into public.push_deliveries (kind, title) values ('test', 'Проверка');
  begin
    insert into public.push_deliveries (kind, task_id, title) values ('task', v_task, 'Чужое');
    raise exception 'owner queued a task delivery directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.push_deliveries (kind, title, status) values ('test', 'Проверка', 'sent');
    raise exception 'owner inserted a delivery that is already sent';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.push_deliveries set status = 'queued';
    raise exception 'owner updated a delivery';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', other, 'role', 'authenticated')::text, true);
  select count(*) into n from public.push_deliveries;
  assert n = 0, 'another user must see no deliveries, got ' || n;
  execute 'reset role';
  begin
    execute 'set local role authenticated';
    perform private.push_claim();
    raise exception 'authenticated can call private.push_claim';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';

  delete from auth.users where id in (u, other);
  raise notice 'Push check passed';
end $$;

rollback;
