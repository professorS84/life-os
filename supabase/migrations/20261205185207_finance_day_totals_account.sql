-- Day totals for one account (the account picker on the Operations screen).
-- p_account_id null = all accounts, as before. Transfers and balance adjustments still count in neither.
drop function public.finance_day_totals(date, date);

create function public.finance_day_totals(p_from date, p_to date, p_account_id uuid default null)
returns table (day date, currency text, expense bigint, income bigint)
language sql stable security invoker set search_path = '' as $$
  select t.occurred_on, t.currency,
    coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0)::bigint,
    coalesce(sum(t.amount) filter (where t.kind = 'income'), 0)::bigint
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.occurred_on >= p_from and t.occurred_on < p_to
    and t.kind in ('expense', 'income')
    and (p_account_id is null or t.account_id = p_account_id)
  group by t.occurred_on, t.currency
  order by t.occurred_on desc, t.currency
$$;

revoke all on function public.finance_day_totals(date, date, uuid) from public, anon;
grant execute on function public.finance_day_totals(date, date, uuid) to authenticated;
