import { Check } from 'lucide-react'
import type { Account, AccountBalance, BalanceTotal } from '@/data/finance'
import { cn } from '@/lib/cn'
import { Sheet } from '@/ui/Sheet'
import { accountIcon, Balance } from './parts'
import { activeCurrencies, type FinanceView } from './view'

/** The «Итого ▾» choice shared by «Обзор» and «Операции»: all accounts, one currency or one account. */
export function viewLabel(view: FinanceView, accounts: Account[]) {
  if (view.kind === 'account') return accounts.find((a) => a.id === view.id)?.name ?? 'Счёт'
  if (view.kind === 'currency') return `Итого в ${view.currency}`
  return 'Итого'
}

/** "Итого": one line per currency (no conversion); a currency or an account: one number. */
export function ViewBalance(props: {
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

export function ViewPicker(props: {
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
