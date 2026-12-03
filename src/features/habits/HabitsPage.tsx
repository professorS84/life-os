import { useState, type FormEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import type { Habit, HabitMonth } from '@/data/habits'
import { cn } from '@/lib/cn'
import { addDays, daysInMonth, useToday, weekdayIndex, type ISODate } from '@/lib/dates'
import { Empty, ErrorState, Loading, Page } from '@/ui/Page'
import { HabitRulesPanel } from './HabitRules'
import { HabitSheet } from './HabitSheet'
import { MonthChart } from './MonthChart'
import { MonthSwitcher, useMonthParam } from './month'
import { useCreateHabit, useHabitMonth, useHabitRules, useSetHabitLog } from './queries'

const isActive = (habit: Habit, day: ISODate) =>
  habit.started_on <= day && (habit.archived_on === null || habit.archived_on > day)

export function HabitsPage() {
  const today = useToday()
  const [month, setMonth] = useMonthParam()
  const query = useHabitMonth(month)
  const rules = useHabitRules().data

  return (
    <Page title="Привычки" actions={<MonthSwitcher month={month} onChange={setMonth} />}>
      <HabitRulesPanel rules={rules} />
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
          <MonthChart
            days={query.data.days}
            summary={query.data.summary}
            today={today}
            minPercent={rules?.productiveMinPercent ?? 50}
          />
          <MonthGrid
            month={month}
            today={today}
            data={query.data}
            minPercent={rules?.productiveMinPercent ?? 50}
          />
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

function MonthGrid(props: {
  month: ISODate
  today: ISODate
  data: HabitMonth
  minPercent: number
}) {
  const { month, today, data, minPercent } = props
  const [name, setName] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const setLog = useSetHabitLog(month)
  const createHabit = useCreateHabit(month)
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => addDays(month, i))
  const habits = data.habits.filter((h) => days.some((d) => isActive(h, d)))
  const done = new Set(data.logs.filter((l) => l.done).map((l) => `${l.habit_id}|${l.log_date}`))
  const totals = new Map(data.totals.map((t) => [t.habit_id, t]))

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

  // Right-hand column: month percent per habit, pinned so it stays visible while the days scroll.
  const totalCell = 'bg-bg border-line sticky right-0 z-10 w-12 min-w-12 border-t border-l px-1.5'

  return (
    <>
      {habits.length === 0 ? (
        <Empty>В этом месяце привычек нет. Добавьте первую ниже.</Empty>
      ) : (
        <div className="border-line gutter-bleed overflow-x-auto border-y md:mx-0 md:rounded-lg md:border-x">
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
                <th
                  className="bg-bg border-line text-muted sticky right-0 z-10 w-12 min-w-12 border-l px-1.5 py-1.5 font-medium"
                  title="Процент выполнения за месяц: отметки / дни, когда привычка активна"
                >
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {habits.map((habit) => {
                const total = totals.get(habit.id)
                return (
                  <tr key={habit.id}>
                    <td className="bg-bg border-line sticky left-0 z-10 w-40 min-w-40 border-t p-0">
                      <button
                        onClick={() => setOpenId(habit.id)}
                        className="hover:bg-raised w-full px-3 py-1 text-left leading-tight break-words"
                      >
                        {habit.emoji} {habit.name}
                        {habit.is_core && <span className="text-accent"> •</span>}
                      </button>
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
                    <td
                      className={cn(
                        totalCell,
                        'text-right font-medium tabular-nums',
                        total && total.percent >= minPercent ? 'text-accent' : 'text-muted',
                      )}
                      title={total ? `${total.done_count} из ${total.active_days} дн.` : undefined}
                    >
                      {total ? `${Math.round(total.percent)}%` : '—'}
                    </td>
                  </tr>
                )
              })}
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
                <td className={cn(totalCell, 'text-fg text-right font-semibold tabular-nums')}>
                  {Math.round(data.summary?.percent ?? 0)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={addHabit} className="text-muted mt-3 flex items-center gap-3 py-2">
        <Plus size={18} className="text-accent shrink-0" />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Новая привычка"
          enterKeyHint="done"
          className="text-fg placeholder:text-faint min-w-0 flex-1 bg-transparent outline-none"
        />
      </form>
      <p className="text-faint text-xs">
        Нажмите на название привычки, чтобы изменить или удалить её.
      </p>

      <HabitSheet month={month} habitId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}
