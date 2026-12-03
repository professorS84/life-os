import { useState, type FormEvent } from 'react'
import { Check, Copy, Minus, Plus } from 'lucide-react'
import type { Criterion, Goal } from '@/data/goals'
import { cn } from '@/lib/cn'
import { addMonths, formatMonth, type ISODate } from '@/lib/dates'
import { Button } from '@/ui/controls'
import { Empty, ErrorState, Loading, Page } from '@/ui/Page'
import { GoalSheet } from './GoalSheet'
import { MonthSwitcher, useMonthParam } from './month'
import {
  useCopyGoals,
  useCreateGoal,
  useHabitMonth,
  useMonthGoals,
  useUpdateCriterion,
  useUpdateGoal,
} from './queries'

export const UNIT_LABEL: Record<string, string> = { days: 'дн.', count: 'раз' }

/** Progress of one criterion: linked habit = its done days this month (SQL totals), otherwise the manual count. */
function useCriterionProgress(month: ISODate) {
  const totals = useHabitMonth(month).data?.totals
  return (c: Criterion) =>
    c.habit_id ? (totals?.find((t) => t.habit_id === c.habit_id)?.done_count ?? 0) : c.manual_count
}

export function GoalsPage() {
  const [month, setMonth] = useMonthParam()
  const query = useMonthGoals(month)
  const copy = useCopyGoals(month)
  const prev = addMonths(month, -1)

  function copyFromPrevious() {
    const goals = query.data ?? []
    if (
      goals.length > 0 &&
      !window.confirm(
        `Добавить к целям этого месяца цели за ${formatMonth(prev)}? Прогресс в копиях обнулится.`,
      )
    )
      return
    copy.mutate({ from: prev, to: month })
  }

  const copyButton = (
    <Button onClick={copyFromPrevious} disabled={copy.isPending}>
      <Copy size={16} /> Скопировать цели с прошлого месяца
    </Button>
  )

  return (
    <Page title="Цели месяца" actions={<MonthSwitcher month={month} onChange={setMonth} />}>
      {query.data ? (
        <>
          {(query.isError || query.fetchStatus === 'paused') && (
            <div className="text-muted border-line mb-3 flex items-center justify-between rounded-md border px-3 py-2 text-xs">
              Показаны сохранённые данные: нет связи с сервером
              <button className="text-accent ml-3" onClick={() => query.refetch()}>
                Повторить
              </button>
            </div>
          )}
          <GoalList month={month} goals={query.data} />
          <div className="mt-6 flex justify-center">{copyButton}</div>
        </>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.fetchStatus === 'paused' ? (
        <ErrorState error={new Error('offline')} onRetry={() => query.refetch()} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

function GoalList({ month, goals }: { month: ISODate; goals: Goal[] }) {
  const [title, setTitle] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const create = useCreateGoal(month)
  const doneCount = goals.filter((g) => g.done).length

  function addGoal(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    const id = crypto.randomUUID()
    create.mutate({
      id,
      month,
      title: title.trim(),
      sort: goals.reduce((max, g) => Math.max(max, g.sort + 1), 0),
    })
    setTitle('')
  }

  return (
    <>
      {goals.length === 0 ? (
        <Empty>На этот месяц целей нет. Добавьте цель или скопируйте с прошлого месяца.</Empty>
      ) : (
        <>
          <div className="text-muted mb-2 text-xs">
            Выполнено {doneCount} из {goals.length}
          </div>
          <div className="flex flex-col gap-3">
            {goals.map((goal) => (
              <GoalCard key={goal.id} month={month} goal={goal} onOpen={() => setOpenId(goal.id)} />
            ))}
          </div>
        </>
      )}

      <form onSubmit={addGoal} className="text-muted mt-3 flex items-center gap-3 py-2">
        <Plus size={18} className="text-accent shrink-0" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Новая цель"
          enterKeyHint="done"
          className="text-fg placeholder:text-faint min-w-0 flex-1 bg-transparent outline-none"
        />
      </form>

      <GoalSheet month={month} goalId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}

const LONG_TEXT = 320

function GoalCard(props: { month: ISODate; goal: Goal; onOpen: () => void }) {
  const { goal } = props
  const [expanded, setExpanded] = useState(false)
  const update = useUpdateGoal(props.month)
  const description = goal.description?.trim() ?? ''
  const long = description.length > LONG_TEXT || description.split('\n').length > 6

  return (
    <article
      className={cn('border-line bg-surface rounded-lg border p-3', goal.done && 'opacity-70')}
    >
      <div className="flex items-start gap-3">
        <button
          aria-label={goal.done ? 'Отметить невыполненной' : 'Отметить выполненной'}
          aria-pressed={goal.done}
          onClick={() => update.mutate({ id: goal.id, patch: { done: !goal.done } })}
          className={cn(
            'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
            goal.done ? 'bg-accent border-accent text-accent-fg' : 'border-faint',
          )}
        >
          {goal.done && <Check size={13} strokeWidth={3} />}
        </button>
        <button onClick={props.onOpen} className="min-w-0 flex-1 text-left">
          <h2 className={cn('leading-snug font-semibold', goal.done && 'line-through')}>
            {goal.emoji} {goal.title}
          </h2>
        </button>
      </div>

      {description && (
        <div className="mt-2 pl-8">
          <p
            className={cn(
              'text-sm leading-relaxed whitespace-pre-wrap',
              long && !expanded && 'line-clamp-6',
            )}
          >
            {description}
          </p>
          {long && (
            <button className="text-accent mt-1 text-xs" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Свернуть' : 'Показать полностью'}
            </button>
          )}
        </div>
      )}
      {(goal.focus || goal.done_rule) && (
        <dl className="text-muted mt-2 flex flex-col gap-1 pl-8 text-xs">
          {goal.focus && (
            <div>
              <dt className="inline font-medium">Фокус: </dt>
              <dd className="inline whitespace-pre-wrap">{goal.focus}</dd>
            </div>
          )}
          {goal.done_rule && (
            <div>
              <dt className="inline font-medium">Цель закрыта, когда: </dt>
              <dd className="inline whitespace-pre-wrap">{goal.done_rule}</dd>
            </div>
          )}
        </dl>
      )}

      {goal.goal_criteria.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 pl-8">
          {goal.goal_criteria.map((c) => (
            <CriterionRow key={c.id} month={props.month} criterion={c} />
          ))}
        </ul>
      )}

      <button onClick={props.onOpen} className="text-faint mt-2 pl-8 text-xs">
        Изменить
      </button>
    </article>
  )
}

/** Checklist item (no target) or a counter towards `target_count`. Habit-linked counters are read-only. */
function CriterionRow(props: { month: ISODate; criterion: Criterion }) {
  const c = props.criterion
  const update = useUpdateCriterion(props.month)
  const progress = useCriterionProgress(props.month)(c)
  const setCount = (manual_count: number) =>
    update.mutate({ id: c.id, patch: { manual_count: Math.max(0, manual_count) } })

  if (c.target_count === null) {
    const checked = c.manual_count > 0
    return (
      <li className="flex items-start gap-2 text-sm">
        <button
          aria-label={c.text}
          aria-pressed={checked}
          onClick={() => setCount(checked ? 0 : 1)}
          className={cn(
            'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded',
            checked ? 'bg-accent text-accent-fg' : 'bg-raised',
          )}
        >
          {checked && <Check size={11} strokeWidth={3} />}
        </button>
        <span className={cn('leading-snug', checked && 'text-muted line-through')}>{c.text}</span>
      </li>
    )
  }

  const reached = progress >= c.target_count
  const share = Math.min(100, (100 * progress) / c.target_count)
  return (
    <li className="text-sm">
      <div className="flex items-center gap-2">
        <span className={cn('min-w-0 flex-1 leading-snug', reached && 'text-muted')}>{c.text}</span>
        {!c.habit_id && (
          <button
            aria-label="Уменьшить"
            onClick={() => setCount(c.manual_count - 1)}
            className="text-muted hover:bg-raised rounded p-0.5"
          >
            <Minus size={14} />
          </button>
        )}
        <span
          className={cn('text-xs tabular-nums', reached ? 'text-accent' : 'text-muted')}
          title={c.habit_id ? 'Считается по отметкам привычки' : undefined}
        >
          {progress} / {c.target_count} {c.unit ? UNIT_LABEL[c.unit] : ''}
        </span>
        {!c.habit_id && (
          <button
            aria-label="Увеличить"
            onClick={() => setCount(c.manual_count + 1)}
            className="text-muted hover:bg-raised rounded p-0.5"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      <div className="bg-raised mt-1 h-1 overflow-hidden rounded-full">
        <div
          className={cn('h-full', reached ? 'bg-accent' : 'bg-faint')}
          style={{ width: `${share}%` }}
        />
      </div>
    </li>
  )
}
