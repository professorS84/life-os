import { useState } from 'react'
import type { DateRange } from '@/data/finance'
import {
  addDays,
  addMonths,
  diffDays,
  formatDay,
  formatMonth,
  formatShort,
  startOfMonth,
  startOfWeek,
  type ISODate,
} from '@/lib/dates'

/**
 * Period of the «Обзор» screen. `from` inclusive, `to` exclusive (same as the SQL functions).
 * A week starts on Monday. A custom period keeps its length when moved with the arrows.
 */
export type PeriodKind = 'day' | 'week' | 'month' | 'year' | 'custom'
export interface Period extends DateRange {
  kind: PeriodKind
}

export const PERIOD_KINDS: Array<{ value: PeriodKind; label: string }> = [
  { value: 'day', label: 'День' },
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'year', label: 'Год' },
  { value: 'custom', label: 'Период' },
]

const startOfYear = (iso: ISODate) => iso.slice(0, 4) + '-01-01'

/** The day / week / month / year that contains `date`. */
export function periodAround(kind: Exclude<PeriodKind, 'custom'>, date: ISODate): Period {
  if (kind === 'day') return { kind, from: date, to: addDays(date, 1) }
  if (kind === 'week') {
    const from = startOfWeek(date)
    return { kind, from, to: addDays(from, 7) }
  }
  if (kind === 'month') {
    const from = startOfMonth(date)
    return { kind, from, to: addMonths(from, 1) }
  }
  const from = startOfYear(date)
  return { kind, from, to: addMonths(from, 12) }
}

/** The custom period from `first` to `last`, both days included. */
export function customPeriod(first: ISODate, last: ISODate): Period {
  const [a, b] = first <= last ? [first, last] : [last, first]
  return { kind: 'custom', from: a, to: addDays(b, 1) }
}

/** The next (+1) or previous (−1) period of the same kind; −1 is also the comparison period. */
export function shiftPeriod(period: Period, step: 1 | -1): Period {
  const { kind, from, to } = period
  if (kind === 'day') return { kind, from: addDays(from, step), to: addDays(to, step) }
  if (kind === 'week') return { kind, from: addDays(from, 7 * step), to: addDays(to, 7 * step) }
  if (kind === 'month') return { kind, from: addMonths(from, step), to: addMonths(to, step) }
  if (kind === 'year')
    return { kind, from: addMonths(from, 12 * step), to: addMonths(to, 12 * step) }
  const length = diffDays(to, from)
  return { kind, from: addDays(from, length * step), to: addDays(to, length * step) }
}

const withYear = (iso: ISODate, today: ISODate) =>
  iso.slice(0, 4) === today.slice(0, 4)
    ? formatShort(iso)
    : `${formatShort(iso)} ${iso.slice(0, 4)}`

export function periodLabel(period: Period, today: ISODate): string {
  const last = addDays(period.to, -1)
  if (period.kind === 'day') {
    const relative = formatDay(period.from, today)
    const short = withYear(period.from, today)
    return relative === short ? short : `${relative}, ${short}`
  }
  if (period.kind === 'month') return formatMonth(period.from).replace(/\s*г\.$/, '')
  if (period.kind === 'year') return period.from.slice(0, 4)
  if (period.from === last) return withYear(last, today)
  return `${withYear(period.from, today)} – ${withYear(last, today)}`
}

/** «к прошлой неделе»: what the comparison line is measured against. */
export const COMPARED_TO: Record<PeriodKind, string> = {
  day: 'к прошлому дню',
  week: 'к прошлой неделе',
  month: 'к прошлому месяцу',
  year: 'к прошлому году',
  custom: 'к прошлому периоду',
}

const STORAGE_KEY = 'finance.period'

function load(today: ISODate): Period {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const custom = raw?.match(/^custom:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/)
    if (custom?.[1] && custom[2] && custom[1] < custom[2]) {
      return { kind: 'custom', from: custom[1], to: custom[2] }
    }
    if (raw === 'day' || raw === 'week' || raw === 'month' || raw === 'year') {
      return periodAround(raw, today)
    }
  } catch {
    // Storage unavailable: fall through to the default.
  }
  return periodAround('month', today)
}

/**
 * The period on screen. The kind is remembered on the device; day / week / month / year open on the
 * current one, a custom period opens as it was set.
 */
export function usePeriod(today: ISODate): [Period, (period: Period) => void] {
  const [period, setPeriod] = useState(() => load(today))
  const set = (next: Period) => {
    setPeriod(next)
    try {
      localStorage.setItem(
        STORAGE_KEY,
        next.kind === 'custom' ? `custom:${next.from}:${next.to}` : next.kind,
      )
    } catch {
      // Private mode: the choice lasts until reload.
    }
  }
  return [period, set]
}
