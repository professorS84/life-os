import type { HabitDayStats, HabitMonthSummary } from '@/data/habits'
import { cn } from '@/lib/cn'
import { formatShort, type ISODate } from '@/lib/dates'

const pct = (value: number) => `${Math.round(value)}%`

function Stat(props: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted text-[11px] leading-tight">{props.label}</div>
      <div className="text-sm font-semibold tabular-nums">{props.value}</div>
    </div>
  )
}

/**
 * Month at a glance: one bar per day (share of active habits done that day, from `habit_month_days`),
 * a dashed line at the productive-day threshold, and the month totals from `habit_month_summary`.
 * Accent bars are productive days (threshold reached and every core habit done).
 */
export function MonthChart(props: {
  days: HabitDayStats[]
  summary: HabitMonthSummary | null
  today: ISODate
  minPercent: number
}) {
  const { days, summary, today, minPercent } = props
  const elapsed = days.filter((d) => d.day <= today && d.active_count > 0)
  const productive = elapsed.filter((d) => d.is_productive).length
  const last = days.length

  return (
    <section className="border-line bg-surface mb-4 rounded-lg border p-3">
      <div className="mb-3 flex items-end gap-4">
        <div className="shrink-0">
          <div className="text-3xl leading-none font-semibold tabular-nums">
            {pct(summary?.percent ?? 0)}
          </div>
          <div className="text-muted mt-1 text-[11px]">за месяц</div>
        </div>
        <div className="grid flex-1 grid-cols-3 gap-2">
          <Stat
            label="Отметок"
            value={`${summary?.done_count ?? 0} / ${summary?.possible_count ?? 0}`}
          />
          <Stat label="Состоявшихся дней" value={`${productive} / ${elapsed.length}`} />
          <Stat
            label="Год назад"
            value={summary?.prev_year_percent == null ? '—' : pct(summary.prev_year_percent)}
          />
        </div>
      </div>

      <div
        className="relative h-24"
        role="img"
        aria-label={`Выполнение по дням. Состоявшихся дней: ${productive} из ${elapsed.length}`}
      >
        <div
          className="border-faint pointer-events-none absolute inset-x-0 z-10 border-t border-dashed"
          style={{ bottom: `${minPercent}%` }}
        />
        <div className="flex h-full items-end gap-[2px]">
          {days.map((d) => {
            const shown = d.day <= today && d.active_count > 0
            return (
              <div
                key={d.day}
                title={
                  shown
                    ? `${formatShort(d.day)}: ${pct(d.percent)} (${d.done_count} из ${d.active_count})`
                    : formatShort(d.day)
                }
                className={cn(
                  'bg-raised flex h-full flex-1 items-end overflow-hidden rounded-sm',
                  d.day === today && 'ring-accent ring-1',
                )}
              >
                {shown && (
                  <div
                    className={cn('w-full', d.is_productive ? 'bg-accent' : 'bg-faint')}
                    style={{ height: `${Math.max(d.percent, 2)}%` }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="text-faint mt-1 flex gap-[2px] text-[10px] tabular-nums">
        {days.map((d, i) => {
          const n = i + 1
          const label = n === 1 || n === last || (n % 5 === 0 && last - n >= 2)
          return (
            <div key={d.day} className={cn('flex-1 text-center', d.day === today && 'text-accent')}>
              {label ? n : ''}
            </div>
          )
        })}
      </div>

      <div className="text-muted mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        <span className="flex items-center gap-1.5">
          <span className="bg-accent size-2.5 rounded-sm" /> состоявшийся день
        </span>
        <span className="flex items-center gap-1.5">
          <span className="bg-faint size-2.5 rounded-sm" /> не состоялся
        </span>
        <span className="flex items-center gap-1.5">
          <span className="border-faint w-3 border-t border-dashed" /> порог {minPercent}%
        </span>
      </div>
    </section>
  )
}
