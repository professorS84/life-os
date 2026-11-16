import { useQuery } from '@tanstack/react-query'
import {
  createHabit,
  getHabitMonth,
  setHabitLog,
  type HabitLog,
  type HabitMonth,
} from '@/data/habits'
import { addMonths } from '@/lib/dates'
import { useOptimisticMutation } from '@/lib/optimistic'

export const habitKeys = {
  month: (month: string) => ['habits', 'month', month] as const,
}

export const useHabitMonth = (month: string) =>
  useQuery({
    queryKey: habitKeys.month(month),
    queryFn: () => getHabitMonth(month, addMonths(month, 1)),
  })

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
