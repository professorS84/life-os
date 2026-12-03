import { supabase } from './client'
import type { Json } from './database.types'

/** The parts of `user_settings.habit_rules` the UI reads. Missing keys stay undefined. */
export interface HabitRules {
  productiveMinPercent: number
  /** Day rules shown above the tracker. */
  rulesText?: string[]
  /** Personal reminders shown next to the rules (not habits). */
  focusText?: string[]
}

const isObject = (value: Json | undefined): value is { [key: string]: Json | undefined } =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function stringList(value: Json | undefined): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const list = value.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
  return list.length > 0 ? list : undefined
}

export async function getHabitRules(): Promise<HabitRules> {
  const { data, error } = await supabase.from('user_settings').select('habit_rules').maybeSingle()
  if (error) throw new Error(error.message)
  const raw: Json | undefined = data?.habit_rules
  const rules = isObject(raw) ? raw : {}
  const min = Number(rules['productive_min_percent'])
  return {
    productiveMinPercent: Number.isFinite(min) ? min : 50,
    rulesText: stringList(rules['rules_text']),
    focusText: stringList(rules['focus_text']),
  }
}
