import { supabase, unwrap } from './client'
import type { Database } from './database.types'
import type { Row } from './rows'

type Fn = Database['public']['Functions']

export type Habit = Row<'habits'>
export type HabitLog = Pick<Row<'habit_logs'>, 'habit_id' | 'log_date' | 'done'>
export type HabitDayStats = Fn['habit_month_days']['Returns'][number]
export type HabitMonthSummary = Fn['habit_month_summary']['Returns'][number]

export interface HabitMonth {
  habits: Habit[]
  logs: HabitLog[]
  /** Per-day and month statistics are computed in SQL (see the habits migration), not on the client. */
  days: HabitDayStats[]
  summary: HabitMonthSummary | null
}

/** Everything the month grid needs. `month` is the first day of the month, `nextMonth` the first day after it. */
export async function getHabitMonth(month: string, nextMonth: string): Promise<HabitMonth> {
  const [habits, logs, days, summary] = await Promise.all([
    supabase.from('habits').select('*').order('sort').order('created_at'),
    supabase
      .from('habit_logs')
      .select('habit_id, log_date, done')
      .gte('log_date', month)
      .lt('log_date', nextMonth),
    supabase.rpc('habit_month_days', { p_month: month }),
    supabase.rpc('habit_month_summary', { p_month: month }),
  ])
  return {
    habits: unwrap(habits),
    logs: unwrap(logs),
    days: unwrap(days),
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
