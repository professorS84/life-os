import { ArrowLeftRight, Check, ChevronDown, CircleDashed, Plus, Scale } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type {
  Account,
  AccountBalance,
  BalanceTotal,
  Category,
  DayTotal,
  Transaction,
} from '@/data/finance'
import { MonthSwitcher, useMonthParam } from '@/features/habits/month'
import { cn } from '@/lib/cn'
import { formatDay, useToday } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { Empty, Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import { CategoryIcon, NeutralIcon } from './categoryLook'
import { accountIcon, Balance, HideBalancesButton, QueriesGate } from './parts'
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
import { activeCurrencies, resolveView, useFinanceView, type FinanceView } from './view'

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
              <DayList
                transactions={shown}
                dayTotals={shownDays}
                accounts={accountList}
                categories={categories.data ?? []}
                perspective={accountId}
                onOpen={setSheet}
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

function viewLabel(view: FinanceView, accounts: Account[]) {
  if (view.kind === 'account') return accounts.find((a) => a.id === view.id)?.name ?? 'Счёт'
  if (view.kind === 'currency') return `Итого в ${view.currency}`
  return 'Итого'
}

/** "Итого": one line per currency (no conversion); a currency or an account: one number. */
function ViewBalance(props: {
  view: FinanceView
  accounts: Account[]
  totals: BalanceTotal[]
  balances: AccountBalance[]
  className?: string
}) {
  const { view } = props
  if (view.kind === 'account') {
    const account = props.accounts.find((a) => a.id === view.id)
    const balance = props.balances.find((b) => b.account_id === view.id)?.balance ?? 0
    return (
      <Balance value={balance} currency={account?.currency ?? 'RUB'} className={props.className} />
    )
  }
  if (view.kind === 'currency') {
    const total = props.totals.find((t) => t.currency === view.currency)?.total ?? 0
    return <Balance value={total} currency={view.currency} className={props.className} />
  }
  return (
    <span className={cn('flex flex-col items-end', props.className)}>
      {props.totals.map((t) => (
        <Balance key={t.currency} value={t.total} currency={t.currency} />
      ))}
      {props.totals.length === 0 && <Balance value={0} currency="RUB" />}
    </span>
  )
}

function ViewPicker(props: {
  open: boolean
  view: FinanceView
  accounts: Account[]
  totals: BalanceTotal[]
  balances: AccountBalance[]
  onPick: (view: FinanceView) => void
  onClose: () => void
}) {
  const active = props.accounts.filter((a) => !a.hidden)
  const currencies = activeCurrencies(props.accounts)
  const options: Array<{ key: string; view: FinanceView; label: string; hint?: string }> = [
    { key: 'all', view: { kind: 'all' }, label: 'Итого' },
    ...(currencies.length > 1
      ? currencies.map((currency) => ({
          key: `cur:${currency}`,
          view: { kind: 'currency', currency } as FinanceView,
          label: `Итого в ${currency}`,
        }))
      : []),
    ...active.map((a) => ({
      key: `acc:${a.id}`,
      view: { kind: 'account', id: a.id } as FinanceView,
      label: a.name,
      hint: a.include_in_total ? undefined : 'не в итоге',
    })),
  ]
  const isPicked = (v: FinanceView) =>
    v.kind === props.view.kind &&
    (v.kind !== 'currency' ||
      (props.view.kind === 'currency' && v.currency === props.view.currency)) &&
    (v.kind !== 'account' || (props.view.kind === 'account' && v.id === props.view.id))

  return (
    <Sheet open={props.open} onClose={props.onClose}>
      <ul className="divide-line -mx-1 divide-y">
        {options.map((option) => {
          const account =
            option.view.kind === 'account'
              ? active.find((a) => a.id === (option.view as { id: string }).id)
              : undefined
          const Icon = account ? accountIcon(account.type) : null
          return (
            <li key={option.key}>
              <button
                type="button"
                onClick={() => props.onPick(option.view)}
                className="flex w-full items-center gap-3 px-1 py-3 text-left"
              >
                <span className="text-accent w-4 shrink-0">
                  {isPicked(option.view) && <Check size={16} />}
                </span>
                {Icon && <Icon size={16} className="text-muted shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{option.label}</span>
                  {option.hint && <span className="text-faint block text-xs">{option.hint}</span>}
                </span>
                <ViewBalance
                  view={option.view}
                  accounts={props.accounts}
                  totals={props.totals}
                  balances={props.balances}
                  className="text-sm"
                />
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

function DayList(props: {
  transactions: Transaction[]
  dayTotals: DayTotal[]
  accounts: Account[]
  categories: Category[]
  /** Account picked on the screen: transfers show as money leaving (−) or arriving (+). */
  perspective: string | null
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
