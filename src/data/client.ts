import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from './database.types'

// The only Supabase client. Import it only from files inside src/data (enforced by ESLint).
export const supabase = createClient<Database>(
  env?.supabaseUrl ?? 'http://localhost',
  env?.supabaseKey ?? 'missing',
)

/** Turns a Supabase `{ data, error }` result into a value or a thrown Error (what TanStack Query expects). */
export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}
