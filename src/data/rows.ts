import type { Database } from './database.types'

// Shorthands over the generated types. Kept apart so `npm run db:types` can overwrite database.types.ts.
type Tables = Database['public']['Tables']

export type Row<T extends keyof Tables> = Tables[T]['Row']
export type InsertRow<T extends keyof Tables> = Tables[T]['Insert']
export type UpdateRow<T extends keyof Tables> = Tables[T]['Update']
