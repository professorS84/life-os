import { supabase, unwrap } from './client'
import type { Row, UpdateRow } from './database.types'

export type Project = Row<'projects'>
export type Section = Row<'sections'>
export type Label = Row<'labels'>
export type Task = Row<'tasks'> & { label_ids: string[] }
export type TaskPatch = UpdateRow<'tasks'>

/** Ids are generated on the client so optimistic rows and server rows are the same row. */
export interface NewTask {
  id: string
  title: string
  project_id: string
  section_id?: string | null
  due_date?: string | null
  priority?: number
}

// ---- Tasks ----

/** All open tasks with their label ids. Small enough to load once and filter in memory. */
export async function listOpenTasks(): Promise<Task[]> {
  const [tasks, links] = await Promise.all([
    supabase.from('tasks').select('*').is('completed_at', null).order('sort').order('created_at'),
    supabase.from('task_labels').select('task_id, label_id'),
  ])
  const byTask = new Map<string, string[]>()
  for (const link of unwrap(links)) {
    byTask.set(link.task_id, [...(byTask.get(link.task_id) ?? []), link.label_id])
  }
  return unwrap(tasks).map((task) => ({ ...task, label_ids: byTask.get(task.id) ?? [] }))
}

export async function createTask(input: NewTask): Promise<void> {
  unwrap(await supabase.from('tasks').insert(input))
}

export async function updateTask(input: { id: string; patch: TaskPatch }): Promise<void> {
  unwrap(await supabase.from('tasks').update(input.patch).eq('id', input.id))
}

export async function deleteTask(id: string): Promise<void> {
  unwrap(await supabase.from('tasks').delete().eq('id', id))
}

export async function setTaskLabels(input: { id: string; labelIds: string[] }): Promise<void> {
  unwrap(await supabase.from('task_labels').delete().eq('task_id', input.id))
  if (input.labelIds.length > 0) {
    const rows = input.labelIds.map((label_id) => ({ task_id: input.id, label_id }))
    unwrap(await supabase.from('task_labels').insert(rows))
  }
}

/** Completes a task (or moves a recurring one to `nextDue`). Returns the completion id used for undo. */
export async function completeTask(input: { id: string; nextDue: string | null }): Promise<string> {
  return unwrap(
    await supabase.rpc('complete_task', {
      p_task_id: input.id,
      ...(input.nextDue ? { p_next_due: input.nextDue } : {}),
    }),
  )
}

export async function undoTaskCompletion(completionId: string): Promise<void> {
  unwrap(await supabase.rpc('undo_task_completion', { p_completion_id: completionId }))
}

/** Moves every overdue open task to `today`. */
export async function rescheduleOverdue(today: string): Promise<void> {
  unwrap(
    await supabase
      .from('tasks')
      .update({ due_date: today })
      .is('completed_at', null)
      .lt('due_date', today),
  )
}

// ---- Projects, sections, labels ----

export async function listProjects(): Promise<Project[]> {
  return unwrap(
    await supabase.from('projects').select('*').eq('archived', false).order('sort').order('name'),
  )
}

export async function createProject(input: { id: string; name: string }): Promise<void> {
  unwrap(await supabase.from('projects').insert(input))
}

export async function listSections(): Promise<Section[]> {
  return unwrap(await supabase.from('sections').select('*').order('sort').order('created_at'))
}

export async function createSection(input: {
  id: string
  project_id: string
  name: string
  sort: number
}): Promise<void> {
  unwrap(await supabase.from('sections').insert(input))
}

export async function listLabels(): Promise<Label[]> {
  return unwrap(await supabase.from('labels').select('*').order('name'))
}
