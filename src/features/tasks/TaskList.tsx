import { useState } from 'react'
import { Repeat } from 'lucide-react'
import type { Task } from '@/data/tasks'
import { cn } from '@/lib/cn'
import { formatDay, useToday } from '@/lib/dates'
import { useCompleteTask, useLabels, useProjects } from './queries'
import { TaskSheet } from './TaskSheet'

// p1 red, p2 orange, p3 blue, p4 neutral.
const PRIORITY_RING: Record<number, string> = {
  1: 'border-p1 bg-p1/15',
  2: 'border-p2 bg-p2/15',
  3: 'border-p3 bg-p3/15',
  4: 'border-p4',
}

/** Dense list of task rows. Tapping the circle completes, tapping the row opens the detail sheet. */
export function TaskList(props: { tasks: Task[]; showProject?: boolean; hideDate?: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const today = useToday()
  const complete = useCompleteTask()
  const labels = useLabels().data ?? []
  const projects = useProjects().data ?? []

  return (
    <>
      <ul>
        {props.tasks.map((task) => {
          const overdue = task.due_date !== null && task.due_date < today
          const project = props.showProject && projects.find((p) => p.id === task.project_id)
          return (
            <li key={task.id} className="border-line flex items-start gap-3 border-b py-2">
              <button
                aria-label="Выполнить задачу"
                onClick={() => complete(task)}
                className={cn(
                  'mt-0.5 size-[18px] shrink-0 rounded-full border-2',
                  PRIORITY_RING[task.priority],
                )}
              />
              <button className="min-w-0 flex-1 text-left" onClick={() => setOpenId(task.id)}>
                <div className="break-words">{task.title}</div>
                <div className="text-muted flex flex-wrap items-center gap-x-2 text-xs empty:hidden">
                  {task.due_date && !props.hideDate && (
                    <span className={cn(overdue && 'text-danger')}>
                      {formatDay(task.due_date, today)}
                    </span>
                  )}
                  {task.due_time && <span>{task.due_time.slice(0, 5)}</span>}
                  {task.recurrence && <Repeat size={11} aria-label="Повторяется" />}
                  {task.label_ids.map((id) => (
                    <span key={id} className="text-faint">
                      @{labels.find((l) => l.id === id)?.name}
                    </span>
                  ))}
                  {project && <span className="text-faint ml-auto">{project.name}</span>}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      <TaskSheet taskId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}
