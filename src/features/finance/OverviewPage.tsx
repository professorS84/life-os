import { ChevronDown, ChevronLeft, ChevronRight, CircleDashed } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Account, Category, CategoryKind, CategoryShare, Transaction } from '@/data/finance'
import { cn } from '@/lib/cn'
import { addDays, startOfMonth, useToday } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { Button, Input } from '@/ui/controls'
import { Empty, ErrorState, Loading, Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import { categoryColor, CategoryIcon, NeutralIcon } from './categoryLook'
import { OperationList } from './OperationList'
import { QueriesGate } from './parts'
import {
  COMPARED_TO,
  customPeriod,
  PERIOD_KINDS,
  periodAround,
  periodLabel,
  shiftPeriod,
  usePeriod,
  type Period,
} from './period'
import {
  monthRange,
  useAccounts,
  useBalances,
  useBalanceTotals,
  useCategories,
  useCategoryShares,
  useCategoryTransactions,
  usePeriodSummary,
} from './queries'
import { TransactionSheet } from './TransactionSheet'
import { activeCurrencies, resolveView, useFinanceView, type FinanceView } from './view'
import { viewLabel, ViewPicker } from './ViewPicker'

const KINDS: Array<{ value: CategoryKind; label: string }> = [
  { value: 'expense', label: 'Расходы' },
  { value: 'income', label: 'Доходы' },
]

const NO_CATEGORY = 'Без категории'
const shareKey = (id: string | null) => id ?? 'none'

function operationsWord(n: number) {
  const tens = n % 100
  const ones = n % 10
  if (tens >= 11 && tens <= 14) return 'операций'
  if (ones === 1) return 'операция'
  if (ones >= 2 && ones <= 4) return 'операции'
  return 'операций'
}

/** The currency the screen shows: the account's, the picked one, or RUB first when «Итого». */
function screenCurrency(view: FinanceView, accounts: Account[]): string {
  if (view.kind === 'account') return accounts.find((a) => a.id === view.id)?.currency ?? 'RUB'
  if (view.kind === 'currency') return view.currency
  return activeCurrencies(accounts)[0] ?? 'RUB'
}

/**
 * «Обзор»: expense or income of a period by category (SQL), a donut chart, and the change against the
 * previous period of the same kind. Transfers never count; balance corrections are shown apart.
 * One currency at a time, no conversion.
 */
export function OverviewPage() {
  const today = useToday()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [period, setPeriod] = usePeriod(today)
  const previous = shiftPeriod(period, -1)
  const accounts = useAccounts()
  const [storedView, setView] = useFinanceView()
  const view = accounts.data ? resolveView(storedView, accounts.data) : storedView
  const accountId = view.kind === 'account' ? view.id : null
  const categories = useCategories()
  const summary = usePeriodSummary(period, accountId)
  const prevSummary = usePeriodSummary(previous, accountId)
  const shares = useCategoryShares(period, kind, accountId)
  const prevShares = useCategoryShares(previous, kind, accountId)
  const totals = useBalanceTotals()
  const balances = useBalances()
  const [picker, setPicker] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  // The category whose operations are open (id null = «Без категории»), and the operation being edited.
  const [opened, setOpened] = useState<{ categoryId: string | null } | null>(null)
  const [editing, setEditing] = useState<Transaction | null>(null)

  function pickKind(next: Period['kind']) {
    if (next === 'custom') {
      setCustomOpen(true)
      return
    }
    // Keep the place in time: the month of the shown week, the year of the shown month.
    const anchor = today >= period.from && today < period.to ? today : period.from
    setPeriod(periodAround(next, anchor))
  }

  return (
    <Page title="Финансы">
      <div className="mb-3 flex flex-col gap-2">
        <div className="bg-raised grid grid-cols-2 gap-1 rounded-lg p-1">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => setKind(k.value)}
              className={cn(
                'h-8 rounded-md text-sm font-medium',
                kind === k.value ? 'bg-surface text-fg shadow-sm' : 'text-muted',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {PERIOD_KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={period.kind === k.value}
              onClick={() => pickKind(k.value)}
              className={cn(
                'h-8 shrink-0 rounded-full border px-3 text-sm',
                period.kind === k.value
                  ? 'border-accent bg-accent/15 text-fg'
                  : 'border-line text-muted',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button aria-label="Предыдущий период" onClick={() => setPeriod(shiftPeriod(period, -1))}>
            <ChevronLeft size={18} />
          </Button>
          <button
            type="button"
            onClick={() => period.kind === 'custom' && setCustomOpen(true)}
            className="min-w-0 flex-1 truncate text-center text-sm font-medium first-letter:uppercase"
          >
            {periodLabel(period, today)}
          </button>
          <Button aria-label="Следующий период" onClick={() => setPeriod(shiftPeriod(period, 1))}>
            <ChevronRight size={18} />
          </Button>
        </div>
      </div>

      <QueriesGate queries={[accounts, categories, summary, prevSummary, shares, prevShares]}>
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
          const currency = screenCurrency(view, accountList)
          const currencies = activeCurrencies(accountList)
          const now = (summary.data ?? []).find((s) => s.currency === currency)
          const before = (prevSummary.data ?? []).find((s) => s.currency === currency)
          const total = (kind === 'expense' ? now?.expense : now?.income) ?? 0
          const prevTotal = (kind === 'expense' ? before?.expense : before?.income) ?? 0
          const rows = (shares.data ?? []).filter((s) => s.currency === currency)
          const prevAmount = new Map(
            (prevShares.data ?? [])
              .filter((s) => s.currency === currency)
              .map((s) => [shareKey(s.category_id), s.amount]),
          )
          const category = new Map((categories.data ?? []).map((c) => [c.id, c]))
          // The previous period's numbers stay visible, dimmed, until the new ones arrive.
          const stale =
            summary.isPlaceholderData ||
            prevSummary.isPlaceholderData ||
            shares.isPlaceholderData ||
            prevShares.isPlaceholderData

          return (
            <div className={cn('transition-opacity', stale && 'opacity-50')}>
              <div className="mb-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPicker(true)}
                  className="text-muted flex min-w-0 items-center gap-1 text-sm"
                >
                  <span className="truncate">{viewLabel(view, accountList)}</span>
                  <ChevronDown size={14} className="shrink-0" />
                </button>
                {view.kind !== 'account' && currencies.length > 1 && (
                  <div className="bg-raised ml-auto flex rounded-md p-0.5">
                    {currencies.map((code) => (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={code === currency}
                        onClick={() => setView({ kind: 'currency', currency: code })}
                        className={cn(
                          'rounded px-2 py-1 text-xs font-medium',
                          code === currency ? 'bg-surface text-fg shadow-sm' : 'text-muted',
                        )}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <section className="bg-surface border-line mb-4 flex flex-col items-center gap-3 rounded-lg border p-4">
                <Donut rows={rows} category={category}>
                  <span className="text-muted text-xs">
                    {kind === 'expense' ? 'Расходы' : 'Доходы'}
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatMoney(total, currency)}
                  </span>
                </Donut>
                <Comparison
                  now={total}
                  before={prevTotal}
                  currency={currency}
                  kind={kind}
                  against={COMPARED_TO[period.kind]}
                />
                <div className="border-line grid w-full grid-cols-2 border-t pt-3 text-center text-sm">
                  {KINDS.map((k) => (
                    <button key={k.value} type="button" onClick={() => setKind(k.value)}>
                      <span className="text-muted block text-xs">{k.label}</span>
                      <span
                        className={cn(
                          'tabular-nums',
                          k.value === kind && 'font-semibold',
                          k.value === 'income' && 'text-accent',
                        )}
                      >
                        {formatMoney(
                          (k.value === 'expense' ? now?.expense : now?.income) ?? 0,
                          currency,
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                {now && (now.adjustment_in > 0 || now.adjustment_out > 0) && (
                  <div className="border-line w-full border-t pt-3 text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-muted">Не учтено (корректировки)</span>
                      <span className="text-muted flex gap-2 tabular-nums">
                        {now.adjustment_in > 0 && (
                          <span>{formatMoney(now.adjustment_in, currency, { sign: '+' })}</span>
                        )}
                        {now.adjustment_out > 0 && (
                          <span>{formatMoney(now.adjustment_out, currency, { sign: '-' })}</span>
                        )}
                      </span>
                    </div>
                    <div className="text-faint text-xs">
                      Исправления остатка: в доходы, расходы и диаграмму не входят.
                    </div>
                  </div>
                )}
              </section>

              {rows.length === 0 ? (
                <Empty>{kind === 'expense' ? 'Расходов' : 'Доходов'} за этот период нет</Empty>
              ) : (
                <ul className="bg-surface border-line divide-line divide-y rounded-lg border">
                  {rows.map((row) => (
                    <ShareRow
                      key={shareKey(row.category_id)}
                      row={row}
                      category={row.category_id ? category.get(row.category_id) : undefined}
                      before={prevAmount.get(shareKey(row.category_id)) ?? 0}
                      currency={currency}
                      onOpen={() => setOpened({ categoryId: row.category_id })}
                    />
                  ))}
                </ul>
              )}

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
              <CategoryOperations
                opened={opened}
                period={period}
                kind={kind}
                currency={currency}
                accountId={accountId}
                category={opened?.categoryId ? category.get(opened.categoryId) : undefined}
                accounts={accountList}
                categories={categories.data ?? []}
                onOpen={(t) => {
                  setOpened(null)
                  setEditing(t)
                }}
                onClose={() => setOpened(null)}
              />
            </div>
          )
        }}
      </QueriesGate>

      <CustomPeriodSheet
        open={customOpen}
        period={period}
        onPick={(next) => {
          setPeriod(next)
          setCustomOpen(false)
        }}
        onClose={() => setCustomOpen(false)}
      />
      <TransactionSheet
        open={editing !== null}
        transaction={editing}
        range={monthRange(startOfMonth(editing?.occurred_on ?? today))}
        onClose={() => setEditing(null)}
      />
    </Page>
  )
}

const RADIUS = 40
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** Donut chart on plain SVG: one arc per category, sized by its exact amount, total in the middle. */
function Donut(props: {
  rows: CategoryShare[]
  category: Map<string, Category>
  children: ReactNode
}) {
  const sum = props.rows.reduce((acc, r) => acc + r.amount, 0)
  const gap = props.rows.length > 1 ? 1.2 : 0
  let offset = 0
  return (
    <div className="relative size-44">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="var(--raised)" strokeWidth="14" />
        {sum > 0 &&
          props.rows.map((r) => {
            const length = (r.amount / sum) * CIRCUMFERENCE
            const drawn = Math.max(length - gap, 0.3)
            const arc = (
              <circle
                key={shareKey(r.category_id)}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={categoryColor(
                  r.category_id ? (props.category.get(r.category_id)?.color ?? null) : null,
                )}
                strokeWidth="14"
                strokeDasharray={`${drawn} ${CIRCUMFERENCE - drawn}`}
                strokeDashoffset={-offset}
              />
            )
            offset += length
            return arc
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {props.children}
      </div>
    </div>
  )
}

/** Change against the previous period; more spending is red, more income is green. */
function Comparison(props: {
  now: number
  before: number
  currency: string
  kind: CategoryKind
  against: string
}) {
  const { now, before } = props
  if (now === 0 && before === 0) return null
  if (before === 0) {
    return <p className="text-muted text-sm">{props.against}: раньше не было</p>
  }
  const diff = now - before
  if (diff === 0) return <p className="text-muted text-sm">Столько же, {props.against}</p>
  const percent = Math.round((Math.abs(diff) * 100) / before)
  const good = props.kind === 'income' ? diff > 0 : diff < 0
  return (
    <p className="text-sm tabular-nums">
      <span className={good ? 'text-accent' : 'text-danger'}>
        {formatMoney(Math.abs(diff), props.currency, { sign: diff > 0 ? '+' : '-' })} (
        {diff > 0 ? '+' : '−'}
        {percent}%)
      </span>{' '}
      <span className="text-muted">{props.against}</span>
    </p>
  )
}

function ShareRow(props: {
  row: CategoryShare
  category: Category | undefined
  before: number
  currency: string
  onOpen: () => void
}) {
  const { row, category } = props
  const color = categoryColor(category?.color ?? null)
  const delta =
    props.before > 0 ? Math.round(((row.amount - props.before) * 100) / props.before) : null
  return (
    <li>
      <button
        type="button"
        onClick={props.onOpen}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        {category ? (
          <CategoryIcon category={category} size={32} />
        ) : (
          <NeutralIcon icon={CircleDashed} size={32} />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate">{category?.name ?? NO_CATEGORY}</span>
            <span className="shrink-0 tabular-nums">{formatMoney(row.amount, props.currency)}</span>
          </span>
          <span className="bg-raised mt-1 block h-1 overflow-hidden rounded-full">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.max(row.percent, 1)}%`, backgroundColor: color }}
            />
          </span>
          <span className="text-faint mt-0.5 flex justify-between gap-2 text-xs tabular-nums">
            <span>
              {row.operations} {operationsWord(row.operations)}
              {delta !== null && delta !== 0 && (
                <>
                  {' · '}
                  {delta > 0 ? '+' : '−'}
                  {Math.abs(delta)}% к прошлому
                </>
              )}
            </span>
            <span>{row.percent > 0 ? `${row.percent}%` : '<1%'}</span>
          </span>
        </span>
      </button>
    </li>
  )
}

/** Operations of one category in the period; tapping one opens it for editing. */
function CategoryOperations(props: {
  opened: { categoryId: string | null } | null
  period: Period
  kind: CategoryKind
  currency: string
  accountId: string | null
  category: Category | undefined
  accounts: Account[]
  categories: Category[]
  onOpen: (t: Transaction) => void
  onClose: () => void
}) {
  const today = useToday()
  const ops = useCategoryTransactions(
    {
      range: props.period,
      kind: props.kind,
      categoryId: props.opened?.categoryId ?? null,
      currency: props.currency,
      accountId: props.accountId,
    },
    props.opened !== null,
  )
  let body: ReactNode
  if (ops.data) {
    body = (
      <OperationList
        transactions={ops.data}
        dayTotals={[]}
        accounts={props.accounts}
        categories={props.categories}
        perspective={props.accountId}
        onOpen={props.onOpen}
        emptyText="Операций нет"
      />
    )
  } else if (ops.isError) {
    body = <ErrorState error={ops.error} onRetry={() => void ops.refetch()} />
  } else {
    body = <Loading />
  }
  return (
    <Sheet open={props.opened !== null} onClose={props.onClose}>
      <div className="mb-3 flex items-center gap-3">
        {props.category ? (
          <CategoryIcon category={props.category} size={36} />
        ) : (
          <NeutralIcon icon={CircleDashed} size={36} />
        )}
        <div className="min-w-0">
          <h2 className="truncate text-lg font-medium">{props.category?.name ?? NO_CATEGORY}</h2>
          <div className="text-muted text-sm first-letter:uppercase">
            {periodLabel(props.period, today)}
          </div>
        </div>
      </div>
      {body}
    </Sheet>
  )
}

/** «Свой период»: first and last day, both included. */
function CustomPeriodSheet(props: {
  open: boolean
  period: Period
  onPick: (period: Period) => void
  onClose: () => void
}) {
  return (
    <Sheet open={props.open} onClose={props.onClose}>
      <CustomPeriodForm period={props.period} onPick={props.onPick} />
    </Sheet>
  )
}

function CustomPeriodForm(props: { period: Period; onPick: (period: Period) => void }) {
  const [first, setFirst] = useState(props.period.from)
  const [last, setLast] = useState(addDays(props.period.to, -1))
  const valid = first !== '' && last !== ''
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) props.onPick(customPeriod(first, last))
      }}
    >
      <h2 className="text-lg font-medium">Свой период</h2>
      <label className="text-muted flex flex-col gap-1 text-sm">
        С
        <Input type="date" value={first} onChange={(e) => setFirst(e.target.value)} />
      </label>
      <label className="text-muted flex flex-col gap-1 text-sm">
        По (включительно)
        <Input type="date" value={last} onChange={(e) => setLast(e.target.value)} />
      </label>
      <Button type="submit" variant="primary" disabled={!valid}>
        Показать
      </Button>
    </form>
  )
}
