import { ArrowLeftRight, Plus, Scale } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Account, Category, DayTotal, Transaction } from '@/data/finance'
import { MonthSwitcher, useMonthParam } from '@/features/habits/month'
import { cn } from '@/lib/cn'
import { formatDay, useToday } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { Empty, Page } from '@/ui/Page'
import { Balance, HideBalancesButton, QueriesGate } from './parts'
import {
  monthRange,
  useAccounts,
  useBalanceTotals,
  useCategories,
  useDayTotals,
  useLastAccountId,
  useTransactions,
} from './queries'
import { TransactionSheet } from './TransactionSheet'

/** Operations of the selected month grouped by day, with SQL day totals and the total balance. */
export function OperationsPage() {
  const [month, setMonth] = useMonthParam()
  const range = monthRange(month)
  const accounts = useAccounts()
  const categories = useCategories()
  const transactions = useTransactions(range)
  const days = useDayTotals(range)
  const totals = useBalanceTotals()
  const lastAccount = useLastAccountId()
  // null = closed, 'new' = add form, otherwise the transaction being edited.
  const [sheet, setSheet] = useState<'new' | Transaction | null>(null)

  return (
    <Page
      title="Финансы"
      actions={
        <>
          <MonthSwitcher month={month} onChange={setMonth} />
          <HideBalancesButton />
        </>
      }
    >
      <QueriesGate queries={[accounts, categories, transactions, days, totals, lastAccount]}>
        {() => {
          const accountList = accounts.data ?? []
          if (!accountList.some((a) => !a.hidden)) {
            return (
              <Empty>
                Сначала добавьте счёт: карту, наличные или накопления.
                <div className="mt-3">
                  <Link to="/finance/accounts" className="text-accent underline">
                    Перейти к счетам
                  </Link>
                </div>
              </Empty>
            )
          }
          return (
            <>
              <div className="bg-surface border-line mb-4 flex items-baseline justify-between rounded-lg border px-3 py-2.5">
                <span className="text-muted text-sm">Всего на счетах</span>
                <span className="flex flex-col items-end text-lg font-semibold">
                  {(totals.data ?? []).map((t) => (
                    <Balance key={t.currency} value={t.total} currency={t.currency} />
                  ))}
                  {(totals.data ?? []).length === 0 && <Balance value={0} currency="RUB" />}
                </span>
              </div>
              <DayList
                transactions={transactions.data ?? []}
                dayTotals={days.data ?? []}
                accounts={accountList}
                categories={categories.data ?? []}
                onOpen={setSheet}
              />
              <button
                type="button"
                aria-label="Добавить операцию"
                onClick={() => setSheet('new')}
                className="bg-accent text-accent-fg fixed right-[var(--gutter)] bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full shadow-lg md:right-8 md:bottom-8"
              >
                <Plus size={26} />
              </button>
            </>
          )
        }}
      </QueriesGate>
      <TransactionSheet
        open={sheet !== null}
        transaction={sheet === 'new' ? null : sheet}
        range={range}
        onClose={() => setSheet(null)}
      />
    </Page>
  )
}

function DayList(props: {
  transactions: Transaction[]
  dayTotals: DayTotal[]
  accounts: Account[]
  categories: Category[]
  onOpen: (t: Transaction) => void
}) {
  const today = useToday()
  if (props.transactions.length === 0) return <Empty>Операций за этот месяц нет</Empty>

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
                    ? `${c.icon ? c.icon + ' ' : ''}${c.name}`
                    : 'Без категории'
              const sub = isTransfer
                ? `${accountName.get(t.account_id) ?? '?'} → ${accountName.get(t.to_account_id ?? '') ?? '?'}`
                : accountName.get(t.account_id)
              const toCurrency = t.to_account_id ? accountCurrency.get(t.to_account_id) : undefined
              const amountText =
                isTransfer && toCurrency && toCurrency !== t.currency && t.to_amount !== null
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
                    {isTransfer && <ArrowLeftRight size={16} className="text-muted shrink-0" />}
                    {isAdjustment && <Scale size={16} className="text-muted shrink-0" />}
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
