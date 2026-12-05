import { ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Transaction } from '@/data/finance'
import { MonthSwitcher, useMonthParam } from '@/features/habits/month'
import { Empty, Page } from '@/ui/Page'
import { OperationList } from './OperationList'
import { HideBalancesButton, QueriesGate } from './parts'
import {
  monthRange,
  useAccounts,
  useBalances,
  useBalanceTotals,
  useCategories,
  useDayTotals,
  useLastEntry,
  useTransactions,
} from './queries'
import { TransactionSheet } from './TransactionSheet'
import { resolveView, useFinanceView, type FinanceView } from './view'
import { ViewBalance, viewLabel, ViewPicker } from './ViewPicker'

/**
 * Operations of the selected month grouped by day, with SQL day totals and the balance. The picker
 * above the list narrows everything to one account or to the accounts of one currency.
 */
export function OperationsPage() {
  const [month, setMonth] = useMonthParam()
  const range = monthRange(month)
  const accounts = useAccounts()
  const [storedView, setView] = useFinanceView()
  const view = accounts.data ? resolveView(storedView, accounts.data) : storedView
  const accountId = view.kind === 'account' ? view.id : null
  const categories = useCategories()
  const transactions = useTransactions(range)
  const days = useDayTotals(range, accountId)
  const totals = useBalanceTotals()
  const balances = useBalances()
  const lastEntry = useLastEntry()
  // null = closed, 'new' = add form, otherwise the transaction being edited.
  const [sheet, setSheet] = useState<'new' | Transaction | null>(null)
  const [picker, setPicker] = useState(false)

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
      <QueriesGate
        queries={[accounts, categories, transactions, days, totals, balances, lastEntry]}
      >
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
          const currencyOf = new Map(accountList.map((a) => [a.id, a.currency]))
          const shown = (transactions.data ?? []).filter((t) => matchesView(t, view, currencyOf))
          const shownDays = (days.data ?? []).filter(
            (d) => view.kind !== 'currency' || d.currency === view.currency,
          )
          return (
            <>
              <button
                type="button"
                onClick={() => setPicker(true)}
                className="bg-surface border-line mb-4 flex w-full items-baseline justify-between gap-3 rounded-lg border px-3 py-2.5 text-left"
              >
                <span className="text-muted flex min-w-0 items-center gap-1 text-sm">
                  <span className="truncate">{viewLabel(view, accountList)}</span>
                  <ChevronDown size={14} className="shrink-0" />
                </span>
                <ViewBalance
                  view={view}
                  accounts={accountList}
                  totals={totals.data ?? []}
                  balances={balances.data ?? []}
                  className="text-lg font-semibold"
                />
              </button>
              <OperationList
                transactions={shown}
                dayTotals={shownDays}
                accounts={accountList}
                categories={categories.data ?? []}
                perspective={accountId}
                onOpen={setSheet}
                emptyText="Операций за этот месяц нет"
              />
              <ViewPicker
                open={picker}
                view={view}
                accounts={accountList}
                totals={totals.data ?? []}
                balances={balances.data ?? []}
                onPick={(next) => {
                  setView(next)
                  setPicker(false)
                }}
                onClose={() => setPicker(false)}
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
        accountId={accountId}
        onClose={() => setSheet(null)}
      />
    </Page>
  )
}

/** Account picked: its own operations, transfers on both sides. Currency: rows touching it. */
function matchesView(t: Transaction, view: FinanceView, currencyOf: Map<string, string>) {
  if (view.kind === 'account') return t.account_id === view.id || t.to_account_id === view.id
  if (view.kind === 'currency') {
    return (
      t.currency === view.currency ||
      (t.to_account_id !== null && currencyOf.get(t.to_account_id) === view.currency)
    )
  }
  return true
}
