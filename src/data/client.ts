import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from './database.types'

const REQUEST_TIMEOUT_MS = 15_000

/** fetch with a deadline: a stalled mobile connection becomes an error instead of an endless spinner. */
function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const outer = init?.signal
  if (outer) {
    if (outer.aborted) controller.abort()
    else outer.addEventListener('abort', () => controller.abort(), { once: true })
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer))
}

// The only Supabase client. Import it only from files inside src/data (enforced by ESLint).
export const supabase = createClient<Database>(
  env?.supabaseUrl ?? 'http://localhost',
  env?.supabaseKey ?? 'missing',
  { global: { fetch: fetchWithTimeout } },
)

/** Turns a Supabase `{ data, error }` result into a value or a thrown Error (what TanStack Query expects). */
export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}
