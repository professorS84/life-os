import type { ReactNode } from 'react'
import type { Project, Section, Task } from '@/data/tasks'
import { ErrorState, Loading } from '@/ui/Page'
import { useOpenTasks, useProjects, useSections } from './queries'

export interface TaskDataValue {
  tasks: Task[]
  projects: Project[]
  sections: Section[]
  inbox: Project
}

/**
 * Loads everything the task screens share and handles loading / error once.
 * Screens only describe the loaded state: <TaskData>{(data) => ...}</TaskData>
 */
export function TaskData(props: { children: (data: TaskDataValue) => ReactNode }) {
  const tasks = useOpenTasks()
  const projects = useProjects()
  const sections = useSections()
  const queries = [tasks, projects, sections]

  const failed = queries.find((q) => q.isError)
  const paused = !tasks.data && queries.some((q) => q.fetchStatus === 'paused')
  if (paused)
    return (
      <ErrorState
        error={new Error('offline')}
        onRetry={() => queries.forEach((q) => q.refetch())}
      />
    )
  if (failed) {
    return <ErrorState error={failed.error} onRetry={() => queries.forEach((q) => q.refetch())} />
  }
  if (!tasks.data || !projects.data || !sections.data) return <Loading />

  const inbox = projects.data.find((p) => p.is_inbox)
  if (!inbox) return <ErrorState error="В базе нет проекта «Входящие»" />

  return props.children({
    tasks: tasks.data,
    projects: projects.data,
    sections: sections.data,
    inbox,
  })
}
