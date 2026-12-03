import { supabase, unwrap } from './client'
import type { Database } from './database.types'
import type { Row, UpdateRow } from './rows'

type Fn = Database['public']['Functions']

export type Habit = Row<'habits'>
export type HabitPatch = UpdateRow<'habits'>
export type HabitLog = Pick<Row<'habit_logs'>, 'habit_id' | 'log_date' | 'done'>
export type HabitDayStats = Fn['habit_month_days']['Returns'][number]
export type HabitMonthSummary = Fn['habit_month_summary']['Returns'][number]
export type HabitMonthTotal = Fn['habit_month_totals']['Returns'][number]

export interface HabitMonth {
  habits: Habit[]
  logs: HabitLog[]
  /** Per-day, per-habit and month statistics are computed in SQL (see the habits migrations), not on the client. */
  days: HabitDayStats[]
  totals: HabitMonthTotal[]
  summary: HabitMonthSummary | null
}

/** Everything the month grid needs. `month` is the first day of the month, `nextMonth` the first day after it. */
export async function getHabitMonth(month: string, nextMonth: string): Promise<HabitMonth> {
  const [habits, logs, days, totals, summary] = await Promise.all([
    supabase.from('habits').select('*').order('sort').order('created_at'),
    supabase
      .from('habit_logs')
      .select('habit_id, log_date, done')
      .gte('log_date', month)
      .lt('log_date', nextMonth),
    supabase.rpc('habit_month_days', { p_month: month }),
    supabase.rpc('habit_month_totals', { p_month: month }),
    supabase.rpc('habit_month_summary', { p_month: month }),
  ])
  return {
    habits: unwrap(habits),
    logs: unwrap(logs),
    days: unwrap(days),
    totals: unwrap(totals),
    summary: unwrap(summary)[0] ?? null,
  }
}

export async function setHabitLog(input: HabitLog): Promise<void> {
  unwrap(await supabase.from('habit_logs').upsert(input, { onConflict: 'habit_id,log_date' }))
}

export async function createHabit(input: {
  id: string
  name: string
  sort: number
  started_on: string
}): Promise<void> {
  unwrap(await supabase.from('habits').insert(input))
}

export async function updateHabit(input: { id: string; patch: HabitPatch }): Promise<void> {
  unwrap(await supabase.from('habits').update(input.patch).eq('id', input.id))
}

/** Deletes the habit with all its logs (cascade). Archiving (`archived_on`) keeps the history. */
export async function deleteHabit(id: string): Promise<void> {
  unwrap(await supabase.from('habits').delete().eq('id', id))
}
