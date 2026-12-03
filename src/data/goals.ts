import { supabase, unwrap } from './client'
import type { Row, UpdateRow } from './rows'

export type Criterion = Row<'goal_criteria'>
export type CriterionPatch = UpdateRow<'goal_criteria'>
export type GoalPatch = UpdateRow<'monthly_goals'>
export type Goal = Row<'monthly_goals'> & { goal_criteria: Criterion[] }

/** Goals of one month (first day of the month) with their criteria, both in `sort` order. */
export async function listMonthGoals(month: string): Promise<Goal[]> {
  return unwrap(
    await supabase
      .from('monthly_goals')
      .select('*, goal_criteria(*)')
      .eq('month', month)
      .order('sort')
      .order('created_at')
      .order('sort', { referencedTable: 'goal_criteria' })
      .order('created_at', { referencedTable: 'goal_criteria' }),
  )
}

export interface NewGoal {
  id: string
  month: string
  title: string
  sort: number
}

export async function createGoal(input: NewGoal): Promise<void> {
  unwrap(await supabase.from('monthly_goals').insert(input))
}

export async function updateGoal(input: { id: string; patch: GoalPatch }): Promise<void> {
  unwrap(await supabase.from('monthly_goals').update(input.patch).eq('id', input.id))
}

export async function deleteGoal(id: string): Promise<void> {
  unwrap(await supabase.from('monthly_goals').delete().eq('id', id))
}

export interface NewCriterion {
  id: string
  monthly_goal_id: string
  text: string
  sort: number
}

export async function createCriterion(input: NewCriterion): Promise<void> {
  unwrap(await supabase.from('goal_criteria').insert(input))
}

export async function updateCriterion(input: { id: string; patch: CriterionPatch }): Promise<void> {
  unwrap(await supabase.from('goal_criteria').update(input.patch).eq('id', input.id))
}

export async function deleteCriterion(id: string): Promise<void> {
  unwrap(await supabase.from('goal_criteria').delete().eq('id', id))
}

/** Copies all goals with their criteria (progress reset) from one month to another. Returns the count. */
export async function copyMonthGoals(input: { from: string; to: string }): Promise<number> {
  return unwrap(await supabase.rpc('copy_monthly_goals', { p_from: input.from, p_to: input.to }))
}
