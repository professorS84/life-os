-- Finance arithmetic check on made-up data. Paste into the Supabase SQL editor (or MCP execute_sql).
-- Runs inside BEGIN ... ROLLBACK and deletes its throwaway user, so nothing stays in the database.
-- Success prints: "Finance check passed". Any failed assert raises and rolls everything back.
begin;

do $$
declare
  u uuid := gen_random_uuid();
  v_card uuid := gen_random_uuid();
  v_cash uuid := gen_random_uuid();
  v_savings uuid := gen_random_uuid();
  v_old uuid := gen_random_uuid();
  v_usd uuid := gen_random_uuid();
  v_food uuid;
  v_salary uuid;
  v_tx uuid := gen_random_uuid();
  n integer;
  b bigint;
  e bigint;
  i bigint;
begin
  insert into auth.users (id, email) values (u, 'finance-check-' || u || '@test.invalid');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  select id into v_food from public.categories where kind = 'expense' and name = 'Продукты';
  select id into v_salary from public.categories where kind = 'income' and name = 'Заработок';

  -- Amounts are kopecks. Savings are not counted in the total, the old account is archived (hidden).
  insert into public.accounts (id, name, type, initial_balance, include_in_total, hidden) values
    (v_card, 'Карта', 'card', 100000, true, false),
    (v_cash, 'Наличные', 'cash', 5000, true, false),
    (v_savings, 'Копилка', 'savings', 0, false, false),
    (v_old, 'Старый счёт', 'card', 777, true, true);
  insert into public.accounts (id, name, currency) values (v_usd, 'Валютный', 'USD');

  insert into public.transactions (id, kind, amount, currency, account_id, category_id, occurred_on) values
    (v_tx, 'expense', 1500, 'RUB', v_card, v_food, date '2026-11-30'),
    (gen_random_uuid(), 'income', 50000, 'RUB', v_card, v_salary, date '2026-11-30'),
    (gen_random_uuid(), 'expense', 250, 'RUB', v_cash, null, date '2026-11-29');
  insert into public.transactions (kind, amount, currency, account_id, to_account_id, to_amount, occurred_on)
  values ('transfer', 10000, 'RUB', v_card, v_savings, 10000, date '2026-11-29');

  -- Resending the same row (same client id) creates no duplicate.
  insert into public.transactions (id, kind, amount, currency, account_id, category_id, occurred_on)
  values (v_tx, 'expense', 1500, 'RUB', v_card, v_food, date '2026-11-30')
  on conflict (id) do nothing;
  select count(*) into n from public.transactions;
  assert n = 4, 'expected 4 transactions after a resend, got ' || n;

  -- Balances: card 100000 - 1500 + 50000 - 10000, cash 5000 - 250, savings +10000, archived untouched.
  select balance into b from public.account_balances where account_id = v_card;
  assert b = 138500, 'card balance: expected 138500, got ' || b;
  select balance into b from public.account_balances where account_id = v_cash;
  assert b = 4750, 'cash balance: expected 4750, got ' || b;
  select balance into b from public.account_balances where account_id = v_savings;
  assert b = 10000, 'savings balance: expected 10000, got ' || b;
  select balance into b from public.account_balances where account_id = v_old;
  assert b = 777, 'archived balance: expected 777, got ' || b;

  -- Total: card + cash only (savings excluded, archived hidden). USD is a separate row.
  select total, accounts into b, n from public.balance_totals where currency = 'RUB';
  assert b = 143250 and n = 2, format('RUB total: expected 143250 over 2 accounts, got %s over %s', b, n);
  select total into b from public.balance_totals where currency = 'USD';
  assert b = 0, 'USD total: expected 0, got ' || b;

  -- Day totals: the transfer counts in neither expense nor income; the range is [from, to).
  select expense, income into e, i from public.finance_day_totals(date '2026-11-01', date '2026-12-01') where day = date '2026-11-30';
  assert e = 1500 and i = 50000, format('30 Nov: expected 1500 / 50000, got %s / %s', e, i);
  select expense, income into e, i from public.finance_day_totals(date '2026-11-01', date '2026-12-01') where day = date '2026-11-29';
  assert e = 250 and i = 0, format('29 Nov: expected 250 / 0, got %s / %s', e, i);
  select count(*) into n from public.finance_day_totals(date '2026-11-30', date '2026-11-30');
  assert n = 0, 'empty range must return no rows, got ' || n;

  -- The integrity trigger rejects rows that do not fit their account or category.
  begin
    insert into public.transactions (kind, amount, currency, account_id) values ('expense', 100, 'USD', v_card);
    raise exception 'accepted a currency that differs from the account';
  exception when check_violation then null;
  end;
  begin
    insert into public.transactions (kind, amount, currency, account_id, category_id) values ('income', 100, 'RUB', v_card, v_food);
    raise exception 'accepted an expense category on income';
  exception when check_violation then null;
  end;
  begin
    insert into public.transactions (kind, amount, currency, account_id, to_account_id, to_amount)
    values ('transfer', 100, 'RUB', v_card, v_cash, 90);
    raise exception 'accepted a transfer with to_amount <> amount';
  exception when check_violation then null;
  end;
  begin
    insert into public.transactions (kind, amount, currency, account_id, to_account_id, to_amount)
    values ('transfer', 100, 'RUB', v_card, v_usd, 100);
    raise exception 'accepted a transfer between currencies';
  exception when check_violation then null;
  end;
  begin
    update public.transactions set category_id = v_salary where id = v_tx;
    raise exception 'accepted an update to a category of the wrong kind';
  exception when check_violation then null;
  end;

  execute 'reset role';
  delete from public.transactions where user_id = u;
  delete from auth.users where id = u;
  raise notice 'Finance check passed';
end $$;

rollback;
