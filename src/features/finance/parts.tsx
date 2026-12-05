import type { UseQueryResult } from '@tanstack/react-query'
import {
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  PiggyBank,
  Smartphone,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { cn } from '@/lib/cn'
import { formatMoney, HIDDEN_MONEY } from '@/lib/money'
import { Button } from '@/ui/controls'
import { ErrorState, Loading } from '@/ui/Page'
import { useHideBalances, useSetHideBalances } from './queries'

/** Slice 1 is RUB only; the schema already stores a currency per account. */
export const DEFAULT_CURRENCY = 'RUB'

export const ACCOUNT_TYPES: Array<{ value: string; label: string; icon: LucideIcon }> = [
  { value: 'card', label: 'Карта', icon: CreditCard },
  { value: 'cash', label: 'Наличные', icon: Wallet },
  { value: 'savings', label: 'Накопления', icon: PiggyBank },
  { value: 'bank', label: 'Счёт в банке', icon: Landmark },
  { value: 'wallet', label: 'Кошелёк', icon: Smartphone },
]

export const accountIcon = (type: string): LucideIcon =>
  ACCOUNT_TYPES.find((t) => t.value === type)?.icon ?? Wallet

const TABS = [
  { to: '/finance', label: 'Обзор', end: true },
  { to: '/finance/operations', label: 'Операции', end: false },
  { to: '/finance/accounts', label: 'Счета', end: false },
  { to: '/finance/categories', label: 'Категории', end: false },
]

/** Tabs of the finance module. The month query (`?m=`) is carried over between tabs. */
export function FinanceLayout() {
  const { search } = useLocation()
  return (
    <>
      <div className="bg-bg/95 border-line sticky top-0 z-20 border-b backdrop-blur">
        <div className="gutter-strip mx-auto flex max-w-3xl gap-1 overflow-x-auto py-2">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={{ pathname: tab.to, search }}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3 py-1 text-sm whitespace-nowrap',
                  isActive ? 'bg-raised text-fg' : 'text-muted',
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
      </div>
      <Outlet />
    </>
  )
}

/** A balance that respects the "hide balances" setting. Transaction amounts are never hidden. */
export function Balance(props: { value: number; currency: string; className?: string }) {
  const hidden = useHideBalances().data ?? false
  return (
    <span className={cn('tabular-nums', props.value < 0 && 'text-danger', props.className)}>
      {hidden ? HIDDEN_MONEY : formatMoney(props.value, props.currency)}
    </span>
  )
}

export function HideBalancesButton() {
  const hidden = useHideBalances().data ?? false
  const set = useSetHideBalances()
  return (
    <Button
      aria-label={hidden ? 'Показать балансы' : 'Скрыть балансы'}
      onClick={() => set.mutate(!hidden)}
    >
      {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
    </Button>
  )
}

/**
 * Loading / error guard over several queries. Cached data stays on screen when a refresh fails;
 * the error state shows only when there is nothing to show.
 */
export function QueriesGate(props: { queries: UseQueryResult[]; children: () => ReactNode }) {
  const missing = props.queries.filter((q) => q.data === undefined)
  if (missing.length === 0) return <>{props.children()}</>
  const failed = missing.find((q) => q.isError)
  if (failed) {
    return (
      <ErrorState
        error={failed.error}
        onRetry={() => props.queries.forEach((q) => void q.refetch())}
      />
    )
  }
  return <Loading />
}
