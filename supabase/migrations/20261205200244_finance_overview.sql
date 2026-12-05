-- Finance «Обзор» (slice 2): totals and category shares of a period, all accounts or one.
-- The period is half-open [p_from, p_to); the client computes day / week (from Monday) / month / year /
-- custom ranges and the previous range for the comparison. Only 'expense' and 'income' count:
-- transfers never do, balance adjustments are reported apart («Не учтено (корректировки)»).

-- Expense, income and balance adjustments per currency (no conversion between currencies).
create function public.finance_period_summary(p_from date, p_to date, p_account_id uuid default null)
returns table (currency text, expense bigint, income bigint, adjustment_in bigint, adjustment_out bigint)
language sql stable security invoker set search_path = '' as $$
  select t.currency,
    coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0)::bigint,
    coalesce(sum(t.amount) filter (where t.kind = 'income'), 0)::bigint,
    coalesce(sum(t.amount) filter (where t.kind = 'adjustment' and t.amount > 0), 0)::bigint,
    coalesce(-sum(t.amount) filter (where t.kind = 'adjustment' and t.amount < 0), 0)::bigint
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.occurred_on >= p_from and t.occurred_on < p_to
    and t.kind in ('expense', 'income', 'adjustment')
    and (p_account_id is null or t.account_id = p_account_id)
  group by t.currency
  order by t.currency
$$;

-- Sum per category (null = «Без категории») with its whole-percent share inside the currency.
-- Shares use the largest remainder method, so the percents of one currency add up to exactly 100.
create function public.finance_period_categories(
  p_from date, p_to date, p_kind text, p_account_id uuid default null
)
returns table (currency text, category_id uuid, amount bigint, operations integer, percent integer)
language sql stable security invoker set search_path = '' as $$
  with sums as (
    select t.currency, t.category_id, sum(t.amount)::bigint as amount, count(*)::integer as operations
    from public.transactions t
    where t.user_id = (select auth.uid())
      and p_kind in ('expense', 'income')
      and t.kind = p_kind
      and t.occurred_on >= p_from and t.occurred_on < p_to
      and (p_account_id is null or t.account_id = p_account_id)
    group by t.currency, t.category_id
  ),
  floored as (
    select s.*,
      (s.amount * 100) / (sum(s.amount) over w)::bigint as base,
      (s.amount * 100) % (sum(s.amount) over w)::bigint as rest
    from sums s
    window w as (partition by s.currency)
  ),
  ranked as (
    select f.*,
      100 - sum(f.base) over (partition by f.currency) as missing,
      row_number() over (
        partition by f.currency order by f.rest desc, f.amount desc, f.category_id nulls last
      ) as place
    from floored f
  )
  select r.currency, r.category_id, r.amount, r.operations,
    (r.base + case when r.place <= r.missing then 1 else 0 end)::integer
  from ranked r
  order by r.currency, r.amount desc, r.category_id nulls last
$$;

revoke all on function public.finance_period_summary(date, date, uuid) from public, anon;
grant execute on function public.finance_period_summary(date, date, uuid) to authenticated;
revoke all on function public.finance_period_categories(date, date, text, uuid) from public, anon;
grant execute on function public.finance_period_categories(date, date, text, uuid) to authenticated;
