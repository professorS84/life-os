import { useState } from 'react'
import type { Account } from '@/data/finance'

/**
 * What the Operations screen shows: every account, every account of one currency (no conversion),
 * or one account. Remembered on the device (localStorage), like the theme.
 */
export type FinanceView =
  { kind: 'all' } | { kind: 'currency'; currency: string } | { kind: 'account'; id: string }

const STORAGE_KEY = 'finance.view'
const ALL: FinanceView = { kind: 'all' }

function parse(raw: string | null): FinanceView {
  if (raw?.startsWith('cur:')) return { kind: 'currency', currency: raw.slice(4) }
  if (raw?.startsWith('acc:')) return { kind: 'account', id: raw.slice(4) }
  return ALL
}

function serialize(view: FinanceView): string {
  if (view.kind === 'currency') return `cur:${view.currency}`
  if (view.kind === 'account') return `acc:${view.id}`
  return 'all'
}

export function useFinanceView(): [FinanceView, (view: FinanceView) => void] {
  const [view, setView] = useState<FinanceView>(() => {
    try {
      return parse(localStorage.getItem(STORAGE_KEY))
    } catch {
      return ALL
    }
  })
  const set = (next: FinanceView) => {
    setView(next)
    try {
      localStorage.setItem(STORAGE_KEY, serialize(next))
    } catch {
      // Private mode or full storage: the choice just lasts until reload.
    }
  }
  return [view, set]
}

/** Currencies of the active accounts, RUB first, then in order of appearance. */
export function activeCurrencies(accounts: Account[]): string[] {
  const codes = [...new Set(accounts.filter((a) => !a.hidden).map((a) => a.currency))]
  return codes.sort((a, b) => (a === 'RUB' ? -1 : b === 'RUB' ? 1 : 0))
}

/** A remembered account that was archived or deleted, or a currency left with no account → all. */
export function resolveView(view: FinanceView, accounts: Account[]): FinanceView {
  if (view.kind === 'account') {
    return accounts.some((a) => a.id === view.id && !a.hidden) ? view : ALL
  }
  if (view.kind === 'currency') {
    const currencies = activeCurrencies(accounts)
    return currencies.length > 1 && currencies.includes(view.currency) ? view : ALL
  }
  return view
}
