import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { addMonths, formatMonth, startOfMonth, useToday, type ISODate } from '@/lib/dates'
import { Button } from '@/ui/controls'

const MONTH_PARAM = /^\d{4}-\d{2}-01$/

/**
 * The selected month lives in the URL (`?m=2026-11-01`), so the tracker and the goals tab
 * show the same month and a reload keeps it. No parameter = the current month.
 */
export function useMonthParam(): [ISODate, (month: ISODate) => void] {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const raw = params.get('m')
  const current = startOfMonth(today)
  const month = raw && MONTH_PARAM.test(raw) ? raw : current
  const setMonth = (next: ISODate) =>
    setParams(next === current ? {} : { m: next }, { replace: true })
  return [month, setMonth]
}

export function MonthSwitcher(props: { month: ISODate; onChange: (month: ISODate) => void }) {
  return (
    <>
      <Button
        aria-label="Предыдущий месяц"
        onClick={() => props.onChange(addMonths(props.month, -1))}
      >
        <ChevronLeft size={18} />
      </Button>
      <span className="text-muted w-28 text-center text-sm">{formatMonth(props.month)}</span>
      <Button
        aria-label="Следующий месяц"
        onClick={() => props.onChange(addMonths(props.month, 1))}
      >
        <ChevronRight size={18} />
      </Button>
    </>
  )
}
