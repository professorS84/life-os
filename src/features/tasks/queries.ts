import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  completeTask,
  createProject,
  createSection,
  createTask,
  deleteTask,
  listLabels,
  listOpenTasks,
  listProjects,
  listSections,
  rescheduleOverdue,
  setTaskLabels,
  undoTaskCompletion,
  updateTask,
  type NewTask,
  type Project,
  type Section,
  type Task,
  type TaskPatch,
} from '@/data/tasks'
import { todayISO } from '@/lib/dates'
import { useOptimisticMutation } from '@/lib/optimistic'
import { nextOccurrence } from '@/lib/recurrence'
import { toast } from '@/lib/toast'

/** Query keys of the module. One key per cached list; mutations patch these lists optimistically. */
export const taskKeys = {
  open: ['tasks', 'open'] as const,
  projects: ['projects'] as const,
  sections: ['sections'] as const,
  labels: ['labels'] as const,
}

export const useOpenTasks = () => useQuery({ queryKey: taskKeys.open, queryFn: listOpenTasks })
export const useProjects = () => useQuery({ queryKey: taskKeys.projects, queryFn: listProjects })
export const useSections = () => useQuery({ queryKey: taskKeys.sections, queryFn: listSections })
export const useLabels = () =>
  useQuery({ queryKey: taskKeys.labels, queryFn: listLabels, staleTime: 5 * 60_000 })

const now = () => new Date().toISOString()

/** Full row for the cache from the few fields the user typed. Mirrors the database defaults. */
function draftTask(input: NewTask): Task {
  return {
    user_id: '',
    section_id: null,
    parent_task_id: null,
    description: '',
    priority: 4,
    due_date: null,
    due_time: null,
    duration_min: null,
    recurrence: null,
    completed_at: null,
    sort: 0,
    created_at: now(),
    updated_at: now(),
    label_ids: [],
    ...input,
  }
}

export function useCreateTask() {
  return useOptimisticMutation<NewTask, Task[]>({
    queryKey: taskKeys.open,
    mutationFn: createTask,
    update: (tasks, input) => [...tasks, draftTask(input)],
    errorMessage: 'Не удалось добавить задачу',
  })
}

export function useUpdateTask() {
  return useOptimisticMutation<{ id: string; patch: TaskPatch }, Task[]>({
    queryKey: taskKeys.open,
    mutationFn: updateTask,
    update: (tasks, { id, patch }) => tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    errorMessage: 'Не удалось сохранить задачу',
  })
}

export function useSetTaskLabels() {
  return useOptimisticMutation<{ id: string; labelIds: string[] }, Task[]>({
    queryKey: taskKeys.open,
    mutationFn: setTaskLabels,
    update: (tasks, { id, labelIds }) =>
      tasks.map((t) => (t.id === id ? { ...t, label_ids: labelIds } : t)),
    errorMessage: 'Не удалось сохранить метки',
  })
}

export function useDeleteTask() {
  return useOptimisticMutation<string, Task[]>({
    queryKey: taskKeys.open,
    mutationFn: deleteTask,
    update: (tasks, id) => tasks.filter((t) => t.id !== id),
    errorMessage: 'Не удалось удалить задачу',
  })
}

/** Complete with undo. A recurring task moves to its next date instead of disappearing. */
export function useCompleteTask() {
  const queryClient = useQueryClient()
  const undo = useMutation({
    mutationFn: undoTaskCompletion,
    onError: () => toast('Не удалось отменить', { tone: 'error' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskKeys.open }),
  })
  const complete = useOptimisticMutation<{ id: string; nextDue: string | null }, Task[], string>({
    queryKey: taskKeys.open,
    mutationFn: completeTask,
    update: (tasks, { id, nextDue }) =>
      nextDue
        ? tasks.map((t) => (t.id === id ? { ...t, due_date: nextDue } : t))
        : tasks.filter((t) => t.id !== id),
    errorMessage: 'Не удалось выполнить задачу',
    onSuccess: (completionId, { nextDue }) =>
      toast(nextDue ? 'Выполнено, перенесено на следующий раз' : 'Задача выполнена', {
        action: { label: 'Отменить', run: () => undo.mutate(completionId) },
      }),
  })
  return (task: Task) =>
    complete.mutate({
      id: task.id,
      nextDue:
        task.recurrence && task.due_date
          ? nextOccurrence(task.recurrence, task.due_date, todayISO())
          : null,
    })
}

export function useRescheduleOverdue() {
  return useOptimisticMutation<string, Task[]>({
    queryKey: taskKeys.open,
    mutationFn: rescheduleOverdue,
    update: (tasks, today) =>
      tasks.map((t) => (t.due_date && t.due_date < today ? { ...t, due_date: today } : t)),
    errorMessage: 'Не удалось перенести задачи',
  })
}

export function useCreateProject() {
  return useOptimisticMutation<{ id: string; name: string }, Project[]>({
    queryKey: taskKeys.projects,
    mutationFn: createProject,
    update: (projects, input) => [
      ...projects,
      {
        user_id: '',
        parent_id: null,
        description: '',
        color: null,
        icon: null,
        sort: 0,
        archived: false,
        is_inbox: false,
        created_at: now(),
        updated_at: now(),
        ...input,
      },
    ],
    errorMessage: 'Не удалось создать проект',
  })
}

export function useCreateSection() {
  return useOptimisticMutation<
    { id: string; project_id: string; name: string; sort: number },
    Section[]
  >({
    queryKey: taskKeys.sections,
    mutationFn: createSection,
    update: (sections, input) => [
      ...sections,
      { user_id: '', created_at: now(), updated_at: now(), ...input },
    ],
    errorMessage: 'Не удалось создать секцию',
  })
}
