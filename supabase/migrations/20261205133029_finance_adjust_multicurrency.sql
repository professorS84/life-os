-- Finance slice 1.1a: balance adjustments and transfers between currencies.

-- 1. A balance adjustment is a transaction of kind 'adjustment' with a signed amount (the difference
--    between the real and the computed balance). It changes the balance only: day / period totals
--    count expense and income alone, so adjustments never show up as spending or earning.
alter table public.transactions drop constraint transactions_kind_check;
alter table public.transactions add constraint transactions_kind_check
  check (kind in ('expense', 'income', 'transfer', 'adjustment'));
alter table public.transactions drop constraint transactions_amount_check;
alter table public.transactions add constraint transactions_amount_check
  check (amount > 0 or (kind = 'adjustment' and amount <> 0));

-- Same columns as before, so balance_totals (which reads this view) stays valid; grants are kept.
create or replace view public.account_balances with (security_invoker = true) as
select a.id as account_id, a.user_id, a.currency,
  (a.initial_balance
    + coalesce((select sum(case t.kind when 'expense' then -t.amount when 'transfer' then -t.amount else t.amount end)
                from public.transactions t where t.account_id = a.id), 0)
    + coalesce((select sum(t.to_amount) from public.transactions t where t.to_account_id = a.id), 0)
  )::bigint as balance
from public.accounts a;

-- 2. Integrity check, now with transfers between currencies: same currency = one amount
--    (to_amount = amount), different currencies = the received amount is entered separately.
--    An adjustment can have no category: no category has kind 'adjustment'.
create or replace function private.check_transaction() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_currency text;
  v_to_currency text;
  v_category_kind text;
begin
  select a.currency into v_currency from public.accounts a where a.id = new.account_id;
  if not found then
    raise exception 'account % not found', new.account_id using errcode = 'check_violation';
  end if;
  if new.currency <> v_currency then
    raise exception 'transaction currency % differs from account currency %', new.currency, v_currency
      using errcode = 'check_violation';
  end if;

  if new.kind = 'transfer' then
    select a.currency into v_to_currency from public.accounts a where a.id = new.to_account_id;
    if not found then
      raise exception 'account % not found', new.to_account_id using errcode = 'check_violation';
    end if;
    if v_to_currency = v_currency and new.to_amount <> new.amount then
      raise exception 'to_amount must equal amount for a same-currency transfer'
        using errcode = 'check_violation';
    end if;
  end if;

  if new.category_id is not null then
    select c.kind into v_category_kind from public.categories c where c.id = new.category_id;
    if not found then
      raise exception 'category % not found', new.category_id using errcode = 'check_violation';
    end if;
    if v_category_kind <> new.kind then
      raise exception 'category kind % does not match transaction kind %', v_category_kind, new.kind
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end $$;

-- 3. The currency of an account that already has transactions or recurring payments cannot change:
--    every stored amount is in that currency.
create function private.check_account_currency() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.currency <> old.currency and (
    exists (select 1 from public.transactions t where t.account_id = old.id or t.to_account_id = old.id)
    or exists (select 1 from public.recurring_payments r where r.account_id = old.id or r.to_account_id = old.id)
  ) then
    raise exception 'account % has transactions, its currency cannot change', old.id
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function private.check_account_currency() from public, anon, authenticated;

create trigger check_account_currency
before update of currency on public.accounts
for each row execute function private.check_account_currency();

-- 4. Sets the real balance of an account: writes one adjustment for the difference, computed here so a
--    stale balance on the phone cannot produce a wrong correction. p_transaction_id is generated on the
--    client; a resent call finds that row and writes nothing. Returns the adjustment amount (0 = none).
create function public.set_account_balance(
  p_account_id uuid, p_target bigint, p_transaction_id uuid, p_on date
) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_existing bigint;
  v_balance bigint;
  v_currency text;
  v_diff bigint;
begin
  select t.amount into v_existing from public.transactions t where t.id = p_transaction_id;
  if found then
    return v_existing;
  end if;

  -- Serializes concurrent corrections of one account.
  perform 1 from public.accounts a where a.id = p_account_id for update;
  if not found then
    raise exception 'account % not found', p_account_id using errcode = 'check_violation';
  end if;

  select b.balance, b.currency into v_balance, v_currency
  from public.account_balances b where b.account_id = p_account_id;
  v_diff := p_target - v_balance;
  if v_diff = 0 then
    return 0;
  end if;

  insert into public.transactions (id, kind, amount, currency, account_id, occurred_on)
  values (p_transaction_id, 'adjustment', v_diff, v_currency, p_account_id, p_on);
  return v_diff;
end $$;

revoke all on function public.set_account_balance(uuid, bigint, uuid, date) from public, anon;
grant execute on function public.set_account_balance(uuid, bigint, uuid, date) to authenticated;
