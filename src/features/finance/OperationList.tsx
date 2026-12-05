import { ArrowLeftRight, CircleDashed, Scale } from 'lucide-react'
import type { Account, Category, DayTotal, Transaction } from '@/data/finance'
import { cn } from '@/lib/cn'
import { formatDay, useToday } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { Empty } from '@/ui/Page'
import { CategoryIcon, NeutralIcon } from './categoryLook'

/**
 * Operations grouped by day, newest first. Day sums come from SQL (`dayTotals`); pass none where they
 * would not match the rows (one category, transfers only).
 */
export function OperationList(props: {
  transactions: Transaction[]
  dayTotals: DayTotal[]
  accounts: Account[]
  categories: Category[]
  /** Account picked on the screen: transfers show as money leaving (−) or arriving (+). */
  perspective: string | null
  onOpen: (t: Transaction) => void
  emptyText: string
}) {
  const today = useToday()
  if (props.transactions.length === 0) return <Empty>{props.emptyText}</Empty>

  // Grouping for display only; the sums come from finance_day_totals (SQL).
  const groups: Array<{ day: string; items: Transaction[] }> = []
  for (const t of props.transactions) {
    const last = groups[groups.length - 1]
    if (last?.day === t.occurred_on) last.items.push(t)
    else groups.push({ day: t.occurred_on, items: [t] })
  }
  const accountName = new Map(props.accounts.map((a) => [a.id, a.name]))
  const accountCurrency = new Map(props.accounts.map((a) => [a.id, a.currency]))
  const category = new Map(props.categories.map((c) => [c.id, c]))

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <section key={group.day}>
          <header className="text-muted mb-1 flex items-baseline justify-between gap-2 px-1 text-xs">
            <span className="font-medium first-letter:uppercase">
              {formatDay(group.day, today)}
            </span>
            <span className="flex gap-2 tabular-nums">
              {props.dayTotals
                .filter((d) => d.day === group.day)
                .map((d) => (
                  <span key={d.currency} className="flex gap-2">
                    {d.income > 0 && (
                      <span className="text-accent">
                        {formatMoney(d.income, d.currency, { sign: '+' })}
                      </span>
                    )}
                    {d.expense > 0 && (
                      <span>{formatMoney(d.expense, d.currency, { sign: '-' })}</span>
                    )}
                  </span>
                ))}
            </span>
          </header>
          <ul className="bg-surface border-line divide-line divide-y rounded-lg border">
            {group.items.map((t) => {
              const c = t.category_id ? category.get(t.category_id) : undefined
              const isTransfer = t.kind === 'transfer'
              const isAdjustment = t.kind === 'adjustment'
              const title = isTransfer
                ? 'Перевод'
                : isAdjustment
                  ? 'Корректировка остатка'
                  : c
                    ? c.name
                    : 'Без категории'
              const sub = isTransfer
                ? `${accountName.get(t.account_id) ?? '?'} → ${accountName.get(t.to_account_id ?? '') ?? '?'}`
                : accountName.get(t.account_id)
              const toCurrency = t.to_account_id ? accountCurrency.get(t.to_account_id) : undefined
              const incoming = isTransfer && props.perspective === t.to_account_id
              const outgoing = isTransfer && props.perspective === t.account_id
              const amountText = incoming
                ? formatMoney(t.to_amount ?? t.amount, toCurrency ?? t.currency, { sign: '+' })
                : outgoing
                  ? formatMoney(t.amount, t.currency, { sign: '-' })
                  : isTransfer && toCurrency && toCurrency !== t.currency && t.to_amount !== null
                    ? `${formatMoney(t.amount, t.currency)} → ${formatMoney(t.to_amount, toCurrency)}`
                    : formatMoney(
                        t.amount,
                        t.currency,
                        t.kind === 'income' || (isAdjustment && t.amount > 0)
                          ? { sign: '+' }
                          : t.kind === 'expense'
                            ? { sign: '-' }
                            : {},
                      )
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => props.onOpen(t)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                  >
                    {isTransfer ? (
                      <NeutralIcon icon={ArrowLeftRight} size={32} />
                    ) : isAdjustment ? (
                      <NeutralIcon icon={Scale} size={32} />
                    ) : c ? (
                      <CategoryIcon category={c} size={32} />
                    ) : (
                      <NeutralIcon icon={CircleDashed} size={32} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{title}</span>
                      <span className="text-faint block truncate text-xs">
                        {[sub, t.comment].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 tabular-nums',
                        t.kind === 'income' && 'text-accent',
                        (isTransfer || isAdjustment) && 'text-muted',
                      )}
                    >
                      {amountText}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
