-- Finance «Обзор» check on made-up data: period totals, category shares, week / year ranges, account
-- filter. Paste into the Supabase SQL editor (or MCP execute_sql). Runs inside BEGIN ... ROLLBACK and
-- deletes its throwaway user, so nothing stays. Success prints: "Overview check passed".
-- The ranges are the ones the app computes: a week starts on Monday, 30 Nov 2026 is a Monday.
begin;

do $$
declare
  u uuid := gen_random_uuid();
  v_card uuid := gen_random_uuid();
  v_cash uuid := gen_random_uuid();
  v_usd uuid := gen_random_uuid();
  v_food uuid;
  v_cafe uuid;
  v_home uuid;
  v_salary uuid;
  n integer;
  p integer;
  a bigint;
  e bigint;
  i bigint;
  ai bigint;
  ao bigint;
  week_from date := date '2026-11-30';
  week_to date := date '2026-12-07';
begin
  insert into auth.users (id, email) values (u, 'overview-check-' || u || '@test.invalid');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);

  select id into v_food from public.categories where kind = 'expense' and name = 'Продукты';
  select id into v_cafe from public.categories where kind = 'expense' and name = 'Кафе';
  select id into v_home from public.categories where kind = 'expense' and name = 'Дом';
  select id into v_salary from public.categories where kind = 'income' and name = 'Заработок';

  insert into public.accounts (id, name, type, initial_balance) values
    (v_card, 'Карта', 'card', 1000000),
    (v_cash, 'Наличные', 'cash', 0);
  insert into public.accounts (id, name, currency) values (v_usd, 'Валютный', 'USD');

  insert into public.transactions (kind, amount, currency, account_id, category_id, occurred_on) values
    ('expense', 100000, 'RUB', v_card, v_food, date '2025-12-31'),  -- previous year
    ('expense', 5000, 'RUB', v_card, v_food, date '2026-11-29'),    -- Sunday of the previous week
    ('expense', 1000, 'RUB', v_card, v_food, date '2026-11-30'),    -- Monday: first day of the week
    ('income', 300000, 'RUB', v_card, v_salary, date '2026-12-01'),
    ('expense', 1000, 'RUB', v_cash, v_cafe, date '2026-12-02'),
    ('expense', 500, 'USD', v_usd, v_food, date '2026-12-02'),
    ('expense', 1000, 'RUB', v_card, v_home, date '2026-12-06'),    -- Sunday: last day of the week
    ('expense', 9000, 'RUB', v_card, v_food, date '2026-12-07'),    -- Monday of the next week
    ('expense', 7, 'RUB', v_card, v_food, date '2027-01-01');       -- next year
  insert into public.transactions (kind, amount, currency, account_id, to_account_id, to_amount, occurred_on)
  values ('transfer', 50000, 'RUB', v_card, v_cash, 50000, date '2026-12-03');
  insert into public.transactions (kind, amount, currency, account_id, occurred_on) values
    ('adjustment', 700, 'RUB', v_card, date '2026-12-04'),
    ('adjustment', -300, 'RUB', v_cash, date '2026-12-04');

  -- Week, all accounts: the transfer counts nowhere, adjustments apart, USD on its own row.
  select expense, income, adjustment_in, adjustment_out into e, i, ai, ao
  from public.finance_period_summary(week_from, week_to) where currency = 'RUB';
  assert e = 3000 and i = 300000 and ai = 700 and ao = 300,
    format('week RUB: expected 3000 / 300000 / +700 / -300, got %s / %s / +%s / -%s', e, i, ai, ao);
  select expense into e from public.finance_period_summary(week_from, week_to) where currency = 'USD';
  assert e = 500, 'week USD expense: expected 500, got ' || e;

  -- Week categories: three equal shares are 34 + 33 + 33, never 99.
  select count(*), sum(amount), sum(percent), max(percent) into n, a, p, ai
  from public.finance_period_categories(week_from, week_to, 'expense') where currency = 'RUB';
  assert n = 3 and a = 3000 and p = 100 and ai = 34,
    format('week RUB categories: expected 3 rows, 3000, 100%%, max 34, got %s, %s, %s%%, %s', n, a, p, ai);
  select sum(percent) into p from public.finance_period_categories(week_from, week_to, 'expense') where currency = 'USD';
  assert p = 100, 'week USD shares must add up to 100, got ' || p;
  select percent into p from public.finance_period_categories(week_from, week_to, 'income') where category_id = v_salary;
  assert p = 100, 'week income: salary must be 100%, got ' || p;
  select count(*) into n from public.finance_period_categories(week_from, week_to, 'transfer');
  assert n = 0, 'kind transfer must return no rows, got ' || n;

  -- Previous week [23 Nov, 30 Nov) for the comparison: only the Sunday expense.
  select expense into e from public.finance_period_summary(date '2026-11-23', week_from) where currency = 'RUB';
  assert e = 5000, 'previous week: expected 5000, got ' || e;

  -- One day.
  select expense into e from public.finance_period_summary(date '2026-12-06', date '2026-12-07') where currency = 'RUB';
  assert e = 1000, 'day 6 Dec: expected 1000, got ' || e;

  -- Year 2026: 31 Dec 2025 and 1 Jan 2027 are outside. Food 15000, cafe 1000, home 1000 -> 88 + 6 + 6.
  select expense into e from public.finance_period_summary(date '2026-01-01', date '2027-01-01') where currency = 'RUB';
  assert e = 17000, 'year 2026: expected 17000, got ' || e;
  select sum(percent) into p from public.finance_period_categories(date '2026-01-01', date '2027-01-01', 'expense') where currency = 'RUB';
  assert p = 100, 'year shares must add up to 100, got ' || p;
  select percent into p from public.finance_period_categories(date '2026-01-01', date '2027-01-01', 'expense') where category_id = v_food and currency = 'RUB';
  assert p = 88, 'year food share: expected 88, got ' || p;
  select percent into p from public.finance_period_categories(date '2026-01-01', date '2027-01-01', 'expense') where category_id = v_cafe;
  assert p = 6, 'year cafe share: expected 6, got ' || p;

  -- One account: cash has the cafe expense and its own adjustment; the incoming transfer is not income.
  select expense, income, adjustment_in, adjustment_out into e, i, ai, ao
  from public.finance_period_summary(week_from, week_to, v_cash);
  assert e = 1000 and i = 0 and ai = 0 and ao = 300,
    format('week cash: expected 1000 / 0 / +0 / -300, got %s / %s / +%s / -%s', e, i, ai, ao);
  select count(*) into n from public.finance_period_categories(week_from, week_to, 'expense', v_cash);
  assert n = 1, 'week cash categories: expected one row, got ' || n;
  select count(*) into n from public.finance_period_categories(week_from, week_to, 'expense', v_cash) where category_id = v_cafe and percent = 100;
  assert n = 1, 'week cash categories: expected only cafe at 100%';
  select expense, income, adjustment_in into e, i, ai from public.finance_period_summary(week_from, week_to, v_card);
  assert e = 2000 and i = 300000 and ai = 700, format('week card: expected 2000 / 300000 / +700, got %s / %s / +%s', e, i, ai);
  select count(*) into n from public.finance_period_summary(week_from, week_to, v_usd) where currency = 'RUB';
  assert n = 0, 'USD account must have no RUB rows, got ' || n;

  execute 'reset role';
  delete from public.transactions where user_id = u;
  delete from auth.users where id = u;
  raise notice 'Overview check passed';
end $$;

rollback;
