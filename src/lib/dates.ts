import { useEffect, useState } from 'react'

/**
 * Day-based facts are ISO strings 'YYYY-MM-DD' everywhere (same as Postgres `date`).
 * "Today" is evaluated in the app timezone, not the device timezone.
 */
export type ISODate = string

export const APP_TZ = 'Europe/Moscow'

const isoFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function todayISO(): ISODate {
  return isoFormat.format(new Date())
}

function toUTC(iso: ISODate): Date {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fromUTC(date: Date): ISODate {
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = toUTC(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return fromUTC(d)
}

/** Adds months, clamping the day to the month length (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(iso: ISODate, n: number): ISODate {
  const d = toUTC(iso)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + n)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last))
  return fromUTC(d)
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86_400_000)
}

/** Monday = 0 ... Sunday = 6. */
export function weekdayIndex(iso: ISODate): number {
  return (toUTC(iso).getUTCDay() + 6) % 7
}

export function startOfWeek(iso: ISODate): ISODate {
  return addDays(iso, -weekdayIndex(iso))
}

export function startOfMonth(iso: ISODate): ISODate {
  return iso.slice(0, 8) + '01'
}

export function daysInMonth(iso: ISODate): number {
  const d = toUTC(iso)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
}

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ru-RU', { ...options, timeZone: 'UTC' })
const shortFormat = fmt({ day: 'numeric', month: 'short' })
const weekdayFormat = fmt({ weekday: 'short' })
const weekdayLongFormat = fmt({ weekday: 'long' })
const monthFormat = fmt({ month: 'long', year: 'numeric' })

export const formatShort = (iso: ISODate) => shortFormat.format(toUTC(iso))
export const formatWeekday = (iso: ISODate) => weekdayFormat.format(toUTC(iso))
export const formatMonth = (iso: ISODate) => monthFormat.format(toUTC(iso))

/** Human label relative to today: Сегодня / Завтра / Вчера / weekday / "16 нояб." */
export function formatDay(iso: ISODate, today: ISODate): string {
  const diff = diffDays(iso, today)
  if (diff === 0) return 'Сегодня'
  if (diff === 1) return 'Завтра'
  if (diff === -1) return 'Вчера'
  if (diff > 1 && diff < 7) return weekdayLongFormat.format(toUTC(iso))
  return formatShort(iso)
}

/** Current date in the app timezone; re-renders when the day changes or the app returns to foreground. */
export function useToday(): ISODate {
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    const tick = () => setToday(todayISO())
    const id = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}
