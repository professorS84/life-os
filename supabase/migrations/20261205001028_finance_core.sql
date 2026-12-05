-- Finance slice 1: transaction integrity check, total balance per currency, day totals for the list.

-- Rejects a transaction that does not fit its accounts or category:
--   currency must equal the currency of account_id;
--   a transfer stays in one currency for now (to_account in the same currency, to_amount = amount);
--   a category must have the same kind as the transaction.
-- Runs as the caller, so RLS applies: another user's account or category reads as "not found".
-- errcode check_violation makes PostgREST answer 400 (client error), so the client never retries it.
create function private.check_transaction() returns trigger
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
    if v_to_currency <> v_currency then
      raise exception 'transfers between currencies are not supported' using errcode = 'check_violation';
    end if;
    if new.to_amount <> new.amount then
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
revoke all on function private.check_transaction() from public, anon, authenticated;

create trigger check_transaction
before insert or update of kind, amount, currency, account_id, to_account_id, to_amount, category_id
on public.transactions
for each row execute function private.check_transaction();

-- Total balance per currency over accounts that are active (not archived = not hidden) and counted in the total.
create view public.balance_totals with (security_invoker = true) as
select b.currency, sum(b.balance)::bigint as total, count(*)::integer as accounts
from public.account_balances b
join public.accounts a on a.id = b.account_id
where a.include_in_total and not a.hidden
group by b.currency;

revoke all on public.balance_totals from public, anon, authenticated;
grant select on public.balance_totals to authenticated;

-- Expense and income per day and currency in [p_from, p_to). Transfers count in neither.
create function public.finance_day_totals(p_from date, p_to date)
returns table (day date, currency text, expense bigint, income bigint)
language sql stable security invoker set search_path = '' as $$
  select t.occurred_on, t.currency,
    coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0)::bigint,
    coalesce(sum(t.amount) filter (where t.kind = 'income'), 0)::bigint
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.occurred_on >= p_from and t.occurred_on < p_to
  group by t.occurred_on, t.currency
  order by t.occurred_on desc, t.currency
$$;

revoke all on function public.finance_day_totals(date, date) from public, anon;
grant execute on function public.finance_day_totals(date, date) to authenticated;
