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
  v_adj uuid := gen_random_uuid();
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
  -- One account: only its own expense and income; days with only transfers give no row.
  select count(*), sum(expense), sum(income) into n, e, i from public.finance_day_totals(date '2026-11-01', date '2026-12-01', v_card);
  assert n = 1 and e = 1500 and i = 50000, format('card days: expected 1 day 1500 / 50000, got %s days %s / %s', n, e, i);
  select count(*), sum(expense) into n, e from public.finance_day_totals(date '2026-11-01', date '2026-12-01', v_cash);
  assert n = 1 and e = 250, format('cash days: expected 1 day 250, got %s days %s', n, e);
  select count(*) into n from public.finance_day_totals(date '2026-11-01', date '2026-12-01', v_savings);
  assert n = 0, 'savings has only an incoming transfer, expected no rows, got ' || n;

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
    update public.transactions set category_id = v_salary where id = v_tx;
    raise exception 'accepted an update to a category of the wrong kind';
  exception when check_violation then null;
  end;
  begin
    insert into public.transactions (kind, amount, currency, account_id) values ('expense', -100, 'RUB', v_card);
    raise exception 'accepted a negative expense';
  exception when check_violation then null;
  end;

  -- Transfer between currencies: 10000 kopecks leave the card, 110 cents arrive on the USD account.
  insert into public.transactions (kind, amount, currency, account_id, to_account_id, to_amount, occurred_on)
  values ('transfer', 10000, 'RUB', v_card, v_usd, 110, date '2026-11-28');
  select balance into b from public.account_balances where account_id = v_card;
  assert b = 128500, 'card after RUB->USD transfer: expected 128500, got ' || b;
  select balance into b from public.account_balances where account_id = v_usd;
  assert b = 110, 'USD account after transfer: expected 110, got ' || b;
  select total into b from public.balance_totals where currency = 'USD';
  assert b = 110, 'USD total: expected 110, got ' || b;

  -- The currency of an account with transactions is fixed; an unused account may change it.
  begin
    update public.accounts set currency = 'EUR' where id = v_usd;
    raise exception 'changed the currency of an account with transactions';
  exception when check_violation then null;
  end;
  update public.accounts set currency = 'EUR' where id = v_old;
  update public.accounts set currency = 'RUB' where id = v_old;

  -- Balance adjustment: the real card balance is 100000, the computed one 128500 -> one row of -28500.
  select public.set_account_balance(v_card, 100000, v_adj, date '2026-11-30') into b;
  assert b = -28500, 'adjustment amount: expected -28500, got ' || b;
  select balance into b from public.account_balances where account_id = v_card;
  assert b = 100000, 'card after adjustment: expected 100000, got ' || b;
  -- Resending the same call writes nothing and returns the stored amount.
  select public.set_account_balance(v_card, 100000, v_adj, date '2026-11-30') into b;
  assert b = -28500, 'resent adjustment: expected -28500, got ' || b;
  select count(*) into n from public.transactions where kind = 'adjustment';
  assert n = 1, 'expected one adjustment row, got ' || n;
  -- Already at the target: nothing is written.
  select public.set_account_balance(v_card, 100000, gen_random_uuid(), date '2026-11-30') into b;
  assert b = 0, 'no-op adjustment: expected 0, got ' || b;
  -- Adjustments are neither expense nor income: 30 Nov day totals are unchanged.
  select expense, income into e, i from public.finance_day_totals(date '2026-11-01', date '2026-12-01') where day = date '2026-11-30';
  assert e = 1500 and i = 50000, format('30 Nov after adjustment: expected 1500 / 50000, got %s / %s', e, i);
  select total into b from public.balance_totals where currency = 'RUB';
  assert b = 104750, 'RUB total after adjustment: expected 104750, got ' || b;
  begin
    insert into public.transactions (kind, amount, currency, account_id, category_id) values ('adjustment', 100, 'RUB', v_card, v_food);
    raise exception 'accepted an adjustment with a category';
  exception when check_violation then null;
  end;

  execute 'reset role';
  delete from public.transactions where user_id = u;
  delete from auth.users where id = u;
  raise notice 'Finance check passed';
end $$;

rollback;
