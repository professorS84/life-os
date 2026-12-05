import { supabase } from './client'
import type { Database } from './database.types'

type TableName = keyof Database['public']['Tables']

/**
 * Everything the user owns, table by table. `push_subscriptions` is deliberately absent: it holds
 * device endpoints and push keys, which are secrets and useless outside this device. `push_deliveries`
 * is absent too: it is a short-lived send log (60 days), rebuilt by the server.
 * Ordering is by a stable key so paging below never skips or repeats a row.
 */
const EXPORT_TABLES: ReadonlyArray<{ table: TableName; order: string[] }> = [
  { table: 'user_settings', order: ['created_at'] },
  { table: 'projects', order: ['id'] },
  { table: 'sections', order: ['id'] },
  { table: 'labels', order: ['id'] },
  { table: 'saved_filters', order: ['id'] },
  { table: 'tasks', order: ['id'] },
  { table: 'task_labels', order: ['task_id', 'label_id'] },
  { table: 'task_completions', order: ['id'] },
  { table: 'reminders', order: ['id'] },
  { table: 'habits', order: ['id'] },
  { table: 'habit_logs', order: ['id'] },
  { table: 'monthly_goals', order: ['id'] },
  { table: 'goal_criteria', order: ['id'] },
  { table: 'annual_goals', order: ['id'] },
  { table: 'month_plans', order: ['id'] },
  { table: 'accounts', order: ['id'] },
  { table: 'categories', order: ['id'] },
  { table: 'tags', order: ['id'] },
  { table: 'transactions', order: ['id'] },
  { table: 'transaction_tags', order: ['transaction_id', 'tag_id'] },
  { table: 'recurring_payments', order: ['id'] },
  { table: 'events', order: ['id'] },
]

/** Columns dropped from every table: the owner id is implied, the chat id is a personal identifier. */
const OMIT_COLUMNS = ['user_id', 'telegram_chat_id']

const PAGE = 1000

export interface DataExport {
  app: 'life-os'
  format: 1
  exported_at: string
  counts: Record<string, number>
  tables: Record<string, Array<Record<string, unknown>>>
}

type Rows = Array<Record<string, unknown>>

async function fetchAll(table: TableName, order: string[]): Promise<Rows> {
  const rows: Rows = []
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select('*')
    for (const column of order) query = query.order(column)
    const { data, error } = await query.range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    const page = data as unknown as Rows
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

function stripColumns(rows: Rows): Rows {
  return rows.map((row) => {
    const copy = { ...row }
    for (const column of OMIT_COLUMNS) delete copy[column]
    return copy
  })
}

/** Reads every exportable table through the owner's own session (RLS limits it to his rows). */
export async function exportAllData(): Promise<DataExport> {
  const tables: DataExport['tables'] = {}
  const counts: DataExport['counts'] = {}
  for (const { table, order } of EXPORT_TABLES) {
    const rows = stripColumns(await fetchAll(table, order))
    tables[table] = rows
    counts[table] = rows.length
  }
  return { app: 'life-os', format: 1, exported_at: new Date().toISOString(), counts, tables }
}
