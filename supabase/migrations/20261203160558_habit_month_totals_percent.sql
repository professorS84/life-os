-- Per-habit month totals gain the number of days the habit is active in the month and the completion percent.
-- Only logs on active days count, so the percent never exceeds 100.
drop function public.habit_month_totals(date);

create function public.habit_month_totals(p_month date)
returns table (habit_id uuid, done_count integer, minutes_total integer, active_days integer, percent numeric)
language sql stable security invoker set search_path = '' as $$
  with bounds as (
    select date_trunc('month', p_month::timestamp)::date as m_start,
      (date_trunc('month', p_month::timestamp) + interval '1 month')::date as m_end
  ), active as (
    select h.id,
      greatest(b.m_start, h.started_on) as a_start,
      least(b.m_end, coalesce(h.archived_on, b.m_end)) as a_end
    from public.habits h, bounds b
    where h.user_id = (select auth.uid())
  ), agg as (
    select a.id,
      greatest(a.a_end - a.a_start, 0) as active_days,
      (count(l.id) filter (where l.done))::integer as done_count,
      coalesce(sum(l.minutes) filter (where l.done), 0)::integer as minutes_total
    from active a
    left join public.habit_logs l
      on l.habit_id = a.id and l.log_date >= a.a_start and l.log_date < a.a_end
    group by a.id, a.a_start, a.a_end
  )
  select agg.id, agg.done_count, agg.minutes_total, agg.active_days::integer,
    case when agg.active_days = 0 then 0 else round(100.0 * agg.done_count / agg.active_days, 2) end
  from agg
$$;

revoke all on function public.habit_month_totals(date) from public, anon;
grant execute on function public.habit_month_totals(date) to authenticated;
