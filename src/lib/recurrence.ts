import { addDays, addMonths, diffDays, startOfWeek, weekdayIndex, type ISODate } from './dates'

/**
 * Minimal recurrence engine. Rules are stored as RFC 5545 RRULE bodies so a full engine can replace
 * this file later without a data migration. Supported: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, BYDAY.
 */
export const RECURRENCE_PRESETS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Не повторять' },
  { value: 'FREQ=DAILY', label: 'Каждый день' },
  { value: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', label: 'По будням' },
  { value: 'FREQ=WEEKLY', label: 'Каждую неделю' },
  { value: 'FREQ=MONTHLY', label: 'Каждый месяц' },
  { value: 'FREQ=YEARLY', label: 'Каждый год' },
]

const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

export function describeRecurrence(rule: string): string {
  return RECURRENCE_PRESETS.find((p) => p.value === rule)?.label ?? 'Повторяется'
}

function parse(rule: string) {
  const parts = new Map(
    rule.split(';').map((part) => {
      const [key = '', value = ''] = part.split('=')
      return [key.toUpperCase(), value.toUpperCase()] as const
    }),
  )
  return {
    freq: parts.get('FREQ') ?? '',
    interval: Math.max(1, Number(parts.get('INTERVAL')) || 1),
    byDay: (parts.get('BYDAY') ?? '')
      .split(',')
      .map((code) => DAY_CODES.indexOf(code))
      .filter((i) => i >= 0),
  }
}

/**
 * First occurrence strictly after both the current due date and today
 * (an overdue daily task completed today moves to tomorrow, not to a past date).
 * Returns null for an unsupported rule: the task is then completed as a one-off.
 */
export function nextOccurrence(rule: string, due: ISODate, today: ISODate): ISODate | null {
  const { freq, interval, byDay } = parse(rule)
  const after = due > today ? due : today

  if (freq === 'WEEKLY' && byDay.length > 0) {
    const firstWeek = startOfWeek(due)
    for (let day = addDays(after, 1), i = 0; i < 366 * interval; day = addDays(day, 1), i++) {
      const weeks = diffDays(startOfWeek(day), firstWeek) / 7
      if (weeks % interval === 0 && byDay.includes(weekdayIndex(day))) return day
    }
    return null
  }

  const step = (n: number): ISODate | null => {
    if (freq === 'DAILY') return addDays(due, n * interval)
    if (freq === 'WEEKLY') return addDays(due, n * interval * 7)
    if (freq === 'MONTHLY') return addMonths(due, n * interval)
    if (freq === 'YEARLY') return addMonths(due, n * interval * 12)
    return null
  }
  for (let n = 1; n < 5000; n++) {
    const candidate = step(n)
    if (candidate === null) return null
    if (candidate > after) return candidate
  }
  return null
}
