import { useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useParams } from 'react-router'
import type { Project, Task } from '@/data/tasks'
import { cn } from '@/lib/cn'
import {
  addDays,
  formatDay,
  formatShort,
  formatWeekday,
  startOfWeek,
  useToday,
  type ISODate,
} from '@/lib/dates'
import { Button } from '@/ui/controls'
import { Empty, Page } from '@/ui/Page'
import { QuickAdd } from './QuickAdd'
import { useCreateProject, useCreateSection, useRescheduleOverdue } from './queries'
import { TaskData, type TaskDataValue } from './TaskData'
import { TaskList } from './TaskList'

const byTimeThenPriority = (a: Task, b: Task) =>
  (a.due_time ?? '99').localeCompare(b.due_time ?? '99') || a.priority - b.priority

function GroupTitle(props: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="border-line mt-5 flex items-center justify-between border-b pb-1.5">
      <h2 className="text-sm font-semibold">{props.children}</h2>
      {props.action}
    </div>
  )
}

// ---- Today ----

export function TodayPage() {
  const today = useToday()
  const reschedule = useRescheduleOverdue()
  return (
    <Page title="Сегодня">
      <TaskData>
        {({ tasks, inbox }) => {
          const overdue = tasks.filter((t) => t.due_date && t.due_date < today)
          const due = tasks.filter((t) => t.due_date === today).sort(byTimeThenPriority)
          return (
            <>
              {overdue.length > 0 && (
                <>
                  <GroupTitle
                    action={
                      <button
                        className="text-accent text-sm"
                        onClick={() => reschedule.mutate(today)}
                      >
                        Перенести на сегодня
                      </button>
                    }
                  >
                    Просрочено
                  </GroupTitle>
                  <TaskList tasks={overdue} showProject />
                </>
              )}
              <GroupTitle>{formatShort(today)} · Сегодня</GroupTitle>
              <TaskList tasks={due} showProject hideDate />
              <QuickAdd projectId={inbox.id} dueDate={today} />
              {overdue.length + due.length === 0 && <Empty>На сегодня задач нет</Empty>}
            </>
          )
        }}
      </TaskData>
    </Page>
  )
}

// ---- Upcoming ----

export function UpcomingPage() {
  const today = useToday()
  const [weekOffset, setWeekOffset] = useState(0)
  const [selected, setSelected] = useState<ISODate | null>(null)
  const weekStart = addDays(startOfWeek(today), weekOffset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const shown = selected && days.includes(selected) ? [selected] : days.filter((d) => d >= today)

  return (
    <Page
      title="Предстоящее"
      actions={
        <>
          <Button aria-label="Предыдущая неделя" onClick={() => setWeekOffset((n) => n - 1)}>
            <ChevronLeft size={18} />
          </Button>
          <Button aria-label="Следующая неделя" onClick={() => setWeekOffset((n) => n + 1)}>
            <ChevronRight size={18} />
          </Button>
        </>
      }
    >
      <TaskData>
        {({ tasks, inbox }) => (
          <>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const count = tasks.filter((t) => t.due_date === day).length
                return (
                  <button
                    key={day}
                    onClick={() => setSelected(selected === day ? null : day)}
                    className={cn(
                      'flex flex-col items-center rounded-lg py-1.5',
                      selected === day && 'bg-raised',
                      day === today ? 'text-accent' : day < today ? 'text-faint' : 'text-fg',
                    )}
                  >
                    <span className="text-muted text-[11px]">{formatWeekday(day)}</span>
                    <span className="font-medium">{Number(day.slice(8))}</span>
                    <span
                      className={cn('bg-accent mt-0.5 size-1 rounded-full', !count && 'invisible')}
                    />
                  </button>
                )
              })}
            </div>
            {shown.map((day) => (
              <section key={day}>
                <GroupTitle>
                  {formatShort(day)} · {formatDay(day, today)}
                </GroupTitle>
                <TaskList
                  tasks={tasks.filter((t) => t.due_date === day).sort(byTimeThenPriority)}
                  showProject
                  hideDate
                />
                <QuickAdd projectId={inbox.id} dueDate={day} />
              </section>
            ))}
            {shown.length === 0 && <Empty>Эта неделя уже прошла</Empty>}
          </>
        )}
      </TaskData>
    </Page>
  )
}

// ---- Project view (also the Inbox) ----

function ProjectView({ project, data }: { project: Project; data: TaskDataValue }) {
  const [sectionName, setSectionName] = useState('')
  const createSection = useCreateSection()
  const tasks = data.tasks.filter((t) => t.project_id === project.id)
  const sections = data.sections.filter((s) => s.project_id === project.id)

  function addSection(event: FormEvent) {
    event.preventDefault()
    const name = sectionName.trim()
    if (!name) return
    createSection.mutate({
      id: crypto.randomUUID(),
      project_id: project.id,
      name,
      sort: sections.length,
    })
    setSectionName('')
  }

  return (
    <>
      <TaskList tasks={tasks.filter((t) => !t.section_id)} />
      <QuickAdd projectId={project.id} />
      {sections.map((section) => (
        <section key={section.id}>
          <GroupTitle>{section.name}</GroupTitle>
          <TaskList tasks={tasks.filter((t) => t.section_id === section.id)} />
          <QuickAdd projectId={project.id} sectionId={section.id} />
        </section>
      ))}
      <form onSubmit={addSection} className="mt-6">
        <input
          value={sectionName}
          onChange={(e) => setSectionName(e.target.value)}
          placeholder="+ Новая секция"
          className="placeholder:text-faint w-full bg-transparent text-sm outline-none"
        />
      </form>
    </>
  )
}

export function InboxPage() {
  return (
    <Page title="Входящие">
      <TaskData>{(data) => <ProjectView project={data.inbox} data={data} />}</TaskData>
    </Page>
  )
}

export function ProjectPage() {
  const { id } = useParams()
  return (
    <TaskData>
      {(data) => {
        const project = data.projects.find((p) => p.id === id)
        return (
          <Page title={project?.name ?? 'Проект'}>
            {project ? (
              <ProjectView project={project} data={data} />
            ) : (
              <Empty>Проект не найден</Empty>
            )}
          </Page>
        )
      }}
    </TaskData>
  )
}

// ---- Project list ----

export function ProjectsPage() {
  const [name, setName] = useState('')
  const createProject = useCreateProject()

  function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    createProject.mutate({ id: crypto.randomUUID(), name: name.trim() })
    setName('')
  }

  return (
    <Page title="Проекты">
      <TaskData>
        {({ projects, tasks }) => (
          <>
            <ul>
              {projects
                .filter((p) => !p.is_inbox)
                .map((project) => (
                  <li key={project.id} className="border-line border-b">
                    <Link
                      to={`/tasks/project/${project.id}`}
                      className="flex justify-between py-2.5"
                    >
                      <span>{project.name}</span>
                      <span className="text-faint text-sm">
                        {tasks.filter((t) => t.project_id === project.id).length || ''}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
            {projects.length <= 1 && <Empty>Проектов пока нет</Empty>}
            <form onSubmit={add} className="mt-4">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="+ Новый проект"
                className="placeholder:text-faint w-full bg-transparent outline-none"
              />
            </form>
          </>
        )}
      </TaskData>
    </Page>
  )
}
