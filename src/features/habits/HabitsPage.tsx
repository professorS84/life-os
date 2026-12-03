import { useState, type FormEvent } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Habit, HabitMonth } from '@/data/habits'
import { cn } from '@/lib/cn'
import {
  addDays,
  addMonths,
  daysInMonth,
  formatMonth,
  startOfMonth,
  useToday,
  weekdayIndex,
  type ISODate,
} from '@/lib/dates'
import { Button } from '@/ui/controls'
import { Empty, ErrorState, Loading, Page } from '@/ui/Page'
import { useCreateHabit, useHabitMonth, useSetHabitLog } from './queries'

const isActive = (habit: Habit, day: ISODate) =>
  habit.started_on <= day && (habit.archived_on === null || habit.archived_on > day)

function Kpi(props: { label: string; value: string }) {
  return (
    <div className="border-line bg-surface rounded-lg border px-3 py-2">
      <div className="text-muted text-[11px]">{props.label}</div>
      <div className="text-lg font-semibold tabular-nums">{props.value}</div>
    </div>
  )
}

export function HabitsPage() {
  const today = useToday()
  const [month, setMonth] = useState(() => startOfMonth(today))
  const query = useHabitMonth(month)

  return (
    <Page
      title="Привычки"
      actions={
        <>
          <Button aria-label="Предыдущий месяц" onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft size={18} />
          </Button>
          <span className="text-muted w-28 text-center text-sm">{formatMonth(month)}</span>
          <Button aria-label="Следующий месяц" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={18} />
          </Button>
        </>
      }
    >
      {query.data ? (
        <>
          {/* Cached data stays on screen when a refresh fails or the device is offline. */}
          {(query.isError || query.fetchStatus === 'paused') && (
            <div className="text-muted border-line mb-3 flex items-center justify-between rounded-md border px-3 py-2 text-xs">
              Показаны сохранённые данные: нет связи с сервером
              <button className="text-accent ml-3" onClick={() => query.refetch()}>
                Повторить
              </button>
            </div>
          )}
          <MonthGrid month={month} today={today} data={query.data} />
        </>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.fetchStatus === 'paused' ? (
        // Offline with nothing cached: retries are paused, so say so instead of spinning forever.
        <ErrorState error={new Error('offline')} onRetry={() => query.refetch()} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

function MonthGrid({ month, today, data }: { month: ISODate; today: ISODate; data: HabitMonth }) {
  const [name, setName] = useState('')
  const setLog = useSetHabitLog(month)
  const createHabit = useCreateHabit(month)
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => addDays(month, i))
  const habits = data.habits.filter((h) => days.some((d) => isActive(h, d)))
  const done = new Set(data.logs.filter((l) => l.done).map((l) => `${l.habit_id}|${l.log_date}`))
  const { summary } = data

  function addHabit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    createHabit.mutate({
      id: crypto.randomUUID(),
      name: name.trim(),
      sort: data.habits.length,
      started_on: month,
    })
    setName('')
  }

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi label="Привычек" value={String(summary?.habit_count ?? 0)} />
        <Kpi
          label="Выполнено"
          value={`${summary?.done_count ?? 0} / ${summary?.possible_count ?? 0}`}
        />
        <Kpi label="Прогресс месяца" value={`${Math.round(summary?.percent ?? 0)}%`} />
        <Kpi
          label="Год назад"
          value={
            summary?.prev_year_percent == null ? '—' : `${Math.round(summary.prev_year_percent)}%`
          }
        />
      </div>
      <div className="bg-raised mb-4 h-1.5 overflow-hidden rounded-full">
        <div className="bg-accent h-full" style={{ width: `${summary?.percent ?? 0}%` }} />
      </div>

      {habits.length === 0 ? (
        <Empty>В этом месяце привычек нет. Добавьте первую ниже.</Empty>
      ) : (
        <div className="border-line -mx-4 overflow-x-auto border-y md:mx-0 md:rounded-lg md:border-x">
          <table className="border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th className="bg-bg sticky left-0 z-10 w-40 min-w-40 px-3 py-1.5 text-left font-medium">
                  Привычка
                </th>
                {days.map((day) => (
                  <th
                    key={day}
                    className={cn(
                      'w-7 min-w-7 py-1.5 font-medium tabular-nums',
                      day === today ? 'text-accent' : 'text-muted',
                      // Week banding: a divider before every Monday.
                      weekdayIndex(day) === 0 && 'border-line border-l',
                    )}
                  >
                    {Number(day.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {habits.map((habit) => (
                <tr key={habit.id}>
                  <td className="bg-bg border-line sticky left-0 z-10 w-40 min-w-40 border-t px-3 py-1 leading-tight break-words">
                    {habit.emoji} {habit.name}
                    {habit.is_core && <span className="text-accent"> •</span>}
                  </td>
                  {days.map((day) => {
                    const checked = done.has(`${habit.id}|${day}`)
                    const enabled = isActive(habit, day) && day <= today
                    return (
                      <td
                        key={day}
                        className={cn(
                          'border-line border-t p-0.5',
                          weekdayIndex(day) === 0 && 'border-l',
                        )}
                      >
                        <button
                          disabled={!enabled}
                          aria-label={`${habit.name}, ${day}`}
                          aria-pressed={checked}
                          onClick={() =>
                            setLog.mutate({ habit_id: habit.id, log_date: day, done: !checked })
                          }
                          className={cn(
                            'flex size-6 items-center justify-center rounded',
                            checked ? 'bg-accent text-accent-fg' : 'bg-raised',
                            !enabled && 'opacity-30',
                          )}
                        >
                          {checked && <Check size={14} strokeWidth={3} />}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
              <tr>
                <td className="bg-bg border-line text-muted sticky left-0 z-10 border-t px-3 py-1.5">
                  % за день
                </td>
                {data.days.map((stat) => (
                  <td
                    key={stat.day}
                    className={cn(
                      'border-line border-t text-center text-[10px] tabular-nums',
                      stat.is_productive ? 'text-accent' : 'text-muted',
                      weekdayIndex(stat.day) === 0 && 'border-l',
                    )}
                  >
                    {stat.day <= today ? Math.round(stat.percent) : ''}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={addHabit} className="mt-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="+ Новая привычка"
          className="placeholder:text-faint w-full bg-transparent outline-none"
        />
      </form>
    </>
  )
}
