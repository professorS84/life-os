import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  copyMonthGoals,
  createCriterion,
  createGoal,
  deleteCriterion,
  deleteGoal,
  listMonthGoals,
  updateCriterion,
  updateGoal,
  type Criterion,
  type CriterionPatch,
  type Goal,
  type GoalPatch,
  type NewCriterion,
  type NewGoal,
} from '@/data/goals'
import {
  createHabit,
  deleteHabit,
  getHabitMonth,
  setHabitLog,
  updateHabit,
  type HabitLog,
  type HabitMonth,
  type HabitPatch,
} from '@/data/habits'
import { getHabitRules } from '@/data/settings'
import { addMonths } from '@/lib/dates'
import { useOptimisticMutation } from '@/lib/optimistic'
import { toast } from '@/lib/toast'

export const habitKeys = {
  all: ['habits'] as const,
  month: (month: string) => ['habits', 'month', month] as const,
  rules: ['habit-rules'] as const,
  goals: (month: string) => ['goals', month] as const,
}

export const useHabitMonth = (month: string) =>
  useQuery({
    queryKey: habitKeys.month(month),
    queryFn: () => getHabitMonth(month, addMonths(month, 1)),
  })

export const useHabitRules = () =>
  useQuery({ queryKey: habitKeys.rules, queryFn: getHabitRules, staleTime: 5 * 60_000 })

/** The checkbox flips at once; the SQL statistics follow with the refetch after the write. */
export function useSetHabitLog(month: string) {
  return useOptimisticMutation<HabitLog, HabitMonth>({
    queryKey: habitKeys.month(month),
    mutationFn: setHabitLog,
    update: (data, log) => ({
      ...data,
      logs: [
        ...data.logs.filter((l) => l.habit_id !== log.habit_id || l.log_date !== log.log_date),
        log,
      ],
    }),
    errorMessage: 'Не удалось сохранить отметку',
  })
}

export function useCreateHabit(month: string) {
  return useOptimisticMutation<
    { id: string; name: string; sort: number; started_on: string },
    HabitMonth
  >({
    queryKey: habitKeys.month(month),
    mutationFn: createHabit,
    update: (data) => data, // nothing to patch: the new row arrives with the refetch
    errorMessage: 'Не удалось добавить привычку',
  })
}

/** Habit rows appear in every month's cache; the open month is patched, the others refetch. */
function useInvalidateHabits() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: habitKeys.all })
}

export function useUpdateHabit(month: string) {
  const invalidate = useInvalidateHabits()
  return useOptimisticMutation<{ id: string; patch: HabitPatch }, HabitMonth>({
    queryKey: habitKeys.month(month),
    mutationFn: updateHabit,
    update: (data, { id, patch }) => ({
      ...data,
      habits: data.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }),
    errorMessage: 'Не удалось сохранить привычку',
    onSuccess: invalidate,
  })
}

export function useDeleteHabit(month: string) {
  const invalidate = useInvalidateHabits()
  return useOptimisticMutation<string, HabitMonth>({
    queryKey: habitKeys.month(month),
    mutationFn: deleteHabit,
    update: (data, id) => ({
      ...data,
      habits: data.habits.filter((h) => h.id !== id),
      logs: data.logs.filter((l) => l.habit_id !== id),
    }),
    errorMessage: 'Не удалось удалить привычку',
    onSuccess: invalidate,
  })
}

// Monthly goals. One cache entry per month: goals with their criteria nested.

export const useMonthGoals = (month: string) =>
  useQuery({ queryKey: habitKeys.goals(month), queryFn: () => listMonthGoals(month) })

const now = () => new Date().toISOString()

function draftGoal(input: NewGoal): Goal {
  return {
    user_id: '',
    emoji: null,
    description: null,
    focus: null,
    done_rule: null,
    done: false,
    created_at: now(),
    updated_at: now(),
    goal_criteria: [],
    ...input,
  }
}

function draftCriterion(input: NewCriterion): Criterion {
  return {
    user_id: '',
    target_count: null,
    unit: null,
    habit_id: null,
    manual_count: 0,
    created_at: now(),
    updated_at: now(),
    ...input,
  }
}

const mapCriteria = (goals: Goal[], fn: (c: Criterion[]) => Criterion[]) =>
  goals.map((g) => ({ ...g, goal_criteria: fn(g.goal_criteria) }))

export function useCreateGoal(month: string) {
  return useOptimisticMutation<NewGoal, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: createGoal,
    update: (goals, input) => [...goals, draftGoal(input)],
    errorMessage: 'Не удалось добавить цель',
  })
}

export function useUpdateGoal(month: string) {
  return useOptimisticMutation<{ id: string; patch: GoalPatch }, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: updateGoal,
    update: (goals, { id, patch }) => goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    errorMessage: 'Не удалось сохранить цель',
  })
}

export function useDeleteGoal(month: string) {
  return useOptimisticMutation<string, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: deleteGoal,
    update: (goals, id) => goals.filter((g) => g.id !== id),
    errorMessage: 'Не удалось удалить цель',
  })
}

export function useCreateCriterion(month: string) {
  return useOptimisticMutation<NewCriterion, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: createCriterion,
    update: (goals, input) =>
      goals.map((g) =>
        g.id === input.monthly_goal_id
          ? { ...g, goal_criteria: [...g.goal_criteria, draftCriterion(input)] }
          : g,
      ),
    errorMessage: 'Не удалось добавить критерий',
  })
}

export function useUpdateCriterion(month: string) {
  return useOptimisticMutation<{ id: string; patch: CriterionPatch }, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: updateCriterion,
    update: (goals, { id, patch }) =>
      mapCriteria(goals, (list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c))),
    errorMessage: 'Не удалось сохранить критерий',
  })
}

export function useDeleteCriterion(month: string) {
  return useOptimisticMutation<string, Goal[]>({
    queryKey: habitKeys.goals(month),
    mutationFn: deleteCriterion,
    update: (goals, id) => mapCriteria(goals, (list) => list.filter((c) => c.id !== id)),
    errorMessage: 'Не удалось удалить критерий',
  })
}

export function useCopyGoals(month: string) {
  return useOptimisticMutation<{ from: string; to: string }, Goal[], number>({
    queryKey: habitKeys.goals(month),
    mutationFn: copyMonthGoals,
    update: (goals) => goals, // copies arrive with the refetch
    errorMessage: 'Не удалось скопировать цели',
    onSuccess: (count) =>
      toast(count === 0 ? 'В прошлом месяце целей нет' : `Скопировано целей: ${count}`),
  })
}
